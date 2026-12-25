import { CAR_BODIES } from "@/vehicles/car-body";
import { describe, expect, it } from "vitest";
import { type KenderaanBerhenti, denganSisi, langkahElak } from "./elak-parkir";
import { type NPCTrafficVehicle, updateNPCTraffic } from "./npc-traffic";

const MOTOR = { length: 2, width: 0.9 };
const kereta = (paksi: "x" | "z", arah: 1 | -1, s: number, speed: number): NPCTrafficVehicle => ({
  id: "a",
  position: paksi === "z" ? { x: 3 * arah, z: s } : { x: s, z: -3 * arah },
  heading: (paksi === "z" ? 0 : Math.PI / 2) + (arah === 1 ? 0 : Math.PI),
  speed,
  cruise: 5,
  color: "",
  roadAxis: paksi,
  roadValue: 0,
  direction: arah,
});

type Kotak = { x: number; z: number; heading: number; width: number; length: number };
/** Jurang antara dua segi empat berputar (paksi pemisah); negatif bermaksud bertindih. */
function jurang(a: Kotak, b: Kotak): number {
  let terbesar = Number.NEGATIVE_INFINITY;
  for (const h of [a.heading, a.heading + Math.PI / 2, b.heading, b.heading + Math.PI / 2]) {
    const ux = Math.sin(h);
    const uz = Math.cos(h);
    const separuh = (k: Kotak) =>
      (Math.abs(Math.sin(k.heading) * ux + Math.cos(k.heading) * uz) * k.length +
        Math.abs(Math.cos(k.heading) * ux - Math.sin(k.heading) * uz) * k.width) /
      2;
    terbesar = Math.max(terbesar, Math.abs((a.x - b.x) * ux + (a.z - b.z) * uz) - separuh(a) - separuh(b));
  }
  return terbesar;
}

function jalan(v: NPCTrafficVehicle, k: KenderaanBerhenti, saat = 14) {
  let kini = v;
  let sempit = Number.POSITIVE_INFINITY;
  let bertentangan = Number.POSITIVE_INFINITY;
  for (let i = 0; i < saat * 60; i++) {
    const lalu = kini.position;
    [kini] = updateNPCTraffic([kini], 1 / 60, { kenderaan: k });
    langkahElak(kini, Math.hypot(kini.position.x - lalu.x, kini.position.z - lalu.z), k);
    const p = denganSisi(kini);
    const badan = { ...p.position, heading: p.heading, width: 1.9, length: 4.6 };
    sempit = Math.min(sempit, jurang(badan, k));
    const lawan =
      v.roadAxis === "z" ? { x: -3 * v.direction, z: p.position.z } : { x: p.position.x, z: 3 * v.direction };
    const heading = v.roadAxis === "z" ? 0 : Math.PI / 2;
    bertentangan = Math.min(bertentangan, jurang(badan, { ...lawan, heading, width: 1.9, length: 4.6 }));
  }
  return { akhir: kini, sempit, bertentangan };
}

