/**
 * Pelan 047a — pelayan bilik online + lobi. Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Keputusan pemilik (2026-12-12, Pelan 045 diluluskan): Cloudflare Durable Objects, tanpa akaun
 * (kod bilik + nama samaran + ID rawak dalam peranti), kemajuan online berasingan daripada solo,
 * pelan percuma sahaja (had 8 pemain sebilik).
 *
 * Antara muka baharu yang dituntut (modul TULEN dalam `src/online/`, dikongsi pelanggan dan Worker):
 * - `src/online/protocol.ts`:
 *   - `PROTOCOL_VERSION = 1`, `MAX_MESSAGE_CHARS = 2048`, `MAX_ROOM_PLAYERS = 8`;
 *   - jenis `HelloMessage`, `ClientMessage`, `ServerMessage`, `RoomPlayer`, `ErrorCode`;
 *   - `cleanName(raw: unknown): string | null` — pangkas, satukan ruang, 3–16 aksara huruf/nombor/ruang/-/_;
 *   - `parseClientMessage(raw: unknown): ClientMessage | null` — semak bentuk sahaja (versi disemak `RoomCore`);
 *   - `errorText(code: ErrorCode): string` — teks BM untuk pemain;
 *   - `hashSecret(secret: string): Promise<string>` — SHA-256 hex huruf kecil (Web Crypto).
 * - `src/online/room-code.ts`: `ROOM_CODE_ALPHABET`, `ROOM_CODE_LENGTH = 6`,
 *   `makeRoomCode(rng: () => number): string`, `normaliseRoomCode(input: string): string | null`.
 * - `src/online/limiter.ts`: `createLimiter({ limit, windowMs })` → `{ hit(key, now): boolean }` (tetingkap gelongsor).
 * - `src/online/room-core.ts`: `ROOM_TTL_MS`, `MESSAGE_LIMIT = { count: 45, windowMs: 3000 }`, jenis `Outbound`,
 *   `RoomSnapshot`, dan `class RoomCore` (lihat ujian H–M). Durable Object hanya penyesuai nipis di sekelilingnya;
 *   `snapshot()` membolehkan keadaan dipulihkan selepas hibernasi.
 * - `src/lib/online-client.ts`: `onlineEndpoint(path: string, base?: string): string` — URL penuh ke Worker
 *   (`base` lalai `import.meta.env.VITE_ONLINE_URL`); satu-satunya cara `fetch` ke pelayan online (kontrak 037 D).
 * - `src/lib/online-identity.ts`: `ONLINE_ID_KEY = "mks-online-id"`,
 *   `onlineIdentity(storage?: Storage): { playerId: string; secret: string }`.
 */
import { onlineEndpoint } from "@/lib/online-client";
import { ONLINE_ID_KEY, onlineIdentity } from "@/lib/online-identity";
import { createLimiter } from "@/online/limiter";
import {
  type HelloMessage,
  MAX_MESSAGE_CHARS,
  MAX_ROOM_PLAYERS,
  PROTOCOL_VERSION,
  cleanName,
  errorText,
  hashSecret,
  parseClientMessage,
} from "@/online/protocol";
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, makeRoomCode, normaliseRoomCode } from "@/online/room-code";
import { MESSAGE_LIMIT, type Outbound, ROOM_TTL_MS, RoomCore } from "@/online/room-core";
import { beforeEach, describe, expect, it } from "vitest";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SECRET = /^[0-9a-f]{32}$/;

function id(n: number) {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}
function hello(n: number, name = `Pemain ${n}`, v = PROTOCOL_VERSION): HelloMessage {
  return { t: "hello", v, playerId: id(n), secret: String(n).padStart(32, "0"), name };
}
const to = (out: Outbound[], socket: string) => out.filter((o) => o.to.includes(socket)).map((o) => o.msg);

