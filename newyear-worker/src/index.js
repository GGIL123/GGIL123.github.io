import { DurableObject } from "cloudflare:workers";

const ALLOWED_ORIGIN = "https://ggil123.github.io";
const STATS_END = new Date("2027-01-03T00:00:00+09:00").getTime();

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health") return Response.json({ ok: true, service: "newyear-presence-chat-stats" });
    if (url.pathname !== "/ws" && url.pathname !== "/chat") return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade") !== "websocket") return new Response("WebSocket upgrade required", { status: 426 });
    const origin = request.headers.get("Origin");
    if (origin && origin !== ALLOWED_ORIGIN) return new Response("Forbidden origin", { status: 403 });
    const id = env.PRESENCE.idFromName("newyear-global");
    return env.PRESENCE.get(id).fetch(request);
  }
};

export class PresenceRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.lastSent = new WeakMap();
  }

  async fetch(request) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const history = await this.ctx.storage.get("chatMessages") || [];
    const stats = await this.getStats();
    if (Date.now() < STATS_END) {
      stats.totalVisits += 1;
      stats.maxConcurrent = Math.max(stats.maxConcurrent, this.ctx.getWebSockets().length);
      await this.ctx.storage.put("siteStats", stats);
    }
    server.send(JSON.stringify({ type: "history", messages: history }));
    server.send(JSON.stringify({ type: "stats", stats }));
    this.broadcastCount();
    await this.broadcastStats();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== "string" || message.length > 1200) return;
    let data;
    try { data = JSON.parse(message); } catch { return; }
    if (data.type === "ping") {
      try { ws.send(JSON.stringify({ type: "pong", at: Date.now() })); } catch {}
      return;
    }
    if (data.type !== "chat") return;
    const now = Date.now();
    const last = this.lastSent.get(ws) || 0;
    if (now - last < 1800) {
      try { ws.send(JSON.stringify({ type: "error", message: "메시지는 잠시 후 다시 보낼 수 있어요." })); } catch {}
      return;
    }
    const nickname = String(data.nickname || "익명").trim().replace(/[<>]/g, "").slice(0, 16) || "익명";
    const messageText = String(data.message || "").trim().slice(0, 300);
    if (!messageText) return;
    this.lastSent.set(ws, now);
    const item = { nickname, message: messageText, time: now };
    const stats = await this.getStats();
    if (Date.now() < STATS_END) {
      stats.totalMessages += 1;
      await this.ctx.storage.put("siteStats", stats);
    }
    const history = await this.ctx.storage.get("chatMessages") || [];
    history.push(item);
    const recent = history.slice(-60);
    await this.ctx.storage.put("chatMessages", recent);
    const payload = JSON.stringify({ type: "chat", message: item });
    for (const socket of this.ctx.getWebSockets()) {
      try { socket.send(payload); } catch {}
    }
    await this.broadcastStats();
  }

  async getStats() {
    return await this.ctx.storage.get("siteStats") || {
      totalVisits: 0,
      maxConcurrent: 0,
      totalMessages: 0
    };
  }

  async broadcastStats() {
    const stats = await this.getStats();
    const payload = JSON.stringify({ type: "stats", stats });
    for (const socket of this.ctx.getWebSockets()) {
      try { socket.send(payload); } catch {}
    }
  }

  webSocketClose() { this.broadcastCount(); }
  webSocketError(ws) {
    try { ws.close(); } catch {}
    this.broadcastCount();
  }

  broadcastCount() {
    const sockets = this.ctx.getWebSockets();
    const payload = JSON.stringify({ type: "count", count: sockets.length });
    for (const socket of sockets) {
      try { socket.send(payload); } catch {}
    }
  }
}
