document.addEventListener("DOMContentLoaded",()=>{
 const root=document.documentElement;
 let saved="dark";try{saved=localStorage.getItem("maeul-theme")||"dark"}catch{}
 const applyTheme=mode=>{const actual=mode==="system"?(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):mode;root.dataset.theme=actual;document.querySelectorAll('[name="theme"]').forEach(el=>el.checked=el.value===mode);};
 applyTheme(saved);
 document.querySelectorAll('[name="theme"]').forEach(el=>el.addEventListener("change",()=>{try{localStorage.setItem("maeul-theme",el.value)}catch{}applyTheme(el.value)}));
 const menu=document.querySelector(".menu-toggle"),nav=document.querySelector(".nav-links");
 if(menu&&nav){menu.addEventListener("click",()=>{const open=nav.classList.toggle("open");menu.setAttribute("aria-expanded",String(open));menu.textContent=open?"✕":"☰";});document.addEventListener("click",e=>{if(!nav.contains(e.target)&&!menu.contains(e.target)){nav.classList.remove("open");menu.setAttribute("aria-expanded","false");menu.textContent="☰";}});}
 const current=location.pathname.split("/").pop()||"index.html";
 document.querySelectorAll(".nav-links a").forEach(a=>{if(a.getAttribute("href")===current)a.classList.add("active")});
 document.querySelectorAll(".nav-more").forEach(details=>{details.addEventListener("click",e=>e.stopPropagation());document.addEventListener("click",e=>{if(!details.contains(e.target))details.open=false;});});
 document.querySelectorAll("[data-copy]").forEach(btn=>btn.addEventListener("click",async()=>{const old=btn.textContent;try{await navigator.clipboard.writeText(btn.dataset.copy);btn.textContent="복사 완료 ✓";}catch{btn.textContent="길게 눌러 복사해 주세요";}setTimeout(()=>btn.textContent=old,2200);}));
 const progress=document.createElement("div");progress.id="reading-progress";document.body.append(progress);
 const top=document.createElement("button");top.id="back-top";top.type="button";top.setAttribute("aria-label","맨 위로");top.textContent="↑";document.body.append(top);
 const updateScroll=()=>{const max=document.documentElement.scrollHeight-innerHeight;progress.style.width=(max>0?scrollY/max*100:0)+"%";top.classList.toggle("visible",scrollY>400);};addEventListener("scroll",updateScroll,{passive:true});updateScroll();top.addEventListener("click",()=>scrollTo({top:0,behavior:"smooth"}));
 const search=document.querySelector("[data-search]");if(search){const items=[...document.querySelectorAll("[data-search-item]")];search.addEventListener("input",()=>{const q=search.value.trim().toLocaleLowerCase();let shown=0;items.forEach(item=>{const match=item.textContent.toLocaleLowerCase().includes(q);item.hidden=!match;if(match)shown++;});const empty=document.querySelector("[data-search-empty]");if(empty)empty.hidden=shown!==0;});}
 document.querySelectorAll("[data-filter]").forEach(btn=>btn.addEventListener("click",()=>{const filter=btn.dataset.filter;document.querySelectorAll("[data-filter]").forEach(b=>b.classList.toggle("selected",b===btn));document.querySelectorAll("[data-category]").forEach(item=>{item.hidden=filter!=="all"&&item.dataset.category!==filter;});}));
 document.querySelectorAll("[data-dismiss]").forEach(btn=>btn.addEventListener("click",()=>{const el=btn.closest(".announcement");if(el)el.remove();}));
 // Pixel bunny rhythm game
 const arcade=document.getElementById("arcade-overlay");
 const openArcade=document.getElementById("arcade-open");
 const closeArcade=document.getElementById("arcade-close");
 const board=document.getElementById("rhythm-board");
 const startButton=document.getElementById("rhythm-start");
 const scoreView=document.getElementById("rhythm-score");
 const comboView=document.getElementById("rhythm-combo");
 const bestView=document.getElementById("rhythm-best");
 const progressFill=document.getElementById("rhythm-progress-fill");
 const mascot=document.getElementById("rhythm-mascot");
 const judgement=document.getElementById("rhythm-judgement");
 const lanes=[...document.querySelectorAll("[data-rhythm-lane]")];
 const hitButtons=[...document.querySelectorAll("[data-rhythm-hit]")];
 const rhythmPattern=[
  [0],[1],[2],[3],[0,2],[1],[3],[2],
  [0],[2],[1,3],[0],[1],[2],[3],[0,2],
  [1],[3],[2],[0],[1,3],[2],[0],[3],
  [2],[1],[0,3],[1],[2],[0],[3],[1,2]
 ];
 const beatMs=545;
 const leadInMs=1800;
 const noteTravelMs=1400;
 let rhythmRAF=0;
 let audioContext=null;
 let rhythmActive=false;
 let rhythmStartedAt=0;
 let rhythmNotes=[];
 let rhythmScore=0;
 let rhythmCombo=0;
 let rhythmBest=0;
 let lastBeat=-1;
 let judgementTimer=0;

 try{rhythmBest=Number(localStorage.getItem("maeul-rhythm-best"))||0}catch{}
 if(bestView)bestView.textContent=String(rhythmBest);
 const rhythmText=(node,value)=>{if(node)node.textContent=value;};
 const showJudgement=value=>{
  rhythmText(judgement,value);
  clearTimeout(judgementTimer);
  judgementTimer=setTimeout(()=>{if(!rhythmActive)rhythmText(judgement,"READY?");},650);
 };
 const clearRhythmNotes=()=>{
  if(rhythmRAF)cancelAnimationFrame(rhythmRAF);
  rhythmRAF=0;
  rhythmNotes.forEach(note=>note.el.remove());
  rhythmNotes=[];
  lanes.forEach(lane=>lane.querySelectorAll(".rhythm-note").forEach(note=>note.remove()));
 };
 const stopRhythm=()=>{
  rhythmActive=false;
  clearRhythmNotes();
  if(audioContext){try{audioContext.close()}catch{}audioContext=null;}
  if(mascot)mascot.classList.remove("is-dancing","on-beat");
  if(startButton)startButton.disabled=false;
 };
 const resetRhythm=()=>{
  stopRhythm();
  rhythmScore=0;
  rhythmCombo=0;
  lastBeat=-1;
  rhythmText(scoreView,"000000");
  rhythmText(comboView,"0");
  rhythmText(judgement,"READY?");
  if(progressFill)progressFill.style.width="0%";
  if(startButton){startButton.textContent="게임 시작";startButton.disabled=false;}
 };
 const playTone=(frequency,when,duration,volume,wave)=>{
  if(!audioContext)return;
  const oscillator=audioContext.createOscillator();
  const gain=audioContext.createGain();
  oscillator.type=wave||"square";
  oscillator.frequency.setValueAtTime(frequency,when);
  gain.gain.setValueAtTime(.0001,when);
  gain.gain.exponentialRampToValueAtTime(volume,when+.012);
  gain.gain.exponentialRampToValueAtTime(.0001,when+duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(when);
  oscillator.stop(when+duration+.025);
 };
 const startRhythmAudio=()=>{
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx)return;
  try{
   audioContext=new AudioCtx();
   if(audioContext.state==="suspended")audioContext.resume();
   const audioStart=audioContext.currentTime+leadInMs/1000;
   const melody=[523.25,659.25,783.99,659.25,587.33,698.46,880,698.46];
   for(let i=0;i<rhythmPattern.length;i++){
    const t=audioStart+i*beatMs/1000;
    playTone(i%4===0?92:116,t,.12,.035,"triangle");
    if(i%2===0)playTone(melody[(i/2)%melody.length],t+.04,.20,.022,"square");
    if(i%4===2)playTone(1046.5,t+.18,.07,.012,"square");
   }
  }catch{audioContext=null;}
 };
 const updateRhythmHud=()=>{
  rhythmText(scoreView,String(rhythmScore).padStart(6,"0"));
  rhythmText(comboView,String(rhythmCombo));
 };
 const finishRhythm=()=>{
  if(!rhythmActive)return;
  rhythmActive=false;
  if(rhythmRAF)cancelAnimationFrame(rhythmRAF);
  rhythmRAF=0;
  if(audioContext){try{audioContext.close()}catch{}audioContext=null;}
  if(mascot)mascot.classList.remove("is-dancing","on-beat");
  try{
   if(rhythmScore>rhythmBest){rhythmBest=rhythmScore;localStorage.setItem("maeul-rhythm-best",String(rhythmBest));}
  }catch{}
  rhythmText(bestView,String(rhythmBest));
  rhythmText(judgement,"STAGE CLEAR!");
  if(startButton){startButton.disabled=false;startButton.textContent="다시 플레이";}
 };
 const startRhythm=()=>{
  if(!board||!startButton||rhythmActive)return;
  resetRhythm();
  rhythmActive=true;
  startButton.disabled=true;
  startButton.textContent="플레이 중";
  rhythmText(judgement,"READY...");
  if(mascot)mascot.classList.add("is-dancing");
  const laneEvents=lanes.map(lane=>lane.querySelectorAll(".rhythm-note"));
  laneEvents.forEach(items=>items.forEach(item=>item.remove()));
  rhythmNotes=[];
  rhythmPattern.forEach((beat,beatIndex)=>{
   beat.forEach(laneIndex=>{
    const note=document.createElement("div");
    note.className="rhythm-note";
    note.dataset.lane=String(laneIndex);
    note.textContent=["←","↓","↑","→"][laneIndex];
    lanes[laneIndex].appendChild(note);
    rhythmNotes.push({lane:laneIndex,hitAt:leadInMs+beatIndex*beatMs,el:note,judged:false});
   });
  });
  rhythmStartedAt=performance.now()+leadInMs;
  startRhythmAudio();
  const duration=leadInMs+(rhythmPattern.length-1)*beatMs+900;
  const update=now=>{
   if(!rhythmActive)return;
   const elapsed=now-rhythmStartedAt;
   if(elapsed>=0){
    const beat=Math.floor(elapsed/beatMs);
    if(beat!==lastBeat){
     lastBeat=beat;
     if(mascot){mascot.classList.add("on-beat");setTimeout(()=>mascot.classList.remove("on-beat"),130);}
    }
    if(progressFill)progressFill.style.width=Math.min(100,elapsed/duration*100)+"%";
    rhythmNotes.forEach(note=>{
     if(note.judged)return;
     const delta=note.hitAt-elapsed;
     if(delta < -280){
      note.judged=true;
      note.el.remove();
      rhythmCombo=0;
      updateRhythmHud();
      showJudgement("MISS");
      return;
     }
     if(delta<=noteTravelMs){
      const progress=Math.max(0,Math.min(1,(elapsed-(note.hitAt-noteTravelMs))/noteTravelMs));
      note.el.style.transform="translate(-50%,"+(progress*181)+"px)";
     }
    });
    if(elapsed>duration){finishRhythm();return;}
   }
   rhythmRAF=requestAnimationFrame(update);
  };
  rhythmRAF=requestAnimationFrame(update);
 };
 const hitRhythmLane=laneIndex=>{
  if(!rhythmActive)return;
  const elapsed=performance.now()-rhythmStartedAt;
  let target=null;
  let nearest=Infinity;
  rhythmNotes.forEach(note=>{
   if(note.judged||note.lane!==laneIndex)return;
   const diff=Math.abs(note.hitAt-elapsed);
   if(diff<nearest){nearest=diff;target=note;}
  });
  if(!target||nearest>280)return;
  target.judged=true;
  target.el.classList.add("hit");
  setTimeout(()=>target.el.remove(),130);
  if(nearest<=145){
   rhythmScore+=100;
   rhythmCombo++;
   showJudgement("PERFECT!");
  }else{
   rhythmScore+=55;
   rhythmCombo++;
   showJudgement("GOOD!");
  }
  updateRhythmHud();
 };
 const openGame=()=>{
  if(!arcade)return;
  resetRhythm();
  arcade.classList.add("open");
  arcade.setAttribute("aria-hidden","false");
  document.body.style.overflow="hidden";
 };
 const closeGame=()=>{
  if(!arcade)return;
  stopRhythm();
  arcade.classList.remove("open");
  arcade.setAttribute("aria-hidden","true");
  document.body.style.overflow="";
 };
 if(openArcade)openArcade.addEventListener("click",openGame);
 if(closeArcade)closeArcade.addEventListener("click",closeGame);
 if(arcade)arcade.addEventListener("click",event=>{if(event.target===arcade)closeGame();});
 if(startButton)startButton.addEventListener("click",startRhythm);
 hitButtons.forEach(button=>button.addEventListener("click",()=>hitRhythmLane(Number(button.dataset.rhythmHit))));
 const keyLanes={"ArrowLeft":0,"ArrowDown":1,"ArrowUp":2,"ArrowRight":3,"a":0,"s":1,"w":2,"d":3};
 document.addEventListener("keydown",event=>{
  if(event.key==="Escape"&&arcade?.classList.contains("open")){closeGame();return;}
  const lane=keyLanes[event.key];
  if(lane!==undefined&&arcade?.classList.contains("open")){
   event.preventDefault();
   hitRhythmLane(lane);
  }
 });
 // Keep the active page visible in the shared navigation, including pages inside "More".
 const currentPage=location.pathname.split("/").pop()||"index.html";
 document.querySelectorAll(".nav-links a").forEach(link=>{
  if(link.getAttribute("href")===currentPage){
   link.classList.add("active");
   link.setAttribute("aria-current","page");
   const parent=link.closest(".nav-more");
   if(parent)parent.classList.add("has-active");
  }
 });
 document.querySelectorAll(".nav-more").forEach(details=>{
  details.addEventListener("click",event=>event.stopPropagation());
  document.addEventListener("click",event=>{if(!details.contains(event.target))details.open=false;});
 });

});
