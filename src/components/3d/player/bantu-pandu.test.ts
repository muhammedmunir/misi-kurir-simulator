import type { TujuPandu } from "@/navigation/tuju-pandu";
import { type Chassis, stepMotor } from "@/vehicles/motor-physics";
import { describe, expect, it } from "vitest";
import { LAJU_BANDAR, LAJU_HALAMAN, LAJU_SELEKOH, bantuPandu, keadaanBantu } from "./bantu-pandu";
import type { PlayerInput } from "./input";

const DT = 1 / 60;
const PUNCAK = 24;
/** Jalankan motor dari lorong x = 3; `jari` memberi input bagi setiap bingkai. */
function tunggang(
  saat: number,
  jari: (m: { x: number; z: number; heading: number; speed: number }, t: number) => Partial<PlayerInput>,
  mula: { heading?: number; speed?: number; x?: number; z?: number } = {},
  bantu = true,
  tuju: (m: { x: number; z: number; heading: number }) => TujuPandu | null = () => null,
) {
  const m = { x: 3, z: 0, heading: 0, speed: 0, steer: 0, lean: 0, ...mula };
  const jejak: { x: number; z: number; heading: number; speed: number }[] = [];
  const keadaan = keadaanBantu();
  for (let t = 0; t < saat; t += DT) {
    const asal = { forward: 0, right: 0, sprint: false, brake: false, sentuh: true, ...jari(m, t) };
    const i = bantu ? bantuPandu(asal, m, PUNCAK, "motor", DT, keadaan, [], tuju(m)) : asal;
    Object.assign(
      m,
      stepMotor(m, { throttle: i.forward, steer: i.right, handBrake: i.brake }, DT, false, {
        speedFactor: PUNCAK / 25,
      }),
    );
    m.x += Math.sin(m.heading) * m.speed * DT;
    m.z += Math.cos(m.heading) * m.speed * DT;
    jejak.push({ x: m.x, z: m.z, heading: m.heading, speed: m.speed });
  }
  return { m, jejak };
}
/** Pemain baharu: tolak terus, mula membelok di tepi simpang z = 40, lepaskan apabila hampir lurus. */
const belokDari = (mula: number) => (m: { z: number; heading: number }) => ({
  forward: 1,
  santai: true,
  right: m.z > mula && m.heading < Math.PI / 2 - 0.25 ? -1 : 0,
});

const belokKiri = belokDari(34);

describe("bantuan memandu di telefon", () => {
  it("papan kekunci tidak disentuh", () => {
    const i = { forward: 1, right: 1, sprint: false, brake: false };
    expect(bantuPandu(i, { x: 0, z: 0, heading: 0.1, speed: 20 }, PUNCAK)).toBe(i);
  });

  it("hendal kekal pada laju bandar, pedal minyak sampai laju puncak", () => {
    const santai = tunggang(12, () => ({ forward: 1, santai: true })).m.speed;
    expect(santai).toBeGreaterThan(LAJU_BANDAR - 1.5);
    expect(santai).toBeLessThanOrEqual(LAJU_BANDAR + 0.5);
    expect(tunggang(12, () => ({ forward: 1 })).m.speed).toBeGreaterThan(PUNCAK - 2);
  });

  it("selekoh 90 darjah di simpang kekal di atas jalan; tanpa bantuan ia terbabas", () => {
    const luar = (jejak: { x: number; z: number }[]) =>
      Math.max(...jejak.filter((p) => p.x > 8).map((p) => Math.abs(p.z - 40)));
    const dengan = tunggang(9, belokKiri);
    expect(luar(dengan.jejak)).toBeLessThan(6);
    expect(Math.abs(dengan.m.heading - Math.PI / 2)).toBeLessThan(0.03);
    expect(luar(tunggang(9, belokKiri, {}, false).jejak)).toBeGreaterThan(6);
  });

  it.each([30, 34, 38, 39])("masih selamat apabila mula membelok di z = %s", (mula) => {
    const { jejak } = tunggang(9, belokDari(mula));
    const z = jejak.filter((p) => p.x > 9).map((p) => p.z);
    expect(Math.min(...z)).toBeGreaterThan(33);
    expect(Math.max(...z)).toBeLessThan(47);
  });

  it("motor diperlahankan sendiri semasa stereng dipusing penuh pada laju tinggi", () => {
    const { m } = tunggang(1.5, () => ({ forward: 1, right: 1 }), { speed: PUNCAK });
    expect(m.speed).toBeLessThan(LAJU_SELEKOH + 2);
  });

  it("arah diluruskan di atas jalan, tetapi tidak di luar jalan atau semasa ibu jari membelok", () => {
    const keadaan = { x: 3, z: 15, heading: 0.2, speed: 10 };
    const i = { forward: 1, right: 0, sprint: false, brake: false, sentuh: true };
    expect(bantuPandu(i, keadaan, PUNCAK).right).toBeGreaterThan(0);
    expect(bantuPandu(i, { ...keadaan, x: 20 }, PUNCAK).right).toBe(0);
    expect(bantuPandu({ ...i, right: -0.1 }, keadaan, PUNCAK).right).toBe(-0.1);
    expect(bantuPandu(i, { ...keadaan, heading: 0.7 }, PUNCAK).right).toBe(0);
  });
});

