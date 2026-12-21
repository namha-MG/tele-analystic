const fs=require('node:fs')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const app=fs.readFileSync('app.js','utf8')
const web=fs.readFileSync('browser.mjs','utf8')
async function run(){
 const {networkMiddlewares}=await import('@mtcute/web')
 const events=[]
 const setup=web.slice(web.indexOf('function middlewares()'),web.indexOf('function reportWait'))
 const stack=vm.runInNewContext(setup+';middlewares()',{networkMiddlewares,notifyWait:s=>events.push(s)})
 const flood={_:'mt_rpc_error',errorMessage:'FLOOD_WAIT_12',errorCode:420}
 let count=0
 const invoke=stack.reduceRight((next,fn)=>ctx=>fn(ctx,next),async()=>++count===1?flood:'ok')
 const ctx=method=>({request:{_:method},manager:{teardownSignal:new AbortController().signal}})
 assert.equal(await invoke(ctx('auth.sendCode')),flood)
 assert.equal(count,1)
 assert.deepEqual(events,[])
 count=0
 const start=Date.now()
 assert.equal(await invoke(ctx('messages.search')),'ok')
 assert.ok(Date.now()-start>=11950)
 assert.deepEqual(events,[12])
 assert.equal(count,2)
 let now=100,calls=0
 const root={prepend(el){el.parentNode=this}}
 const env={
  window:{addEventListener(){}},document:{createElement:()=>({remove(){},setAttribute(){}}),body:root},
  dlg:{open:false},panel:{},enrichAll:{},local:true,Date:{now:()=>now},
  setInterval(){},clearInterval(){},setTimeout(fn,t){now+=t;fn()},
  requestTelegram:async()=>{calls++;if(calls===1)throw Error('Telegram API Error: FLOOD_WAIT_12');return 'done'}
 }
 const part=app.slice(app.indexOf('let waitUntil='),app.indexOf('async function requestTelegram'))
 vm.runInNewContext(part,env)
 assert.equal(env.waitSeconds({text:'FLOOD_WAIT_%d',seconds:12}),12)
 assert.equal(env.waitSeconds({message:'Telegram yêu cầu chờ 12 giây.'}),12)
 assert.equal(await env.api('topic'), 'done')
 assert.equal(now,12100)
 calls=0
 await assert.rejects(env.api('phone'),e=>e.limited)
 await assert.rejects(env.api('phone'),e=>e.limited)
 assert.equal(calls,1)
 now+=12000
 assert.equal(await env.api('phone'),'done')
 console.log('FLOOD_WAIT_12: read resumed after 12s, login blocked until user retry')
}
run().catch(e=>{console.error(e);process.exitCode=1})
