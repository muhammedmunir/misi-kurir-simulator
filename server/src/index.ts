import { sambungGoogle } from "@/bersama/akaun-google";
import { SIMPANAN_MAKS } from "@/bersama/awan";
import { urusCabaran } from "@/bersama/cabaran";
import { akaunDaripadaToken, kunciGoogle } from "@/bersama/google";
import { urusGotong } from "@/bersama/gotong";
import { bacaDenyut } from "@/bersama/kiraan";
import { bacaMaklum, kunciPemilikSah } from "@/bersama/maklum-kekal";
import { bacaMintaPapan } from "@/bersama/papan";
import type { PadamPemain, RekodPemain } from "@/bersama/pemain-kekal";
import { BADAN_SUMBANGAN, bacaKod, bacaMintaKod, laluanSumbangan, samaLaluan } from "@/bersama/penyokong";
import type { IsiSandaran } from "@/bersama/sandaran";
import { bacaSimpananAwan, jawapanAkaun, padamkan, pulihkan, selaraskanSolo } from "@/bersama/urus-kekal";
import { createLimiter, kunciIp } from "@/online/limiter";
import { makeRoomCode, normaliseRoomCode } from "@/online/room-code";
import type { Bilik } from "./bilik";
import { halamanPemilik } from "./halaman-pemilik";
import { type Kiraan, storKiraan } from "./kiraan";
import { type Maklum, storMaklum } from "./maklum";
import { type PapanPendahulu, storCabaran, storGotong, storPapan } from "./papan";
import { type Pemain, bacaAwanPemain, padamPemain, pulihPemain, storGoogle, storPemain } from "./pemain";
import { type Penyokong, storPenyokong } from "./penyokong";
import { type Sandaran, storSandaran } from "./sandaran";
import { type Senarai, senaraiAwam } from "./senarai";

export { Bilik } from "./bilik";
export { Kiraan } from "./kiraan";
export { Maklum } from "./maklum";
export { PapanPendahulu } from "./papan";
export { Pemain } from "./pemain";
export { Penyokong } from "./penyokong";
export { Sandaran } from "./sandaran";
export { Senarai } from "./senarai";

type Env = {
  BILIK: DurableObjectNamespace<Bilik>;
  PEMAIN: DurableObjectNamespace<Pemain>;
  SENARAI: DurableObjectNamespace<Senarai>;
  MAKLUM: DurableObjectNamespace<Maklum>;
  PAPAN: DurableObjectNamespace<PapanPendahulu>;
  KIRAAN: DurableObjectNamespace<Kiraan>;
  SANDARAN: DurableObjectNamespace<Sandaran>;
  PENYOKONG: DurableObjectNamespace<Penyokong>;
  /** Rahsia Worker yang ditetapkan oleh pemilik; tanpanya maklum balas diterima tetapi tidak boleh dibaca. */
  KUNCI_PEMILIK?: string;
  /** ID klien OAuth yang didaftarkan oleh pemilik; tanpanya log masuk Google ditutup. */
  GOOGLE_CLIENT_ID?: string;
  ALLOWED_ORIGINS: string;
  DEV_ORIGINS?: string;
  IP_LIMITS?: string;
};
const HOUR_MS = 60 * 60 * 1000;
/** Log masuk Google (8 KB) ialah badan terbesar, kecuali penyelarasan yang membawa simpanan penuh. */
const BADAN_MAKS = 16 * 1024;
const BADAN_SELARAS = 4 * SIMPANAN_MAKS;
const creations = createLimiter({ limit: 5, windowMs: HOUR_MS });
const wrongCodes = createLimiter({ limit: 20, windowMs: HOUR_MS });
const entries = createLimiter({ limit: 60, windowMs: HOUR_MS });
const recoveries = createLimiter({ limit: 10, windowMs: HOUR_MS });
const feedbacks = createLimiter({ limit: 10, windowMs: HOUR_MS });
/** Satu denyut setiap lima minit; beberapa pemain boleh berkongsi satu alamat. */
const denyut = createLimiter({ limit: 240, windowMs: HOUR_MS });
const boards = createLimiter({ limit: 240, windowMs: HOUR_MS });
const syncs = createLimiter({ limit: 240, windowMs: HOUR_MS });
const logins = createLimiter({ limit: 20, windowMs: HOUR_MS });
const cariKunci = kunciGoogle((url) => fetch(url));
const deletions = createLimiter({ limit: 10, windowMs: HOUR_MS });
const sumbanganSalah = createLimiter({ limit: 20, windowMs: HOUR_MS });
const semakanKod = createLimiter({ limit: 60, windowMs: HOUR_MS });
const ownerKeys = createLimiter({ limit: 10, windowMs: HOUR_MS });
const ipDaripada = (request: Request) => kunciIp(request.headers.get("CF-Connecting-IP") ?? "unknown");

/** Padam rekod pemain bersama pautannya dan tempatnya pada papan pendahulu. */
const padamSemua =
  (env: Env): PadamPemain =>
  async (id, hash) => {
    const berjaya = await padamPemain(env.PEMAIN)(id, hash);
    if (berjaya) await storPapan(env).padam(id);
    return berjaya;
  };

