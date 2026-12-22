/**
 * Kontrak Pelan 049b — premis ikut jenis, penerima ikut premis, teks lari semasa membawa barang.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Punca (disahkan perancang pada master f5bac46, 2026-12-14, tangkapan pemilik):
 * - `destinationHouses()` memberi setiap alamat rumah Kenney Suburban `building-type-*` — Kedai Runcit, Klinik,
 *   Bengkel Motor dan Pusat Industri semuanya kelihatan seperti rumah dua tingkat.
 * - `Receiver.tsx` memilih `receiverF`/`receiverM` bergilir tanpa mengira jenis premis.
 * - `canSprint(..., carrying)` menolak larian semasa membawa barang (peraturan 026/042, KEKAL), tetapi HUD masih
 *   menulis "Tahan Shift untuk lari" dan butang sentuh "Lari" kekal aktif → pemain sangka permainan rosak.
 *
 * API dituntut:
 * - `src/world/premises.ts`: `type PremiseKind = "rumah" | "flat" | "kedai" | "kafe" | "klinik" | "bengkel" |
 *   "industri"`; `PREMISES: Readonly<Record<string, PremiseKind>>` (id zon alamat → jenis); `premiseOf(zoneId)`
 *   (zon tidak dikenali → `"rumah"`).
 * - `destinationHouses()` (sedia ada) — setiap entri menambah `kind: PremiseKind`, `kit: "city-kit-suburban" |
 *   "city-kit-commercial" | "prosedural"`, `sign: string | null`. `model` kekal nama tanpa folder/sambungan.
 * - `src/delivery/receiver-look.ts`: `type Outfit = "biasa" | "apron" | "kot-putih" | "baju-kerja"`;
 *   `receiverOutfit(kind: PremiseKind): Outfit`.
 * - `src/components/stamina-hint.ts`: `staminaHint({ touch, exhausted, carrying }): string`.
 */
import { destinationHouses } from "@/components/3d/kenney-building-model";
import hudSrc from "@/components/HUD.tsx?raw";
import { staminaHint } from "@/components/stamina-hint";
import receiverSrc from "@/delivery/Receiver.tsx?raw";
import { receiverOutfit } from "@/delivery/receiver-look";
import { DELIVERY_ZONES, HOUSE } from "@/lib/delivery-system";
import { PREMISES, type PremiseKind, premiseOf } from "@/world/premises";
import { describe, expect, it } from "vitest";

const dest = DELIVERY_ZONES.filter((z) => z.type === "delivery" && z.lot);
const houses = destinationHouses();
const BUSINESS: PremiseKind[] = ["flat", "kedai", "kafe", "klinik", "bengkel", "industri"];

describe("A. jenis premis setiap alamat (keputusan perancang)", () => {
  it("sembilan alamat dipetakan mengikut nama premis", () => {
    expect(PREMISES).toEqual({
      "zone-delivery-1": "kedai",
      "zone-delivery-2": "kafe",
      "zone-delivery-3": "industri",
      "zone-delivery-4": "rumah",
      "zone-delivery-5": "klinik",
      "zone-delivery-6": "kafe",
      "zone-delivery-7": "bengkel",
      "zone-delivery-8": "kedai",
      "zone-delivery-9": "flat",
    });
    for (const z of dest) expect(premiseOf(z.id), z.id).toBe(PREMISES[z.id]);
    expect(premiseOf("tiada-zon")).toBe("rumah");
  });
});

