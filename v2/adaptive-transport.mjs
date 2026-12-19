// This adapter deliberately cannot target the V1 or production Supabase project.
export const FD2_URL='https://hqkbakpsdxwkelzgorcy.supabase.co';
export const FD2_KEY='sb_publishable_CQ682vNiZbjq-M7QvN92Fw_O1sH6BYa';
export function createAdaptiveTransport(token,{fetcher=fetch}={}){
 if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))throw Error('Invalid credential');
 return {async step(answer){
  const body={p_token:token};
  if(answer){if(!Number.isInteger(answer.index)||answer.index<0||typeof answer.id!=='string'||!Number.isInteger(answer.choice)||answer.choice<0)throw Error('Invalid answer');body.p_index=answer.index;body.p_question_id=answer.id;body.p_choice=answer.choice}
  const response=await fetcher(FD2_URL+'/rest/v1/rpc/fd2_adaptive_step',{method:'POST',headers:{apikey:FD2_KEY,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.json();
 }};
}
