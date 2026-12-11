# Pelan 042b — Kemasan kerja pukal

**Status: SIAP (master 8e7c892, 2026-12-11).** Pengecualian gate: tiga ujian desktop yang sedia gagal atau tidak stabil pada 6f4df0b (`kenderaan.spec.ts:96`, `ekonomi-skuter.spec.ts:7`, `maklum-balas.spec.ts:93`) dipindahkan ke Pelan 042c.

Semasa menyemak 042, perancang menemui tiga perkara pada `master` `2acd6fc`:

| # | Isu | Punca disahkan |
|---|---|---|
| 1 | Kotak pukal dipegang tinggi dekat topi; tangan tenggelam ke dalam kotak | `frame.ts` menskala `boxes[0]` 1.6× pada pusatnya, tetapi pose genggaman (`parcel-pose`) masih untuk kotak 0.42 m. Tangan ~0.13 m di dalam kotak 0.67 m. |
| 2 | Nama premis berganda: "Bengkel Motor Raju · Bengkel Motor Raju", "Seterusnya: X (X)" | Kotak pukal memakai nama premis sebagai `receiverName`. `WarehousePanel.tsx:43` dan `HUD.tsx:428` menulis zon dan penerima bersebelahan. |
| 3 | Butang "Penerima tiada" muncul untuk kotak pukal | `HandoverPanel.tsx` memaparkan butang untuk semua mood kecuali `neighbour`, sedangkan premis sentiasa menerima kotak pukal (042 D.3). |

## Kontrak (perancang; C9 tidak boleh menyunting)

- `src/__contract__/042b-serah-pukal.test.tsx`:
  - kotak pukal: tiada "Penerima tiada" / "Pelanggan menolak"; "Ambil bukti", "Serahkan parsel" dan "Batal" kekal;
  - parsel biasa di kedai: "Penerima tiada" kekal.
- `tests/contract/e2e/pukal-kemas.spec.ts` (desktop):
  - kotak pukal di tangan, semasa berdiri dan berjalan:
    - sisi terbesar ≥ 0.6 m dan isi padu ≥ 0.12 m³;
    - setiap hujung tangan ≤ 0.05 m dari permukaan kotak;
    - atas kotak di bawah kepala;
    - bawah kotak ≥ 0.15 m dari tanah;
  - HUD dan panel gudang tidak menulis nama premis dua kali.
  - **API dev baharu:** `prepareBulkCarry()` dan `bulkGrip()`. Takrif penuh dalam pengepala fail kontrak.
    - `bulkGrip()` mesti mengukur permukaan kotak yang benar-benar dipaparkan (OBB dunia mesh kotak), bukan titik sasaran IK.
    - Titik tangan di dalam kotak dikira jaraknya ke permukaan.

Semua kontrak lain kekal hijau tanpa suntingan, termasuk 042, `miniParcelGrip` (041b) dan `skala-mini` (041d).

## Kerja C9 (cawangan `c9/042b-kemasan-pukal` dari master)

1. **Genggaman kotak pukal:**
   - Gunakan kotak pukal sendiri (geometri saiz sebenar, contohnya 0.62 × 0.42 × 0.5 m, warna kadbod lebih gelap dengan pita), bukan menskala `boxes[0]`.
   - Kedudukan kotak: di hadapan badan, di bawah kepala Mini, tidak menembusi badan.
   - Sasaran IK tangan: pada dua sisi kotak (tangan di permukaan, bukan di dalam).
   - Pose kekal stabil semasa berjalan; klip `carry` atau `holding-both` boleh dipakai.
   - Jangan longgarkan IK dan jangan ubah genggaman parsel biasa (`miniParcelGrip` kekal lulus).
2. **Nama premis:**
   - Bila penerima sama dengan nama premis, tulis sekali sahaja, di panel gudang, HUD dan panel serah terima.
   - Jangan ubah data `Packet` dalam simpanan. Ini perubahan paparan sahaja.
   - Tambah ujian unit biasa untuk pemformat nama.
3. **Panel serah terima:** sorok "Penerima tiada" / "Pelanggan menolak" untuk kotak pukal. Parsel biasa tidak berubah.
4. **API dev** `prepareBulkCarry()` dan `bulkGrip()` ikut kontrak, di bawah `import.meta.env.DEV`.
5. **Dokumen:** kemas kini `CHANGELOG.md`, `DEVELOPMENT_STATUS.md` dan `plans/HALA-TUJU.md` (042b → Siap pada cawangan).

## Gate

1. `npm run typecheck`
2. `npx biome check src/`
3. `npm test`
4. `knip@6.44.1`, tiada dapatan baharu
5. Suite e2e penuh desktop-chrome, kemudian pixel-7, `--workers=1`, satu pelayan dev: `0 failed`
6. Binaan Pages (`VITE_BASE_PATH=/misi-kurir-simulator/`) dan `produksi.spec.ts`
7. Tangkapan `.playwright-mcp/plan-042b/` (tidak di-commit), dengan nilai `bulkGrip()` dicatat:
   - kurier memegang kotak pukal dari sisi dan dari hadapan (berdiri dan berjalan)
   - panel gudang dengan kotak pukal
   - panel serah terima kotak pukal

Padam skrip tangkapan sementara sebelum laporan. Commit ikut bahagian. Jangan merge, push atau sunting kontrak. Jangan mula 043.
