import { topiPeranti } from "@/bengkel/kedai-topi";
import { mergePool, parcelToPacket, sameHeld } from "@/bersama/online-parcel";
import { roomGrade } from "@/career/ranks";
import { getWorldState, playerState, restoreWorld } from "@/components/3d/player/world-state";
import { isLookCode } from "@/data/courier-look";
import { createManifest } from "@/delivery/manifest";
import { type PosMessage, roundPresence, wrapHeading } from "@/online/presence";
import {
  type ActMessage,
  type BoardEntry,
  type ErrorCode,
  type HausMessage,
  ISYARAT_SELA_MS,
  type IsyaratMessage,
  type KekalMessage,
  PROTOCOL_VERSION,
  type Parcel,
  type ResultMessage,
  type RoomPlayer,
  type SembangMessage,
  type ServerMessage,
  errorText,
  isPlayerId,
  teksRalatKekal,
} from "@/online/protocol";
import { reconnectDelay } from "@/online/reconnect";
import { normaliseRoomCode } from "@/online/room-code";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { Packet } from "@/types/game";
import { modelOf } from "@/vehicles/catalog";
import { create } from "zustand";
import { terimaHaus } from "./haus-online";
import { terimaIsyarat } from "./isyarat";
import {
  adoptIdentity,
  createSecret,
  lupaGoogle,
  lupakanIdentiti,
  onlineIdentity,
  tandaGoogle,
} from "./online-identity";
import { padamJam, terimaJam } from "./online-jam";
import { receiveSnapshot, remoteTracks } from "./online-remotes";
import { laporSebelumKeluar, returnToOnlineLobby, useOnlineWorld } from "./online-world";
import { bukaSembang, kosongkanSembang, terimaSembang, useSembang } from "./sembang";

type OnlineState = {
  status: "luar" | "menyambung" | "dalam-bilik";
  code: string | null;
  you: string | null;
  players: RoomPlayer[];
  error: string | null;
  pool: Parcel[];
  grades?: Record<string, string>;
  board: BoardEntry[] | null;
  wallet: { money: number; xp: number } | null;
  pending: "load" | "deliver" | null;
  reconnecting: boolean;
  /** Rekod kekal pada pelayan; `null` pada pelayan yang belum menyokongnya, dan semua kenderaan terbuka. */
  profil: {
    vehicles: string[];
    look?: string;
    /** [keadaan, tenaga] setiap kenderaan; tiada pada pelayan yang belum menyimpannya. */
    haus?: Record<string, number[]>;
  } | null;
  /** Kod pemulihan yang baru dijana; ditunjukkan sekali. */
  kod: string | null;
  /** Ralat pembelian atau kod di dalam lobi. Tidak memutuskan sambungan. */
  notis: string | null;
};
const initial: OnlineState = {
  status: "luar",
  code: null,
  you: null,
  players: [],
  error: null,
  pool: [],
  grades: {},
  board: null,
  wallet: null,
  pending: null,
  reconnecting: false,
  profil: null,
  kod: null,
  notis: null,
};
const networkError = "Tidak dapat menyambung ke pelayan online.";
export const useOnline = create<OnlineState>(() => initial);
let attempt: AbortController | undefined;
let socket: WebSocket | undefined;
let sequence = 0;
let retry = 0;
let resetOnWelcome = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let action: { a: "load" | "deliver"; id: string; receive: (result: ResultMessage) => void } | undefined;
let last: ReturnType<typeof roundPresence> | undefined;
let sentAt = Number.NEGATIVE_INFINITY;

export function cancelOnlineAction() {
  // Kekalkan kunci hingga respons lama tiba supaya ia tidak boleh memadankan tindakan baharu.
  if (action) action.receive = () => {};
}

export function sendOnlineAct(message: ActMessage, receive?: (result: ResultMessage) => void): boolean {
  const ws = socket;
  const { status, reconnecting } = useOnline.getState();
  if (status !== "dalam-bilik") return false;
  if (reconnecting && message.a === "lobi") {
    resetOnWelcome = true;
    return true;
  }
  if (reconnecting || !ws || ws.readyState !== WebSocket.OPEN) return false;
  const tracked = message.a === "load" || message.a === "deliver";
  if (tracked && (action || !receive)) return false;
  try {
    if (tracked && !sendOnlinePosition()) return false;
    ws.send(JSON.stringify(message));
  } catch {
    return false;
  }
  if (tracked && receive) {
    action = { a: message.a, id: message.id, receive };
    useOnline.setState({ pending: message.a });
  }
  return true;
}