describe("trafik mengelilingi kenderaan yang diparkir", () => {
  const badan = { motor: MOTOR, ...CAR_BODIES };
  for (const [nama, saiz] of Object.entries(badan))
    for (const paksi of ["x", "z"] as const)
      for (const arah of [1, -1] as const)
        it(`${nama} di petak penghantaran, jalan ${paksi} arah ${arah}`, () => {
          const k: KenderaanBerhenti = {
            x: paksi === "z" ? 2 * arah : -20,
            z: paksi === "z" ? -20 : -2 * arah,
            heading: paksi === "z" ? 0 : Math.PI / 2,
            ...saiz,
            dinaiki: false,
          };
          const { akhir, sempit, bertentangan } = jalan(kereta(paksi, arah, -20 - 28 * arah, 5), k);
          const s = paksi === "z" ? akhir.position.z : akhir.position.x;
          expect(arah * (s + 20)).toBeGreaterThan(7);
          expect(sempit).toBeGreaterThan(0.1);
          expect(bertentangan).toBeGreaterThan(0.1);
        });

  it("kereta yang berhenti 7 m di belakang kenderaan masih boleh melepasinya", () => {
    const k = { x: 2, z: -20, heading: 0, ...CAR_BODIES.kereta, dinaiki: false };
    const { akhir, sempit } = jalan(kereta("z", 1, -27, 0), k);
    expect(akhir.position.z).toBeGreaterThan(-10);
    expect(sempit).toBeGreaterThan(-0.05);
  });

  it("kenderaan yang melintang menutup lorong: kereta berhenti sebelumnya", () => {
    const k = { x: 2, z: -20, heading: Math.PI / 2, ...CAR_BODIES.lori, dinaiki: false };
    const { akhir, sempit } = jalan(kereta("z", 1, -38, 5), k);
    expect(akhir.speed).toBe(0);
    expect(sempit).toBeGreaterThan(0.2);
  });

  it("kenderaan di tepi jalan atau di lorong bertentangan tidak mengubah laluan", () => {
    for (const x of [5.6, -3]) {
      const k = { x, z: -20, heading: 0, ...MOTOR, dinaiki: false };
      expect(jalan(kereta("z", 1, -38, 5), k, 4).akhir.sisi ?? 0).toBe(0);
    }
  });

  it("pemain yang masih duduk di atas kenderaan tidak dipintas dari belakang", () => {
    const k = { x: 2, z: -20, heading: 0, ...MOTOR, dinaiki: true };
    let v = kereta("z", 1, -38, 5);
    for (let i = 0; i < 480; i++) {
      const z = v.position.z;
      [v] = updateNPCTraffic([v], 1 / 60, { player: k, kenderaan: k });
      langkahElak(v, v.position.z - z, k);
    }
    expect(v.sisi ?? 0).toBe(0);
    expect(v.position.z).toBeLessThanOrEqual(-27 + 1e-6);
  });

  /** Kereta yang sudah menyerong melepasi kenderaan, dengan pusatnya `belakang` meter di belakang. */
  const sedangMemintas = (k: KenderaanBerhenti, belakang: number) => {
    let v = kereta("z", 1, -48, 5);
    while (v.position.z < k.z - belakang) {
      const z = v.position.z;
      [v] = updateNPCTraffic([v], 1 / 60, { kenderaan: k });
      langkahElak(v, v.position.z - z, k);
    }
    expect(v.sisi).toBeLessThan(-1);
    return v;
  };

  it.each([6, 4, 2, 0.5])("kereta %s m di belakang yang sedang memintas terus lalu apabila pemain naik motor", (b) => {
    const k = { x: 2, z: -20, heading: 0, ...MOTOR, dinaiki: false };
    let v = sedangMemintas(k, b);
    const naik = { ...k, dinaiki: true };
    let sempit = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 480; i++) {
      const z = v.position.z;
      [v] = updateNPCTraffic([v], 1 / 60, { player: naik, kenderaan: naik });
      langkahElak(v, v.position.z - z, naik);
      const p = denganSisi(v);
      sempit = Math.min(sempit, jurang({ ...p.position, heading: p.heading, width: 1.9, length: 4.6 }, naik));
    }
    expect(v.position.z).toBeGreaterThan(-10);
    expect(sempit).toBeGreaterThan(0.1);
  });

  it("kereta perlahan di sebelah tidak memotong balik ke arah pemain yang mula bergerak", () => {
    /** Jurang paling sempit; `kesan` ialah keadaan kenderaan yang diberitahu kepada trafik semasa pemain memandu. */
    const pandu = (kesan: (k: KenderaanBerhenti) => KenderaanBerhenti | undefined) => {
      let k: KenderaanBerhenti = { x: 2, z: -20, heading: 0, ...CAR_BODIES.kereta, dinaiki: false };
      let v: NPCTrafficVehicle = { ...sedangMemintas(k, 1), speed: 3, cruise: 3 };
      let sempit = Number.POSITIVE_INFINITY;
      let laju = 0;
      for (let i = 0; i < 90; i++) {
        laju = Math.min(8, laju + 5 / 60);
        k = { ...k, z: k.z + laju / 60, dinaiki: true };
        const kenderaan = laju > 1 ? kesan(k) : k;
        const z = v.position.z;
        [v] = updateNPCTraffic([v], 1 / 60, { player: k, kenderaan });
        langkahElak(v, v.position.z - z, kenderaan);
        const p = denganSisi(v);
        sempit = Math.min(sempit, jurang({ ...p.position, heading: p.heading, width: 1.9, length: 4.6 }, k));
      }
      return sempit;
    };
    // Tanpa maklumat kenderaan, kereta itu kembali ke lorong dan bergesel.
    expect(pandu(() => undefined)).toBeLessThan(0);
    expect(pandu((k) => ({ ...k, bergerak: true }))).toBeGreaterThan(0.1);
  });

  it("kereta di lorongnya tidak mula mengelak kenderaan yang sedang dipandu", () => {
    const k = { x: 2, z: -20, heading: 0, ...MOTOR, dinaiki: true, bergerak: true };
    const v = kereta("z", 1, -27, 5);
    langkahElak(v, 0.1, k);
    expect(v.sisi ?? 0).toBe(0);
  });
});

describe("pusingan U di hujung jalan", () => {
  it.each([
    [0, 160, 0],
    [2, 158, Math.PI / 2],
    [-3, 156, 0],
    [3, 161, 1],
  ])("kereta berpatah balik sebelum kenderaan yang diparkir di (%d, %d)", (x, z, heading) => {
    for (const arah of [1, -1] as const) {
      const k = { x: x * arah, z: z * arah, heading, dinaiki: false, ...MOTOR };
      let v = kereta("z", arah, 125 * arah, 5);
      let sempit = Number.POSITIVE_INFINITY;
      for (let i = 0; i < 20 * 60 && v.direction === arah; i++) {
        const lalu = v.position;
        v = updateNPCTraffic([v], 1 / 60, { kenderaan: k })[0];
        langkahElak(v, Math.hypot(v.position.x - lalu.x, v.position.z - lalu.z), k);
        const p = denganSisi(v);
        sempit = Math.min(sempit, jurang({ ...p.position, heading: p.heading, width: 1.9, length: 4.6 }, k));
      }
      expect(v.direction).toBe(-arah);
      expect(sempit).toBeGreaterThan(0.15);
    }
  });
});
