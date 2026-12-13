import { mergePool } from "@/bersama/online-parcel";
import { getWorldState, playerState, restoreWorld } from "@/components/3d/player/world-state";
import { type PosMessage, roundPresence, wrapHeading } from "@/online/presence";
import {
  type ActMessage,
  type BoardEntry,
  type ErrorCode,
  PROTOCOL_VERSION,
  type Parcel,
  type ResultMessage,
  type RoomPlayer,
  type ServerMessage,
  errorText,
} from "@/online/protocol";
import { normaliseRoomCode } from "@/online/room-code";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { create } from "zustand";
import { onlineIdentity } from "./online-identity";
import { receiveSnapshot, remoteTracks } from "./online-remotes";
import { returnToOnlineLobby, useOnlineWorld } from "./online-world";

type OnlineState = {
  status: "luar" | "menyambung" | "dalam-bilik";
  code: string | null;
  you: string | null;
  players: RoomPlayer[];
  error: string | null;
  pool: Parcel[];
  board: BoardEntry[] | null;
  wallet: { money: number; xp: number } | null;
  pending: "load" | "deliver" | null;
};
const initial: OnlineState = {
  status: "luar",
  code: null,
  you: null,
  players: [],
  error: null,
  pool: [],
  board: null,
  wallet: null,
  pending: null,
};
const networkError = "Tidak dapat menyambung ke pelayan online.";
export const useOnline = create<OnlineState>(() => initial);
let attempt: AbortController | undefined;
let socket: WebSocket | undefined;
let sequence = 0;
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
  if (!ws || ws.readyState !== WebSocket.OPEN || useOnline.getState().status !== "dalam-bilik") return false;
  if (message.a !== "drop" && (action || !receive)) return false;
  try {
    if (message.a !== "drop" && !sendOnlinePosition()) return false;
    ws.send(JSON.stringify(message));
  } catch {
    return false;
  }
  if (message.a !== "drop" && receive) {
    action = { a: message.a, id: message.id, receive };
    useOnline.setState({ pending: message.a });
  }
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
  attempt?.abort();
  attempt = undefined;
  clearTimeout(timer);
  const previous = socket;
  socket = undefined;
  sequence = 0;
  last = undefined;
  sentAt = Number.NEGATIVE_INFINITY;
  action = undefined;
  remoteTracks.clear();
  if (useOnlineWorld.getState().active) returnToOnlineLobby();
  previous?.close(1000);
  useOnline.setState(initial);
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
  useOnline.setState({ status: "menyambung" });
  timer = setTimeout(() => fail(active, networkError), 12_000);
  return active;
}

export async function createRoom(name: string) {
  const active = start();
  try {
    const response = await fetch(onlineEndpoint("/bilik"), { method: "POST", signal: active.signal });
    if (response.status === 429) return fail(active, errorText("kadar"));
    if (!response.ok) throw new Error(networkError);
    const { code } = (await response.json()) as { code?: unknown };
    if (typeof code !== "string" || normaliseRoomCode(code) !== code) throw new Error(networkError);
    if (attempt === active) connect(active, code, name);
  } catch {
    fail(active, networkError);
  }
}

export function joinRoom(code: string, name: string) {
  const active = start();
  const normalized = normaliseRoomCode(code);
  if (normalized) connect(active, normalized, name);
  else fail(active, networkError);
}

function connect(active: AbortController, code: string, name: string) {
  try {
    const endpoint = new URL(onlineEndpoint(`/bilik/${code}`));
    if (endpoint.protocol === "https:") endpoint.protocol = "wss:";
    else if (endpoint.protocol === "http:") endpoint.protocol = "ws:";
    else throw new Error(networkError);
    const ws = new WebSocket(endpoint.href);
    socket = ws;
    ws.addEventListener("open", () => {
      if (attempt !== active) return;
      try {
        ws.send(JSON.stringify({ t: "hello", v: PROTOCOL_VERSION, ...onlineIdentity(), name }));
      } catch {
        fail(active, networkError);
      }
    });
    ws.addEventListener("message", (event) => {
      if (attempt !== active) return;
      try {
        const message = JSON.parse(event.data) as ServerMessage;
        if (message.t === "err") return fail(active, errorText(message.code as ErrorCode) ?? networkError);
        if (message.t === "welcome") {
          if (message.v !== PROTOCOL_VERSION) return fail(active, errorText("versi"));
          clearTimeout(timer);
          useOnline.setState({ status: "dalam-bilik", code: message.code, you: message.you, players: message.players });
        } else if (message.t === "join") {
          useOnline.setState(({ players }) => ({
            players: players.some((p) => p.id === message.player.id)
              ? players.map((p) => (p.id === message.player.id ? message.player : p))
              : [...players, message.player],
          }));
        } else if (message.t === "leave") {
          remoteTracks.delete(message.id);
          useOnline.setState(({ players }) => ({ players: players.filter((p) => p.id !== message.id) }));
        } else if (message.t === "pool") {
          useOnline.setState({ pool: message.p });
          if (useOnlineWorld.getState().active) {
            useDeliveryStore.setState(({ session }) => ({ session: mergePool(session, message.p, Date.now()) }));
          }
        } else if (message.t === "board") {
          useOnline.setState(({ you, wallet }) => {
            const own = message.p.find(([id]) => id === you);
            return { board: message.p, wallet: own ? { money: own[2], xp: wallet?.xp ?? 0 } : wallet };
          });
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
    ws.addEventListener("close", () => fail(active, networkError));
  } catch {
    fail(active, networkError);
  }
}

export function sendOnlinePosition(force = true): boolean {
  if (
    document.visibilityState === "hidden" ||
    !useOnlineWorld.getState().active ||
    socket?.readyState !== WebSocket.OPEN
  )
    return false;
  if (useOnline.getState().status !== "dalam-bilik") return false;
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