/** Beli kenderaan atau minta kod pemulihan. Jawapan tiba sebagai `profil`, `kod` atau `tolak`. */
export function mintaKekal(message: KekalMessage): boolean {
  const { status, reconnecting, profil } = useOnline.getState();
  if (status !== "dalam-bilik" || reconnecting || !profil || socket?.readyState !== WebSocket.OPEN) return false;
  useOnline.setState({ notis: null });
  socket.send(JSON.stringify(message));
  return true;
}

export function bolehHantarKekal(): boolean {
  const { status, reconnecting, profil } = useOnline.getState();
  return status === "dalam-bilik" && !reconnecting && !!profil && socket?.readyState === WebSocket.OPEN;
}

/** Pelayan menyemak tempat, jadi kedudukan terkini dihantar dahulu. */
export function hantarHaus(message: HausMessage): boolean {
  if (!bolehHantarKekal() || !useOnline.getState().profil?.haus) return false;
  if (message.b) sendOnlinePosition();
  socket?.send(JSON.stringify(message));
  return true;
}

let isyaratLalu = Number.NEGATIVE_INFINITY;

/** `false` = belum dihantar: terlalu kerap, atau sambungan terputus. */
export function hantarIsyarat(k: number): boolean {
  const { status, reconnecting, you } = useOnline.getState();
  const kini = performance.now();
  if (status !== "dalam-bilik" || reconnecting || !you || socket?.readyState !== WebSocket.OPEN) return false;
  if (kini - isyaratLalu < ISYARAT_SELA_MS) return false;
  isyaratLalu = kini;
  socket.send(JSON.stringify({ t: "isyarat", k } satisfies IsyaratMessage));
  terimaIsyarat(you, k);
  return true;
}

let sembangLalu = Number.NEGATIVE_INFINITY;

/** Pelayan memulangkan teks yang sudah ditapis kepada penghantar juga, jadi tiada apa-apa dipaparkan di sini. */
export function hantarSembang(s: string): boolean {
  const { status, reconnecting } = useOnline.getState();
  const kini = performance.now();
  if (status !== "dalam-bilik" || reconnecting || !useSembang.getState().boleh) return false;
  if (socket?.readyState !== WebSocket.OPEN || kini - sembangLalu < ISYARAT_SELA_MS) return false;
  sembangLalu = kini;
  socket.send(JSON.stringify({ t: "sembang", s } satisfies SembangMessage));
  return true;
}

function receiveResult(message: ResultMessage) {
  if (message.ok) useOnline.setState({ wallet: { money: message.money, xp: message.xp } });
  if (!action || action.a !== message.a || action.id !== message.id) return;
  const { receive } = action;
  action = undefined;
  useOnline.setState({ pending: null });
  receive(message);
}

export function onlineUrl(): string | undefined {
  return import.meta.env.VITE_ONLINE_URL?.trim().replace(/\/+$/, "") || undefined;
}

export function onlineEndpoint(path: string, base = onlineUrl()): string {
  const normalized = base?.trim().replace(/\/+$/, "");
  if (!normalized) throw new Error(networkError);
  return `${normalized}/${path.replace(/^\/+/, "")}`;
}

export function leaveRoom() {
  laporSebelumKeluar();
  attempt?.abort();
  attempt = undefined;
  clearTimeout(timer);
  if (typeof window !== "undefined") window.removeEventListener("pagehide", leaveRoom);
  retry = 0;
  resetOnWelcome = false;
  const previous = socket;
  socket = undefined;
  sequence = 0;
  last = undefined;
  sentAt = Number.NEGATIVE_INFINITY;
  action = undefined;
  remoteTracks.clear();
  if (useOnlineWorld.getState().active) returnToOnlineLobby();
  padamJam();
  previous?.close(1000);
  useOnline.setState(initial);
  kosongkanSembang();
}

function fail(active: AbortController, error: string) {
  if (attempt !== active) return;
  leaveRoom();
  useOnline.setState({ error });
}

function start(): AbortController {
  leaveRoom();
  const active = new AbortController();
  attempt = active;
  if (typeof window !== "undefined") window.addEventListener("pagehide", leaveRoom);
  useOnline.setState({ status: "menyambung" });
  timer = setTimeout(() => fail(active, networkError), 12_000);
  return active;
}

