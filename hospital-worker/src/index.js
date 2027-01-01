const ALLOWED_ORIGIN="https://ggil123.github.io";
const enc=new TextEncoder();
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8"}});}
function safeText(v,n){return String(v??"").trim().slice(0,n);}
function randomHex(n=16){return Array.from(crypto.getRandomValues(new Uint8Array(n))).map(x=>x.toString(16).padStart(2,"0")).join("");}
function toHex(v){return Array.from(new Uint8Array(v)).map(x=>x.toString(16).padStart(2,"0")).join("");}
function fromHex(s){const a=new Uint8Array(s.length/2);for(let i=0;i<a.length;i++)a[i]=parseInt(s.slice(i*2,i*2+2),16);return a;}
function b64u(bytes){let s="";for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");}
function unb64u(s){s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
function equal(a,b){if(a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a[i]^b[i];return n===0;}

export default{
 async fetch(request,env){
  const origin=request.headers.get("Origin")||"";
  const headers={"Access-Control-Allow-Origin":origin===ALLOWED_ORIGIN?origin:ALLOWED_ORIGIN,"Access-Control-Allow-Methods":"GET,POST,PUT,DELETE,OPTIONS","Access-Control-Allow-Headers":"Authorization,Content-Type","Access-Control-Max-Age":"86400","Vary":"Origin"};
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
  const id=env.HOSPITAL_STATE.idFromName("main");
  const response=await env.HOSPITAL_STATE.get(id).fetch(request);
  const out=new Headers(response.headers);for(const [k,v] of Object.entries(headers))out.set(k,v);
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers:out});
 }
};

export class HospitalState{
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.sql=ctx.storage.sql;this.ready=this.init();}
 async init(){
  this.sql.exec("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY,nickname TEXT NOT NULL COLLATE NOCASE UNIQUE,salt TEXT NOT NULL,pass_hash TEXT NOT NULL,created_at TEXT NOT NULL)");
  this.sql.exec("CREATE TABLE IF NOT EXISTS rooms (room_no INTEGER PRIMARY KEY,owner_id TEXT,owner_name TEXT,decor TEXT NOT NULL DEFAULT '[]',visitors TEXT NOT NULL DEFAULT 'open',updated_at TEXT)");
  this.sql.exec("CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT NOT NULL,body TEXT NOT NULL,created_at TEXT NOT NULL)");
  this.sql.exec("CREATE TABLE IF NOT EXISTS posts (id INTEGER PRIMARY KEY AUTOINCREMENT,user_id TEXT NOT NULL,nickname TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,created_at TEXT NOT NULL)");
  this.sql.exec("CREATE TABLE IF NOT EXISTS scores (id INTEGER PRIMARY KEY AUTOINCREMENT,game TEXT NOT NULL,user_id TEXT NOT NULL,nickname TEXT NOT NULL,score INTEGER NOT NULL,created_at TEXT NOT NULL)");
  for(let n=101;n<=117;n++)this.sql.exec("INSERT OR IGNORE INTO rooms(room_no,decor,visitors) VALUES(?,'[]','open')",n);
 }
 rows(q,...a){return Array.from(this.sql.exec(q,...a));}
 first(q,...a){return this.rows(q,...a)[0]||null;}
 async passwordHash(pass,salt){
  const key=await crypto.subtle.importKey("raw",enc.encode(pass),"PBKDF2",false,["deriveBits"]);
  return toHex(await crypto.subtle.deriveBits({name:"PBKDF2",salt:fromHex(salt),iterations:120000,hash:"SHA-256"},key,256));
 }
 async signature(value){
  if(!this.env.SESSION_SECRET)throw new Error("서버 SESSION_SECRET 설정이 필요합니다.");
  const key=await crypto.subtle.importKey("raw",enc.encode(this.env.SESSION_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return b64u(await crypto.subtle.sign("HMAC",key,enc.encode(value)));
 }
 async makeToken(data){const body=b64u(enc.encode(JSON.stringify(data)));return body+"."+await this.signature(body);}
 async auth(req){
  const h=req.headers.get("Authorization")||"",token=h.startsWith("Bearer ")?h.slice(7):"";
  const p=token.split(".");if(p.length!==2)return null;
  try{const sig=await this.signature(p[0]);if(!equal(enc.encode(sig),enc.encode(p[1])))return null;const data=JSON.parse(new TextDecoder().decode(unb64u(p[0])));if(!data.exp||data.exp<Date.now())return null;return data;}catch{return null;}
 }
 async requireUser(req,adminOnly=false){
  const user=await this.auth(req);if(!user)return{error:json({error:"로그인이 필요합니다."},401)};
  if(adminOnly&&user.role!=="admin")return{error:json({error:"관리자 권한이 필요합니다."},403)};
  return{user};
 }
 roomList(viewer){
  return this.rows("SELECT room_no,owner_id,owner_name,decor,visitors,updated_at FROM rooms ORDER BY room_no").map(r=>{
   let decor=[];try{decor=JSON.parse(r.decor||"[]");}catch{}
   const canSee=r.visitors!=="closed"||viewer?.id===r.owner_id||viewer?.role==="admin";
   return{room_no:r.room_no,owner_id:r.owner_id,owner_name:r.owner_name,decor:canSee?decor:[],visitors:r.visitors,updated_at:r.updated_at};
  });
 }
 async fetch(req){
  await this.ready;
  const url=new URL(req.url),path=url.pathname,method=req.method.toUpperCase();
  let body={};if(["POST","PUT","PATCH"].includes(method)){try{body=await req.json();}catch{}}
  if(path==="/api/health"&&method==="GET")return json({ok:true,service:"hospital-api",storage:"durable-object-sqlite"});
  if(path==="/api/register"&&method==="POST"){
   const nickname=safeText(body.nickname,16),password=String(body.password||"");
   if(!/^[\p{L}\p{N}_-]{2,16}$/u.test(nickname))return json({error:"닉네임은 한글·영문·숫자·밑줄·하이픈으로 2~16자여야 합니다."},400);
   if(password.length<6||password.length>64)return json({error:"비밀번호는 6~64자로 입력하세요."},400);
   if(this.first("SELECT id FROM users WHERE nickname=?",nickname))return json({error:"이미 사용 중인 닉네임입니다."},409);
   const id=crypto.randomUUID(),salt=randomHex(16),hash=await this.passwordHash(password,salt),now=new Date().toISOString();
   try{this.sql.exec("INSERT INTO users(id,nickname,salt,pass_hash,created_at) VALUES(?,?,?,?,?)",id,nickname,salt,hash,now);}catch{return json({error:"계정을 만들지 못했습니다. 닉네임을 확인하세요."},409);}
   const token=await this.makeToken({id,nickname,role:"user",exp:Date.now()+30*86400000});
   return json({token,user:{id,nickname,role:"user"}},201);
  }
  if(path==="/api/login"&&method==="POST"){
   const nickname=safeText(body.nickname,16),password=String(body.password||"");
   const row=this.first("SELECT id,nickname,salt,pass_hash FROM users WHERE nickname=?",nickname);
   if(!row)return json({error:"닉네임 또는 비밀번호가 올바르지 않습니다."},401);
   const hash=await this.passwordHash(password,row.salt);
   if(!equal(enc.encode(hash),enc.encode(row.pass_hash)))return json({error:"닉네임 또는 비밀번호가 올바르지 않습니다."},401);
   const token=await this.makeToken({id:row.id,nickname:row.nickname,role:"user",exp:Date.now()+30*86400000});
   return json({token,user:{id:row.id,nickname:row.nickname,role:"user"}});
  }
  if(path==="/api/admin/login"&&method==="POST"){
   if(!this.env.ADMIN_KEY)return json({error:"서버에 ADMIN_KEY Secret이 설정되지 않았습니다."},503);
   const supplied=String(body.key||"");
   if(!supplied||!equal(enc.encode(supplied),enc.encode(this.env.ADMIN_KEY)))return json({error:"관리자 키가 올바르지 않습니다."},401);
   const token=await this.makeToken({id:"admin",nickname:"관리자",role:"admin",exp:Date.now()+12*3600000});
   return json({token,user:{id:"admin",nickname:"관리자",role:"admin"}});
  }
  if(path==="/api/me"&&method==="GET"){
   const a=await this.requireUser(req);if(a.error)return a.error;
   return json({user:{id:a.user.id,nickname:a.user.nickname,role:a.user.role}});
  }
  if(path==="/api/bootstrap"&&method==="GET"){
   const viewer=await this.auth(req);
   return json({
    rooms:this.roomList(viewer),
    notices:this.rows("SELECT id,title,body,created_at FROM notices ORDER BY id DESC LIMIT 20"),
    posts:this.rows("SELECT id,nickname,title,body,created_at FROM posts ORDER BY id DESC LIMIT 30"),
    scores:this.rows("SELECT id,game,nickname,score,created_at FROM scores WHERE game='reaction' ORDER BY score ASC,id DESC LIMIT 30"),
    serverTime:new Date().toISOString()
   });
  }
  if(path==="/api/posts"&&method==="GET")return json({posts:this.rows("SELECT id,nickname,title,body,created_at FROM posts ORDER BY id DESC LIMIT 50")});
  if(path==="/api/posts"&&method==="POST"){
   const a=await this.requireUser(req);if(a.error)return a.error;
   const title=safeText(body.title,70),content=safeText(body.body,1200);if(!title||!content)return json({error:"제목과 내용을 입력하세요."},400);
   this.sql.exec("INSERT INTO posts(user_id,nickname,title,body,created_at) VALUES(?,?,?,?,?)",a.user.id,a.user.nickname,title,content,new Date().toISOString());
   return json({ok:true},201);
  }
  if(path==="/api/scores"&&method==="POST"){
   const a=await this.requireUser(req);if(a.error)return a.error;
   const game=body.game==="memory"?"memory":body.game==="reaction"?"reaction":"",score=Number(body.score);
   if(!game||!Number.isInteger(score)||score<1||score>60000)return json({error:"기록 값이 올바르지 않습니다."},400);
   this.sql.exec("INSERT INTO scores(game,user_id,nickname,score,created_at) VALUES(?,?,?,?,?)",game,a.user.id,a.user.nickname,score,new Date().toISOString());
   return json({ok:true},201);
  }
  if(path==="/api/rooms"&&method==="GET"){const viewer=await this.auth(req);return json({rooms:this.roomList(viewer)});}
  const claim=path.match(/^\/api\/rooms\/(10[1-9]|11[0-7])\/claim$/);
  if(claim&&method==="POST"){
   const a=await this.requireUser(req);if(a.error)return a.error;const no=Number(claim[1]);
   const existing=this.first("SELECT room_no FROM rooms WHERE owner_id=?",a.user.id);
   if(existing&&existing.room_no!==no)return json({error:"개인실은 한 계정당 하나만 등록할 수 있습니다."},409);
   const preset=[{id:"bed",x:25,y:66},{id:"desk",x:70,y:67},{id:"chair",x:72,y:84},{id:"plant",x:83,y:46},{id:"rug",x:49,y:78}];
   this.sql.exec("UPDATE rooms SET owner_id=?,owner_name=?,decor=?,visitors='open',updated_at=? WHERE room_no=? AND owner_id IS NULL",a.user.id,a.user.nickname,JSON.stringify(preset),new Date().toISOString(),no);
   const room=this.first("SELECT room_no,owner_id,owner_name FROM rooms WHERE room_no=?",no);
   if(!room)return json({error:"해당 방을 찾을 수 없습니다."},404);
   if(room.owner_id!==a.user.id)return json({error:"이미 다른 사용자가 등록한 방입니다."},409);
   return json({ok:true,room});
  }
  const roomEdit=path.match(/^\/api\/rooms\/(10[1-9]|11[0-7])$/);
  if(roomEdit&&method==="PUT"){
   const a=await this.requireUser(req);if(a.error)return a.error;const no=Number(roomEdit[1]);
   const room=this.first("SELECT room_no,owner_id FROM rooms WHERE room_no=?",no);
   if(!room)return json({error:"해당 방을 찾을 수 없습니다."},404);
   if(a.user.role!=="admin"&&room.owner_id!==a.user.id)return json({error:"방 소유자만 수정할 수 있습니다."},403);
   const allowed=new Set(["bed","desk","chair","sofa","plant","lamp","shelf","rug"]);
   const decor=Array.isArray(body.decor)?body.decor.slice(0,15).filter(x=>x&&allowed.has(x.id)).map(x=>({id:x.id,x:Math.max(7,Math.min(93,Number(x.x)||50)),y:Math.max(22,Math.min(94,Number(x.y)||55))})):[];
   const visitors=body.visitors==="closed"?"closed":"open";
   this.sql.exec("UPDATE rooms SET decor=?,visitors=?,updated_at=? WHERE room_no=?",JSON.stringify(decor),visitors,new Date().toISOString(),no);
   return json({ok:true});
  }
  if(path==="/api/admin/notices"&&method==="POST"){
   const a=await this.requireUser(req,true);if(a.error)return a.error;
   const title=safeText(body.title,70),content=safeText(body.body,500);if(!title||!content)return json({error:"공지 제목과 내용을 입력하세요."},400);
   this.sql.exec("INSERT INTO notices(title,body,created_at) VALUES(?,?,?)",title,content,new Date().toISOString());
   return json({ok:true},201);
  }
  const noticeDel=path.match(/^\/api\/admin\/notices\/(\d+)$/);
  if(noticeDel&&method==="DELETE"){
   const a=await this.requireUser(req,true);if(a.error)return a.error;
   this.sql.exec("DELETE FROM notices WHERE id=?",Number(noticeDel[1]));return json({ok:true});
  }
  const reset=path.match(/^\/api\/admin\/rooms\/(10[1-9]|11[0-7])\/reset$/);
  if(reset&&method==="POST"){
   const a=await this.requireUser(req,true);if(a.error)return a.error;
   this.sql.exec("UPDATE rooms SET owner_id=NULL,owner_name=NULL,decor='[]',visitors='open',updated_at=? WHERE room_no=?",new Date().toISOString(),Number(reset[1]));
   return json({ok:true});
  }
  const transfer=path.match(/^\/api\/admin\/rooms\/(10[1-9]|11[0-7])\/transfer$/);
  if(transfer&&method==="POST"){
   const a=await this.requireUser(req,true);if(a.error)return a.error;
   const nickname=safeText(body.nickname,16),target=this.first("SELECT id,nickname FROM users WHERE nickname=?",nickname);
   if(!target)return json({error:"해당 닉네임의 계정을 찾을 수 없습니다."},404);
   const other=this.first("SELECT room_no FROM rooms WHERE owner_id=? AND room_no<>?",target.id,Number(transfer[1]));
   if(other)return json({error:"해당 사용자는 이미 다른 방을 소유하고 있습니다."},409);
   this.sql.exec("UPDATE rooms SET owner_id=?,owner_name=?,updated_at=? WHERE room_no=?",target.id,target.nickname,new Date().toISOString(),Number(transfer[1]));
   return json({ok:true});
  }
  const postDel=path.match(/^\/api\/admin\/posts\/(\d+)$/);
  if(postDel&&method==="DELETE"){
   const a=await this.requireUser(req,true);if(a.error)return a.error;
   this.sql.exec("DELETE FROM posts WHERE id=?",Number(postDel[1]));return json({ok:true});
  }
  return json({error:"요청한 API를 찾을 수 없습니다."},404);
 }
}