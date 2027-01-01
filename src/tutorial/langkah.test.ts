import { describe, expect, it } from "vitest";
import { type Keadaan, langkahKini } from "./langkah";
import { type Situasi, petuaSeterusnya } from "./petua";

const asas: Keadaan = {
  phase: "idle",
  bergerak: false,
  meja: null,
  tangan: false,
  menunggang: false,
  keParkir: Number.POSITIVE_INFINITY,
  kePintu: Number.POSITIVE_INFINITY,
  serahan: null,
  ringkasan: false,
  kenderaan: "basikal",
};
const teks = (k: Partial<Keadaan>, sentuh = false) => {
  const l = langkahKini({ ...asas, ...k }, sentuh);
  return l ? `${l.teks} ${l.bantu}` : "";
};
const nombor = (k: Partial<Keadaan>) => langkahKini({ ...asas, ...k }, false)?.nombor;

describe("langkah tutorial", () => {
  it("penghantaran pertama dari berjalan hingga menutup manifest, nombor tidak pernah berundur", () => {
    const jalan: [Partial<Keadaan>, RegExp][] = [
      [{}, /W, A, S dan D/],
      [{ bergerak: true }, /meja sana.*bulatan hijau/],
      [{ meja: { diimbas: 0, dimuat: 0 } }, /Imbas/],
      [{ meja: { diimbas: 1, dimuat: 0 } }, /Muat/],
      [{ meja: { diimbas: 1, dimuat: 1 } }, /Bertolak/],
      [{ phase: "delivering", tangan: true, kePintu: 90 }, /Bawa parsel ini ke basikal.*dalam bakul/],
      [{ phase: "delivering", kePintu: 90 }, /Naik basikal/],
      [{ phase: "delivering", menunggang: true, keParkir: 80, kePintu: 90 }, /jejak kuning/],
      [{ phase: "delivering", menunggang: true, keParkir: 9, kePintu: 18 }, /petak putih/],
      [{ phase: "delivering", kePintu: 9 }, /Ambil parsel dari bakul/],
      [{ phase: "delivering", tangan: true, kePintu: 9 }, /bulatan kuning/],
      [{ phase: "delivering", tangan: true, kePintu: 2, diPintu: true }, /Serahkan kepada pelanggan/],
      [{ phase: "delivering", serahan: { cod: false, bukti: false, terima: true } }, /Ambil bukti/],
      [{ phase: "delivering", serahan: { cod: false, bukti: true, terima: true } }, /Serahkan parsel/],
      [{ phase: "returning" }, /Balik ke gudang.*melapor kerja siap/],
      [{ phase: "complete", ringkasan: true }, /Manifest baharu/],
    ];
    let lepas = 0;
    for (const [k, corak] of jalan) {
      expect(teks(k)).toMatch(corak);
      expect(nombor(k)).toBeGreaterThanOrEqual(lepas);
      lepas = nombor(k) ?? 0;
    }
  });

  it("peranti sentuh tidak pernah disuruh menekan papan kekunci atau tetikus", () => {
    for (const k of [
      {},
      { bergerak: true },
      { phase: "delivering", menunggang: true },
      { phase: "delivering", menunggang: true, keParkir: 5 },
      { phase: "delivering", tangan: true },
      { phase: "delivering" },
      { phase: "returning" },
    ] as Partial<Keadaan>[])
      expect(teks(k, true)).not.toMatch(/tekan E|\bW\b|tetikus/i);
  });

  it("selepas serahan yang jauh, kurier dibawa ke kenderaannya dan bukan berjalan kaki ke gudang", () => {
    const k = { phase: "returning", jauhMeja: true } as const;
    expect(langkahKini({ ...asas, ...k }, true)).toMatchObject({ sasaran: "kenderaan", tekan: "tindakan" });
    expect(langkahKini({ ...asas, ...k, menunggang: true }, true)?.sasaran).toBe("jalan");
    expect(langkahKini({ ...asas, ...k, menunggang: true, jauhMeja: false }, true)?.teks).toMatch(/Berhenti depan/);
    expect(langkahKini({ ...asas, phase: "returning" }, true)?.sasaran).toBe("meja");
  });

  it("simpang disebut sebelum kurier sampai, mengikut kawalan yang dipakai", () => {
    const k = { phase: "delivering", menunggang: true, keParkir: 80, belok: "kiri" } as const;
    expect(langkahKini({ ...asas, ...k }, true)?.teks).toMatch(/leret ke kiri/);
    expect(langkahKini({ ...asas, ...k }, false)?.teks).toMatch(/tahan A/);
    expect(teks({ phase: "returning", menunggang: true, belok: "kanan" }, true)).toMatch(/leret ke kanan/);
    expect(langkahKini({ ...asas, ...k, keParkir: 5 }, true)?.teks).toMatch(/petak putih/);
  });

  it("Abang Din bercakap pendek, dan setiap langkah menunjuk ke suatu tempat atau butang", () => {
    for (const k of [
      {},
      { bergerak: true },
      { bergerak: true, diMeja: true },
      { meja: { diimbas: 0, dimuat: 0 } },
      { phase: "delivering", tangan: true, kePintu: 90 },
      { phase: "delivering", kePintu: 90 },
      { phase: "delivering", menunggang: true },
      { phase: "delivering", tangan: true, kePintu: 9 },
      { phase: "returning" },
    ] as Partial<Keadaan>[]) {
      const l = langkahKini({ ...asas, ...k }, true);
      expect(l?.teks.length).toBeLessThanOrEqual(45);
      expect(l?.sasaran ?? l?.tekan).toBeTruthy();
    }
  });

  it("COD dan penerima tiada mempunyai arahan sendiri; kenderaan lain disebut dengan namanya", () => {
    expect(teks({ serahan: { cod: true, bukti: false, terima: true } })).toMatch(/baki/);
    expect(teks({ serahan: { cod: false, bukti: false, terima: false } })).toMatch(/jiran/);
    const van = teks({ phase: "delivering", tangan: true, kenderaan: "van" });
    expect(van).toMatch(/dalam van/);
    expect(van).not.toMatch(/basikal|bakul/);
  });

  it("parsel ditolak, parsel gagal dan alamat tutup mempunyai arahan yang boleh diikuti", () => {
    const tolak = { cod: false, bukti: false, terima: false, tolak: true };
    expect(teks({ serahan: tolak })).toMatch(/Tekan Pelanggan menolak.*bakul/);
    for (const phase of ["delivering", "returning"] as const)
      expect(teks({ phase, tangan: true, gagal: true })).toMatch(/Simpan semula dalam bakul/);
    for (const phase of ["delivering", "returning"] as const) {
      expect(teks({ phase, pulangan: "ambil", pulang: true })).toMatch(/Ambil parsel dari bakul.*sekali jalan/);
      expect(teks({ phase, pulangan: "serah", tangan: true, gagal: true })).toMatch(/Pulangkan parsel di meja isihan/);
    }
    expect(teks({ phase: "delivering", pulang: true })).toMatch(/Alamat dah tutup.*Naik basikal dan pulang/);
  });
});

