import {encodeAnswer} from './recoverable-client.mjs';
export async function submitPrivate({answer,scope,token,outbox,invoke,upload,status,attempts=3,sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 if(!scope||!outbox)throw Error('Durable outbox required');
 const encoded=await encodeAnswer(answer);
 const p=await outbox.prepare(scope,{answer,bytes:Array.from(encoded.bytes),encoding:encoded.encoding});
 if(JSON.stringify(p.answer.answer)!==JSON.stringify(answer))throw Error('Recover original pending answer first');
 const bytes=Uint8Array.from(p.answer.bytes);
 const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 const base={token,request:p.request};
 const accepted=r=>r?.accepted===true&&r.request_id===p.request;
 async function confirm(r){if(!accepted(r))return false;await outbox.remove(scope,p.request);return true;}
 for(let i=0;i<attempts;i++){
  try{const r=await status(base);if(await confirm(r))return r;}catch{}
  try{const r=await invoke({...base,action:'finalize'});if(await confirm(r))return r;}catch{}
  try{
   const r=await invoke({...base,action:'reserve',sha256,bytes:bytes.length,encoding:p.answer.encoding});
   if(r.request_id!==p.request||!r.path||!r.upload_token)throw Error('Invalid reservation');
   await upload(r.path,r.upload_token,bytes);
  }catch{}
  try{const r=await invoke({...base,action:'finalize'});if(await confirm(r))return r;}catch{}
  if(i+1<attempts)await sleep(1000*2**i+Math.random()*500);
 }
 throw Error('Submission unconfirmed; original answer retained');
}
