# Pelan 037 — Pakej penuh: sedia untuk dimainkan (sempadan dunia, bumbung gudang, Bahasa Melayu, terbit di web)

**Status: DONE (2026-12-06, commit `5d68a2d` pada `c9/037-pakej`; belum di-merge).** Diluluskan (perancang, 2026-12-05). Asas: master `d0765de` (036 sudah di-merge). Kontrak `src/__contract__/037-sedia-main.test.ts` dan pindaan kontrak sedia ada sudah ditulis (lihat "Kontrak dan pindaan"). Sebelum mula, kontrak yang gagal hanyalah yang menunggu kerja pakej ini.

Pelaksana: **C9, dari mula hingga akhir, tanpa berhenti di tengah.** Penyemak: Claude, **sekali di hujung**. Lihat `plans/HALA-TUJU.md` untuk kedudukan pakej ini.

## Kenapa

Pemilik mahu permainan "hidup" dahulu: boleh dimainkan oleh orang lain melalui pautan, tanpa perkara asas yang terasa rosak. Empat perkara terasa rosak sekarang:
- pemain boleh keluar dari peta;
- gudang tiada bumbung;
- banyak teks dalam bahasa Indonesia;
- belum ada pautan untuk dikongsi.

## Cara kerja (BACA)

- Buat **A → F** berturut-turut. **SATU commit untuk seluruh pakej** selepas gate penuh lulus.
- **STOP hanya jika:**
  - perlu menyunting `src/__contract__/` atau `tests/contract/`;
  - ada risiko simpanan hilang;
  - perlu memuat turun aset;
  - perlu menukar tetapan repo GitHub. Tetapan repo dibuat oleh pemilik.
- Ujian e2e yang menukar keadaan stor mesti melalui `window.__mks`.
- Playwright dijalankan berturutan (desktop kemudian Pixel 7, `--workers=1`, satu pelayan dev). Simpan tangkapan dalam `.playwright-mcp/plan-037/` dan jangan commit tangkapan itu.
- Kemas kini `DEVELOPMENT_STATUS.md` dan `CHANGELOG.md` dalam commit yang sama.

## A — Jalan lingkar dan sempadan dunia

Masalah sekarang: tujuh jalan grid (`ROAD_LINES` −120…120) memanjang hingga ±200 dan berakhir di padang rumput. Tiada halangan di tepi dunia (`worldColliders`), jadi pemain boleh berjalan atau menunggang keluar dari peta.

1. **Jalan lingkar segi empat pada ±160** (`WORLD_RING = 160` dalam `road-tiles.ts`, lebar 12 m).
   - Setiap jalan grid berakhir pada jalan lingkar dan membentuk simpang T. Tiada jalan mati.
   - Jubin jalan di luar lingkar dibuang.
   - Gunakan jubin sedia ada: `cross` untuk simpang dan penjuru, `straight` untuk segmen. Jangan muat turun jubin selekoh.
2. **Tepi semula jadi di luar lingkar** (jalur +6 m hingga ≈ ±230), menggunakan aset yang sudah ada atau geometri prosedur rendah poligon:
   - **utara:** barisan pokok `tree-large`/`tree-small`, padat seperti hutan;
   - **timur:** sungai (satah air prosedur) dengan pagar penghadang;
   - **selatan:** ladang sawit (pokok prosedur ringkas, instanced);
   - **barat:** bukit rendah prosedur.

   Di hujung luar setiap simpang T, letak `construction-cone` dan `road-sign`, supaya tepi itu jelas sebagai tepi bandar dan tidak kelihatan seperti pepijat.
3. **Halangan:** empat kotak pejal panjang di luar tepi jalan lingkar (+3 m) ditambah dalam `worldColliders()`.
   - Pemain dan motor tidak boleh melepasinya pada laju maksimum. Uji pada 30 dan 144 fps.
   - Jalan lingkar mesti boleh dipandu sepenuhnya tanpa tersangkut.
