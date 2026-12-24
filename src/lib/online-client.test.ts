import { completeHandover } from "@/delivery/handover";
import { useDeliveryStore } from "@/store/delivery";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRoom,
  joinPublic,
  joinRoom,
  leaveRoom,
  mintaKekal,
  padamKemajuanOnline,
  pulihKemajuan,
  sendOnlinePosition,
  useOnline,
} from "./online-client";
import { adaIdentiti, onlineIdentity, tandaGoogle, terpautGoogle } from "./online-identity";
import { enterOnlineWorld } from "./online-world";

class FakeSocket extends EventTarget {
  static latest: FakeSocket;
  static readonly OPEN = 1;
  readyState = FakeSocket.OPEN;
  sent: unknown[] = [];
  constructor(readonly url: string) {
    super();
    FakeSocket.latest = this;
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  close() {
    this.dispatchEvent(new Event("close"));
  }
  receive(data: unknown) {
    this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(data) }));
  }
}

beforeEach(() => {
  vi.stubEnv("VITE_ONLINE_URL", "http://localhost:8787");
  vi.stubGlobal("WebSocket", FakeSocket);
});
afterEach(() => {
  leaveRoom();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const welcome = { t: "welcome", v: 1, you: "a", code: "ABCDEF", players: [{ id: "a", name: "Ali" }] };

function openLatest() {
  const socket = FakeSocket.latest;
  socket.dispatchEvent(new Event("open"));
  socket.receive(welcome);
  return socket;
}

const parcel = { id: "parcel-1", zone: "z", w: 1, v: 1, cod: 0 };

describe("klien online", () => {
  it("mencuba semula lima kali mengikut sela dan berhenti jika kesemuanya gagal", () => {
    vi.useFakeTimers();
    joinRoom("ABCDEF", "Ali");
    openLatest().close();
    expect(useOnline.getState()).toMatchObject({ status: "dalam-bilik", reconnecting: true });
    for (const delay of [1_000, 2_000, 4_000, 8_000, 15_000]) {
      const previous = FakeSocket.latest;
      vi.advanceTimersByTime(delay - 1);
      expect(FakeSocket.latest).toBe(previous);
      vi.advanceTimersByTime(1);
      expect(FakeSocket.latest).not.toBe(previous);
      FakeSocket.latest.close();
    }
    const last = FakeSocket.latest;
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.latest).toBe(last);
    expect(useOnline.getState()).toMatchObject({ status: "luar", reconnecting: false, error: expect.any(String) });
  });

  it("mengekalkan identiti dan seq serta menyelaraskan held tanpa mengusik muatan yang sepadan", () => {
    vi.useFakeTimers();
    joinRoom("ABCDEF", "Ali");
    const first = openLatest();
    expect(first.sent.slice(1), "kedudukan dan muatan sesi lama dilepaskan").toEqual([{ t: "act", a: "lobi" }]);
    expect(enterOnlineWorld("gen-2-matic")).toBe(true);
    expect(sendOnlinePosition()).toBe(true);
    expect(first.sent[2]).toMatchObject({ t: "pos", seq: 0 });
    first.receive({ t: "held", p: [parcel] });
    const session = useDeliveryStore.getState().session;
    expect(session.phase).toBe("delivering");
    expect(session.cargo).toMatchObject([{ id: parcel.id, status: "out_for_delivery" }]);
    first.close();
    expect(sendOnlinePosition()).toBe(false);
    vi.advanceTimersByTime(1_000);
    const next = openLatest();
    expect(next.sent[0]).toEqual(first.sent[0]);
    expect(useOnline.getState().reconnecting).toBe(false);
    next.receive({ t: "held", p: [parcel] });
    expect(useDeliveryStore.getState().session).toBe(session);
    expect(sendOnlinePosition()).toBe(true);
    expect(next.sent[1]).toMatchObject({ t: "pos", seq: 1 });
    next.receive({ t: "held", p: [] });
    expect(useDeliveryStore.getState().session).toMatchObject({ phase: "returning", cargo: [], carry: [] });
  });
  it("had kadar di dalam bilik menyambung semula; sebelum masuk ia ralat muktamad", () => {
    vi.useFakeTimers();
    joinRoom("ABCDEF", "Ali");
    const pertama = openLatest();
    enterOnlineWorld("gen-2-matic");
    pertama.receive({ t: "err", code: "kadar" });
    expect(useOnline.getState()).toMatchObject({ status: "dalam-bilik", reconnecting: true, error: null });
    vi.advanceTimersByTime(1_000);
    expect(FakeSocket.latest).not.toBe(pertama);
    openLatest();
    expect(useOnline.getState().reconnecting).toBe(false);
    joinRoom("ABCDEF", "Ali");
    FakeSocket.latest.receive({ t: "err", code: "kadar" });
    expect(useOnline.getState()).toMatchObject({ status: "luar", error: expect.stringContaining("Terlalu banyak") });
  });

  it("parsel yang jawapan muatnya hilang masuk ke manifest dan boleh diserahkan", () => {
    joinRoom("ABCDEF", "Ali");
    const socket = openLatest();
    enterOnlineWorld("gen-2-matic");
    socket.receive({ t: "held", p: [{ ...parcel, w: 2, cod: 15 }] });
    const { session, deps } = useDeliveryStore.getState();
    expect(session.manifest).toMatchObject({ status: "open", packets: [parcel.id], totalPackets: 1, totalWeight: 2 });
    const handover = { packetId: parcel.id, startedAt: 1, step: "proof", customer: "home" } as never;
    expect(() => completeHandover({ ...session, handover }, 2, deps, 0, { reward: 5, xpReward: 25 })).not.toThrow();
  });

  it("membuat POST dan menyambung ke kod yang diterima melalui WSS", async () => {
    vi.stubEnv("VITE_ONLINE_URL", "https://example.test/base///");
    const fetchRoom = vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: "ABCDEF" }), { status: 201 }));
    vi.stubGlobal("fetch", fetchRoom);
    await createRoom("Ali");
    expect(fetchRoom).toHaveBeenCalledWith("https://example.test/base/bilik", {
      method: "POST",
      signal: expect.any(AbortSignal),
    });
    expect(FakeSocket.latest.url).toBe("wss://example.test/base/bilik/ABCDEF");
    FakeSocket.latest.receive({ t: "welcome", v: 1, you: "a", code: "ABCDEF", players: [{ id: "a", name: "Ali" }] });
    expect(useOnline.getState().status).toBe("dalam-bilik");
  });

  it("melaporkan fetch gagal dan tidak membuka soket", async () => {
    const previous = FakeSocket.latest;
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await createRoom("Ali");
    expect(FakeSocket.latest).toBe(previous);
    expect(useOnline.getState()).toMatchObject({ status: "luar", error: "Tidak dapat menyambung ke pelayan online." });
  });
  it("menghantar hello dan mengemas kini senarai hingga keluar", () => {
    joinRoom("ABCDEF", "Ali");
    const socket = FakeSocket.latest;
    socket.dispatchEvent(new Event("open"));
    expect(socket.sent[0]).toMatchObject({ t: "hello", v: 1, name: "Ali" });
    socket.receive({ t: "welcome", v: 1, you: "a", code: "ABCDEF", players: [{ id: "a", name: "Ali" }] });
    socket.receive({ t: "join", player: { id: "b", name: "Siti" } });
    expect(useOnline.getState()).toMatchObject({
      status: "dalam-bilik",
      players: [
        { id: "a", name: "Ali" },
        { id: "b", name: "Siti" },
      ],
    });
    socket.receive({ t: "leave", id: "b" });
    expect(useOnline.getState().players).toEqual([{ id: "a", name: "Ali" }]);
    leaveRoom();
    expect(useOnline.getState()).toMatchObject({ status: "luar", players: [], error: null });
  });

  it("mengekalkan ralat pelayan selepas soket ditutup", () => {
    joinRoom("ABCDEF", "Ali");
    FakeSocket.latest.receive({ t: "err", code: "diganti" });
    expect(useOnline.getState().status).toBe("luar");
    expect(useOnline.getState().error).toMatch(/tab lain/);
  });

  it("melaporkan putus sambungan sebelum welcome", () => {
    joinRoom("ABCDEF", "Ali");
    FakeSocket.latest.close();
    expect(useOnline.getState().error).toBe("Tidak dapat menyambung ke pelayan online.");
  });
});

