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
const ADMIN_HTML="<!doctype html><html lang=\"ko\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>관리자 기록</title><style>*{box-sizing:border-box}body{margin:0;padding:22px;background:#0b1028;color:#f4f6ff;font:14px system-ui}main{max-width:900px;margin:auto}section{margin:18px 0;padding:16px;border:1px solid #384365;border-radius:14px;background:#121a38}input,button{padding:12px;border-radius:10px;border:1px solid #657098;background:#182144;color:white}input{width:min(100%,420px)}.entry{padding:12px 0;border-bottom:1px solid #303a5b;overflow-wrap:anywhere}.ip{color:#ffd995;font-weight:bold}small{color:#aeb9d8}</style><main><h1>🔒 새해 사이트 관리자 기록</h1><p>접속 IP 및 채팅 기록은 관리자만 볼 수 있으며 최대 14일 보관됩니다.</p><section><input id=\"token\" type=\"password\" placeholder=\"관리자 토큰\"><button id=\"load\">기록 불러오기</button><p id=\"status\"></p></section><section><h2>최근 접속 기록</h2><div id=\"connections\">인증 후 표시됩니다.</div></section><section><h2>최근 채팅 기록</h2><div id=\"messages\">인증 후 표시됩니다.</div></section><script>\nconst $=id=>document.getElementById(id);function esc(v){return String(v??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]));}\nfunction render(id,items,chat){const el=$(id);el.replaceChildren();if(!items.length){el.textContent='기록이 없습니다.';return;}for(const x of items){const d=document.createElement('div');d.className='entry';const info=x.client||{};const device=[info.device,info.os,info.browser].filter(Boolean).map(esc).join(' · ');d.innerHTML='<div class=\"ip\">'+esc(x.ip)+'</div>'+(device?'<small>'+device+'</small>':'<small>기기 정보 없음</small>')+(chat?'<div><b>'+esc(x.nickname)+'</b>: '+esc(x.message)+'</div>':'')+'<small>'+esc(new Date(x.time).toLocaleString('ko-KR'))+'</small>';el.append(d);}}\n$('load').onclick=async()=>{ $('status').textContent='불러오는 중…';try{const r=await fetch('/admin/logs',{headers:{Authorization:'Bearer '+$('token').value}});if(!r.ok)throw Error(r.status===401?'토큰이 올바르지 않습니다.':'요청 실패 '+r.status);const d=await r.json();render('connections',d.connections||[],false);render('messages',d.messages||[],true);$('status').textContent='불러오기 완료';}catch(e){$('status').textContent=e.message;}};\n</script></main></html>";
export default { async fetch(request,env) {
 const url=new URL(request.url);
 if(url.pathname==="/health") return Response.json({ok:true,service:"newyear-presence-chat-stats"});
 if(url.pathname==="/admin") return new Response(ADMIN_HTML,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}});
 if(url.pathname==="/admin/logs") {
  if(request.method!=="GET") return new Response("Method not allowed",{status:405});
  const expected=env.ADMIN_TOKEN,supplied=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
  if(!expected||!supplied||supplied!==expected) return new Response("Unauthorized",{status:401});
  const id=env.PRESENCE.idFromName("newyear-global");
  return env.PRESENCE.get(id).fetch(new Request("https://internal/admin/logs"));
 }
 if(url.pathname!=="/ws"&&url.pathname!=="/chat") return new Response("Not found",{status:404});
 if(request.headers.get("Upgrade")!=="websocket") return new Response("WebSocket upgrade required",{status:426});
 const origin=request.headers.get("Origin");
 if(origin&&origin!==ALLOWED_ORIGIN) return new Response("Forbidden origin",{status:403});
 const id=env.PRESENCE.idFromName("newyear-global");
 return env.PRESENCE.get(id).fetch(request);
}};
export class PresenceRoom extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.lastSent=new WeakMap();}
 async fetch(request){
  const url=new URL(request.url);
  if(url.pathname==="/admin/logs"){
   await this.pruneLogs();
   return Response.json({connections:(await this.ctx.storage.get("connectionLogs"))||[],messages:(await this.ctx.storage.get("chatAudit"))||[]},{headers:{"cache-control":"no-store"}});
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
  const item={nickname,message:messageText,time:now};
  const audit=(await this.ctx.storage.get("chatAudit"))||[];audit.push({ip,client,nickname,message:messageText,time:now});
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
 }
 async getStats(){return await this.ctx.storage.get("siteStats")||{totalVisits:0,maxConcurrent:0,totalMessages:0};}
 async broadcastStats(){const stats=await this.getStats(),payload=JSON.stringify({type:"stats",stats});for(const s of this.ctx.getWebSockets()){try{s.send(payload);}catch{}}}
 webSocketClose(){this.broadcastCount();}
 webSocketError(ws){try{ws.close();}catch{}this.broadcastCount();}
 broadcastCount(){const sockets=this.ctx.getWebSockets(),payload=JSON.stringify({type:"count",count:sockets.length});for(const s of sockets){try{s.send(payload);}catch{}}}
}