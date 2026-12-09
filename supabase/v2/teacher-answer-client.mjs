// Staging adapter. Never use a service-role key in the browser.
export async function readTeacherAnswer({url,anonKey,accessToken,session,student,fetcher=fetch,signal}){
 if(new URL(url).origin!=='https://hqkbakpsdxwkelzgorcy.supabase.co')throw Error('Staging only');
 if(!accessToken||!session||!student)throw Error('Missing teacher credentials or answer identity');
 const timeout=AbortSignal.timeout(30000);
 const r=await fetcher(url+'/functions/v1/fd2-teacher-answer',{method:'POST',headers:{apikey:anonKey,Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},body:JSON.stringify({session,student}),cache:'no-store',signal:signal?AbortSignal.any([signal,timeout]):timeout});
 if(!r.ok)throw Error('Answer unavailable ('+r.status+')');
 const a=await r.json();
 if(typeof a.request_id!=='string'||typeof a.received_at!=='string'||!a.answer||typeof a.answer!=='object'||Array.isArray(a.answer))throw Error('Invalid answer response');
 return a;
}
// Only the latest selection may update the grading view.
export function createTeacherAnswerLoader(read=readTeacherAnswer){
 let current=null;
 return {cancel(){current?.abort();current=null;},async load(options,onAnswer){
 current?.abort();const controller=new AbortController();current=controller;
 try{const a=await read({...options,signal:controller.signal});if(current!==controller||controller.signal.aborted)return false;onAnswer(a);return true;}
 catch(e){if(current!==controller||controller.signal.aborted)return false;throw e;}
 finally{if(current===controller)current=null;}
 }};
}
