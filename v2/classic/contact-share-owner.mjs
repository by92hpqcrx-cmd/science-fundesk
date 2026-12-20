export function mountContactShare(root,{request,getDate,getDraft,shareBase}){
 let state={grants:[],publications:[],messages:[]},ready=false,busy=false,requestSeq=0;
 const $=id=>document.getElementById(id),alive=()=>root.isConnected;
 const status=s=>{if(alive())$('fd2ContactShareStatus').textContent=s};
 const active=g=>!g.revoked_at&&Date.parse(g.expires_at)>Date.now();
 const publication=()=>state.publications.find(e=>e.entry_date===getDate());
 const link=id=>{const u=new URL(shareBase);u.searchParams.set('invite',id);return u.href};
 function selectLink(){const id=$('fd2ContactRecipient').value,g=state.grants.find(x=>x.id===id&&active(x));$('contactLink').value=g?link(g.id):'';for(const k of ['contactCopy','contactOpen','fd2ContactRevoke'])$(k).disabled=!g;return g}
 function messages(){const id=$('fd2ContactHomeroom').value,host=$('contactReplies');host.replaceChildren();for(const m of state.messages.filter(m=>m.grant_id===id)){const p=document.createElement('div');p.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;border-top:1px solid #c5dfd2;padding:8px 0';p.textContent=(m.author_role==='subject'?'科任老師：':'導師：')+m.message;host.append(p)}if(!host.childNodes.length)host.textContent=id?'目前沒有留言。':'請先建立導師的個別授權。';$('contactMessageSend').disabled=$('contactMessage').disabled=!id}
 function paint(selected){if(!alive())return;const recipient=$('fd2ContactRecipient'),homeroom=$('fd2ContactHomeroom'),old=selected||recipient.value,oldHome=homeroom.value;recipient.replaceChildren(new Option('選擇收件者',''));homeroom.replaceChildren(new Option('選擇導師',''));const grants=state.grants.filter(active);for(const g of grants){recipient.add(new Option((g.recipient_role==='homeroom'?'導師：':'學生：')+g.recipient_email,g.id));if(g.recipient_role==='homeroom')homeroom.add(new Option(g.recipient_email,g.id))}
 if(grants.some(g=>g.id===old))recipient.value=old;else if(grants.length===1)recipient.value=grants[0].id;
 if([...homeroom.options].some(o=>o.value===oldHome))homeroom.value=oldHome;else if(homeroom.options.length===2)homeroom.selectedIndex=1;
 selectLink();messages();$('fd2ShareOnSave').disabled=!ready;$('fd2ContactUnpublish').disabled=!publication();
 status(publication()?'此日期已發布給授權收件者。':'此日期尚未對外發布。')}
 async function refresh(selected){if(!alive())return;const seq=++requestSeq;try{const data=await request('state',{});if(!alive()||seq!==requestSeq)return;state=data;ready=true;paint(selected)}catch(e){if(alive()&&seq===requestSeq){ready=false;$('fd2ShareOnSave').disabled=true;status('分享管理讀取失敗，請重新讀取。')}throw e}}
 async function perform(fn,messageStatus=status){if(busy||!alive())return;busy=true;try{messageStatus('處理中…');await fn()}catch(e){if(alive())messageStatus('操作失敗：'+(e.message||'請重新讀取'))}finally{busy=false}}
 $('fd2ContactRecipient').onchange=selectLink;
 $('fd2ContactHomeroom').onchange=messages;
 $('contactCopy').onclick=async()=>{if(!selectLink())return;try{await navigator.clipboard.writeText($('contactLink').value);status('已複製個人專屬網址')}catch{$('contactLink').select();status('請手動複製網址')}};
 $('contactOpen').onclick=()=>{const g=selectLink();if(g)window.open(link(g.id),'_blank','noopener,noreferrer')};
 $('fd2ContactInviteBtn').onclick=()=>perform(async()=>{const email=$('fd2ContactEmail');if(!email.value.trim()||!email.checkValidity()){status('請輸入有效電子郵件');return}const result=await request('invite',{email:email.value.trim(),role:$('fd2ContactRole').value});email.value='';await refresh(result.id);status('已建立個人授權，可複製網址')});
 $('fd2ContactRevoke').onclick=()=>perform(async()=>{const g=selectLink();if(!g)return;if(!confirm('確定撤銷此人的閱讀授權？'))return;await request('revoke',{id:g.id});await refresh();status('已撤銷授權')});
 $('fd2ContactUnpublish').onclick=()=>perform(async()=>{const p=publication();if(!p)return;if(!confirm('撤回此日期的分享？原始聯絡簿仍保留。'))return;await request('unpublish',{date:p.entry_date,revision:p.revision});await refresh();status('已撤回分享')});
 $('contactMessageSend').onclick=()=>perform(async()=>{const field=$('contactMessage'),message=field.value.trim(),id=$('fd2ContactHomeroom').value;if(!id||!message){$('contactMessageStatus').textContent='請選擇導師並輸入留言。';return}await request('message',{id,message});if(!alive())return;if(field.value.trim()===message)field.value='';await refresh();$('contactMessageStatus').textContent='已送出私密留言。'},s=>{if(alive())$('contactMessageStatus').textContent=s});
 const prepare=()=>{if(!ready||busy)throw Error('分享管理尚未就緒');const date=getDate(),p=publication(),draft=getDraft(),lesson=String(draft.lesson||'').trim(),exam=String(draft.exam||'').trim(),notice=String(draft.notice||'').trim();if(!(lesson||exam||notice))throw Error('請填寫分享內容');if(lesson.length>2000||exam.length>1000||notice.length>2000)throw Error('分享內容過長，請縮短後再發布');if(!confirm('確認分享 '+date+' 的以下內容給本班已授權者？請確定沒有個別姓名、成績、點數或其他個資。\n\n課程：'+lesson+'\n\n考試：'+exam+'\n\n記事：'+notice))return null;return {date,lesson,exam,notice,revision:p?.revision||0}};
 const publish=async draft=>{if(!alive())throw Error('已切換班級');await request('publish',draft);try{await refresh()}catch{}};
 refresh().catch(()=>{});
 return {prepare,publish,refresh};
}