import type { KeadaanSasaran } from "@/career/sasaran";
import { BUKA_BAB } from "@/cerita/cerita";
import { describe, expect, it } from "vitest";
import { untukEsok } from "./esok";

const keadaan = (money: number, level: number): KeadaanSasaran => ({
  player: { level, money, kerjaya: 1, gudang: 0, sasaran: undefined } as unknown as KeadaanSasaran["player"],
  vehicles: [{ id: "basikal", owned: true }],
  cawangan: 0,
});
const LANGGANAN = { "zone-delivery-2": BUKA_BAB[0] - 1 };

describe("satu perkara untuk esok", () => {
  it("mesej yang belum dibalas didahulukan", () => {
    expect(untukEsok({ langganan: { "zone-delivery-2": BUKA_BAB[0] } }, keadaan(5000, 9))).toBe(
      "Mei Ling menunggu balasan mesej anda.",
    );
  });

  it("kenderaan yang sudah mampu dibeli, kemudian cerita yang hampir terbuka", () => {
    expect(untukEsok({ langganan: LANGGANAN }, keadaan(5000, 9))).toMatch(/sudah mampu dibeli\.$/);
    expect(untukEsok({ langganan: LANGGANAN }, keadaan(500, 1))).toBe(
      "Satu kunjungan lagi, dan Mei Ling ada cerita untuk anda.",
    );
  });

  it("selain itu, sejauh mana sasaran semasa", () => {
    expect(untukEsok({}, keadaan(500, 1))).toContain("RM500/650");
  });
});
