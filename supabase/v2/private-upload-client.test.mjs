import test from 'node:test';
import assert from 'node:assert/strict';
import {submitPrivate} from './private-upload-client.mjs';
function fixture(){
 let pending,stored=false,accepted=false,uploads=0;
 const outbox={prepare:async(k,a)=>pending??=( {request:crypto.randomUUID(),answer:a}),remove:async()=>{pending=undefined;}};
 const receipt=p=>({accepted,request_id:p.request});
 const opts={answer:{q:1},scope:'test',token:'test',outbox,sleep:async()=>{},status:async p=>receipt(p),invoke:async p=>{if(p.action==='reserve')return {request_id:p.request,path:'object',upload_token:'signed'};if(!stored)throw Error('missing');accepted=true;return receipt(p);},upload:async()=>{uploads++;stored=true;}};
 return {opts,pending:()=>pending,uploads:()=>uploads};
}
test('successful upload clears outbox',async()=>{const f=fixture();assert.equal((await submitPrivate(f.opts)).accepted,true);assert.equal(f.pending(),undefined);assert.equal(f.uploads(),1);});
test('offline retains original bytes and request',async()=>{const f=fixture();await assert.rejects(submitPrivate({...f.opts,invoke:async()=>{throw Error('offline');}}),/unconfirmed/);const p=f.pending();assert.ok(p.answer.bytes.length);await assert.rejects(submitPrivate({...f.opts,answer:{q:2}}),/Recover original/);assert.equal(f.pending().request,p.request);assert.equal((await submitPrivate(f.opts)).request_id,p.request);});
test('lost upload acknowledgment recovers',async()=>{const f=fixture();const upload=f.opts.upload;f.opts.upload=async(...a)=>{await upload(...a);throw Error('lost');};assert.equal((await submitPrivate(f.opts)).accepted,true);assert.equal(f.uploads(),1);});
test('lost finalize acknowledgment recovers via status',async()=>{const f=fixture();const invoke=f.opts.invoke;f.opts.invoke=async p=>{const r=await invoke(p);if(p.action==='finalize')throw Error('lost');return r;};assert.equal((await submitPrivate(f.opts)).accepted,true);assert.equal(f.uploads(),1);});
test('wrong receipt never clears pending',async()=>{const f=fixture();f.opts.status=async()=>({accepted:true,request_id:'wrong'});f.opts.invoke=async()=>({accepted:true,request_id:'wrong'});await assert.rejects(submitPrivate(f.opts),/unconfirmed/);assert.ok(f.pending());});
