/* FunDesk teacher-only preview: standalone pages remain unchanged. */
(function(){
"use strict";
const allowed=new Map([
 [new URL("./contact.html",location.href).pathname,"班級聯絡簿"],
 [new URL("./student-classroom.html",location.href).pathname,"學生端動態教室"]
]);
function valid(raw){
 try{const u=new URL(raw,location.href);return u.origin===location.origin&&allowed.has(u.pathname)&&/^[a-f0-9]{64}$/i.test(u.searchParams.get("t")||"")?u:null}catch(_){return null}
}
const style=document.createElement("style");
style.textContent=`
#fdTeacherPreview{position:fixed;inset:0;width:100%;height:100%;height:100dvh;z-index:2147483000;display:flex;flex-direction:column;background:#fff;color:#173e35;box-sizing:border-box}
#fdTeacherPreview[hidden]{display:none!important}
#fdTeacherPreviewHeader{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:0 0 auto;padding:8px 12px;padding-top:max(8px,env(safe-area-inset-top));padding-right:max(12px,env(safe-area-inset-right));padding-left:max(12px,env(safe-area-inset-left));background:#235c50;color:#fff;font-weight:800;box-shadow:0 2px 6px #0002}
#fdTeacherPreviewHeader button{font:inherit;cursor:pointer;white-space:nowrap;padding:10px 14px;border:0;border-radius:9px;background:#fff;color:#235c50;min-height:44px}
#fdTeacherPreviewFrame{display:block;width:100%;flex:1 1 0;min-height:0;border:0;background:#fff}
`;
document.head.append(style);
const layer=document.createElement("section");layer.id="fdTeacherPreview";layer.hidden=true;layer.setAttribute("role","dialog");layer.setAttribute("aria-modal","true");layer.setAttribute("aria-label","教師端全螢幕預覽");
const header=document.createElement("header");header.id="fdTeacherPreviewHeader";
const title=document.createElement("span");const back=document.createElement("button");back.type="button";back.textContent="✕ 返回主程式";
header.append(title,back);layer.append(header);document.body.append(layer);
let frame=null,priorFocus=null,oldOverflow="",oldInert=[],current=null;
function close(){
 if(layer.hidden)return;
 if(frame){frame.remove();frame=null}
 layer.hidden=true;current=null;document.body.style.overflow=oldOverflow;
 oldInert.forEach(([el,v])=>{el.inert=v});oldInert=[];
 if(priorFocus&&priorFocus.isConnected)priorFocus.focus({preventScroll:true});priorFocus=null;
}
back.addEventListener("click",close);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!layer.hidden){e.preventDefault();close()}});
function open(u){
 if(layer.hidden){priorFocus=document.activeElement;oldOverflow=document.body.style.overflow;
 oldInert=Array.from(document.body.children).filter(el=>el!==layer&&el.tagName!=="SCRIPT").map(el=>[el,el.inert]);oldInert.forEach(([el])=>{el.inert=true});document.body.style.overflow="hidden";layer.hidden=false}
 if(frame)frame.remove();
 current=u;title.textContent="教師預覽｜"+allowed.get(u.pathname);
 frame=document.createElement("iframe");frame.id="fdTeacherPreviewFrame";frame.title=allowed.get(u.pathname);frame.referrerPolicy="same-origin";
 // Do not grant native fullscreen: the teacher's return toolbar must remain visible.
 frame.setAttribute("allow","fullscreen 'none'");
 frame.addEventListener("load",()=>{
  try{
   const doc=frame.contentDocument;if(!doc)return;
   const room=doc.getElementById("fullscreen");
   if(room&&current&&allowed.get(current.pathname)==="學生端動態教室"){room.hidden=true;room.style.setProperty("display","none","important")}
   doc.addEventListener("click",e=>{
    const a=e.target.closest?.("a[href]");const next=a&&valid(a.href);
    if(next){e.preventDefault();e.stopImmediatePropagation();open(next)}
   },true);
   doc.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();close()}});
  }catch(_){}
 });
 frame.src=u.href;layer.append(frame);back.focus({preventScroll:true});
}
document.addEventListener("click",e=>{
 if(e.defaultPrevented||!layer.hidden)return;
 const node=e.target.closest?.("#contactOpen, #fdContactRoomLink a[href]");if(!node||node.disabled)return;
 const u=valid(node.id==="contactOpen"?document.getElementById("contactLink")?.value:node.href);
 if(!u)return;
 e.preventDefault();e.stopImmediatePropagation();open(u);
},true);
})();
