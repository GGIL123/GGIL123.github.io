import { DurableObject } from "cloudflare:workers";
const ALLOWED_ORIGIN="https://ggil123.github.io";
const STATS_END=new Date("2027-01-03T00:00:00+09:00").getTime();
const LOG_RETENTION=14*24*60*60*1000,MAX_LOGS=500;
function parseClient(ua){
 let device="기타 기기",os="알 수 없음",browser="알 수 없음";
 if(/iPhone/i.test(ua))device="iPhone";
 else if(/iPad/i.test(ua))device="iPad";
 else if(/Android/i.test(ua)){const model=ua.match(/Android[^;)]*;\s*([^;)]+?)(?:\s+Build|\))/i);device=model?model[1].trim().replace(/\s+Build.*$/i,""):"Android 기기";}
 else if(/Windows/i.test(ua))device="Windows PC";
 else if(/Macintosh|Mac OS X/i.test(ua))device="Mac";
 else if(/Linux/i.test(ua))device="Linux PC";
 if(/Android/i.test(ua))os="Android";
 else if(/iPhone|iPad|iPod/i.test(ua))os="iOS/iPadOS";
 else if(/Windows NT 10/i.test(ua))os="Windows 10/11";
 else if(/Windows/i.test(ua))os="Windows";
 else if(/Mac OS X/i.test(ua))os="macOS";
 else if(/Linux/i.test(ua))os="Linux";
 if(/SamsungBrowser/i.test(ua))browser="Samsung Internet";
 else if(/Edg\//i.test(ua))browser="Edge";
 else if(/Firefox\//i.test(ua))browser="Firefox";
 else if(/Chrome\//i.test(ua))browser="Chrome";
 else if(/Safari\//i.test(ua))browser="Safari";
 return {device,os,browser};
}
const ADMIN_HTML=String.raw`<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>관리자 기록</title>
<style>
*{box-sizing:border-box}
body{margin:0;padding:22px;background:#0b1028;color:#f4f6ff;font:14px system-ui}
main{max-width:900px;margin:auto}
section{margin:18px 0;padding:16px;border:1px solid #384365;border-radius:14px;background:#121a38}
input,button{padding:12px;border-radius:10px;border:1px solid #657098;background:#182144;color:white}
input{width:min(100%,420px)}
button{cursor:pointer}
.entry{padding:12px 0;border-bottom:1px solid #303a5b;overflow-wrap:anywhere}
.ip{color:#ffd995;font-weight:bold}
small{color:#aeb9d8}
</style>
<main>
<h1>🔒 새해 사이트 관리자 기록</h1>
<p>접속 IP 및 채팅 기록은 관리자만 볼 수 있으며 최대 14일 보관됩니다.</p>
<section>
<input id="token" type="password" placeholder="관리자 토큰">
<button id="load">기록 불러오기</button>
<p id="status"></p>
</section>
<section>
<h2>최근 접속 기록</h2>
<div id="connections">인증 후 표시됩니다.</div>
</section>
<section>
<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
<h2>최근 채팅 기록</h2>
<button id="clear-chat" style="background:#7d293e;border-color:#c65a70">전체 채팅 초기화</button>
</div>
<p><small>개별 삭제는 각 메시지 오른쪽 버튼에서 할 수 있습니다.</small></p>
<div id="messages">인증 후 표시됩니다.</div>
</section>
<section><h2>최근 미니게임 기록 · 관리자 전용 IP</h2><p><small>닉네임, 점수, 충돌 키워드, IP가 표시됩니다. IP는 최대 14일 보관됩니다.</small></p><div id="games">인증 후 표시됩니다.</div></section>
<section><h2>🎬 2027 새해 컷씬 미리보기</h2><p><small>실제 새해 이벤트와 별도로 미리보기 화면을 엽니다.</small></p><button id="preview-cutscene">30초 컷씬 미리보기</button></section>
<div id="cutscene-preview-modal" style="display:none;position:fixed;inset:0;z-index:9999;background:#050817ed;padding:3vh 3vw;align-items:center;justify-content:center"><div style="width:min(100%,1000px);height:94vh;background:#101831;border:1px solid #657098;border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:center"><b>2027 새해 컷씬 미리보기</b><button id="close-cutscene-preview">닫기</button></div><iframe id="cutscene-preview-frame" title="2027 새해 컷씬 미리보기" style="border:0;border-radius:8px;background:#000;flex:1;width:100%"></iframe></div></div>
<script>
const $=id=>document.getElementById(id);

const previewModal=$('cutscene-preview-modal'),previewFrame=$('cutscene-preview-frame'),previewButton=$('preview-cutscene'),closePreview=$('close-cutscene-preview');
if(previewModal&&previewFrame&&previewButton&&closePreview){
 previewButton.onclick=()=>{
  previewModal.style.display='flex';
  previewFrame.src='https://ggil123.github.io/newyear/?cutscene=preview&v='+Date.now();
 };
 closePreview.onclick=()=>{
  previewModal.style.display='none';previewFrame.src='about:blank';
 };
 previewModal.addEventListener('click',event=>{
  if(event.target===previewModal){previewModal.style.display='none';previewFrame.src='about:blank';}
 });
}

function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function render(id,items,chat){
 const el=$(id);el.replaceChildren();
 if(!items.length){el.textContent='기록이 없습니다.';return;}
 for(const x of items){
  const d=document.createElement('div');d.className='entry';
  const info=x.client||{};
  const device=[info.device,info.os,info.browser].filter(Boolean).map(esc).join(' · ');
  d.innerHTML='<div class="ip">'+esc(x.ip)+'</div>'+(device?'<small>'+device+'</small>':'<small>기기 정보 없음</small>')+(chat?'<div><b>'+esc(x.nickname)+'</b>: '+esc(x.message)+'</div>':'')+'<small>'+esc(new Date(x.time).toLocaleString('ko-KR'))+'</small>';
  if(chat){
   const del=document.createElement('button');del.textContent='삭제';
   del.style.cssText='float:right;padding:6px 10px;background:#70283a;border-color:#b64d62';
   del.onclick=()=>deleteChat(x);d.append(del);
  }
  el.append(d);
 }
}
function renderGames(items){
 const el=$('games');el.replaceChildren();
 if(!items.length){el.textContent='게임 기록이 없습니다.';return;}
 [...items].reverse().forEach(x=>{
  const d=document.createElement('div');d.className='entry';
  const title=document.createElement('b');title.textContent=(x.nickname||'이름 없음')+' · '+Number(x.score||0).toLocaleString('ko-KR')+'점';
  const ip=document.createElement('div');ip.className='ip';ip.textContent='IP: '+(x.ip||'unavailable');
  const detail=document.createElement('small');detail.textContent='주의 키워드: '+(x.word||'-')+' · '+new Date(x.time).toLocaleString('ko-KR');
  const device=document.createElement('small');const info=x.client||{};device.textContent=[info.device,info.os,info.browser].filter(Boolean).join(' · ');
  d.append(title,ip,detail,document.createElement('br'),device);el.append(d);
 });
}
async function adminPost(path,body){
 const r=await fetch(path,{method:'POST',headers:{Authorization:'Bearer '+$('token').value,'Content-Type':'application/json'},body:JSON.stringify(body||{})});
 if(!r.ok)throw Error(r.status===401?'토큰이 올바르지 않습니다.':'요청 실패 '+r.status);
 return r.json();
}
async function deleteChat(x){
 if(!confirm('이 채팅을 삭제할까요?'))return;
 try{await adminPost('/admin/chat/delete',{id:x.id,time:x.time,nickname:x.nickname,message:x.message});$('status').textContent='채팅 삭제 완료';$('load').click();}
 catch(e){$('status').textContent=e.message;}
}
$('load').onclick=async()=>{
 $('status').textContent='불러오는 중…';
 try{
  const r=await fetch('/admin/logs',{headers:{Authorization:'Bearer '+$('token').value}});
  if(!r.ok)throw Error(r.status===401?'토큰이 올바르지 않습니다.':'요청 실패 '+r.status);
  const d=await r.json();render('connections',d.connections||[],false);render('messages',d.messages||[],true);renderGames(d.games||[]);
  $('status').textContent='불러오기 완료';
 }catch(e){$('status').textContent=e.message;}
};
$('clear-chat').onclick=async()=>{
 if(!confirm('공개 채팅 내역과 관리자 채팅 기록을 모두 삭제할까요? 이 작업은 되돌릴 수 없습니다.'))return;
 try{await adminPost('/admin/chat/clear');$('status').textContent='채팅 전체 초기화 완료';$('load').click();}
 catch(e){$('status').textContent=e.message;}
};
</script>
</main>
</html>`;
export default { async fetch(request,env) {
 const url=new URL(request.url);
 if(url.pathname==="/health") return Response.json({ok:true,service:"newyear-presence-chat-stats"});
 if(url.pathname==="/admin") return new Response(ADMIN_HTML,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}});
 if(url.pathname==="/game/ranking"||url.pathname==="/game/score"){
  const origin=request.headers.get("Origin");
  const cors={"Access-Control-Allow-Origin":ALLOWED_ORIGIN,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"};
  if(origin!==ALLOWED_ORIGIN)return new Response("Forbidden origin",{status:403});
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:{...cors,"Access-Control-Max-Age":"86400"}});
  if(url.pathname==="/game/ranking"&&request.method!=="GET")return new Response("Method not allowed",{status:405,headers:cors});
  if(url.pathname==="/game/score"&&request.method!=="POST")return new Response("Method not allowed",{status:405,headers:cors});
  const id=env.PRESENCE.idFromName("newyear-global");
  const headers={"content-type":"application/json","x-client-ip":request.headers.get("CF-Connecting-IP")||"unavailable","x-client-ua":request.headers.get("User-Agent")||""};
  const init={method:request.method,headers};
  if(request.method==="POST")init.body=await request.text();
  const response=await env.PRESENCE.get(id).fetch(new Request("https://internal"+url.pathname,init));
  return new Response(await response.text(),{status:response.status,headers:{...Object.fromEntries(response.headers),...cors}});
 }
 if(["/admin/logs","/admin/chat/delete","/admin/chat/clear"].includes(url.pathname)) {
  const expected=env.ADMIN_TOKEN,supplied=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
  if(!expected||!supplied||supplied!==expected) return new Response("Unauthorized",{status:401});
  if(url.pathname==="/admin/logs"&&request.method!=="GET") return new Response("Method not allowed",{status:405});
  if(url.pathname!=="/admin/logs"&&request.method!=="POST") return new Response("Method not allowed",{status:405});
  const id=env.PRESENCE.idFromName("newyear-global");
  const body=url.pathname==="/admin/logs"?undefined:await request.text();
  return env.PRESENCE.get(id).fetch(new Request("https://internal"+url.pathname,{method:request.method,headers:{"content-type":"application/json"},body}));
 }
 if(url.pathname!=="/ws"&&url.pathname!=="/chat") return new Response("Not found",{status:404});
 if(request.headers.get("Upgrade")!=="websocket") return new Response("WebSocket upgrade required",{status:426});
 const origin=request.headers.get("Origin");
 if(origin&&origin!==ALLOWED_ORIGIN) return new Response("Forbidden origin",{status:403});
 const id=env.PRESENCE.idFromName("newyear-global");
 return env.PRESENCE.get(id).fetch(request);
}};
export class PresenceRoom extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.lastSent=new WeakMap();this.lastGameSubmit=new Map();}
 async fetch(request){
  const url=new URL(request.url);
  if(url.pathname==="/admin/logs"){
   await this.pruneLogs();
   return Response.json({connections:(await this.ctx.storage.get("connectionLogs"))||[],messages:(await this.ctx.storage.get("chatAudit"))||[],games:(await this.ctx.storage.get("gameAudit"))||[]},{headers:{"cache-control":"no-store"}});
  }
  if(url.pathname==="/game/ranking"&&request.method==="GET"){
   const scores=(await this.ctx.storage.get("gameLeaderboard"))||[];
   return Response.json({ranking:scores.slice(0,10).map(({nickname,score,word,time})=>({nickname,score,word,time}))},{headers:{"cache-control":"no-store"}});
  }
  if(url.pathname==="/game/score"&&request.method==="POST"){
   let data;try{data=await request.json();}catch{return new Response("Bad request",{status:400});}
   const nickname=String(data.nickname||"").replace(/[<>]/g,"").split("").filter(c=>c.charCodeAt(0)>=32).join("").trim();
   if(!nickname||Array.from(nickname).length>16)return new Response("Invalid nickname",{status:400});
   const durationMs=Math.max(0,Math.min(3600000,Math.floor(Number(data.durationMs)||0)));
   const requestedScore=Math.max(0,Math.min(100000,Math.floor(Number(data.score)||0)));
   const score=Math.min(requestedScore,Math.ceil(durationMs/100)+10);
   const allowedWords=["좌절","포기","불안","방심","유혹","비교","조급함","후회","흔들림","두려움","망설임","집중력"];
   const word=allowedWords.includes(data.word)?data.word:"방심";
   const ip=request.headers.get("x-client-ip")||"unavailable",now=Date.now();
   const lastSubmit=this.lastGameSubmit.get(ip)||0;
   if(now-lastSubmit<3000)return new Response("Too many submissions",{status:429});
   this.lastGameSubmit.set(ip,now);
   for(const [key,value] of this.lastGameSubmit)if(now-value>60*1000)this.lastGameSubmit.delete(key);
   const client=parseClient(request.headers.get("x-client-ua")||"");
   const audit=(await this.ctx.storage.get("gameAudit"))||[];
   audit.push({id:crypto.randomUUID(),nickname,score,word,durationMs,ip,client,time:now});
   await this.ctx.storage.put("gameAudit",audit.slice(-MAX_LOGS));
   const leaderboard=(await this.ctx.storage.get("gameLeaderboard"))||[];
   const key=nickname.toLocaleLowerCase("ko-KR");
   const index=leaderboard.findIndex(x=>x.nickname.toLocaleLowerCase("ko-KR")===key);
   const record={nickname,score,word,time:now};
   if(index<0)leaderboard.push(record);
   else if(score>leaderboard[index].score)leaderboard[index]=record;
   leaderboard.sort((a,b)=>b.score-a.score||a.time-b.time);
   await this.ctx.storage.put("gameLeaderboard",leaderboard.slice(0,100));
   await this.pruneLogs();
   return Response.json({ok:true,ranking:leaderboard.slice(0,10).map(({nickname,score,word,time})=>({nickname,score,word,time}))});
  }
  if(url.pathname==="/admin/chat/clear"&&request.method==="POST"){
   await this.ctx.storage.put("chatMessages",[]);
   await this.ctx.storage.put("chatAudit",[]);
   const payload=JSON.stringify({type:"chat:clear"});
   for(const socket of this.ctx.getWebSockets()){try{socket.send(payload);}catch{}}
   return Response.json({ok:true});
  }
  if(url.pathname==="/admin/chat/delete"&&request.method==="POST"){
   let target;try{target=await request.json();}catch{return new Response("Bad request",{status:400});}
   const messages=(await this.ctx.storage.get("chatMessages"))||[];
   const audit=(await this.ctx.storage.get("chatAudit"))||[];
   const matches=x=>target.id?x.id===target.id:(x.time===target.time&&x.nickname===target.nickname&&x.message===target.message);
   await this.ctx.storage.put("chatMessages",messages.filter(x=>!matches(x)));
   await this.ctx.storage.put("chatAudit",audit.filter(x=>!matches(x)));
   const payload=JSON.stringify({type:"chat:delete",id:target.id,time:target.time,nickname:target.nickname,message:target.message});
   for(const socket of this.ctx.getWebSockets()){try{socket.send(payload);}catch{}}
   return Response.json({ok:true});
  }
  const pair=new WebSocketPair(),[client,server]=Object.values(pair),now=Date.now();
  const ip=request.headers.get("CF-Connecting-IP")||"unavailable";
  const clientInfo=parseClient(request.headers.get("User-Agent")||"");
  server.serializeAttachment({ip,client:clientInfo,connectedAt:now});this.ctx.acceptWebSocket(server);
  const connections=(await this.ctx.storage.get("connectionLogs"))||[];
  connections.push({ip,client:clientInfo,time:now});await this.ctx.storage.put("connectionLogs",connections.slice(-MAX_LOGS));await this.pruneLogs();
  const history=await this.ctx.storage.get("chatMessages")||[],stats=await this.getStats();
  if(now<STATS_END){stats.totalVisits+=1;stats.maxConcurrent=Math.max(stats.maxConcurrent,this.ctx.getWebSockets().length);await this.ctx.storage.put("siteStats",stats);}
  server.send(JSON.stringify({type:"history",messages:history}));server.send(JSON.stringify({type:"stats",stats}));
  this.broadcastCount();await this.broadcastStats();return new Response(null,{status:101,webSocket:client});
 }
 async webSocketMessage(ws,message){
  if(typeof message!=="string"||message.length>1200)return;
  let data;try{data=JSON.parse(message);}catch{return;}
  if(data.type==="ping"){try{ws.send(JSON.stringify({type:"pong",at:Date.now()}));}catch{}return;}
  if(data.type!=="chat")return;
  const now=Date.now(),last=this.lastSent.get(ws)||0;
  if(now-last<1800){try{ws.send(JSON.stringify({type:"error",message:"메시지는 잠시 후 다시 보낼 수 있어요."}));}catch{}return;}
  const nickname=String(data.nickname||"익명").trim().replace(/[<>]/g,"").slice(0,16)||"익명";
  const messageText=String(data.message||"").trim().slice(0,300);if(!messageText)return;
  this.lastSent.set(ws,now);const attachment=ws.deserializeAttachment()||{},ip=attachment.ip||"unavailable",client=attachment.client||{};
  const item={id:crypto.randomUUID(),nickname,message:messageText,time:now};
  const audit=(await this.ctx.storage.get("chatAudit"))||[];audit.push({id:item.id,ip,client,nickname,message:messageText,time:now});
  await this.ctx.storage.put("chatAudit",audit.slice(-MAX_LOGS));
  const stats=await this.getStats();if(now<STATS_END){stats.totalMessages+=1;await this.ctx.storage.put("siteStats",stats);}
  const history=await this.ctx.storage.get("chatMessages")||[];history.push(item);await this.ctx.storage.put("chatMessages",history.slice(-60));
  const payload=JSON.stringify({type:"chat",message:item});for(const socket of this.ctx.getWebSockets()){try{socket.send(payload);}catch{}}
  await this.pruneLogs();await this.broadcastStats();
 }
 async pruneLogs(){
  const cutoff=Date.now()-LOG_RETENTION;
  const c=(await this.ctx.storage.get("connectionLogs"))||[],m=(await this.ctx.storage.get("chatAudit"))||[];
  await this.ctx.storage.put("connectionLogs",c.filter(x=>x.time>=cutoff).slice(-MAX_LOGS));
  await this.ctx.storage.put("chatAudit",m.filter(x=>x.time>=cutoff).slice(-MAX_LOGS));
  const g=(await this.ctx.storage.get("gameAudit"))||[];
  await this.ctx.storage.put("gameAudit",g.filter(x=>x.time>=cutoff).slice(-MAX_LOGS));
 }
 async getStats(){return await this.ctx.storage.get("siteStats")||{totalVisits:0,maxConcurrent:0,totalMessages:0};}
 async broadcastStats(){const stats=await this.getStats(),payload=JSON.stringify({type:"stats",stats});for(const s of this.ctx.getWebSockets()){try{s.send(payload);}catch{}}}
 webSocketClose(){this.broadcastCount();}
 webSocketError(ws){try{ws.close();}catch{}this.broadcastCount();}
 broadcastCount(){const sockets=this.ctx.getWebSockets(),payload=JSON.stringify({type:"count",count:sockets.length});for(const s of sockets){try{s.send(payload);}catch{}}}
}