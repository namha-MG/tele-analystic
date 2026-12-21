import asyncio, base64, io, re, secrets
from pathlib import Path
from aiohttp import web
import qrcode
from qrcode.image.svg import SvgPathImage
from telethon import TelegramClient, errors
from telethon.sessions import MemorySession

HOST = '127.0.0.1:8765'
token = secrets.token_urlsafe(32)
client = task = None
state = {'phase':'off'}
groups, photos = {}, {}
lock = asyncio.Lock()

def defaults():
    try:
        lines = Path(__file__).with_name('.env').read_text(encoding='utf-8-sig').splitlines()
    except FileNotFoundError:
        return {}
    values = {}
    for line in lines:
        key, _, value = line.partition('=')
        values[key.strip()] = value.strip()
    if values.get('TELEGRAM_API_ID') and values.get('TELEGRAM_API_HASH'):
        return {'id':values['TELEGRAM_API_ID'], 'hash':values['TELEGRAM_API_HASH']}
    return {}

def public_state():
    return web.json_response({**state, 'configured':bool(defaults())})

def update(phase, **fields):
    state.clear()
    state.update(phase=phase, **fields)

async def connected():
    me = await client.get_me()
    update('loading', name=me.first_name or 'Telegram')
    try:
        await dialogs()
    except Exception as e:
        state.update(warning=error(e))
    state.update(phase='ready')

async def dialogs():
    choices = []
    found = {}
    async for d in client.iter_dialogs():
        if d.is_group or d.is_channel:
            found[str(d.id)] = d.entity
            choices.append([str(d.id),d.name])
    groups.clear()
    groups.update(found)
    state.update(choices=choices)

def error(e):
    if isinstance(e,errors.FloodWaitError):
        return f'Telegram yêu cầu chờ {e.seconds} giây.'
    if isinstance(e,errors.PasswordHashInvalidError):
        return 'Mật khẩu hai bước chưa đúng.'
    return 'Không thể kết nối. Kiểm tra mạng, API và quyền truy cập nhóm. ('+type(e).__name__+')'

async def scan():
    try:
        for _ in range(5):
            qr = await client.qr_login()
            out = io.BytesIO()
            qrcode.make(qr.url,image_factory=SvgPathImage).save(out)
            update('qr',image=base64.b64encode(out.getvalue()).decode())
            try:
                await qr.wait()
                return await connected()
            except asyncio.TimeoutError:
                continue
        update('expired')
    except errors.SessionPasswordNeededError:
        update('password')
    except Exception as e:
        if state['phase']=='ready':
            state.update(warning=error(e))
        else:
            update('expired', warning=error(e))

async def stop():
    global task,client
    if task and not task.done():
        task.cancel()
        await asyncio.gather(task,return_exceptions=True)
    if client:
        if await client.is_user_authorized():
            if not await client.log_out():
                raise ValueError('Không thể đăng xuất. Hãy kiểm tra Thiết bị trong Telegram.')
        await client.disconnect()
    task = client = None
    groups.clear()
    photos.clear()
    update('off')

async def messages(key,limit,images):
    rows = []
    async for m in client.iter_messages(groups[key],limit=limit):
        if not m.raw_text and not (images is not None and m.photo):
            continue
        photo = ''
        if images is not None and m.photo:
            photo = str(m.id)
            images[photo] = m
        links = [getattr(e,'url','') for e in (m.entities or [])]
        rows.append(dict(text=m.raw_text or '', date=int(m.date.timestamp()*1000),
                         links=links, album=str(m.grouped_id or ''),photo=photo))
    return rows

async def api(request):
    global client,task
    if request.headers.get('X-Local') != token or request.headers.get('Origin')!='http://'+HOST:
        raise web.HTTPForbidden()
    action = request.match_info['action']
    data = await request.json()
    if action=='state':
        return public_state()
    async with lock:
        try:
            if action=='logout':
                await stop()
            elif action=='login' and state['phase'] in ('off','expired'):
                if data == {}:
                    data = defaults()
                if not re.fullmatch(r'\d{1,10}',data.get('id','')) or not re.fullmatch(r'[a-fA-F0-9]{32}',data.get('hash','')):
                    raise ValueError('Kiểm tra API ID và API Hash (32 ký tự).')
                await stop()
                client = TelegramClient(MemorySession(),int(data['id']),data['hash'],
                    device_model='Tele Analytic Local',connection_retries=1,flood_sleep_threshold=0)
                await client.connect()
                update('starting')
                task = asyncio.create_task(scan())
            elif action=='password' and state['phase']=='password':
                await client.sign_in(password=data['password'])
                await connected()
            elif state['phase']=='ready':
                if action=='groups':
                    await dialogs()
                    state.pop('warning',None)
                elif action=='sync':
                    a,b = data['sources']
                    if a==b or a not in groups or b not in groups:
                        raise ValueError('Chọn hai nhóm khác nhau.')
                    images = {}
                    profiles = await messages(a,500,images)
                    reviews = await messages(b,1000,None)
                    photos.clear()
                    photos.update(images)
                    return web.json_response(dict(profiles=profiles,reviews=reviews))
                elif action=='photo':
                    m = photos.get(data['key'])
                    if not m:
                        raise web.HTTPNotFound()
                    return web.Response(body=await client.download_media(m,bytes,thumb=-1),content_type='image/jpeg')
            return public_state()
        except web.HTTPException:
            raise
        except Exception as e:
            return web.json_response({'error':str(e) if type(e)==ValueError else error(e)},status=400)

@web.middleware
async def local(request,handler):
    if request.host!=HOST:
        raise web.HTTPForbidden()
    response=await handler(request)
    response.headers.update({'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
        'Content-Security-Policy':"default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"})
    return response

async def home(request):
    with open('index.html',encoding='utf-8-sig') as f:
        return web.Response(text=f.read().replace('LOCAL_TOKEN',token),content_type='text/html')

async def cleanup(app):
    await stop()

app=web.Application(middlewares=[local])
app.router.add_get('/',home)
for path in ['app.js','style.css','data.js','portraits.png']:
    app.router.add_get('/'+path,lambda request,p=path:web.FileResponse(p))
app.router.add_post('/api/{action}',api)
app.on_cleanup.append(cleanup)
if __name__=='__main__':
    web.run_app(app,host='127.0.0.1',port=8765,access_log=None)