/** Makluman SociaBuzz datang dari pelayan lain tanpa Origin; laluan rahsianya ialah bukti pengirim. */
async function sumbangan(request: Request, env: Env, pathname: string): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  if (!env.KUNCI_PEMILIK) return new Response(null, { status: 503, headers });
  const ip = ipDaripada(request);
  if (sumbanganSalah.penuh(ip, Date.now())) return new Response(null, { status: 429, headers });
  if (!samaLaluan(pathname, await laluanSumbangan(env.KUNCI_PEMILIK))) {
    sumbanganSalah.hit(ip, Date.now());
    return new Response(null, { status: 404, headers });
  }
  // Penghantar mungkin menyemak alamat dengan GET sebelum menyimpannya.
  if (request.method !== "POST") return Response.json({ ok: true }, { headers });
  const badan = await request.text();
  if (badan.length > BADAN_SUMBANGAN) return new Response(null, { status: 413, headers });
  await storPenyokong(env).maklum(badan);
  return Response.json({ ok: true }, { headers });
}

/** Laluan pemilik berada pada origin Worker sendiri, jadi ia tidak melalui senarai origin permainan. */
async function pemilik(request: Request, env: Env, pathname: string): Promise<Response> {
  if (request.method === "GET" && pathname === "/pemilik") return halamanPemilik();
  const headers = { "Cache-Control": "no-store" };
  if (!env.KUNCI_PEMILIK) return new Response(null, { status: 503, headers });
  // Had disemak sebelum kunci dinilai, supaya tekaan yang betul selepas had tetap ditolak.
  const ip = ipDaripada(request);
  if (ownerKeys.penuh(ip, Date.now())) return new Response(null, { status: 429, headers });
  if (!(await kunciPemilikSah(env.KUNCI_PEMILIK, request.headers.get("Authorization")))) {
    ownerKeys.hit(ip, Date.now());
    return new Response(null, { status: 401, headers });
  }
  if (request.method === "GET" && pathname === "/pemilik/ringkasan") {
    const [kiraan, papan, awam, sandaran, penyokong, laluan] = await Promise.all([
      storKiraan(env).ringkas(),
      storPapan(env).ringkas(),
      senaraiAwam(env).ringkas(),
      storSandaran(env).ringkas(),
      storPenyokong(env).ringkas(),
      laluanSumbangan(env.KUNCI_PEMILIK),
    ]);
    return Response.json({ kiraan, papan, awam, sandaran, penyokong: { ...penyokong, laluan } }, { headers });
  }
  if (request.method === "POST" && pathname === "/pemilik/pulih") {
    const isi = (await request.json()) as IsiSandaran;
    let pemain = 0;
    for (const p of isi.pemain) if (await pulihPemain(env.PEMAIN, p.id, JSON.parse(p.rekod) as RekodPemain)) pemain++;
    if (isi.skor.length) await storPapan(env).pulih(isi.skor);
    if (isi.maklum.length) await storMaklum(env).pulih(isi.maklum);
    if (isi.hari.length) await storKiraan(env).pulih(isi.hari);
    if (isi.penyokong?.length) await storPenyokong(env).pulih(isi.penyokong);
    return Response.json({ pemain }, { headers });
  }
  if (request.method === "GET" && pathname === "/pemilik/maklum-balas")
    return Response.json(await storMaklum(env).senarai(), { headers });
  if (request.method === "GET" && pathname === "/pemilik/papan")
    return Response.json(await storPapan(env).senaraiPemilik(), { headers });
  const pemain = /^\/pemilik\/papan\/([0-9a-f-]{36})$/.exec(pathname)?.[1];
  if (request.method === "DELETE" && pemain) {
    await storPapan(env).padam(pemain);
    return new Response(null, { status: 204, headers });
  }
  const penyokong = bacaKod(/^\/pemilik\/penyokong\/([\w-]{1,20})$/.exec(pathname)?.[1]);
  if ((request.method === "PUT" || request.method === "DELETE") && penyokong) {
    if (request.method === "PUT") await storPenyokong(env).tambah(penyokong);
    else await storPenyokong(env).buang(penyokong);
    return new Response(null, { status: 204, headers });
  }
  const id = /^\/pemilik\/maklum-balas\/([\w.+-]{1,40})$/.exec(pathname)?.[1];
  if (request.method === "DELETE" && id) {
    await storMaklum(env).padam(id);
    return new Response(null, { status: 204, headers });
  }
  const tanda = /^\/pemilik\/maklum-balas\/([\w.+-]{1,40})\/selesai$/.exec(pathname)?.[1];
  if ((request.method === "PUT" || request.method === "DELETE") && tanda) {
    await storMaklum(env).tandakan(tanda, request.method === "PUT");
    return new Response(null, { status: 204, headers });
  }
  return new Response(null, { status: 404, headers });
}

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

