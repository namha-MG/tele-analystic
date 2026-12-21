export function normalizeNumber(value){
 let phone=value.replace(/[\s().-]/g,'')
 if(/^0[35789]\d{8}$/.test(phone))phone='+84'+phone.slice(1)
 if(/^84\d{9}$/.test(phone))phone='+'+phone
 if(!/^\+[1-9]\d{6,14}$/.test(phone))throw Error('Nhập số Việt Nam 10 chữ số hoặc số quốc tế có dấu +.')
 return phone
}

export function phoneFlow(client,signal){
 let pending
 function sent(phone,result){
  if(result.type==='user')return {user:result}
  const via={app:'tin nhắn trong Telegram',sms:'SMS',email:'email',call:'cuộc gọi',missed_call:'cuộc gọi nhỡ',flash_call:'cuộc gọi nhỡ',sms_word:'SMS',sms_phrase:'SMS'}[result.type]
  if(!via)return {phase:'phone',warning:'Telegram yêu cầu phương thức khác. Hãy mở ứng dụng Telegram chính thức và kiểm tra tài khoản hoặc dùng mã QR.'}
  pending={phone,phoneCodeHash:result.phoneCodeHash}
  return {phase:'code',via,end:phone.slice(-3),words:['sms_word','sms_phrase'].includes(result.type),
   retryAt:result.nextType&&result.nextType!=='none'?Date.now()+1000*(result.timeout||0):null}
 }
 return async function step(action,data){
  try{
   if(action==='phone'){
    const phone=normalizeNumber(data.phone)
    return sent(phone,await client.sendCode({phone,abortSignal:signal}))
   }
   if(action==='resend')return sent(pending.phone,await client.resendCode({...pending,abortSignal:signal}))
   if(action==='code'){
    const phoneCode=data.code.trim()
    if(!phoneCode)throw Error('Hãy nhập mã xác nhận.')
    const user=await client.signIn({...pending,phoneCode,abortSignal:signal})
    pending=null
    return {user}
   }
   if(action==='password')return {user:await client.checkPassword({password:data.password,abortSignal:signal})}
  }catch(e){
   if(e.seconds||/FLOOD(?:_TEST_PHONE|_PREMIUM)?_WAIT_\d+/i.test(e.message))throw e
   const msg=String(e.text||e.message||'')
   if(msg.includes('SESSION_PASSWORD_NEEDED')){
    pending=null
    return {phase:'password'}
   }
   if(/PHONE_CODE_EXPIRED|PHONE_CODE_HASH_EMPTY|AUTH_RESTART/.test(msg))return {phase:'phone',warning:'Mã đã hết hạn. Hãy yêu cầu mã mới.'}
   if(/PHONE_NUMBER_INVALID|PHONE_NUMBER_BANNED/.test(msg))throw Error('Telegram không chấp nhận số điện thoại này. Kiểm tra số và mã quốc gia.')
   if(/PHONE_CODE_INVALID|PHONE_CODE_EMPTY/.test(msg))throw Error('Mã chưa đúng. Hãy thử lại.')
   if(msg.includes('PASSWORD_HASH_INVALID'))throw Error('Mật khẩu hai bước chưa đúng.')
   if(/FLOOD|PHONE_NUMBER_FLOOD/.test(msg))throw Error('Telegram giới hạn số lần thử. Vui lòng đợi trước khi thử lại.')
   if(/Payment is required/.test(msg))throw Error('Telegram yêu cầu xác minh trong ứng dụng chính thức. Hãy mở Telegram trên điện thoại.')
   if(/^(Nhập số|Hãy nhập)/.test(msg))throw e
   throw Error('Không thể xác minh với Telegram. Kiểm tra mạng và thử lại hoặc dùng QR.')
  }
 }
}