/** Ibu jari manusia: mula pada jarak yang tidak tepat, melihat 0.25 s lewat, kemudian membetulkan arah. */
function selekohManusia(sisi: number, puncak: number, casis: Chassis, rawak: () => number) {
  const normal = () => Math.sqrt(-2 * Math.log(rawak() || 1e-9)) * Math.cos(2 * Math.PI * rawak());
  const mula = 31 + normal() * 3.5;
  const lepas = Math.PI / 2 - 0.35 + normal() * 0.3;
  const kuat = 0.75 + rawak() * 0.25;
  const m = { x: 3, z: 0, heading: 0, speed: 8, steer: 0, lean: 0 };
  const keadaan = keadaanBantu();
  const arah: number[] = [];
  let ibu = 0;
  let fasa = 0;
  let luar = 0;
  for (let t = 0; t < 9 && Math.abs(m.x) < 32; t += DT) {
    arah.push(-sisi * m.heading);
    const dilihat = arah[Math.max(0, arah.length - 15)];
    if (fasa === 0 && m.z > mula) fasa = 1;
    if (fasa === 1 && dilihat > lepas) fasa = 2;
    const ralat = Math.PI / 2 - dilihat;
    const jari =
      fasa === 1 ? kuat : fasa === 2 && Math.abs(ralat) > 0.17 ? Math.max(-0.6, Math.min(0.6, ralat * 1.2)) : 0;
    ibu += (sisi * jari - ibu) * (DT / 0.07);
    if (Math.abs(ibu) < 0.02) ibu = 0;
    const asal = { forward: 1, right: ibu, sprint: false, brake: false, sentuh: true, santai: true };
    const i = bantuPandu(asal, m, puncak, casis, DT, keadaan);
    const kawalan = { throttle: i.forward, steer: i.right, handBrake: i.brake };
    Object.assign(m, stepMotor(m, kawalan, DT, false, { speedFactor: puncak / 25, chassis: casis }));
    m.x += Math.sin(m.heading) * m.speed * DT;
    m.z += Math.cos(m.heading) * m.speed * DT;
    luar = Math.max(luar, Math.min(Math.abs(m.x), Math.abs(m.z - 40)) - 6);
  }
  return luar < 0.3 && Math.abs(-sisi * m.heading - Math.PI / 2) < 0.25;
}

