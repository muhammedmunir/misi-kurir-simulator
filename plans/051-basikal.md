# Pelan 051 — Basikal kurier: model gaya dunia dan kayuhan yang munasabah

**Status: SIAP (2026-12-15, `master` 6e23763).** Pemilik menerima rupa basikal. Garis dasar: `master` selepas commit ini. Cawangan: `c9/051-basikal`.

Pelan kedua daripada audit `plans/050-audit-uiux.md`.

## Keputusan pemilik

- Pemilik (2026-12-14): "saya juga da naik basikal model nya buruk gila dan kenapa dia kayuh pelik".
- Tiada muat turun aset. Model kekal prosedur (kod), dibentuk semula. Perancang mencadangkan ini kerana tiada model basikal dalam kit sedia ada dan basikal prosedur boleh dipadankan tepat dengan kaki pendek watak Mini.

## Kenapa — punca diukur perancang (master 3b0910e)

Tangkapan: `.playwright-mcp/plan-051-bukti/` (tidak di-commit).

| # | Masalah | Ukuran semasa | Sasaran |
|---|---|---|---|
| 1 | Kayuhan terlalu laju | Engkol = separuh kelajuan roda: 129 rpm pada laju puncak 6.5 m/s | 70–95 rpm pada laju puncak; ≥ 45 rpm pada 5 m/s |
| 2 | Roda boleh kelihatan berpusing ke belakang atau berkelip | 12 jejari setebal ~4 mm; 0.90 rad sebingkai pada 30 FPS, separuh jarak jejari 0.26 rad | tiada kesan itu hingga laju puncak pada 30 FPS (≤ 3 jejari, atau cakera) |
| 3 | Basikal seperti dawai di bawah watak blok | lebar tayar 3.2 cm; tiub rangka 1–2 cm | tayar ≥ 6 cm; rangka tebal bergaya blok |
| 4 | Tiada identiti kurier | hanya rak rata 1.8 cm; motosikal sudah ada kotak oren berlabel biru | kotak penghantaran di belakang, sepadan dengan motosikal |

Yang sudah betul dan mesti kekal: kaki berada di pedal (jarak 0.044 m), lutut bergerak 0.10 m, kasut di luar rangka (|x| 0.14 m).

## Skop

**Termasuk:** model basikal Mini (rangka, roda, garpu, engkol, pelana, kotak), nisbah engkol, dan postur penunggang basikal Mini jika perlu.

**Tidak termasuk:** motosikal, kereta, van dan lori; basikal set penuh (nilai `bicycleSetFor(false)` kekal, kontrak 041d); fizik, laju, muatan dan ekonomi basikal; watak pemain (Pelan 052); model pemain lain dalam talian (`RemotePlayers.tsx`).

## Kontrak (C9 tidak boleh menyunting)

- `src/__contract__/051-basikal.test.ts`: kadar kayuhan, putaran berkadar jarak, jangkauan pedal, lebar tayar, kesan roda 30 FPS, bajet ≤ 3500 segi tiga (kini 2160).
- `tests/contract/e2e/basikal-gaya.spec.ts` (desktop): kotak `bicycle-crate`, ≤ 7 mesh, kasut di luar rangka, kaki di pedal, lutut bergerak.

**Kontrak lama yang mesti dipatuhi:**
- `041d-skala-dunia`: jejari roda Mini 0.22–0.33 m; pedal ≥ 0.04 m di atas tanah; lengan engkol ≥ 0.07 m; set penuh tidak berubah.
- `skala-mini.spec.ts`: jarak kaki ke pedal ≤ 0.06 m sepanjang kayuhan.
- `kamera-watak.spec.ts`: tangan di hendal dan pembingkaian kamera semasa menunggang basikal.
- `render-budget-serah.spec.ts`: draw call ≤ 110 desktop, ≤ 80 Pixel 7.

## A — Kayuhan

- Tukar nisbah engkol dalam `advanceBicycle` supaya kadar kayuhan berada dalam julat kontrak. Putaran masih berkadar dengan jarak: berhenti bila basikal berhenti, songsang bila undur.
- Kaki kekal di pedal melalui IK sedia ada.

## B — Model

- Bahasa bentuk: low-poly blok seperti bangunan, van dan watak dalam dunia. Bukan basikal lumba realistik.
- Tayar gemuk gelap, rim terang, ≤ 3 jejari tebal atau cakera.
- Rangka tebal dengan satu warna utama; pelana dan pemegang gelap; pengadang rantai atau lumpur jika membantu siluet.
- Siluet mesti jelas dari kamera susulan belakang dalam potret dan landskap, bukan hanya dari sisi.

## C — Kotak penghantaran

