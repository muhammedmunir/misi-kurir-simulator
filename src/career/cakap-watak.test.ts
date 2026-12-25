import { modelOf } from "@/vehicles/catalog";
import { expect, it } from "vitest";
import { nasihatDin, sapaanPenjual, sapaanRaju } from "./cakap-watak";
import { type KeadaanSasaran, SASARAN, bakiSasaran, kenderaanPameran, sasaranKini } from "./sasaran";

const keadaan = (level: number, money: number, id = "basikal", ubah: Partial<KeadaanSasaran["player"]> = {}) =>
  ({
    player: { level, money, kerjaya: 1, ...ubah },
    vehicles: [{ id, owned: true }],
    cawangan: 0,
  }) as KeadaanSasaran;
const nasihat = (k: KeadaanSasaran) => {
  const sasaran = sasaranKini(k);
  return nasihatDin(sasaran && { sasaran, baki: bakiSasaran(sasaran, k.player) });
};

it("Abang Din menghantar pemain kepada orang yang betul", () => {
  expect(nasihat(keadaan(1, 0))).toMatch(/E-Skuter Gen-2.*menaikkan level/);
  expect(nasihat(keadaan(3, 100))).toMatch(/kumpul duit/);
  expect(nasihat(keadaan(3, 5000))).toMatch(/Kak Lina/);
  expect(nasihat(keadaan(12, 5000, "gen-2-matic"))).toMatch(/Rak dinding.*bawah ini/);
});

it("kenderaan pameran ialah belian seterusnya, dan sentiasa ada walaupun semua sudah dibeli", () => {
  expect(kenderaanPameran(keadaan(1, 0)).id).toBe("gen-2-matic");
  expect(kenderaanPameran(keadaan(12, 0, "gen-2-matic")).id).toBe("hatchback-13");
  expect(kenderaanPameran(keadaan(12, 0, "gen-2-matic", { sasaran: "lori" })).id).toBe("lori-kargo");
  expect(modelOf(kenderaanPameran(keadaan(50, 0, "lori-kargo")).id)).toBeDefined();
});

it("setiap sasaran kenderaan membawa kepada model dalam katalog", () => {
  for (const s of SASARAN) if (s.model) expect(modelOf(s.model)?.price).toBe(s.harga);
});

it("kata-kata mengikut wang, level dan keadaan kenderaan", () => {
  const m = modelOf("hatchback-13");
  if (!m) throw new Error("model tiada");
  expect(sapaanPenjual(m, { level: 2, money: 9000 }, false)).toMatch(/Lv\.10/);
  expect(sapaanPenjual(m, { level: 10, money: 2000 }, false)).toMatch(/Kurang RM800/);
  expect(sapaanPenjual(m, { level: 10, money: 2800 }, false)).toMatch(/cukup/);
  expect(sapaanRaju(20, true)).toMatch(/servis/);
  expect(sapaanRaju(100, false)).toMatch(/ke hadapan bengkel/);
});
