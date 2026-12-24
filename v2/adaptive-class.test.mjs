import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRoster,classSessions,selectedRoster} from './adaptive-class.mjs';
import {nextLevel,score,questionUrl} from './adaptive-util.mjs';
const roster=normalizeRoster([{code:'501',name:'五年一班',students:[{id:'a2',seat:2,name:'甲二'},{id:'a1',seat:1,name:'甲一'}]},{code:'502',name:'五年二班',students:[{id:'b1',seat:1,name:'乙一'}]}]);
test('selected stable student IDs stay in the selected class, ordered by seat',()=>{
 assert.deepEqual(selectedRoster(roster[0],new Set(['a2','a1'])).map(s=>s.id),['a1','a2']);
 assert.throws(()=>selectedRoster(roster[0],new Set(['b1'])));
 assert.deepEqual(selectedRoster(roster[1],new Set(['b1'])).map(s=>s.seat),['1']);
});
test('reject ambiguous roster',()=>{
 const [g]=normalizeRoster([{code:'bad',students:[{id:'a',seat:1,name:'A'},{id:'b',seat:1,name:'B'}]}]);assert.equal(g.invalid,true);assert.throws(()=>selectedRoster(g,new Set(['a'])));
});
test('classes with the same seats and old unlinked exams have isolated history',()=>{
 const rows=[{id:'a',classCode:'501'},{id:'b',classCode:'502'},{id:'old',classCode:null}];
 assert.deepEqual(classSessions(rows,'501').map(s=>s.id),['a']);assert.deepEqual(classSessions(rows,'502').map(s=>s.id),['b']);assert.deepEqual(classSessions(rows,'').map(s=>s.id),['old']);
});
test('adaptive algorithm and private link still unchanged',()=>{
 assert.deepEqual([nextLevel(3,true),nextLevel(3,false),nextLevel(2,false),nextLevel(1,true)],[3,2,1,2]);
 assert.equal(score(9,5,5),36);
 const token='a'.repeat(64);assert.equal(questionUrl('https://example.org/v2/adaptive.html',token),'https://example.org/v2/student.html#'+token);
});