describe("A — protokol: had dan nama", () => {
  it("pemalar protokol", () => {
    expect(PROTOCOL_VERSION).toBe(1);
    expect(MAX_MESSAGE_CHARS).toBe(2048);
    expect(MAX_ROOM_PLAYERS).toBe(8);
  });

  it("cleanName memangkas, menyatukan ruang dan menolak nama tidak sah", () => {
    expect(cleanName("  Ali   Baba ")).toBe("Ali Baba");
    expect(cleanName("Siti_99")).toBe("Siti_99");
    expect(cleanName("Nur-Ain")).toBe("Nur-Ain");
    expect(cleanName("Ab")).toBeNull();
    expect(cleanName("A".repeat(17))).toBeNull();
    expect(cleanName("A".repeat(16))).toBe("A".repeat(16));
    expect(cleanName("<b>Ali</b>")).toBeNull();
    expect(cleanName("Ali😀")).toBeNull();
    expect(cleanName(42)).toBeNull();
    expect(cleanName(undefined)).toBeNull();
  });

  it("errorText memberi teks BM yang berbeza untuk setiap kod", () => {
    const codes = ["versi", "nama", "bilik-penuh", "bilik-tiada", "kunci-salah", "diganti", "kadar", "mesej"] as const;
    const texts = codes.map((c) => errorText(c));
    for (const text of texts) expect(text.length).toBeGreaterThan(5);
    expect(new Set(texts).size).toBe(codes.length);
    expect(errorText("bilik-penuh")).toMatch(/penuh/i);
    expect(errorText("bilik-tiada")).toMatch(/tidak ditemui/i);
  });
});

describe("B — parseClientMessage", () => {
  const good = JSON.stringify(hello(1));

  it("menerima hello yang lengkap", () => {
    expect(parseClientMessage(good)).toEqual(hello(1));
  });

  it("menolak bukan rentetan, JSON rosak, jenis tidak dikenali dan mesej terlalu panjang", () => {
    expect(parseClientMessage(undefined)).toBeNull();
    expect(parseClientMessage(new ArrayBuffer(4))).toBeNull();
    expect(parseClientMessage("{tidak json")).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: "rahsia" }))).toBeNull();
    expect(parseClientMessage(JSON.stringify(null))).toBeNull();
    const padded = JSON.stringify({ ...hello(1), pad: "x".repeat(MAX_MESSAGE_CHARS) });
    expect(parseClientMessage(padded)).toBeNull();
  });

  it("menolak hello dengan medan salah bentuk", () => {
    const bad = [
      { ...hello(1), v: "1" },
      { ...hello(1), playerId: "bukan-uuid" },
      { ...hello(1), secret: "abc" },
      { ...hello(1), secret: "Z".repeat(32) },
      { ...hello(1), name: 7 },
      { ...hello(1), name: "x".repeat(65) },
    ];
    for (const msg of bad) expect(parseClientMessage(JSON.stringify(msg)), JSON.stringify(msg)).toBeNull();
  });

  it("hashSecret ialah SHA-256 hex huruf kecil", async () => {
    await expect(hashSecret("0123456789abcdef0123456789abcdef")).resolves.toBe(
      "3eb1bd439947eb762998e566ccc2e099c791118b2f40579cc4f7da2b5061b7f9",
    );
  });
});

describe("C — kod bilik", () => {
  it("abjad 31 aksara tanpa 0/O/1/I/L dan panjang 6", () => {
    expect(ROOM_CODE_LENGTH).toBe(6);
    expect(ROOM_CODE_ALPHABET).toHaveLength(31);
    expect(new Set(ROOM_CODE_ALPHABET).size).toBe(31);
    for (const ch of "0O1IL") expect(ROOM_CODE_ALPHABET).not.toContain(ch);
  });

  it("makeRoomCode menggunakan rng yang diberi dan hanya aksara abjad", () => {
    expect(makeRoomCode(() => 0)).toBe(ROOM_CODE_ALPHABET[0].repeat(6));
    expect(makeRoomCode(() => 0.999999)).toBe(ROOM_CODE_ALPHABET[30].repeat(6));
    let seed = 7;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const codes = Array.from({ length: 200 }, () => makeRoomCode(rng));
    for (const code of codes) expect(code).toMatch(new RegExp(`^[${ROOM_CODE_ALPHABET}]{6}$`));
    expect(new Set(codes).size).toBeGreaterThan(190);
  });

  it("normaliseRoomCode menerima huruf kecil, ruang dan sempang; menolak yang lain", () => {
    expect(normaliseRoomCode(" abc-def ")).toBe("ABCDEF");
    expect(normaliseRoomCode("ab cd ef")).toBe("ABCDEF");
    expect(normaliseRoomCode("ABCDE")).toBeNull();
    expect(normaliseRoomCode("ABCDEFG")).toBeNull();
    expect(normaliseRoomCode("ABCDE0")).toBeNull();
    expect(normaliseRoomCode("ABCDEI")).toBeNull();
  });
});

