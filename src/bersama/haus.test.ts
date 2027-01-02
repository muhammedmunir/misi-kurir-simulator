import { type HausMessage, parseClientMessage } from "@/online/protocol";
import { describe, expect, it } from "vitest";
import { gabungHaus, laksanaHaus } from "./haus";
import { PemainKekal, type RekodPemain } from "./pemain-kekal";

const BENGKEL = { x: 60, z: -11 };
const PAM = { x: -20, z: -132 };
const CAS = { x: -148, z: 100 };
const TUKAR = { x: -20, z: 10 };
const mesej = (lain: Partial<HausMessage> = {}): HausMessage => ({
  t: "kekal",
  a: "haus",
  id: "kapcai-110",
  k: 50,
  n: 0.5,
  ...lain,
});
const rekod = (money = 500, haus = {}) => ({ money, vehicles: ["basikal", "kapcai-110", "gen-2-matic"], haus });

describe("haus kenderaan dalam akaun", () => {
  it("laporan haus hanya boleh menurunkan nilai", () => {
    const r = rekod(500, { "kapcai-110": [60, 0.4] });
    expect(laksanaHaus(r, mesej({ k: 100, n: 1 }), undefined)).toEqual({ ok: true, money: 500, nilai: [60, 0.4] });
    expect(laksanaHaus(r, mesej({ k: 30, n: 0.1 }), undefined)).toMatchObject({ nilai: [30, 0.1] });
    expect(laksanaHaus(r, mesej({ id: "lori-kargo" }), undefined)).toEqual({ ok: false, e: "kenderaan" });
  });

  it("servis dibayar di bengkel sahaja, dengan harga pelayan", () => {
    expect(laksanaHaus(rekod(), mesej({ b: "servis" }), PAM)).toEqual({ ok: false, e: "jauh" });
    expect(laksanaHaus(rekod(), mesej({ b: "servis" }), undefined)).toEqual({ ok: false, e: "jauh" });
    // 4% daripada RM800, separuh haus.
    expect(laksanaHaus(rekod(), mesej({ b: "servis" }), BENGKEL)).toEqual({ ok: true, money: 484, nilai: [100, 0.5] });
    expect(laksanaHaus(rekod(3), mesej({ b: "servis" }), BENGKEL)).toEqual({ ok: false, e: "wang" });
  });

  it("petrol di pam, cas di stesen cas dan tukar di stesen tukar", () => {
    const isi = laksanaHaus(rekod(), mesej({ b: "isi", ke: 1 }), PAM);
    expect(isi).toMatchObject({ ok: true, nilai: [50, 1] });
    if (isi.ok) expect(isi.money).toBeLessThan(500);
    expect(laksanaHaus(rekod(), mesej({ b: "isi", ke: 1 }), CAS)).toEqual({ ok: false, e: "jauh" });
    expect(laksanaHaus(rekod(), mesej({ b: "isi", ke: 0.2 }), PAM)).toEqual({ ok: false, e: "belum-perlu" });
    expect(laksanaHaus(rekod(), mesej({ b: "tukar" }), TUKAR)).toEqual({ ok: false, e: "belum-perlu" });
    const gen = { id: "gen-2-matic" };
    const cas = laksanaHaus(rekod(), mesej({ ...gen, b: "isi", ke: 1 }), CAS);
    const tukar = laksanaHaus(rekod(), mesej({ ...gen, b: "tukar" }), TUKAR);
    if (!cas.ok || !tukar.ok) throw new Error("ditolak");
    expect(500 - tukar.money).toBeCloseTo(2 * (500 - cas.money), 1);
  });

  it("tundaan memindahkan pemain, dan hanya untuk kenderaan yang mati", () => {
    expect(laksanaHaus(rekod(), mesej({ b: "tunda" }), PAM)).toEqual({ ok: false, e: "belum-perlu" });
    expect(laksanaHaus(rekod(), mesej({ b: "tunda", k: 5 }), PAM)).toMatchObject({
      ok: true,
      money: 490,
      pindah: BENGKEL,
    });
    const bateri = laksanaHaus(rekod(0), mesej({ id: "gen-2-matic", b: "tunda", n: 0 }), { x: -140, z: 90 });
    expect(bateri).toMatchObject({ ok: true, money: 0, nilai: [50, 0.15], pindah: { x: -148, z: 99 } });
    expect(laksanaHaus(rekod(), mesej({ b: "petrol" }), PAM)).toEqual({ ok: false, e: "belum-perlu" });
    expect(laksanaHaus(rekod(), mesej({ b: "petrol", n: 0 }), { x: 0, z: 0 })).toMatchObject({ ok: true });
  });

  it("baiki asas percuma hanya apabila wang tidak cukup untuk servis", () => {
    expect(laksanaHaus(rekod(), mesej({ b: "tampal", k: 5 }), BENGKEL)).toEqual({ ok: false, e: "belum-perlu" });
    expect(laksanaHaus(rekod(1), mesej({ b: "tampal", k: 5 }), BENGKEL)).toMatchObject({ money: 1, nilai: [20, 0.5] });
  });

  it("mesej yang rosak ditolak", () => {
    const baca = (lain: object) => parseClientMessage(JSON.stringify({ ...mesej(), ...lain }));
    expect(baca({})).toEqual(mesej());
    for (const lain of [{ k: 101 }, { k: "5" }, { n: -1 }, { n: 1.1 }, { b: "percuma" }, { ke: 2 }, { id: 3 }])
      expect(baca(lain)).toBeNull();
  });
});

