import {submitPrivate} from './private-upload-client.mjs';
import {indexedOutbox} from './recoverable-client.mjs';
export function createStudentTransport({url,anonKey,storage,outbox=indexedOutbox('fd2-private-outbox'),fetcher=fetch}){
 if(new URL(url).origin!=='https://hqkbakpsdxwkelzgorcy.supabase.co')throw Error('Staging only');
 async function post(path,body){
 const r=await fetcher(url+path,{method:'POST',headers:{apikey:anonKey,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('Request failed '+r.status);return r.json();
 }
 return {submit:({answer,session,student,token})=>{
 if(!session||!student||!/^[0-9a-f]{64}$/.test(token))throw Error('Invalid participant');
 return submitPrivate({answer,scope:JSON.stringify([url,session,student]),token,outbox,
 invoke:p=>post('/functions/v1/fd2-answer',p),
 status:p=>post('/rest/v1/rpc/fd2_submission_status',{p_token:p.token,p_request:p.request}),
 upload:async(path,signed,bytes)=>{
 const {error}=await storage.from('fd2-private-answers').uploadToSignedUrl(path,signed,bytes,{contentType:'application/octet-stream',upsert:false});
 if(error)throw Error('Upload failed');
 }});
 }};
}
