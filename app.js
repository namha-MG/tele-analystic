const $=s=>document.querySelector(s)
const paths={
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
 price:[800,500,1200,700,450,900][i]*1000,hours:['10:00 – 23:00','09:00 – 22:00','14:00 – 02:00','17:00 – 23:00','08:00 – 19:00','18:00 – 01:00'][i],
 reviews:Array.from({length:[4,3,5,2,3,4][i]},(_,j)=>({date:now-(i+1)*840000-j*86400000,text:[
 'Đúng giờ, nói chuyện nhẹ nhàng và dễ gần.','Phản hồi tin nhắn nhanh, hẹn lịch rất tiện.','Ảnh giống bên ngoài, phong cách thanh lịch.','Vui vẻ, nhiệt tình, lịch buổi tối khá kín.','Rất thân thiện, nên nhắn trước khi đến.','Lịch thay đổi, nhớ xác nhận lại trước giờ hẹn.','Thông tin trên bảng đúng với trải nghiệm của mình.','Hẹn cuối tuần, chờ khoảng mười phút.','Trả lời hơi chậm nhưng trao đổi rõ ràng.','Gặp lần thứ hai, vẫn rất đúng giờ.'][i+j]}))
}))
let list=demo,tab=0,saved=new Set(),sources=[],account,interval,images=new Map(),stamp=''
const nav=[...document.querySelectorAll('nav button')]
const token=$('meta[name=local]').content, local=location.host==='127.0.0.1:8765'&&token!=='LOCAL_TOKEN'
const dlg=$('dialog'),panel=$('#panel')
function modal(html){
 panel.innerHTML=html
 $('#error').textContent=''
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
$('#close').onclick=()=>dlg.close()
dlg.onclose=()=>{clearInterval(interval);panel.replaceChildren()}
$('#logo').insertAdjacentHTML('afterbegin',icon('crown'))
$('#search').insertAdjacentHTML('afterbegin',icon('search'))
for(let i=0;i<58;i++)$('#hero').insertAdjacentHTML('beforeend','<i aria-hidden=true style="left:'+Math.random()*100+'%;top:'+Math.random()*95+'%;font-size:'+(i%7?6:16)+'px;animation-delay:-'+i%4+'s">✦</i>')
nav.forEach((b,i)=>{
 b.insertAdjacentHTML('afterbegin',icon(['crown','chat','save'][i]))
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
function pic(p){
 let i=p.sample
 return i==null?'<div class="pic" data-photo="'+(p.photos[0]||'')+'">':'<div class="pic sample" style="background-position:'+i%3*50+'% '+(i<3?8:81)+'%">'
}
function info(p){
 return '<div class="line"><div class="meta">'+icon('price')+money(p.price)+'</div><div class="meta">'+icon('clock')+(p.hours||'Chưa rõ giờ')+'</div></div>'
}
const observer=new IntersectionObserver(entries=>entries.forEach(async e=>{
 if(!e.isIntersecting)return
 let el=e.target,key=el.dataset.photo
 observer.unobserve(el)
 if(!key)return
 try{
  if(!images.has(key))images.set(key,api('photo',{key}).then(blob=>URL.createObjectURL(blob)))
  el.style.backgroundImage='url('+await images.get(key)+')'
 }catch{images.delete(key);el.title='Không tải được ảnh'}
}))
function loadPhotos(){document.querySelectorAll('[data-photo]').forEach(el=>observer.observe(el))}
function clearPhotos(){observer.disconnect();images.forEach(p=>p.then(url=>URL.revokeObjectURL(url)).catch(()=>{}));images.clear()}
function render(){
 const sample=list===demo
 $('#badge').textContent=sample?'✦  Dữ liệu mẫu':'●  Đồng bộ lúc '+stamp
 $('#account').innerHTML=icon('plane')+esc(account?.name||'Đăng nhập Telegram')
 const prices=list.filter(p=>p.price)
 const avg=prices.length?Math.round(prices.reduce((a,p)=>a+p.price,0)/prices.length):0
 $('#stats').innerHTML=[['user','Hồ sơ',list.length],['chat','Review',list.reduce((a,p)=>a+p.reviews.length,0)],['price','Giá trung bình',money(avg)]].map(([k,s,n])=>'<div class="stat">'+icon(k)+'<div><small>'+s+'</small><b>'+n+'</b></div></div>').join('')
 nav.forEach((b,i)=>b.classList.toggle('active',i===tab))
 const q=fold($('#search input').value.trim()),k=$('#price').selectedIndex,t=$('#time').selectedIndex,s=$('#sort').selectedIndex
 let items=list.filter(p=>fold(p.name+' @'+p.id).includes(q)&&(!k||p.price&&[true,p.price<5e5,p.price>=5e5&&p.price<1e6,p.price>=1e6][k])&&inTime(p.hours,t)&&(tab!==2||saved.has(p.id)))
 let rows=items.flatMap(p=>tab===1?p.reviews.map(r=>({p,r})):[{p,r:p.reviews[0]}])
 rows.sort(({p:a,r:x},{p:b,r:y})=>s===3?b.reviews.length-a.reviews.length:s?(a.price&&b.price?(a.price-b.price)*(s===1?1:-1):Number(!!b.price)-Number(!!a.price)):tab===1?y.date-x.date:b.date-a.date)
 $('#summary').innerHTML='<div>'+['Danh sách hồ sơ','Review mới nhất','Hồ sơ đã lưu'][tab]+' <span>'+rows.length+'</span></div>'+(sample?'':'<button id="sync">'+icon('sync')+' Cập nhật</button>')
 if($('#sync'))$('#sync').onclick=()=>sync(sources)
 observer.disconnect()
 $('#grid').innerHTML=rows.map(({p,r})=>'<article tabindex="0">'+pic(p)+'<span class="count">'+icon('chat')+p.reviews.length+' review</span><button aria-label="Lưu hồ sơ" aria-pressed="'+saved.has(p.id)+'" class="save '+(saved.has(p.id)?'saved':'')+'">'+icon('save')+'</button><div class="identity"><b>'+esc(p.name)+'</b><span>@'+p.id+'</span></div></div><div class="body">'+info(p)+'<div class="review"><div class="meta">'+icon('chat')+(tab===1?'AE Check Verify':'Review mới nhất')+'<small>'+(r?date(r.date):'')+'</small></div><div class="excerpt">'+esc(r?.text||'Chưa có review khớp')+'</div></div></div></article>').join('')||'<div class="empty">'+(tab===2&&!saved.size?'Nhấn biểu tượng lưu trên thẻ để giữ hồ sơ trong phiên này.':!list.length?'Chưa nhận diện được hồ sơ có một @username. Kiểm tra lại nhóm.':'Không tìm thấy kết quả. <button id="reset">Xóa bộ lọc</button>')+'</div>'
 if($('#reset'))$('#reset').onclick=reset
 document.querySelectorAll('article').forEach((el,i)=>{
  const {p,r}=rows[i]
  el.onclick=()=>detail(p,r)
  el.onkeydown=e=>{if(e.key==='Enter'&&e.target===el)detail(p,r)}
  el.querySelector('button').onclick=e=>{e.stopPropagation();saved.has(p.id)?saved.delete(p.id):saved.add(p.id);render()}
 })
 loadPhotos()
}
function detail(p,r){
 modal('<h2>'+esc(p.name)+'</h2>'+pic(p)+'</div>'+info(p)+'<p>'+(list===demo?'@'+p.id+' · Hồ sơ minh họa':'<a href="https://t.me/'+p.id+'" target="_blank" rel="noopener">@'+p.id+'</a>')+'</p>'+p.photos.slice(1).map(key=>'<div class="pic" data-photo="'+key+'"></div>').join('')+(p.text?'<details><summary>Bài gốc · '+date(p.date)+'</summary><p>'+esc(p.text)+'</p></details>':'')+'<h3>Review ('+p.reviews.length+')</h3>'+p.reviews.map(m=>'<div class="full"><small>'+date(m.date)+(r===m&&tab===1?' · Đang xem':'')+'</small><p>'+esc(m.text)+'</p></div>').join(''))
 loadPhotos()
 if(tab===1)panel.querySelectorAll('.full')[p.reviews.indexOf(r)]?.scrollIntoView()
}
$('#filters').oninput=render
render()
async function api(action,data={}){
 const res=await fetch('/api/'+action,{method:'POST',headers:{'X-Local':token,'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(action==='photo'&&res.ok)return res.blob()
 const result=await res.json()
 if(!res.ok)throw Error(result.error||'Lỗi kết nối')
 return result
}
function fail(e){$('#error').textContent=e.message}
function bind(id,fn){
 $(id).onclick=async e=>{
  const b=e.currentTarget
  b.disabled=true
  try{await fn()}catch(e){fail(e)}finally{b.disabled=false}
 }
}
function login(s){
 clearInterval(interval)
 if(s.phase==='ready'){
  account=s
  render()
  const options=(i)=>'<option value="">Chọn nhóm</option>'+(s.choices||[]).map(([id,n])=>'<option value="'+id+'" '+((sources[i]?id===sources[i]:fold(n).includes(i?'ae check verify':'bang vang kiem dinh'))?'selected':'')+'>'+esc(n)+'</option>').join('')
  modal('<h2>Telegram · '+esc(s.name)+'</h2><p>Chọn hai nhóm bạn đã tham gia. Đọc tối đa 500 bài bảng vàng và 1.000 tin review gần nhất.</p><label>Bảng vàng<select id="a">'+options(0)+'</select></label><label>AE Check Verify<select id="b">'+options(1)+'</select></label><div class="actions"><button class="primary" id="go">Đồng bộ</button><button id="groups">Tải lại nhóm</button><button id="out">Đăng xuất</button></div>')
  bind('#go',()=>sync([$('#a').value,$('#b').value]))
  bind('#groups',async()=>login(await api('groups')))
 }else if(s.phase==='password'){
  modal('<h2>Xác minh hai bước</h2><input type="password" id="pass" placeholder="Mật khẩu Telegram" autocomplete="off"><div class="actions"><button class="primary" id="verify">Xác nhận</button><button id="out">Hủy</button></div>')
  bind('#verify',async()=>login(await api('password',{password:$('#pass').value})))
 }else if(['starting','qr','loading'].includes(s.phase)){
  modal('<h2>Quét mã đăng nhập</h2><p>Telegram → Cài đặt → Thiết bị → Liên kết thiết bị máy tính.</p>'+(s.image?'<img class="qr" alt="QR Telegram" src="data:image/svg+xml;base64,'+s.image+'">':s.phase==='loading'?'Đang tải danh sách nhóm…':'Đang tạo mã…')+'<button id="out">Hủy</button>')
  interval=setInterval(async()=>{
   try{const next=await api('state');if(dlg.open&&$('#out')&&(next.phase!==s.phase||next.image!==s.image))login(next)}
   catch(e){clearInterval(interval);fail(e)}
  },1800)
 }else if(s.configured){
  modal('<h2>Đăng nhập Telegram</h2><p>Đã có cấu hình Telegram trên máy này. Tạo mã QR rồi quét bằng điện thoại.</p><div class="actions"><button class="primary" id="qr">Tạo mã QR</button><button id="manual">Dùng API khác</button></div>')
  bind('#qr',async()=>login(await api('login')))
  bind('#manual',()=>login({...s,configured:false}))
 }else{
  modal('<h2>Đăng nhập Telegram</h2><p>'+(s.phase==='expired'?'Mã đã hết hạn. ':'')+'Lấy thông tin ứng dụng tại <a target="_blank" rel="noopener" href="https://my.telegram.org">my.telegram.org</a> → API development tools. Phiên chỉ nằm trong RAM của máy này.</p><label>API ID<input id="id" inputmode="numeric" autocomplete="off"></label><label>API Hash<input id="hash" type="password" autocomplete="off"></label><button class="primary" id="qr">Tạo mã QR</button>')
  bind('#qr',async()=>login(await api('login',{id:$('#id').value.trim(),hash:$('#hash').value.trim()})))
 }
 if(s.warning)$('#error').textContent=s.warning
 if($('#out'))bind('#out',async()=>{await api('logout');clearPhotos();location.reload()})
}
async function sync(ids){
 modal('<h2>Đang đồng bộ…</h2><p>Đang đọc hai nhóm Telegram.</p>')
 try{
  const next=parse(await api('sync',{sources:ids}))
  clearPhotos()
  if(ids.join()!==sources.join())saved.clear()
  sources=ids;list=next;stamp=date(Date.now());tab=0;reset();dlg.close()
 }catch(e){login(account);fail(e)}
}
$('#account').onclick=async()=>{
 if(!local)return modal('<h2>Telegram trên máy riêng</h2><p>GitHub Pages chỉ hiển thị dữ liệu mẫu. Chạy start.cmd trong thư mục dự án trên Windows, sau đó mở trang cục bộ để quét QR và xem dữ liệu riêng.</p><div class="actions"><a class="primary" href="http://127.0.0.1:8765/#login" target="_blank" rel="noopener">Mở trang cục bộ</a><a href="https://github.com/namha-MG/tele-analystic" target="_blank" rel="noopener">Mã nguồn</a></div>')
 try{login(await api('state'))}catch(e){modal('<h2>Máy chủ chưa sẵn sàng</h2>');fail(e)}
}
if(local)api('state').then(s=>{if(s.phase!=='off'||location.hash==='#login')login(s)}).catch(()=>{})


