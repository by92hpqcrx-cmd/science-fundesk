import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudentTransport} from './student-transport.mjs';
const url='https://hqkbakpsdxwkelzgorcy.supabase.co';
test('production blocked',()=>assert.throws(()=>createStudentTransport({url:'https://ayvwsexnxvjjcrbtyoof.supabase.co',outbox:{}}),/Staging only/));
test('student transport uploads and confirms exact request',async()=>{
 let pending,uploaded=false;const paths=[];
 const outbox={prepare:async(k,a)=>pending??={request:crypto.randomUUID(),answer:a},remove:async()=>{pending=null;}};
 const fetcher=async(u,o)=>{assert.ok(u.startsWith(url));const p=JSON.parse(o.body);paths.push(u);
 if(u.endsWith('fd2_submission_status'))return Response.json({accepted:false,request_id:p.p_request});
 if(p.action==='reserve')return Response.json({request_id:p.request,path:'object',upload_token:'signed'});
 return uploaded?Response.json({accepted:true,request_id:p.request}):new Response('{}',{status:409});};
 const storage={from:b=>{assert.equal(b,'fd2-private-answers');return {uploadToSignedUrl:async(p,t,bytes,o)=>{assert.equal(p,'object');assert.equal(t,'signed');assert.equal(o.upsert,false);assert.ok(bytes.length);uploaded=true;return {error:null};}};}};
 const transport=createStudentTransport({url,anonKey:'test',storage,outbox,fetcher});
 assert.equal((await transport.submit({answer:{q:1},session:'s',student:'a',token:'a'.repeat(64)})).accepted,true);
 assert.equal(pending,null);assert.ok(paths.some(p=>p.endsWith('fd2-answer')));
});