export const createRoom = (name: string, look?: string) => mintaBilik("/bilik", name, look);
/** Bilik awam yang masih ada tempat, atau bilik awam baharu. */
export const joinPublic = (name: string, look?: string) => mintaBilik("/awam", name, look);

/** Pindahkan rekod pemilik kod ke peranti ini. Pulangkan mesej ralat, atau `null` apabila berjaya. */
export async function pulihKemajuan(kod: string): Promise<{ look?: string } | { ralat: string }> {
  const secret = createSecret();
  try {
    const response = await fetch(onlineEndpoint("/pemain/pulih"), {
      method: "POST",
      body: JSON.stringify({ kod, secret }),
      signal: AbortSignal.timeout(12_000),
    });
    if (response.status === 429) return { ralat: errorText("kadar") };
    if (response.status === 404) return { ralat: "Kod pemulihan tidak ditemui. Semak semula 16 aksara itu." };
    if (!response.ok) return { ralat: errorText("pelayan") };
    const { playerId, look, google } = (await response.json()) as Record<string, unknown>;
    if (!isPlayerId(playerId)) return { ralat: networkError };
    adoptIdentity({ playerId, secret });
    // Rekod yang dipulihkan mungkin tidak dipautkan dengan akaun Google yang pernah dipakai di sini.
    lupaGoogle();
    if (google === true) tandaGoogle();
    return typeof look === "string" && isLookCode(look) ? { look } : {};
  } catch {
    return { ralat: networkError };
  }
}

/**
 * Padam rekod online pemain ini pada pelayan, kemudian identitinya pada peranti. `null` = berjaya. Rekod yang sudah
 * menjadi milik peranti lain tidak disentuh, tetapi identiti lama tetap dilupakan supaya peranti ini boleh bermula semula.
 */
export async function padamKemajuanOnline(): Promise<string | null> {
  leaveRoom();
  try {
    const response = await fetch(onlineEndpoint("/pemain/padam"), {
      method: "POST",
      body: JSON.stringify(onlineIdentity()),
      signal: AbortSignal.timeout(12_000),
    });
    if (response.status === 429) return errorText("kadar");
    if (response.status === 403) {
      lupakanIdentiti();
      return "Kemajuan itu kini milik peranti lain dan tidak dipadam. Peranti ini sudah melupakannya dan boleh bermula semula.";
    }
    if (!response.ok) return errorText("pelayan");
  } catch {
    return networkError;
  }
  lupakanIdentiti();
  return null;
}

async function mintaBilik(laluan: "/bilik" | "/awam", name: string, look?: string) {
  const active = start();
  try {
    const response = await fetch(onlineEndpoint(laluan), { method: "POST", signal: active.signal });
    if (response.status === 429) {
      const body = (await response.json().catch(() => null)) as { code?: unknown } | null;
      return fail(active, errorText(body?.code === "kadar" ? "kadar" : "pelayan"));
    }
    if (response.status >= 500) return fail(active, errorText("pelayan"));
    if (response.status === 404 && laluan === "/awam")
      return fail(active, "Bandar awam belum dibuka pada pelayan ini. Cipta bilik atau guna kod kawan.");
    if (!response.ok) throw new Error(networkError);
    const { code } = (await response.json()) as { code?: unknown };
    if (typeof code !== "string" || normaliseRoomCode(code) !== code) throw new Error(networkError);
    if (attempt === active) connect(active, code, name, look);
  } catch {
    fail(active, networkError);
  }
}

export function joinRoom(code: string, name: string, look?: string) {
  const active = start();
  const normalized = normaliseRoomCode(code);
  if (normalized) connect(active, normalized, name, look);
  else fail(active, networkError);
}

function reconcileHeld(held: readonly Parcel[]) {
  if (!useOnlineWorld.getState().active) return;
  useDeliveryStore.setState(({ session, deps }) => {
    if (sameHeld(session, held)) return { session };
    const now = Date.now();
    const cargo = session.cargo.filter((p) => p.status === "delivered");
    const targets = { ...session.targets };
    for (const p of held) {
      cargo.push({ ...parcelToPacket(p, now), status: "out_for_delivery" });
      targets[p.id] = p.zone;
    }
    // Jawapan `load` yang hilang semasa putus meninggalkan parsel di luar manifest, dan serahannya akan ditolak.
    const manifest = session.manifest?.status === "open" ? session.manifest : createManifest(deps.createId(), now);
    const jumlah = (nilai: (p: Packet) => number) => cargo.reduce((n, p) => n + nilai(p), 0);
    return {
      session: {
        ...session,
        cargo,
        targets,
        ...(cargo.length > 0 && {
          manifest: {
            ...manifest,
            packets: cargo.map((p) => p.id),
            totalPackets: cargo.length,
            totalWeight: jumlah((p) => p.weight),
            totalVolume: jumlah((p) => p.volume),
            codTotal: jumlah((p) => p.codAmount),
          },
        }),
        phase: held.length ? "delivering" : "returning",
        panelOpen: false,
        handover: null,
        carry: [],
        completedAt: held.length ? null : now,
      },
    };
  });
}

