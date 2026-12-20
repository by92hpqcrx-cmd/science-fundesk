// V2 teacher-only service modules. No V1 transport, share tokens, or persistent browser storage.
import {esc,arr} from './workspace.mjs?v=20261220d';
const rpc=n=>'/rest/v1/rpc/fd2_'+n;
export const contactKey=r=>JSON.stringify([String(r.class_code),String(r.entry_date)]);
export function contactRows(data,edits){
 const out=new Map();
 for(const [source,rows] of [['舊版',data.legacy],['原 V2',data.previous_v2],['V2 編輯',edits]])for(const r of arr(rows))out.set(contactKey(r),{...r,source});
 return [...out.values()].sort((a,b)=>String(b.entry_date).localeCompare(String(a.entry_date))||String(a.class_code).localeCompare(String(b.class_code)));
}
export function safeUrl(s){try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}
export function materialRows(data,edits){
 const rows=new Map();
 for(const [source,items] of [['舊版',data.legacy?.links],['原 V2',data.previous_v2?.links],['V2 新增／修改',edits]])for(const r of arr(items))rows.set(String(r.id),{...r,source});
 return [...rows.values()].filter(r=>!r.hidden);
}
export function replaceRow(rows,row,key){return [...arr(rows).filter(x=>key(x)!==key(row)),row]}
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const txt=x=>esc(x??'');
const table=(headers,rows)=>'<div class="ws-scroll"><table><thead><tr>'+headers.map(h=>'<th>'+txt(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const button=(label,action,key='')=>'<button type="button" data-svc="'+txt(action)+'" data-key="'+txt(key)+'">'+txt(label)+'</button>';
const raw=x=>'<pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+txt(x)+'</pre>';
const humanDate=x=>typeof x==='number'?new Date(x).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}):String(x||'').slice(0,19);
const detail=(title,x)=>'<details><summary>'+txt(title)+'</summary>'+raw(JSON.stringify(x,null,2))+'</details>';
export function mountServices(root,post){
 let kind='contacts',code='',row=null,classes=[],classRow=null,disposed=false,busy=false,conflict=false,notice='',selected=null;
 const $=id=>root.querySelector('#'+id);
 const lock=()=>root.querySelectorAll('button,input,select,textarea').forEach(x=>x.disabled=true);
 const setMsg=x=>{notice=x;if($('svc-msg'))$('svc-msg').textContent=x};
 const opts=()=>classes.map(x=>'<option value="'+txt(x.class_code)+'" '+(x.class_code===code?'selected':'')+'>'+txt(x.class_code)+' 班</option>').join('');
 async function load(){
  if(busy||disposed)return;busy=true;conflict=false;setMsg('讀取 V2 資料中…');lock();
  try{const list=await post(rpc('workspace_index'),{});if(disposed)return;if(!Array.isArray(list))throw Error('班級清單格式錯誤');
   classes=list.filter(x=>x.class_code!=='shared');if(!classes.some(x=>x.class_code===code))code=classes[0]?.class_code||'';
   if(['contacts','materials','science_history'].includes(kind)){const result=await post(rpc('service_get'),{p_kind:kind});if(disposed)return;if(!Array.isArray(result)||result.length!==1||result[0].kind!==kind)throw Error('服務資料尚未啟用');row=result[0];classRow=null}
   else{row=null;classRow=null;if(code){const result=await post(rpc('workspace_get'),{p_class_code:code});if(disposed)return;if(!Array.isArray(result)||result.length!==1||result[0].class_code!==code)throw Error('班級資料不存在');classRow=result[0]}}
   selected=null;notice='已讀取 V2 獨立資料';
  }catch(e){if(!disposed){row=null;classRow=null;conflict=true;notice='載入失敗：'+String(e.message||e)+'，請重新讀取。'}}
  finally{busy=false;if(!disposed)render()}
 }
 async function save(edits){
  if(busy||disposed||conflict||!row)return;busy=true;lock();setMsg('儲存中…');
  try{const r=await post(rpc('service_save'),{p_kind:kind,p_revision:row.revision,p_edits:edits});if(disposed)return;if(!Number.isSafeInteger(r)||r!==Number(row.revision)+1)throw Error('版本不一致');row={...row,revision:r,edits};selected=null;notice='已儲存 V2 編輯，歷史原件未變更。'}
  catch(e){if(!disposed){conflict=true;notice='儲存未確認，請重新讀取核對：'+String(e.message||e)}}
  finally{busy=false;if(!disposed)render()}
 }
 function contacts(){
  if(!row)return '';const data=row.source_payload,all=contactRows(data,row.edits),list=all.filter(r=>r.class_code===code),entry=selected?list.find(x=>contactKey(x)===selected):null;
  return '<h3>教師聯絡簿</h3><p class="muted">可新增、修改班級每日聯絡簿。相同班級日期以 V2 編輯優先，舊版及原 V2 兩份原件仍保留。學生／家長分享尚未開放。</p><label>班級<select id="svc-class">'+opts()+'</select></label>'+
   '<form id="svc-contact" class="ws-form"><label>日期<input type="date" name="entry_date" required value="'+txt(entry?.entry_date||today())+'"></label>'+['lesson','homework','reminders'].map((k,i)=>'<label>'+['教學內容','回家作業','提醒事項'][i]+'<textarea name="'+k+'" rows="5" maxlength="15000">'+txt(entry?.[k])+'</textarea></label>').join('')+'<button>儲存聯絡簿</button></form>'+
   table(['日期','教學內容','作業／提醒','來源','操作'],list.map(r=>[txt(r.entry_date),raw(r.lesson),raw([r.homework,r.reminders].filter(Boolean).join('\n')),txt(r.source),button('編輯','edit-contact',contactKey(r))]))+
   '<details><summary>原始聯絡簿（'+arr(data.legacy).length+' 筆舊版／'+arr(data.previous_v2).length+' 筆原 V2）</summary>'+table(['來源','班級日期','原文'],[['舊版',data.legacy],['原 V2',data.previous_v2]].flatMap(([s,rs])=>arr(rs).filter(r=>r.class_code===code).map(r=>[txt(s),txt(r.class_code+' '+r.entry_date),raw([r.lesson,r.homework,r.reminders].filter(Boolean).join('\n'))])))+'</details>'
 }
 function materials(){
  if(!row)return '';const data=row.source_payload,list=materialRows(data,row.edits),r=list.find(x=>String(x.id)===selected);
  return '<h3>教材資源</h3><p class="muted">只開啟經你點選的 HTTP(S) 連結。舊版原件不變。</p><form id="svc-material" class="ws-form"><label>標題<input name="title" maxlength="150" required value="'+txt(r?.title)+'"></label><label>網址<input name="url" type="url" required maxlength="2000" value="'+txt(r?.url)+'"></label><label>備註<textarea name="note" maxlength="1000">'+txt(r?.note)+'</textarea></label><button>'+ (r?'更新教材':'新增教材')+'</button></form>'+
   table(['教材','備註','來源','操作'],list.map(x=>{const u=safeUrl(x.url);return [u?'<a target="_blank" rel="noopener noreferrer" href="'+txt(u)+'">'+txt(x.title)+'</a>':txt(x.title),txt(x.note),txt(x.source),button('編輯','edit-material',x.id)+' '+button('隱藏','hide-material',x.id)]}))+
   '<p class="muted">舊版教材圖片 '+arr(data.legacy?.image_metadata).length+' 個：目前只保留檔案中繼資料，尚未移植圖片檔案。舊版自訂捷徑排序已封存。</p>';
 }
 function science(){
  if(!row)return '';const d=row.source_payload;return '<h3>科學遊戲歷史成績</h3><p class="muted">歷史成績唯讀；新的測驗可在 AI 適性速測進行。舊版遊戲學生端尚未移植。</p>'+table(['班級','學生','模式','成績','答對／題數','日期'],arr(d.sessions).map(x=>[txt(arr(d.classes).find(c=>c.id===x.class_id)?.name),txt(x.display_name),txt(x.mode),txt(x.score),txt(x.correct_count)+' / '+txt(x.question_count),txt(humanDate(x.created_at))]));
 }
 function history(){
  if(!classRow)return '';const p=classRow.payload;
  if(kind==='pets')return '<h3>班寵與餵食歷史</h3><p>目前班寵：'+txt(p.classPetType||'尚未設定')+'</p><p class="muted">餵食、票券和養成數據保留；本頁先提供歷史查詢，舊版餵食規則與學生互動尚未啟用。</p>'+table(['時間','學生／對象','食物','數量'],arr(p.roomFeedingLog).slice().reverse().map(x=>[txt(humanDate(x.at)),txt(x.feederName||x.name),txt(x.food),txt(x.count)]))+['classPetProgress','classPetCare','classPetFeedings','roomFeeding'].filter(k=>p[k]!=null).map(k=>detail({classPetProgress:'養成進度',classPetCare:'照護記錄',classPetFeedings:'班寵餵食',roomFeeding:'教室餵食'}[k],p[k])).join('');
  if(kind==='assessment')return '<h3>舊版評量歷史</h3><p class="muted">先查看班級評量與個別科學王成績；進階收卷、閱卷及學生端尚未移植。</p>'+['kingAssessments','digitalAssessments','writingTests','kahootAssessments','examSchedule'].map((k,i)=>'<h4>'+['科學王','數位評量','書寫測驗','Kahoot','考試安排'][i]+'</h4>'+table(['日期','名稱','資訊'],arr(p[k]).map(x=>[txt(x.date),txt(x.title||x.subject||x.name),txt(x.status||'')+(x.questionCount!=null?' · '+txt(x.questionCount)+' 題':'')]))).join('')+'<h4>學生科學王紀錄</h4>'+table(['學生','日期／測驗','答對／題數','成績'],arr(p.students).flatMap(s=>arr(s.scienceKingResults).map(x=>[txt(s.no+' '+s.name),txt(x.date||x.title||x.mode),txt(x.correct)+' / '+txt(x.questionCount),txt(x.score)])));
  return '<h3>舊版教學進度</h3>'+table(['日期','單元／主題','預計頁數','實際頁數','備註'],arr(p.scheduleLessons).map(x=>[txt(x.date),txt([x.unit,x.topic,x.activity].filter(Boolean).join(' / ')),txt(x.pages),txt(x.actualPages),txt(x.note)]));
 }
 const labels={contacts:'聯絡簿',materials:'教材資源',pets:'班寵歷史',science_history:'科學遊戲歷史',assessment:'進階評量歷史',progress:'原教學進度'};
 function render(){
  if(disposed)return;root.innerHTML='<div class="ws-head"><h2>V2 教學工具</h2>'+button('重新讀取','reload')+'</div><nav class="ws-tabs">'+Object.entries(labels).map(([k,v])=>'<button type="button" data-svc="tab" data-key="'+k+'" class="'+(kind===k?'ws-selected':'')+'">'+v+'</button>').join('')+'</nav><p id="svc-msg" role="status">'+txt(notice)+'</p><div class="ws-content">'+(kind==='contacts'?contacts():kind==='materials'?materials():kind==='science_history'?science():'<label>班級<select id="svc-class">'+opts()+'</select></label>'+history())+'</div>';
  if(conflict)root.querySelectorAll('input,select,textarea,button:not([data-svc="reload"]):not([data-svc="tab"])').forEach(x=>x.disabled=true)
 }
 async function click(e){
  const b=e.target.closest('button[data-svc]');if(!b||disposed||busy)return;const a=b.dataset.svc,k=b.dataset.key;
  if(a==='reload'){await load();return}
  if(a==='tab'&&Object.hasOwn(labels,k)){kind=k;row=null;classRow=null;await load();return}
  if(conflict||!row)return;
  if(a==='edit-contact'||a==='edit-material'){selected=k;render();root.querySelector('form')?.scrollIntoView({block:'nearest'});return}
  if(a==='hide-material'){const r=materialRows(row.source_payload,row.edits).find(x=>String(x.id)===k);if(r&&confirm('在 V2 隱藏此教材？原件保留。'))await save(replaceRow(row.edits,{id:r.id,hidden:true},x=>String(x.id)))}
 }
 async function submit(e){
  const f=e.target;if(!['svc-contact','svc-material'].includes(f.id))return;e.preventDefault();if(busy||disposed||conflict||!row)return;
  const v=Object.fromEntries(new FormData(f));
  if(f.id==='svc-contact'){if(!code||!/^\d{4}-\d{2}-\d{2}$/.test(v.entry_date))return setMsg('請選擇班級與日期');await save(replaceRow(row.edits,{...v,class_code:code,updated_at:new Date().toISOString()},contactKey))}
  else{const url=safeUrl(v.url);if(!url||!v.title.trim())return setMsg('請輸入教材名稱及有效 HTTP(S) 網址');await save(replaceRow(row.edits,{id:selected||crypto.randomUUID(),title:v.title.trim(),url,note:v.note,updated_at:new Date().toISOString()},x=>String(x.id)))}
 }
 function change(e){if(e.target.id==='svc-class'&&!busy&&!disposed){code=e.target.value;selected=null;if(kind==='contacts')render();else void load()}}
 root.addEventListener('click',click);root.addEventListener('submit',submit);root.addEventListener('change',change);render();void load();
 return ()=>{disposed=true;row=null;classRow=null;classes=[];root.removeEventListener('click',click);root.removeEventListener('submit',submit);root.removeEventListener('change',change);root.replaceChildren()};
}
