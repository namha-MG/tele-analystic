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

    async def test_review_sources(self):
        import json
        from telethon import types
        group = types.ChatForbidden(id=3, title='Extra')
        fake = AsyncMock(return_value=types.ChatInviteAlready(chat=group))
        request = SimpleNamespace(headers={'X-Local': server.token, 'Origin': 'http://'+server.HOST},
                                  match_info={'action': 'reviewInvite'}, json=AsyncMock(return_value={'hash': 'example'}))
        history = AsyncMock(side_effect=lambda key, *args, **kwargs: [dict(groupId=key)])
        with (patch.object(server,'client',fake), patch.dict(server.state,phase='ready'),
              patch.dict(server.groups,{'-1':None,'-2':None,'-3':group}),
              patch.object(server,'forum_topics',AsyncMock(return_value=[])),
              patch.object(server,'messages',history)):
            response = await server.api(request)
            self.assertEqual(json.loads(response.text), {'id':'-3'})
            self.assertIsInstance(fake.call_args.args[0], server.functions.messages.CheckChatInviteRequest)
            request.match_info['action'] = 'sync'
            request.json.return_value = {'sources':['-1','-2','','','','-3']}
            result = json.loads((await server.api(request)).text)
            self.assertEqual(result['reviews'], [{'groupId':'-2'},{'groupId':'-3'}])
            self.assertEqual(result['references'], [])
            self.assertTrue(all(call.kwargs['since'] is None for call in history.call_args_list))
            request.json.return_value = dict(sources=['-1','-2','-3','',''])
            await server.api(request)
            self.assertIsNotNone(history.call_args.kwargs['since'])

            request.json.return_value = dict(sources=['','','','','','-1','-2'],regular=['-3'],syncId='test-progress')
            result = json.loads((await server.api(request)).text)
            self.assertEqual(result['profiles'], [])
            self.assertEqual(result['reviews'], [{'groupId':'-1'},{'groupId':'-2'}])
            self.assertEqual(result['references'], [{'groupId':'-3'}])
            self.assertIsNotNone(history.call_args.kwargs['since'])

            request.match_info['action'] = 'syncProgress'
            status = json.loads((await server.api(request)).text)
            self.assertEqual((status['index'],status['total'],status['group']), (3,3,'-3'))
            request.json.return_value = {'syncId':'other'}
            self.assertEqual(json.loads((await server.api(request)).text), {})
