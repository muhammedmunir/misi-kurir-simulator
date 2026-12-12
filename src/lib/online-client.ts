import { type ErrorCode, PROTOCOL_VERSION, type RoomPlayer, type ServerMessage, errorText } from "@/online/protocol";
import { normaliseRoomCode } from "@/online/room-code";
import { create } from "zustand";
import { onlineIdentity } from "./online-identity";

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
          useOnline.setState(({ players }) => ({ players: players.filter((p) => p.id !== message.id) }));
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
