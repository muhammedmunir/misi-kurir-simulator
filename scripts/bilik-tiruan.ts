import { randomUUID } from "node:crypto";
import { type ServerResponse, createServer } from "node:http";
import { RoomHost } from "@/bersama/room-host";
import { type ErrorCode, hashSecret, parseClientMessage } from "@/online/protocol";
import { makeRoomCode, normaliseRoomCode } from "@/online/room-code";
import type { Outbound } from "@/online/room-core";
import { WebSocket, WebSocketServer } from "ws";

// Pelayan dev sahaja: tiada storan kekal atau sekatan origin produksi.
type Room = { core: RoomHost; sockets: Map<string, WebSocket>; sweepTimer?: ReturnType<typeof setTimeout> };
const rooms = new Map<string, Room>();
const websocket = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });

function json(response: ServerResponse, status: number, body: object) {
  response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

const server = createServer((request, response) => {
  const path = request.url?.split("?", 1)[0];
  response.setHeader("Access-Control-Allow-Origin", "*");
  if (request.method === "OPTIONS") {
    response
      .writeHead(204, {
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      })
      .end();
  } else if (request.method === "GET" && path === "/sihat") {
    json(response, 200, { ok: true });
  } else if (request.method === "POST" && path === "/bilik") {
    const now = Date.now();
    for (const [code, room] of rooms) {
      if (room.core.expired(now)) rooms.delete(code);
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = makeRoomCode(Math.random);
      if (rooms.has(code)) continue;
      rooms.set(code, { core: new RoomHost(code, now), sockets: new Map() });
      json(response, 201, { code });
      return;
    }
    response.writeHead(503).end();
  } else {
    response.writeHead(404).end();
  }
});

function reject(ws: WebSocket, code: ErrorCode) {
  ws.send(JSON.stringify({ t: "err", code }));
  ws.close(1008, code);
}

function connect(ws: WebSocket, room: Room) {
  const { core, sockets } = room;
  const id = randomUUID();
  sockets.set(id, ws);

  function dispatch(out: Outbound[], close: string[] = []) {
    for (const { to, msg } of out) {
      const data = JSON.stringify(msg);
      for (const peerId of to) {
        const peer = sockets.get(peerId);
        if (peer?.readyState === WebSocket.OPEN) peer.send(data);
      }
    }
    for (const peerId of close) sockets.get(peerId)?.close(1008);
  }

  function scheduleSweep() {
    clearTimeout(room.sweepTimer);
    const next = core
      .awaySnapshot()
      .reduce((earliest, [, until]) => Math.min(earliest, until), Number.POSITIVE_INFINITY);
    if (!Number.isFinite(next)) return;
    room.sweepTimer = setTimeout(
      () => {
        dispatch(core.sweep(Date.now()));
        scheduleSweep();
      },
      Math.max(0, next - Date.now()),
    );
    room.sweepTimer.unref();
  }

  ws.on("message", async (data, isBinary) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    const now = Date.now();
    if (core.expired(now)) return reject(ws, "bilik-tiada");
    if (!core.allow(id, now)) return reject(ws, "kadar");
    const msg = parseClientMessage(!isBinary && Buffer.isBuffer(data) ? data.toString("utf8") : null);
    if (!msg) return reject(ws, "mesej");
    if (msg.t === "pos") {
      if (!core.hasSocket(id)) return reject(ws, "mesej");
      dispatch(core.pos(id, msg, now));
      return;
    }
    if (msg.t === "act") {
      const result = core.act(id, msg, now);
      if (!result) return reject(ws, "mesej");
      dispatch(result.out);
      return;
    }
    try {
      const hash = await hashSecret(msg.secret);
      if (ws.readyState !== WebSocket.OPEN) return;
      if (core.expired(Date.now())) return reject(ws, "bilik-tiada");
      const result = core.hello(id, msg, hash, Date.now());
      dispatch(result.out, result.close);
      if (result.ok) scheduleSweep();
    } catch {
      ws.close(1011, "mesej");
    }
  });
  ws.on("close", (code) => {
    sockets.delete(id);
    dispatch(core.leave(id, Date.now(), code !== 1000));
    scheduleSweep();
  });
  ws.on("error", () => ws.terminate());
}

server.on("upgrade", (request, socket, head) => {
  const path = request.url?.split("?", 1)[0] ?? "";
  const match = /^\/bilik\/([^/]+)$/.exec(path);
  const code = match && normaliseRoomCode(match[1]);
  if (!code) {
    socket.end(
      `HTTP/1.1 ${match ? "400 Bad Request" : "404 Not Found"}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
    );
    return;
  }
  websocket.handleUpgrade(request, socket, head, (ws) => {
    const room = rooms.get(code);
    if (room && !room.core.expired(Date.now())) {
      connect(ws, room);
    } else {
      // Seperti Worker, tunggu mesej pertama supaya klien sudah menerima naik taraf 101.
      ws.once("message", () => reject(ws, "bilik-tiada"));
      ws.on("error", () => ws.terminate());
    }
  });
});

server.listen(8787, "127.0.0.1");
