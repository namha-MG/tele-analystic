function fold(s){return s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d')}
function handles(m){
 const all=[m.text,...(m.links||[])].join(' ')
 return [...new Set(Array.from(all.matchAll(/(?:^|[^\w])(?:@|t\.me\/)([a-z][a-z0-9_]{3,31})\b/gi),x=>x[1].toLowerCase()).filter(x=>!['joinchat','share','proxy'].includes(x)))]
}
function price(text){
 return prices(text)[0]??null
}
function hours(text){
 if(/24\s*\/\s*7/.test(text))return '00:00 – 24:00'
 const m=fold(text).match(/\b([01]?\d|2[0-3])\s*(?:[h:](\d\d)?)?\s*(?:-|–|—|den|toi|~)\s*([01]?\d|2[0-4])(?:[h:](\d\d)?)?(?!\d)/)
 return m ? [1,3].map(i=>m[i].padStart(2,'0')+':'+(m[i+1]||'00')).join(' – '):''
}
function isReview(text){
 // A username identifies the subject, not the intent of the message.
 const t=fold(text||'').replace(/(?:https?:\/\/|t\.me\/)\S+|@[a-z0-9_]+/g,' ').replace(/\s+/g,' ').trim()
 if(!t)return false
 const welcome=/\b(?:chao mung|welcome|vua tham gia nhom|da tham gia cong dong|noi quy nhom|loi chao moi ngay)\b/
 const advert=/\b(?:(?:em|e) (?:xin )?chao (?:cac )?(?:anh|a|bac)|(?:em|e) (?:nhan (?:combo|khach|lich|ship)|lam tai phong|co cac goi|uu tien nhan)|cac anh vui long|vui long dat truoc|nhan coc|lich trong|con slot|hen som gap|cam ket dung anh|bao dung anh|dam bao hai long|dat lich ngay|inbox dat lich|chuc .{0,80}trai nghiem)\b/
 const tariff=/\b(?:cast\s*\d*|bang gia|gio lam viec|phu phi di chuyen|khung gio|goi dich vu|khong coc)\s*[:=\d-]/
 const request=/\b(?:(?:xin|cho (?:minh|em|xin)|can|tim|hong) (?:xin |it |bai )?(?:review|rv|feedback|danh gia)|ai (?:da |tung )?(?:gap|di|thu|review|rv)|co (?:ai|bac nao|anh nao) .{0,40}(?:chua|khong)|(?:review|rv) .{0,35}(?:khong|chua|voi a)[.! ]*$)\b/
 if(welcome.test(t)||advert.test(t)||tariff.test(t)||request.test(t)||t.endsWith('?'))return false
 const label=/\b(?:review|rv|feedback|danh gia|cam nhan)\b/.test(t)
 const encounter=/\b(?:(?:da|vua|moi|tung) (?:gap|di|thu|ve|trai nghiem)|gap thu|di ve|hom qua|lan dau gap|sau khi gap|duoc huu duyen|co dip gap)\b/.test(t)
 const opinion=/\b(?:hai long|that vong|dung anh|khac anh|giong anh|khong giong anh|se quay lai|khong quay lai|dang tien|khong dang|an tuong nhat|rat ung|ung qua|lam chu dao|khong nhu quang cao)\b/.test(t)
 const quality=/\b(?:dep|tot|xinh|te|kem|chan|on|ok|vui ve|nhiet tinh|than thien|chu dao|de thuong|thai do|sach se|chuyen nghiep)\b/.test(t)
 const rating=/(?:^|\s)(?:10|[0-9](?:[.,]\d)?)\/10(?:\s*diem|$|[.!,:;])/.test(t)
 const story=/\bnghe danh\b.*\b(?:co co hoi|huu duyen|moi gap)\b/.test(t)
 return opinion||rating||story||(label&&(quality||encounter))||(encounter&&quality)
}
function collectReviews(candidates,history){
 const messages=new Map(history.map(m=>[m.groupId+':'+m.messageId,m]))
 const seen=new Set(),reviews=[]
 for(const m of candidates){
  if(!isReview(m.text))continue
  const key=m.groupId+':'+m.messageId
  if(m.messageId&&seen.has(key))continue
  seen.add(key)
  let ids=handles(m)
  if(!ids.length&&m.replyId){
   const parent=messages.get(m.groupId+':'+m.replyId)
   if(parent)ids=handles(parent)
  }
  const owner=ids.length===1?ids[0]:!ids.length?m.owner:null
  reviews.push({...m,owner})
 }
 return reviews.sort((a,b)=>b.date-a.date)
}
function topicRows(topic,rows){
 const heading=handles({text:topic.title})
 const mentions=rows.flatMap(m=>Array.from(m.text.matchAll(/(?:^|[^\w])@([a-z][a-z0-9_]{3,31})\b/gi),x=>x[1].toLowerCase()))
 const candidates=[...new Set(mentions.length?mentions:rows.flatMap(handles))]
 const listings=new Set(rows.filter(m=>!isReview(m.text)&&handles(m).length===1&&prices(m.text).length).flatMap(handles))
 const id=heading.length===1?heading[0]:candidates.length===1?candidates[0]:listings.size===1?[...listings][0]:null
 if(!id)return []
 const posts=rows.filter(m=>{
  if(isReview(m.text))return false
  const ids=handles(m)
  return !ids.length||ids.includes(id)
 })
 if(!posts.length&&heading.length===1)posts.push({text:topic.title,date:topic.date})
 return posts.map(m=>({...m,owner:id,topic:topic.title,source:'Bảng vàng · '+topic.title}))
}
function postRates(post){
 // Topic replies inherit the owner even when they are unrelated to the profile.
 if(post.source?.startsWith('Bảng vàng · ')&&!handles(post).length&&!tariffContext(fold(post.text)))return []
 return prices(post.text)
}
function tariffContext(line){
 return /\b(?:gia|price|phi|cast|cost|rate|goi|dich vu|massage|mat xa|nuru|dem|overnight|lan|buoi)\d*\b|\d+\s*(?:shot|phut|min)\b/.test(line)
}
function updatePrice(p,post){
 if(!post.rates.length)return
 const date=post.date||0
 if(p.price!=null&&date<=(p.priceDate||0))return
 p.price=post.rates[0]
 p.priceDate=date
}
function restorePrice(p){
 p.price=p.priceDate=undefined
 for(const post of p.posts){
  post.rates=postRates(post)
  updatePrice(p,post)
 }
}
function addReference(p,m){
 const rates=prices(m.text)
 if(!rates.length&&!hours(m.text)&&!hasService(m.text))return
 const existing=p.posts.find(x=>x.source===m.source&&x.text===m.text)
 if(existing&&(existing.date||0)>=(m.date||0))return
 const post={...m,rates}
 if(existing)Object.assign(existing,post)
 else p.posts.push(post)
 updatePrice(p,post)
 p.hours||=hours(m.text)
 if(!p.photos.length&&m.photo)p.photos=[m.photo]
}
const localAreas=['Cầu Giấy','Mỹ Đình','Thanh Xuân','Đống Đa','Hai Bà Trưng','Nam Từ Liêm','Bắc Từ Liêm','Hà Đông','Hoàng Mai','Long Biên','Ba Đình','Tây Hồ','Hoàn Kiếm','Gia Lâm','Minh Khai','Trung Hòa','Gò Vấp','Bình Thạnh','Tân Bình','Tân Phú','Thủ Đức','Phú Nhuận','Bình Tân','Hà Nội','Hồ Chí Minh','Hải Phòng','Đà Nẵng','Cần Thơ','Bắc Ninh','Quảng Ninh','Hải Dương','Bình Dương','Đồng Nai','Nha Trang','Vũng Tàu']
const areaNames=localAreas.map(name=>[name,' '+fold(name)+' '])
function knownArea(text){
 const normalized=' '+fold(text||'').replace(/[^a-z0-9]+/g,' ')+' '
 const district=normalized.match(/ (?:quan|q) *(1[0-2]|[1-9]) /)
 if(district)return 'Quận '+district[1]
 const known=areaNames.find(([,key])=>normalized.includes(key))
 if(known)return known[0]
 if(/ (?:hcm|tphcm|sg|sai gon) /.test(normalized))return 'Hồ Chí Minh'
 if(normalized.includes(' hn '))return 'Hà Nội'
 return ''
}
function postArea(text){
 const label=text.match(/(?:^|[^\p{L}\d])(?:kv|khu\s*vực|khu vuc|địa chỉ|dia chi|địa điểm|dia diem|location)[ \t]*[:=–-]?[ \t]*([^\n|;,•]{2,65})/iu)?.[1]?.trim()
 if(label){
  const value=label.split(/\s+[-–]\s+/)[0].trim()
  if(value&&!/[@:/\d]/.test(value)&&value.length<=32)return knownArea(value)||value
  if(knownArea(label))return knownArea(label)
 }
 return knownArea(text)
}
function regularProfiles(rows,reviews,groups){
 const areas=new Map(groups.map(g=>[g.id,g.area]))
 const profiles=rows.filter(m=>areas.has(m.groupId)&&!isReview(m.text))
 const people=parse({profiles,reviews})
 const labels=new Map()
 for(const p of people){
  const found=new Set()
  for(const post of p.posts){
   const name=postArea(post.text)||areas.get(post.groupId)||knownArea(post.source)
   if(!name)continue
   const key=fold(name).trim()
   if(!labels.has(key))labels.set(key,name)
   found.add(labels.get(key))
  }
  p.areas=found.size?[...found]:['Chưa rõ khu vực']
 }
 return people
}
function parse({profiles,reviews,references=[]}){
 const map=new Map(),albums={}
 for(const m of profiles)if(m.album&&m.photo)(albums[(m.source||'')+m.album]??=[]).push(m.photo)
 for(const m of profiles.sort((a,b)=>b.date-a.date)){
  let ids=m.owner?[m.owner]:handles(m)
  if(ids.length!==1)continue
  const rates=postRates(m)
  const pictures=albums[(m.source||'')+m.album]||(m.photo?[m.photo]:[])
  const entry={source:m.source,groupId:m.groupId,date:m.date,rates,text:m.text,links:m.links}
  if(map.has(ids[0])){
   const p=map.get(ids[0])
   p.posts.push(entry)
   updatePrice(p,entry)
   p.hours||=hours(m.text)
   if(!p.photos.length)p.photos=pictures
   continue
  }
  let id=ids[0], name=m.topic||m.text.match(/(?:tên|name|nickname)\s*[:\-]\s*([^\n|@]+)/i)?.[1]||m.text.trim().split(/[\n|@]/)[0]
  name=name.replace(/^[^\p{L}]+/u,'').trim()
  if(!name||(!m.topic&&name.length>36)||/https?:|t\.me/i.test(name))name=id
  map.set(id,{id,name,date:m.date,price:rates[0],priceDate:rates.length?m.date:undefined,hours:hours(m.text),text:m.text,photos:pictures,posts:[entry],reviews:[]})
 }
 for(const m of references.sort((a,b)=>b.date-a.date)){
  const ids=handles(m).filter(id=>map.has(id))
  if(ids.length===1)addReference(map.get(ids[0]),m)
 }
 for(const m of reviews.sort((a,b)=>b.date-a.date)){
  const ids=('owner' in m?[m.owner]:handles(m)).filter(id=>map.has(id))
  if(ids.length===1)map.get(ids[0]).reviews.push(m)
 }
 const media=new Map()
 for(const m of profiles)if(m.photo)media.set(m.photo,{key:m.photo,video:!!m.video,date:m.date,source:m.source})
 for(const p of map.values()){
  p.gallery=new Map(p.photos.map(key=>[key,media.get(key)||{key,source:'Bài đăng'}]))
 }
 for(const m of profiles){
  if(!m.photo)continue
  const ids=m.owner?[m.owner]:handles(m)
  if(ids.length===1)map.get(ids[0])?.gallery.set(m.photo,media.get(m.photo))
 }
 for(const p of map.values()){
  p.gallery=[...p.gallery.values()].sort((a,b)=>b.date-a.date)
  p.photos=p.gallery.map(m=>m.key)
 }
 return [...map.values()]
}
if(typeof module!=='undefined')module.exports={isReview,collectReviews,parse,price,hours,handles,topicRows,addReference}

function prices(text){
 const results=new Set()
 // Ignore payment chatter line by line, keeping any separate tariff lines.
 const normalized=fold(text).split(/[\n;|]+|,(?!\d)/)
  .filter(line=>!/\b(?:ck|chuyen khoan|coc|tien coc|dat coc|tuong(?: la)?)\s*[:=-]?\s*\d/.test(line))
  .join('\n')
  .replace(/\b(?:cao|chieu cao)\s*:?\s*\dm\d\b/g,'')
  .replace(/\b(\d)m(\d)\b/g,'$1tr$2')
  .split('\n').map(line=>tariffContext(line)||/^\s*(?:@\w+\s+)?\d+m\s*$/.test(line)
   ?line.replace(/\b(\d+(?:[.,]\d+)?)m\b/g,'$1tr'):line).join('\n')
 const matches=normalized.matchAll(/\b(\d+(?:[.,]\d+)*)[ \t]*(trieu|tr|k|nghin|vnd|d|₫)(\d{1,3})?(?![a-z0-9])/g)
 for(const [,digits,unit,tail] of matches){
  const n=unit.startsWith('tr')?Math.round(Number(digits.replace(',','.'))*1e6)+Number('0.'+(tail||0))*1e6:Number(digits.replace(/[.,]/g,''))*(unit==='k'||unit==='nghin'?1000:1)
  if(n>=10000&&n<1e9)results.add(n)
 }
 if(!results.size){
  const match=normalized.match(/(?:gia|price|phi)\s*[:=-]?\s*(\d+(?:[.,]\d+)*)(?![a-z0-9])/)
  if(match){
   const n=Number(match[1].replace(/[.,]/g,''))
   const amount=n<10000?n*1000:n
   if(amount>=10000&&amount<1e9)results.add(amount)
  }
 }
 return [...results]
}
function vnDay(date){
 return new Date(date+7*3600000).toISOString().slice(0,10)
}
function schedule(rows){
 const slots=new Map()
 for(const m of [...rows].sort((a,b)=>b.date-a.date)){
  let day='',status=''
  for(let line of fold(m.text).split(/\n|;|(?=✅|❌|🟢|🔴)/)){
   const d=line.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/)
   if(d){
    const year=d[3]?Number(d[3])+(d[3].length===2?2000:0):Number(vnDay(m.date).slice(0,4))
    const iso=[year,d[2].padStart(2,'0'),d[1].padStart(2,'0')].join('-')
    day=Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().startsWith(iso)?iso:''
    status=''
   }else if(/\b(hom nay|ngay mai|mai)\b/.test(line)){
    day=vnDay(m.date+(/\bmai\b/.test(line)?86400000:0))
    status=''
   }
   const taken=/\b(da dat|da book|kin lich|het cho|het slot|kin|booked|full|da chot|khong con trong)\b/.test(line)
   const free=/\b(con trong|trong lich|con slot|ranh|available|trong|chua dat)\b/.test(line)
   if(/\b(huy|doi lich|khong trong)\b/.test(line)||taken&&free)status='unknown'
   else if(taken||free)status=taken?'taken':'free'
   else if(!/^\s*[\d•+✅❌🟢🔴-]/u.test(line))status=''
   if(!status||!day)continue
   for(const match of line.matchAll(/\b(?:[01]?\d|2[0-3])(?:h|:)[0-5]?\d?\s*(?:-|–|—|den|toi|~)\s*(?:[01]?\d|2[0-4])(?:h|:)[0-5]?\d?(?!\d)/g)){
    const range=hours(match[0])
    if(!range)continue
    const key=day+' '+range
    if(!slots.has(key))slots.set(key,{day,range,status,updated:m.date})
    else if(slots.get(key).updated===m.date&&slots.get(key).status!==status)slots.get(key).status='unknown'
   }
  }
 }
 return [...slots.values()].sort((a,b)=>(a.day+a.range).localeCompare(b.day+b.range))
}
const services={massage:/\b(?:massage|mat[\s-]*xa|masa|mss)\b/,overnight:/\b(?:qua\s*dem|overnight|ngu dem)\b/}
function hasService(text){
 const t=fold(text)
 return Object.values(services).some(re=>re.test(t))
}
function serviceState(line,re,rates){
 const t=fold(line).replace(/\s+/g,' '),match=t.match(re)
 if(!match||t.includes('?'))return
 const before=t.slice(0,match.index).trim(),after=t.slice(match.index+match[0].length).replace(/^[\s:=-]+/,'')
 const no='(?:khong|ko|k|kh|hong|no)'
 if(new RegExp('\\b'+no+'(?: (?:co|nhan|lam|di|ho tro|phuc vu))*$').test(before)||new RegExp('^'+no+'(?: (?:co|nhan|lam|di))?[.! ]*$').test(after)||/❌$/.test(before)||/^❌/.test(after))return 'no'
 if(rates.length||/\b(co|nhan|lam|di|phuc vu|ho tro)$/.test(before)||/^(co|ok|nhan|lien he|inbox|ib)\b/.test(after)||/✅$/.test(before)||/^✅/.test(after)||t.trim()===match[0])return 'yes'
}
function serviceDetails(p){
 const posts=[...(p.posts||[])]
 if(p.bioData?.bio)posts.push({text:p.bioData.bio,source:'Bio @'+p.id,date:p.bioData.updated})
 if(p.result){
  const source=p.result.name||'Nhóm riêng'
  if(p.result.about)posts.push({source,text:p.result.about,date:p.result.updated})
  for(const m of p.result.rows||[])posts.push({...m,source})
 }
 const state={massage:'unknown',overnight:'unknown'},latest={},rows=[],seen=new Set()
 for(const m of posts.sort((a,b)=>(b.date||0)-(a.date||0))){
  const parts=(m.text||'').split(/[\n;|•]+|,(?!\d)|\s*\/\s*(?=(?:có |không |ko )?(?:massage|qua đêm))|(?<=\d(?:k|tr|đ|₫))\s+(?=(?:có |không |ko )?(?:massage|qua đêm))|(?<=massage|qua đêm)\s+(?:và\s+)?(?=(?:có|không|ko)\s)/i)
  for(const part of parts){
   const line=part.trim()
   if(!line)continue
   const rates=m.rates?.length===0?[]:prices(line)
   for(const [key,re] of Object.entries(services)){
    const value=serviceState(line,re,rates)
    if(!value)continue
    const date=m.date||0
    if(latest[key]===undefined){latest[key]=date;state[key]=value}
    else if(date===latest[key]&&value!==state[key])state[key]='unknown'
   }
   if(!rates.length||seen.has(line))continue
   seen.add(line)
   const label=rates.length===1?line.replace(/\s*[:=–-]?\s*\d+(?:[.,]\d+)*\s*(?:triệu|trieu|tr|k|nghìn|nghin|vnđ|vnd|đ|d|₫)\d{0,3}\s*$/i,'').trim():line
   rows.push({line,label:label||'Chưa ghi dịch vụ',rates,source:m.source,date:m.date})
  }
 }
 return {state,rows}
}
if(typeof module!=='undefined')Object.assign(module.exports,{prices,schedule,serviceDetails})