describe("selekoh berpandu", () => {
  it.each([
    ["basikal", 8, "motor", 0.92],
    ["kapcai", 24, "motor", 0.92],
    ["kereta", 30, "kereta", 0.92],
    ["van", 26, "van", 0.92],
    ["lori", 22, "lori", 0.85],
  ] as const)("%s: ibu jari yang tidak tepat tetap mengambil selekoh dengan bersih", (_, puncak, casis, sekurang) => {
    let b = 7;
    const rawak = () => {
      b = (b * 16807) % 2147483647;
      return b / 2147483647;
    };
    for (const sisi of [-1, 1]) {
      const bersih = Array.from({ length: 200 }, () => selekohManusia(sisi, puncak, casis, rawak)).filter(Boolean);
      expect(bersih.length / 200).toBeGreaterThan(sekurang);
    }
  });

  it("ibu jari yang ditahan terlalu lama tidak memusingkan kenderaan, dan masuk ke lorong kiri", () => {
    const { m } = tunggang(6, (p) => ({ forward: 1, santai: true, right: p.z > 30 && p.x < 16 ? -1 : 0 }));
    expect(Math.abs(m.heading - Math.PI / 2)).toBeLessThan(0.05);
    expect(Math.abs(m.z - 37)).toBeLessThan(1);
  });

  it("menarik brek sedikit di tengah selekoh memperlahankan motor tanpa membatalkan selekoh", () => {
    const { m, jejak } = tunggang(8, (p) => {
      const tengah = p.heading > 0.3 && p.heading < 1 && p.speed > 3;
      return { forward: tengah ? -0.2 : 1, santai: !tengah, right: p.z > 30 && p.x < 9 ? -1 : 0 };
    });
    expect(Math.abs(m.heading - Math.PI / 2)).toBeLessThan(0.05);
    expect(Math.abs(m.z - 37)).toBeLessThan(1);
    expect(Math.max(...jejak.map((p) => p.z))).toBeLessThan(44);
  });

  it("jauh dari simpang, stereng penuh kekal milik pemain dan boleh membuat pusingan U", () => {
    const { m } = tunggang(4, () => ({ forward: 1, santai: true, right: 1 }), { z: 8, speed: 4 });
    expect(Math.abs(m.heading)).toBeGreaterThan(Math.PI);
  });

  it.each([1.5, 2, 2.6])(
    "pusingan U dari petak parkir kembali ke lorong kiri walaupun ibu jari ditahan %s s",
    (lama) => {
      const mula = { z: 20, speed: 0 };
      const { m } = tunggang(
        7,
        (_, t) => ({ forward: 1, santai: true, right: t > 0.6 && t < 0.6 + lama ? 1 : 0 }),
        mula,
      );
      expect(Math.cos(m.heading)).toBeLessThan(-0.98);
      expect(m.x).toBeGreaterThan(-6);
      expect(m.x).toBeLessThan(0);
    },
  );

  it.each([7.5, -7.5])("di kaki lima (x = %s), motor turun semula ke jalan apabila ibu jari di tengah", (x) => {
    const keadaan = keadaanBantu();
    const m = { x, z: 10, heading: 0.1, speed: 3, steer: 0, lean: 0 };
    for (let t = 0; t < 4; t += DT) {
      const asal = { forward: 1, right: 0, sprint: false, brake: false, sentuh: true, santai: true };
      const i = bantuPandu(asal, m, 8, "motor", DT, keadaan);
      Object.assign(m, stepMotor(m, { throttle: i.forward, steer: i.right, handBrake: false }, DT, false, {}));
      m.x += Math.sin(m.heading) * m.speed * DT;
      m.z += Math.cos(m.heading) * m.speed * DT;
    }
    expect(Math.abs(m.x)).toBeLessThan(6);
    expect(Math.abs(m.heading)).toBeLessThan(0.1);
  });

  it("dilepaskan sebelum simpang membatalkan selekoh, dan leretan kecil hanya menukar lorong", () => {
    const batal = tunggang(6, (p) => ({ forward: 1, santai: true, right: p.z > 24 && p.z < 28 ? -0.6 : 0 }));
    expect(Math.abs(batal.m.heading)).toBeLessThan(0.05);
    const lorong = tunggang(5, (p) => ({ forward: 1, santai: true, right: p.z > 24 && p.z < 30 ? 0.25 : 0 }));
    expect(Math.abs(lorong.m.heading)).toBeLessThan(0.05);
    expect(lorong.m.x).toBeLessThan(3);
  });

  it("leretan kecil di kaki lima kembali ke jalan, bukan terus ke kereta yang diparkir", () => {
    const keKiri = { forward: 0.8, right: -0.15 };
    const mula = { x: 8, z: 8, heading: 0, speed: 6 };
    const i = bantuPandu({ ...keKiri, sprint: false, brake: false, sentuh: true }, mula, PUNCAK);
    expect(i.right).toBeGreaterThan(0);
    // Di dalam lorong, leretan yang sama kekal milik pemain.
    expect(bantuPandu({ ...keKiri, sprint: false, brake: false, sentuh: true }, { ...mula, x: 3 }, PUNCAK).right).toBe(
      -0.15,
    );
    const akhir = (bantu: boolean) => tunggang(2, () => keKiri, { x: 8, z: 8, speed: 6 }, bantu).m.x;
    expect(akhir(true)).toBeLessThan(7);
    expect(akhir(false)).toBeGreaterThan(8.5);
  });

  it("masuk ke halaman gudang dari jalan, dari kedua-dua arah", () => {
    for (const [mula, heading, right] of [
      [{ x: -10, z: -3 }, Math.PI / 2, 1],
      [{ x: 50, z: 3 }, -Math.PI / 2, -1],
    ] as const) {
      const keadaan = keadaanBantu();
      const m = { ...mula, heading: heading as number, speed: 7, steer: 0, lean: 0 };
      for (let t = 0; t < 12 && m.z < 9; t += DT) {
        const kanan = Math.abs(m.x - 20) < 13 ? right : 0;
        const asal = { forward: 1, right: kanan, sprint: false, brake: false, sentuh: true, santai: true };
        const i = bantuPandu(asal, m, 8, "motor", DT, keadaan);
        Object.assign(m, stepMotor(m, { throttle: i.forward, steer: i.right, handBrake: false }, DT, false, {}));
        m.x += Math.sin(m.heading) * m.speed * DT;
        m.z += Math.cos(m.heading) * m.speed * DT;
      }
      expect(m.z).toBeGreaterThanOrEqual(9);
      expect(Math.abs(m.x - 20)).toBeLessThan(2.5);
    }
  });

  it("di atas rumput hendal menahan laju di bawah had jatuh, dan pedal minyak melepasinya", () => {
    const rumput = { x: 20, z: 100, heading: Math.PI / 4 };
    const tolak = (santai: boolean) =>
      tunggang(1.6, () => ({ forward: 1, santai }), { ...rumput, x: 12, z: 92 }).m.speed;
    expect(tolak(true)).toBeLessThan(LAJU_HALAMAN + 1);
    expect(tolak(false)).toBeGreaterThan(LAJU_HALAMAN + 2);
    // Dari jalan pada laju bandar ke atas halaman: turun sebelum sampai ke kereta di tepi rumah.
    const { jejak } = tunggang(3, () => ({ forward: 1, santai: true }), {
      x: 2,
      z: 92,
      heading: 1,
      speed: LAJU_BANDAR,
    });
    expect(jejak.find((p) => p.x > 14)?.speed).toBeLessThan(9);
  });

  it("motor yang menghala ke bucu simpang diperlahankan sebelum tepi jalan, tetapi tidak semasa menukar lorong", () => {
    const serong = tunggang(2, () => ({ forward: 1, santai: true }), {
      x: 2,
      z: 92,
      heading: 0.9,
      speed: 10,
    });
    expect(serong.jejak.find((p) => p.x > 7)?.speed).toBeLessThan(9);
    // Memotong bucu (34, 86) dari jalan x = 40 ke jalan z = 80: kedua-dua hujungnya jalan, tiangnya di tengah.
    const bucu = tunggang(1, () => ({ forward: 1, santai: true }), { x: 37.7, z: 89, heading: -2.1, speed: 7 });
    expect(Math.max(...bucu.jejak.filter((p) => p.x > 33.5).map((p) => p.speed))).toBeLessThan(8);
    const lorong = tunggang(1.5, () => ({ forward: 1, santai: true }), {
      x: -2,
      z: 80,
      heading: 0.15,
      speed: LAJU_BANDAR,
    });
    expect(Math.min(...lorong.jejak.map((p) => p.speed))).toBeGreaterThan(LAJU_BANDAR - 1);
  });

  it("hendal sampai ke petak pada laju yang boleh dihentikan; pedal minyak dan petak di jalan lain tidak menahannya", () => {
    const petak = (x: number) => () => ({ x, z: 60, pusing: false });
    const diPetak = (j: { z: number; speed: number }[]) => j.find((p) => p.z > 56)?.speed ?? 0;
    const mula = { z: 0, speed: LAJU_BANDAR };
    expect(diPetak(tunggang(12, () => ({ forward: 1, santai: true }), mula, true, petak(3)).jejak)).toBeLessThan(6);
    expect(diPetak(tunggang(8, () => ({ forward: 1 }), mula, true, petak(3)).jejak)).toBeGreaterThan(14);
    expect(diPetak(tunggang(8, () => ({ forward: 1, santai: true }), mula, true, petak(40)).jejak)).toBeGreaterThan(12);
  });

  it("stereng penuh berpusing balik apabila petak di belakang, dan membelok ke simpang apabila tidak", () => {
    const jari = (m: { heading: number }) => ({ forward: 1, santai: true, right: Math.cos(m.heading) > -0.8 ? 1 : 0 });
    const mula = { z: 32, speed: 5 };
    const balik = tunggang(6, jari, mula, true, (m) => ({ x: -3, z: 0, pusing: Math.cos(m.heading) > 0.5 }));
    expect(Math.cos(balik.m.heading)).toBeLessThan(-0.95);
    expect(balik.m.z).toBeLessThan(32);
    const belok = tunggang(4, () => ({ forward: 1, santai: true, right: 1 }), mula);
    expect(belok.m.x).toBeLessThan(-8);
    expect(Math.abs(belok.m.z - 40)).toBeLessThan(6);
  });

  it("bertolak serong dari petak di tepi jalan tidak memecut ke tiang di bahu", () => {
    // Tiang lampu berdiri 6 m dari garis tengah; penunggang jatuh pada 34 km/j ke atas.
    for (const heading of [0.3, 0.5])
      for (const right of [0, 0.15, 0.3]) {
        const { jejak } = tunggang(3, () => ({ forward: 1, right, santai: true }), { x: 4.5, heading });
        expect(Math.max(...jejak.map((p) => p.x)), `${heading}/${right}`).toBeLessThan(5.35);
      }
    const serong = tunggang(3, () => ({ forward: 1, right: 0.15, santai: true }), { x: 4.5, heading: 0.65 });
    const diBahu = serong.jejak.filter((p) => p.x > 5.4).map((p) => p.speed * 3.6);
    expect(Math.max(0, ...diBahu)).toBeLessThan(34);
  });

  it("hendal mengikut kereta di hadapan dari belakang; pedal minyak dan kereta di lorong lain tidak menahannya", () => {
    const kereta = (x: number, z: number) => [{ minX: x - 1, maxX: x + 1, minZ: z - 2.2, maxZ: z + 2.2 }];
    const pandu = (santai: boolean, trafik: ReturnType<typeof kereta>) => {
      const m = { x: 3, z: 50, heading: 0, speed: LAJU_BANDAR, steer: 0, lean: 0 };
      const keadaan = keadaanBantu();
      while (m.z < 96 && m.speed > 2.2) {
        const asal = { forward: 1, right: 0, sprint: false, brake: false, sentuh: true, santai };
        const i = bantuPandu(asal, m, PUNCAK, "motor", DT, keadaan, trafik);
        const kawal = { throttle: i.forward, steer: i.right, handBrake: false };
        Object.assign(m, stepMotor(m, kawal, DT, false, { speedFactor: PUNCAK / 25 }));
        m.z += Math.cos(m.heading) * m.speed * DT;
      }
      return m;
    };
    const ikut = pandu(true, kereta(3, 100));
    expect(ikut.speed).toBeLessThan(2.3);
    expect(ikut.z).toBeGreaterThan(90);
    expect(ikut.z).toBeLessThan(96.8);
    expect(pandu(true, kereta(-3, 100)).speed).toBeGreaterThan(LAJU_BANDAR - 1);
    expect(pandu(false, kereta(3, 100)).speed).toBeGreaterThan(LAJU_BANDAR);
  });

  it("di hujung bandar tiada selekoh ke arah yang tiada jalan", () => {
    const keadaan = keadaanBantu();
    const i = { forward: 1, right: -1, sprint: false, brake: false, sentuh: true };
    bantuPandu(i, { x: 163, z: 70, heading: 0, speed: 8 }, PUNCAK, "motor", DT, keadaan);
    expect(keadaan.selekoh).toBeNull();
    bantuPandu({ ...i, right: 1 }, { x: 163, z: 70, heading: 0, speed: 8 }, PUNCAK, "motor", DT, keadaan);
    expect(keadaan.selekoh?.lorong).toBe(83);
  });
});
