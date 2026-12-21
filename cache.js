// Cache only after Telegram confirms which account owns this session.
const archiveName='telescope-content-v1'
let archiveDB
function openArchive(){
 if(!archiveDB)archiveDB=new Promise((resolve,reject)=>{
  const request=indexedDB.open(archiveName,1)
  request.onupgradeneeded=()=>request.result.createObjectStore('content')
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>resolve(request.result)
 })
 return archiveDB
}
async function archiveOp(mode,operation){
 const db=await openArchive()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('content',mode)
  const request=operation(tx.objectStore('content'))
  tx.oncomplete=()=>resolve(request.result)
  tx.onabort=()=>reject(tx.error)
 })
}
const archive={
 get:(uid,key)=>archiveOp('readonly',s=>s.get(uid+':'+key)),
 put:(uid,key,v)=>archiveOp('readwrite',s=>s.put(v,uid+':'+key)),
 clear:()=>archiveOp('readwrite',s=>s.clear())
}
function combineRows(newer,older=[]){
 const seen=new Set()
 return [...newer,...older].filter(row=>{
  if(!row.messageId)return true
  const id=row.groupId+':'+row.messageId
  if(seen.has(id))return false
  seen.add(id)
  return true
 })
}
function cursors(snapshot){
 const marks={}
 for(const row of snapshot?.history||[]){
  if(row.groupId&&row.messageId)marks[row.groupId]=Math.max(marks[row.groupId]||0,row.messageId)
 }
 return marks
}
function recentSources({sources,regular=[]},now=Date.now()){
 const ids=new Set([...sources.slice(2,5),...regular.map(g=>g.id)].filter(Boolean))
 const cutoff=now-86400000
 return row=>!ids.has(row.groupId)||row.date>=cutoff
}
function restoreProfileData(people,oldPeople,keep){
 const known=new Map((oldPeople||[]).map(p=>[p.id,p]))
 for(const p of people){
  const old=known.get(p.id)
  if(!old)continue
  for(const k of ['bioData','booking','result','lookedUp','lookupWarning','accountMedia','mediaUpdated'])p[k]=old[k]
  for(const post of old.posts)if(post.extra&&keep(post))addReference(p,post)
 }
}
function cleanCachedReviews(snapshot){
 if(snapshot.reviewRules===2)return false
 const keep=m=>isReview(m.text)
 snapshot.reviews=(snapshot.reviews||[]).filter(keep)
 for(const p of [...snapshot.items,...(snapshot.ordinary||[])])p.reviews=p.reviews.filter(keep)
 snapshot.reviewRules=2
 return true
}
function pruneExpired(snapshot){
 const keep=recentSources(snapshot)
 const history=snapshot.history.filter(keep)
 let changed=history.length!==snapshot.history.length
 for(const p of snapshot.items){
  const posts=p.posts.filter(keep)
  if(posts.length!==p.posts.length){
   changed=true
   p.posts=posts
   p.hours=posts.map(m=>hours(m.text)).find(Boolean)||''
  }
 }
 if(!changed&&!snapshot.ordinary?.some(p=>p.posts.some(m=>!keep(m))))return false
 snapshot.history=history
 snapshot.reviews=(snapshot.reviews||[]).filter(keep)
 for(const p of snapshot.items)p.reviews=p.reviews.filter(keep)
 const prices=snapshot.sources.slice(2,5).filter(Boolean).map(id=>({id}))
 const ordinary=regularProfiles(history,snapshot.reviews,[...prices,...(snapshot.regular||[])])
 restoreProfileData(ordinary,snapshot.ordinary,keep)
 snapshot.ordinary=ordinary
 return true
}
async function collectDelta(payload,previous,readTopic,progress){
 const topics=payload.topics||[]
 const keep=recentSources(payload)
 const retained=(previous?.history||[]).filter(keep)
 const history=combineRows([...payload.profiles,...payload.references.filter(keep),...payload.reviews],retained)
 const threads={}
 let count=history.length-retained.length,skipped=0,failed=0,n=0
 for(const topic of topics){
  progress(++n,topics.length,topic.title)
  const old=previous?.threads[topic.id]
  let rows=old?.rows||[]
  let head=old?.head||0
  if(!head||topic.head!==head){
   const fresh=[]
   let offset=0
   try{
    for(;;){
     const page=await readTopic(topic.id,offset,head)
     fresh.push(...page.rows.filter(m=>!head||m.messageId>head))
     progress(n,topics.length,topic.title,fresh.length)
     if(!page.next||page.next===offset||page.next<=head)break
     offset=page.next
    }
    rows=combineRows(fresh,rows)
    count+=rows.length-(old?.rows.length||0)
    head=topic.head
   }catch(e){
    if(e.limited||e.name==='AbortError')throw e
    failed++
   }
  }
  threads[topic.id]={head,rows}
 }
 const [board,,c,d,e]=payload.sources
 const others=[c,d,e].filter(Boolean)
 const candidates=history.slice()
 const profiles=history.filter(m=>m.groupId===board&&!isReview(m.text))
 for(const topic of topics){
  const matched=topicRows(topic,threads[topic.id].rows)
  if(!matched.length)skipped++
  for(const row of matched)profiles.push(row)
  for(const m of threads[topic.id].rows){
   if(isReview(m.text))candidates.push({...m,owner:matched[0]?.owner,source:'Bảng vàng · '+topic.title})
  }
 }
 const reviews=collectReviews(candidates,history)
 const items=parse({profiles,reviews,
  references:history.filter(m=>others.includes(m.groupId)&&!isReview(m.text))})
 const regular=payload.regular||[]
 const ordinary=regularProfiles(history,reviews,[...others.map(id=>({id})),...regular])
 restoreProfileData(items,previous?.items,keep)
 restoreProfileData(ordinary,previous?.ordinary,keep)
 return {history,threads,items,ordinary,regular,reviewLinks:payload.reviewLinks||[],reviews,reviewVersion:1,reviewRules:2,sources:payload.sources,count,skipped,failed,updated:Date.now()}
}
if(typeof module!=='undefined')module.exports={combineRows,cursors,collectDelta,archive}
