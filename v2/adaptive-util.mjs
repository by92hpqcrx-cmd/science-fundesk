// Shared input validation for the FD2 adaptive pilot. The database repeats the checks.
export const difficulty=v=>({'易':1,'簡單':1,'簡易':1,'容易':1,'easy':1,'1':1,'中':2,'中等':2,'普通':2,'medium':2,'2':2,'難':3,'困難':3,'hard':3,'3':3}[String(v??'').trim().toLowerCase()]||0);
export function normalizeBank(input){
 if(!Array.isArray(input))throw Error('題庫必須是 JSON 陣列');
 const seenIds=new Set(),seenText=new Set(),qs=[];
 for(const raw of input){
  const id=String(raw?.id??'').trim(),text=String(raw?.text??raw?.question??'').trim(),level=difficulty(raw?.level??raw?.difficulty),options=Array.isArray(raw?.options)?raw.options.map(x=>String(x).trim()):[],answer=raw?.answer;
  const signature=JSON.stringify([text,options]);
  if(!id||id.length>200||!text||text.length>3000||!level||options.length<2||options.length>4||options.some(x=>!x||x.length>1000)||!Number.isInteger(answer)||answer<0||answer>=options.length||seenIds.has(id)||seenText.has(signature))continue;
  seenIds.add(id);seenText.add(signature);qs.push({id,text,level,options,answer,topic:String(raw.topic??'').slice(0,120),unit:String(raw.unit??'').slice(0,20)});
 }
 return qs;
}
export const counts=bank=>[1,2,3].map(l=>bank.filter(q=>q.level===l).length);
export function validateSettings({title,count,start,weights,seats,minutes,bank}){
 if(!title.trim()||title.length>100||!Number.isInteger(count)||count<1||count>100||![1,2,3].includes(start)||weights.length!==3||weights.some(v=>!Number.isInteger(v))||!(weights[0]>=1&&weights[0]<weights[1]&&weights[1]<weights[2]&&weights[2]<=100)||!Number.isInteger(minutes)||minutes<5||minutes>180)throw Error('請檢查名稱、題數、難度配分與時間');
 if(!seats.length||seats.length>100||seats.some(s=>!(/^[1-9][0-9]{0,2}$/.test(s)))||new Set(seats).size!==seats.length)throw Error('座號必須為1～999的不重複正整數，最多100人');
 if(bank.length<count||bank.length>2000||counts(bank).some(x=>!x))throw Error('題庫必須有易／中／難三種難度，且總題數足夠');
 return true;
}
export function seatList(raw){return raw.trim().split(/[\s,，、]+/).filter(Boolean).map(s=>/^\d+$/.test(s)?String(Number(s)):s)}
export function nextLevel(level,correct){return Math.max(1,Math.min(3,level+(correct?1:-1)))}
export function score(earned,count,hard){return Math.round(earned/(count*hard)*10000)/100}
export function questionUrl(base,token){if(!/^[0-9a-f]{64}$/.test(token))throw Error('Invalid invitation');const url=new URL('./student.html',base);url.hash=token;return url.href}
export function csvCell(v){const s=String(v??'');return '"'+(/^[=+\-@]/.test(s)?"'"+s:s).replaceAll('"','""')+'"'}
