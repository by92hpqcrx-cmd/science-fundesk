export function mountPublicContact(root,{request,getDate,getDraft,getNotice,shareBase}){
 let state={id:'',entries:[]},ready=false,busy=false,seq=0;
 const $=id=>document.getElementById(id),alive=()=>root.isConnected,status=s=>{if(alive())$('fd2ContactShareStatus').textContent=s};
 const entry=()=>state.entries.find(x=>x.entry_date===getDate());
 const link=()=>{if(!state.id)return '';const u=new URL(shareBase);u.searchParams.set('t',state.id);return u.href};
 async function refresh(){
  if(!alive())return;const n=++seq;try{const data=await request('state',{});if(!alive()||n!==seq)return;state=data;ready=!!state.id;$('contactLink').value=link();$('contactCopy').disabled=$('contactOpen').disabled=!ready;$('fd2ContactUnpublish').disabled=!entry();status(entry()?'此日期已發布。':'此日期尚未發布。')}catch(e){if(alive()&&n===seq){ready=false;$('contactCopy').disabled=$('contactOpen').disabled=true;status('閱讀網址載入失敗，請重新讀取。')}throw e}
 }
 async function perform(fn){if(busy||!alive())return;busy=true;try{await fn()}catch(e){status('操作失敗：'+(e.message||'請重新讀取'))}finally{busy=false}}
 $('contactCopy').onclick=async()=>{if(!ready)return;try{await navigator.clipboard.writeText(link());status('已複製班級網址')}catch{$('contactLink').select();status('請手動複製網址')}};
 $('contactOpen').onclick=()=>{if(ready)window.open(link(),'_blank','noopener,noreferrer')};
 $('fd2ContactRotate').onclick=()=>perform(async()=>{if(!ready||!confirm('重建後目前的班級網址立即失效，確定重建？'))return;await request('rotate',{});await refresh();status('已重建網址，請重新分享。')});
 $('fd2ContactUnpublish').onclick=()=>perform(async()=>{const p=entry();if(!p||!confirm('撤回此日期的公開內容？私人聯絡簿不會刪除。'))return;await request('unpublish',{date:p.entry_date,revision:p.revision});await refresh();status('已撤回公開內容')});
 function prepare(){
  if(!ready||busy)throw Error('閱讀網址尚未載入，請重新讀取');const date=getDate(),p=entry(),draft=getDraft();
  return new Promise(resolve=>{
   const d=document.createElement('dialog');d.style.cssText='max-width:min(680px,94vw);max-height:90vh;overflow:auto;border:1px solid #b7d9cc;border-radius:14px;padding:20px';d.innerHTML='<h2>發布班級聯絡簿</h2><p>以下內容將提供持有網址的人免登入閱讀。請勿填入學生姓名、座號、成績、點數、聯絡資訊或私人留言。</p><label>課程進度<textarea data-lesson rows="3" maxlength="2000"></textarea></label><label>考試預告<textarea data-exam rows="2" maxlength="1000"></textarea></label><label>一般班級記事<textarea data-notice rows="3" maxlength="2000" placeholder="只填可公開的一般公告"></textarea></label><button type="button" class="btn outline small" data-import>帶入今日記事供確認</button><div class="actions"><button type="button" class="btn" data-ok>確認公開發布</button><button type="button" class="btn outline" data-cancel>取消</button></div><p data-status role="status"></p>';
   const f=k=>d.querySelector('[data-'+k+']');for(const k of ['lesson','exam'])f(k).value=draft[k]||p?.[k]||'';f('notice').value=p?.notice||'';
   f('import').onclick=()=>{f('notice').value=String(getNotice()||'');f('status').textContent='請檢查並刪除所有個別學生資料後再發布。'};
   let result=null;d.onclose=()=>{d.remove();resolve(result)};f('cancel').onclick=()=>d.close();
   f('ok').onclick=()=>{const lesson=f('lesson').value.trim(),exam=f('exam').value.trim(),notice=f('notice').value.trim();if(!(lesson||exam||notice)){f('status').textContent='請填寫分享內容';return}if(lesson.length>2000||exam.length>1000||notice.length>2000){f('status').textContent='公開內容過長，請縮短';return}if(/FunDesk積點|FD表單:|FunDesk班級/.test(lesson+exam+notice)){f('status').textContent='含有私人記錄標記，請清除後再發布。';return}result={date,lesson,exam,notice,revision:p?.revision||0,confirmed_public:true};d.close()};
   document.body.append(d);d.showModal();
  })
 }
 async function publish(draft){if(!alive())throw Error('已切換班級');await request('publish',draft);try{await refresh()}catch{}}
 refresh().catch(()=>{});return {prepare,publish,refresh};
}