- Objek bernama `bicycle-crate` dalam kumpulan `bicycle`, di atas rak belakang, lebar ≥ 0.22 m dan tinggi ≥ 0.15 m.
- Warna dan label sepadan dengan kotak motosikal (`#f59e0b`, label `#1d3a8a`).
- Tidak menembusi badan penunggang atau roda belakang. Hiasan sahaja: muatan dan ekonomi tidak berubah.

## D — Postur

- Penunggang kelihatan duduk di pelana dan memegang hendal, bukan terperosok di atas rangka. Kedudukan pelana, engkol dan hendal boleh ditala dalam had kontrak 041d dan jangkauan kaki 0.318 m.

## E — Ujian sendiri C9 dan dokumen

- Ujian unit untuk geometri dan nisbah baharu.
- Kemas kini `DEVELOPMENT_STATUS.md`, `CHANGELOG.md` dan `TECHNICAL_DECISIONS.md`.

## Kuasa C9 (arahan pemilik)

C9 melaksanakan seluruh pakej hingga gate lulus tanpa bertanya: cari punca sebenar, baiki dalam kod produksi atau ujian MILIK C9, jalankan semula, dan catat dalam laporan. Ujian masa yang gagal hanya bila mesin sibuk mesti diulang bersendirian; laporkan kedua-dua keputusan.

Kekal tidak boleh:
- menyunting `src/__contract__/` atau `tests/contract/`;
- melonggarkan konfigurasi gate;
- menukar versi Playwright (kekal 1.65.1) atau menjalankan `npx playwright install`;
- memuat turun aset;
- menulis `.env*`;
- push, merge atau deploy;
- mula Pelan 052.

## Gate

1. `npx tsc --noEmit` dan `npm run typecheck:server`.
2. `npx biome check src/ server/`.
3. `npm test` — 0 gagal.
4. Knip@6.44.1 berbanding asas — tiada dapatan baharu.
5. Playwright konfigurasi utama, suite penuh, `--workers=1 --retries=0` untuk KEDUA-DUA profil. Laporkan `[basikal-gaya]` dan `[bandar-online …]`.
6. Binaan Pages (PowerShell, `VITE_BASE_PATH=/misi-kurir-simulator/`) + `produksi.spec.ts` kedua-dua profil.
7. `npm run test:online-tempatan` — 0 failed.
8. Tangkapan dalam `.playwright-mcp/plan-051/`:
   - basikal diparkir dan ditunggang dari sisi, depan, suku dan belakang;
   - 4 fasa engkol dari sisi;
   - kamera permainan sebenar di desktop, potret dan landskap.
9. Akhiri laporan dengan "sedia untuk semakan perancang".

**Rupa tidak boleh diuji sepenuhnya oleh kontrak.** Perancang menunjukkan tangkapan Gate 8 kepada pemilik sebelum merge.

**STOP dan lapor verbatim hanya jika** kontrak bercanggah atau mustahil dipenuhi bersama (sertakan ukuran).

## Pindaan perancang selepas semakan 21cc4ce (2026-12-15)

- **Arah kayuhan (aduan pemilik: "kenapa dia kayuh basikal terbalik").** Disahkan: roda berpusing ke hadapan tetapi engkol dilukis dengan `rotation.x = -crank` dan `bicyclePedal` memakai `y = +sin`, jadi pedal hadapan naik. Pepijat ini wujud sebelum 051 dan tidak dijaga oleh mana-mana ujian. Kontrak `051-basikal.test.ts` kini menuntut pedal hadapan turun untuk kedua-dua set basikal. `pedalGap()` memastikan kaki dan engkol yang dilukis berpusing bersama.
- **Kontrak `serah-kamera`:** `settle` kini menuntut ≥ 3 bingkai antara dua ukuran. Sebelum ini kamera yang belum dilukis semula boleh dianggap pegun. Ini kemungkinan punca kegagalan sekali pada Pixel 7 zon 1 (lulus bila diulang); belum dibuktikan.
- **Gate 6 (`produksi`, z=40):** perancang mengulang pada 21cc4ce bila mesin lapang: Pixel 7 lulus 2/2 (1.9m, 1.5m), desktop lulus 1/1 (2.2m). Garis dasar juga gagal semasa mesin sibuk, dan laluan ujian ini berjalan kaki tanpa basikal. Bukan regresi 051.
- **Semakan akhir 7b815a1:** arah dibaiki dalam `bicyclePedal` dan `player/frame.ts`. Kontrak 051 lulus 8/8. Gate 1–7 lulus, kecuali HUD potret yang gagal sekali dalam suite penuh Pixel 7: kanvas belum kelihatan dalam 5 s semasa permainan dibuka. Perancang mengulang ujian HUD potret 8/8 lulus, dan menunggu kanvas kini 30 s dalam `hud-telefon.spec.ts`. Ambang HUD tidak berubah.
- **Dibawa ke 052:** hujung kasut Mini menunduk mengikut betis semasa mengayuh.
