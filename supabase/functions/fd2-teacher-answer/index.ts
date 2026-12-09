import {createClient} from 'npm:@supabase/supabase-js@2';
import {verifyAnswer} from '../../v2/verify-answer.mjs';
const url=Deno.env.get('SUPABASE_URL')||'';
if(new URL(url).hostname!=='hqkbakpsdxwkelzgorcy.supabase.co')throw Error('Staging only');
const admin=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'',{auth:{persistSession:false,autoRefreshToken:false}});
const origin='https://by92hpqcrx-cmd.github.io';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store','Content-Type':'application/json'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async req=>{
 if(req.headers.get('origin')&&req.headers.get('origin')!==origin)return reply({error:'Forbidden'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'Method rejected'},405);
 const authorization=req.headers.get('authorization')||'';
 if(!authorization.startsWith('Bearer '))return reply({error:'Unauthorized'},401);
 try{
 const token=authorization.slice(7);
 const {data:user,error:authError}=await admin.auth.getUser(token);
 if(authError||!user.user)return reply({error:'Unauthorized'},401);
 const reader=req.body?.getReader();if(!reader)return reply({error:'Missing body'},400);
 let size=0,body='';const decoder=new TextDecoder('utf-8',{fatal:true});
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply({error:'Body too large'},413);}body+=decoder.decode(value,{stream:true});}body+=decoder.decode();}finally{reader.releaseLock();}
 const p=JSON.parse(body);
 if(typeof p.session!=='string'||!/^[0-9a-f-]{36}$/i.test(p.session)||typeof p.student!=='string'||!p.student||p.student.length>256)return reply({error:'Invalid request'},400);
 const teacher=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')||'',{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:a,error}=await teacher.rpc('fd2_teacher_answer',{p_session:p.session,p_student:p.student});
 if(error||!a)return reply({error:'Answer unavailable'},404);
 if(!a.storage)return reply({request_id:a.request_id,received_at:a.received_at,answer:a.answer});
 const {data:blob,error:downloadError}=await admin.storage.from('fd2-private-answers').download(a.storage.object_path);
 if(downloadError||!blob)return reply({error:'Answer temporarily unavailable'},503);
 const verified=await verifyAnswer(blob.stream(),a.storage);
 return reply({request_id:a.request_id,received_at:a.received_at,answer:verified.answer});
 }catch{return reply({error:'Answer unavailable'},503);}
});