type Identity = ReturnType<typeof onlineIdentity>;

function retryConnection(
  active: AbortController,
  code: string,
  name: string,
  look: string | undefined,
  identity: Identity,
) {
  if (attempt !== active) return;
  clearTimeout(timer);
  const delay = useOnline.getState().status === "dalam-bilik" ? reconnectDelay(retry++) : null;
  if (delay === null) return fail(active, networkError);
  action = undefined;
  useOnline.setState({ reconnecting: true, pending: null });
  timer = setTimeout(() => connect(active, code, name, look, identity), delay);
}

function connect(active: AbortController, code: string, name: string, look?: string, identity = onlineIdentity()) {
  if (attempt !== active) return;
  try {
    const endpoint = new URL(onlineEndpoint(`/bilik/${code}`));
    if (endpoint.protocol === "https:") endpoint.protocol = "wss:";
    else if (endpoint.protocol === "http:") endpoint.protocol = "ws:";
    else throw new Error(networkError);
    const ws = new WebSocket(endpoint.href);
    socket = ws;
    const current = () => attempt === active && socket === ws;
    const disconnected = () => {
      if (!current()) return;
      socket = undefined;
      retryConnection(active, code, name, look, identity);
    };
    if (useOnline.getState().reconnecting) {
      timer = setTimeout(() => {
        disconnected();
        ws.close(4000);
      }, 4_000);
    }
    ws.addEventListener("open", () => {
      if (!current()) return;
      const topi = topiPeranti();
      try {
        ws.send(
          JSON.stringify({
            t: "hello",
            v: PROTOCOL_VERSION,
            ...identity,
            name,
            ...(isLookCode(look) ? { look } : {}),
            ...(topi ? { topi } : {}),
            kekal: true,
          }),
        );
      } catch {
        disconnected();
        ws.close(4000);
      }
    });
    ws.addEventListener("message", (event) => {
      if (!current()) return;
      try {
        const message = JSON.parse(event.data) as ServerMessage;
        // Kedudukan yang tertunggak semasa rangkaian tersekat boleh melepasi had kadar; pemain tidak perlu keluar bilik.
        if (message.t === "err" && message.code === "kadar" && useOnline.getState().status === "dalam-bilik")
          return disconnected();
        if (message.t === "err") return fail(active, errorText(message.code as ErrorCode) ?? networkError);
        if (message.t === "welcome") {
          if (message.v !== PROTOCOL_VERSION) return fail(active, errorText("versi"));
          clearTimeout(timer);
          retry = 0;
          terimaJam(message.now);
          if (useOnline.getState().code !== message.code) kosongkanSembang();
          bukaSembang(message.sembang === true);
          const present = new Set(message.players.map((p) => p.id));
          for (const id of remoteTracks.keys()) if (!present.has(id)) remoteTracks.delete(id);
          useOnline.setState({
            status: "dalam-bilik",
            code: message.code,
            you: message.you,
            players: message.players,
            reconnecting: false,
          });
          // Masuk dari lobi: pelayan mungkin masih memegang kedudukan, seq dan muatan daripada sesi yang terputus.
          if (resetOnWelcome || !useOnlineWorld.getState().active) {
            resetOnWelcome = false;
            sendOnlineAct({ t: "act", a: "lobi" });
          }
        } else if (message.t === "join") {
          useOnline.setState(({ players }) => ({
            players: players.some((p) => p.id === message.player.id)
              ? players.map((p) => (p.id === message.player.id ? message.player : p))
              : [...players, message.player],
          }));
        } else if (message.t === "leave") {
          remoteTracks.delete(message.id);
          useOnline.setState(({ players }) => ({ players: players.filter((p) => p.id !== message.id) }));
        } else if (message.t === "held") {
          reconcileHeld(message.p);
        } else if (message.t === "pool") {
          useOnline.setState({ pool: message.p });
          if (useOnlineWorld.getState().active) {
            useDeliveryStore.setState(({ session }) => ({ session: mergePool(session, message.p, Date.now()) }));
          }
        } else if (message.t === "board") {
          useOnline.setState(({ you, wallet }) => {
            const own = message.p.find(([id]) => id === you);
            const grades = Object.fromEntries(message.p.map(([id, n], i) => [id, roomGrade(message.xp?.[i] ?? 0, n)]));
            return {
              grades,
              board: message.p,
              wallet: own ? { money: own[2], xp: message.xp?.[message.p.indexOf(own)] ?? wallet?.xp ?? 0 } : wallet,
            };
          });
        } else if (message.t === "profil") {
          const { money, xp, vehicles, look: tetap, haus } = message;
          useOnline.setState(({ profil }) => ({
            wallet: { money, xp },
            profil: { vehicles, look: tetap ?? profil?.look, ...(haus ? { haus } : {}) },
            notis: null,
          }));
        } else if (message.t === "haus") {
          terimaHaus(message);
        } else if (message.t === "kod") {
          useOnline.setState({ kod: message.kod });
        } else if (message.t === "isyarat") {
          if (!useSembang.getState().senyap.includes(message.id)) terimaIsyarat(message.id, message.k);
        } else if (message.t === "sembang") {
          const nama = useOnline.getState().players.find((p) => p.id === message.id)?.name;
          if (nama) terimaSembang(message.id, nama, message.s);
        } else if (message.t === "tolak") {
          useOnline.setState({ notis: teksRalatKekal(message.e) });
        } else if (message.t === "result") {
          receiveResult(message);
        } else if (message.t === "snap" && useOnlineWorld.getState().active) {
          receiveSnapshot(message.p);
        } else if (message.t === "fix" && useOnlineWorld.getState().active) {
          const world = getWorldState();
          const { x, z, h } = message;
          restoreWorld({ ...world, pos: { x, z }, motor: world.onFoot ? world.motor : { x, z, heading: h } });
        }
      } catch {
        fail(active, errorText("mesej"));
      }
    });
    ws.addEventListener("close", disconnected);
  } catch {
    retryConnection(active, code, name, look, identity);
  }
}