describe("petua sekali sahaja", () => {
  const s: Situasi = {
    ekspres: false,
    jenis: "basikal",
    tenagaRendah: false,
    elektrik: false,
    naik: null,
    perluServis: false,
    gudang: 0,
    naikGudang: null,
    mampu: null,
  };
  it("diam sehingga relevan, dan tidak berulang", () => {
    expect(petuaSeterusnya(s, [])).toBeNull();
    const van = { ...s, jenis: "van" };
    expect(petuaSeterusnya(van, [])?.id).toBe("van");
    expect(petuaSeterusnya(van, ["van"])).toBeNull();
  });
  it("naik taraf dan servis menghantar pemain ke bengkel, servis didahulukan", () => {
    const k = { ...s, naik: "RM40.00", perluServis: true };
    expect(petuaSeterusnya(k, [])?.id).toBe("servis");
    expect(petuaSeterusnya(k, ["servis"])).toMatchObject({
      id: "naik",
      teks: expect.stringMatching(/RM40\.00.*Bengkel/),
    });
  });
  it("hentaman pertama dan parsel mudah pecah diterangkan sekali", () => {
    expect(petuaSeterusnya({ ...s, terlanggar: true }, [])?.id).toBe("langgar");
    expect(petuaSeterusnya({ ...s, terlanggar: true, mudahPecah: true }, ["langgar"])?.id).toBe("pecah");
  });
  it("setiap tahap gudang diterangkan sekali, dan tahap lama tidak dibuka semula", () => {
    expect(petuaSeterusnya({ ...s, gudang: 1 }, [])?.id).toBe("gudang-1");
    expect(petuaSeterusnya({ ...s, gudang: 2 }, ["gudang-1"])?.id).toBe("gudang-2");
    expect(petuaSeterusnya({ ...s, gudang: 3 }, ["gudang-3"])).toBeNull();
    expect(petuaSeterusnya({ ...s, naikGudang: { nama: "Rak dinding", harga: "RM600.00" } }, [])?.teks).toMatch(
      /Rak dinding/,
    );
  });
  it("tenaga hampir habis didahulukan", () => {
    const k = { ...s, ekspres: true, tenagaRendah: true, elektrik: true };
    expect(petuaSeterusnya(k, [])).toMatchObject({ id: "tenaga", teks: expect.stringMatching(/Bateri/) });
    expect(petuaSeterusnya(k, ["tenaga"])?.id).toBe("ekspres");
  });
});
