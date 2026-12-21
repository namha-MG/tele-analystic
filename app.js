const $=s=>document.querySelector(s)
const paths={
 image:'M3 4h18v16H3z M3 17l5-5 4 4 4-5 5 6 M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 film:'M2 5h14v14H2z M16 10l6-4v12l-6-4z',
 crown:'M2 5l5 6 5-8 5 8 5-6-3 13H5z M6 21h12',
 chat:'M21 11a9 9 0 0 1-13 8l-6 2 2-6a9 9 0 1 1 17-4Z M8 10h8M8 14h5',
 save:'M5 3h14v18l-7-5-7 5z', plane:'M2 11 22 3l-4 18-7-6 6-7-9 6z M11 15l-1 5 4-3',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
 price:'M3 5h18v14H3z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M6 12h.1M18 12h.1',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 sync:'M3 11a9 9 0 0 1 16-5l2 2M21 3v5h-5M21 13a9 9 0 0 1-16 5l-2-2M3 21v-5h5'
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=n=>n?n.toLocaleString('vi-VN')+' đ':'Chưa rõ'
const date=n=>new Date(n).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'})
const now=Date.now()
const demo=['Mai Anh','Hạ Vy','Ngọc Linh','Minh Thư','An Nhiên','Khánh Ly'].map((name,i)=>({
 name,id:fold(name).replace(' ','')+'_demo',sample:i,date:now-i*3600000,photos:[],
 posts:[{source:'Minh họa',date:now-i*3600000,text:['Massage 60 phút 800k\nQua đêm 2tr','Không massage\nQua đêm 1tr5','Massage 90 phút 1tr2\nKhông qua đêm','Không massage\nKhông qua đêm','Massage 45 phút 450k','Gói 90 phút 900k'][i]}],
 price:[800,500,1200,700,450,900][i]*1000,hours:['10:00 – 23:00','09:00 – 22:00','14:00 – 02:00','17:00 – 23:00','08:00 – 19:00','18:00 – 01:00'][i],
 reviews:Array.from({length:[4,3,5,2,3,4][i]},(_,j)=>({date:now-(i+1)*840000-j*86400000,text:[
 'Đúng giờ, nói chuyện nhẹ nhàng và dễ gần.','Phản hồi tin nhắn nhanh, hẹn lịch rất tiện.','Ảnh giống bên ngoài, phong cách thanh lịch.','Vui vẻ, nhiệt tình, lịch buổi tối khá kín.','Rất thân thiện, nên nhắn trước khi đến.','Lịch thay đổi, nhớ xác nhận lại trước giờ hẹn.','Thông tin trên bảng đúng với trải nghiệm của mình.','Hẹn cuối tuần, chờ khoảng mười phút.','Trả lời hơi chậm nhưng trao đổi rõ ràng.','Gặp lần thứ hai, vẫn rất đúng giờ.'][i+j]}))
}))
let syncState=null,syncing=false
let list=demo,ordinary=[],tab=0,saved=new Set(),sources=[],account,interval,images=new Map(),stamp=''
const nav=[...document.querySelectorAll('nav button')]
const token=$('meta[name=local]').content, local=location.host==='127.0.0.1:8765'&&token!=='LOCAL_TOKEN'
const secret=local?null:new URLSearchParams(location.hash.slice(1)).get('key')
let reviewInvite=new URLSearchParams(location.hash.slice(1)).get('review')||''
if(secret||reviewInvite)history.replaceState(null,'',location.pathname+location.search)
const dlg=$('dialog'),panel=$('#panel')
function modal(html,closeOutside=false){
 dlg.onclick=closeOutside?e=>{
  if(e.target!==dlg)return
  const {left,right,top,bottom}=dlg.getBoundingClientRect()
  if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)dlg.close()
 }:null
 panel.innerHTML=html
 $('#error').textContent=''
 if(!dlg.open)dlg.showModal()
 if(waitUntil>Date.now())paintWait()
 dlg.scrollTop=0
}
$('#close').onclick=()=>dlg.close()
dlg.onclose=()=>{clearInterval(interval);panel.replaceChildren();if(waitUntil>Date.now())paintWait()}
$('#logo').insertAdjacentHTML('afterbegin',icon('crown'))
$('#search').insertAdjacentHTML('afterbegin',icon('search'))
for(let i=0;i<58;i++)$('#hero').insertAdjacentHTML('beforeend','<i aria-hidden=true style="left:'+Math.random()*100+'%;top:'+Math.random()*95+'%;font-size:'+(i%7?6:16)+'px;animation-delay:-'+i%4+'s">✦</i>')
nav.forEach((b,i)=>{
 b.insertAdjacentHTML('afterbegin',icon(['crown','chat','save','user','image'][i]))
 b.onclick=()=>{tab=i;reset()}
})
function reset(){
 $('#search input').value=''
 document.querySelectorAll('#filters select').forEach(el=>el.selectedIndex=0)
 render()
}
function inTime(h,k){
 if(!k)return true
 if(!h)return false
 const [a,b]=h.split(' – ').map(x=>Number(x.slice(0,2))*60+Number(x.slice(3)))
 const d=new Date(),m=d.getHours()*60+d.getMinutes()
 const [lo,hi]=[[],[m,m+1],[360,720],[720,1080],[1080,1440]][k]
 return a<b?a<hi&&b>lo:a<hi||b>lo
}
function avatarKey(p,fallback){
 return p.accountMedia?.[0]?.key||(p.mediaUpdated&&fallback)||'@'+p.id
}
function pic(p){
 const i=p.sample
 if(i!=null)return '<div class="pic sample" style="background-position:'+i%3*50+'% '+(i<3?8:81)+'%">'
 const fallback=p.gallery?.find(m=>!m.video)?.key||p.photos[0]||''
 return '<div class="pic" data-user="'+esc(p.id)+'" data-photo="'+esc(avatarKey(p,fallback))+'" data-fallback="'+esc(fallback)+'">'
}
const serviceCache=new WeakMap()
function getServices(p){
 const old=serviceCache.get(p)
 if(old&&old.count===p.posts?.length&&old.bio===p.bioData&&old.result===p.result)return old.details
 const details=serviceDetails(p)
 serviceCache.set(p,{count:p.posts?.length,bio:p.bioData,result:p.result,details})
 return details
}
function serviceTable(p){
 const {rows}=getServices(p)
 return '<section class="tariffs"><h3>Bảng giá dịch vụ</h3>'+(rows.map(m=>'<div><span>'+esc(m.label)+'<small>'+esc(m.source||'Bài đăng')+(m.date?' · '+date(m.date):'')+'</small></span><b>'+m.rates.map(money).join('<br>')+'</b></div>').join('')||'<small>Chưa thấy giá trong văn bản đã đồng bộ.</small>')+'</section>'
}
function serviceTags(p){
 const {state}=getServices(p)
 const badge=(label,value)=>'<span class="'+value+'">'+label+' · '+({yes:'Có',no:'Không',unknown:'Chưa rõ'})[value]+'</span>'
 return '<div class="service-tags">'+badge('Massage',state.massage)+badge('Qua đêm',state.overnight)+'</div>'
}
function info(p){
 return '<div class="line"><div class="meta">'+icon('price')+money(p.price)+'</div><div class="meta">'+icon('clock')+(p.hours||'Chưa rõ giờ')+'</div></div>'+serviceTags(p)
}
const observer=new IntersectionObserver(entries=>entries.forEach(async e=>{
 if(!e.isIntersecting)return
 let el=e.target,key=el.dataset.photo
 observer.unobserve(el)
 if(!key)return
 try{
  if(!images.has(key))images.set(key,getMedia(key).then(blob=>URL.createObjectURL(blob)))
  const url=await images.get(key)
  if(el.dataset.photo===key)el.style.backgroundImage='url('+url+')'
 }catch{
  images.delete(key)
  if(el.dataset.photo!==key)return
  if(el.dataset.fallback&&el.dataset.fallback!==key){
   el.dataset.photo=el.dataset.fallback
   observer.observe(el)
  }else el.title='Không tải được ảnh'
 }
}))
function loadPhotos(){document.querySelectorAll('[data-photo]').forEach(el=>observer.observe(el))}
function mediaItems(p){
 return [...(p.accountMedia||[]),...(p.gallery||[])]
}
function mediaCount(p){
 const all=mediaItems(p)
 const videos=all.filter(m=>m.video).length
 const photos=p.sample!=null?1:all.length-videos
 const partial=p.sample==null&&!p.mediaUpdated
 const label=photos+' ảnh · '+videos+' video'+(partial?' · Chưa tính ảnh hồ sơ Telegram':'')
 return '<span class="media-count" data-user="'+esc(p.id)+'" title="'+label+'" aria-label="'+label+'">'+icon('image')+photos+' ảnh '+icon('film')+videos+' video'+(partial?' <span class="pending-count">+</span>':'')+'</span>'
}
const mediaRequests=new Map()
async function fetchProfileMedia(p){
 if(mediaRequests.has(p.id))return mediaRequests.get(p.id)
 const uid=account.uid
 const task=(async()=>{
  const entries=await api('profileMedia',{username:p.id})
  if(!Array.isArray(entries)||loggingOut||uid!==account?.uid)throw Error('Không tải được hồ sơ.')
  p.accountMedia=entries
  p.mediaUpdated=Date.now()
   for(const people of [list,ordinary]){
   const current=people.find(x=>x.id===p.id)
   if(current&&current!==p){current.accountMedia=entries;current.mediaUpdated=p.mediaUpdated}
  }
  for(const el of document.querySelectorAll('.pic[data-user]')){
   if(el.dataset.user!==p.id)continue
   const avatar=avatarKey(p,el.dataset.fallback)
   if(el.dataset.photo===avatar)continue
   el.dataset.photo=avatar
   el.style.backgroundImage=''
   observer.observe(el)
  }
  for(const el of document.querySelectorAll('.media-count')){
   if(el.dataset.user===p.id)el.outerHTML=mediaCount(p)
  }
  await persist()
 })()
 mediaRequests.set(p.id,task)
 try{await task}finally{mediaRequests.delete(p.id)}
}
let countQueue=Promise.resolve(),countPause=0
const visibleCounts=new WeakSet()
const countObserver=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  if(!isIntersecting){visibleCounts.delete(target);continue}
  if(visibleCounts.has(target))continue
  visibleCounts.add(target)
  countQueue=countQueue.then(async()=>{
   if(!target.isConnected||!visibleCounts.has(target)||loggingOut||Date.now()<countPause)return
   const p=(tab===4?ordinary:list).find(item=>item.id===target.dataset.user)
   if(!p||p.mediaUpdated||document.hidden)return
   await fetchProfileMedia(p)
  }).catch(e=>{if(e.limited)countPause=Math.max(waitUntil,Date.now()+60000)})
 }
})
function clearPhotos(){observer.disconnect();images.forEach(p=>p.then(url=>URL.revokeObjectURL(url)).catch(()=>{}));images.clear()}
function reviewTab(q,sample){
 const feed=sample?list.flatMap(p=>p.reviews.map(r=>({...r,owner:p.id,source:'Minh họa'}))).sort((a,b)=>b.date-a.date):snapshot?.reviews||[]
 const profiles=new Map([...ordinary,...list].map(p=>[p.id,p]))
 const select=$('#reviewSource'),selected=select.value
 const names=new Map(account?.choices)
 const groups=new Map()
 for(const m of feed)groups.set(m.groupId||'demo',names.get(m.groupId)||m.source||'Review')
 select.innerHTML='<option value="">Tất cả nguồn</option>'+[...groups].map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join('')
 if(groups.has(selected))select.value=selected
 const buckets=new Map()
 let count=0
 for(const m of feed){
  if(select.value&&select.value!==(m.groupId||'demo'))continue
  const id=m.owner||'',p=profiles.get(id)
  if(q&&!fold([p?.name,'@'+id,m.text,m.source].join(' ')).includes(q))continue
  if(!buckets.has(id))buckets.set(id,[])
  buckets.get(id).push(m)
  count++
 }
 $('#summary span').textContent=count
 const grid=$('#grid')
 grid.replaceChildren()
 for(const [id,messages] of buckets){
  const p=profiles.get(id),box=document.createElement('details')
  const label=p?p.name+' · @'+id:id?'@'+id:'Chưa xác định hồ sơ'
  box.innerHTML='<summary>'+esc(label)+' <b>'+messages.length+' bài</b><small>'+date(messages[0].date)+' · '+esc(messages[0].source||'Review')+'</small><span>'+esc(messages[0].text.slice(0,150))+'</span></summary>'
  if(p){
   const button=document.createElement('button')
   button.textContent='Xem hồ sơ'
   button.onclick=()=>detail(p)
   box.append(button)
  }
  box.ontoggle=()=>{
   if(!box.open||box.querySelector('.full'))return
   box.insertAdjacentHTML('beforeend',messages.map(m=>'<div class="full"><small>'+esc(m.source||'Review')+' · '+date(m.date)+'</small><p>'+esc(m.text)+'</p></div>').join(''))
  }
  grid.append(box)
 }
 if(!count)grid.innerHTML='<div class="empty">Không có review phù hợp. Kiểm tra nguồn trong Cấu hình nhóm.</div>'
}
function render(){
 const sample=list===demo
 $('#badge').textContent=sample?'✦  Dữ liệu mẫu':'●  Đồng bộ lúc '+stamp
 $('#account').innerHTML=icon('plane')+esc(account?.name||'Đăng nhập Telegram')
 const area=$('#area')
 area.hidden=tab!==4
 $('#filters').classList.toggle('areaFilters',tab===4)
 if(tab===4){
  const last=area.value
  const areas=[...new Set(ordinary.flatMap(p=>p.areas))].sort((a,b)=>a.localeCompare(b,'vi'))
  area.innerHTML='<option value="">Tất cả khu vực</option>'+areas.map(name=>'<option>'+esc(name)+'</option>').join('')
  if(areas.includes(last))area.value=last
 }
 const people=tab===4?ordinary.filter(p=>!area.value||p.areas.includes(area.value)):
  tab===2?[...new Map([...ordinary,...list].map(p=>[p.id,p])).values()]:list
 $('#hero h1').innerHTML=(tab===4?'Tổng hợp đào':'Bảng vàng')+' <span>✦</span>'
 const prices=people.filter(p=>p.price)
 const avg=prices.length?Math.round(prices.reduce((a,p)=>a+p.price,0)/prices.length):0
 $('#stats').innerHTML=[['user','Hồ sơ',people.length],['chat','Review',(!sample&&tab!==4&&snapshot?.reviews?.length)||people.reduce((a,p)=>a+p.reviews.length,0)],['price','Giá trung bình',money(avg)]].map(([k,s,n])=>'<div class="stat">'+icon(k)+'<div><small>'+s+'</small><b>'+n+'</b></div></div>').join('')
 nav.forEach((b,i)=>b.classList.toggle('active',i===tab))
 const q=fold($('#search input').value.trim()),k=$('#price').selectedIndex,t=$('#time').selectedIndex,s=$('#sort').selectedIndex
 const massage=$('#massage').value,overnight=$('#overnight').value
 let items=people.filter(p=>fold(p.name+' @'+p.id+' '+(p.areas||[]).join(' ')).includes(q)&&(!k||p.price&&[true,p.price<5e5,p.price>=5e5&&p.price<1e6,p.price>=1e6][k])&&inTime(p.hours,t)&&(tab!==2||saved.has(p.id))&&(!massage||getServices(p).state.massage===massage)&&(!overnight||getServices(p).state.overnight===overnight))
 let rows=items.flatMap(p=>tab===1?p.reviews.map(r=>({p,r})):[{p,r:p.reviews[0]}])
 rows.sort(({p:a,r:x},{p:b,r:y})=>s===3?b.reviews.length-a.reviews.length:s?(a.price&&b.price?(a.price-b.price)*(s===1?1:-1):Number(!!b.price)-Number(!!a.price)):tab===1?y.date-x.date:b.date-a.date)
 $('#summary').innerHTML='<div>'+['Danh sách hồ sơ','Review mới nhất','Hồ sơ đã lưu','Review đào','Tổng hợp đào'][tab]+' <span>'+rows.length+'</span></div>'+(sample?'':'<button id="sync">'+icon('sync')+' Cập nhật</button>')
 if(account?.uid){
  $('#summary').insertAdjacentHTML('beforeend','<button id="configure">Cấu hình nhóm</button>')
  $('#configure').onclick=()=>login(account,true)
 }
 if($('#sync'))$('#sync').onclick=()=>sync(sources)
 paintSync()
 $('#filters').classList.toggle('reviewFilters',tab===3)
 $('#reviewSource').hidden=tab!==3
 $('#grid').classList.toggle('reviewFeed',tab===3)
 $('#search input').placeholder=tab===3?'Tìm tên, @username hoặc nội dung review…':'Tìm tên hoặc @username…'
 if(tab===3){
  observer.disconnect()
  countObserver.disconnect()
  return reviewTab(q,sample)
 }
 if(!sample&&account?.topicSupport){
  $('#summary').insertAdjacentHTML('beforeend','<button id="enrich">Tra giá theo @</button>')
  $('#enrich').disabled=syncing
  $('#enrich').onclick=()=>enrichAll(people,sources)
 }
 observer.disconnect()
 countObserver.disconnect()
 $('#grid').innerHTML=rows.map(({p,r})=>'<article tabindex="0">'+pic(p)+'<span class="count">'+icon('chat')+p.reviews.length+' review</span><button aria-label="Lưu hồ sơ" aria-pressed="'+saved.has(p.id)+'" class="save '+(saved.has(p.id)?'saved':'')+'">'+icon('save')+'</button><div class="identity"><b>'+esc(p.name)+'</b><span>@'+p.id+'</span></div></div><div class="body">'+areaLabel(p)+info(p)+'<div class="review"><div class="meta">'+icon('chat')+(tab===1?esc(r.source||'Review'):'Review mới nhất')+'<small>'+(r?date(r.date):'')+'</small></div><div class="excerpt">'+esc(r?.text||'Chưa có review khớp')+'</div></div></div></article>').join('')||'<div class="empty">'+(tab===2&&!saved.size?'Nhấn biểu tượng lưu trên thẻ để giữ hồ sơ trên thiết bị này.':tab===4&&!ordinary.length?'Chưa có hồ sơ nhóm thường. Thêm nhóm trong Cấu hình nhóm.':!people.length&&tab!==4?'Chưa nhận diện được hồ sơ có một @username. Kiểm tra lại nhóm.':'Không tìm thấy kết quả. <button id="reset">Xóa bộ lọc</button>')+'</div>'
 if($('#reset'))$('#reset').onclick=reset
 document.querySelectorAll('article').forEach((el,i)=>{
  const {p,r}=rows[i]
  const count=el.querySelector('.count')
  count.insertAdjacentHTML('beforeend',mediaCount(p))
  if(!sample&&!p.mediaUpdated)countObserver.observe(count.lastElementChild)
  el.onclick=()=>detail(p,r)
  el.onkeydown=e=>{if(e.key==='Enter'&&e.target===el)detail(p,r)}
  el.querySelector('button').onclick=e=>{e.stopPropagation();saved.has(p.id)?saved.delete(p.id):saved.add(p.id);render();persist()}
 })
 loadPhotos()
}
function areaLabel(p){
 return p.areas?'<div class="areaLabel">'+esc(p.areas.join(' · '))+'</div>':''
}
function detail(p,r){
 modal('<h2>'+esc(p.name)+'</h2>'+pic(p)+'</div>'+areaLabel(p)+info(p)+'<p>'+(list===demo?'@'+p.id+' · Hồ sơ minh họa':'<a href="https://t.me/'+p.id+'" target="_blank" rel="noopener">@'+p.id+'</a>')+'</p>'+(p.text?'<details><summary>Bài gốc · '+date(p.date)+'</summary><p>'+esc(p.text)+'</p></details>':'')+'<h3>Review ('+p.reviews.length+')</h3>'+p.reviews.map(m=>'<div class="full"><small>'+esc(m.source||'Review')+' · '+date(m.date)+(r===m&&tab===1?' · Đang xem':'')+'</small><p>'+esc(m.text)+'</p></div>').join(''),true)
 loadPhotos()
 panel.querySelector('.service-tags').insertAdjacentHTML('afterend',serviceTable(p))
 if(list!==demo){galleryPanel(p);sourcePanel(p)}
 if(tab===1)panel.querySelectorAll('.full')[p.reviews.indexOf(r)]?.scrollIntoView()
}
$('#filters').oninput=render
render()
let waitUntil=0,waitTimer,autoResume=false
const waitNotice=document.createElement('div')
waitNotice.id='telegram-wait'
waitNotice.setAttribute('role','status')
function paintWait(){
 const left=Math.ceil((waitUntil-Date.now())/1000)
 if(left<=0){
  clearInterval(waitTimer)
  waitNotice.remove()
  return
 }
 const parent=dlg.open?dlg:document.body
 if(waitNotice.parentNode!==parent)parent.prepend(waitNotice)
 waitNotice.textContent='Telegram yêu cầu chờ '+left+' giây. '+(autoResume?'Web sẽ tự tiếp tục.':'Hãy thử lại khi hết giờ.')
}
function pauseTelegram(seconds,automatic){
 const until=Date.now()+1000*seconds
 if(until>=waitUntil){waitUntil=until;autoResume=automatic}
 clearInterval(waitTimer)
 waitTimer=setInterval(paintWait,500)
 paintWait()
}
window.addEventListener('telegram-wait',e=>pauseTelegram(e.detail.seconds,e.detail.automatic))
const waitError=()=>Object.assign(Error('Telegram đang giới hạn yêu cầu. Vui lòng đợi hết thời gian chờ.'),{limited:true})
function waitSeconds(e){
 const match=[e.text,e.message].join(' ').match(/(?:FLOOD(?:_PREMIUM|_TEST_PHONE)?_WAIT_|yêu cầu chờ )(\d+)/i)
 return Number(e.seconds||match?.[1]||0)
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let nextLookup=0
async function api(action,data={}){
 const read=['sync','reviewInvite','topic','search','schedule','bio','photo','groups'].includes(action)
 if(action==='state'||action==='logout')return requestTelegram(action,data)
 const context=panel.firstElementChild
 const batch=enrichAll.batch
 for(let attempt=0;;attempt++){
  if(['search','bio','schedule','topic','profileMedia'].includes(action)){
   const planned=Math.max(nextLookup,Date.now())
   nextLookup=planned+(action==='topic'?300:1100)
   if(planned>Date.now())await sleep(planned-Date.now())
  }
  while(waitUntil>Date.now()){
   if(!read)throw waitError()
   await sleep(Math.min(1000,waitUntil-Date.now()))
   if((context&&!context.isConnected&&action!=='photo')||batch!==enrichAll.batch)throw Error('Đã dừng tra cứu.')
  }
  try{return await requestTelegram(action,data)}
  catch(e){
   const seconds=waitSeconds(e)
   if(!seconds)throw e
   const retry=local&&read&&seconds<=60&&attempt<2
   pauseTelegram(seconds,retry)
   if(!retry)throw waitError()
  }
 }
}
async function requestTelegram(action,data){
 if(!local){
  const web=await import('./browser.bundle.js?v=day1')
  return web.api(action,data,secret,action==='sync'?reportGroup:undefined)
 }
 const res=await fetch('/api/'+action,{method:'POST',headers:{'X-Local':token,'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(action==='photo'&&res.ok)return res.blob()
 const result=await res.json()
 if(!res.ok)throw Object.assign(Error(result.error||'Lỗi kết nối'),{seconds:result.retryAfter})
 return result
}
function fail(e){$('#error').textContent=e.limited?'':e.message}
function bind(id,fn){
 $(id).onclick=async e=>{
  const b=e.currentTarget
  b.disabled=true
  try{await fn()}catch(e){fail(e)}finally{b.disabled=false}
 }
}
function prefersPhone(){
 return !local&&matchMedia('(max-width: 800px), (pointer: coarse)').matches
}
function phoneScreen(s){
 const isCode=s.phase==='code'
 const input=isCode?
  '<label>Mã xác nhận<input id="entry" type="text" inputmode="'+(s.words?'text':'numeric')+'" autocomplete="one-time-code" autocapitalize="off" spellcheck="false" required></label>':
  '<label>Số điện thoại<input id="entry" type="tel" autocomplete="tel" placeholder="09xx xxx xxx hoặc +84…" required></label>'
 const intro=isCode?'Kiểm tra '+esc(s.via)+' cho số kết thúc bằng '+esc(s.end)+'. Quay lại tab này để nhập mã.':'Dùng số đã đăng ký Telegram. Telegram sẽ chọn cách gửi mã xác nhận.'
 modal('<h2>'+(isCode?'Nhập mã xác nhận':'Đăng nhập Telegram')+'</h2><p>'+intro+'</p>'+input+'<div class="actions"><button class="primary" id="continue">'+(isCode?'Xác nhận':'Nhận mã')+'</button><button id="switch">'+(isCode?'Đổi số':'Dùng mã QR')+'</button></div>'+(isCode&&s.retryAt?'<button id="resend">Gửi lại mã</button>':'')+'<p><small>Phiên và dữ liệu được lưu trên thiết bị này. Đăng xuất để xóa. Không chia sẻ mã đăng nhập với người khác.</small></p>')
 const field=$('#entry')
 async function submit(action,data){
  const buttons=[...panel.querySelectorAll('button')]
  const btn=$('#continue'),old=btn.textContent
  buttons.forEach(b=>b.disabled=true)
  btn.textContent='Đang xử lý…'
  $('#error').textContent=''
  try{
   const next=await api(action,data)
   if(field.isConnected&&dlg.open)login(next)
  }finally{
   buttons.forEach(b=>b.disabled=false)
   btn.textContent=old
   countdown()
  }
 }
 const resend=$('#resend')
 function countdown(){
  if(!resend||!resend.isConnected)return
  const left=Math.max(0,Math.ceil((s.retryAt-Date.now())/1000))
  resend.disabled=left>0||$('#continue').disabled
  resend.textContent=left?'Gửi lại sau '+left+' giây':'Gửi lại mã'
  if(!left)clearInterval(interval)
 }
 if(resend){
  interval=setInterval(countdown,1000)
  countdown()
  bind('#resend',()=>submit('resend'))
 }
 bind('#continue',()=>submit(isCode?'code':'phone',isCode?{code:field.value}:{phone:field.value}))
 bind('#switch',async()=>{
  if(isCode){await api('logout');return login({phase:'phone',configured:true})}
  await submit('login')
 })
 field.onkeydown=e=>{if(e.key==='Enter')$('#continue').click()}
}
function groupLines(groups=[]){
 return groups.map(g=>g.link+(g.area?' | '+g.area:'')).join('\n')
}
async function resolveGroups(text,stored=[],regular=false){
 const groups=new Map(),choices=new Map(account.choices)
 for(const [index,row] of text.split(/\r?\n/).entries()){
  if(!row.trim())continue
  const [link,area='']=row.split('|').map(x=>x.trim())
  const known=stored.find(g=>g.link===link&&choices.has(g.id))
  let id=known?.id||link.match(/^\[(-?\d+)\]/)?.[1]
  if(!id){
   const invite=link.match(/^https?:\/\/t\.me\/(?:\+|joinchat\/)([\w-]+)\/?$/i)
   const username=link.match(/^(?:https?:\/\/t\.me\/|@)([a-z][a-z0-9_]{3,31})\/?$/i)?.[1]
   if(!invite&&!username)throw Error('Link Telegram không hợp lệ ở dòng '+(index+1)+'.')
   id=(await api('reviewInvite',invite?{hash:invite[1]}:{username})).id
  }
  if(!choices.has(id))throw Error('Nhóm không còn trong danh sách. Hãy tải lại nhóm.')
  groups.set(id,{id,link,area:regular?area:''})
 }
 return [...groups.values()]
}
function login(s,settings=false,selected,config,draft){
 clearInterval(interval)
 if(!local&&(s.phase==='phone'||s.phase==='code'||(s.configured&&prefersPhone()&&['off','expired'].includes(s.phase)))){
  phoneScreen(s)
 }else if(s.phase==='ready'){
  if(!settings&&!account&&s.uid)return startDashboard(s)
  account={topicSupport:account?.topicSupport,...s}
  render()
  const choices=s.choices||[]
  selected??=sources
  config??=snapshot
  const savedLinks=config?.reviewLinks||[]
  const manualReview=selected.slice(5).find(id=>!savedLinks.some(g=>g.id===id))
  const fields=['Nhóm hồ sơ (Bảng vàng)','Nhóm review','Nhóm giá 1','Nhóm giá 2','Nhóm giá 3','Nhóm review bổ sung']
  const selectors=fields.map((label,i)=>{
   const options=choices.map(([id,name])=>'<option value="'+esc(id)+'" '+(id===(i===5?manualReview:selected[i])?'selected':'')+'>'+esc(name)+'</option>').join('')
   return '<label>'+label+'<select '+(i===0?'id="a"':i===1?'id="b"':'class="extra"')+'><option value="">'+(i?'Bỏ qua':'Chọn nhóm')+'</option>'+options+'</select></label>'
  }).join('')
  const groupOptions=choices.map(([id,n])=>'<option value="'+esc(id)+'">'+esc(n)+'</option>').join('')
  modal('<h2>Cấu hình nhóm · '+esc(s.name)+'</h2><p>Chọn Bảng vàng hoặc thêm nhóm thường. Đổi Bảng vàng sẽ xóa mục đã lưu.</p><div id="baseGroups">'+selectors+'</div>'+
   '<label>Link nhóm review · mỗi dòng một link<textarea rows="3" id="reviewInvite" placeholder="https://t.me/+…"></textarea></label>'+
   '<h3>Tổng hợp đào</h3><p>Nhóm thường và nhóm giá chỉ lấy tin trong 24 giờ gần nhất. Bảng vàng và các nhóm review giữ toàn bộ lịch sử.</p>'+
   '<div class="actions"><select id="regularChoice" aria-label="Chọn nhóm thường"><option value="">Chọn nhóm đã tham gia</option>'+groupOptions+'</select><button id="addRegular">Thêm nhóm</button></div>'+
   '<label>Nhóm thường · mỗi dòng một link<textarea id="regularLinks" rows="4" placeholder="https://t.me/… | Cầu Giấy"></textarea></label>'+
   '<small>Có thể thêm | Khu vực sau link nếu bài không ghi địa điểm. Xóa dòng để bỏ nhóm. Link lưu riêng trên trình duyệt theo tài khoản. Chỉ đọc nhóm đã tham gia.</small>'+
   '<div class="syncStatus" role="status" hidden></div><div class="actions" id="syncActions"><button class="primary" id="go">Lưu và đồng bộ</button><button id="groups">Tải lại nhóm</button><button id="out">Đăng xuất</button></div>')
  $('#reviewInvite').value=draft?.review??[groupLines(savedLinks),reviewInvite].filter(Boolean).join('\n')
  $('#regularLinks').value=draft?.regular??groupLines(config?.regular)
  $('#addRegular').onclick=()=>{
   const group=$('#regularChoice'),field=$('#regularLinks')
   if(!group.value)return
   const name=group.selectedOptions[0].text.replace(/[|\r\n]/g,' ')
   field.value=[field.value.trim(),'['+group.value+'] '+name].filter(Boolean).join('\n')
   group.value=''
   field.focus()
  }
  const values=()=>Array.from(panel.querySelectorAll('#baseGroups select'),el=>el.value)
  bind('#go',async()=>{
   if(syncing)return
   $('#error').textContent=''
   const ids=values(),field=$('#reviewInvite')
   const regularText=$('#regularLinks').value
   const reviewLinks=await resolveGroups(field.value,savedLinks)
   const regular=await resolveGroups(regularText,config?.regular,true)
   if(!dlg.open||!field.isConnected)return
   if(!ids[5])ids.pop()
   for(const g of reviewLinks)if(g.id!==ids[1]&&!ids.slice(5).includes(g.id))ids.push(g.id)
   const chosen=[...ids.filter(Boolean),...regular.map(g=>g.id)]
   if(!ids[0]&&!regular.length)throw Error('Hãy chọn nhóm hồ sơ hoặc thêm nhóm thường.')
   if(new Set(chosen).size!==chosen.length)throw Error('Mỗi nhóm chỉ được chọn một lần.')
   reviewInvite=''
   return sync(ids,false,false,{regular,reviewLinks})
  })
  bind('#groups',async()=>{
   const next=await api('groups')
   if(dlg.open&&$('#groups'))login(next,true,values(),config,{review:$('#reviewInvite').value,regular:$('#regularLinks').value})
  })
 }else if(s.phase==='password'){
  modal('<h2>Xác minh hai bước</h2><input type="password" id="pass" placeholder="Mật khẩu Telegram" autocomplete="off"><div class="actions"><button class="primary" id="verify">Xác nhận</button><button id="out">Hủy</button></div>')
  bind('#verify',async()=>login(await api('password',{password:$('#pass').value})))
  $('#pass').onkeydown=e=>{if(e.key==='Enter')$('#verify').click()}
 }else if(['starting','qr','loading'].includes(s.phase)){
  modal('<h2>Quét mã đăng nhập</h2><p>Telegram → Cài đặt → Thiết bị → Liên kết thiết bị máy tính.</p><small>Phiên và dữ liệu được lưu trên thiết bị. Đăng xuất để xóa.</small>'+(s.image?'<img class="qr" alt="QR Telegram" src="data:image/svg+xml;base64,'+s.image+'">':s.phase==='loading'?'Đang tải danh sách nhóm…':'Đang tạo mã…')+'<button id="out">Hủy</button>')
  if(!local&&s.configured&&s.phase!=='loading'){
   panel.insertAdjacentHTML('beforeend','<button class="secondary" id="usePhone">Dùng số điện thoại</button>')
   bind('#usePhone',async()=>{
    clearInterval(interval)
    await api('logout')
    login({phase:'phone',configured:true})
   })
  }
  interval=setInterval(async()=>{
   try{const next=await api('state');if(dlg.open&&$('#out')&&(next.phase!==s.phase||next.image!==s.image))login(next)}
   catch(e){clearInterval(interval);fail(e)}
  },1800)
 }else if(s.configured){
  modal('<h2>Đăng nhập Telegram</h2><p>Đã có cấu hình Telegram. Tạo mã QR rồi quét bằng điện thoại.</p><div class="actions"><button class="primary" id="qr">Tạo mã QR</button><button id="manual">Dùng API khác</button></div>')
  bind('#qr',async()=>login(await api('login')))
  bind('#manual',()=>login({...s,configured:false}))
 }else{
  modal('<h2>Đăng nhập Telegram</h2><p>'+(s.phase==='expired'?'Mã đã hết hạn. ':'')+'Lấy thông tin ứng dụng tại <a target="_blank" rel="noopener" href="https://my.telegram.org">my.telegram.org</a> → API development tools. Đăng xuất để xóa phiên và dữ liệu trên thiết bị này.</p><label>API ID<input id="id" inputmode="numeric" autocomplete="off"></label><label>API Hash<input id="hash" type="password" autocomplete="off"></label><button class="primary" id="qr">Tạo mã QR</button>')
  bind('#qr',async()=>login(await api('login',{id:$('#id').value.trim(),hash:$('#hash').value.trim()})))
 }
 if(s.warning)$('#error').textContent=s.warning
 if(s.phase==='ready'&&snapshot){
  const button=document.createElement('button')
  button.id='fullSync'
  button.textContent='Quét lại toàn bộ'
  button.onclick=()=>sync(sources,false,true)
  $('#syncActions').append(button)
 }
 if(s.phase==='ready')paintSync()
 if($('#out'))bind('#out',async()=>{
  loggingOut=true
  enrichAll.batch=Symbol()
  try{
   await api('logout')
   clearPhotos()
   await archive.clear()
   location.reload()
  }catch(e){loggingOut=false;throw e}
 })
}
let snapshot=null,loggingOut=false
const notice=text=>{$('#subtitle').textContent=text}
async function persist(){
 if(!snapshot||!account?.uid||loggingOut)return
 try{
  snapshot.saved=[...saved]
  await archive.put(account.uid,'snapshot',snapshot)
  return true
 }catch{notice('Không lưu được dữ liệu. Kiểm tra dung lượng trình duyệt.');return false}
}
async function restoreDashboard(){
 try{
  const s=await api('state')
  if(s.revoked)await archive.clear()
  if(s.phase!=='ready'){
   if(secret||reviewInvite||s.phase!=='off'||location.hash==='#login')login(s)
   return
  }
  await startDashboard(s)
 }catch{notice('Không khôi phục được phiên. Kiểm tra mạng và bấm Đăng nhập Telegram.')}
}
async function startDashboard(s){
 account={...s,topicSupport:true}
 const stored=s.uid&&await archive.get(s.uid,'snapshot').catch(()=>null)
 const ids=stored?.sources||[]
 const available=new Map(s.choices)
 const regularIds=(stored?.regular||[]).map(g=>g.id)
 if(!s.uid||(!ids[0]&&!regularIds.length)||[...ids,...regularIds].some(key=>key&&!available.has(key))){
  const warning=!s.uid?'Hãy cập nhật máy chủ cục bộ.':ids.length?'Có nhóm đã lưu không còn trong danh sách. Kiểm tra lại nguồn hoặc tải lại nhóm.':''
  login({...s,warning:s.warning||warning},true,ids,stored)
  return
 }
 const expired=pruneExpired(stored)
 if(cleanCachedReviews(stored)||expired)await archive.put(s.uid,'snapshot',stored).catch(()=>{})
 snapshot=stored
 saved=new Set(stored.saved)
 if(!ids[0])tab=4
 ordinary=stored.ordinary||[]
 list=stored.items
 for(const p of [...list,...(stored.ordinary||[])])restorePrice(p)
 sources=ids
 stamp=date(stored.updated)
 reset()
 if(reviewInvite)return login(s,true,ids)
 if(dlg.open)dlg.close()
 notice('Đã mở dữ liệu đã lưu · Đang kiểm tra tin mới…')
 await sync(ids,true)
}
function duration(ms){
 const seconds=Math.floor(ms/1000)
 return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
function finishGroups(stats={}){
 for(const [id,values] of Object.entries(stats)){
  const row=syncState.groups.get(id)
  if(row)Object.assign(row,values,{status:'Đã xong',started:null})
 }
}
function groupTable(box){
 const rows=[...syncState.groups.values()]
 const done=rows.filter(row=>row.status==='Đã xong').length
 const summary='Tiến trình từng nhóm · '+done+'/'+rows.length+' xong'
 let details=box.querySelector('details')
 if(!details){
  details=document.createElement('details')
  details.innerHTML='<summary></summary><div><table class="groupTable"><thead><tr><th>Nhóm</th><th>Trạng thái</th><th>Số tin</th><th>Thời gian</th></tr></thead><tbody></tbody></table></div>'
  details.open=box.closest('#panel')!=null&&!$('#go')
  box.append(details)
 }
 details.querySelector('summary').textContent=summary
 details.querySelector('tbody').innerHTML=rows.map((row,i)=>
  '<tr'+(row.started?' class="reading"':'')+'><td>'+esc(row.name)+'</td><td>'+row.status+'</td><td>'+ (row.count==null?'—':row.count.toLocaleString('vi-VN'))+'</td><td data-row="'+i+'"></td></tr>').join('')
}
function paintSync(){
 for(const button of document.querySelectorAll('#go,#sync,#fullSync,#enrich')){
  button.disabled=syncing
  if(button.id==='go')button.textContent=syncing?'Đang đồng bộ…':'Lưu và đồng bộ'
 }
 if(!syncState)return
 const {title,detail,done,total,kind}=syncState
 for(const box of document.querySelectorAll('.syncStatus')){
  box.hidden=false
  box.dataset.kind=kind
  if(!box.querySelector('strong'))box.innerHTML='<div><strong></strong><time aria-live="off"></time></div><small></small><progress></progress>'
  box.querySelector('strong').textContent=title
  box.querySelector('small').textContent=detail
  if(kind==='busy'){
   const bar=box.querySelector('progress')||document.createElement('progress')
   bar.setAttribute('aria-label',title)
   if(total&&done){bar.max=total;bar.value=done}
   else bar.removeAttribute('value')
   if(!bar.parentNode)box.querySelector('small').after(bar)
  }else box.querySelector('progress')?.remove()
  groupTable(box)
 }
 paintElapsed()
}
function paintElapsed(){
 const now=syncState.end||Date.now()
 const rows=[...syncState.groups.values()]
 for(const el of document.querySelectorAll('.syncStatus time')){
  el.textContent='Đã chạy '+duration(now-syncState.start)
 }
 for(const el of document.querySelectorAll('.groupTable [data-row]')){
  const row=rows[el.dataset.row]
  el.textContent=row.started||row.elapsed!=null?duration((row.elapsed||0)+(row.started?now-row.started:0)):'—'
 }
}
function syncStep(title,detail='',done=0,total=0,kind='busy'){
 Object.assign(syncState,{title,detail,done,total,kind})
 if(kind!=='busy'){
  syncState.end=Date.now()
  for(const row of syncState.groups.values()){
   if(row.started)row.status='Gián đoạn'
   if(row.status==='Đang chờ')row.status='Chưa đọc'
  }
 }
 paintSync()
}
function reportGroup({group,index,total,count,topics,stats}){
 if(!syncing||!group)return
 finishGroups(stats)
 const row=syncState.groups.get(group)
 if(!row)return
 const name=row.name
 if(stats?.[group]){
  syncStep('Đã đọc nhóm '+index+'/'+total,name+' · '+stats[group].count.toLocaleString('vi-VN')+' tin',index,total)
  return
 }else{
  row.started??=Date.now()
  row.status='Đang đọc'
  row.count=count||0
 }
 const label=topics!=null?topics+' chủ đề':(count||0).toLocaleString('vi-VN')+' tin đã đọc'
 syncStep('Đang đọc nhóm '+index+'/'+total,name+' · '+label,index-1,total)
}
async function readSources(data){
 if(!local)return api('sync',data)
 const syncId=String(Date.now())+'-'+Math.random()
 let active=true,pending=false
 const poll=setInterval(async()=>{
  if(pending)return
  pending=true
  try{
   const state=await requestTelegram('syncProgress',{syncId})
   if(active&&state.syncId===syncId)reportGroup(state)
  }catch{}finally{pending=false}
 },1000)
 try{return await api('sync',{...data,syncId})}
 finally{active=false;clearInterval(poll)}
}
async function sync(ids,background=false,full=false,config=snapshot){
 const regular=config?.regular||[],reviewLinks=config?.reviewLinks||[]
 const regularIds=regular.map(g=>g.id)
 const sameRegular=regularIds.join()===(snapshot?.regular||[]).map(g=>g.id).join()
 if(syncing||loggingOut)return
 if(ids.length<5)ids=ids.concat(Array(5-ids.length).fill(''))
 syncing=true
 enrichAll.batch=Symbol()
 const addedReview=ids[5]&&ids[5]!==sources[5]
 let previous=!full&&snapshot?.reviewVersion===1&&ids[0]===sources[0]?snapshot:null
 if(previous&&(!sameRegular||ids.join()!==sources.join())){
  // Keep cursors only for groups that still have the same role.
  const roleMap=(keys,groups)=>new Map([
   [keys[0],'board'],[keys[1],'review'],...keys.slice(5).map(id=>[id,'review']),
   ...keys.slice(2,5).map(id=>[id,'price']),...groups.map(id=>[id,'regular'])
  ])
  const oldRoles=roleMap(sources,(snapshot.regular||[]).map(g=>g.id))
  const roles=roleMap(ids,regularIds)
  const history=snapshot.history.filter(m=>roles.has(m.groupId)&&roles.get(m.groupId)===oldRoles.get(m.groupId))
  previous={history,threads:snapshot.threads,items:[],ordinary:[]}
 }
 if(!background)modal('<h2>Đồng bộ Telegram</h2><div class="syncStatus" role="status"></div><p>Có thể đóng cửa sổ này. Giữ trang mở để tiếp tục đồng bộ.</p>')
 const syncPanel=background?null:panel.querySelector('.syncStatus')
 const names=new Map(account.choices)
 const [board,review,c,d,e,...extras]=ids
 const order=[board,review,...extras,c,d,e,...regularIds].filter(Boolean)
 syncState={start:Date.now(),groups:new Map(order.map(id=>[id,{name:(names.get(id)||id)+([c,d,e,...regularIds].includes(id)?' · 24 giờ':''),status:'Đang chờ'}]))}
 syncStep('Đang kết nối Telegram','Chuẩn bị đọc '+[...ids,...regularIds].filter(Boolean).length+' nhóm')
 const timer=setInterval(paintElapsed,1000)
 const cancelled=()=>loggingOut
 try{
  const payload=await readSources({sources:ids,regular:regularIds,marks:cursors(previous)})
  if(cancelled())return
  if(!payload.profiles||!account.uid)throw Error('Hãy mở bản mới trên Pages hoặc khởi động lại máy chủ cục bộ.')
  finishGroups(payload.stats)
  for(const row of syncState.groups.values()){
   if(row.status!=='Đã xong')Object.assign(row,{status:'Đã xong',started:null})
  }
  const boardRow=syncState.groups.get(board)
  if(boardRow&&payload.topics?.length)Object.assign(boardRow,{started:Date.now(),status:'Đọc chủ đề'})
  let lastTopic=0,topicCount=0
  Object.assign(payload,{sources:ids,regular,reviewLinks})
  syncStep('Đang tổng hợp hồ sơ và review',payload.topics?.length?'Chuẩn bị kiểm tra '+payload.topics.length+' chủ đề':'Đã đọc xong các nhóm')
  const result=await collectDelta(payload,previous,async(topic,offset,minId)=>{
   if(cancelled())throw new DOMException('Đã hủy','AbortError')
   return api('topic',{group:ids[0],topic,offset,minId})
  },(n,total,title,count)=>{
   if(cancelled())throw new DOMException('Đã hủy','AbortError')
   if(lastTopic!==n){topicCount=boardRow.count||0;lastTopic=n}
   boardRow.count=topicCount+(count||0)
   syncStep('Đang kiểm tra chủ đề '+n+'/'+total,title+(count?' · '+count+' tin mới':''),n-1,total)
  })
  if(cancelled())return
  if(boardRow?.started){
   boardRow.elapsed=(boardRow.elapsed||0)+Date.now()-boardRow.started
   boardRow.started=null
   boardRow.status=result.failed?'Thiếu dữ liệu':'Đã xong'
  }
  syncStep('Đang lưu dữ liệu',result.count.toLocaleString('vi-VN')+' tin mới')
  if(ids[0]!==sources[0]){saved.clear();clearPhotos()}
  account.topicSupport=true
  snapshot=result
  sources=ids
  ordinary=result.ordinary
  list=result.items
  stamp=date(result.updated)
  const stored=await persist()
  if(cancelled())return
  if(!background&&syncPanel.isConnected&&dlg.open){
   if(!ids[0]||(!sameRegular&&regular.length))tab=4
   else if(addedReview)tab=3
   reset()
   dlg.close()
  }else render()
  notice((previous?result.count+' tin mới':list.length+' hồ sơ Bảng vàng · '+ordinary.length+' hồ sơ nhóm thường')+' · '+result.skipped+' topic chưa rõ tài khoản'+(result.failed?' · '+result.failed+' topic lỗi, sẽ thử lại':''))
  const completed=new Date().toLocaleTimeString('vi-VN')
  const summary=result.count.toLocaleString('vi-VN')+' tin mới · '+result.reviews.length+' review'
  if(!stored)syncStep('Không lưu được dữ liệu','Kiểm tra dung lượng trình duyệt và thử lại.',0,0,'error')
  else if(result.failed)syncStep('Đồng bộ chưa đầy đủ',result.failed+' chủ đề lỗi · Bấm Cập nhật để thử lại.',0,0,'error')
  else syncStep('Đồng bộ xong lúc '+completed,summary,0,0,'success')
  const missing=list.filter(p=>!p.price&&!p.lookedUp&&!previous?.items.some(old=>old.id===p.id))
  if(missing.length&&!loggingOut)enrichAll(missing,ids)
 }catch(e){
  if(cancelled())return
  syncStep('Đồng bộ không thành công',e.message||'Kiểm tra kết nối và thử lại.',0,0,'error')
  if(background)notice('Đang dùng dữ liệu đã lưu · Chưa cập nhật được. Bấm Cập nhật để thử lại.')
  else if(syncPanel.isConnected&&dlg.open){login(account,true,ids,config);fail(e)}
 }finally{clearInterval(timer);syncing=false;paintSync()}
}
$('#account').onclick=async()=>{
 try{
  modal('<h2>Đang kết nối Telegram…</h2>')
  const s=await api('state')
  if(!dlg.open)return
  const next=s.configured&&s.phase==='off'&&!prefersPhone()?await api('login'):s
  if(dlg.open)login(next)
 }catch(e){modal('<h2>Chưa thể đăng nhập</h2>');fail(e)}
}
if(local||secret||reviewInvite||localStorage.getItem('telescope-telegram-v1'))restoreDashboard()
function sourcePanel(p){
 const box=document.createElement('section')
 box.className='sources'
 panel.querySelector('h3').before(box)
 const posts=p.posts||[]
 const summaries=posts.filter(m=>m.rates.length).sort((a,b)=>b.date-a.date).filter((m,i,all)=>all.findIndex(x=>x.source===m.source&&x.rates.join()===m.rates.join())===i)
 const rates=t=>prices(t).map(money).join(' · ')
 const postHtml=m=>'<details><summary>'+esc(m.source||'Bài đăng')+' · '+date(m.date)+'<br><b>'+esc(m.rates.map(money).join(' · '))+'</b></summary><p>'+esc(m.text)+'</p></details>'
 box.innerHTML='<h3>Giá theo nguồn</h3>'+summaries.map(postHtml).join('')+'<h3>Bio và lịch riêng</h3><button id="bio" class="secondary">Đọc bio @'+p.id+'</button><div id="bioText"></div><label>Nhóm hoặc kênh riêng<select id="booking"></select></label><button class="primary" id="lookup">Đọc bảng giá và lịch</button><div id="slots"></div>'
 const select=box.querySelector('select')
 if(account.topicSupport){
  box.insertAdjacentHTML('afterbegin','<button class="secondary" id="findPrice">Tra giá @'+p.id+' trong nhóm và bio</button>')
  bind('#findPrice',async()=>{
   await enrich(p,sources,true);await persist()
   if(box.isConnected){render();detail(p)}
  })
 }
 function showBio(){
  const b=p.bioData
  const choices=new Map(account.choices)
  if(b?.linked)choices.set(b.linked,b.title)
  for(const id of handles({text:b?.bio||''}))if(id!==p.id)choices.set('@'+id,'Liên kết từ bio · @'+id)
  const links=(b?.bio||'').match(/t\.me\/(?:\+|joinchat\/)[\w-]+/gi)||[]
  links.forEach((link,i)=>choices.set('https://'+link,'Nhóm riêng từ bio '+(i+1)+' · cần quyền xem'))
  select.innerHTML='<option value="">Chọn nguồn bạn có quyền xem</option>'+[...choices].map(([id,n])=>'<option value="'+id+'">'+esc(n)+'</option>').join('')
  select.value=p.booking||b?.linked||''
  if(!b)return
  box.querySelector('#bioText').innerHTML='<p>'+esc(b.bio||'Không có bio hiển thị.')+'</p><b>'+esc(rates(b.bio))+'</b><small>'+esc(p.lookupWarning||'')+'</small>'
 }
 function showSchedule(){
  const result=p.result
  if(!result)return
  const slots=schedule(result.rows).filter(x=>x.day>=vnDay(Date.now()))
  const pricesByPost=result.rows.map(m=>({...m,rates:prices(m.text)})).filter(m=>m.rates.length)
  const unique=pricesByPost.filter((m,i)=>pricesByPost.findIndex(x=>x.text===m.text)===i)
  const items=slots.map(x=>'<div class="slot '+x.status+'"><b>'+x.day.split('-').reverse().join('/')+' · '+x.range+'</b><span>'+({free:'Còn trống',taken:'Đã đặt',unknown:'Cần xác nhận'})[x.status]+'</span><small>Tin lúc '+date(x.updated)+'</small></div>').join('')
  box.querySelector('#slots').innerHTML='<h3>'+esc(result.name)+'</h3><p>'+esc(result.about)+'</p><b>'+esc(rates(result.about))+'</b><h3>Lịch từ hôm nay</h3><small>Giờ Việt Nam · Theo bài đăng, có thể đã thay đổi.</small>'+(items||'<p>Chưa thấy khung giờ có ngày và trạng thái rõ ràng.</p>')+'<h3>Bài có giá</h3>'+(unique.map(postHtml).join('')||'<p>Chưa thấy giá trong các bài gần nhất.</p>')
 }
 showBio()
 showSchedule()
 function refreshServices(){
  render()
  if(!box.isConnected)return
  panel.querySelector('.tariffs').outerHTML=serviceTable(p)
  panel.querySelector('.service-tags').outerHTML=serviceTags(p)
 }
 select.onchange=()=>{p.booking=select.value;p.result=null;box.querySelector('#slots').replaceChildren();refreshServices()}
 bind('#bio',async()=>{
  $('#error').textContent=''
  p.bioData=await api('bio',{username:p.id})
  if(!p.bioData?.bio&&!('linked' in p.bioData))throw Error('Cần cập nhật máy chủ cục bộ hoặc mở bản Pages mới.')
  p.bioData.updated=Date.now()
  showBio();refreshServices();await persist()
 })
 bind('#lookup',async()=>{
  $('#error').textContent=''
  if(!select.value)throw Error('Chọn nhóm hoặc kênh riêng của hồ sơ này.')
  const group=select.value,name=select.selectedOptions[0].text
  const result=await api('schedule',{group})
  if(!result.rows)throw Error('Cần cập nhật máy chủ cục bộ hoặc mở bản Pages mới.')
  if(select.value!==group)return
  p.booking=group
  p.result={...result,name,updated:Date.now()}
  showSchedule();refreshServices();await persist()
 })
}
async function enrich(p,ids,force=false){
 for(const group of ids.slice(2,5).filter(Boolean)){
  const data=await api('search',{group,username:p.id})
  for(const m of data.rows){
   if(m.date<Date.now()-86400000)continue
   const matches=handles(m).filter(id=>id===p.id||list.some(item=>item.id===id))
   if(matches.length===1&&matches[0]===p.id)addReference(p,{...m,extra:true})
  }
 }
 if(p.price&&!force)return
 const b=p.bioData=await api('bio',{username:p.id})
 const now=Date.now()
 addReference(p,{extra:true,text:b.bio,source:'Bio @'+p.id,date:now})
 const links=(b.bio.match(/t\.me\/(?:\+|joinchat\/)[\w-]+/gi)||[]).map(x=>'https://'+x)
 const names=handles({text:b.bio}).filter(x=>x!==p.id).map(x=>'@'+x)
 const targets=[...new Set([...links,...names,b.linked].filter(Boolean))]
 for(const group of targets){
  try{
   const result=await api('schedule',{group})
   const source=result.name||'Kênh từ bio'
   const rows=[{text:result.about,date:now},...result.rows]
   const hasPrice=rows.some(m=>prices(m.text).length)
   for(const m of rows)if(prices(m.text).length||hasService(m.text))addReference(p,{...m,source,extra:true})
   if(!p.result||hasPrice){p.result=result;p.booking=group}
   if(hasPrice)break
  }catch(e){
   if(e.limited||/flood|chờ \d+/i.test(e.message))throw e
   p.lookupWarning='Có liên kết trong bio không truy cập được.'
  }
 }
}
async function enrichAll(items,ids){
 document.querySelector('#price-progress')?.remove()
 let stopped=false,failed=0,n=0
 const status=document.createElement('div')
 status.id='price-progress'
 status.className='actions'
 status.innerHTML='<span role="status"></span><button class="secondary">Dừng tra cứu</button>'
 document.querySelector('#summary').before(status)
 const label=status.querySelector('span')
 status.querySelector('button').onclick=()=>{stopped=true}
 const batch=Symbol()
 enrichAll.batch=batch
 for(const p of items){
  if(stopped||ids!==sources||batch!==enrichAll.batch)break
  label.textContent='Đang tra nhóm và bio · '+(++n)+' / '+items.length
  try{await enrich(p,ids);p.lookedUp=true}catch(e){
   failed++
   if(e.limited||/flood|chờ \d+/i.test(e.message)){stopped=true;break}
  }
  if(n%5===0&&ids===sources){render();await persist()}
 }
 if(ids!==sources||batch!==enrichAll.batch){status.remove();return}
 render()
 await persist()
 label.textContent=(stopped?'Đã dừng':'Đã tra cứu')+' · '+n+' hồ sơ · '+failed+' lỗi'
 const btn=status.querySelector('button')
 btn.textContent='Đóng'
 btn.onclick=()=>status.remove()
}
let previewQueue=Promise.resolve()
async function getMedia(key,full=false){
 const uid=account?.uid
 const id=(full?'full:':'thumb:')+key
 if(uid){
  const cached=await archive.get(uid,id).catch(()=>null)
  if(cached)return cached
 }
 const download=async()=>{
  if(loggingOut||uid!==account?.uid)throw Error('Phiên đã đóng.')
  const blob=await api('photo',{key,full})
  if(!(blob instanceof Blob)||!blob.size)throw Error('Không tải được tệp.')
  if(!loggingOut&&uid&&uid===account?.uid&&blob.type.startsWith('image/')){
   await archive.put(uid,id,blob).catch(()=>{})
  }
  return blob
 }
 if(full)return download()
 const task=previewQueue.then(download)
 previewQueue=task.catch(()=>{})
 return task
}
function galleryPanel(p){
 const box=document.createElement('section')
 box.className='gallery'
 panel.querySelector('.line').after(box)
 box.innerHTML='<div class="line"><h3>Ảnh và video</h3><button class="secondary" id="refreshMedia">Làm mới</button></div><div class="actions"></div><small role="status"></small><div class="tiles"></div>'
 let filter='Tất cả'
 const status=box.querySelector('small')
 const tiles=box.querySelector('.tiles')
 const filters=box.querySelector('.actions')
 function draw(){
  const all=mediaItems(p)
  filters.replaceChildren()
  const groups={'Tất cả':all,'Ảnh':all.filter(x=>!x.video),'Video':all.filter(x=>x.video)}
  for(const [name,items] of Object.entries(groups)){
   const button=document.createElement('button')
   button.textContent=name+' · '+items.length
   button.setAttribute('aria-pressed',String(name===filter))
   button.onclick=()=>{filter=name;draw()}
   filters.append(button)
  }
  const selected=groups[filter]
  tiles.innerHTML=selected.map((m,i)=>'<button class="tile" data-photo="'+esc(m.key)+'" aria-label="'+(m.video?'Phát video':'Xem ảnh')+' '+(i+1)+'">'+(m.video?'<b>▶</b>':'')+'<span>'+esc(m.source||'Bài đăng')+'</span></button>').join('')||'<small>Chưa có nội dung hiển thị.</small>'
  tiles.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>openViewer(selected,i))
  if(p.mediaUpdated)status.textContent='Ảnh hồ sơ cập nhật '+date(p.mediaUpdated)
  loadPhotos()
 }
 async function refresh(){
  const button=box.querySelector('#refreshMedia')
  button.disabled=true
  status.textContent='Đang đọc hồ sơ Telegram…'
  try{
   await fetchProfileMedia(p)
   if(box.isConnected)draw()
  }catch{status.textContent='Chưa tải được ảnh hồ sơ. Hãy thử lại sau.'}
  finally{button.disabled=false}
 }
 box.querySelector('#refreshMedia').onclick=refresh
 draw()
 if(!p.mediaUpdated)refresh()
}
function openViewer(items,index){
 const viewer=document.createElement('dialog')
 viewer.className='viewer'
 viewer.innerHTML='<div class="line"><button aria-label="Trước">‹</button><small></small><button aria-label="Sau">›</button><button aria-label="Đóng">×</button></div><div class="stage"></div><p></p>'
 document.body.append(viewer)
 const [prev,next,close]=viewer.querySelectorAll('button')
 const stage=viewer.querySelector('.stage')
 let url,sequence=0
 function free(){
  stage.querySelector('video')?.pause()
  stage.replaceChildren()
  if(url)URL.revokeObjectURL(url)
  url=null
 }
 async function show(i){
  index=(i+items.length)%items.length
  const m=items[index],ticket=++sequence
  free()
  viewer.querySelector('small').textContent=(index+1)+' / '+items.length
  viewer.querySelector('p').textContent=(m.source||'Bài đăng')+(m.date?' · '+date(m.date):'')
  stage.textContent='Đang tải…'
  try{
   const blob=await getMedia(m.key,true)
   if(ticket!==sequence||!viewer.open)return
   const video=blob.type.startsWith('video/')
   const el=document.createElement(video?'video':'img')
   if(video){el.controls=true;el.playsInline=true;el.autoplay=true}
   else el.alt='Ảnh '+(index+1)
   el.onerror=()=>{if(ticket===sequence)stage.textContent='Trình duyệt không mở được tệp này.'}
   el.src=url=URL.createObjectURL(blob)
   stage.replaceChildren(el)
  }catch{if(ticket===sequence)stage.textContent='Không tải được nội dung. Hãy làm mới thư viện.'}
 }
 prev.onclick=()=>show(index-1)
 next.onclick=()=>show(index+1)
 if(items.length>1){
  let start
  stage.addEventListener('touchstart',e=>{
   start=null
   if(e.touches.length!==1||window.visualViewport?.scale>1)return
   const touch=e.touches[0]
   if(e.target.tagName==='VIDEO'&&touch.clientY>=e.target.getBoundingClientRect().bottom-60)return
   start={x:touch.clientX,y:touch.clientY,id:touch.identifier}
  },{passive:true})
  stage.addEventListener('touchcancel',()=>{start=null},{passive:true})
  stage.addEventListener('touchend',e=>{
   const from=start
   start=null
   if(!from||e.touches.length||window.visualViewport?.scale>1)return
   const touch=e.changedTouches[0]
   if(!touch||touch.identifier!==from.id)return
   const dx=touch.clientX-from.x,dy=touch.clientY-from.y
   if(Math.abs(dx)<Math.max(42,stage.clientWidth*.1)||Math.abs(dx)<Math.abs(dy)*1.5)return
   if(e.cancelable)e.preventDefault()
   show(index+(dx<0?1:-1))
  },{passive:false})
  stage.insertAdjacentHTML('afterend','<div class="swipe-tip">‹ &nbsp; Vuốt trái hoặc phải để xem tiếp &nbsp; ›</div>')
 }else prev.disabled=next.disabled=true
 close.onclick=()=>viewer.close()
 viewer.onkeydown=e=>{if(e.target.tagName==='VIDEO')return;if(e.key==='ArrowLeft')prev.click();if(e.key==='ArrowRight')next.click()}
 viewer.onclose=()=>{sequence++;free();viewer.remove()}
 viewer.showModal()
 show(index)
}
