import{createAdaptiveTransport}from'./adaptive-transport.mjs';
const $=id=>document.getElementById(id);
const token=location.hash.slice(1);
let current=null,selected=null,busy=false,finished=false,pending=null;
const setStatus=s=>$('status').textContent=s;
function draw(data){
 if(data.title)$('title').textContent=data.title;
 if(data.seat)$('seat').textContent=data.seat+' 號';
 if(data.status==='finished'){
  finished=true;pending=null;$('questionBox').hidden=true;$('progress').hidden=true;$('result').hidden=false;$('retry').hidden=true;
  const box=$('result'),a=data.summary,h=document.createElement('h2'),num=document.createElement('strong'),p=document.createElement('p');h.textContent='🎉 測驗完成';num.textContent=a.percent+' 分';p.textContent='加權 '+a.earned+'/'+a.max+'｜答對 '+a.correct+'/'+a.asked+' 題';box.replaceChildren(h,num,p);for(const l of a.byDifficulty||[]){const line=document.createElement('p');line.textContent=['','易','中','難'][l.level]+'題：'+(l.asked?l.correct+'/'+l.asked+' 正確':'本次未測');box.append(line)}setStatus('成績已由 V2 測試資料庫確認。');return;
 }
 if(data.status==='closed'){finished=true;pending=null;$('questionBox').hidden=true;$('progress').hidden=true;$('retry').hidden=true;setStatus('老師已停止收卷，未完成的作答不計分。');return}
 if(data.status!=='question'||!data.question||!Array.isArray(data.question.options))throw Error('無效的題目回應');
 const q=data.question;if(current&&q.index<current.index)return;
 if(!current||q.id!==current.id||q.index!==current.index){selected=null;pending=null;current=q;const box=$('options');box.replaceChildren();q.options.forEach((v,i)=>{const label=document.createElement('label'),input=document.createElement('input');input.type='radio';input.name='choice';input.onchange=()=>{selected=i;$('submit').disabled=busy};label.append(input,document.createTextNode(v));box.append(label)})}
 $('progress').hidden=false;$('progress').max=data.total;$('progress').value=q.index;$('question').textContent=q.text;$('questionBox').hidden=false;$('submit').textContent=q.index+1===data.total?'確認本題並交卷':'確認本題，繼續下一題';$('retry').hidden=true;setStatus('第 '+(q.index+1)+'／'+data.total+' 題｜確認後不可返回');
}
let transport;
try{transport=createAdaptiveTransport(token)}catch{setStatus('作答連結無效，請重新掃描老師提供的個人 QR Code。')}
async function request(answer=null){
 if(!transport||busy||finished)return;busy=true;$('retry').hidden=true;$('submit').disabled=true;document.querySelectorAll('input[name=choice]').forEach(e=>e.disabled=true);setStatus(answer?'傳送答案中…':'讀取測驗中…');
 try{const data=await transport.step(answer);draw(data);if(data.status==='question'&&pending&&data.question.index>pending.index)pending=null}
 catch{setStatus('尚未收到伺服器確認。請重新連線，避免重複作答。');$('retry').hidden=false}
 finally{busy=false;if(!finished){document.querySelectorAll('input[name=choice]').forEach(e=>e.disabled=!!pending);$('submit').disabled=!!pending||selected===null}}
}
$('submit').onclick=()=>{if(!current||selected===null||busy||pending)return;pending={index:current.index,id:current.id,choice:selected};request(pending)};
$('retry').onclick=()=>request(pending);
if(transport)request();
