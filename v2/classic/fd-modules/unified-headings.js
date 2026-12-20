/* Normalize only the requested title, including subsequent view renders. */
(function(){
 const main=document.querySelector(".compactDashboardMain");if(!main)return;
 function normalize(){
  for(const h of main.querySelectorAll("h2")){
   for(const n of h.childNodes){
    if(n.nodeType===3&&/^\s*①\s*班級教學進度管理/.test(n.nodeValue))n.nodeValue=n.nodeValue.replace(/^\s*①\s*/,"");
   }
  }
 }
 normalize();new MutationObserver(normalize).observe(main,{childList:true,subtree:true});
})();