describe("D — pengehad kadar", () => {
  it("membenarkan hingga had dalam tetingkap, kemudian menolak", () => {
    const limiter = createLimiter({ limit: 3, windowMs: 1000 });
    expect([0, 100, 200].map((t) => limiter.hit("ip-a", t))).toEqual([true, true, true]);
    expect(limiter.hit("ip-a", 300)).toBe(false);
    expect(limiter.hit("ip-b", 300)).toBe(true);
  });

  it("tetingkap gelongsor: kiraan lama luput", () => {
    const limiter = createLimiter({ limit: 2, windowMs: 1000 });
    expect(limiter.hit("k", 0)).toBe(true);
    expect(limiter.hit("k", 600)).toBe(true);
    expect(limiter.hit("k", 900)).toBe(false);
    expect(limiter.hit("k", 1001)).toBe(true);
  });
});

describe("H — RoomCore: masuk bilik", () => {
  let room: RoomCore;
  beforeEach(() => {
    room = new RoomCore("ABCDEF", 0);
  });

  it("pemain pertama menerima welcome dengan dirinya sendiri", () => {
    const r = room.hello("s1", hello(1, "Ali"), "h1", 10);
    expect(r.ok).toBe(true);
    expect(r.close).toEqual([]);
    expect(to(r.out, "s1")).toEqual([
      { t: "welcome", v: PROTOCOL_VERSION, you: id(1), code: "ABCDEF", players: [{ id: id(1), name: "Ali" }] },
    ]);
    expect(room.players()).toEqual([{ id: id(1), name: "Ali" }]);
  });

  it("pemain kedua: welcome dengan kedua-dua pemain; pemain pertama menerima join", () => {
    room.hello("s1", hello(1, "Ali"), "h1", 10);
    const r = room.hello("s2", hello(2, "Siti"), "h2", 20);
    expect(r.ok).toBe(true);
    const welcome = to(r.out, "s2")[0];
    expect(welcome).toMatchObject({ t: "welcome", you: id(2) });
    expect(welcome.t === "welcome" && welcome.players).toEqual([
      { id: id(1), name: "Ali" },
      { id: id(2), name: "Siti" },
    ]);
    expect(to(r.out, "s1")).toEqual([{ t: "join", player: { id: id(2), name: "Siti" } }]);
  });

  it("versi salah, nama tidak sah dan hello kedua pada soket yang sama ditolak lalu ditutup", () => {
    const v = room.hello("s1", hello(1, "Ali", 2), "h1", 10);
    expect(v).toMatchObject({ ok: false, close: ["s1"] });
    expect(to(v.out, "s1")).toEqual([{ t: "err", code: "versi" }]);
    const n = room.hello("s2", hello(2, "<x>"), "h2", 10);
    expect(to(n.out, "s2")).toEqual([{ t: "err", code: "nama" }]);
    expect(room.players()).toEqual([]);
    room.hello("s3", hello(3, "Abu"), "h3", 10);
    const twice = room.hello("s3", hello(3, "Abu"), "h3", 11);
    expect(twice).toMatchObject({ ok: false, close: ["s3"] });
    expect(to(twice.out, "s3")).toEqual([{ t: "err", code: "mesej" }]);
  });

  it(`bilik penuh pada ${8} pemain bersambung`, () => {
    for (let n = 1; n <= MAX_ROOM_PLAYERS; n++) expect(room.hello(`s${n}`, hello(n), `h${n}`, n).ok).toBe(true);
    const r = room.hello("s9", hello(9), "h9", 9);
    expect(r).toMatchObject({ ok: false, close: ["s9"] });
    expect(to(r.out, "s9")).toEqual([{ t: "err", code: "bilik-penuh" }]);
    expect(room.players()).toHaveLength(MAX_ROOM_PLAYERS);
  });
});