describe("armada solo dan online yang sama", () => {
  it("solo yang sudah melihat perubahan online menang; yang belum menerima nilai akaun", () => {
    const akaun = { haus: { basikal: [90, 1] }, hausRev: 3 };
    expect(gabungHaus(akaun, { haus: { basikal: [70, 1] }, hausRev: 3 })).toEqual({
      haus: { basikal: [70, 1] },
      hausRev: 3,
    });
    expect(gabungHaus(akaun, { haus: { basikal: [70, 1], "kapcai-110": [40, 0.2] }, hausRev: 2 })).toEqual({
      haus: { basikal: [90, 1], "kapcai-110": [40, 0.2] },
      hausRev: 3,
    });
  });
  it("klien lama tidak menyentuhnya, dan permainan baharu menggantikannya", () => {
    const akaun = { haus: { basikal: [90, 1] }, hausRev: 3 };
    expect(gabungHaus(akaun, {})).toEqual(akaun);
    expect(gabungHaus(akaun, { haus: { basikal: [100, 1] }, ganti: true })).toEqual({
      haus: { basikal: [100, 1] },
      hausRev: 0,
    });
  });
  it("setiap perubahan dalam bilik menaikkan nombornya", () => {
    let r: RekodPemain | undefined;
    const p = new PemainKekal(undefined, (baharu) => {
      r = baharu;
    });
    p.buka("h");
    p.haus(mesej({ id: "basikal", k: 80, n: 1 }), undefined);
    p.haus(mesej({ id: "basikal", k: 80, n: 1, b: "servis" }), BENGKEL);
    expect(r).toMatchObject({ haus: { basikal: [100, 1] }, hausRev: 2 });
    expect(p.haus(mesej(), undefined)).toMatchObject({ ok: false, e: "kenderaan" });
  });
  it("bayaran yang ditolak tidak memulihkan haus yang dilaporkan bersamanya", () => {
    const p = new PemainKekal(undefined, () => {});
    p.buka("h");
    const jauh = p.haus(mesej({ id: "basikal", k: 55, n: 1, b: "servis" }), undefined);
    expect(jauh).toMatchObject({ ok: false, e: "jauh", profil: { money: 500, haus: { basikal: [55, 1] } } });
  });
});
