import {TelegramClient,WebCryptoProvider,Long,Message,getMarkedPeerId,PeersIndex,networkMiddlewares} from '@mtcute/web'
import QR from 'qrcode'
import {phoneFlow,normalizeNumber} from './phone.mjs'
import encrypted from './config.lock.json'

const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
export async function unlock(secret){
 try{
  const key=await crypto.subtle.importKey('raw',bytes(secret.replaceAll('-','+').replaceAll('_','/')),'AES-GCM',false,['decrypt'])
  const buf=bytes(encrypted)
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},key,buf.slice(12))
  return JSON.parse(new TextDecoder().decode(plain))
 }catch{throw Error('Không mở được cấu hình. Hãy kiểm tra lại đường dẫn riêng.')}
}

let client,abort,resolvePassword,config,photos=new Map(),peers=new Map()
let state={phase:'off'}
let phoneStep,restoring
const sessionName='telescope-telegram-v1'
window.addEventListener('storage',e=>{
 if(e.key===sessionName&&e.newValue===null)location.reload()
})
function createClient(id,hash){
 abort=new AbortController()
 return new TelegramClient({apiId:Number(id),apiHash:hash,storage:sessionName,network:{middlewares:middlewares()},
  crypto:new WebCryptoProvider({wasmInput:new URL('./mtcute.wasm',import.meta.url)})})
}
async function restore(){
 const expected=localStorage.getItem(sessionName)
 if(!expected||!config)return
 client=createClient(config.id,config.hash)
 try{
  await client.connect()
  const me=await client.getMe()
  if(String(me.id)!==expected)throw Error('SESSION_REVOKED')
  await authorized(me)
 }catch(e){
  await client.destroy()
  client=null
  if(!/AUTH_KEY_UNREGISTERED|SESSION_REVOKED|SESSION_EXPIRED|AUTH_KEY_DUPLICATED|USER_DEACTIVATED/i.test(e.text||e.message))throw e
  await forget()
  state={phase:'off',revoked:true}
 }
}
async function forget(){
 localStorage.removeItem(sessionName)
 await new Promise((resolve,reject)=>{
  const req=indexedDB.deleteDatabase(sessionName)
  req.onsuccess=resolve
  req.onerror=()=>reject(req.error)
  req.onblocked=()=>setTimeout(()=>reject(Error('Hãy đóng các tab TeleScope khác để xóa phiên.')),4000)
 })
}
function notifyWait(seconds,automatic){
 window.dispatchEvent(new CustomEvent('telegram-wait',{detail:{seconds,automatic}}))
}
function middlewares(){
 const settings=async(ctx,next)=>{
  if(/^auth\./.test(ctx.request._)){
   ctx.params={...ctx.params,floodSleepThreshold:0}
  }
  return next(ctx)
 }
 return [settings,...networkMiddlewares.basic({floodWaiter:{
  maxWait:60000,maxRetries:2,minStoredWait:0,
  onBeforeWait:(_,seconds)=>notifyWait(seconds,true)
 }})]
}
function reportWait(e){
 const seconds=Number(e.seconds||/FLOOD(?:_PREMIUM)?_WAIT_(\d+)/i.exec(e.message)?.[1])
 if(!seconds)return false
 notifyWait(seconds,false)
 return true
}
async function authorized(user){
 const uid=String(user.id)
 localStorage.setItem(sessionName,uid)
 state={phase:'loading',name:user.firstName,uid}
 try{await groups()}catch(e){reportWait(e);state={phase:'ready',uid,name:user.firstName,choices:[],warning:'Không tải được nhóm. Bấm Tải lại nhóm.'}}
}
async function groups(){
 const found=new Map(),choices=[]
 for await(const {peer} of client.iterDialogs({archived:'keep'})){
  if(peer.type!=='chat')continue
  found.set(String(peer.id),peer.inputPeer)
  choices.push([String(peer.id),peer.displayName])
 }
 peers=found
 state={phase:'ready',name:state.name,uid:state.uid,choices}
}
async function signIn(tg,controller){
 const signal=controller.signal
 let warning=''
 try{
  await tg.connect()
  if(signal.aborted)return
  const user=await tg.signInQr({
   abortSignal:signal,
   onUrlUpdated(url){
    const image=QR.create(url)
    const size=image.modules.size
    let path=''
    for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(image.modules.get(y,x))path+='M'+x+' '+y+'h1v1h-1z'
    state={phase:'qr',image:btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 '+(size+8)+' '+(size+8)+'" shape-rendering="crispEdges"><path d="'+path+'"/></svg>')}
   },
   password:()=>new Promise((resolve,reject)=>{
    state={phase:'password',warning}
    resolvePassword=resolve
    signal.addEventListener('abort',()=>reject(signal.reason),{once:true})
   }),
   invalidPasswordCallback(){warning='Mật khẩu hai bước chưa đúng.'}
  })
  if(signal.aborted)return
  await authorized(user)
 }catch(e){
  if(!signal.aborted)state={phase:'expired',warning:reportWait(e)?'Hãy tạo lại QR khi hết thời gian chờ.':'Không kết nối được Telegram. Kiểm tra mạng và thông tin API rồi thử lại.'}
 }
}
async function messages(id,limit,media,peer=peers.get(id),items=null,minId=0,onCount,since=0){
 const rows=[]
 for await(const m of items||client.iterHistory(peer,{limit:minId?Infinity:limit,minId})){
  if(m.id<=minId||m.date.getTime()<since)break
  const photo=media&&['photo','video'].includes(m.media?.type)&&!m.media.ttlSeconds?id+'_'+m.id:''
  if(photo)media.set(photo,m.media)
  if(photo||m.text)rows.push({messageId:m.id,replyId:m.raw?.replyTo?.replyToMsgId,groupId:id,text:m.text||'',source:state.choices?.find(([key])=>id===key)?.[1]||m.chat.displayName,date:m.date.getTime(),album:m.groupedIdUnique||'',photo,video:!!photo&&m.media.type==='video',
    links:m.entities.filter(e=>e.kind==='text_link').map(e=>e.params.url)})
  if(onCount&&(rows.length===1||rows.length%100===0))onCount(rows.length)
 }
 return rows
}
const avatars=new Map()
async function profileMedia(username){
 const items=[]
 let offset=0
 const user=await client.getUser('@'+username)
 while(true){
  const page=await client.getProfilePhotos(user.inputPeer,{offset,limit:100})
  for(const photo of page){
   const key='@'+username+':'+photo.id.toString()
   avatars.set(key,photo)
   items.push({key,video:photo.isAnimatedAvatar,date:photo.date.getTime(),source:'Hồ sơ Telegram'})
  }
  if(!page.length||!page.next||page.next<=offset||page.next>=page.total)break
  offset=page.next
 }
 if(!items.length&&user.photo)items.push({key:'@'+username,video:false,source:'Ảnh đại diện'})
 return items
}
async function mediaBlob({key,full}){
 let media=photos.get(key)
 if(key.startsWith('@')){
  const [name,id]=key.split(':')
  if(!id)media=(await client.getUser(name)).photo?.big
  else{
   if(!avatars.has(key))await profileMedia(name.slice(1))
   media=avatars.get(key)
  }
 }else if(!media){
  const [group,mid]=key.split('_')
  if(!peers.has(group))throw Error('Không có quyền xem ảnh.')
  const [m]=await client.getMessages(peers.get(group),[Number(mid)])
  media=m?.media
 }
 if(!media||media.ttlSeconds)throw Error('Không có ảnh hiển thị.')
 let file=media,type='image/jpeg'
 if(media.type==='video'){
  if(full)type=media.mimeType==='image/gif'?'image/gif':'video/mp4'
  else file=media.getThumbnail('m')||media.getThumbnail('s')||media.getThumbnail('x')
 }else if(full&&media.isAnimatedAvatar){
  file=media.getThumbnail('u')
  type='video/mp4'
 }else if(!full&&media.type==='photo')file=media.getThumbnail('m')||media
 if(!file)throw Error('Không có ảnh xem trước.')
 return new Blob([await client.downloadAsBuffer(file)],{type})
}
async function close(){
 if(!client)return
 if(['loading','ready'].includes(state.phase))await client.logOut()
 abort.abort()
 await client.destroy()
 client=null
 phoneStep=resolvePassword=null
 peers.clear()
 photos.clear()
 avatars.clear()
 state={phase:'off'}
 await forget()
}
export async function api(action,data,secret,report=()=>{}){
 const key=PUBLIC_TELEGRAM_APP_KEY||secret
 if(key&&!config)config=await unlock(key)
 if(!client&&state.phase==='off'&&localStorage.getItem(sessionName)){
  restoring??=restore().finally(()=>{restoring=null})
 }
 if(restoring)await restoring
 if(action==='login'||action==='phone'){
  if(state.phase==='ready')return {...state,configured:Boolean(config)}
  if(action==='phone')normalizeNumber(data.phone)
  const {id,hash}=data.id!==undefined?data:config||{}
  if(!/^\d{1,10}$/.test(id)||!/^\w{32}$/.test(hash))throw Error('Kiểm tra API ID và API Hash.')
  await close()
  client=createClient(id,hash)
  if(action==='phone'){
   state={phase:'phone'}
   phoneStep=phoneFlow(client,abort.signal)
   try{await client.connect()}catch{throw Error('Không kết nối được Telegram. Kiểm tra mạng rồi thử lại.')}
  }else{
   state={phase:'starting'}
   signIn(client,abort)
  }
 }
 if(phoneStep&&['phone','code','resend','password'].includes(action)){
  const next=await phoneStep(action,data)
  if(next.user){
   phoneStep=null
   await authorized(next.user)
  }else state=next
 }else if(action==='password'){
  state={phase:'loading'}
  resolvePassword(data.password)
 }else if(action==='logout')await close()
 else if(action==='groups')await groups()
 else if(action==='reviewInvite'){
  if(data.username){
   const chat=await client.getFullChat('@'+data.username)
   const id=String(chat.id)
   if(!peers.has(id))throw Error('Chỉ đọc được nhóm đã tham gia. Hãy tải lại danh sách nhóm.')
   return {id}
  }
  const invite=await client.call({_: 'messages.checkChatInvite',hash:data.hash})
  if(invite._!=='chatInviteAlready')throw Error('Tài khoản chưa tham gia nhóm này.')
  const id=String(getMarkedPeerId(invite.chat.id,invite.chat._==='channel'?'channel':'chat'))
  if(!peers.has(id))throw Error('Hãy tải lại danh sách nhóm và thử lại.')
  return {id}
 }
 else if(action==='bio'){
  const user=await client.getFullUser('@'+data.username)
  const channel=user.personalChannel
  if(channel)peers.set(String(channel.id),channel.inputPeer)
  return {bio:user.bio||'',linked:channel?String(channel.id):'',title:channel?.displayName}
 }else if(action==='schedule'){
  const group=await client.getFullChat(peers.get(data.group)??data.group)
  if(group.type!=='chat')throw Error('Liên kết này không phải nhóm hoặc kênh.')
  const rows=await messages(data.group,100,null,group.inputPeer)
  if(group.pinnedMsgId){
   const [pin]=await client.getMessages(group.inputPeer,[group.pinnedMsgId])
   if(pin?.text)rows.push({text:pin.text,date:pin.date.getTime(),source:group.displayName})
  }
  return {name:group.displayName,about:group.bio||'',rows}
 }else if(action==='topic'){
  const peer=peers.get(data.group)
  const res=await client.call({_: 'messages.getReplies',peer,msgId:data.topic,
   offsetId:data.offset||0,offsetDate:0,addOffset:0,limit:100,maxId:0,minId:data.minId||0,hash:Long.ZERO})
  const index=PeersIndex.from(res)
  const items=res.messages.filter(m=>m._!=='messageEmpty').map(m=>new Message(m,index))
  return {rows:await messages(data.group,100,photos,peer,items),next:items.at(-1)?.id||0}
 }else if(action==='search'){
  const peer=peers.get(data.group)
  const items=await client.searchMessages({chatId:peer,query:'@'+data.username,limit:50,minDate:new Date(Date.now()-86400000)})
  return {rows:await messages(data.group,50,null,peer,items)}
 }else if(action==='sync'){
  const [a,b,c,d,e,...moreReviews]=data.sources
  const regular=data.regular||[]
  const cutoff=Date.now()-86400000
  const selected=[...data.sources,...regular].filter(Boolean)
  if((!a&&!regular.length)||new Set(selected).size!==selected.length||selected.some(k=>!peers.has(k)))throw Error('Kiểm tra quyền truy cập và chọn các nguồn khác nhau.')
  const next=new Map()
  const order=[a,b,...moreReviews,c,d,e,...regular].filter(Boolean)
  const stats={}
  const started=Date.now()
  const status=(group,count=0)=>report({group,index:order.indexOf(group)+1,total:order.length,count,stats})
  if(a)status(a)
  const board=a&&await client.getFullChat(peers.get(a))
  const topics=[],seen=new Set()
  if(board?.isForum){
   let offset
   do{
    const page=await client.getForumTopics(board.inputPeer,{offset,limit:100})
    const count=seen.size
    for(const t of page){
     if(seen.has(t.id))continue
     seen.add(t.id)
     topics.push({id:t.id,title:t.title,date:t.date.getTime(),head:t.raw.topMessage})
    }
    report({group:a,index:1,total:order.length,topics:topics.length})
    if(count===seen.size)break
    offset=page.next
   }while(offset)
  }
  if(topics.length)stats[a]={count:0,elapsed:Date.now()-started}
  const history=async(id,limit,media)=>{
   const begin=id===a?started:Date.now()
   status(id)
   const rows=await messages(id,limit,media,peers.get(id),null,data.marks?.[id]||0,n=>status(id,n),[c,d,e,...regular].includes(id)?cutoff:0)
   stats[id]={count:rows.length,elapsed:Date.now()-begin}
   status(id,rows.length)
   return rows
  }
  const profiles=!a||topics.length?[]:await history(a,Infinity,next)
  let reviews=[]
  for(const id of [b,...moreReviews])if(id)reviews=reviews.concat(await history(id,Infinity))
  let references=[]
  for(const k of [c,d,e,...regular])if(k)references=references.concat(await history(k,Infinity,next))
  photos=next
  return {profiles,reviews,topics,references,stats}
 }else if(action==='profileMedia')return profileMedia(data.username)
 else if(action==='photo')return mediaBlob(data)
 return {...state,configured:Boolean(config)}
}
