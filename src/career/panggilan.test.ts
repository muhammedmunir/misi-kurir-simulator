import { zoneById } from "@/lib/delivery-system";
import type { DeliverySession } from "@/types/delivery";
import { expect, it } from "vitest";
import { careerForMinutes, nextDay } from "./missions";
import { dahulukan, panggilanAktif, pilihPanggilan, sahPanggilan } from "./panggilan";
import { restoreCareer } from "./restore";

const paket = (id: string) => ({
  id,
  status: "out_for_delivery",
  history: [{ status: "out_for_delivery", timestamp: 1000 }],
});
/** Kod aksara "a" menjadikan cincangan genap, "b" ganjil. */
const sesi = (manifest: string, zon: string[]) =>
  ({
    phase: "delivering",
    manifest: { id: manifest },
    cargo: zon.map((_, i) => paket(`p${i}`)),
    targets: Object.fromEntries(zon.map((z, i) => [`p${i}`, z])),
  }) as unknown as DeliverySession;
const keadaan = { kini: 20_000, minit: 600, dari: { x: 20, z: 6 }, laju: 12, zon: zoneById };
const genap = ["a", "b"].find((m) =>
  pilihPanggilan(sesi(m, ["zone-delivery-1", "zone-delivery-4"]), keadaan),
) as string;
const ganjil = genap === "a" ? "b" : "a";

it("hanya alamat selain yang sedang dituju, dan hanya bagi sebahagian manifest", () => {
  const s = sesi(genap, ["zone-delivery-1", "zone-delivery-4"]);
  const p = pilihPanggilan(s, keadaan);
  expect(p).toMatchObject({ manifest: genap, zoneId: "zone-delivery-4" });
  expect(p?.hingga).toBeGreaterThan(645);
  expect((p?.hingga ?? 1) % 5).toBe(0);
  expect(p?.bonus).toBeGreaterThanOrEqual(4);
  expect(pilihPanggilan(s, keadaan)).toEqual(p);
  expect(pilihPanggilan(sesi(ganjil, ["zone-delivery-1", "zone-delivery-4"]), keadaan)).toBeNull();
});

it("tiada panggilan tanpa pilihan, terlalu awal, hampir tutup atau semasa membawa parsel", () => {
  const s = sesi(genap, ["zone-delivery-1", "zone-delivery-4"]);
  expect(pilihPanggilan(sesi(genap, ["zone-delivery-1", "zone-delivery-1"]), keadaan)).toBeNull();
  expect(pilihPanggilan(s, { ...keadaan, kini: 5000 })).toBeNull();
  expect(pilihPanggilan(s, { ...keadaan, minit: 1170 })).toBeNull();
  expect(pilihPanggilan({ ...s, carry: ["p0"] }, keadaan)).toBeNull();
});

it("parsel pemanggil menjadi sasaran seterusnya", () => {
  const s = dahulukan(sesi(genap, ["zone-delivery-1", "zone-delivery-4", "zone-delivery-1"]), "zone-delivery-4");
  expect(s.cargo.map((p) => p.id)).toEqual(["p1", "p0", "p2"]);
});

it("tamat apabila masa lepas, manifest bertukar atau hari berganti; kekal selepas dimuat", () => {
  const s = sesi(genap, ["zone-delivery-1", "zone-delivery-4"]);
  const p = { manifest: genap, zoneId: "zone-delivery-4", hingga: 700, bonus: 6 };
  expect(panggilanAktif(p, s, 700)).toBe(p);
  expect(panggilanAktif(p, s, 701)).toBeNull();
  expect(panggilanAktif({ ...p, selesai: true }, s, 600)).toBeNull();
  expect(panggilanAktif({ ...p, manifest: "lain" }, s, 600)).toBeNull();
  const career = { ...careerForMinutes(480), panggilan: p };
  expect(restoreCareer(career, 0, 0).panggilan).toMatchObject(p);
  expect(nextDay(career, 1500).panggilan).toBeUndefined();
  expect(sahPanggilan({ ...p, bonus: 1e6 })).toBeUndefined();
});

it("alamat yang tidak pernah ada penerima tidak menelefon", () => {
  expect(pilihPanggilan(sesi(genap, ["zone-delivery-1", "zone-delivery-3"]), keadaan)).toBeNull();
  // Hentian pertama tanpa penerima tidak menggugurkan alamat kedua yang sah.
  expect(pilihPanggilan(sesi(genap, ["zone-delivery-3", "zone-delivery-4"]), keadaan)?.zoneId).toBe("zone-delivery-4");
});
