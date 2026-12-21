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
function parse({profiles,reviews}){
 const map=new Map(),albums={}
 for(const m of profiles)if(m.album&&m.photo)(albums[m.album]??=[]).push(m.photo)
 for(const m of profiles.sort((a,b)=>b.date-a.date)){
  let ids=handles(m)
  if(ids.length!==1||map.has(ids[0]))continue
  let id=ids[0], name=m.text.match(/(?:tên|name|nickname)\s*[:\-]\s*([^\n|@]+)/i)?.[1]||m.text.trim().split(/[\n|@]/)[0]
  name=name.replace(/^[^\p{L}]+/u,'').trim()
  if(!name||name.length>36||/https?:|t\.me/i.test(name))name=id
  map.set(id,{id,name,date:m.date,price:price(m.text),hours:hours(m.text),text:m.text,photos:albums[m.album]||(m.photo?[m.photo]:[]),reviews:[]})
 }
 for(const m of reviews.sort((a,b)=>b.date-a.date)){
  const ids=handles(m).filter(id=>map.has(id))
  if(ids.length===1)map.get(ids[0]).reviews.push(m)
 }
 return [...map.values()]
}
if(typeof module!=='undefined')module.exports={parse,price,hours,handles}

