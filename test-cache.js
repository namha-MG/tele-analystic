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
   references:[{messageId:9,groupId:'3',date:Date.now()-10000,text:'@testdemo 600k',source:'Prices'}],
   reviews:[{messageId:9,groupId:'2',date:2,text:'@testdemo review rất hài lòng',source:'Review'}]}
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
async function testDayWindow(){
 const w=page()
 const now=Date.now(),old=now-90000000
 const msg=(groupId,date,text)=>({groupId,date,text,messageId:1,source:groupId})
 const payload={sources:['board','review','price','','','more'],regular:[{id:'ordinary'}],
  profiles:[msg('board',old,'@demo_user 600k')],
  reviews:[msg('review',old,'Review @demo_user rất tốt'),msg('more',old,'Review @demo_user rất tốt')],
  references:[msg('price',now,'@demo_user 900k'),msg('ordinary',now,'@other_user 500k')]}
 const inWindow=w.recentSources(payload,now)
 assert.equal(inWindow(msg('price',now-86400000,'')),true)
 assert.equal(inWindow(msg('ordinary',now-86400001,'')),false)
 const oldReview={text:'Lời chào mỗi ngày. Chúc các anh có trải nghiệm tuyệt vời'}
 const genuine={text:'Review @demo_user rất tốt'}
 const stored={reviews:[oldReview,genuine],items:[{reviews:[oldReview,genuine]}],ordinary:[{reviews:[oldReview]}]}
 assert.equal(w.cleanCachedReviews(stored),true)
 assert.deepEqual(stored.reviews,[genuine])
 assert.deepEqual(stored.items[0].reviews,[genuine])
 assert.equal(stored.ordinary[0].reviews.length,0)
 const snap=await w.collectDelta(payload,null)
 assert.equal(snap.items[0].price,900000)
 assert.equal(snap.ordinary.length,2)
 for(const row of [...snap.history,...snap.items[0].posts])row.date=old
 const delta=await w.collectDelta({...payload,profiles:[],reviews:[]},snap)
 assert.equal(delta.count,0)
 assert.equal(delta.items[0].price,600000)
 assert.equal(delta.reviews.length,2)
 assert.equal(delta.ordinary.length,0)
 assert.equal(w.pruneExpired(snap),true)
 w.restorePrice(snap.items[0])
 assert.equal(snap.items[0].price,600000)
 assert.equal(snap.history.length,3)
 assert.equal(snap.ordinary.length,0)
 assert.equal(snap.items[0].reviews.length,2)
 const web=read('browser.mjs')
 const messages=vm.runInNewContext(web.slice(web.indexOf('async function messages('),web.indexOf('const avatars='))+';messages',{state:{choices:[['price','Prices']]}})
 async function* stream(){
  for(const date of [now,old])yield {id:10,date:new Date(date),text:'test',entities:[]}
  throw Error('Read past cutoff')
 }
 const rows=await messages('price',Infinity,null,{},stream(),0,null,now-86400000)
 assert.equal(rows.length,1)
 w.close()
}
async function run(){
 await testDayWindow()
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
 assert.deepEqual([...auto.document.querySelectorAll('#baseGroups select')].map(s=>s.value),[...targets,''])
 get('#a').value='3'
 get('#b').value=''
 await get('#go').onclick({currentTarget:get('#go')})
 assert.deepEqual(called[2],['3','','','',''])
 await auto.startDashboard({...config,choices:session.choices.slice(0,2)})
 assert.equal(called.length,3)
 assert.equal(get('#a').value,'')
 assert.match(get('#error').textContent,/không còn/)
 auto.close()
 const progress=page(),findProgress=q=>progress.document.querySelector(q)
 progress.login({...session,uid:'990'},true)
 progress.api=async()=>({profiles:[],reviews:[],references:[],topics:[]})
 await progress.sync(ids)
 let finish
 progress.api=()=>new Promise(resolve=>{finish=resolve})
 const pending=progress.sync(ids,true)
 progress.reportGroup({group:'2',index:2,total:3,count:750})
 findProgress('#configure').click()
 assert.ok(findProgress('#go').disabled)
 assert.ok(findProgress('#sync').disabled)
 assert.match(findProgress('#panel .syncStatus').textContent,/2\/3.*Review.*750/)
 assert.equal(findProgress('#panel progress').value,1)
 assert.equal(findProgress('#panel .groupTable tbody').rows.length,3)
 assert.match(findProgress('#panel .groupTable').textContent,/Đang đọc/)
 findProgress('#regularLinks').value='@test_group'
 finish({profiles:[],reviews:[],references:[],topics:[]})
 await pending
 assert.match(findProgress('#panel .syncStatus').textContent,/Đồng bộ xong lúc/)
 assert.equal(findProgress('#regularLinks').value,'@test_group')
 assert.equal(findProgress('#go').disabled,false)
 assert.equal(findProgress('#sync').disabled,false)
 assert.equal(findProgress('#panel progress'),null)
 progress.api=async()=>{throw Error('Lỗi thử nghiệm')}
 await progress.sync(ids,true)
 assert.match(findProgress('#panel .syncStatus').textContent,/không thành công/)
 assert.equal(findProgress('#go').disabled,false)
 progress.close()
 const feed=page()
 const find=q=>feed.document.querySelector(q)
 let pages=0
 feed.api=async(action,data)=>{
  if(action==='reviewInvite'){
   assert.equal(data.hash,'example123')
   return {id:'3'}
  }
  if(action==='topic'){
   pages++
   const messageId=data.offset?2:3
   return {rows:[{groupId:'1',messageId,date:messageId,text:data.offset?'Review rất hài lòng':'@demo_user 600k'}],next:data.offset?0:3}
  }
  assert.equal(action,'sync')
  assert.deepEqual([...data.sources],['1','2','','','','3'])
  const outside={groupId:'3',messageId:1,date:6,text:'Review @other_user tốt',source:'Extra'}
  return {topics:[{id:10,head:3,title:'Demo'}],profiles:[],references:[],reviews:[
   {groupId:'2',messageId:20,date:20,text:'@demo_user',source:'Old'},
   {groupId:'2',messageId:21,date:21,text:'Em chào các anh, em tên Hạ. @demo_user chúc các anh trải nghiệm tuyệt vời',source:'Old'},
   {groupId:'3',messageId:22,date:22,text:'Chào mừng bạn đến với đại gia đình! Chúc bạn trải nghiệm vui vẻ.',source:'Extra'},
   outside,outside,{groupId:'2',messageId:1,date:4,text:'Review @demo_user đẹp',source:'Old'},
   {groupId:'3',messageId:2,replyId:1,date:7,text:'Đúng ảnh',source:'Extra'},
   {groupId:'3',messageId:3,date:8,text:'Review chưa rõ tài khoản, rất hài lòng',source:'Extra'}]}
 }
 feed.login({...session,uid:'888'},true)
 find('#a').value='1'
 find('#b').value='2'
 find('#reviewInvite').value='https://t.me/+example123'
 await find('#go').onclick({currentTarget:find('#go')})
 assert.equal(pages,2)
 assert.equal(feed.eval('list.length'),1)
 assert.equal(feed.eval('list[0].reviews.length'),2)
 find('nav button:nth-child(4)').click()
 assert.equal(find('#summary span').textContent,'5')
 assert.equal(feed.document.querySelectorAll('#grid details').length,3)
 assert.match(find('#grid').textContent,/other_user/)
 find('#reviewSource').value='3'
 find('#reviewSource').dispatchEvent(new feed.Event('input',{bubbles:true}))
 assert.equal(find('#summary span').textContent,'3')
 find('#search input').value='dung anh'
 find('#search input').dispatchEvent(new feed.Event('input',{bubbles:true}))
 assert.equal(find('#summary span').textContent,'1')
 assert.match(find('#grid').textContent,/other_user/)
 find('nav button').click()
 assert.equal(feed.document.querySelectorAll('#grid article').length,1)
 feed.close()
 const multi=page(),query=q=>multi.document.querySelector(q)
 const session2={...session,uid:'989',choices:[['10','First'],['11','Second'],['12','West'],['13','East'],['14','Other']]}
 let lookups=0
 multi.api=async(action,data)=>{
  if(action==='reviewInvite'){
   lookups++
   return {id:({first:'10',second:'11',west:'12',east:'13'})[data.hash||data.username]}
  }
  if(action==='profileMedia')return []
  assert.equal(action,'sync')
  assert.deepEqual([...data.sources],['','','','','','10','11'])
  assert.deepEqual([...data.regular],['12','13','14'])
  const entry=(groupId,messageId,text)=>({groupId,messageId,text,date:Date.now()-10000+messageId,source:'Test'})
  return {profiles:[],reviews:[entry('10',1,'Review @demo_user rất tốt'),entry('11',2,'Vừa gặp @demo_user rất tốt')],references:[
   entry('12',1,'@demo_user 600k'),entry('13',2,'@demo_user 700k\nKV: Cầu Giấy'),
   entry('13',3,'@another_user 900k\nKhu vực: Quận 1'),
   entry('14',4,'@none_user 500k'),entry('12',5,'Review @demo_user hài lòng')]}
 }
 multi.login(session2,true)
 query('#reviewInvite').value='https://t.me/+first\nhttps://t.me/+second'
 query('#regularLinks').value='https://t.me/+west | Hà Đông\nhttps://t.me/east'
 query('#regularChoice').value='14'
 query('#addRegular').click()
 await query('#go').onclick({currentTarget:query('#go')})
 assert.equal(query('dialog').open,false,query('#error').textContent)
 assert.equal(lookups,4)
 assert.equal(query('#summary span').textContent,'3')
 assert.equal(multi.eval("ordinary.find(p=>p.id==='demo_user').reviews.length"),3)
 for(const [area,user] of [['Cầu Giấy','demo_user'],['Hà Đông','demo_user'],['Quận 1','another_user'],['Chưa rõ khu vực','none_user']]){
  query('#area').value=area
  query('#area').dispatchEvent(new multi.Event('input',{bubbles:true}))
  assert.equal(query('#summary span').textContent,'1')
  assert.ok(query('article').textContent.includes(user))
 }
 query('article .save').click()
 query('nav button:nth-child(3)').click()
 assert.ok(query('article').textContent.includes('none_user'))
 await multi.startDashboard(session2)
 query('#configure').click()
 assert.equal(query('#reviewInvite').value,'https://t.me/+first\nhttps://t.me/+second')
 assert.match(query('#regularLinks').value,/west \| Hà Đông/)
 await query('#go').onclick({currentTarget:query('#go')})
 assert.equal(lookups,4)
 assert.equal(query('dialog').open,false,query('#error').textContent)
 multi.api=async(action,data)=>{
  if(action==='profileMedia')return []
  assert.equal(action,'sync')
  assert.equal(data.marks['12'],5)
  assert.equal(data.marks['13'],undefined)
  assert.equal(data.marks['10'],1)
  return {profiles:[],references:[],reviews:[],topics:[]}
 }
 query('#configure').click()
 query('#regularLinks').value='https://t.me/+west | Hà Đông'
 await query('#go').onclick({currentTarget:query('#go')})
 assert.equal(query('dialog').open,false,query('#error').textContent)
 assert.equal(query('#summary span').textContent,'1')
 assert.equal(multi.eval('ordinary[0].id'),'demo_user')
 multi.close()
 const first=page()
 first.api=mock
 first.login(session,true)
 await first.sync(ids)
 assert.equal(topics,1)
 await waitFor(()=>first.document.querySelector('.media-count').textContent.includes('1 video'))
 assert.equal(first.document.querySelector('.media-count').textContent,'1 ảnh 1 video')
 const card=()=>first.document.querySelector('article .pic')
 assert.equal(card().dataset.photo,'@testdemo:1')
 assert.equal(card().dataset.fallback,'1_10')
 assert.match(first.pic({id:'abcde',photos:['post']}),/data-photo="@abcde"/)
 first.document.querySelector('article button').click()
 first.document.querySelector('article').click()
 await waitFor(()=>first.document.querySelectorAll('.tile').length===2)
 assert.equal(profiles,1)
 assert.equal(first.document.querySelector('#panel .pic').dataset.photo,'@testdemo:1')
 await waitFor(()=>first.eval('mediaRequests.size')===0)
 const refresh=first.document.querySelector('#refreshMedia')
 first.api=async()=>[{key:'@testdemo:2',video:true}]
 await refresh.onclick()
 assert.equal(card().dataset.photo,'@testdemo:2')
 assert.equal(first.document.querySelector('#panel .pic').dataset.photo,'@testdemo:2')
 first.api=async()=>[]
 await refresh.onclick()
 assert.equal(card().dataset.photo,'1_10')
 first.api=async()=>[{key:'@testdemo:1',video:true}]
 await refresh.onclick()
 const cached={price:300000,posts:[
  {text:'Ck 300 tưởng 300 k',date:2,rates:[300000]},
  {text:'Massage Full : 1,5 triệu 70 phút',date:1,rates:[1500000]}
 ]}
 first.restorePrice(cached)
 assert.equal(cached.price,1500000)
 assert.match(first.info({...cached,id:'testdemo'}),/1\.500\.000/)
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
