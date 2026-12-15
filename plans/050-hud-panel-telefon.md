# Pelan 050 — HUD & panel telefon, kamera serah terima

**Status: SIAP (`master` df95da0, 2026-12-15).** Garis dasar: `master` selepas commit ini. Cawangan: `c9/050-hud-panel-telefon`.

Pelan pertama daripada audit `plans/050-audit-uiux.md`. Urutan 050 → 055 dipersetujui pemilik pada 2026-12-14.

## Keputusan pemilik (2026-12-14)

- Pemilik: "banyak area yang kosong, kenapa stesen petrol dan lain-lain buruk gila UI dia… anda dah check semuanya ke dari UI/UX?" Selepas audit: "saya ikut recommanded dari anda".
- Pemilik bermain di telefon (Redmi 9, landskap 823×309). HUD yang menutup dunia didahulukan sebelum basikal, watak, stesen dan bandar.

## Kenapa — punca diukur perancang (master 4755441)

Ukuran dibuat dengan kontrak baharu, bukan anggaran. Takrif "unsur HUD pejal" ada dalam docblock `hud-telefon.spec.ts`.

| # | Masalah | Ukuran semasa | Sasaran |
|---|---|---|---|
| 1 | Dunia tertutup HUD, landskap | kaki 58.5%, basikal 61.9%, kereta 60.8% dunia kelihatan | ≥ 70% |
| 2 | Dunia tertutup HUD, potret | 75.7% / 79.5% / 75.9% | ≥ 80% |
| 3 | Panel gudang landskap | 0 baris parsel lengkap kelihatan | ≥ 3 |
| 4 | Panel bersepah | Landskap: kad status, kad tugas, meter stamina, teks bantuan dan butang "Tunggu..." terpotong di tepi panel gudang, minyak dan serah terima. Potret: butang BREK terpotong di tepi panel minyak. | tiada unsur terpotong |
| 5 | Papan bilik landskap | `onlineDemo` tiada papan, jadi tidak boleh diuji tanpa pelayan. Semakan 049: papan menutup butang tindakan. | papan tidak menutup `.touch-btn`; dunia ≥ 65% dengan bar bilik |
| 6 | Kamera serah terima | Desktop zon 5: 40% penerima di bawah panel. **Potret zon 1: penerima di luar skrin, syot hanya jalan kosong.** Landskap: 100% penerima di bawah panel di kesemua 9 alamat. | penerima ≥ 60% dalam skrin, ≤ 15% di bawah panel, objek dekat kamera ≤ 5% |

Tangkapan bukti: `.playwright-mcp/plan-050-bukti/` (tidak di-commit).

## Skop

**Termasuk:**
- susun atur HUD telefon (landskap dan potret);
- panel gudang, minyak/cas dan serah terima sebagai lembaran yang kemas di telefon;
- papan bilik online landskap;
- `onlineDemo` mengisi papan bilik;
- kamera serah terima di ketiga-tiga paparan.

**Tidak termasuk:**
- reka bentuk semula kandungan panel minyak/cas (meter, RM10/RM20 — itu Pelan 053);
- model 3D;
- menu utama (Pelan 055);
- HUD desktop, kecuali yang perlu untuk kamera serah terima. HUD desktop tidak boleh menjadi lebih teruk.

## Kontrak (C9 tidak boleh menyunting)

- `tests/contract/e2e/hud-telefon.spec.ts`: konfigurasi utama, pixel-7 sahaja, konteks landskap 823×309 dan potret 412×915. Lima ujian:
  - dunia kelihatan landskap dan potret (A);
  - panel landskap dan potret (B, C);
  - online landskap (D).
- `tests/contract/e2e/serah-kamera.spec.ts`: desktop-chrome, pixel-7 potret dan pixel-7 landskap; 9 alamat setiap satu. Ukuran melalui cangkuk React DevTools palsu (tiada API C9).

