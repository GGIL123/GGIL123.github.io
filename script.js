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
 // Retro arcade modal and tiny local games
 const arcade=document.getElementById("arcade-overlay"),openArcade=document.getElementById("arcade-open"),closeArcade=document.getElementById("arcade-close"),playArea=document.getElementById("arcade-play-area"),menuBack=document.getElementById("arcade-menu-back");
 let reactionTimer=null,reactionStart=0,reactionReady=false,rpsScore=0;
 const openGame=()=>{if(!arcade)return;arcade.classList.add("open");arcade.setAttribute("aria-hidden","false");document.body.style.overflow="hidden";};
 const closeGame=()=>{if(!arcade)return;arcade.classList.remove("open");arcade.setAttribute("aria-hidden","true");document.body.style.overflow="";clearTimeout(reactionTimer);reactionTimer=null;reactionReady=false;};
 if(openArcade)openArcade.addEventListener("click",openGame);
 if(closeArcade)closeArcade.addEventListener("click",closeGame);
 if(arcade)arcade.addEventListener("click",e=>{if(e.target===arcade)closeGame();});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&arcade?.classList.contains("open"))closeGame();});
 const showGame=(html)=>{if(playArea)playArea.innerHTML=html;if(menuBack)menuBack.hidden=false;};
 if(menuBack)menuBack.addEventListener("click",()=>{clearTimeout(reactionTimer);reactionReady=false;playArea.innerHTML='<div class="arcade-idle"><div>👾</div><p>게임을 선택하세요.</p></div>';menuBack.hidden=true;});
 document.querySelectorAll("[data-arcade-game]").forEach(btn=>btn.addEventListener("click",()=>{
  const game=btn.dataset.arcadeGame;clearTimeout(reactionTimer);reactionReady=false;
  if(game==="reaction"){
   showGame('<h3>⚡ 반응속도 테스트</h3><p class="arcade-small-result">시작을 누른 뒤 버튼이 초록색으로 바뀌면 누르세요.</p><button class="reaction-pad" id="reaction-pad">START</button><p class="arcade-small-result" id="reaction-result">시작할 준비가 되면 누르세요.</p>');
   const pad=document.getElementById("reaction-pad"),result=document.getElementById("reaction-result");
   pad.addEventListener("click",()=>{if(!reactionReady){if(reactionTimer){clearTimeout(reactionTimer);reactionTimer=null;pad.textContent="다시 시작";result.textContent="초록색으로 바뀌기 전에 눌렀습니다.";return;}reactionReady=false;pad.classList.remove("ready");pad.textContent="기다려…";result.textContent="초록색으로 바뀔 때까지 기다리세요.";reactionTimer=setTimeout(()=>{reactionTimer=null;reactionReady=true;reactionStart=performance.now();pad.classList.add("ready");pad.textContent="지금 누르세요";},900+Math.random()*2600);return;}const ms=Math.round(performance.now()-reactionStart);reactionReady=false;pad.classList.remove("ready");pad.textContent="다시 도전";let best=null;try{best=Number(localStorage.getItem("maeul-reaction-best"))||null;if(!best||ms<best){best=ms;localStorage.setItem("maeul-reaction-best",String(ms));}}catch{}result.innerHTML='<span class="arcade-big-result">'+ms+' ms</span><br>'+ (ms<220?"매우 빠른 반응입니다.":ms<300?"빠른 반응입니다.":"다시 측정할 수 있습니다.")+(best?"<br><span class=\"arcade-small-result\">내 최고 기록: "+best+" ms</span>":"");});
  }else if(game==="rps"){
   showGame('<h3>✊ 가위바위보</h3><p class="arcade-small-result">봇과 가위바위보를 합니다.</p><div class="rps-choices"><button data-rps="가위">✌️</button><button data-rps="바위">✊</button><button data-rps="보">🖐️</button></div><p id="rps-result" class="arcade-small-result">가위 · 바위 · 보!</p><div id="rps-score" class="arcade-score">승 '+rpsScore+' · 계속 즐기기</div>');
   const opts=["가위","바위","보"],emoji={"가위":"✌️","바위":"✊","보":"🖐️"};
   document.querySelectorAll("[data-rps]").forEach(b=>b.addEventListener("click",()=>{const you=b.dataset.rps,bot=opts[Math.floor(Math.random()*3)],win=(you==="가위"&&bot==="보")||(you==="바위"&&bot==="가위")||(you==="보"&&bot==="바위");if(you===bot)document.getElementById("rps-result").textContent="둘 다 "+emoji[you]+" 무승부입니다.";else if(win){rpsScore++;document.getElementById("rps-result").textContent="너 "+emoji[you]+" vs 봇 "+emoji[bot]+" — 승리";}else document.getElementById("rps-result").textContent="너 "+emoji[you]+" vs 봇 "+emoji[bot]+" — 패배";document.getElementById("rps-score").textContent="승 "+rpsScore+" · 이번 세션";}));
  }else if(game==="dice"){
   showGame('<h3>🎲 주사위 굴리기</h3><p class="arcade-small-result">주사위 두 개를 굴립니다. 합계 7이면 특별 문구가 표시됩니다.</p><div id="dice-result" class="arcade-big-result">⚀ ⚀</div><button class="arcade-action" id="roll-dice">굴려라!</button><p id="dice-caption" class="arcade-small-result">주사위를 굴려 보세요.</p>');
   document.getElementById("roll-dice").addEventListener("click",()=>{const a=1+Math.floor(Math.random()*6),b=1+Math.floor(Math.random()*6);document.getElementById("dice-result").textContent=['⚀','⚁','⚂','⚃','⚄','⚅'][a-1]+' '+['⚀','⚁','⚂','⚃','⚄','⚅'][b-1];document.getElementById("dice-caption").textContent='합계 '+(a+b)+' · '+(a+b===7?'합계 7':a+b===12?'더블 6':'다시 굴릴 수 있습니다.');});
  }else if(game==="mission"){
   const missions=["친구에게 오늘 가장 웃겼던 순간 물어보기","마인크래프트에서 작은 꽃밭 만들기","친구 한 명에게 좋은 점 하나 말해주기","게임에서 평소 안 쓰던 아이템 써보기","오늘의 아지트 추억 한 장 남기기","친구들과 3분 동안 말장난 대결","각자 좋아하는 게임 OST 하나 추천하기","마을에 새로운 별명 하나 지어보기"];
   showGame('<h3>🎯 오늘의 랜덤 미션</h3><div class="arcade-big-result">🎁</div><p id="mission-text" class="arcade-small-result">버튼을 눌러 미션을 선택하세요.</p><button class="arcade-action" id="draw-mission">미션 뽑기</button>');
   document.getElementById("draw-mission").addEventListener("click",()=>{document.getElementById("mission-text").textContent=missions[Math.floor(Math.random()*missions.length)];});
  }
 }));

});