export function dropOnlineConnection() {
  socket?.close(4000);
}

export function sendOnlinePosition(force = true): boolean {
  if (
    document.visibilityState === "hidden" ||
    !useOnlineWorld.getState().active ||
    socket?.readyState !== WebSocket.OPEN
  )
    return false;
  const { status, reconnecting } = useOnline.getState();
  if (status !== "dalam-bilik" || reconnecting) return false;
  const { x, z } = playerState.getPosition();
  const h = playerState.getHeading();
  const onFoot = playerState.isOnFoot();
  const vk = onFoot ? "kaki" : (modelOf(useGameStateStore.getState().activeVehicleId)?.kind ?? "kaki");
  const now = performance.now();
  const elapsed = now - sentAt;
  const distance = last ? Math.hypot(x - last.x, z - last.z) : 0;
  const moving = last && (distance > 0.05 || Math.abs(wrapHeading(h - last.h)) > 0.02);
  if (!force && last && elapsed < (moving ? 200 : 1000)) return false;
  const pose = roundPresence({ x, z, h, s: onFoot ? (distance * 1000) / elapsed : playerState.getSpeed() });
  const message: PosMessage = { t: "pos", ...pose, s: Math.max(-60, Math.min(60, pose.s)), vk, seq: sequence++ };
  socket.send(JSON.stringify(message));
  last = { x, z, h, s: pose.s };
  sentAt = now;
  return true;
}

let manualPresence = false;

/** Guna satu penghantar posisi sepanjang perjalanan API ujian. */
export async function withManualOnlinePresence(run: () => Promise<void>): Promise<void> {
  if (manualPresence) throw new Error("Perjalanan ujian sedang berlangsung");
  manualPresence = true;
  try {
    await run();
  } finally {
    manualPresence = false;
  }
}

export function startOnlinePresence(): () => void {
  last = undefined;
  sentAt = Number.NEGATIVE_INFINITY;
  const tick = () => {
    if (!manualPresence) sendOnlinePosition(false);
  };
  tick();
  const interval = window.setInterval(tick, 200);
  return () => window.clearInterval(interval);
}
