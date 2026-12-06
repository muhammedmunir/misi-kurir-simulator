# Pelan 046 — Asingkan wasm Rapier + pecah chunk

**Status: SELESAI (7/7, 2026-12-07).** Nombor disahkan pemilik 2026-12-06 (046, bukan 045 — baris 045 `plans/HALA-TUJU.md` sudah diisi "Dokumen seni bina online").

## 1. Matlamat

Bundle JS satu chunk 3.46 MB, 57.9% padanya ialah wasm Rapier yang **terkahung sebagai base64 di dalam `node_modules/@dimforge/rapier3d-compat/rapier.mjs`**. Vite tidak dapat memisahkannya kerana ia bukan import — ia string literal di dalam modul pihak ketiga.

Dua kerja:
1. Asingkan wasm sebagai **aset binari** di `public/`, dimuat dengan `fetch` — bukan base64 dalam JS.
2. Pecah chunk `three` / `react` / `rapier` supaya menu utama tidak perlu memuat kod fizik.

Diukur **sebelum dan selepas**. Tiada dakwaan tanpa angka.

## 2. Angka baseline (diukur 2026-12-06, `dist-baseline/`)

| Item | Angka |
|---|---|
| Chunk JS | **1** chunk |
| Saiz JS | **3.46 MB** (gzip 1,233.06 kB) |
| Wasm base64 inline | **2.00 MB** aksara base64 = **1.50 MB** bait |
| JS tanpa wasm inline | **1.46 MB** |
| Wasm asal `rapier_wasm3d_bg.wasm` | **1,569,397** bait |
| Saiz `rapier.mjs` | **2.13 MB** |

Kaedah ukur: `npx vite build --outDir dist-baseline --emptyOutDir`, kemudian node regex `/[A-Za-z0-9+/]{100000,}/` atas chunk. Jujukan 2,092,530 aksara itu dekod kepada magik `\0asm\x01\x00\x00\x00` dan `buf.equals(rapier_wasm3d_bg.wasm) === true`.

## 3. Punca punca (dibuktikan, bukan disangka)

`node_modules/@dimforge/rapier3d-compat/rapier.mjs` mengandungi:

```js
function dg(){return Lg(this,void 0,void 0,(function*(){
  yield xA(lg.toByteArray("AGFzbQEAAAAB6Qyk..."))   // 2,092,532 aksara
```

`dg` dieksport sebagai `init`. `@react-three/rapier` memanggilnya melalui `importRapier()` (`react-three-rapier.esm.js:755-760`):

```js
const importRapier = async () => {
  let r = await import('@dimforge/rapier3d-compat');
  await r.init();
  return r;
};
```

Jadi wasm sentiasa masuk ke chunk yang mengandungi `rapier.mjs`. `package.json` rapier3d-compat **tidak** mengeksport `./rapier_wasm3d_bg.wasm`, jadi `?url` gagal:

```
GAGAL: [commonjs--resolver] Missing "./rapier_wasm3d_bg.wasm" specifier in "@dimforge/rapier3d-compat" package
```

## 4. Lalian yang telah diuji (probe, 2026-12-06)

| Lalian | Hasil |
|---|---|
| A. `import "...rapier_wasm3d_bg.wasm?url"` | **GAGAL** — specifier tidak dieksport |
| B. `new URL("/rapier_wasm3d_bg.wasm", import.meta.url)` | Berjaya sebagai URL statik, tetapi tidak memaksa Vite memisahkan chunk |
| C. Vite plugin `transform` yang menukar jujukan base64 kepada `yield fetch(URL)` | **BERJAYA** — chunk rapier turun ke **174.1 kB**, tiada base64 besar, `RAPIER_WASM_URL` wujud |

Output probe C (verbatim):

```
CHUNK probe.js 0.1 kB
  ada base64 besar? false
CHUNK rapier-jwjVMGbo.js 174.1 kB
  konteks: "... yield mr(li.toByteArray(yield fetch(RAPIER_WASM_URL).then((a) => a.arrayBuffer())).buffer);"
  ada base64 besar? false
```

Probe ada di `.probe/probe5.mjs` (jangan commit — buang sebelum siap).

## 5. Kerja

