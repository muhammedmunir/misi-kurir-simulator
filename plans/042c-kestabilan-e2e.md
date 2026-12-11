# Pelan 042c — Kestabilan suite e2e

**Status: SIAP (master 30d94ce, 2026-12-11).** Punca dalaman kesan flag SwiftShader terhadap kesediaan `renderInfo()` tidak dikenal pasti; tiada kecacatan `RenderInfoProbe` terbukti.

## Kenapa

Gate 042b tidak dapat mencapai `0 failed` walaupun kod 042b tidak merosakkan apa-apa. Bukti dari diagnosis 042b (`test-results/042b-clean-20261211-094757/`, tidak di-commit):

| Konfigurasi | Desktop | Pixel 7 |
|---|---|---|
| `playwright.config.ts` asal | 11 failed · 45 passed (35.0m) | 1 failed · 51 passed (23.1m) |
| Ditambah `--use-angle=swiftshader --enable-unsafe-swiftshader` | 3 failed · 53 passed (13.5m) | 0 failed · 52 passed (8.7m) |

- Dengan config asal, kegagalan berlaku pada master `6f4df0b` dan 042b `88f8367` secara sama:
  - `renderInfo()?.calls` kekal 0;
  - had masa tamat;
  - notis sementara tidak dijumpai.
- Probe pada 6f4df0b tanpa flag: `renderInfo()` kekal `null` sepanjang 10 s, walaupun babak dipaparkan dalam tangkapan trace. Dengan flag, nilai positif muncul pada ~1.4 s.
- Punca sebenar flag itu menstabilkan larian belum diketahui. Probe melaporkan SwiftShader dengan dan tanpa flag.
- Tiga ujian desktop gagal walaupun dengan flag, dan juga gagal atau tidak stabil pada 6f4df0b:
  - `tests/e2e/kenderaan.spec.ts:96` (basikal permulaan): `motorSpeed` berhenti pada ~5.43–5.49, sedangkan sasaran > 5.85 (`0.9 × topSpeed`).
  - `tests/e2e/ekonomi-skuter.spec.ts:7`: gagal di baris 84 (`Expected: > 1 / Received: 0`) pada asas, dan di baris 111 (`Expected: > 35 / Received: 8.29`) pada 042b.
  - `tests/e2e/maklum-balas.spec.ts:93` (simpanan v1): butang "Teruskan" tiada selepas `page.reload()` serta-merta.
    - Lulus 2 daripada 3 larian pada asas, gagal 3/3 pada 042b.
    - Ujian bergantung pada simpanan `pagehide` sempat siap sebelum halaman dimuat semula.
- Vite mencetak `No matching export in "src/components/3d/bicycle-motion.ts" for import "BICYCLE_CRANK"` (dan BICYCLE_FRONT/GRIP/REAR/SEAT) semasa imbasan dependensi.
  - Vite mengimbas setiap `*.html` dalam repo kerana `optimizeDeps.entries` tidak ditetapkan.
  - Termasuk `tools/convert/preview-038.html` dan salinan tidak dijejak `assets-src/038-baseline/index.html`.

## Kontrak

Tiada kontrak baharu. Gate di bawah ialah kontrak pakej ini. `src/__contract__/` dan `tests/contract/` tidak boleh disunting.

## Kerja C9 (cawangan `c9/042c-kestabilan-e2e` dari master)

1. **Renderer ujian tetap:**
   - Tambah `--use-angle=swiftshader` dan `--enable-unsafe-swiftshader` ke `use.launchOptions.args` bagi kedua-dua project dalam `playwright.config.ts`.
   - Tulis sebab dan bukti (jadual di atas) dalam komen ringkas.
   - Jangan tambah `channel` atau `executablePath`.
2. **Kesediaan `renderInfo()`:**
   - Siasat kenapa `renderInfo()` boleh kekal `null` atau 0 sedangkan kanvas sudah dipaparkan. Mulakan di `src/dev/render-info.tsx`:
     - `registerRenderer` / cleanup `registerRenderer(null)` dalam `RenderInfoProbe`;
     - susunan mount Canvas/Suspense dalam `src/components/GameScene3D.tsx`.
   - Gunakan probe `C:/Users/KELUARGA AZMI/AppData/Local/Temp/claude/960d6dad45be91bd/5fae1a0c-d488-4657-a84c-b9a7dd15f01c/scratchpad/probe-render.mjs`. Salin sementara ke akar repo, dan jangan commit.
   - Jika punca dalam kod dev, baiki supaya `renderInfo()` sentiasa merujuk renderer yang sedang dipasang. Contoh: cleanup hanya mengosongkan jika renderer semasa sama dengan renderer yang didaftarkan oleh effect itu.
   - Tambah ujian unit biasa untuk pembaikan itu.
   - Jika punca tidak dijumpai, laporkan bukti probe. Jangan teka.
3. **Tiga ujian yang sedia gagal:** cari punca setiap satu.
   - Untuk setiap ujian, tentukan sama ada puncanya pepijat permainan atau ujian yang salah.
   - Jika pepijat permainan, baiki dalam kod dan kekalkan penegasan ujian. Contoh: basikal tidak mencapai 90% `topSpeed` kerana had stamina, rintangan atau masa pecutan.
   - Jika ujian yang salah, baiki ujian dalam `tests/e2e/` dengan tunggu keadaan yang betul. Contoh: tunggu simpanan wujud dalam IndexedDB sebelum `reload()`.
   - **Dilarang:** melonggarkan nilai sasaran, menaikkan had masa sebagai pembaikan, `test.skip`/`fixme`, atau retry.
   - Tulis punca setiap ujian dalam laporan.
4. **Imbasan Vite:**
   - Tetapkan `optimizeDeps.entries: ["index.html"]` dalam `vite.config.ts`, supaya hanya aplikasi diimbas.
   - Pastikan amaran `No matching export` hilang daripada log pelayan dev.
   - Jangan padam `tools/convert/` atau `assets-src/`.
5. **Dokumen:** kemas kini `CHANGELOG.md`, `DEVELOPMENT_STATUS.md` dan `plans/HALA-TUJU.md` (042c → Siap pada cawangan).

## Gate

1. `npm run typecheck`
2. `npx biome check src/`
3. `npm test`
4. `knip@6.44.1`, tiada dapatan baharu berbanding asas
5. Suite e2e penuh desktop-chrome, kemudian pixel-7, `--workers=1 --retries=0`, satu pelayan dev. Ulang **dua kali berturut-turut**. Keempat-empat larian mesti `0 failed`. Catat tempoh setiap larian.
6. Binaan Pages (`VITE_BASE_PATH=/misi-kurir-simulator/`) dan `produksi.spec.ts`
7. Log pelayan dev semasa gate 5 tiada `No matching export`.

Commit ikut bahagian. Jangan merge, push atau sunting kontrak. Jangan ubah bajet draw call. Jangan mula 043.
