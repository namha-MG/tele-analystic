import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch
from types import SimpleNamespace
from aiohttp.test_utils import TestClient, TestServer
import server


class TestLocal(unittest.IsolatedAsyncioTestCase):
    async def test_local_access(self):
        with patch.object(server,'session_file',Path('unused-test.session')):
            await self.check_local_access()

    async def check_local_access(self):
        async with TestClient(TestServer(server.app)) as client:
            headers = {'Host':server.HOST}
            page = await client.get('/', headers=headers)
            self.assertIn(server.token, await page.text())
            denied = await client.post('/api/state', headers=headers, json={})
            self.assertEqual(denied.status, 403)
            headers.update({'X-Local':server.token,'Origin':'http://'+server.HOST})
            result = await client.post('/api/state', headers=headers, json={})
            self.assertEqual(await result.json(), {'phase':'off','configured':bool(server.defaults())})
            self.assertEqual((await client.get('/.env', headers=headers)).status,404)
            invalid = await client.post('/api/login', headers=headers, json={'id':'abc','hash':''})
            self.assertEqual(invalid.status, 400)
            credentials = {'id':'12345','hash':'a'*32}
            with patch.object(server,'defaults',return_value=credentials), patch.object(server,'TelegramClient') as factory, patch.object(server,'scan',new_callable=AsyncMock):
                factory.return_value.connect = AsyncMock()
                factory.return_value.is_user_authorized = AsyncMock(return_value=False)
                factory.return_value.disconnect = AsyncMock()
                login = await client.post('/api/login',headers=headers,json={})
                self.assertEqual(await login.json(), {'phase':'starting','configured':True})
                self.assertEqual(factory.call_args.args[1:],(12345,'a'*32))
                await server.stop()

    async def test_groups_ready_before_selection(self):
        async def dialogs():
            self.assertEqual(server.state['phase'], 'loading')
            yield SimpleNamespace(is_group=True,id=-1,entity=None,name='Test')
        fake = SimpleNamespace(get_me=AsyncMock(return_value=SimpleNamespace(id=12,first_name='Test')),iter_dialogs=dialogs)
        with patch.object(server,'client',fake):
            await server.connected()
            self.assertEqual(server.state['phase'], 'ready')
            self.assertEqual(server.state['choices'], [['-1','Test']])
        await server.stop()
