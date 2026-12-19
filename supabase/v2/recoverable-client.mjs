// Staging only. Scope is unique to a participant and session.
export function indexedOutbox(name='fd2-outbox'){
 const db=new Promise((resolve,reject)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore('pending');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 async function tx(fn){const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction('pending','readwrite');let result;t.oncomplete=()=>resolve(result);t.onabort=()=>reject(t.error||Error('Outbox aborted'));fn(t.objectStore('pending'),v=>{result=v;});});}
 return {prepare:(key,answer)=>tx((s,done)=>{const r=s.get(key);r.onsuccess=()=>{if(r.result)return done(r.result);const p={request:crypto.randomUUID(),answer};s.add(p,key);done(p);};}),remove:(key,request)=>tx((s,done)=>{const r=s.get(key);r.onsuccess=()=>{if(r.result?.request===request)s.delete(key);done(true);};})};
}
export async function submitRecoverable({url,anonKey,token,scope,answer,outbox,fetcher=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms)),attempts=3}){
 if(!scope||!outbox)throw Error('Durable outbox required');
 const p=await outbox.prepare(scope,answer);
 if(JSON.stringify(p.answer)!==JSON.stringify(answer))throw Error('Recover original pending answer first');
 const base={p_token:token,p_request:p.request};
 async function rpc(name,body){try{const r=await fetcher(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:anonKey,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});return r.ok?await r.json():null;}catch{return null;}}
 for(let i=0;i<attempts;i++){
  for(const [name,body] of [['fd2_submission_status',base],['fd2_submit',{...base,p_answer:p.answer}],['fd2_submission_status',base]]){
   const r=await rpc(name,body);if(r?.accepted===true&&r.request_id===p.request){await outbox.remove(scope,p.request);return r;}
  }
  if(i+1<attempts)await sleep(1000*2**i+Math.random()*500);
 }
 throw Error('Submission unconfirmed; original answer retained');
}
export async function encodeAnswer(answer){
 const raw=new TextEncoder().encode(JSON.stringify(answer));
 if(typeof CompressionStream==='undefined')return {bytes:raw,encoding:'identity'};
 const bytes=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
 return bytes.length<raw.length?{bytes,encoding:'gzip'}:{bytes:raw,encoding:'identity'};
}
