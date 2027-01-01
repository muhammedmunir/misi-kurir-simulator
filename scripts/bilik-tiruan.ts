import { randomUUID } from "node:crypto";
import { type IncomingMessage, type ServerResponse, createServer } from "node:http";
import { type StorGoogle, sambungGoogle } from "@/bersama/akaun-google";
import { SIMPANAN_MAKS } from "@/bersama/awan";
import { CabaranMemori, urusCabaran } from "@/bersama/cabaran";
import { GotongMemori, urusGotong } from "@/bersama/gotong";
import { nomborHujungMinggu, tamatHujungMinggu } from "@/bersama/hujung-minggu";
import { KiraanMemori, bacaDenyut } from "@/bersama/kiraan";
import { type MaklumPemilik, bacaMaklum, kunciPemilikSah } from "@/bersama/maklum-kekal";
import { PapanMemori, bacaMintaPapan } from "@/bersama/papan";
import { type BacaAwan, PemainKekal, type StorPemain } from "@/bersama/pemain-kekal";
import { PenyokongMemori, bacaKod, bacaMintaKod, laluanSumbangan, samaLaluan } from "@/bersama/penyokong";
import { RoomHost } from "@/bersama/room-host";
import { SenaraiAwam } from "@/bersama/senarai-awam";
import {
  bacaSimpananAwan,
  bukaProfil,
  jawapanAkaun,
  padamkan,
  pulihkan,
  selaraskanSolo,
  urusAct,
} from "@/bersama/urus-kekal";
import { type ErrorCode, hashSecret, parseClientMessage } from "@/online/protocol";
import { makeRoomCode, normaliseRoomCode } from "@/online/room-code";
import type { Outbound } from "@/online/room-core";
import { WebSocket, WebSocketServer } from "ws";
import { halamanPemilik } from "../server/src/halaman-pemilik";

// Pelayan dev sahaja: tiada storan pada cakera atau sekatan origin produksi.
/** Tanpa `BILIK_KEKAL=1` pelayan ini berkelakuan seperti Worker sebelum O3: semua pemain ialah tetamu. */
const KEKAL = process.env.BILIK_KEKAL === "1";
/** Wang tambahan bagi rekod baharu, supaya ujian boleh membeli kenderaan. */
const WANG_UJIAN = Number(process.env.BILIK_WANG_UJIAN ?? 0);
/** XP rekod baharu: E-Skuter hanya dijual kepada kurier Lv.3. */
const XP_UJIAN = Number(process.env.BILIK_XP_UJIAN ?? 0);
/** Anjakan jam supaya hari bermula 08:00 apabila ujian bermula. */
const ANJAK = Number(process.env.JAM_ANJAK ?? 0);
const kini = () => Date.now() + ANJAK;
const PORT = Number(process.env.BILIK_PORT ?? 8787);
const pemain = new Map<string, PemainKekal>();
const kodPemilik = new Map<string, string>();
const rekod = (id: string) => {
  const sedia = pemain.get(id) ?? new PemainKekal(undefined, () => {});
  pemain.set(id, sedia);
  return sedia;
};
const stor: StorPemain | undefined = KEKAL
  ? {
      async buka(id, hash, look) {
        const r = rekod(id);
        const baharu = !r.profil();
        const profil = r.buka(hash, look);
        if (!baharu || !WANG_UJIAN) return profil;
        r.kredit({ resit: "ujian", money: WANG_UJIAN, xp: XP_UJIAN });
        return r.profil();
      },
      selaras: async (id, hash, solo, hantar) => rekod(id).selaras(hash, solo, kini(), hantar),
      kredit: async (id, serahan) => rekod(id).kredit(serahan),
      beli: async (id, kenderaan) => rekod(id).beli(kenderaan),
      haus: async (id, m, spot) => rekod(id).haus(m, spot),
      async tetapkanKod(id, hash) {
        kodPemilik.set(hash, id);
        const lama = rekod(id).tetapkanKod(hash);
        if (lama) kodPemilik.delete(lama);
      },
      async pulih(kodHash, hash) {
        const playerId = kodPemilik.get(kodHash);
        const profil = playerId && rekod(playerId).pindah(hash);
        if (!playerId || !profil) return null;
        const google = rekod(playerId).terpautGoogle();
        return { playerId, ...(profil.look ? { look: profil.look } : {}), ...(google ? { google } : {}) };
      },
    }
  : undefined;
