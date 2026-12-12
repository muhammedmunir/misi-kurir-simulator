import { getWorldState, playerState, restoreWorld } from "@/components/3d/player/world-state";
import { type PosMessage, roundPresence, wrapHeading } from "@/online/presence";
import { type ErrorCode, PROTOCOL_VERSION, type RoomPlayer, type ServerMessage, errorText } from "@/online/protocol";
import { normaliseRoomCode } from "@/online/room-code";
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
};
const initial: OnlineState = { status: "luar", code: null, you: null, players: [], error: null };
const networkError = "Tidak dapat menyambung ke pelayan online.";
export const useOnline = create<OnlineState>(() => initial);
let attempt: AbortController | undefined;
let socket: WebSocket | undefined;
let sequence = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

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

export function startOnlinePresence(): () => void {
  let last: ReturnType<typeof roundPresence> | undefined;
  let sentAt = Number.NEGATIVE_INFINITY;
  const tick = () => {
    if (
      document.visibilityState === "hidden" ||
      !useOnlineWorld.getState().active ||
      socket?.readyState !== WebSocket.OPEN
    )
      return;
    if (useOnline.getState().status !== "dalam-bilik") return;
    const { x, z } = playerState.getPosition();
    const h = playerState.getHeading();
    const onFoot = playerState.isOnFoot();
    const vk = onFoot ? "kaki" : (modelOf(useGameStateStore.getState().activeVehicleId)?.kind ?? "kaki");
    const now = performance.now();
    const elapsed = now - sentAt;
    const distance = last ? Math.hypot(x - last.x, z - last.z) : 0;
    const moving = last && (distance > 0.05 || Math.abs(wrapHeading(h - last.h)) > 0.02);
    if (last && elapsed < (moving ? 200 : 1000)) return;
    const pose = roundPresence({ x, z, h, s: onFoot ? (distance * 1000) / elapsed : playerState.getSpeed() });
    const message: PosMessage = { t: "pos", ...pose, s: Math.max(-60, Math.min(60, pose.s)), vk, seq: sequence++ };
    socket.send(JSON.stringify(message));
    last = { x, z, h, s: pose.s };
    sentAt = now;
  };
  tick();
  const interval = window.setInterval(tick, 200);
  return () => window.clearInterval(interval);
}
