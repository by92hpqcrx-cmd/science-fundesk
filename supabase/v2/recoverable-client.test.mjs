import {test} from 'node:test';import assert from 'node:assert/strict';import {submitRecoverable,encodeAnswer} from './recoverable-client.mjs';
function fixture(){let p;let removed=0;return {outbox:{prepare:async(k,a)=>p??={request:'r1',answer:a},remove:async()=>{removed++;p=null;}},get pending(){return p},get removed(){return removed}};}
const response=(accepted,request_id='r1')=>({ok:true,json:async()=>({accepted,request_id})});
const opts=f=>({url:'https://example.invalid',anonKey:'test',token:'test',scope:'student/exam',answer:{q:1},outbox:f.outbox,sleep:async()=>{},attempts:1});
test('lost acknowledgement',async()=>{const f=fixture();let committed=false;await submitRecoverable({...opts(f),fetcher:async u=>{if(u.endsWith('status'))return response(committed);committed=true;throw Error('timeout');}});assert.equal(f.removed,1);});
test('offline retains answer',async()=>{const f=fixture();await assert.rejects(submitRecoverable({...opts(f),fetcher:async()=>{throw Error('offline')}}));assert.equal(f.pending.request,'r1');});
test('wrong receipt retained',async()=>{const f=fixture();await assert.rejects(submitRecoverable({...opts(f),fetcher:async()=>response(true,'wrong')}));assert.equal(f.removed,0);});
test('gzip roundtrip',async()=>{const a={strokes:'abc'.repeat(10000)};const r=await encodeAnswer(a);const stream=new Blob([r.bytes]).stream();const decoded=await new Response(r.encoding==='gzip'?stream.pipeThrough(new DecompressionStream('gzip')):stream).text();assert.deepEqual(JSON.parse(decoded),a);});
