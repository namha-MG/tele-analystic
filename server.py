import asyncio, base64, io, re, secrets, time
from pathlib import Path
from aiohttp import web
import qrcode
from qrcode.image.svg import SvgPathImage
from telethon import TelegramClient, errors, functions, types
from telethon.sessions import MemorySession
import os

HOST = '127.0.0.1:8765'
token = secrets.token_urlsafe(32)
client = task = None
state = {'phase':'off'}
groups, photos = {}, {}
lock = asyncio.Lock()
sync_progress = {}
session_file = Path(os.getenv('LOCALAPPDATA',Path.home()))/'TeleScope'/'telegram.session'
avatars = {}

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
    update('loading', name=me.first_name or 'Telegram',uid=str(me.id))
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
    avatars.clear()
    update('off')

async def messages(key,limit,images,progress=None,since=None,**filters):
    rows = []
    async for m in client.iter_messages(groups[key],limit=limit,**filters):
        if since is not None and m.date.timestamp() < since:
            break
        has_media = images is not None and (m.photo or m.video) and not getattr(m.media,'ttl_seconds',None)
        if not m.raw_text and not has_media:
            continue
        photo = ''
        if has_media:
            photo = f'{key}_{m.id}'
            images[photo] = m
        links = [getattr(e,'url','') for e in (m.entities or [])]
        rows.append(dict(text=m.raw_text or '', source=groups[key].title, date=int(m.date.timestamp()*1000),
                         messageId=m.id,replyId=m.reply_to_msg_id,groupId=key,video=bool(photo and m.video),links=links, album=str(m.grouped_id or ''),photo=photo))
        if progress is not None:
            progress['count'] = len(rows)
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
            topics[t.id] = dict(id=t.id,title=t.title,date=int(t.date.timestamp()*1000),head=t.top_message)
        sync_progress['topics'] = len(topics)
        last = fresh[-1]
        offset,topic_id = last.top_message,last.id
        date = last.date if page.order_by_create_date else next(
            (m.date for m in page.messages if m.id==offset and getattr(m,'date',None)),last.date)
    return list(topics.values())

def make_client(data):
    session=MemorySession()
    if data==defaults():
        session_file.parent.mkdir(parents=True,exist_ok=True)
        session=str(session_file)
    return TelegramClient(session,int(data['id']),data['hash'],device_model='Tele Analytic Local',
                          connection_retries=1,flood_sleep_threshold=0)

async def restore(app):
    global client
    if session_file.is_file() and defaults():
        client=make_client(defaults())
        await client.connect()
        if await client.is_user_authorized():
            await connected()

async def profile_media(username):
    if not re.fullmatch('[a-zA-Z][a-zA-Z0-9_]{3,31}',username):
        raise ValueError('Username không hợp lệ.')
    result=[]
    async for photo in client.iter_profile_photos('@'+username):
        key=f'@{username}:{photo.id}'
        avatars[key]=photo
        result.append(dict(key=key,video=bool(photo.video_sizes),source='Hồ sơ Telegram',
                           date=int(photo.date.timestamp()*1000)))
    return result

async def media_response(data):
    key=data['key']
    full=data.get('full',False)
    if key.startswith('@'):
        name,_,pid=key.partition(':')
        if not pid:
            body=await client.download_profile_photo(name,bytes)
            if not body:
                raise web.HTTPNotFound()
            return web.Response(body=body,content_type='image/jpeg')
        if key not in avatars:
            await profile_media(name[1:])
        media=avatars.get(key)
        video=bool(media and media.video_sizes)
    else:
        media=photos.get(key)
        if not media:
            group,mid=key.split('_')
            media=await client.get_messages(groups[group],ids=int(mid))
        video=bool(media and media.video)
    if not media or getattr(getattr(media,'media',None),'ttl_seconds',None):
        raise web.HTTPNotFound()
    thumb=None
    if not full:
        sizes=(media.video.thumbs if getattr(media,'video',None) else getattr(getattr(media,'photo',media),'sizes',None)) or []
        sizes=[s for s in sizes if isinstance(s,(types.PhotoSize,types.PhotoSizeProgressive))]
        if not sizes:
            raise web.HTTPNotFound()
        thumb=next((s for s in sizes if s.type=='m'),sizes[-1]).type
    body=await client.download_media(media,bytes,thumb=thumb)
    if not body:
        raise web.HTTPNotFound()
    return web.Response(body=body,content_type='video/mp4' if full and video else 'image/jpeg')

