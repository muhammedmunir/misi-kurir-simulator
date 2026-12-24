/// <reference types="@cloudflare/workers-types" />
import { webcrypto } from "node:crypto";
import { ONLINE_DESK, RoomDelivery } from "@/bersama/room-delivery";
import { HOLD_MS, RoomHost } from "@/bersama/room-host";
import { type HelloMessage, type ServerMessage, hashSecret } from "@/online/protocol";
import { SCOOTER_ID } from "@/vehicles/catalog";
import { afterEach, expect, it, vi } from "vitest";
import { Bilik } from "../server/src/bilik";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("memulihkan muatan dan posisi selepas hibernasi, kemudian penggera melepaskan muatan pada tamat tempoh", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("crypto", webcrypto);
  const now = 1_000_000;
  vi.setSystemTime(now);
  const a: HelloMessage = {
    t: "hello",
    v: 1,
    playerId: "00000000-0000-4000-8000-000000000001",
    secret: "1".repeat(32),
    name: "Ali",
  };
  const b = { ...a, playerId: "00000000-0000-4000-8000-000000000002", name: "Siti" };
  const hash = await hashSecret(a.secret);
  const room = new RoomHost("ABCDEF", now, undefined, new RoomDelivery(42).snapshot());
  room.hello("a", a, hash, now);
  room.hello("b", b, hash, now);
  const pos = { t: "pos", ...ONLINE_DESK, seq: 1, vk: "kaki", h: 0, s: 0 } as const;
  room.pos("a", pos, now);
  const storedPos = room.posOf("a");
  const parcel = [...room.deliverySnapshot().pool].sort((x, y) => x.w - y.w)[0];
  room.act("a", { t: "act", a: "load", id: parcel.id, vm: SCOOTER_ID }, now);
  let saved: unknown = {
    code: room.code,
    createdAt: now,
    snapshot: room.snapshot(),
    delivery: room.deliverySnapshot(),
  };
  function peer(socket: string, initialAttachment: object = { socket }) {
    let attachment = initialAttachment;
    const inbox: ServerMessage[] = [];
    const ws = {
      readyState: WebSocket.OPEN,
      send: (data: string) => inbox.push(JSON.parse(data)),
      close: vi.fn(),
      deserializeAttachment: () => attachment,
      serializeAttachment: (next: object) => {
        attachment = next;
      },
    };
    return { ws: ws as unknown as WebSocket, inbox };
  }
  const sender = peer("a", { socket: "a", pos: storedPos });
  const observer = peer("b");
  let sockets = [sender.ws, observer.ws];
  const setAlarm = vi.fn();
  const deleteAlarm = vi.fn();
  const ctx = {
    storage: {
      kv: {
        get: () => saved,
        put: (_key: string, value: unknown) => {
          saved = value;
        },
      },
      setAlarm,
      deleteAlarm,
    },
    getWebSockets: () => sockets,
  } as unknown as DurableObjectState;
  await new Bilik(ctx, {}).webSocketClose(sender.ws, 4000, "");
  expect(setAlarm).toHaveBeenLastCalledWith(now + HOLD_MS);
  expect(observer.inbox).toContainEqual({ t: "leave", id: a.playerId });
  expect(observer.inbox.some((message) => message.t === "pool")).toBe(false);

  const returning = peer("a2");
  sockets = [observer.ws, returning.ws];
  const resumed = new Bilik(ctx, {});
  await resumed.webSocketMessage(returning.ws, JSON.stringify(a));
  expect(returning.inbox[1]).toEqual({ t: "held", p: [parcel] });
  expect(returning.ws.deserializeAttachment()).toEqual({ socket: "a2", pos: storedPos });
  expect(deleteAlarm).toHaveBeenCalled();

  await resumed.webSocketClose(returning.ws, 4000, "");
  sockets = [observer.ws];
  observer.inbox.length = 0;
  const sleeping = new Bilik(ctx, {});
  vi.setSystemTime(now + HOLD_MS - 1);
  await sleeping.alarm();
  expect(observer.inbox).toEqual([]);
  expect(setAlarm).toHaveBeenLastCalledWith(now + HOLD_MS);
  vi.setSystemTime(now + HOLD_MS);
  await sleeping.alarm();
  expect(observer.inbox).toContainEqual({ t: "pool", p: expect.arrayContaining([parcel]) });
});

it("kod pemulihan dihadkan bagi setiap pemain tanpa memutuskan soket", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const inbox: ServerMessage[] = [];
  const tutup = vi.fn();
  let attachment: object = { socket: "s" };
  const ws = {
    readyState: WebSocket.OPEN,
    send: (data: string) => inbox.push(JSON.parse(data)),
    close: tutup,
    deserializeAttachment: () => attachment,
    serializeAttachment: (next: object) => {
      attachment = next;
    },
  } as unknown as WebSocket;
  const ctx = {
    storage: { kv: { get: () => undefined, put: () => {} }, setAlarm: vi.fn(), deleteAlarm: vi.fn() },
    getWebSockets: () => [ws],
  } as unknown as DurableObjectState;
  const tetapkanKod = vi.fn();
  const pemain = {
    buka: () => ({ money: 500, xp: 0, delivered: 0, vehicles: ["basikal"] }),
    tetapkanKod,
    tetapkanPemilik: () => {},
  };
  const bilik = new Bilik(ctx, { PEMAIN: { idFromName: () => "x", get: () => pemain } } as never);
  await bilik.init("ABCDEF");
  const hello = {
    t: "hello",
    v: 1,
    playerId: "00000000-0000-4000-8000-000000000001",
    secret: "1".repeat(32),
    name: "Ali",
  };
  await bilik.webSocketMessage(ws, JSON.stringify({ ...hello, kekal: true }));
  for (let i = 0; i < 12; i++) await bilik.webSocketMessage(ws, JSON.stringify({ t: "kekal", a: "kod" }));
  expect(tetapkanKod).toHaveBeenCalledTimes(5);
  expect(inbox.filter((m) => m.t === "kod")).toHaveLength(5);
  expect(tutup).not.toHaveBeenCalled();
});