4. **Trafik NPC** tidak melepasi jalan lingkar. Jika trafik sampai ke lingkar, ia membelok mengikut lingkar atau berpatah balik. Kontrak 014 mesti terus lulus.
5. **Minimap** memaparkan jalan lingkar dan tepi semula jadi. **Stesen minyak Pelan 036** mesti berada di dalam lingkar.
6. Bajet render kekal: desktop ≤ 110, Pixel 7 ≤ 80. Hiasan tepi menggunakan `instancedMesh` atau geometri yang dicantum.

## B — Bumbung gudang

`WarehouseBuilding.tsx` kini sengaja dibiarkan tanpa bumbung ("open-roof shell") supaya kamera dapat melihat ke dalam.

1. Tambah **bumbung zink** penuh yang padan dengan dinding dan papan tanda sedia ada, dengan cucur atap kecil.
2. Bumbung menjadi **lutsinar (≈ 0.15) atau disembunyikan** bila kamera atau pemain berada dalam tapak gudang. Ia kembali legap bila keluar, dengan peralihan ≤ 0.3 s.
3. Ikut corak lutsinar bangunan sedia ada (Pelan 019). Kamera dan perlanggaran tidak berubah.
4. Bukti: tangkapan dari luar (siang/malam) dan dari dalam di meja isihan, pada desktop dan Pixel 7.

### B2 — Bangunan yang rosak (diaudit oleh perancang, 2026-12-04)

Perancang menjalankan permainan dan mengambil tangkapan dari udara dan paras mata. Dapatan:

1. **"Silo" kelabu di blok kedai.**
   - Punca: `city-blocks.ts:26` `SHOP_MODELS = ["low-detail-building-c", "low-detail-building-j"]`. Model ini ialah model Kenney untuk bangunan **jauh** (0.5 × 2.25 unit). Apabila diskalakan ×7.8, ia menjadi menara bulat setinggi ≈ 17 m, disusun 4 sebaris.
   - Gantikan dengan **deretan kedai** 2–3 tingkat menggunakan model `building-a`…`building-n` sedia ada. Muka hadapan menghadap jalan, dan kaki lima di hadapan.
2. **Kanopi `detail-awning-wide` terapung** di antara "silo" pada ketinggian 2.2 m (`city-blocks.ts:156`). Kanopi mesti melekat pada muka hadapan kedai, atau dibuang.
3. **Kabel elektrik merentasi blok dan bumbung rumah.** Dari udara, kabel kelihatan sebagai garisan hitam di atas segalanya. Kabel mesti mengikut tepi jalan sahaja, tanpa memotong blok secara pepenjuru.
4. **Hujung dunia:** padang hijau 500 × 500 berakhir dengan langit kosong, dan jalan mati di tengah rumput. Ini diselesaikan oleh A, ditambah tepi semula jadi hingga ufuk dan kabus yang menutup sempadan.

Bukti sebelum: tangkapan perancang (udara, paras mata, blok kedai, tepi utara, penjuru). Bukti selepas: sudut yang sama.

> Perkara gaya, bukan pepijat, dipindahkan ke 038: menara pencakar langit bercampur dengan rumah tanpa zon, semua rumah berbumbung hijau yang sama, dan watak/motor yang lain gaya.

## C — Bahasa Melayu Malaysia

Semua **teks paparan** ditukar kepada BM: HUD, panel, butang, mesej, notis, `aria-label`, tajuk halaman dan manifest PWA.
- **Tidak ditukar:** pengecam kod (`Packet`, `packetId`, `"matic"`, nama fail, id simpanan).
- **Simpanan lama mesti dimuat tanpa perubahan.**

**Glosari (diluluskan pemilik):**

| Sekarang | BM |
|---|---|
| paket / Paket / PAKET | parsel / Parsel / PARSEL |
| kurir | kurier. Jenama **"Misi Kurir Simulator" kekal** |
| Meja Sortir, sortir | Meja Isihan, isih |
| titip, titipan | tinggal pada jiran |
| berangkat | bertolak |
| Motor Matic | skuter |
| uang / mobil / truk / bensin / BBM | wang / kereta / lori / petrol / minyak |
| Lanjut / Pengaturan / kamu / silakan | Teruskan / Tetapan / anda / sila |
| Rupiah, Rp | ringgit, RM |

