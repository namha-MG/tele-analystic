function fold(s){return s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d')}
function handles(m){
 const all=[m.text,...(m.links||[])].join(' ')
 return [...new Set(Array.from(all.matchAll(/(?:^|[^\w])(?:@|t\.me\/)([a-z][a-z0-9_]{3,31})\b/gi),x=>x[1].toLowerCase()).filter(x=>!['joinchat','share','proxy'].includes(x)))]
}
function price(text){
 const t=fold(text)
 const p=t.match(/(\d+(?:[.,]\d+)*)\s*(trieu|tr|k|nghin|vnd|d|₫)(?![a-z])/i)||t.match(/(?:gia|price|phi)\s*[:=-]?\s*(\d+(?:[.,]\d+)*)/)
 if(!p)return null
 if(p[2]?.startsWith('tr'))return Math.round(Number(p[1].replace(',','.'))*1e6)
 let n=Number(p[1].replace(/[.,]/g,''))
 return n*(p[2]=='k'||p[2]=='nghin'||(!p[2]&&n<10000)?1000:1)
}
function hours(text){
 if(/24\s*\/\s*7/.test(text))return '00:00 – 24:00'
 const m=fold(text).match(/\b([01]?\d|2[0-3])\s*(?:[h:](\d\d)?)?\s*(?:-|–|—|den|toi|~)\s*([01]?\d|2[0-4])(?:[h:](\d\d)?)?(?!\d)/)
 return m ? [1,3].map(i=>m[i].padStart(2,'0')+':'+(m[i+1]||'00')).join(' – '):''
}
function topicRows(topic,rows){
 const heading=handles({text:topic.title})
 const mentions=rows.flatMap(m=>Array.from(m.text.matchAll(/(?:^|[^\w])@([a-z][a-z0-9_]{3,31})\b/gi),x=>x[1].toLowerCase()))
 const candidates=[...new Set(mentions.length?mentions:rows.flatMap(handles))]
 const id=heading.length===1?heading[0]:candidates.length===1?candidates[0]:null
 if(!id)return []
 const posts=rows.filter(m=>{
  const ids=handles(m)
  return !ids.length||ids.includes(id)
 })
 if(!posts.length)posts.push({text:topic.title,date:topic.date})
 return posts.map(m=>({...m,owner:id,topic:topic.title,source:'Bảng vàng · '+topic.title}))
}
function addReference(p,m){
 const rates=prices(m.text)
 if(!rates.length&&!hours(m.text)&&!hasService(m.text))return
 if(p.posts.some(x=>x.source===m.source&&x.text===m.text))return
 p.posts.push({...m,rates})
 p.price??=rates[0]
 p.hours||=hours(m.text)
 if(!p.photos.length&&m.photo)p.photos=[m.photo]
}
function parse({profiles,reviews,references=[]}){
 const map=new Map(),albums={}
 for(const m of profiles)if(m.album&&m.photo)(albums[(m.source||'')+m.album]??=[]).push(m.photo)
 for(const m of profiles.sort((a,b)=>b.date-a.date)){
  let ids=m.owner?[m.owner]:handles(m)
  if(ids.length!==1)continue
  const rates=prices(m.text)
  const pictures=albums[(m.source||'')+m.album]||(m.photo?[m.photo]:[])
  const entry={source:m.source,date:m.date,rates,text:m.text}
  if(map.has(ids[0])){
   const p=map.get(ids[0])
   p.posts.push(entry)
   p.price??=rates[0]
   p.hours||=hours(m.text)
   if(!p.photos.length)p.photos=pictures
   continue
  }
  let id=ids[0], name=m.topic||m.text.match(/(?:tên|name|nickname)\s*[:\-]\s*([^\n|@]+)/i)?.[1]||m.text.trim().split(/[\n|@]/)[0]
  name=name.replace(/^[^\p{L}]+/u,'').trim()
  if(!name||(!m.topic&&name.length>36)||/https?:|t\.me/i.test(name))name=id
  map.set(id,{id,name,date:m.date,price:rates[0],hours:hours(m.text),text:m.text,photos:pictures,posts:[entry],reviews:[]})
 }
 for(const m of references.sort((a,b)=>b.date-a.date)){
  const ids=handles(m).filter(id=>map.has(id))
  if(ids.length===1)addReference(map.get(ids[0]),m)
 }
 for(const m of reviews.sort((a,b)=>b.date-a.date)){
  const ids=handles(m).filter(id=>map.has(id))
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
if(typeof module!=='undefined')module.exports={parse,price,hours,handles,topicRows,addReference}

function prices(text){
 const results=new Set()
 const matches=fold(text).matchAll(/\b(\d+(?:[.,]\d+)*)\s*(trieu|tr|k|nghin|vnd|d|₫)(\d{1,3})?(?![a-z0-9])/g)
 for(const [,digits,unit,tail] of matches){
  const n=unit.startsWith('tr')?Math.round(Number(digits.replace(',','.'))*1e6)+Number('0.'+(tail||0))*1e6:Number(digits.replace(/[.,]/g,''))*(unit==='k'||unit==='nghin'?1000:1)
  if(n>=10000&&n<1e9)results.add(n)
 }
 if(!results.size&&price(text)>=10000)results.add(price(text))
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
   const rates=prices(line)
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
