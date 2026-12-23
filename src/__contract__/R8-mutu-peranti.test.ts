/**
 * Kontrak R8: komputer dengan GPU dan telefon yang kuat mendapat rupa realistik sendiri; telefon lemah dan pemapar
 * perisian tidak pernah.
 * Pilihan pemain mengatasi pilihan automatik, dan alamat mengatasi kedua-duanya. Ditulis oleh perancang.
 */
import { readdirSync } from "node:fs";
import { bacaPilihanRupa, pilihRupa, sebabRingan, simpanPilihanRupa } from "@/components/3d/rupa";
import { beforeEach, describe, expect, it, vi } from "vitest";

const RTX = "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU (0x00002520) Direct3D11 vs_5_0 ps_5_0, D3D11)";
const AMD = "ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)";
const KUAT = [
  "Adreno (TM) 740",
  "Adreno (TM) 650, or similar",
  "ANGLE (Qualcomm, Adreno (TM) 830, OpenGL ES 3.2)",
  "Mali-G78",
  "Mali-G615 MC6",
  "ANGLE (ARM, Mali-G715, OpenGL ES 3.2)",
  "Immortalis-G925",
  "Samsung Xclipse 940",
  "Apple GPU",
];
const LEMAH = [
  "Mali-G52 MC2",
  "Mali-G57 MC2",
  "Mali-G68",
  "Mali-G72",
  "Mali-T860",
  "Adreno (TM) 506",
  "Adreno (TM) 610",
  "Adreno (TM) 619",
  "Adreno (TM) 702",
  "PowerVR Rogue GE8320",
];
const PERISIAN = [
  "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
  "ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)",
  "llvmpipe (LLVM 15.0.7, 256 bits)",
  "",
];

describe("rupa mengikut peranti", () => {
  it("GPU sebenar pada komputer mendapat rupa realistik", () => {
    for (const pelukis of [RTX, AMD, "Apple M2"]) expect(pilihRupa("", { pelukis, sentuh: false })).toBe("baharu");
  });

  it("telefon yang kuat mendapat rupa realistik", () => {
    for (const pelukis of KUAT) expect(pilihRupa("", { pelukis, sentuh: true }), pelukis).toBe("baharu");
  });

  it("telefon lemah, bermemori kecil atau menjimatkan data, dan pemapar perisian mendapat rupa ringan", () => {
    for (const pelukis of LEMAH) expect(pilihRupa("", { pelukis, sentuh: true }), pelukis).toBe("asas");
    expect(pilihRupa("", { pelukis: "Adreno (TM) 740", sentuh: true, memori: 2 })).toBe("asas");
    expect(pilihRupa("", { pelukis: "Adreno (TM) 740", sentuh: true, jimat: true })).toBe("asas");
    expect(pilihRupa("", { pelukis: "Adreno (TM) 740", sentuh: true, lambat: true })).toBe("asas");
    for (const pelukis of PERISIAN) expect(pilihRupa("", { pelukis, sentuh: false }), pelukis).toBe("asas");
  });

  it("pilihan pemain dihormati, kecuali apabila WebGL2 tiada", () => {
    expect(pilihRupa("", { pelukis: RTX, sentuh: false, pilihan: "asas" })).toBe("asas");
    expect(pilihRupa("", { pelukis: "Adreno (TM) 740", sentuh: true, pilihan: "baharu" })).toBe("baharu");
    expect(pilihRupa("", { pelukis: "", sentuh: false, pilihan: "baharu" })).toBe("asas");
  });

  it("peranti yang pernah diukur terlalu perlahan kembali ke rupa ringan, tetapi pemain boleh memaksa", () => {
    expect(pilihRupa("", { pelukis: AMD, sentuh: false, lambat: true })).toBe("asas");
    expect(pilihRupa("", { pelukis: AMD, sentuh: false, lambat: true, pilihan: "baharu" })).toBe("baharu");
  });

  it("sebab diberi kepada pemain; peranti yang sesuai tidak diberi amaran", () => {
    expect(sebabRingan({ pelukis: RTX, sentuh: false })).toBeNull();
    expect(sebabRingan({ pelukis: AMD, sentuh: false, lambat: true })).toBe("lambat");
    expect(sebabRingan({ pelukis: "Mali-G52 MC2", sentuh: true })).toBe("telefon");
    for (const pelukis of PERISIAN) expect(sebabRingan({ pelukis, sentuh: false }), pelukis).toBe("perisian");
  });

  it("alamat mengatasi peranti dan pilihan", () => {
    expect(pilihRupa("?rupa=asas", { pelukis: RTX, sentuh: false, pilihan: "baharu" })).toBe("asas");
    expect(pilihRupa("?rupa=baharu", { pelukis: "", sentuh: true, pilihan: "asas" })).toBe("baharu");
  });
});

describe("pilihan yang disimpan", () => {
  const storan = new Map<string, string>();
  beforeEach(() => {
    storan.clear();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => storan.get(k) ?? null,
      setItem: (k: string, v: string) => storan.set(k, v),
      removeItem: (k: string) => storan.delete(k),
    });
  });

  it("disimpan, dipadam dan mengabaikan nilai yang rosak", () => {
    expect(bacaPilihanRupa()).toBeNull();
    simpanPilihanRupa("asas");
    expect(bacaPilihanRupa()).toBe("asas");
    simpanPilihanRupa(null);
    expect(bacaPilihanRupa()).toBeNull();
    storan.set("mks.rupa.v2", "tinggi");
    expect(bacaPilihanRupa()).toBeNull();
  });
});

describe("aset yang diterbitkan", () => {
  const sumber = Object.values(
    import.meta.glob("/src/**/*.{ts,tsx,js}", { query: "?raw", import: "default", eager: true }) as Record<
      string,
      string
    >,
  ).join("\n");

  it("setiap folder aset dipakai oleh permainan; bahan halaman sudut tidak diterbitkan", () => {
    const fail = readdirSync("public/aset", { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
    const folder = new Set(fail.map((f) => f.parentPath.replace(/\\/g, "/").replace(/^public\//, "")));
    folder.delete("aset");
    expect(folder.size).toBeGreaterThan(5);
    for (const f of folder) expect(sumber, f).toContain(`${f}/`);
  });
});
