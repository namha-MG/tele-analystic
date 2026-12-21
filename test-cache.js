const {JSDOM}=require('jsdom')
const {indexedDB}=require('fake-indexeddb')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const read=name=>fs.readFileSync(name,'utf8')
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function waitFor(check){
 for(let i=0;i<120;i++){
  if(check())return
  await sleep(20)
 }
 throw Error('Timeout '+check)
}
function page(){
 const dom=new JSDOM(read('index.html'),{url:'https://example.org/tele-analystic/',runScripts:'outside-only'})
 const w=dom.window
 w.indexedDB=indexedDB
 w.IntersectionObserver=class {
  constructor(callback){this.callback=callback}
  observe(target){
   if(target.matches('.media-count'))this.callback([{target,isIntersecting:true}])
  }
  disconnect(){}
 }
 Object.defineProperty(w.document,'hidden',{value:false})
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.onclose?.()}
 w.matchMedia=()=>({matches:false})
 for(const file of ['data.js','cache.js','app.js'])vm.runInContext(read(file),dom.getInternalVMContext())
 return w
}
const session={phase:'ready',uid:'42',name:'Test',choices:[['1','Board'],['2','Review'],['3','Prices']]}
const ids=['1','2','3']
let head=10,topics=0,profiles=0,marks
async function mock(action,data){
 if(action==='state')return session
 if(action==='sync'){
  marks=data.marks
  return {topics:[{id:5,head,title:'Test'}],profiles:[],
   references:[{messageId:9,groupId:'3',date:1,text:'@testdemo 600k',source:'Prices'}],
   reviews:[{messageId:9,groupId:'2',date:2,text:'@testdemo review',source:'Review'}]}
 }
 if(action==='topic'){
  topics++
  assert.equal(data.minId,head===10?0:10)
  return {rows:[{groupId:'1',messageId:head,date:head,text:head===10?'@testdemo':'',photo:'1_'+head,video:head===11}],next:0}
 }
 if(action==='profileMedia'){
  profiles++
  return [{key:'@testdemo:1',source:'Hồ sơ Telegram',video:true}]
 }
 if(action==='logout')return {}
 throw Error(action)
}
async function testSession(){
 const w=page()
 const marker='telescope-telegram-v1'
 w.localStorage.setItem(marker,'42')
 let accountId=42
 class FakeClient{
  constructor(opts){assert.equal(opts.storage,marker)}
  async connect(){}
  async destroy(){}
  async logOut(){}
  async getMe(){return {id:accountId,firstName:'Mock'}}
  async *iterDialogs(){yield {peer:{id:1,displayName:'Board',type:'chat'}}}
 }
 const ctx=domContext()
 function domContext(){
  return vm.createContext({window:w,indexedDB,localStorage:w.localStorage,TelegramClient:FakeClient,
   AbortController,URL,setTimeout,WebCryptoProvider:class {},networkMiddlewares:{basic:()=>[]}})
 }
 const source=read('browser.mjs')
 vm.runInContext(source.slice(source.indexOf('let client,'),source.indexOf('export async function api')).replace('import.meta.url',"'https://example.org/'")+";config={id:123,hash:'test'}",ctx)
 await ctx.restore()
 assert.equal(vm.runInContext('state.uid',ctx),'42')
 await ctx.close()
 assert.equal(w.localStorage.getItem(marker),null)
 w.localStorage.setItem(marker,'42')
 accountId=99
 await ctx.restore()
 assert.equal(vm.runInContext('state.revoked',ctx),true)
 assert.equal(w.localStorage.getItem(marker),null)
 w.close()
}
async function run(){
 await testSession()
 const view=page()
 view.document.querySelector('#massage').value='yes'
 view.document.querySelector('#overnight').value='no'
 view.document.querySelector('#overnight').dispatchEvent(new view.Event('input',{bubbles:true}))
 assert.equal(view.document.querySelectorAll('article').length,1)
 view.document.querySelector('article').click()
 assert.match(view.document.querySelector('.tariffs').textContent,/Massage 90 phút/)
 const dialog=view.document.querySelector('dialog')
 dialog.getBoundingClientRect=()=>({left:10,right:200,top:10,bottom:300})
 dialog.dispatchEvent(new view.MouseEvent('click',{clientX:20,clientY:20}))
 assert.ok(dialog.open)
 dialog.dispatchEvent(new view.MouseEvent('click',{clientX:5,clientY:20}))
 assert.equal(dialog.open,false)
 view.close()
 const auto=page()
 const get=q=>auto.document.querySelector(q)
 const config={...session,uid:'777'}
 const called=[]
 auto.api=async(action,data)=>{
  if(action==='groups')return config
  assert.equal(action,'sync')
  called.push([...data.sources])
  return {profiles:[],reviews:[],references:[],topics:[]}
 }
 await auto.login(config)
 get('dialog').dispatchEvent(new auto.MouseEvent('click',{clientX:5}))
 assert.ok(get('dialog').open)
 get('#go').click()
 await waitFor(()=>!get('#go').disabled)
 assert.match(get('#error').textContent,/chọn nhóm hồ sơ/)
 get('#a').value=get('#b').value='2'
 get('#go').click()
 await waitFor(()=>!get('#go').disabled)
 assert.match(get('#error').textContent,/một lần/)
 get('#b').value='1'
 const reload=get('#groups')
 reload.click()
 await waitFor(()=>!reload.isConnected)
 assert.equal(called.length,0)
 await get('#go').onclick({currentTarget:get('#go')})
 const targets=['2','1','','','']
 assert.deepEqual(called,[targets])
 await auto.startDashboard(config)
 assert.deepEqual(called,[targets,targets])
 get('#configure').click()
 assert.deepEqual([...auto.document.querySelectorAll('dialog select')].map(s=>s.value),targets)
 get('#a').value='3'
 get('#b').value=''
 await get('#go').onclick({currentTarget:get('#go')})
 assert.deepEqual(called[2],['3','','','',''])
 await auto.startDashboard({...config,choices:session.choices.slice(0,2)})
 assert.equal(called.length,3)
 assert.equal(get('#a').value,'')
 assert.match(get('#error').textContent,/không còn/)
 auto.close()
 const first=page()
 first.api=mock
 first.login(session,true)
 await first.sync(ids)
 assert.equal(topics,1)
 await waitFor(()=>first.document.querySelector('.media-count').textContent.includes('1 video'))
 assert.equal(first.document.querySelector('.media-count').textContent,'1 ảnh 1 video')
 first.document.querySelector('article button').click()
 first.document.querySelector('article').click()
 await waitFor(()=>first.document.querySelectorAll('.tile').length===2)
 assert.equal(profiles,1)
 const second=page()
 second.api=mock
 await second.restoreDashboard()
 assert.equal(topics,1)
 assert.equal(marks['2'],9)
 assert.equal(marks['3'],9)
 assert.ok(second.document.querySelector('.saved'))
 head=11
 await second.sync(ids,true)
 assert.equal(topics,2)
 const db=second.eval('archive')
 const snap=await db.get('42','snapshot')
 assert.equal(snap.items[0].reviews.length,1)
 assert.equal(snap.items[0].price,600000)
 assert.equal(snap.count,1)
 assert.equal(await db.get('99','snapshot'),undefined)
 assert.equal(second.document.querySelector('.media-count').textContent,'1 ảnh 2 video')
 second.document.querySelector('article').click()
 assert.equal(profiles,1)
 assert.equal(second.document.querySelectorAll('.tile').length,3)
 second.document.querySelectorAll('.gallery .actions button')[2].click()
 assert.equal(second.document.querySelectorAll('.tile').length,2)
 assert.equal(second.document.querySelectorAll('.tile b').length,2)
 second.document.querySelectorAll('.gallery .actions button')[0].click()
 second.document.querySelector('.tile').click()
 const stage=second.document.querySelector('.stage')
 const counter=()=>second.document.querySelector('.viewer small').textContent
 function swipe(dx,dy=0,multi=false){
  const start={clientX:150,clientY:150,identifier:1}
  const end={clientX:150+dx,clientY:150+dy,identifier:1}
  stage.dispatchEvent(Object.assign(new second.Event('touchstart'),{touches:multi?[start,end]:[start]}))
  stage.dispatchEvent(Object.assign(new second.Event('touchend'),{touches:[],changedTouches:[end]}))
 }
 assert.equal(counter(),'1 / 3')
 swipe(-110)
 assert.equal(counter(),'2 / 3')
 swipe(-12)
 swipe(70,120)
 swipe(-120,0,true)
 assert.equal(counter(),'2 / 3')
 swipe(110)
 assert.equal(counter(),'1 / 3')
 swipe(110)
 assert.equal(counter(),'3 / 3')
 swipe(-110)
 assert.equal(counter(),'1 / 3')
 second.document.querySelector('.viewer').close()
 await db.clear()
 assert.equal(await db.get('42','snapshot'),undefined)
 first.close()
 second.close()
 console.log('IndexedDB recovery, account isolation, incremental topics, media filters and clearing passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
