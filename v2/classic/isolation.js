/* V2 classic: never send requests or credentials to the V1 code path. */
(()=>{'use strict';
 const API='https://hqkbakpsdxwkelzgorcy.supabase.co', PREFIX='fundesk:v2:classic:', ROOT='/science-fundesk/v2/classic/';
 function scoped(storage){return Object.freeze({getItem:k=>storage.getItem(PREFIX+String(k)),setItem:(k,v)=>storage.setItem(PREFIX+String(k),String(v)),removeItem:k=>storage.removeItem(PREFIX+String(k)),clear:()=>{for(let i=storage.length-1;i>=0;i--){const k=storage.key(i);if(k?.startsWith(PREFIX))storage.removeItem(k)}},key:i=>Array.from({length:storage.length},(_,n)=>storage.key(n)).filter(k=>k?.startsWith(PREFIX))[i]?.slice(PREFIX.length)??null,get length(){return Array.from({length:storage.length},(_,n)=>storage.key(n)).filter(k=>k?.startsWith(PREFIX)).length}})}
 Object.defineProperties(window,{fd2LocalStorage:{value:scoped(window.localStorage)},fd2SessionStorage:{value:scoped(window.sessionStorage)}});
 const nativeFetch=window.fetch.bind(window);
 window.fetch=(input,init={})=>{
   const u=new URL(typeof input==='string'||input instanceof URL?input:input.url,location.href);
   if(u.origin===location.origin&&u.pathname.startsWith(ROOT))return nativeFetch(input,init);
   if(u.origin!==API)return Promise.reject(Error('V2 安全限制：不允許連線到其他資料庫或外部資料來源'));
   if(u.pathname==='/rest/v1/fundesk_teacher_data'){
    if((init.method||'GET').toUpperCase()!=='GET')return Promise.reject(Error('V2 禁止直接寫入班級資料表'));
    const filter=u.searchParams.get('class_code');if(filter&&!filter.startsWith('eq.'))return Promise.reject(Error('不支援的班級篩選'));
    const headers=new Headers(init.headers);headers.set('Content-Type','application/json');
    return nativeFetch(API+'/rest/v1/rpc/fd2_classic_rows',{...init,method:'POST',headers,body:JSON.stringify({p_class_code:filter?filter.slice(3):null})});
   }
   const allowed=/^\/auth\/v1\/(token|logout|recover|user)$/.test(u.pathname)||/^\/rest\/v1\/rpc\/(fd2_classic_(rows|save|features)|fundesk_teacher_quicklinks_(get|save)|fd2c_contact_teacher_(get|save)|fd2_contact_owner|fd2_general_notice_owner|fd2c_material_(state|save)|fd2_adaptive_(list|results|create|close|roster|class_list|class_results|create_class)|fundesk_teaching_images_(allowed|reserve|cancel))$/.test(u.pathname)||u.pathname==='/rest/v1/fundesk_teaching_images'||/^\/storage\/v1\/object\/(?:sign\/)?fundesk-teaching-images(?:\/|$)/.test(u.pathname);
   if(!allowed)return Promise.reject(Error('此功能正在移植至獨立 V2，尚未啟用'));
   return nativeFetch(input,{...init,redirect:'error'});
 };
 const ok=u=>{if(!u)return true;try{const a=new URL(u,location.href);if(a.protocol==='about:'&&a.href==='about:blank')return true;if(a.protocol==='blob:')return a.origin===location.origin;if(!['http:','https:'].includes(a.protocol)||a.username||a.password)return false;return a.origin!==location.origin||a.pathname.startsWith(ROOT)||a.pathname==='/science-fundesk/v2/'||a.pathname==='/science-fundesk/v2/index.html'||a.pathname==='/science-fundesk/v2/dashboard.html'||a.pathname==='/science-fundesk/v2/adaptive.html'||a.pathname==='/science-fundesk/v2/student.html'}catch{return false}};
 const nativeOpen=window.open.bind(window);
 window.open=(u,...args)=>{if(!ok(u)){alert('此舊版子系統尚未完成獨立 V2 移植。');return null;}return nativeOpen(u,...args)};
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(a&& !ok(a.href)){e.preventDefault();e.stopImmediatePropagation();alert('此舊版子系統尚未完成獨立 V2 移植。')}},true);
})();