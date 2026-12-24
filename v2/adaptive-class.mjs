// Class-linked adaptive quiz helpers. Roster data is teacher-only.
export function normalizeRoster(rows){
 if(!Array.isArray(rows))throw Error('班級名單格式錯誤');
 return rows.filter(c=>c&&typeof c.code==='string'&&c.code&&Array.isArray(c.students)).map(c=>{
  const students=c.students.map(s=>({id:String(s.id??''),seat:String(s.seat??''),name:String(s.name??'')})).sort((a,b)=>Number(a.seat)-Number(b.seat));
  const invalid=students.some(s=>!s.id||!s.name||!(/^[1-9][0-9]{0,2}$/.test(s.seat)))||new Set(students.map(s=>s.id)).size!==students.length||new Set(students.map(s=>s.seat)).size!==students.length;
  return {code:c.code,name:String(c.name||c.code),students,invalid};
 });
}
export function classSessions(rows,code){
 if(!Array.isArray(rows))throw Error('測驗清單格式錯誤');
 return rows.filter(s=>(s.classCode??'')===code);
}
export function selectedRoster(group,selected){
 if(!group||group.invalid)throw Error('班級名單缺少學生資料或座號重複，請先至班級管理修正');
 const people=group.students.filter(s=>selected.has(s.id));
 if(people.length!==selected.size)throw Error('名單已變更，請重新載入');
 return people;
}