describe("J — RoomCore: identiti dan sambung semula", () => {
  it("playerId dikenali dengan kunci salah ditolak, walaupun pemain itu sudah keluar", () => {
    const room = new RoomCore("ABCDEF", 0);
    room.hello("s1", hello(1, "Ali"), "h1", 10);
    room.leave("s1", 20);
    const r = room.hello("s2", hello(1, "Penyamar"), "salah", 30);
    expect(r).toMatchObject({ ok: false, close: ["s2"] });
    expect(to(r.out, "s2")).toEqual([{ t: "err", code: "kunci-salah" }]);
    expect(room.players()).toEqual([]);
  });

  it("sambung semula dengan kunci betul diterima dan nama dikemas kini", () => {
    const room = new RoomCore("ABCDEF", 0);
    room.hello("s1", hello(1, "Ali"), "h1", 10);
    room.leave("s1", 20);
    expect(room.hello("s2", hello(1, "Ali Baru"), "h1", 30).ok).toBe(true);
    expect(room.players()).toEqual([{ id: id(1), name: "Ali Baru" }]);
  });

  it("tab kedua dengan playerId sama menggantikan soket lama tanpa leave kepada pemain lain", () => {
    const room = new RoomCore("ABCDEF", 0);
    room.hello("s1", hello(1, "Ali"), "h1", 10);
    room.hello("s2", hello(2, "Siti"), "h2", 11);
    const r = room.hello("s3", hello(1, "Ali"), "h1", 12);
    expect(r.ok).toBe(true);
    expect(r.close).toEqual(["s1"]);
    expect(to(r.out, "s1")).toEqual([{ t: "err", code: "diganti" }]);
    expect(to(r.out, "s3")[0]).toMatchObject({ t: "welcome", you: id(1) });
    expect(to(r.out, "s2").filter((m) => m.t === "leave")).toEqual([]);
    expect(room.leave("s1", 13)).toEqual([]);
    expect(room.players()).toEqual([
      { id: id(1), name: "Ali" },
      { id: id(2), name: "Siti" },
    ]);
  });
});

describe("K — RoomCore: keluar dan tamat tempoh", () => {
  it("leave menyiarkan kepada pemain lain; soket tidak dikenali tidak menyiarkan apa-apa", () => {
    const room = new RoomCore("ABCDEF", 0);
    room.hello("s1", hello(1), "h1", 10);
    room.hello("s2", hello(2), "h2", 11);
    expect(room.leave("s2", 20)).toEqual([{ to: ["s1"], msg: { t: "leave", id: id(2) } }]);
    expect(room.leave("s2", 21)).toEqual([]);
    expect(room.leave("tiada", 22)).toEqual([]);
    expect(room.players()).toEqual([{ id: id(1), name: "Pemain 1" }]);
  });

  it("bilik tamat 24 jam selepas kosong (atau selepas dicipta jika tiada sesiapa masuk)", () => {
    expect(ROOM_TTL_MS).toBe(24 * 60 * 60 * 1000);
    const unused = new RoomCore("ABCDEF", 1000);
    expect(unused.expired(1000 + ROOM_TTL_MS - 1)).toBe(false);
    expect(unused.expired(1000 + ROOM_TTL_MS)).toBe(true);

    const room = new RoomCore("ABCDEF", 0);
    room.hello("s1", hello(1), "h1", 10);
    expect(room.expired(10 + 2 * ROOM_TTL_MS)).toBe(false);
    room.leave("s1", 5000);
    expect(room.expired(5000 + ROOM_TTL_MS - 1)).toBe(false);
    expect(room.expired(5000 + ROOM_TTL_MS)).toBe(true);
    room.hello("s2", hello(1), "h1", 6000);
    expect(room.expired(6000 + 2 * ROOM_TTL_MS)).toBe(false);
  });
});

describe("L — RoomCore: had mesej setiap soket", () => {
  it(`${MESSAGE_LIMIT.count} mesej dalam ${MESSAGE_LIMIT.windowMs} ms dibenarkan; yang berikutnya ditolak`, () => {
    expect(MESSAGE_LIMIT).toEqual({ count: 45, windowMs: 3000 });
    const room = new RoomCore("ABCDEF", 0);
    room.hello("s1", hello(1), "h1", 0);
    room.hello("s2", hello(2), "h2", 0);
    for (let i = 0; i < 45; i++) expect(room.allow("s1", 1000 + i * 40)).toBe(true);
    expect(room.allow("s1", 2900)).toBe(false);
    expect(room.allow("s2", 2900)).toBe(true);
  });

  it("5 mesej sesaat (kadar 047b) tidak pernah ditolak", () => {
    const room = new RoomCore("ABCDEF", 0);
    room.hello("s1", hello(1), "h1", 0);
    for (let t = 0; t < 60_000; t += 200) expect(room.allow("s1", t)).toBe(true);
  });
});

