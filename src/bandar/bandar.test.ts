import { RoomHost } from "@/bersama/room-host";
import { useOnline } from "@/lib/online-client";
import { type HelloMessage, parseClientMessage } from "@/online/protocol";
import { createTrack, pushSample, sampleTrack } from "@/online/remote-track";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isyaratBandar, kodJemputan, mulaBandar, pautanBandar, pilihBandar, tanyaBandar, useBandar } from "./bandar";

const ID = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const hello = (n: number, lain: Partial<HelloMessage> = {}): HelloMessage => ({
  t: "hello",
  v: 1,
  playerId: ID(n),
  secret: String(n).repeat(32),
  name: `Pemain ${n}`,
  ...lain,
});
const pos = (x: number, seq: number) => ({ t: "pos", x, z: 0, h: 0, vk: "motor", s: 0, seq }) as const;

describe("kehadiran di pelayan", () => {
  it("mesej hello: kehadiran tidak membuka rekod kekal, dan tahap yang pelik dibuang", () => {
    const baca = (lain: object) => parseClientMessage(JSON.stringify({ ...hello(1), ...lain }));
    expect(baca({ hadir: true, kekal: true, lv: 12 })).toMatchObject({ hadir: true, lv: 12 });
    expect(baca({ hadir: true, kekal: true })).not.toHaveProperty("kekal");
    for (const lv of [0, 51, 1.5, "9"]) expect(baca({ hadir: true, lv })).not.toHaveProperty("lv");
  });

  it("kedudukan jauh diterima dan disampaikan, tetapi parsel bilik tidak boleh disentuh", () => {
    const r = new RoomHost("ABCDEF", 0);
    r.hello("a", hello(1, { hadir: true, lv: 7 }), "h1", 0);
    r.hello("b", hello(2, { hadir: true }), "h2", 0);
    expect(r.players()[0]).toMatchObject({ lv: 7 });
    expect(r.pos("a", pos(140, 0), 10)).toEqual([]);
    expect(r.pos("b", pos(120, 0), 20)[0]).toMatchObject({ to: ["a"], msg: { t: "snap" } });
    // Lompatan 250 m tidak diundur.
    expect(r.pos("a", pos(-20, 1), 30)[0]?.msg.t).not.toBe("fix");
    expect(r.posOf("a")?.x).toBe(-20);
    expect(r.act("a", { t: "act", a: "drop" }, 40)).toBeUndefined();
  });

  it("permainan solo baharu membawa rupa baharunya, dan pemain lain diberitahu", () => {
    const r = new RoomHost("ABCDEF", 0);
    r.hello("a", hello(1, { hadir: true, look: "lelaki-biru" }), "h1", 0);
    r.hello("b", hello(2, { hadir: true }), "h2", 0);
    const hasil = r.hello("a2", hello(1, { hadir: true, look: "perempuan-hijau-35101" }), "h1", 10);
    expect(r.players()[0]).toMatchObject({ look: "perempuan-hijau-35101" });
    expect(hasil.ok && hasil.out).toContainEqual({
      to: ["b"],
      msg: { t: "join", player: expect.objectContaining({ look: "perempuan-hijau-35101" }) },
    });
  });

  it("kedudukan yang tidak disahkan tidak dibawa ke permainan bilik biasa", () => {
    const r = new RoomHost("ABCDEF", 0);
    r.hello("a", hello(1, { hadir: true }), "h1", 0);
    r.pos("a", pos(140, 0), 10);
    r.hello("a2", hello(1), "h1", 20);
    expect(r.posOf("a2")).toBeUndefined();
    expect(r.pos("a2", pos(140, 0), 30)[0]?.msg.t).toBe("fix");
  });

  it("pemain bilik biasa di bandar yang sama masih disemak, dan identiti kehadiran tidak disimpan", () => {
    const r = new RoomHost("ABCDEF", 0);
    r.hello("a", hello(1, { hadir: true }), "h1", 0);
    r.hello("b", hello(2), "h2", 0);
    expect(r.pos("b", pos(140, 0), 10)[0]?.msg.t).toBe("fix");
    expect(r.leave("a", 20, true)[0]).toMatchObject({ msg: { t: "leave", id: ID(1) } });
    expect(r.snapshot().known.map((p) => p.id)).toEqual([ID(2)]);
    expect(r.awaySnapshot()).toEqual([]);
  });
});

it("lompatan pemain lain tidak kelihatan sebagai luncuran", () => {
  const t = createTrack();
  const pose = { z: 0, h: 0, vk: "motor", s: 0 } as const;
  pushSample(t, { ...pose, x: 0 }, 0);
  pushSample(t, { ...pose, x: 5 }, 250);
  expect(sampleTrack(t, 300)?.x).toBeCloseTo(3);
  pushSample(t, { ...pose, x: 200 }, 500);
  expect(sampleTrack(t, 501)?.x).toBe(200);
});

