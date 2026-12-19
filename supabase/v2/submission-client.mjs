// Pilot adapter; not loaded by production pages.
export async function submitOnce({url,anonKey,token,sessionKey,answer,storage=localStorage,fetcher=fetch}){
 const key='fd2-pending:'+sessionKey;
 let pending=JSON.parse(storage.getItem(key)||'null');
 if(!pending){pending={request:crypto.randomUUID(),answer};storage.setItem(key,JSON.stringify(pending));}
 else if(JSON.stringify(pending.answer)!==JSON.stringify(answer))throw Error('Pending submission differs; recover original first');
 for(let attempt=0;attempt<3;attempt++){
  let response;
  try{response=await fetcher(url+'/rest/v1/rpc/fd2_submit',{method:'POST',headers:{apikey:anonKey,'Content-Type':'application/json'},body:JSON.stringify({p_token:token,p_request:pending.request,p_answer:pending.answer}),signal:AbortSignal.timeout(30000)});}
  catch(e){if(attempt===2)throw e;await new Promise(r=>setTimeout(r,1000*2**attempt));continue;}
  if(response.ok){const result=await response.json();if(result.accepted!==true||result.request_id!==pending.request)throw Error('Unverified acknowledgement');storage.removeItem(key);return result;}
  if(![429,502,503,504].includes(response.status)||attempt===2)throw Error('Submission not confirmed: '+response.status);
  await new Promise(r=>setTimeout(r,1000*2**attempt));
 }
}