async def api(request):
    global client,task
    if request.headers.get('X-Local') != token or request.headers.get('Origin')!='http://'+HOST:
        raise web.HTTPForbidden()
    action = request.match_info['action']
    data = await request.json()
    if action=='syncProgress':
        return web.json_response(sync_progress if data.get('syncId')==sync_progress.get('syncId') else {})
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
                client = make_client(data)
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
                elif action=='reviewInvite':
                    from telethon.utils import get_peer_id
                    if data.get('username'):
                        entity = await client.get_entity('@'+data['username'])
                    else:
                        check = await client(functions.messages.CheckChatInviteRequest(data['hash']))
                        if not isinstance(check,types.ChatInviteAlready):
                            raise ValueError('Tài khoản chưa tham gia nhóm này.')
                        entity = check.chat
                    key = str(get_peer_id(entity))
                    if key not in groups:
                        raise ValueError('Hãy tải lại danh sách nhóm và thử lại.')
                    return web.json_response(dict(id=key))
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
                    rows = await messages(data['group'],100,photos,reply_to=int(data['topic']),offset_id=int(data.get('offset',0)),min_id=int(data.get('minId',0)))
                    return web.json_response(dict(rows=rows,next=rows[-1]['messageId'] if rows else 0))
                elif action=='search':
                    rows = await messages(data['group'],50,None,since=time.time()-86400,search='@'+data['username'])
                    return web.json_response(dict(rows=rows))
                elif action=='sync':
                    a,b,*extra = data['sources']
                    regular = data.get('regular',[])
                    cutoff = time.time()-86400
                    review_ids = [b,*extra[3:]]
                    references_ids = extra[:3]+regular
                    selected = [k for k in (a,*review_ids,*references_ids) if k]
                    if (not a and not regular) or len(set(selected))!=len(selected) or any(k not in groups for k in selected):
                        raise ValueError('Kiểm tra quyền truy cập và chọn các nguồn khác nhau.')
                    images = {}
                    stats = {}
                    started = time.monotonic()
                    def report(key):
                        sync_progress.clear()
                        sync_progress.update(syncId=data.get('syncId'),stats=stats,group=key,index=selected.index(key)+1,total=len(selected),count=0)
                    if a:
                        report(a)
                    topics = await forum_topics(groups[a]) if a else []
                    if topics:
                        stats[a] = dict(count=0,elapsed=round((time.monotonic()-started)*1000))
                    async def history(key,limit,media):
                        begin = started if key==a else time.monotonic()
                        report(key)
                        mark=int(data.get('marks',{}).get(key,0))
                        rows = await messages(key,None if mark else limit,media,progress=sync_progress,min_id=mark,
                                              since=cutoff if key in references_ids else None)
                        stats[key] = dict(count=len(rows),elapsed=round((time.monotonic()-begin)*1000))
                        return rows
                    profiles = [] if not a or topics else await history(a,None,images)
                    references = []
                    reviews = []
                    for key in review_ids:
                        if key:
                            reviews.extend(await history(key,None,None))
                    for key in references_ids:
                        if key:
                            references.extend(await history(key,None,images))
                    photos.clear()
                    photos.update(images)
                    return web.json_response(dict(profiles=profiles,reviews=reviews,topics=topics,references=references,stats=stats))
                elif action=='profileMedia':
                    return web.json_response(await profile_media(data['username']))
                elif action=='photo':
                    return await media_response(data)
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
    if task and not task.done():
        task.cancel()
        await asyncio.gather(task,return_exceptions=True)
    if client:
        await client.disconnect()

app=web.Application(middlewares=[local])
app.router.add_get('/',home)
for path in ['app.js','style.css','data.js','cache.js','portraits.png']:
    app.router.add_get('/'+path,lambda request,p=path:web.FileResponse(p))
app.router.add_post('/api/{action}',api)
app.on_startup.append(restore)
app.on_cleanup.append(cleanup)
if __name__=='__main__':
    web.run_app(app,host='127.0.0.1',port=8765,access_log=None)
