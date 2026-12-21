const fs=require('node:fs')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const code=fs.readFileSync('app.js','utf8')
const handler=code.slice(code.indexOf("$('#account').onclick"),code.indexOf('if(local||secret)'))
const prefer=code.slice(code.indexOf('function prefersPhone'),code.indexOf('function phoneScreen'))
async function testDevice(mobile){
 const button={}
 let screen
 const requests=[]
 const mock={
  local:false,matchMedia:()=>({matches:mobile}),
  $:()=>button,dlg:{open:true},modal:()=>{},login:s=>screen=s,fail:e=>{throw e},
  api:async action=>{
   requests.push(action)
   return action==='state'?{phase:'off',configured:true}:{phase:'qr',image:'dummy'}
  }
 }
 vm.runInNewContext(prefer+handler,mock)
 await button.onclick()
 assert.deepEqual(requests,mobile?['state']:['state','login'])
 assert.equal(screen.phase,mobile?'off':'qr')
 if(mobile){
  let called=false
  vm.runInNewContext(code.slice(code.indexOf('function login(s)'),code.indexOf('async function sync(ids)'))+';login(screen)',{
    ...mock,screen,interval:null,clearInterval,phoneScreen:()=>{called=true},prefersPhone:()=>true,
    $:()=>null
  })
  assert.ok(called)
 }
}
async function run(){
 await testDevice(false)
 await testDevice(true)
 const {phoneFlow,normalizeNumber}=await import('./phone.mjs')
 assert.equal(normalizeNumber('0912 345 678'),'+84912345678')
 assert.equal(normalizeNumber('+84 912 345 678'),'+84912345678')
 assert.throws(()=>normalizeNumber('0123'))
 const sent={type:'app',phoneCodeHash:'test',nextType:'sms',timeout:30}
 const client={
  sendCode:async()=>sent,
  resendCode:async data=>{assert.equal(data.phoneCodeHash,'test');return {...sent,phoneCodeHash:'new',type:'sms'}},
  signIn:async data=>{
   assert.equal(data.phoneCodeHash,'new')
   if(data.phoneCode==='00000')throw Error('PHONE_CODE_INVALID')
   if(data.phoneCode==='11111')throw Error('PHONE_CODE_EXPIRED')
   if(data.phoneCode==='22222')throw Error('SESSION_PASSWORD_NEEDED')
   return {type:'user'}
  },
  checkPassword:async data=>{
   if(!data.password)throw Error('PASSWORD_HASH_INVALID')
   return {type:'user'}
  }
 }
 const step=phoneFlow(client,new AbortController().signal)
 const start=async()=>{
  const s=await step('phone',{phone:'0912345678'})
  assert.equal(s.phase,'code')
  assert.equal(s.end,'678')
  assert.ok(!JSON.stringify(s).includes('test'))
  assert.equal((await step('resend')).via,'SMS')
 }
 await start()
 await assert.rejects(step('code',{code:'00000'}),/chưa đúng/)
 assert.equal((await step('code',{code:'11111'})).phase,'phone')
 await start()
 assert.equal((await step('code',{code:'22222'})).phase,'password')
 await assert.rejects(step('password',{password:''}),/chưa đúng/)
 assert.ok((await step('password',{password:'mock'})).user)
 await start()
 assert.ok((await step('code',{code:'33333'})).user)
 console.log('Desktop QR, mobile phone, retry, expiry, 2FA and sign-in mocks passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