describe("M — RoomCore: snapshot untuk hibernasi", () => {
  it("snapshot boleh disiri JSON dan dipulihkan tanpa kehilangan pemain, kunci atau soket", () => {
    const room = new RoomCore("ABCDEF", 0);
    room.hello("s1", hello(1, "Ali"), "h1", 10);
    room.hello("s2", hello(2, "Siti"), "h2", 11);
    room.leave("s2", 12);
    const restored = new RoomCore("ABCDEF", 99, JSON.parse(JSON.stringify(room.snapshot())));
    expect(restored.code).toBe("ABCDEF");
    expect(restored.players()).toEqual([{ id: id(1), name: "Ali" }]);
    const bad = restored.hello("s3", hello(2, "Siti"), "salah", 20);
    expect(to(bad.out, "s3")).toEqual([{ t: "err", code: "kunci-salah" }]);
    const back = restored.hello("s4", hello(2, "Siti"), "h2", 21);
    expect(to(back.out, "s1")).toEqual([{ t: "join", player: { id: id(2), name: "Siti" } }]);
    expect(restored.leave("s1", 30)).toEqual([{ to: ["s4"], msg: { t: "leave", id: id(1) } }]);
  });

  it("snapshot tidak menyimpan rahsia mentah", () => {
    const room = new RoomCore("ABCDEF", 0);
    room.hello("s1", hello(1), "h1", 10);
    expect(JSON.stringify(room.snapshot())).not.toContain(hello(1).secret);
  });
});

describe("N — identiti peranti", () => {
  beforeEach(() => localStorage.clear());

  it("dijana sekali, disimpan dalam localStorage dan digunakan semula", () => {
    const first = onlineIdentity();
    expect(first.playerId).toMatch(UUID);
    expect(first.secret).toMatch(SECRET);
    expect(ONLINE_ID_KEY).toBe("mks-online-id");
    expect(localStorage.getItem(ONLINE_ID_KEY)).not.toBeNull();
    expect(onlineIdentity()).toEqual(first);
  });

  it("nilai rosak dijana semula", () => {
    localStorage.setItem(ONLINE_ID_KEY, "{rosak");
    const fresh = onlineIdentity();
    expect(fresh.playerId).toMatch(UUID);
    localStorage.setItem(ONLINE_ID_KEY, JSON.stringify({ playerId: "x", secret: "y" }));
    expect(onlineIdentity().playerId).toMatch(UUID);
  });

  it("dua peranti (storan berasingan) mendapat identiti berbeza", () => {
    const a = onlineIdentity();
    localStorage.clear();
    expect(onlineIdentity().playerId).not.toBe(a.playerId);
  });
});

describe("O — onlineEndpoint", () => {
  it("menyambung asas dan laluan tanpa garis miring berganda", () => {
    expect(onlineEndpoint("/bilik", "http://127.0.0.1:8787")).toBe("http://127.0.0.1:8787/bilik");
    expect(onlineEndpoint("/bilik", "https://mks-online.contoh.workers.dev/")).toBe(
      "https://mks-online.contoh.workers.dev/bilik",
    );
    expect(onlineEndpoint("/sihat", "http://127.0.0.1:8787///")).toBe("http://127.0.0.1:8787/sihat");
  });

  it("tanpa URL pelayan → ralat, bukan permintaan ke laman sendiri", () => {
    expect(() => onlineEndpoint("/bilik", "")).toThrow();
  });
});

describe("S — sempadan kod dikongsi", () => {
  const sources = import.meta.glob<string>(["../online/*.ts", "!../online/*.test.ts"], {
    query: "?raw",
    import: "default",
    eager: true,
  });
  const files = Object.keys(sources).map((path) => path.replace("../online/", ""));

  it("src/online mengandungi modul tulen yang dituntut", () => {
    for (const f of ["protocol.ts", "room-code.ts", "limiter.ts", "room-core.ts"]) expect(files).toContain(f);
  });

  it("modul dalam src/online hanya mengimport satu sama lain (tiada React, three, zustand, store atau DOM)", () => {
    for (const [path, src] of Object.entries(sources)) {
      const specifiers = [...src.matchAll(/\bfrom\s+["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)].map(
        (m) => m[1] ?? m[2],
      );
      for (const s of specifiers) expect(s, `${path} mengimport ${s}`).toMatch(/^(\.\/|@\/online\/)/);
      expect(src, `${path} menyentuh DOM`).not.toMatch(/\b(window|document|localStorage)\b/);
    }
  });
});
