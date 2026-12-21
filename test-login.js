const fs=require('node:fs')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const code=fs.readFileSync('app.js','utf8')
const handler=code.slice(code.indexOf("$('#account').onclick"),code.indexOf('if(local||secret)'))
const button={}
let screen
const requests=[]
const mock={
 $:()=>button,dlg:{open:true},modal:()=>{},login:s=>screen=s,fail:e=>{throw e},
 api:async action=>{
  requests.push(action)
  return action==='state'?{phase:'off',configured:true}:{phase:'qr',image:'dummy'}
 }
}
vm.runInNewContext(handler,mock)
button.onclick().then(()=>{
 assert.deepEqual(requests,['state','login'])
 assert.equal(screen.phase,'qr')
 console.log('Mocked public QR flow passed')
})