describe("B. bangunan alamat ikut jenis premis", () => {
  it("satu bangunan bagi setiap alamat, dalam susunan DELIVERY_ZONES, kind = premiseOf(zon)", () => {
    expect(houses).toHaveLength(dest.length);
    dest.forEach((z, i) => expect(houses[i].kind, z.id).toBe(premiseOf(z.id)));
  });

  it("rumah sahaja memakai rumah Suburban; premis lain bukan rumah Suburban", () => {
    for (const h of houses) {
      if (h.kind === "rumah") {
        expect(h.kit).toBe("city-kit-suburban");
        expect(h.model).toMatch(/^building-type-[a-u]$/);
      } else {
        expect(h.kit, h.kind).not.toBe("city-kit-suburban");
      }
      if (h.kit === "city-kit-commercial") expect(h.model, h.kind).toMatch(/^building-[a-n]$/);
      if (h.kit === "prosedural") expect(h.model, h.kind).toMatch(/^[a-z][a-z0-9-]*$/);
    }
  });

  it("jenis premis berbeza tidak berkongsi model (kedai ≠ kafe ≠ klinik ≠ bengkel ≠ industri ≠ flat)", () => {
    const byKind = new Map<PremiseKind, Set<string>>();
    for (const h of houses) {
      const set = byKind.get(h.kind) ?? new Set<string>();
      set.add(`${h.kit}/${h.model}`);
      byKind.set(h.kind, set);
    }
    for (const a of BUSINESS) {
      for (const b of BUSINESS) {
        if (a >= b) continue;
        const shared = [...(byKind.get(a) ?? [])].filter((m) => byKind.get(b)?.has(m));
        expect(shared, `${a} dan ${b}`).toEqual([]);
      }
    }
  });

  it("papan tanda: premis bukan rumah memaparkan nama zon; rumah tiada papan", () => {
    dest.forEach((z, i) => {
      expect(houses[i].sign, z.id).toBe(houses[i].kind === "rumah" ? null : z.name);
    });
  });

  it("flat jelas lebih tinggi daripada rumah; bengkel/industri sekurang-kurangnya 4 m", () => {
    const tallestHouse = Math.max(...houses.filter((h) => h.kind === "rumah").map((h) => h.h));
    for (const h of houses) {
      if (h.kind === "flat") expect(h.h).toBeGreaterThanOrEqual(1.5 * tallestHouse);
      if (h.kind === "bengkel" || h.kind === "industri") expect(h.h, h.kind).toBeGreaterThanOrEqual(4);
    }
  });

  it("kedudukan kekal: tengah lot, muka hadapan 2 m di belakang pintu, dalam lot, tanpa putaran", () => {
    dest.forEach((z, i) => {
      const h = houses[i];
      const lot = z.lot ?? { x: Number.NaN, z: Number.NaN };
      expect(h.x, z.id).toBe(lot.x);
      expect(h.z + h.d / 2, z.id).toBeCloseTo(lot.z + HOUSE.doorOffset - 2, 6);
      expect(h.z - h.d / 2, z.id).toBeGreaterThanOrEqual(lot.z - 14);
      expect(h.w / 2, z.id).toBeLessThanOrEqual(14);
      expect((h as { rotY?: number }).rotY ?? 0, z.id).toBe(0);
    });
  });
});

describe("C. penerima ikut premis", () => {
  it("pakaian: rumah/flat biasa, kedai/kafe apron, klinik kot putih, bengkel/industri baju kerja", () => {
    expect(receiverOutfit("rumah")).toBe("biasa");
    expect(receiverOutfit("flat")).toBe("biasa");
    expect(receiverOutfit("kedai")).toBe("apron");
    expect(receiverOutfit("kafe")).toBe("apron");
    expect(receiverOutfit("klinik")).toBe("kot-putih");
    expect(receiverOutfit("bengkel")).toBe("baju-kerja");
    expect(receiverOutfit("industri")).toBe("baju-kerja");
  });

  it("Receiver.tsx memakai premiseOf + receiverOutfit dan menamakan kumpulan penerima ikut zon", () => {
    expect(receiverSrc).toMatch(/premiseOf\(/);
    expect(receiverSrc).toMatch(/receiverOutfit\(/);
    expect(receiverSrc).toMatch(/penerima-\$\{/);
    expect(receiverSrc).toMatch(/pakaian-\$\{/);
  });
});

describe("D. teks lari: jujur semasa membawa barang (peraturan tiada lari 026/042 KEKAL)", () => {
  it("staminaHint", () => {
    expect(staminaHint({ touch: false, exhausted: false, carrying: false })).toBe("Tahan Shift untuk lari");
    expect(staminaHint({ touch: true, exhausted: false, carrying: false })).toBe("Tahan Lari");
    expect(staminaHint({ touch: false, exhausted: false, carrying: true })).toBe("Membawa barang: tidak boleh lari");
    expect(staminaHint({ touch: true, exhausted: false, carrying: true })).toBe("Membawa barang: tidak boleh lari");
    expect(staminaHint({ touch: false, exhausted: true, carrying: false })).toBe("");
    expect(staminaHint({ touch: true, exhausted: true, carrying: true })).toBe("");
  });

  it("HUD memakai staminaHint; teks lama tidak lagi ditulis terus dalam HUD", () => {
    expect(hudSrc).toMatch(/staminaHint\(/);
    expect(hudSrc).not.toMatch(/"Tahan Shift untuk lari"/);
  });
});
