document.addEventListener("DOMContentLoaded",()=>{
 const root=document.documentElement;
 let saved="dark";try{saved=localStorage.getItem("maeul-theme")||"dark"}catch{}
 const applyTheme=mode=>{const actual=mode==="system"?(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):mode;root.dataset.theme=actual;document.querySelectorAll('[name="theme"]').forEach(el=>el.checked=el.value===mode);};
 applyTheme(saved);
 document.querySelectorAll('[name="theme"]').forEach(el=>el.addEventListener("change",()=>{try{localStorage.setItem("maeul-theme",el.value)}catch{}applyTheme(el.value)}));
 const menu=document.querySelector(".menu-toggle"),nav=document.querySelector(".nav-links");
 if(menu&&nav){menu.addEventListener("click",()=>{const open=nav.classList.toggle("open");menu.setAttribute("aria-expanded",String(open));menu.textContent=open?"✕":"☰";});document.addEventListener("click",e=>{if(!nav.contains(e.target)&&!menu.contains(e.target)){nav.classList.remove("open");menu.setAttribute("aria-expanded","false");menu.textContent="☰";}});}
 const current=location.pathname.split("/").pop()||"index.html";
 document.querySelectorAll(".mobile-dock a").forEach(a=>{if(a.dataset.page===current)a.classList.add("active")});
 document.querySelectorAll("[data-copy]").forEach(btn=>btn.addEventListener("click",async()=>{const old=btn.textContent;try{await navigator.clipboard.writeText(btn.dataset.copy);btn.textContent="복사 완료 ✓";}catch{btn.textContent="길게 눌러 복사해 주세요";}setTimeout(()=>btn.textContent=old,2200);}));
 const progress=document.createElement("div");progress.id="reading-progress";document.body.append(progress);
 const top=document.createElement("button");top.id="back-top";top.type="button";top.setAttribute("aria-label","맨 위로");top.textContent="↑";document.body.append(top);
 const updateScroll=()=>{const max=document.documentElement.scrollHeight-innerHeight;progress.style.width=(max>0?scrollY/max*100:0)+"%";top.classList.toggle("visible",scrollY>400);};addEventListener("scroll",updateScroll,{passive:true});updateScroll();top.addEventListener("click",()=>scrollTo({top:0,behavior:"smooth"}));
 const search=document.querySelector("[data-search]");if(search){const items=[...document.querySelectorAll("[data-search-item]")];search.addEventListener("input",()=>{const q=search.value.trim().toLocaleLowerCase();let shown=0;items.forEach(item=>{const match=item.textContent.toLocaleLowerCase().includes(q);item.hidden=!match;if(match)shown++;});const empty=document.querySelector("[data-search-empty]");if(empty)empty.hidden=shown!==0;});}
 document.querySelectorAll("[data-filter]").forEach(btn=>btn.addEventListener("click",()=>{const filter=btn.dataset.filter;document.querySelectorAll("[data-filter]").forEach(b=>b.classList.toggle("selected",b===btn));document.querySelectorAll("[data-category]").forEach(item=>{item.hidden=filter!=="all"&&item.dataset.category!==filter;});}));
 document.querySelectorAll("[data-dismiss]").forEach(btn=>btn.addEventListener("click",()=>{const el=btn.closest(".announcement");if(el)el.remove();}));
});