1. **Salin wasm ke `public/`.** Skrip `scripts/salin-wasm.mjs` menyalin `node_modules/@dimforge/rapier3d-compat/rapier_wasm3d_bg.wasm` → `public/rapier_wasm3d_bg.wasm`. Skrip ini mesti jalan sebelum `vite build` (tambah ke `prebuild` atau `build`). Wasm **tidak** di-commit; ia aset binaan.
2. **Vite plugin `rapier-wasm-external`** dalam `vite.config.ts`:
   - `transform` pada `rapier3d-compat/rapier.mjs`: gantikan `lg.toByteArray("<base64>")` dengan `lg.toByteArray(yield fetch(RAPIER_WASM_URL).then((r) => r.arrayBuffer()))`.
   - Corak mesti diesankan daripada kandungan sebenar (cari `lg.toByteArray("` — 1 kejadian sahaja), bukan hardcode ofset.
   - Jika penanda tidak ditemui (versi rapier berubah), **gagal dengan ralat jelas**, bukan senyap.
3. **Definisi `RAPIER_WASM_URL`.** Inject sebagai global dalam modul rapier, contohnya `define: { RAPIER_WASM_URL: JSON.stringify(base + "rapier_wasm3d_bg.wasm") }` supaya ikut `VITE_BASE_PATH` (GitHub Pages guna `/misi-kurir-simulator/`).
4. **`manualChunks`** dalam `vite.config.ts`: pisahkan `three`, `react`/`react-dom`, dan `rapier` ke chunk sendiri supaya menu utama tidak memuat fizik.
5. **Lazy-load `GameScene3D`.** `src/app.tsx:4` mengimport statik; tukar kepada `React.lazy` + `Suspense` supaya chunk rapier hanya dimuat apabila `Scene.GAME`. Ini yang benar-benar mengurangkan muat turun pertama.
6. **Ujian.** Lihat §6.

## 6. Ujian (ditulis SEBELUM kod)

- `tests/e2e/bundle.spec.ts` (baru): bina dengan `vite build`, then assert:
  - tiada chunk JS yang mengandungi jujukan base64 ≥ 100,000 aksara;
  - `public/rapier_wasm3d_bg.wasm` wujud dalam output dengan saiz = 1,569,397 bait;
  - chunk entry **tidak** mengandungi `@dimforge/rapier3d-compat`;
  - bilangan chunk JS ≥ 3 (three/react/rapier terpisah).
- Ujian e2e sedia ada mesti kekal hijau: `kenderaan.spec.ts`, `kerjaya.spec.ts`, `naik-turun-motor.spec.ts`, `muat-semula-segera.spec.ts` — semua bergantung pada fizik Rapier. Jika wasm gagal dimuat, ujian-ujian ini akan merah; itu adalah bukti sebenar.
- `npm run typecheck`, `npm run lint`, `npm run test`.

## 7. Risiko

| Risiko | Kawalan |
|---|---|
| Wasm tidak jumpa → fizik mati senyap | Ujian e2e fizik sedia ada mesti hijau; plugin gagal kuat jika penanda tidak ditemui |
| `VITE_BASE_PATH` GitHub Pages | URL wasm mesti guna `base`, bukan `/` kasar |
| Versi rapier berubah → penanda base64 hilang | Plugin reject dengan mesej jelas, bukan senyap |
| Wasm tidak di-commit → binaan bersih gagal | Skrip `salin-wasm.mjs` sebahagian `prebuild`; `public/` dalam `.gitignore` untuk fail ini |
| `fetch` wasm gagal pada `file://` | Permainan sudah memerlukan pelayar web; tiada perubahan |

## 8. Langkah

- [x] **1.** Tulis `tests/e2e/bundle.spec.ts` (merah: bundle sekarang 1 chunk dengan base64 besar).
  - Dilaksana 2026-12-06: 3/4 ujian merah pada bundle semasa (base64 besar, wasm tiada, 1 chunk). Ujian "entry tiada rapier" LULUS sejak awal — minifier membuang string `@dimforge/rapier3d-compat` (0 kejadian dalam chunk), jadi penanda itu tidak dapat membezakan keadaan; bukti sebenar ialah base64 + bilangan chunk + ujian e2e fizik. Nota Windows: `npx` tidak boleh di-spawn (shell=false) — ujian panggil `node_modules/vite/bin/vite.js` terus; `--emptyOutDir` GAGAL ENOTEMPTY bila worker serentak kongsi folder — outDir unik `dist-bundle-test-<pid>`; bacaan output mesti dalam ujian, bukan masa import modul.