1. Imbas semua rentetan dalam `src/**/*.tsx?` (bukan ujian) dan `index.html`. Senaraikan setiap perubahan dalam laporan (fail:baris, lama → baharu).
2. Perkataan Indonesia lain yang tidak ada dalam glosari dicatat dalam laporan dan diubah mengikut BM baku. Jika ragu, jangan ubah; tanya perancang dalam laporan.
3. Kontrak yang mengunci teks lama akan dipinda oleh perancang sebelum pakej diluluskan. C9 hanya mengemas kini ujian biasa dan e2e.

## D — Terbit di web (GitHub Pages)

1. `vite.config.ts`: tetapkan `base` daripada pemboleh ubah persekitaran (`/misi-kurir-simulator/` untuk Pages; `/` untuk dev dan Playwright).
   - Semua URL aset (`/models/...`, bunyi, ikon) mesti melalui `import.meta.env.BASE_URL`.
   - Tambah ujian unit yang mengimbas `src/` untuk URL aset mutlak.
2. Tambah aliran kerja `.github/workflows/pages.yml`:
   - jalankan build pada setiap push ke `master`;
   - gate ringkas sebelum build: `tsc` + vitest;
   - muat naik `dist/` ke Pages.

   `window.__mks` dan paparan dev tidak boleh muncul dalam build produksi. Sahkan dengan `vite preview`.
3. **Pemilik** menghidupkan Pages di tetapan repo (Settings → Pages → Source: GitHub Actions). C9 tidak menukar tetapan repo.
4. Uji build produksi secara tempatan:
   - `vite build` + `vite preview` dengan base Pages;
   - permainan baharu → hantar satu parsel → muat semula → Teruskan.
   - Kedua-dua profil Playwright, satu spec ringkas `tests/e2e/produksi.spec.ts`.

## E — README dan dokumen

1. `README.md` mesti sepadan dengan keadaan sebenar:
   - ringgit;
   - `npm`, bukan `pnpm`;
   - port Vite sebenar;
   - pautan Pages;
   - ciri yang **benar-benar ada** dipisahkan daripada ciri "dirancang". Rujuk `plans/HALA-TUJU.md`.
2. `THIRD_PARTY_NOTICES.md` mesti lengkap untuk semua aset yang di-commit: Kenney, Quaternius, skuter.

## F — Pindahan semakan 036: pam didahulukan

Masalah: jika motor diletak di lorong antara dua pam, setiap kedudukan di pulau pam berada dalam `MOUNT_DISTANCE` motor. E sentiasa naik motor dan panel isi minyak tidak dapat dibuka.

1. `pumpFor(point, { full, human })` dalam `src/vehicles/fuel-stations.ts`: pulangkan stesen jika `point` di pulau pam (`stationAtPump`), kenderaan aktif bukan tenaga manusia, dan belum penuh. Selain itu `undefined`.
2. `PlayerController` memakai `pumpFor` (berjalan kaki sahaja) dan tidak lagi mengetepikan pam bila boleh naik motor.
3. `getActionButton`: `atPump` mengatasi `NAIK MOTOR`. Barang di tangan (`LETAK DALAM MOTOR`) dan `AMBIL PARSEL` kekal didahulukan.
4. e2e `kenderaan.spec.ts`: tambah kes motor diletak di tengah pulau pam → E buka panel → isi → tutup → E naik motor (tangki penuh).

## Kontrak dan pindaan (DITULIS oleh perancang, 2026-12-05)

**Baharu: `src/__contract__/037-sedia-main.test.ts`.** API yang perlu disediakan oleh C9:

