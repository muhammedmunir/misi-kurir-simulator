import { pulihkan } from "@/bersama/urus-kekal";
import { createLimiter } from "@/online/limiter";
import { makeRoomCode, normaliseRoomCode } from "@/online/room-code";
import type { Bilik } from "./bilik";

import { type Pemain, storPemain } from "./pemain";
import { type Senarai, senaraiAwam } from "./senarai";

export { Bilik } from "./bilik";
export { Pemain } from "./pemain";
export { Senarai } from "./senarai";

type Env = {
  BILIK: DurableObjectNamespace<Bilik>;
  PEMAIN: DurableObjectNamespace<Pemain>;
  SENARAI: DurableObjectNamespace<Senarai>;
  ALLOWED_ORIGINS: string;
  DEV_ORIGINS?: string;
  IP_LIMITS?: string;
};
const HOUR_MS = 60 * 60 * 1000;
const creations = createLimiter({ limit: 5, windowMs: HOUR_MS });
const wrongCodes = createLimiter({ limit: 20, windowMs: HOUR_MS });
const entries = createLimiter({ limit: 60, windowMs: HOUR_MS });
const recoveries = createLimiter({ limit: 10, windowMs: HOUR_MS });

function allowedOrigin(origin: string, env: Env): boolean {
  if (!origin) return false;
  if (env.ALLOWED_ORIGINS.split(",").some((entry) => entry.trim() === origin)) return true;
  if (env.DEV_ORIGINS !== "1") return false;
  try {
    const url = new URL(origin);
    return (
      url.protocol === "http:" &&
      url.origin === origin &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1" || /^(10\.|192\.168\.)[\d.]+$/.test(url.hostname))
    );
  } catch {
    return false;
  }
}

function random(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (request.method === "GET" && pathname === "/sihat") return Response.json({ ok: true });
    const origin = request.headers.get("Origin") ?? "";
    if (!allowedOrigin(origin, env)) return new Response(null, { status: 403 });
    const headers = {
      "Access-Control-Allow-Origin": origin,
      Vary: "Origin",
    };
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          ...headers,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    }
    const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const limited = env.DEV_ORIGINS !== "1" || env.IP_LIMITS !== "0";
    const lookup = (code: string) => env.BILIK.get(env.BILIK.idFromName(code));
    if (request.method === "POST" && pathname === "/bilik") {
      if (limited && !creations.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
      for (let i = 0; i < 5; i++) {
        const code = makeRoomCode(random);
        if (await lookup(code).init(code)) return Response.json({ code }, { status: 201, headers });
      }
      return new Response(null, { status: 503, headers });
    }
    if (request.method === "POST" && pathname === "/awam") {
      if (limited && !entries.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
      const senarai = senaraiAwam(env);
      for (let i = 0; i < 5; i++) {
        const sedia = await senarai.pilih();
        if (!sedia) break;
        if (await lookup(sedia).exists()) return Response.json({ code: sedia }, { status: 200, headers });
        await senarai.buang(sedia);
      }
      for (let i = 0; i < 5; i++) {
        const code = makeRoomCode(random);
        if (!(await lookup(code).init(code, true))) continue;
        await senarai.tambah(code);
        return Response.json({ code }, { status: 201, headers });
      }
      return new Response(null, { status: 503, headers });
    }
    if (request.method === "POST" && pathname === "/pemain/pulih") {
      if (limited && !recoveries.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
      const hasil = await pulihkan(storPemain(env.PEMAIN), await request.text());
      return hasil
        ? Response.json(hasil, { status: 200, headers })
        : Response.json({ code: "kod-salah" }, { status: 404, headers });
    }
    const match = /^\/bilik\/([^/]+)$/.exec(pathname);
    if (request.method === "GET" && match && request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const code = normaliseRoomCode(match[1]);
      if (!code) return new Response(null, { status: 400, headers });
      const room = lookup(code);
      const exists = await room.exists();
      if (limited && !exists && !wrongCodes.hit(ip, Date.now())) return new Response(null, { status: 429, headers });
      return room.fetch(request);
    }
    return new Response(null, { status: 404, headers });
  },
} satisfies ExportedHandler<Env>;
