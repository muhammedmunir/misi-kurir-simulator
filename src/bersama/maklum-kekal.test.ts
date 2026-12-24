import { describe, expect, it } from "vitest";
import { bacaMaklum, kunciPemilikSah } from "./maklum-kekal";
import { PemainKekal } from "./pemain-kekal";
import { padamkan } from "./urus-kekal";

const sah = {
  id: "a1-b2",
  createdAt: 5,
  appVersion: "0.0.0-alpha",
  scene: "menu",
  rating: 4,
  confusion: ["wang"],
  note: "Susah <b>cari</b> rumah",
  gameMinutes: 480.6,
  deliveries: 3,
};
const baca = (ubah: object) => bacaMaklum(JSON.stringify({ ...sah, ...ubah }), 1000);

describe("maklum balas pada pelayan", () => {
  it("memakai jam pelayan dan hanya menyalin medan yang dikenali", () => {
    expect(baca({ playerId: "rahsia", ip: "1.2.3.4" })).toEqual({ ...sah, createdAt: 1000, gameMinutes: 480 });
  });
  it("menerima medan permainan yang kosong", () => {
    expect(baca({ gameMinutes: null, deliveries: "x" })).toMatchObject({ gameMinutes: null, deliveries: null });
  });
  it.each([
    [{ rating: 6 }],
    [{ rating: "4" }],
    [{ note: "a".repeat(301) }],
    [{ note: undefined }],
    [{ confusion: ["tidak-wujud"] }],
    [{ confusion: "wang" }],
    [{ id: "../../x" }],
    [{ id: "" }],
    [{ appVersion: "<script>" }],
    [{ sampah: "x".repeat(5000) }],
  ])("menolak %j", (ubah) => expect(baca(ubah)).toBeNull());
  it.each(["", "null", "[]", "{", '"teks"', "7"])("menolak badan %j", (badan) =>
    expect(bacaMaklum(badan, 1000)).toBeNull(),
  );
});

describe("kunci pemilik", () => {
  const kunci = "ayat rahsia pemilik é";
  it("menerima kunci tepat sahaja", async () => {
    expect(await kunciPemilikSah(kunci, `Bearer ${encodeURIComponent(kunci)}`)).toBe(true);
    for (const kepala of [null, "", "Bearer ", "Bearer salah", `Basic ${kunci}`, "Bearer %E0%A4%A"])
      expect(await kunciPemilikSah(kunci, kepala)).toBe(false);
  });
  it("menolak semua apabila kunci tiada atau terlalu pendek", async () => {
    expect(await kunciPemilikSah(undefined, "Bearer undefined")).toBe(false);
    expect(await kunciPemilikSah("pendek", "Bearer pendek")).toBe(false);
  });
});

describe("padam rekod pemain", () => {
  const playerId = "3f0c1c9e-7d0e-4a44-9b43-0d5b8d6d1a11";
  const secret = "0123456789abcdef0123456789abcdef";
  it("memerlukan kunci yang sah dan boleh diulang", async () => {
    let rekod: PemainKekal | undefined;
    const padam = async (_id: string, hash: string) => {
      rekod ??= new PemainKekal({ hash, money: 5, xp: 0, delivered: 0, vehicles: [], kod: "k" }, () => {});
      return rekod.padam(hash) !== null;
    };
    const badan = JSON.stringify({ playerId, secret });
    expect(await padamkan(padam, badan)).toBe(true);
    expect(rekod?.profil()).toBeNull();
    expect(await padamkan(padam, badan)).toBe(true);
    for (const salah of ["", "null", "{}", JSON.stringify({ playerId, secret: "x" })])
      expect(await padamkan(padam, salah)).toBe(false);
  });
  it("nombor yang rekodnya dipadam tidak boleh dicipta semula oleh peranti lain", () => {
    const solo = {
      salasilah: playerId,
      wang: 900,
      xp: 0,
      bersihWang: 900,
      bersihXp: 0,
      serahan: 0,
      hasil: 0,
      kenderaan: [],
    };
    const rekod = new PemainKekal({ hash: "a", money: 5, xp: 0, delivered: 0, vehicles: [], lain: ["b"] }, () => {});
    rekod.padam("a");
    expect(rekod.buka("b")).toBeNull();
    expect(rekod.selaras("b", solo, 0)).toBe("dipadam");
    expect(rekod.profil()).toBeNull();
    const kosong = new PemainKekal(undefined, () => {});
    expect(kosong.padam("x")).toEqual({});
    expect(kosong.buka("a")?.money).toBe(500);
  });
  it("menolak kunci peranti lain dan mengekalkan rekod", () => {
    const rekod = new PemainKekal({ hash: "a", money: 5, xp: 0, delivered: 0, vehicles: [], kod: "k" }, () => {});
    expect(rekod.padam("b")).toBeNull();
    expect(rekod.profil()?.money).toBe(5);
    expect(rekod.padam("a")).toEqual({ kod: "k" });
  });
});
