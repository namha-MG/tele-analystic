import {TelegramClient,MemoryStorage,WebCryptoProvider,Long,Message,PeersIndex,networkMiddlewares} from '@mtcute/web'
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
let phoneStep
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
 state={phase:'loading',name:user.firstName}
 try{await groups()}catch(e){reportWait(e);state={phase:'ready',name:user.firstName,choices:[],warning:'Không tải được nhóm. Bấm Tải lại nhóm.'}}
}
async function groups(){
 const found=new Map(),choices=[]
 for await(const {peer} of client.iterDialogs({archived:'keep'})){
  if(peer.type!=='chat')continue
  found.set(String(peer.id),peer.inputPeer)
  choices.push([String(peer.id),peer.displayName])
 }
 peers=found
 state={phase:'ready',name:state.name,choices}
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
async function messages(id,limit,media,peer=peers.get(id),items=null){
 const rows=[]
 for await(const m of items||client.iterHistory(peer,{limit})){
  const photo=media&&m.media?.type==='photo'?id+'_'+m.id:''
  if(photo)media.set(photo,m.media)
  if(photo||m.text)rows.push({text:m.text||'',source:state.choices?.find(([key])=>id===key)?.[1]||m.chat.displayName,date:m.date.getTime(),album:m.groupedIdUnique||'',photo,
    links:m.entities.filter(e=>e.kind==='text_link').map(e=>e.params.url)})
 }
 return rows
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
 state={phase:'off'}
}
export async function api(action,data,secret){
 const key=PUBLIC_TELEGRAM_APP_KEY||secret
 if(key&&!config)config=await unlock(key)
 if(action==='login'||action==='phone'){
  if(action==='phone')normalizeNumber(data.phone)
  const {id,hash}=data.id!==undefined?data:config||{}
  if(!/^\d{1,10}$/.test(id)||!/^\w{32}$/.test(hash))throw Error('Kiểm tra API ID và API Hash.')
  await close()
  client=new TelegramClient({apiId:Number(id),apiHash:hash,storage:new MemoryStorage(),network:{middlewares:middlewares()},
   crypto:new WebCryptoProvider({wasmInput:new URL('./mtcute.wasm',import.meta.url)})})
  abort=new AbortController()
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
   offsetId:data.offset||0,offsetDate:0,addOffset:0,limit:100,maxId:0,minId:0,hash:Long.ZERO})
  const index=PeersIndex.from(res)
  const items=res.messages.filter(m=>m._!=='messageEmpty').map(m=>new Message(m,index))
  return {rows:await messages(data.group,100,photos,peer,items),next:items.at(-1)?.id||0}
 }else if(action==='search'){
  const peer=peers.get(data.group)
  const items=await client.searchMessages({chatId:peer,query:'@'+data.username,limit:50})
  return {rows:await messages(data.group,50,null,peer,items)}
 }else if(action==='sync'){
  const [a,b,...extra]=data.sources
  const selected=data.sources.filter(Boolean)
  if(!a||new Set(selected).size!==selected.length||selected.some(k=>!peers.has(k)))throw Error('Chọn bảng vàng và các nguồn khác nhau.')
  const next=new Map()
  const board=await client.getFullChat(peers.get(a))
  const topics=[],seen=new Set()
  if(board.isForum){
   let offset
   do{
    const page=await client.getForumTopics(board.inputPeer,{offset,limit:100})
    const count=seen.size
    for(const t of page){
     if(seen.has(t.id))continue
     seen.add(t.id)
     topics.push({id:t.id,title:t.title,date:t.date.getTime()})
    }
    if(count===seen.size)break
    offset=page.next
   }while(offset)
  }
  const profiles=topics.length?[]:await messages(a,500,next)
  const reviews=b?await messages(b,1000):[]
  const references=[]
  for(const k of extra)if(k)references.push(...await messages(k,500,next))
  photos=next
  return {profiles,reviews,topics,references}
 }else if(action==='photo'){
  return new Blob([await client.downloadAsBuffer(photos.get(data.key))],{type:'image/jpeg'})
 }
 return {...state,configured:Boolean(config)}
}