**Kekangan kontrak lama yang mesti dipatuhi:**
- `005-langkah-10-pepijat-telefon` B20: teks petunjuk ("Ketik butang tindakan untuk naik basikal / interaksi", "Masuk gudang, ketik butang tindakan di meja isihan", "Tekan E …") kekal dalam DOM. Ia BOLEH disembunyikan secara visual dalam landskap (CSS), tetapi tidak boleh dibuang.
- `005-langkah-12-kamera-landskap`: `.nav-hud` tiada semasa serah terima dan muncul semula selepasnya; `cameraObstacles()` di aras modul; tiada `clampCamera(` dalam `CameraFollow.tsx`.
- `landscape-overlap.spec.ts` dan `landscape-panels.spec.ts`: butang menu tidak bertindih teks versi; setiap butang panel serah terima boleh dicapai dengan klik sebenar dalam 823×309 (panel boleh ditatal).
- `008-model-kurier`: `CameraFollow.tsx` memanggil `handoverShot(door, aspect)` bila `session.handover`; `handoverShot(...).cam.z > door.z + 4` dan `look.z < cam.z` untuk aspek 0.46/1/1.78. Pelarasan tambahan (contoh anjakan mengikut kotak panel atau kedudukan penerima) dibuat SELEPAS panggilan itu.
- `006-cod` B22: `.wh-panel__row` kekal `display: flex` dengan `gap`; grid wang kekal `repeat(3, 1fr)`.
- `minimap.spec.ts`: minimap tidak bertindih mana-mana butang.
- `049b-premis-guni-lari`: HUD memakai `staminaHint(`; tiada literal "Tahan Shift untuk lari".
- `main-bersama-sambung` (landskap): papan bilik dalam viewport, tidak bertindih `.nav-hud`, butang bar dan lobi ≥ 44×44, kontras ≥ 4.5:1, dan `aria-expanded`/`aria-controls`.
- `bersama-label-landskap`: label nama tidak bertindih bar bilik atau `.nav-hud`.
- Semua butang sentuh kekal ≥ 44×44 px. Kontras teks ≥ 4.5:1.
- Bajet draw call tidak berubah (HUD ialah DOM).

## A — HUD telefon landskap

- Kad status (berjalan/memandu) dan kad tugas digabung atau diringkaskan menjadi jalur padat:
  - ikon/label pendek + meter stamina/tenaga + kelajuan;
  - tugas satu baris ("3 parsel · Seterusnya: Kedai Runcit Mak Minah").
- Teks petunjuk panjang disembunyikan secara visual dalam landskap rendah (cadangan: `@media (orientation: landscape) and (max-height: 500px)`), tetapi kekal dalam DOM (B20).
- Minimap, bar atas (Lv, wang, jam, Simpan, Menu, profil) dan butang tindakan dikecilkan secara berkadar. Sasaran sentuh kekal ≥ 44 px.
- Dunia kelihatan ≥ 70% semasa berjalan kaki, mengayuh basikal dan memandu kereta.

## B — HUD telefon potret

- Kad bawah digabung menjadi satu jalur. Dunia kelihatan ≥ 80%.

## C — Panel telefon

- Bila panel gudang, minyak/cas atau serah terima terbuka di telefon:
  - kad HUD bawah dan butang tindakan/BREK disembunyikan, atau berada sepenuhnya di bawah panel;
  - tiada unsur terpotong di tepi panel.
  - Latar dimalapkan (≥ 90% viewport) dibenarkan.
- Landskap: panel gudang memaparkan ≥ 3 baris parsel lengkap tanpa menatal. Contoh pendekatan: pengepala padat, baris dua lajur, atau lembaran setinggi skrin dengan pengepala melekit.
- Butang panel serah terima kekal boleh dicapai dengan klik sebenar (landscape-panels).

## D — Online landskap

- `__mks.onlineDemo(n)` (DEV) mengisi `board: []` tanpa menetapkan `wallet`. Butang `Papan bilik` tersedia dan baris memaparkan `Menunggu kiraan` tanpa wang, selaras dengan kontrak 047b (`bandar-online-bajet`).
- Papan bilik terbuka tidak bertindih `.touch-btn`. Bar bilik dipadatkan; dunia kelihatan ≥ 65% (papan tertutup).

## E — Kamera serah terima (`CameraFollow.tsx`, `handoverShot`)

- Syot mesti membingkai penerima di bahagian skrin yang TIDAK ditutup panel:
  - desktop: kiri panel;
  - potret: atas lembaran;
  - landskap: kiri atau atas panel, ikut susun atur baharu.
