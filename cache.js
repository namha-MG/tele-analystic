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
async function collectDelta(payload,previous,readTopic,progress){
 const topics=payload.topics||[]
 const history=combineRows([...payload.profiles,...payload.references,...payload.reviews],previous?.history)
 const threads={}
 let count=history.length-(previous?.history.length||0),skipped=0,failed=0,n=0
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
 const [board,review,c,d,e,...additional]=payload.sources
 const others=[c,d,e].filter(Boolean)
 const reviewGroups=[review,...additional].filter(Boolean)
 const candidates=history.filter(m=>reviewGroups.includes(m.groupId)||isReview(m.text))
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
 for(const [people,oldPeople] of [[items,previous?.items],[ordinary,previous?.ordinary]]){
  const known=new Map((oldPeople||[]).map(p=>[p.id,p]))
  for(const p of people){
   const old=known.get(p.id)
   if(!old)continue
   for(const k of ['bioData','booking','result','lookedUp','lookupWarning','accountMedia','mediaUpdated'])p[k]=old[k]
   for(const post of old.posts)if(post.extra)addReference(p,post)
  }
 }
 return {history,threads,items,ordinary,regular,reviewLinks:payload.reviewLinks||[],reviews,reviewVersion:1,sources:payload.sources,count,skipped,failed,updated:Date.now()}
}
if(typeof module!=='undefined')module.exports={combineRows,cursors,collectDelta,archive}