const googlePemilik = new Map<string, string>();
const storGoogle: StorGoogle = {
  buka: async (id, hash) => rekod(id).buka(hash),
  pemilik: async (akaun) => googlePemilik.get(akaun) ?? null,
  async paut(akaun, id) {
    if (!rekod(id).tetapkanGoogle(akaun)) return false;
    googlePemilik.set(akaun, id);
    return true;
  },
  keadaan: async (id, hash) => {
    const permainan = rekod(id).ringkasAwan();
    return { status: rekod(id).keadaan(hash), profil: rekod(id).profil(), ...(permainan ? { permainan } : {}) };
  },
  tambahPeranti: async (id, hash) => rekod(id).tambahPeranti(hash),
  padam: padamRekod,
};
async function padamRekod(id: string, hash: string) {
  const hasil = rekod(id).padam(hash);
  if (hasil?.kod) kodPemilik.delete(hasil.kod);
  if (hasil?.google) googlePemilik.delete(hasil.google);
  if (hasil) {
    papan.padam(id);
    cabaran.padam(id);
  }
  return hasil !== null;
}
const papan = new PapanMemori();
const cabaran = new CabaranMemori();
const gotong = new GotongMemori();
const maklum = new Map<string, MaklumPemilik>();
const kiraan = new KiraanMemori();
const penyokong = new PenyokongMemori();
const KUNCI_PEMILIK = process.env.BILIK_KUNCI_PEMILIK ?? "";
const awam = new SenaraiAwam();
type Room = {
  core: RoomHost;
  awam: boolean;
  sockets: Map<string, WebSocket>;
  sweepTimer?: ReturnType<typeof setTimeout>;
};
const rooms = new Map<string, Room>();
const websocket = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });

