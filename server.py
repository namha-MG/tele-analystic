import asyncio, base64, io, re, secrets
from pathlib import Path
from aiohttp import web
import qrcode
from qrcode.image.svg import SvgPathImage
from telethon import TelegramClient, errors, functions, types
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

async def messages(key,limit,images,**filters):
    rows = []
    async for m in client.iter_messages(groups[key],limit=limit,**filters):
        if not m.raw_text and not (images is not None and m.photo):
            continue
        photo = ''
        if images is not None and m.photo:
            photo = f'{key}_{m.id}'
            images[photo] = m
        links = [getattr(e,'url','') for e in (m.entities or [])]
        rows.append(dict(text=m.raw_text or '', source=groups[key].title, date=int(m.date.timestamp()*1000),
                         messageId=m.id,links=links, album=str(m.grouped_id or ''),photo=photo))
    return rows

async def forum_topics(entity):
    topics = {}
    if not getattr(entity,'forum',False):
        return []
    date,offset,topic_id = None,0,0
    while True:
        page = await client(functions.messages.GetForumTopicsRequest(entity,date,offset,topic_id,100))
        fresh = [t for t in page.topics if isinstance(t,types.ForumTopic) and t.id not in topics]
        if not fresh:
            break
        for t in fresh:
            topics[t.id] = dict(id=t.id,title=t.title,date=int(t.date.timestamp()*1000))
        last = fresh[-1]
        offset,topic_id = last.top_message,last.id
        date = last.date if page.order_by_create_date else next(
            (m.date for m in page.messages if m.id==offset and getattr(m,'date',None)),last.date)
    return list(topics.values())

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
                elif action=='bio':
                    username = data.get('username','')
                    if not re.fullmatch('[a-zA-Z][a-zA-Z0-9_]{3,31}',username):
                        raise ValueError('Username không hợp lệ.')
                    user = await client.get_entity('@'+username)
                    if not isinstance(user,types.User):
                        raise ValueError('Đây không phải tài khoản cá nhân.')
                    result = await client(functions.users.GetFullUserRequest(user))
                    full = result.full_user
                    channel = next((c for c in result.chats if c.id==full.personal_channel_id),None)
                    linked = ''
                    if channel and isinstance(channel,types.Channel):
                        from telethon.utils import get_peer_id
                        linked = str(get_peer_id(channel))
                        groups[linked] = channel
                    return web.json_response(dict(bio=full.about or '',linked=linked,title=channel.title if linked else ''))
                elif action=='schedule':
                    key = data['group']
                    invite = re.fullmatch(r'https://t\.me/(?:\+|joinchat/)([\w-]+)',key)
                    if invite:
                        check = await client(functions.messages.CheckChatInviteRequest(invite[1]))
                        if not isinstance(check,types.ChatInviteAlready):
                            raise ValueError('Bạn chưa tham gia nhóm này.')
                        entity = check.chat
                        key = str(entity.id)
                        groups[key] = entity
                    elif re.fullmatch('@[a-zA-Z][a-zA-Z0-9_]{3,31}',key):
                        entity = await client.get_entity(key)
                        if not isinstance(entity,types.Channel):
                            raise ValueError('Liên kết này không phải nhóm hoặc kênh.')
                        groups[key] = entity
                    else:
                        entity = groups[key]
                    req = (functions.channels.GetFullChannelRequest(entity) if isinstance(entity,types.Channel)
                           else functions.messages.GetFullChatRequest(entity.id))
                    full = (await client(req)).full_chat
                    rows = await messages(key,100,None)
                    if full.pinned_msg_id:
                        pin = await client.get_messages(entity,ids=full.pinned_msg_id)
                        if pin and pin.raw_text:
                            rows.append(dict(text=pin.raw_text,date=int(pin.date.timestamp()*1000),source=entity.title))
                    return web.json_response(dict(name=entity.title,about=full.about or '',rows=rows))
                elif action=='topic':
                    rows = await messages(data['group'],100,photos,reply_to=int(data['topic']),offset_id=int(data.get('offset',0)))
                    return web.json_response(dict(rows=rows,next=rows[-1]['messageId'] if rows else 0))
                elif action=='search':
                    rows = await messages(data['group'],50,None,search='@'+data['username'])
                    return web.json_response(dict(rows=rows))
                elif action=='sync':
                    a,b,*extra = data['sources']
                    selected = [k for k in (a,b,*extra) if k]
                    if not a or len(selected)>5 or len(set(selected))!=len(selected) or any(k not in groups for k in selected):
                        raise ValueError('Chọn bảng vàng và các nguồn khác nhau.')
                    images = {}
                    topics = await forum_topics(groups[a])
                    profiles = [] if topics else await messages(a,500,images)
                    references = []
                    reviews = await messages(b,1000,None) if b else []
                    for key in extra:
                        if key:
                            references.extend(await messages(key,500,images))
                    photos.clear()
                    photos.update(images)
                    return web.json_response(dict(profiles=profiles,reviews=reviews,topics=topics,references=references))
                elif action=='photo':
                    m = photos.get(data['key'])
                    if not m:
                        raise web.HTTPNotFound()
                    return web.Response(body=await client.download_media(m,bytes,thumb=-1),content_type='image/jpeg')
            return public_state()
        except web.HTTPException:
            raise
        except errors.FloodWaitError as e:
            return web.json_response({'error':error(e),'retryAfter':e.seconds},status=429)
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
