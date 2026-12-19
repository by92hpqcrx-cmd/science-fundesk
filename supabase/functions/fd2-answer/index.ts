import {createClient} from 'npm:@supabase/supabase-js@2';
import {verifyAnswer} from '../../v2/verify-answer.mjs';
const url=Deno.env.get('SUPABASE_URL')||'';
if(new URL(url).hostname!=='hqkbakpsdxwkelzgorcy.supabase.co')throw Error('Staging only');
const db=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'',{auth:{persistSession:false,autoRefreshToken:false}});
const bucket=db.storage.from('fd2-private-answers');
const origin='https://by92hpqcrx-cmd.github.io';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type,apikey,authorization','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store','Content-Type':'application/json'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
async function rpc(name:string,args:Record<string,unknown>){const {data,error}=await db.rpc(name,args);if(error)throw Error('RPC rejected');return data;}
Deno.serve(async req=>{
 if(req.headers.get('origin')&&req.headers.get('origin')!==origin)return reply({error:'Origin rejected'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'Method rejected'},405);
 try{
 const reader=req.body?.getReader();if(!reader)return reply({error:'Missing body'},400);
 const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,body='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply({error:'Body too large'},413);}body+=decoder.decode(value,{stream:true});}body+=decoder.decode();}finally{reader.releaseLock();}
 const p=JSON.parse(body);
 if(typeof p.token!=='string'||!/^[0-9a-f]{64}$/.test(p.token)||typeof p.request!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.request))return reply({error:'Invalid credential'},400);
 const args={p_token:p.token,p_request:p.request};
 if(p.action==='reserve'){
 const a=await rpc('fd2_reserve_answer',{...args,p_sha:p.sha256,p_bytes:p.bytes,p_encoding:p.encoding});
 const {data,error}=await bucket.createSignedUploadUrl(a.object_path,{upsert:false});
 if(error)throw Error('Upload URL unavailable');
 return reply({request_id:a.request_id,path:a.object_path,upload_token:data.token});
 }
 if(p.action==='finalize'){
 const a=await rpc('fd2_answer_lookup',args);
 const {data,error}=await bucket.download(a.object_path);
 if(error||!data)throw Error('Object unavailable');
 const verified=await verifyAnswer(data.stream(),a);
 return reply(await rpc('fd2_finalize_answer',{...args,p_sha:verified.sha256,p_bytes:verified.bytes}));
 }
 return reply({error:'Unknown action'},400);
 }catch{return reply({error:'Request rejected or temporarily unavailable'},409);}
});