async function laluan(
  request: Request,
  env: Env,
  pathname: string,
  headers: Record<string, string>,
): Promise<Response> {
  const ip = ipDaripada(request);
  const limited = env.DEV_ORIGINS !== "1" || env.IP_LIMITS !== "0";
  if (
    Number(request.headers.get("Content-Length") ?? 0) > (pathname === "/pemain/selaras" ? BADAN_SELARAS : BADAN_MAKS)
  )
    return new Response(null, { status: 413, headers });
  const akaun = (hasil: Parameters<typeof jawapanAkaun>[0]) => {
    const { status, isi } = jawapanAkaun(hasil);
    return isi ? Response.json(isi, { status, headers }) : new Response(null, { status, headers });
  };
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
  if (request.method === "POST" && pathname === "/pemain/selaras") {
    if (limited && !syncs.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
    const hasil = await selaraskanSolo(storPemain(env.PEMAIN), await request.text(), async (c) =>
      storPapan(env).catat(c),
    );
    return akaun(hasil);
  }
  if (request.method === "POST" && pathname === "/pemain/simpanan") {
    if (limited && !syncs.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
    return akaun(await bacaSimpananAwan(bacaAwanPemain(env.PEMAIN), await request.text()));
  }
  if (request.method === "POST" && pathname === "/pemain/pulih") {
    if (limited && !recoveries.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
    const hasil = await pulihkan(storPemain(env.PEMAIN), await request.text());
    return hasil
      ? Response.json(hasil, { status: 200, headers })
      : Response.json({ code: "kod-salah" }, { status: 404, headers });
  }
  if (request.method === "POST" && pathname === "/pemain/padam") {
    if (limited && !deletions.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
    const dipadam = await padamkan(padamSemua(env), await request.text());
    return dipadam
      ? new Response(null, { status: 204, headers })
      : Response.json({ code: "kunci-salah" }, { status: 403, headers });
  }
  if (request.method === "POST" && pathname === "/akaun/google") {
    const klien = env.GOOGLE_CLIENT_ID;
    if (!klien) return Response.json({ code: "tutup" }, { status: 503, headers });
    if (limited && !logins.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
    const { status, isi } = await sambungGoogle(
      storGoogle(env.PEMAIN, padamSemua(env)),
      await request.text(),
      (token, nonce) => akaunDaripadaToken(token, { klien, nonce, now: Date.now() }, cariKunci),
    );
    return Response.json(isi, { status, headers });
  }
  if (request.method === "POST" && pathname === "/papan") {
    if (limited && !boards.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
    const { id, mod } = bacaMintaPapan(await request.text());
    return Response.json(await storPapan(env).baca(id, mod), { headers });
  }
  if (request.method === "POST" && pathname === "/cabaran") {
    if (limited && !boards.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
    const { status, isi } = await urusCabaran(
      storCabaran(env),
      storPemain(env.PEMAIN),
      await request.text(),
      Date.now(),
    );
    return Response.json(isi, { status, headers });
  }
  if (request.method === "POST" && pathname === "/gotong") {
    if (limited && !boards.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
    const { status, isi } = await urusGotong(storGotong(env), await request.text(), Date.now());
    return Response.json(isi, { status, headers });
  }
  if (request.method === "POST" && pathname === "/penyokong") {
    if (limited && !semakanKod.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
    const kod = bacaMintaKod(await request.text());
    if (!kod) return new Response(null, { status: 400, headers });
    return Response.json({ penyokong: await storPenyokong(env).ada(kod) }, { headers });
  }
  if (request.method === "POST" && pathname === "/kiraan") {
    if (limited && !denyut.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
    const d = bacaDenyut(await request.text());
    if (!d) return new Response(null, { status: 400, headers });
    await storKiraan(env).catat(d);
    return new Response(null, { status: 204, headers });
  }
  if (request.method === "POST" && pathname === "/maklum-balas") {
    if (limited && !feedbacks.hit(ip, Date.now())) return Response.json({ code: "kadar" }, { status: 429, headers });
    const entri = bacaMaklum(await request.text(), Date.now());
    if (!entri) return Response.json({ code: "mesej" }, { status: 400, headers });
    if (!(await storMaklum(env).tambah(entri))) return Response.json({ code: "kadar" }, { status: 429, headers });
    return new Response(null, { status: 204, headers });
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
}

export default {
  async scheduled(_masa, env) {
    await storPapan(env).kemasCabaran();
    await storSandaran(env).jalankan();
  },
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (request.method === "GET" && pathname === "/sihat") return Response.json({ ok: true });
    if (pathname === "/pemilik" || pathname.startsWith("/pemilik/")) return pemilik(request, env, pathname);
    if (pathname.startsWith("/sumbangan/")) return sumbangan(request, env, pathname);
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
    // Jawapan tanpa kepala CORS disekat oleh pelayar, dan pemain hanya melihat ralat rangkaian.
    try {
      return await laluan(request, env, pathname, headers);
    } catch (ralat) {
      console.error("Laluan gagal", pathname, ralat);
      return new Response(null, { status: 503, headers });
    }
  },
} satisfies ExportedHandler<Env>;
