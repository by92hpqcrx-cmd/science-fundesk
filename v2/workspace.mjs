// V2 only: no V1 fetch, no localStorage, no credentials persisted.
// Caller supplies authenticated V2 POST transport; only these four RPCs are used.
const endpoint=n=>'/rest/v1/rpc/fd2_workspace_'+n;
export const arr=v=>Array.isArray(v)?v:[];
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=v=>JSON.parse(JSON.stringify(v));
const uid=()=>crypto.randomUUID();
const dateNow=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const pendingStatuses=new Set(['未書寫','未繳交','待訂正','未完成','未交','缺考','待補考','補考未完成']);
export function pointsFor(payload,sid){
 const records=arr(payload.points).filter(x=>String(x.sid)===String(sid)&&!x.cancelled);
 return {credit:records.reduce((a,x)=>a+(x.kind==='redemption'||x.kind==='penalty-offset'?Number(x.delta)||0:x.kind==='correction-log'?0:Math.max(0,Number(x.delta)||0)),0),
 penalty:Math.max(0,records.reduce((a,x)=>a+(['redemption','penalty-offset','correction-log'].includes(x.kind)?0:Math.max(0,-(Number(x.delta)||0)))-(x.kind==='penalty-offset'?Number(x.offsetAmount)||0:0),0))};
}
export function seatsFor(payload,shared,mode){
 const students=arr(payload.students), allowed=new Set(students.map(x=>String(x.id)));
 const current=arr(payload.seats?.[mode]);
 if(mode==='lab'){
  if(current.length===30)return current.map(id=>allowed.has(String(id))?id:null);
  const template=arr(shared?.labTemplate).flat();
  const fallback=[14,29,19,9,4,24,15,30,20,10,5,25,11,26,16,6,1,21,12,27,17,7,2,22,13,28,18,8,3,23];
  return (template.length===30?template:fallback).map(no=>no==null?null:students.find(s=>Number(s.no)===Number(no))?.id??null);
 }
 const source=current.length?current.map(id=>allowed.has(String(id))?id:null):students.slice().sort((a,b)=>Number(a.no)-Number(b.no)).map(s=>s.id);
 const seen=new Set(source.filter(x=>x!=null).map(String));const extras=students.filter(s=>!seen.has(String(s.id))).map(s=>s.id);
 for(const id of extras){const empty=source.indexOf(null);if(empty>=0)source[empty]=id;else source.push(id)}
 return Array.from({length:Math.max(36,Math.ceil(source.length/6)*6)},(_,i)=>source[i]??null);
}
export function updateAttendance(payload,sid,date,status,enabled,reason,returnTime){
 if(!['缺席','遲到','課間離席'].includes(status)||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('出勤資料格式錯誤');
 const old=arr(payload.attendance),matches=x=>String(x.sid)===String(sid)&&x.date===date&&x.status===status;
 const prior=old.find(matches);
 let next=old.filter(x=>!matches(x));
 if(enabled)next.push({...prior,sid,date,status,reason:String(reason||'').trim().slice(0,300),...(status==='課間離席'?{returnTime:String(returnTime||'')}: {})});
 return next;
}
export function changeResult(payload,taskId,sid,status,note){
 const all=arr(payload.results),prior=all.find(x=>String(x.taskId)===String(taskId)&&String(x.sid)===String(sid));
 // Retain advanced legacy result fields instead of replacing them.
 return [...all.filter(x=>!(String(x.taskId)===String(taskId)&&String(x.sid)===String(sid))),{...prior,taskId,sid,status,note:String(note||'').slice(0,1000)}];
}
export function mountWorkspace(root,post){
 let rows=[],code='',view='students',date=dateNow(),mode='normal',seatPick=null,taskId='',disposed=false,busy=false,ready=false,conflict=false,message='';
 const byId=id=>root.querySelector('#'+id), row=()=>rows.find(r=>r.class_code===code), shared=()=>rows.find(r=>r.class_code==='shared'), payload=()=>row()?.payload??{}, meta=()=>shared()?.payload?.classMeta??{}, nameOf=c=>meta()[c]?.name||c, classes=()=>rows.filter(r=>r.class_code!=='shared'), people=()=>arr(payload().students).slice().sort((a,b)=>Number(a.no)-Number(b.no)), find=sid=>people().find(s=>String(s.id)===String(sid));
 const studentLabel=s=>s?String(s.no)+' 號 '+s.name:'未配置';
 const options=(selected='')=>people().map(s=>'<option value="'+esc(s.id)+'" '+(String(s.id)===String(selected)?'selected':'')+'>'+esc(studentLabel(s))+'</option>').join('');
 const btn=(label,attr,cls='')=>'<button type="button" '+attr+' class="'+cls+'">'+esc(label)+'</button>';
 const statusList=['未登記','已完成','未完成','未書寫','未繳交','未交','待訂正','已訂正','缺考','待補考','補考未完成','已補考'];
 function lock(){root.querySelectorAll('button,input,select,textarea').forEach(e=>e.disabled=true)}
 function messageSet(v){message=v;const el=byId('ws-status');if(el)el.textContent=v}
 async function load(){
  if(busy||disposed)return;busy=true;messageSet('正在讀取 V2 工作副本…');lock();
  try{const data=await post(endpoint('index'),{});if(disposed)return;if(!Array.isArray(data))throw Error('資料格式錯誤');
   rows=data.map(r=>({...r,payload:null}));ready=!!shared()&&classes().length>0;conflict=false;
   if(ready){await fetchRow('shared');if(disposed)return;if(!classes().some(r=>r.class_code===code))code=classes().find(r=>meta()[r.class_code]?.active!==false)?.class_code||classes()[0]?.class_code||'';await fetchRow(code);if(disposed)return;}
   message=ready?'已讀取 V2 獨立工作副本':'目前尚未啟用已驗證的遷移資料。請完成管理員遷移步驟。';
  }catch(e){if(!disposed){ready=false;conflict=true;message='無法讀取 V2 工作副本：'+String(e?.message||e)+'。請確認遷移 SQL 已在獨立 V2 專案安裝。'}}
  finally{busy=false;if(!disposed)render()}
 }
 async function fetchRow(target){
  const data=await post(endpoint('get'),{p_class_code:target});
  if(disposed)return;
  if(!Array.isArray(data)||data.length!==1||data[0].class_code!==target||!data[0].payload||typeof data[0].payload!=='object')throw Error('班級資料不存在或格式錯誤');
  const r=rows.find(r=>r.class_code===target);if(!r)throw Error('班級清單已變更');
  Object.assign(r,data[0]);if(target!=='shared')r.student_count=arr(r.payload.students).length;
 }
 async function switchClass(next){
  if(busy||disposed||conflict)return;busy=true;lock();messageSet('正在讀取班級…');
  try{await fetchRow(next);if(disposed)return;code=next;taskId='';seatPick=null;message='已讀取 V2 班級'}
  catch(e){if(!disposed){conflict=true;message='班級讀取失敗：'+String(e?.message||e)}}
  finally{busy=false;if(!disposed)render()}
 }
 async function save(target,patch){
  if(busy||disposed||!ready||conflict)return;
  const r=rows.find(x=>x.class_code===target);if(!r)return;
  busy=true;messageSet('正在儲存…');lock();
  try{const revision=await post(endpoint('patch'),{p_class_code:target,p_expected_revision:r.revision,p_patch:patch});if(disposed)return;
   if(!Number.isSafeInteger(revision)||revision!==Number(r.revision)+1)throw Error('版本回傳不符');
   r.payload={...r.payload,...clone(patch)};r.revision=revision;if(target!=='shared')r.student_count=arr(r.payload.students).length;message='已儲存至 V2（原始備份未變更）';
  }catch(e){if(!disposed){message='未確認儲存成功：'+String(e?.message||e)+'。為避免重複或覆蓋，請重新讀取後核對。';conflict=true}}
  finally{busy=false;if(!disposed)render()}
 }
 async function exportRows(){
  if(busy||disposed||!ready)return;
  busy=true;lock();messageSet('正在逐班下載私人備份…');
  try{
   const list=await post(endpoint('index'),{}),all=[];
   for(const r of list){const data=await post(endpoint('get'),{p_class_code:r.class_code});if(disposed)return;if(!Array.isArray(data)||data.length!==1||data[0].revision!==r.revision)throw Error('備份期間有資料變更，請重試');all.push(data[0])}
   const after=await post(endpoint('index'),{});if(disposed)return;
   if(JSON.stringify(list)!==JSON.stringify(after))throw Error('備份期間有資料變更，請重試');
   const file=new Blob([JSON.stringify({format:'fundesk-v2-workspace-v1',exported_at:new Date().toISOString(),rows:all},null,2)],{type:'application/json'});
   const u=URL.createObjectURL(file),a=document.createElement('a');a.href=u;a.download='FunDesk_V2_私人備份_'+dateNow()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
   message='已產生私人備份，請安全保存。';
  }catch(e){if(!disposed)message='備份未完成：'+String(e?.message||e)}
  finally{busy=false;if(!disposed)render()}
 }
 function listTable(headers,body){return '<div class="ws-scroll"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+body.join('')+'</tbody></table></div>'}
 function studentView(){
  return '<h3>學生名單</h3><form id="ws-student" class="ws-form"><label>座號<input name="no" type="number" min="1" max="999" required></label><label>姓名<input name="name" maxlength="80" required></label><label>備註<input name="notes" maxlength="500"></label><button>新增學生</button></form>'+
  listTable(['座號','姓名','備註','可用積點','待抵扣','操作'],people().map(s=>{const p=pointsFor(payload(),s.id);return '<tr><td>'+esc(s.no)+'</td><td>'+esc(s.name)+'</td><td>'+esc(s.notes)+'</td><td>'+p.credit+'</td><td>'+p.penalty+'</td><td>'+btn('編輯','data-action="edit-student" data-sid="'+esc(s.id)+'"')+' '+btn('歷史','data-action="history" data-sid="'+esc(s.id)+'"')+'</td></tr>'}));
 }
 function seatView(){
  const seats=seatsFor(payload(),shared()?.payload,mode), groupNames=['第四組','第五組','第一組','第二組','第三組'];
  function seat(i){const s=find(seats[i]);return '<button type="button" class="ws-seat '+(seatPick===i?'ws-selected':'')+'" data-action="seat" data-index="'+i+'"><small>'+String(i+1)+'</small><b>'+esc(studentLabel(s))+'</b></button>'}
  return '<h3>座位與實驗分組</h3><p class="muted">點兩個位置交換；原始備份及其他班級不變。</p><div class="ws-tabs">'+btn('一般座位','data-mode="normal"',mode==='normal'?'ws-selected':'')+btn('實驗分組','data-mode="lab"',mode==='lab'?'ws-selected':'')+'</div>'+
  (mode==='lab'?'<div class="ws-groups">'+[2,3,4,1,0].map(g=>'<article><h4>'+groupNames[g]+'</h4><div class="ws-group">'+Array.from({length:6},(_,j)=>seat(g*6+j)).join('')+'</div></article>').join('')+'</div>':'<div class="ws-seats">'+seats.map((_,i)=>seat(i)).join('')+'</div>')+'<div class="ws-board">黑板</div>';
 }
 function attendanceView(){
  return '<h3>出勤管理 · '+esc(date)+'</h3><label>日期<input id="ws-date" type="date" value="'+esc(date)+'"></label><p class="muted">無缺席紀錄即出席；遲到與課間離席可獨立登記。</p>'+
  listTable(['學生','缺席','遲到','課間離席'],people().map(s=>'<tr><td>'+esc(studentLabel(s))+'</td>'+['缺席','遲到','課間離席'].map(st=>{const prior=arr(payload().attendance).find(x=>String(x.sid)===String(s.id)&&x.date===date&&x.status===st);return '<td>'+btn(prior?'已登記':'登記','data-action="attendance" data-sid="'+esc(s.id)+'" data-status="'+st+'"',prior?'ws-selected':'')+(prior?'<small>'+esc(prior.reason)+' '+esc(prior.returnTime)+'</small>':'')+'</td>'}).join('')+'</tr>'));
 }
 function pointsView(){
  return '<h3>課堂表現／積分</h3><form id="ws-points" class="ws-form"><label>學生<select name="sid" required><option value="">請選擇</option>'+options()+'</select></label><label>日期<input name="date" type="date" value="'+esc(date)+'" required></label><label>點數<input name="delta" type="number" min="-100" max="100" required></label><label>原因<input name="reason" required maxlength="120"></label><button>登記加扣點</button></form>'+
  listTable(['學生','可用積點','待抵扣','歷史'],people().map(s=>{const p=pointsFor(payload(),s.id);return '<tr><td>'+esc(studentLabel(s))+'</td><td>'+p.credit+'</td><td>'+p.penalty+'</td><td>'+btn('查看','data-action="history" data-sid="'+esc(s.id)+'"')+'</td></tr>'}));
 }
 function tasksView(){
  const tasks=arr(payload().tasks),t=tasks.find(x=>String(x.id)===String(taskId));
  return '<h3>習作、實驗與考試</h3><form id="ws-task" class="ws-form"><label>類型<select name="type"><option>習作</option><option>實驗</option><option>考試</option><option>作業</option></select></label><label>單元<input name="unit" maxlength="80"></label><label>日期<input name="date" type="date" value="'+esc(date)+'" required></label><label>名稱<input name="title" required maxlength="150"></label><button>建立項目</button></form><label>選擇項目<select id="ws-task-select"><option value="">請選擇</option>'+tasks.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(x=>'<option value="'+esc(x.id)+'" '+(String(x.id)===String(taskId)?'selected':'')+'>'+esc(x.date+' '+x.type+' '+x.title)+'</option>').join('')+'</select></label>'+
  (t?listTable(['學生','狀態','備註','操作'],people().map(s=>{const r=arr(payload().results).find(x=>String(x.taskId)===String(t.id)&&String(x.sid)===String(s.id));return '<tr><td>'+esc(studentLabel(s))+'</td><td>'+esc(r?.status||'未登記')+'</td><td>'+esc(r?.note)+'</td><td>'+btn('登記','data-action="result" data-sid="'+esc(s.id)+'"')+'</td></tr>'})):'')+
  '<h3>待追蹤事項</h3>'+listTable(['學生','項目','狀態'],arr(payload().results).filter(r=>pendingStatuses.has(r.status)).map(r=>'<tr><td>'+esc(studentLabel(find(r.sid)))+'</td><td>'+esc(tasks.find(t=>String(t.id)===String(r.taskId))?.title||'歷史項目')+'</td><td>'+esc(r.status)+'</td></tr>'));
 }
 function progressView(){
  const p=payload();return '<h3>教學進度紀錄</h3><form id="ws-progress" class="ws-form"><label>日期<input name="date" type="date" value="'+esc(date)+'" required></label><label>單元／進度<input name="text" required maxlength="300"></label><button>新增進度</button></form>'+listTable(['日期','進度'],arr(p.fd2ProgressNotes).slice().reverse().map(x=>'<tr><td>'+esc(x.date)+'</td><td>'+esc(x.text)+'</td></tr>'))+'<p class="muted">舊版課程進度欄位仍完整保留於歷史工作副本；新紀錄獨立新增，不覆寫原始格式。</p>';
 }
 function historyView(){
  const p=payload();
  return '<h3>本班歷史資料</h3><p class="muted">下列為資料欄位及現有項目數；未整合的欄位保留在工作副本和原始存檔。私人備份包含學生資料，請只存放於自己的安全裝置。</p>'+
  listTable(['歷史欄位','筆數／型態'],Object.entries(p).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+esc(Array.isArray(v)?v.length:v&&typeof v==='object'?Object.keys(v).length+' 個欄位':typeof v)+'</td></tr>'))+
  btn('下載所有 V2 班級私人 JSON 備份','data-action="backup"');
 }
 function classesView(){
  return '<h3>班級設定</h3><form id="ws-class" class="ws-form"><label>班級代碼<input name="code" pattern="[A-Za-z0-9_-]{1,40}" required></label><label>班級名稱<input name="name" maxlength="35" required></label><button>新增班級</button></form>'+
 listTable(['班級','名稱','狀態','學生數','操作'],classes().map(r=>'<tr><td>'+esc(r.class_code)+'</td><td>'+esc(nameOf(r.class_code))+'</td><td>'+(meta()[r.class_code]?.active===false?'停用':'使用中')+'</td><td>'+Number(r.student_count||0)+'</td><td>'+btn('修改名稱','data-action="rename-class" data-code="'+esc(r.class_code)+'"')+' '+btn(meta()[r.class_code]?.active===false?'啟用':'停用','data-action="toggle-class" data-code="'+esc(r.class_code)+'"')+'</td></tr>'));
 }
 const sections={students:['學生名單',studentView],seats:['座位分組',seatView],attendance:['出勤',attendanceView],points:['積分',pointsView],tasks:['作業評量',tasksView],progress:['教學進度',progressView],history:['歷史備份',historyView],classes:['班級設定',classesView]};
 function render(){
  if(disposed)return;
  const studentCount=people().length;
  root.innerHTML='<div class="ws-head"><h2>V2 班級經營</h2>'+btn('重新讀取','data-action="reload"')+'</div><p id="ws-status" role="status">'+esc(message)+'</p>'+
   (!ready?'<p class="notice">未啟用真實班級工作副本前，不顯示示範名單、不建立空白資料，也不會連回舊版。</p>':
   '<div class="ws-summary"><label>班級<select id="ws-class-select">'+classes().map(r=>'<option value="'+esc(r.class_code)+'" '+(r.class_code===code?'selected':'')+'>'+esc(nameOf(r.class_code)+(meta()[r.class_code]?.active===false?'（停用）':''))+'</option>').join('')+'</select></label><span>'+studentCount+' 位學生</span><span>資料版本 '+esc(row()?.revision)+'</span></div>'+
   '<nav class="ws-tabs" aria-label="班級功能">'+Object.entries(sections).map(([k,[label]])=>btn(label,'data-tab="'+k+'"',k===view?'ws-selected':'')).join('')+'</nav><div class="ws-content">'+sections[view][1]()+'</div>');
  if(conflict){root.querySelectorAll('input,select,textarea,button:not([data-action="reload"]):not([data-action="backup"])').forEach(x=>x.disabled=true)}
 }
 const fields=form=>Object.fromEntries(new FormData(form));
 async function submit(e){const f=e.target;if(!f.id?.startsWith('ws-'))return;e.preventDefault();if(busy||conflict||!ready)return;const v=fields(f),p=payload();
  if(f.id==='ws-student'){const no=Number(v.no);if(!Number.isInteger(no)||no<1||people().some(s=>Number(s.no)===no)||!v.name.trim())return messageSet('座號需唯一且姓名不可空白');await save(code,{students:[...arr(p.students),{id:uid(),no,name:v.name.trim(),notes:v.notes.trim()}]})}
  if(f.id==='ws-points'){const s=find(v.sid),delta=Number(v.delta);if(!s||!Number.isInteger(delta)||delta===0||Math.abs(delta)>100||!v.reason.trim())return messageSet('請選擇學生、填寫非零整數點數與原因');await save(code,{points:[...arr(p.points),{id:uid(),sid:s.id,date:v.date,delta,reason:v.reason.trim()}]})}
  if(f.id==='ws-task'){if(!v.title.trim())return;const t={id:uid(),type:v.type,unit:v.unit,date:v.date,title:v.title.trim(),note:''};taskId=t.id;await save(code,{tasks:[...arr(p.tasks),t]})}
  if(f.id==='ws-progress'){if(!v.text.trim())return;await save(code,{fd2ProgressNotes:[...arr(p.fd2ProgressNotes),{id:uid(),date:v.date,text:v.text.trim()}]})}
  if(f.id==='ws-class'){
   busy=true;lock();messageSet('建立班級中…');
   try{await post(endpoint('create_class'),{p_code:v.code.trim(),p_name:v.name.trim(),p_expected_shared_revision:shared().revision});if(!disposed)code=v.code.trim()}
   catch(e){if(!disposed){message='未確認建立成功：'+String(e?.message||e);conflict=true;busy=false;render();return}}
   busy=false;if(!disposed)await load();
  }
 }
 function change(e){const el=e.target;if(busy||conflict)return;if(el.id==='ws-class-select'){void switchClass(el.value)}if(el.id==='ws-date'){date=el.value;render()}if(el.id==='ws-task-select'){taskId=el.value;render()}}
 async function click(e){
  const b=e.target.closest('button');if(!b||!root.contains(b)||busy||disposed)return;
  const a=b.dataset.action, sid=b.dataset.sid, p=payload(),s=find(sid);
  if(a==='reload'){await load();return}if(a==='backup'){await exportRows();return}if(conflict||!ready)return;
  if(b.dataset.tab){view=b.dataset.tab;seatPick=null;render();return}
  if(b.dataset.mode){mode=b.dataset.mode;seatPick=null;render();return}
  if(a==='edit-student'&&s){const n=prompt('姓名',s.name);if(n==null||!n.trim())return;const noText=prompt('座號',String(s.no));if(noText===null)return;const no=Number(noText);if(!Number.isInteger(no)||no<1||no>999||people().some(x=>String(x.id)!==String(s.id)&&Number(x.no)===no))return messageSet('座號無效或重複');const note=prompt('備註',s.notes||'');if(note===null)return;await save(code,{students:arr(p.students).map(x=>String(x.id)===String(s.id)?{...x,name:n.trim().slice(0,80),no,notes:note.trim().slice(0,500)}:x)})}
  if(a==='seat'){const i=Number(b.dataset.index),seats=seatsFor(p,shared()?.payload,mode);if(!Number.isInteger(i)||i<0||i>=seats.length)return;if(seatPick===null){seatPick=i;render();return}const previous=seatPick;seatPick=null;if(previous===i){render();return}[seats[previous],seats[i]]=[seats[i],seats[previous]];await save(code,{seats:{...p.seats,[mode]:seats}})}
  if(a==='attendance'&&s){const st=b.dataset.status,prior=arr(p.attendance).find(x=>String(x.sid)===String(s.id)&&x.date===date&&x.status===st);if(prior&&confirm('取消 '+studentLabel(s)+' 的 '+st+' 登記？')){await save(code,{attendance:updateAttendance(p,s.id,date,st,false)});return}const reason=prompt('原因（可留白）',prior?.reason||'');if(reason===null)return;let time=prior?.returnTime||'';if(st==='課間離席'){const input=prompt('返回時間 HH:MM（可留白）',time);if(input===null)return;if(input&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(input))return messageSet('時間格式應為 HH:MM');time=input}await save(code,{attendance:updateAttendance(p,s.id,date,st,true,reason,time)})}
  if(a==='result'&&s){const t=arr(p.tasks).find(x=>String(x.id)===String(taskId));if(!t)return;const prior=arr(p.results).find(x=>String(x.taskId)===String(t.id)&&String(x.sid)===String(s.id));const st=prompt('輸入狀態：'+statusList.join('／'),prior?.status||'已完成');if(st===null)return;if(!statusList.includes(st))return messageSet('請輸入列出的狀態');const note=prompt('備註',prior?.note||'');if(note===null)return;await save(code,{results:changeResult(p,t.id,s.id,st,note)})}
  if(a==='history'&&s){const histories=['attendance','points','results'].map(k=>[k,arr(p[k]).filter(x=>String(x.sid)===String(s.id))]);const box=document.createElement('dialog');box.className='ws-dialog';box.innerHTML='<h3>'+esc(studentLabel(s))+' 歷史紀錄</h3>'+histories.map(([k,v])=>'<h4>'+esc({attendance:'出勤',points:'積分',results:'作業與評量'}[k])+'（'+v.length+'）</h4>'+listTable(['日期','內容'],v.slice().reverse().map(x=>'<tr><td>'+esc(x.date||arr(p.tasks).find(t=>String(t.id)===String(x.taskId))?.date||'')+'</td><td>'+esc([x.status,x.reason,x.delta,x.note].filter(y=>y!=null&&y!=='').join(' · '))+'</td></tr>'))).join('')+'<button type="button">關閉</button>';root.append(box);box.querySelector('button').onclick=()=>box.close();box.addEventListener('close',()=>box.remove(),{once:true});box.showModal()}
  if(a==='rename-class'||a==='toggle-class'){const c=b.dataset.code,m=meta(),prior=m[c]||{},active=prior.active!==false;let next;
   if(a==='rename-class'){const n=prompt('班級名稱',nameOf(c));if(n===null||!n.trim())return;next={...prior,name:n.trim().slice(0,35),active}}
   else{if(active&&classes().filter(r=>meta()[r.class_code]?.active!==false).length<=1)return messageSet('至少保留一個使用中的班級');if(!confirm((active?'停用':'啟用')+'班級 '+nameOf(c)+'？歷史資料保留。'))return;next={...prior,name:nameOf(c),active:!active}}
   await save('shared',{classMeta:{...m,[c]:next}})
  }
 }
 root.addEventListener('click',click);root.addEventListener('submit',submit);root.addEventListener('change',change);
 render();void load();
 return ()=>{disposed=true;rows=[];root.removeEventListener('click',click);root.removeEventListener('submit',submit);root.removeEventListener('change',change);root.replaceChildren()};
}
