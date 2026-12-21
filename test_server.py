import unittest
from unittest.mock import AsyncMock, patch
from types import SimpleNamespace
from aiohttp.test_utils import TestClient, TestServer
import server


class TestLocal(unittest.IsolatedAsyncioTestCase):
    async def test_local_access(self):
        async with TestClient(TestServer(server.app)) as client:
            headers = {'Host':server.HOST}
            page = await client.get('/', headers=headers)
            self.assertIn(server.token, await page.text())
            denied = await client.post('/api/state', headers=headers, json={})
            self.assertEqual(denied.status, 403)
            headers.update({'X-Local':server.token,'Origin':'http://'+server.HOST})
            result = await client.post('/api/state', headers=headers, json={})
            self.assertEqual(await result.json(), {'phase':'off'})
            invalid = await client.post('/api/login', headers=headers, json={'id':'abc','hash':''})
            self.assertEqual(invalid.status, 400)

    async def test_groups_ready_before_selection(self):
        async def dialogs():
            self.assertEqual(server.state['phase'], 'loading')
            yield SimpleNamespace(is_group=True,id=-1,entity=None,name='Test')
        fake = SimpleNamespace(get_me=AsyncMock(return_value=SimpleNamespace(first_name='Test')),iter_dialogs=dialogs)
        with patch.object(server,'client',fake):
            await server.connected()
            self.assertEqual(server.state['phase'], 'ready')
            self.assertEqual(server.state['choices'], [['-1','Test']])
        await server.stop()