| Eksport | Fail | Kehendak kontrak |
|---|---|---|
| `WORLD_RING = 160` | `road-tiles.ts` | 81 simpang (49 grid + 28 T + 4 penjuru); setiap jalan grid dan sisi lingkar ditutup −166…166 tanpa jurang; tiada jubin/lampu di luar 166 |
| `worldBoundary(): Rect[]` | `world-collision.ts` | 4 kotak, muka dalam pada ±169, tebal ≥ 20 m, panjang ≥ 378 m (menutup penjuru); termasuk dalam `worldColliders()` |
| — | `world-collision.ts` | motor 40 m/s dan pemain 8 m/s pada 30/144 fps tidak melepasi ±169; seluruh jalan lingkar (tengah, lorong ±3) bebas halangan |
| `restoreWorld` | `PlayerController.tsx` | kedudukan pemain/motor simpanan lama di luar ±166 dimuat ke dalam dunia; kedudukan sah tidak berubah |
| trafik NPC | `npc-traffic.ts` | kekal dalam ±166 (berpatah balik atau membelok di lingkar; bukan balut ke ±200) |
| `pumpFor` | `fuel-stations.ts` | lihat F |
| `assetUrl(path)` | `src/lib/asset-url.ts` (baharu) | `BASE_URL` + laluan tanpa `/` awal. Setiap `useGLTF(`, `useGLTF.preload(`, `useTexture(`, `fetch(` dalam `src/` mesti bermula dengan `assetUrl(` atau `x.map(assetUrl)`. Pemalar URL (`/models/...`) boleh kekal kerana kontrak 008/015 menguncinya |
| `index.html`, `public/manifest.json` | — | tiada `href`/`src`/`start_url`/`scope`/ikon bermula `/` (kecuali `/src/main.tsx`); guna `%BASE_URL%` atau laluan relatif |
| `vite.config.ts` | — | `base: process.env.<NAMA> ?? "/"` |
| teks | `src/**` | tiada perkataan glosari Indonesia dalam rentetan atau teks JSX (kecuali jenama "Misi Kurir Simulator", rentetan seperti id, laluan import, dan `src/dev/`). Contoh: tab `Sortir` → `Isihan`, `aria-label="Gudang: meja isihan"`, "Titip pada jiran" → "Tinggal pada jiran", "Motor Matic Gen-2" → "Skuter Gen-2", "PUSAT POS KURIR" → "PUSAT POS KURIER" |

Id simpanan (`"titip"`, `"matic"`, `"truk"`, `"sortir"` sebagai keadaan dalaman) tidak ditukar.

**Pindaan kontrak sedia ada (sudah dibuat oleh perancang):**
- `005-langkah-11b-instancing`: 49 → 81 simpang; liputan −166…166; lampu boleh di kaki lima jalan lingkar; laluan `models/city-kit-commercial/` tanpa `/` awal.
- `010-alamat-minimap`: laluan `models/city-kit-suburban/` tanpa `/` awal.
- `007-asas-pergerakan`: bilangan `worldColliders` + `worldBoundary().length`.
- `014-trafik`: had ±200 → ±166.
- Teks: `005-langkah-10`, `005-langkah-5-serah-terima`, `005-langkah-6`, `005-langkah-8`, `006-cod`, `013-angkat-paket`, dan e2e kontrak `landscape-overlap`, `landscape-panels`, `minimap`, `pergerakan`, `render-budget`, `render-budget-serah`, `render-info`, `vertical-slice`:
  - `SERAH/PULANGKAN/AMBIL PAKET` → `… PARSEL`;
  - `Serahkan paket` → `Serahkan parsel`;
  - `Parsel diletak dalam motor`, `Ambil parsel dari motor dahulu`;
  - `meja sortir` → `meja isihan`;
  - `Nama kurier...`;
  - `Berangkat (N paket)` → `Bertolak (N parsel)`.

Ujian biasa dan e2e C9 (`tests/e2e/*`, `src/**/*.test.ts`) dikemas kini oleh C9 sendiri.

## Gate akhir

Semua perkara berikut mesti lulus:
- `tsc`
- `biome check src/` (kod keluar 0)
- vitest SEMUA
- `knip@6.44.1` tanpa baris baharu berbanding asas
- Playwright penuh, dua profil, berturutan
- bajet render
- `vite build` dengan base Pages berjaya

## Laporan akhir

Laporan akhir mesti mengandungi:
- hash commit;
- output gate;
- senarai perubahan teks;
- tangkapan: jalan lingkar dari udara, tepi utara/timur/selatan/barat, cubaan melepasi sempadan, gudang luar/dalam, HUD dan panel dalam BM;
- draw call sebelum dan selepas;
- arahan untuk pemilik menghidupkan Pages;
- apa-apa yang dilangkau.

**Jangan push atau merge.**