function json(response: ServerResponse, status: number, body: object) {
  response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

function ciptaBilik(now: number, umum = false): string | null {
  for (const [code, room] of rooms) {
    if (room.core.expired(now)) rooms.delete(code);
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = makeRoomCode(Math.random);
    if (rooms.has(code)) continue;
    const core = new RoomHost(code, now);
    core.sembangDibuka = !umum;
    rooms.set(code, { core, awam: umum, sockets: new Map() });
    return code;
  }
  return null;
}

async function bacaBadan(request: IncomingMessage) {
  let badan = "";
  for await (const bahagian of request) if (badan.length <= 2 * SIMPANAN_MAKS) badan += bahagian;
  return badan;
}

const server = createServer(async (request, response) => {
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
    const code = ciptaBilik(kini());
    if (code) json(response, 201, { code });
    else response.writeHead(503).end();
  } else if (KEKAL && request.method === "POST" && path === "/awam") {
    const now = kini();
    const sedia = awam.pilih(now);
    const code = sedia ?? ciptaBilik(now, true);
    if (code && !sedia) awam.tambah(code, now);
    if (code) json(response, sedia ? 200 : 201, { code });
    else response.writeHead(503).end();
  } else if (stor && request.method === "POST" && path === "/pemain/pulih") {
    const hasil = await pulihkan(stor, await bacaBadan(request));
    json(response, hasil ? 200 : 404, hasil ?? { code: "kod-salah" });
  } else if (stor && request.method === "POST" && path === "/pemain/padam") {
    response.writeHead((await padamkan(padamRekod, await bacaBadan(request))) ? 204 : 403).end();
  } else if (KEKAL && request.method === "POST" && path === "/akaun/google") {
    // Pengesahan tandatangan diuji berasingan; di sini token ujian ialah `ujian.<nombor akaun>.<nonce>`.
    const { status, isi } = await sambungGoogle(storGoogle, await bacaBadan(request), async (token, nonce) => {
      const [jenis, sub, diterima] = String(token).split(".");
      return jenis === "ujian" && diterima === nonce ? hashSecret(`google:${sub}`) : null;
    });
    json(response, status, isi);
  } else if (stor && request.method === "POST" && path === "/cabaran") {
    const { status, isi } = await urusCabaran(cabaran, stor, await bacaBadan(request), kini());
    json(response, status, isi);
  } else if (KEKAL && request.method === "POST" && path === "/gotong") {
    // Ujian berjalan pada mana-mana hari, jadi pelayan tiruan sentiasa berada pada hujung minggu.
    const waktu = Math.min(kini(), tamatHujungMinggu(nomborHujungMinggu(kini())) - 1);
    const { status, isi } = await urusGotong(gotong, await bacaBadan(request), waktu);
    json(response, status, isi);
  } else if (KEKAL && request.method === "POST" && path === "/papan") {
    const { id, mod } = bacaMintaPapan(await bacaBadan(request));
    json(response, 200, papan.baca(id, kini(), mod));
  } else if (stor && request.method === "POST" && path === "/pemain/selaras") {
    const hasil = await selaraskanSolo(stor, await bacaBadan(request), async (c) => papan.catat(c, kini()));
    const { status, isi } = jawapanAkaun(hasil);
    if (isi) json(response, status, isi);
    else response.writeHead(status).end();
  } else if (KEKAL && request.method === "POST" && path === "/pemain/simpanan") {
    const baca: BacaAwan = async (id, hash, rev) => rekod(id).bacaAwan(hash, rev);
    const { status, isi } = jawapanAkaun(await bacaSimpananAwan(baca, await bacaBadan(request)));
    if (isi) json(response, status, isi);
    else response.writeHead(status).end();
  } else if (KEKAL && request.method === "POST" && path === "/maklum-balas") {
    const entri = bacaMaklum(await bacaBadan(request), kini());
    if (entri && !maklum.has(entri.id)) maklum.set(entri.id, { ...entri, selesai: false });
    response.writeHead(entri ? 204 : 400).end();
  } else if (KEKAL && request.method === "GET" && path === "/pemilik") {
    const halaman = halamanPemilik();
    response.writeHead(200, Object.fromEntries(halaman.headers)).end(await halaman.text());
  } else if (KEKAL && request.method === "POST" && path?.startsWith("/sumbangan/")) {
    const sah = samaLaluan(path, await laluanSumbangan(KUNCI_PEMILIK));
    if (sah) penyokong.maklum(await bacaBadan(request), Date.now());
    response.writeHead(sah ? 200 : 404).end();
  } else if (KEKAL && request.method === "POST" && path === "/penyokong") {
    const kod = bacaMintaKod(await bacaBadan(request));
    if (kod) json(response, 200, { penyokong: penyokong.ada(kod) });
    else response.writeHead(400).end();
  } else if (request.method === "POST" && path === "/kiraan") {
    const denyut = bacaDenyut(await bacaBadan(request));
    if (denyut) kiraan.catat(denyut, Date.now());
    response.writeHead(denyut ? 204 : 400).end();
  } else if (KEKAL && path?.startsWith("/pemilik/")) {
    if (!(await kunciPemilikSah(process.env.BILIK_KUNCI_PEMILIK, request.headers.authorization ?? null)))
      return response.writeHead(401).end();
    const [, , bahagian, id = "", tanda] = path.split("/").map(decodeURIComponent);
    if (request.method === "GET") {
      if (bahagian === "maklum-balas") return json(response, 200, [...maklum.values()].reverse());
      if (bahagian === "papan") return json(response, 200, papan.senaraiPemilik(kini()));
      return json(response, 200, {
        kiraan: kiraan.ringkas(Date.now()),
        papan: papan.ringkas(kini()),
        awam: awam.ringkas(kini()),
        penyokong: { ...penyokong.ringkas(), laluan: await laluanSumbangan(KUNCI_PEMILIK) },
      });
    }
    const entri = maklum.get(id);
    const kod = bacaKod(id);
    if (bahagian === "penyokong" && !kod) return response.writeHead(404).end();
    if (bahagian === "papan") papan.padam(id);
    else if (bahagian === "penyokong" && kod)
      request.method === "PUT" ? penyokong.tambah(kod, Date.now()) : penyokong.buang(kod);
    else if (tanda && entri) entri.selesai = request.method === "PUT";
    else maklum.delete(id);
    response.writeHead(204).end();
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

  function lapor() {
    if (room.awam) awam.lapor(core.code, core.socketIds().length, kini());
  }

  function scheduleSweep() {
    clearTimeout(room.sweepTimer);
    const next = core
      .awaySnapshot()
      .reduce((earliest, [, until]) => Math.min(earliest, until), Number.POSITIVE_INFINITY);
    if (!Number.isFinite(next)) return;
    room.sweepTimer = setTimeout(
      () => {
        dispatch(core.sweep(kini()));
        scheduleSweep();
      },
      Math.max(0, next - kini()),
    );
    room.sweepTimer.unref();
  }

  ws.on("message", async (data, isBinary) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    const now = kini();
    if (core.expired(now)) return reject(ws, "bilik-tiada");
    if (!core.allow(id, now)) return reject(ws, "kadar");
    const msg = parseClientMessage(!isBinary && Buffer.isBuffer(data) ? data.toString("utf8") : null);
    if (!msg) return reject(ws, "mesej");
    if (msg.t === "pos") {
      if (!core.hasSocket(id)) return reject(ws, "mesej");
      dispatch(core.pos(id, msg, now));
      return;
    }
    if (msg.t === "isyarat") {
      if (!core.hasSocket(id)) return reject(ws, "mesej");
      return dispatch(core.isyarat(id, msg.k, now));
    }
    if (msg.t === "sembang") {
      if (!core.hasSocket(id)) return reject(ws, "mesej");
      return dispatch(core.sembang(id, msg.s, now));
    }
    if (msg.t === "act" || msg.t === "kekal") {
      const result = await urusAct(core, stor, id, msg, now, async (c) => papan.catat(c, now));
      if (!result) return reject(ws, "mesej");
      dispatch(result.out);
      return;
    }
    try {
      const hash = await hashSecret(msg.secret);
      const profil = await bukaProfil(stor, msg, hash);
      if (ws.readyState !== WebSocket.OPEN) return;
      if (profil === null) return reject(ws, "kunci-salah");
      if (core.expired(kini())) return reject(ws, "bilik-tiada");
      const result = core.hello(id, msg, hash, kini(), profil);
      dispatch(result.out, result.close);
      if (result.ok) {
        lapor();
        scheduleSweep();
      }
    } catch {
      ws.close(1011, "mesej");
    }
  });
  ws.on("close", (code) => {
    sockets.delete(id);
    dispatch(core.leave(id, kini(), code !== 1000));
    lapor();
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
    if (room && !room.core.expired(kini())) {
      connect(ws, room);
    } else {
      // Seperti Worker, tunggu mesej pertama supaya klien sudah menerima naik taraf 101.
      ws.once("message", () => reject(ws, "bilik-tiada"));
      ws.on("error", () => ws.terminate());
    }
  });
});

server.listen(PORT, "127.0.0.1");