class SoketPalsu extends EventTarget {
  static readonly OPEN = 1;
  static semua: SoketPalsu[] = [];
  readyState = 1;
  dihantar: Record<string, unknown>[] = [];
  constructor(readonly url: string) {
    super();
    SoketPalsu.semua.push(this);
  }
  send(teks: string) {
    this.dihantar.push(JSON.parse(teks));
  }
  close() {
    this.readyState = 3;
  }
  terima(mesej: object) {
    this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(mesej) }));
  }
}
const saya = { id: ID(1), name: "Aina" };
const kawan = { id: ID(2), name: "Badrul", lv: 9 };
const minta = vi.fn(async () => new Response(JSON.stringify({ code: "ABC234" }), { status: 200 }));

describe("klien", () => {
  let henti = () => {};
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("VITE_ONLINE_URL", "https://bilik.test");
    vi.stubGlobal("WebSocket", SoketPalsu);
    vi.stubGlobal("fetch", minta);
    minta.mockClear();
    SoketPalsu.semua = [];
    localStorage.clear();
    useBandar.setState({ pilihan: null, tanya: null });
  });
  afterEach(() => {
    henti();
    henti = () => {};
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const masuk = async () => {
    pilihBandar("awam", "Aina");
    henti = mulaBandar();
    await vi.advanceTimersByTimeAsync(0);
    const ws = SoketPalsu.semua[0];
    ws.dispatchEvent(new Event("open"));
    return ws;
  };

  it("bertanya sekali sahaja, dan permainan bersendirian tidak menyambung", async () => {
    const siap = vi.fn();
    void tanyaBandar("Aina").then(siap);
    expect(useBandar.getState().tanya?.nama).toBe("Aina");
    pilihBandar("sendiri");
    useBandar.getState().tanya?.selesai();
    await vi.advanceTimersByTimeAsync(0);
    expect(siap).toHaveBeenCalled();
    await tanyaBandar("Aina");
    expect(useBandar.getState().tanya).toBeNull();
    henti = mulaBandar();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(minta).not.toHaveBeenCalled();
  });

  it("jemputan kawan ditanya sekali walaupun pemain biasanya bersendirian", async () => {
    // Jemputan diingat oleh modul sepanjang halaman terbuka, jadi ujian ini bermula dengan halaman baharu.
    vi.resetModules();
    const { pilihBandar, tanyaBandar, useBandar } = await import("./bandar");
    pilihBandar("sendiri");
    history.replaceState(null, "", "?bandar=ABC234");
    void tanyaBandar("Aina");
    expect(useBandar.getState().tanya).not.toBeNull();
    pilihBandar("sendiri");
    useBandar.getState().tanya?.selesai();
    await tanyaBandar("Aina");
    expect(useBandar.getState().tanya).toBeNull();
    history.replaceState(null, "", "/");
  });

  it("senyap semasa bersendirian, dan menghantar kedudukan sebaik ada pemain lain", async () => {
    const ws = await masuk();
    expect(ws.dihantar[0]).toMatchObject({ t: "hello", hadir: true, name: "Aina" });
    expect(ws.dihantar[0]).not.toHaveProperty("kekal");
    ws.terima({ t: "welcome", v: 1, you: ID(1), code: "ABC234", players: [saya] });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(ws.dihantar).toHaveLength(1);
    ws.terima({ t: "join", player: kawan });
    expect(useBandar.getState().berita).toBe("Badrul masuk ke bandar");
    await vi.advanceTimersByTimeAsync(10_000);
    const kedudukan = ws.dihantar.filter((m) => m.t === "pos");
    // Pemain yang diam: cukup untuk kekal kelihatan (kurang 3 saat), tidak lebih.
    expect(kedudukan.length).toBeGreaterThanOrEqual(5);
    expect(kedudukan.length).toBeLessThanOrEqual(7);
    expect(isyaratBandar(0)).toBe(true);
    expect(isyaratBandar(1)).toBe(false);
  });

  it("putus sambungan: pemain lain hilang, permainan diteruskan, dan bandar yang sama dicuba dahulu", async () => {
    const ws = await masuk();
    ws.terima({ t: "welcome", v: 1, you: ID(1), code: "ABC234", players: [saya, kawan] });
    expect(useOnline.getState().players).toHaveLength(2);
    ws.dispatchEvent(new Event("close"));
    expect(useOnline.getState()).toMatchObject({ players: [], status: "luar", error: null });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(SoketPalsu.semua[1].url).toBe("wss://bilik.test/bilik/ABC234");
    const sebelum = minta.mock.calls.length;
    SoketPalsu.semua[1].terima({ t: "err", code: "bilik-penuh" });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(minta).toHaveBeenCalledTimes(sebelum + 1);
  });

  it("had harian pelayan: cuba semula dengan jarang, tanpa ralat kepada pemain", async () => {
    minta.mockImplementation(async () => new Response("{}", { status: 429 }));
    pilihBandar("awam", "Aina");
    henti = mulaBandar();
    await vi.advanceTimersByTimeAsync(299_000);
    expect(minta).toHaveBeenCalledTimes(1);
    expect(useOnline.getState().error).toBeNull();
    minta.mockImplementation(async () => new Response(JSON.stringify({ code: "ABC234" }), { status: 200 }));
  });

  it("pautan kawan membawa kod bandar", () => {
    const url = pautanBandar("ABC234", "https://contoh.test/x");
    expect(kodJemputan(new URL(url).search)).toBe("ABC234");
    expect(kodJemputan("?bandar=!!")).toBeNull();
  });
});