- Gunakan kedudukan penerima sebenar (kumpulan `penerima-<zoneId>`, 049b) atau `zone.position`, serta kotak panel sebenar atau anggarannya.
- Di setiap alamat (9) dan paparan (3):
  - ≥ 60% kotak penerima dalam skrin;
  - ≤ 15% di bawah panel;
  - objek legap dalam 3 m dari kamera ≤ 5% skrin.
- Potret zon 1 (serah terima pertama selepas permainan baharu) mesti dibaiki: punca syot jalan kosong mesti ditemui dan dilaporkan.

## F — Ujian sendiri C9 dan dokumen

- Ujian unit untuk logik susun atur/kamera baharu.
- Kemas kini `DEVELOPMENT_STATUS.md`, `CHANGELOG.md` dan `TECHNICAL_DECISIONS.md`.

## Kuasa C9 (arahan pemilik)

C9 melaksanakan seluruh pakej hingga gate lulus tanpa bertanya. Bila ujian gagal, binaan rosak, ujian lama tidak stabil, atau ada isu yang ditemui dalam skop pakej ini:
1. cari punca sebenar;
2. baiki dalam kod produksi atau ujian MILIK C9;
3. jalankan semula;
4. catat punca dan pembaikan dalam laporan.

Reka bentuk visual ikut antislop (tiada kecerunan ungu generik, hierarki tipografi jelas, satu aksen tegas). Ujian berasaskan masa yang gagal hanya bila mesin sibuk mesti diulang bersendirian; laporkan kedua-dua keputusan.

Kekal tidak boleh:
- menyunting `src/__contract__/` atau `tests/contract/`;
- melonggarkan konfigurasi gate;
- menukar versi Playwright (kekal 1.65.1) atau menjalankan `npx playwright install`;
- memuat turun aset;
- menulis `.env*`;
- push, merge atau deploy;
- mula Pelan 051.

## Gate

1. `npx tsc --noEmit` dan `npm run typecheck:server`.
2. `npx biome check src/ server/`.
3. `npm test` — 0 gagal.
4. Knip@6.44.1 berbanding asas — tiada dapatan baharu.
5. Playwright konfigurasi utama, suite penuh, `--workers=1 --retries=0` untuk KEDUA-DUA profil: `--project=desktop-chrome`, kemudian `--project=pixel-7`. Keputusan: 0 failed, termasuk `hud-telefon` dan `serah-kamera`. Laporkan `[hud-telefon …]`, `[serah-kamera …]` dan `[bandar-online …]`.
6. Binaan Pages (PowerShell, `VITE_BASE_PATH=/misi-kurir-simulator/`) + `produksi.spec.ts` kedua-dua profil.
7. `npm run test:online-tempatan` — 0 failed.
8. Tangkapan dalam `.playwright-mcp/plan-050/`:
   - HUD landskap dan potret (kaki, basikal, kereta);
   - panel gudang, minyak dan serah terima landskap dan potret;
   - papan bilik demo landskap;
   - serah terima zon 1, 5 dan 9 di ketiga-tiga paparan;
   - HUD desktop (bukti tidak lebih teruk).
9. Akhiri laporan dengan "sedia untuk semakan perancang".

**STOP dan lapor verbatim hanya jika:**
- kontrak bercanggah atau mustahil dipenuhi bersama (sertakan ukuran);
- kontrak lama gagal kerana keperluan pelan ini sendiri.

## Catatan semakan perancang (2026-12-15)

- Pindaan D (perancang, semasa pelaksanaan): `onlineDemo` mengisi `board: []` tanpa `wallet`, kerana kontrak 047b melarang "RM" dalam demo. Kedua-dua kontrak dipenuhi tanpa pindaan kontrak.
- Ukuran akhir: landskap dunia 79.2% / 79.3% / 76.5% (kaki/basikal/kereta); potret 86.2% / 87.2% / 84.5%; landskap online 0.820; serah-kamera inView 1, overlap 0, coverage 0 di 27 ukuran; bandar-online desktop 82 / Pixel 7 71 draw call.
- Punca syot kosong zon 1: kamera masih di kedudukan lama selepas teleport jauh; kini dipotong terus bila > 20 m.
- Untuk pelan kemudian: dalam syot potret, kurier berdiri di hadapan penerima dan menutup sebahagian badannya (bawa ke 052). `CameraFollow` mencipta `Vector3` dan memanggil `querySelector` setiap bingkai semasa serah terima — kecil, boleh dikemaskan bila fail itu disentuh semula.
