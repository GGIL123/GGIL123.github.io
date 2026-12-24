import { DurableObject } from "cloudflare:workers";

const ALLOWED_ORIGIN = "https://ggil123.github.io";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return Response.json({ ok: true, service: "newyear-presence" });
    }

    if (url.pathname !== "/ws") {
      return new Response("Not found", { status: 404 });
    }

    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("WebSocket upgrade required", { status: 426 });
    }

    const origin = request.headers.get("Origin");
    if (origin && origin !== ALLOWED_ORIGIN) {
      return new Response("Forbidden origin", { status: 403 });
    }

    const id = env.PRESENCE.idFromName("newyear-global");
    return env.PRESENCE.get(id).fetch(request);
  }
};

export class PresenceRoom extends DurableObject {
  async fetch(request) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.ctx.acceptWebSocket(server);
    this.broadcastCount();

    return new Response(null, {
      status: 101,
      webSocket: client
    });
  }

  webSocketMessage(ws, message) {
    if (typeof message === "string") {
      try {
        const data = JSON.parse(message);
        if (data.type === "ping") {
          ws.send(JSON.stringify({ type: "pong", at: Date.now() }));
        }
      } catch {
        // Ignore malformed client messages.
      }
    }
    this.broadcastCount();
  }

  webSocketClose() {
    this.broadcastCount();
  }

  webSocketError(ws) {
    try { ws.close(); } catch {}
    this.broadcastCount();
  }

  broadcastCount() {
    const sockets = this.ctx.getWebSockets();
    const payload = JSON.stringify({
      type: "count",
      count: sockets.length
    });

    for (const socket of sockets) {
      try {
        socket.send(payload);
      } catch {
        // A closing socket is removed by the runtime.
      }
    }
  }
}