describe("kemajuan kekal (O3)", () => {
  it("meminta rekod kekal, menerima profil dan menghantar pembelian sahaja selepas ada profil", () => {
    joinRoom("ABCDEF", "Ali");
    const socket = openLatest();
    expect(socket.sent[0]).toMatchObject({ t: "hello", kekal: true });
    expect(mintaKekal({ t: "kekal", a: "kod" }), "pelayan lama").toBe(false);
    socket.receive({ t: "profil", money: 700, xp: 0, vehicles: ["basikal"], look: "perempuan-biru" });
    expect(useOnline.getState()).toMatchObject({ wallet: { money: 700, xp: 0 }, profil: { vehicles: ["basikal"] } });
    expect(mintaKekal({ t: "kekal", a: "beli", id: "gen-2-matic" })).toBe(true);
    expect(socket.sent.at(-1)).toEqual({ t: "kekal", a: "beli", id: "gen-2-matic" });
    socket.receive({ t: "tolak", id: "gen-2-matic", e: "wang" });
    expect(useOnline.getState()).toMatchObject({ status: "dalam-bilik", notis: "Wang online tidak mencukupi." });
    socket.receive({ t: "profil", money: 50, xp: 0, vehicles: ["basikal", "gen-2-matic"] });
    expect(useOnline.getState()).toMatchObject({
      notis: null,
      profil: { vehicles: ["basikal", "gen-2-matic"], look: "perempuan-biru" },
    });
    socket.receive({ t: "kod", kod: "ABCDEFGHJKMNPQRS" });
    expect(useOnline.getState().kod).toBe("ABCDEFGHJKMNPQRS");
    leaveRoom();
    expect(useOnline.getState()).toMatchObject({ kod: null, profil: null });
  });

  it("memulihkan identiti hanya apabila pelayan menerima kod", async () => {
    const asal = onlineIdentity();
    const fetch = vi.fn(async () => new Response("{}", { status: 404 }));
    vi.stubGlobal("fetch", fetch);
    expect(await pulihKemajuan("salah")).toHaveProperty("ralat");
    expect(onlineIdentity()).toEqual(asal);
    const playerId = "00000000-0000-4000-8000-000000000009";
    fetch.mockResolvedValueOnce(Response.json({ playerId, look: "perempuan-merah" }));
    expect(await pulihKemajuan("ABCD-EFGH-JKMN-PQRS")).toEqual({ look: "perempuan-merah" });
    expect(onlineIdentity().playerId).toBe(playerId);
    expect(onlineIdentity().secret).not.toBe(asal.secret);
  });

  it("kod pemulihan membuang tanda Google akaun lama", async () => {
    tandaGoogle();
    const playerId = "00000000-0000-4000-8000-000000000009";
    vi.stubGlobal("fetch", async () => Response.json({ playerId }));
    await pulihKemajuan("ABCD-EFGH-JKMN-PQRS");
    expect(terpautGoogle()).toBe(false);
  });

  it("peranti yang akaunnya sudah dipindahkan melupakan identiti lama tanpa mendakwa rekod dipadam", async () => {
    const lama = onlineIdentity();
    vi.stubGlobal("fetch", async () => new Response(null, { status: 500 }));
    expect(await padamKemajuanOnline()).toEqual(expect.any(String));
    expect(onlineIdentity()).toEqual(lama);
    vi.stubGlobal("fetch", async () => Response.json({ code: "kunci-salah" }, { status: 403 }));
    expect(await padamKemajuanOnline()).toContain("tidak dipadam");
    expect(adaIdentiti()).toBe(false);
  });

  it("menerangkan bandar awam yang belum ada pada pelayan lama", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
    await joinPublic("Ali");
    expect(useOnline.getState()).toMatchObject({ status: "luar", error: expect.stringContaining("Bandar awam") });
  });
});
