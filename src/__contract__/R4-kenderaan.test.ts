/**
 * Kontrak Pelan R4: rupa baharu hanya menukar apa yang dilihat. Setiap kenderaan katalog mempunyai model dan
 * ukuran yang sah, dan pelanggar, laju serta kedudukan turun tidak membaca ukuran rupa baharu.
 * Ditulis oleh perancang.
 */
import data from "@/components/3d/realistik/kenderaan-data.json";
import { rideFit, steerPoint } from "@/components/3d/ride-fit";
import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

const sumber = import.meta.glob<string>("../**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
const model = import.meta.glob("../../public/aset/jalan/*.glb", { query: "?url", import: "default" });
const kenderaan = sumber["../components/3d/realistik/kenderaan.ts"];

type Data = {
  kotak: number[];
  plat: (null | { y: number; z: number })[];
  roda: { z: number; y: number; r: number; x: number }[];
};
const semua = Object.entries(data as unknown as Record<string, Data>);

describe("model kenderaan rupa baharu", () => {
  it("meliputi setiap kenderaan dalam katalog", () => {
    expect(VEHICLE_CATALOG).toHaveLength(11);
    const peta = Object.fromEntries(
      [...kenderaan.matchAll(/^ {2}"?([a-z0-9-]+)"?: "([a-z0-9-]+)",$/gm)].map(([, id, nama]) => [id, nama]),
    );
    // Badan yang dilukis dengan kod tidak memuat turun fail model.
    const dilukis = kenderaan.match(/DILUKIS[^=]*= new Set\(\[([^\]]*)\]/)?.[1] ?? "";
    for (const { id } of VEHICLE_CATALOG) {
      expect(peta[id], id).toBeDefined();
      expect(Object.keys(data), id).toContain(peta[id]);
      if (!dilukis.includes(`"${peta[id]}"`))
        expect(Object.keys(model), id).toContain(`../../public/aset/jalan/${peta[id]}.glb`);
    }
  });

  it("setiap roda berpijak di tanah dan setiap ukuran ialah nombor sah", () => {
    for (const [nama, d] of semua) {
      for (const v of d.kotak) expect(Number.isFinite(v), nama).toBe(true);
      expect(d.kotak[1], nama).toBeCloseTo(0, 1);
      expect(d.roda, nama).toHaveLength(2);
      for (const { y, r } of d.roda) expect(Math.abs(y - r), nama).toBeLessThan(0.005);
      for (const p of d.plat)
        if (p) expect(Math.abs(p.z), nama).toBeLessThan(Math.max(...d.kotak.map(Math.abs)) + 0.05);
    }
  });

  it("bilangan lampu dunia tetap: lampu yang dipasang mengikut cuaca menyusun semula semua shader", () => {
    for (const [fail, teks] of Object.entries(sumber))
      if (/\/realistik\/.*\.tsx$/.test(fail)) expect(teks, fail).not.toMatch(/<(spot|point|directional)Light/);
  });

  it("fizik, pelanggar dan kedudukan turun tidak membaca ukuran rupa baharu", () => {
    for (const [fail, teks] of Object.entries(sumber)) {
      if (/\.test\./.test(fail)) continue;
      if (
        /\/(lib|store|save|world|vehicles|online|delivery|economy)\/|transition|collider|collision|driving/.test(fail)
      )
        expect(teks, fail).not.toMatch(/ride-fit|rideFit|\/realistik\//);
    }
  });
});

describe("ukuran tunggangan", () => {
  it("rupa asas tidak menetapkan ukuran", () => {
    expect(rideFit.current).toBeNull();
  });

  it("titik pada hendal berputar pada paksi kemudi tanpa berubah jarak", () => {
    const paksi = { y: 0.25, z: 0.62, ya: 1, za: 0.35 };
    const titik = new Vector3(0.3, 1, 0.25);
    const pangkal = new Vector3(0, paksi.y, paksi.z);
    const jarak = titik.distanceTo(pangkal);
    expect(steerPoint(paksi, 0, titik.clone()).distanceTo(titik)).toBeCloseTo(0, 6);
    const belok = steerPoint(paksi, 1, titik.clone());
    expect(belok.distanceTo(titik)).toBeGreaterThan(0.03);
    expect(belok.distanceTo(pangkal)).toBeCloseTo(jarak, 6);
  });
});
