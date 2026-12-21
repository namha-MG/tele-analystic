import {TelegramClient,MemoryStorage,WebCryptoProvider} from '@mtcute/web'
import QR from 'qrcode'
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
async function groups(){
 const found=new Map(),choices=[]
 for await(const {peer} of client.iterDialogs()){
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
  state={phase:'loading',name:user.firstName}
  try{await groups()}catch{if(!signal.aborted)state={phase:'ready',name:user.firstName,warning:'Không tải được nhóm. Bấm Tải lại nhóm.'}}
 }catch{
  if(!signal.aborted)state={phase:'expired',warning:'Không kết nối được Telegram. Kiểm tra mạng và thông tin API rồi thử lại.'}
 }
}
async function messages(id,limit,media){
 const rows=[]
 for await(const m of client.iterHistory(peers.get(id),{limit})){
  const photo=media&&m.media?.type==='photo'?String(m.id):''
  if(photo)media.set(photo,m.media)
  if(photo||m.text)rows.push({text:m.text||'',date:m.date.getTime(),album:m.groupedIdUnique||'',photo,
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
 peers.clear()
 photos.clear()
 state={phase:'off'}
}
export async function api(action,data,secret){
 if(secret&&!config)config=await unlock(secret)
 if(action==='login'){
  const {id,hash}=data.id!==undefined?data:config||{}
  if(!/^\d{1,10}$/.test(id)||!/^\w{32}$/.test(hash))throw Error('Kiểm tra API ID và API Hash.')
  await close()
  client=new TelegramClient({apiId:Number(id),apiHash:hash,storage:new MemoryStorage(),
   crypto:new WebCryptoProvider({wasmInput:new URL('./mtcute.wasm',import.meta.url)})})
  abort=new AbortController()
  state={phase:'starting'}
  signIn(client,abort)
 }else if(action==='password'){
  state={phase:'loading'}
  resolvePassword(data.password)
 }else if(action==='logout')await close()
 else if(action==='groups')await groups()
 else if(action==='sync'){
  const [a,b]=data.sources
  if(a===b||!peers.has(a)||!peers.has(b))throw Error('Chọn hai nhóm khác nhau.')
  const next=new Map()
  const profiles=await messages(a,500,next)
  const reviews=await messages(b,1000)
  photos=next
  return {profiles,reviews}
 }else if(action==='photo'){
  return new Blob([await client.downloadAsBuffer(photos.get(data.key))],{type:'image/jpeg'})
 }
 return {...state,configured:Boolean(config)}
}