- [x] **2.** Tulis `scripts/salin-wasm.mjs` + sambung ke `prebuild`. *Test: `public/rapier_wasm3d_bg.wasm` wujud, saiz 1,569,397.*
  - Dilaksana 2026-12-06: ujian "wasm wujud sebagai aset binari" hijau (1,569,397 bait). `prebuild` dalam `package.json`; wasm ditambah ke `.gitignore`. Bundle ujian turun ke 2 merah (base64 + bilangan chunk) seperti dijangka.
- [x] **3.** Tambah plugin `rapier-wasm-external` + `RAPIER_WASM_URL` dalam `vite.config.ts`. *Test: tiada base64 ≥ 100k dalam sebarang chunk.*
  - Dilaksana 2026-12-06: ujian base64 hijau — chunk turun 3,625.81 kB → 1,533.33 kB (gzip 1,233.06 → 427.26 kB), 0 jujukan base64 ≥ 100k, `yield fetch("<base>rapier_wasm3d_bg.wasm")` wujud. Perincian: URL wasm dibina terus dalam transform (bukan `define` global — lebih ringkas, ikut `base` yang sama). PENING: tampalan mesti ganti SELURUH `toByteArray("<b64>")` dan kekalkan `.buffer)}))` asal — versi pertama menambah `)` berlebihan → sintaks rosak. Plugin reject dengan mesej jelas jika penanda hilang.
- [x] **4.** Tambah `manualChunks` (three/react/rapier). *Test: ≥ 3 chunk JS.*
  - Dilaksana 2026-12-06: 4 chunk JS — entry 188.43 kB, react 223.23 kB, rapier 422.25 kB, three 694.21 kB. Ujian bundle 4/4 hijau.
- [x] **5.** Lazy-load `GameScene3D` dalam `src/app.tsx`. *Test: chunk entry tiada rapier.*
  - Dilaksana 2026-12-07: `React.lazy` + `Suspense`; chunk `GameScene3D-*.js` (67.90 kB) terpisah, entry turun 188.43 → 122.96 kB. Ujian bundle 4/4 hijau; `muat-semula-segera` (fizik) hijau. PENING: entry masih ada import statik `react`/`three` (dibundel bersama zustand oleh Rollup) — itu dijangka dan tidak memuat kod fizik Rapier; bukti sebenar ialah chunk `GameScene3D` + `rapier` terpisah dan ujian fizik. Ujian e2e fizik lain (kenderaan, naik-turun-motor) GAGAL dengan angka sama pada commit sebelum 046 (4bb7abe, diuji dalam worktree) — pre-existing, bukan akibat pelan ini.
- [x] **6.** Ukur semula, banding dengan §2, rekod dalam fail ini.
  - Dilaksana 2026-12-07 (`dist-final/`, `vite build --outDir dist-final --emptyOutDir`):

    | Item | Sebelum (§2) | Selepas |
    |---|---|---|
    | Chunk JS | 1 chunk | **5 chunk** (entry, react, rapier, three, GameScene3D) |
    | Saiz JS | 3.46 MB (gzip 1,233.06 kB) | **1.46 MB** (gzip **415.94 kB**) |
    | Wasm | base64 2.00 MB inline dalam JS | **aset binari** `rapier_wasm3d_bg.wasm`, 1,569,397 bait, `fetch` semasa init fizik |
    | Muat turun pertama (menu) | 1,233.06 kB gzip (semua JS) | **111.23 kB gzip** (entry 40.65 + react 67.64 + CSS 2.94) |

    Pecahan gzip: entry 40.65 kB, react 67.64 kB, rapier 110.09 kB, three 174.21 kB, GameScene3D 23.36 kB. Chunk rapier + three + GameScene3D (307.66 kB gzip + wasm) hanya dimuat apabila `Scene.GAME`.
- [x] **7.** Gelung penuh + commit pada `master`.
  - Dilaksana 2026-12-07: `tsc --noEmit` lulus; `biome check` 205 fail, tiada pembetulan; vitest `Test Files 71 passed (71)` / `Tests 773 passed (773)`; `playwright test tests/e2e/bundle.spec.ts` → `8 passed (29.2s)` (4 ujian × 2 worker). Folder binaan sementara (`dist-final`, `dist-bundle-test-*`) dan `.probe/` dibuang.

## 9. Yang TIDAK dibuat dalam pelan ini

- Tiada penukaran versi rapier.
- Tiada PWA/service worker (ada dalam senarai idea `plans/HALA-TUJU.md`).
- Tiada perubahan pada kod fizik permainan.