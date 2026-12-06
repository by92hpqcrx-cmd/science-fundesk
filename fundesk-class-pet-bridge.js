(() => {
  'use strict';
  const entry = $('fdClassPetEntry');
  const dialog = $('fdClassPetDialog');
  const frame = $('fdClassPetFrame');
  const nav = $('nav');
  const rates = {food:3,joy:2,clean:2,energy:2};
  const gains = {food:28,joy:29,clean:30,energy:29};
  const available = () => cloudReady && accessCan('classroom') && activeCodes().includes(cl) && !!db.classes[cl];

  function project(saved,name,now) {
    if (!saved) return {name,warmth:0,xp:0,stats:{food:66,joy:66,clean:74,energy:72},updated:now};
    const state = {...saved,stats:{...saved.stats}};
    const minutes = Math.floor(Math.max(0,now-state.updated)/60000);
    state.updated = Math.min(now,state.updated+minutes*60000);
    if (state.warmth>=3 && minutes) {
      for (const key of Object.keys(rates)) {
        state.stats[key] = Math.max(12,state.stats[key]-Math.min(minutes,5)*rates[key]);
      }
    }
    return state;
  }

  function snapshot() {
    if (!dialog.open || !available()) return null;
    const pet = currentClassMascot(cl);
    const chosen = roomPetSelected(cl);
    if (chosen) pet.src = './class-pets/'+encodeURIComponent(chosen.id)+'.svg';
    pet.emoji = chosen?.emoji || ROOM_PETS.find(candidate=>candidate.id===pet.code)?.emoji || '🐾';
    const state = project(db.classes[cl].classPetCare?.[pet.code],pet.name,Date.now());
    return {classCode:cl,className:classDisplay(cl),pet,state,blocked:cloudBlocked};
  }

  async function act({classCode,petCode,action,careType,itemId,name}) {
    const model = snapshot();
    if (!model || cloudBlocked) return {ok:false,message:'雲端尚未同步，請回到 FunDesk 查看狀態。'};
    if (classCode!==model.classCode || petCode!==model.pet.code) {
      return {ok:false,message:'班級或班寵已更新，請重新選擇。'};
    }
    const {state} = model;
    let improved = true;
    if (action==='warm' && state.warmth<3) {
      state.warmth++;
      state.updated = Date.now();
    } else if (action==='rename' && typeof name==='string' && name.trim() && name.trim().length<=12) {
      improved = state.name!==name.trim();
      state.name = name.trim();
    } else if (action==='care' && state.warmth>=3 && Object.hasOwn(gains,careType)
        && (careType!=='food' || ROOM_FOODS.some(food=>food.id===itemId))) {
      improved = state.stats[careType]<100;
      if (improved) {
        state.stats[careType] = Math.min(100,state.stats[careType]+gains[careType]);
        state.xp = Math.min(14,state.xp+1);
      }
    } else {
      return {ok:false,message:'班寵狀態已更新，請重新選擇。'};
    }

    if (improved) {
      const record = db.classes[classCode];
      record.classPetCare = {...record.classPetCare,[petCode]:state};
      await cloudQueueSave();
    }
    return {ok:!cloudBlocked,improved,model:snapshot(),message:'暫時無法確認雲端存檔，請回 FunDesk 查看同步狀態。'};
  }

  window.fundeskClassPetConnect = caller => {
    if (caller!==frame.contentWindow || !snapshot()) return null;
    return {read:snapshot,act,foods:ROOM_FOODS.map(({id,name,emoji})=>({id,label:name,icon:emoji}))};
  };

  entry.addEventListener('click',()=>{
    if (!available()) return;
    dialog.showModal();
    frame.src = './fundesk-class-pet.html';
  });
  dialog.querySelector('button').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    frame.removeAttribute('src');
    if (!entry.hidden) entry.focus();
  });
  function updateEntry() {
    entry.hidden = !available();
    if (entry.hidden && dialog.open) dialog.close();
  }

  const observer = new MutationObserver(updateEntry);
  observer.observe(document.body,{attributes:true,attributeFilter:['class']});
  observer.observe(nav,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled']});
  updateEntry();
})();
