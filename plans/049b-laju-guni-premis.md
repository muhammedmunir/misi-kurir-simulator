# Pelan 049b — Kamera laju, guni, teks lari, premis ikut jenis

**Status: SIAP (2026-12-14, `master` 1f073d2).** Garis dasar: `master` selepas commit ini. Cawangan: `c9/049b-laju-guni-premis`.
Pelan 049 (sambung semula online) kekal DITANGGUH selepas pelan ini; kontraknya di cawangan `plan/049-sambung-semula`, BUKAN sebahagian pakej ini.

## Keputusan pemilik (2026-12-14)

Tangkapan pemilik selepas 049a, dengan empat soalan:
1. "Bila bawa laju, view jadi kat atas kepala watak, jadi susah nak bawa."
2. "Bila banyak parsel dia jadi guni, tapi guni lebih kecil dari kotak. Cara dia pegang memang begitu ke?"
3. "Kenapa cara pegang macam tu, dan kenapa tak boleh lari?"
4. "Hantar ke kedai, tapi bentuk rumah dan watak yang kita hantar sama saja."

Pemilik: "Saya ikut recommended dari anda, sila rancang dan buat yang teliti dan profesional." Cadangan perancang yang diterima:
- 049b dibuat sebelum 049.
- Peraturan "tiada lari semasa membawa barang" (kontrak 026/042) KEKAL, kerana ia mekanik berat yang disengajakan. Yang dibaiki ialah HUD dan butang Lari: kedua-duanya mesti berterus terang.

## Kenapa — punca disahkan perancang (master f5bac46)

| # | Masalah | Punca | Bukti |
|---|---|---|---|
| 1 | Kamera naik ke atas kepala bila laju | `CameraFollow.tsx`: sasaran = kenderaan − arah·(jarak − `CAMERA_LOOKAHEAD`·v), dengan `CAMERA_LOOKAHEAD` = 0.32 (041c). Pada 25 m/s anjakan 8 m hampir memadam jarak 10 m, tetapi tinggi kekal 5 m. | Kontrak baharu, kod semasa: E-Skuter 18 m/s → **5.38 m** di belakang, tunduk 34°; hatchback 18 m/s → 8.24 m. Lakaran pembaikan (anjakan = v / (`CAMERA_LERP` + `CAMERA_SPEED_TRACK`·v), iaitu hanya menampung kelewatan susulan) → 2/2 lulus. |
| 2 | Guni lebih kecil daripada kotak | `PlayerController.tsx`: guni = sfera 0.34 diskala `[0.42/0.68, 0.5, 0.5]` × `[1, 1.25, 0.85]` → ~0.42 × 0.43 × 0.29 m; tindanan 3 kotak ~0.42 × 0.81 × 0.32 m | Kod + tangkapan pemilik |
| 3 | Cara pegang guni janggal | `parcel-pose.ts`: tangan memegang sisi belakang guni di paras pinggang (`gripZ` −0.09, `x` 0.17) | Tangkapan pemilik |
| 3b | "Tak boleh lari" | `canSprint(…, carrying)` → `false` (disengajakan). `HUD.tsx:389` masih menulis "Tahan Shift untuk lari"; butang sentuh "Lari" kekal aktif. | Kod |
| 4 | Kedai/klinik/bengkel/industri rupa rumah | `destinationHouses()` memberi setiap alamat rumah Suburban `building-type-a…i`. `Receiver.tsx` memilih `receiverF`/`receiverM` bergilir tanpa mengira premis. | Kod + tangkapan pemilik (Pusat Industri Timur = rumah dua tingkat) |

## Skop

**Termasuk:**
- kamera susulan tidak lagi memendekkan jarak bila laju;
- guni bersaiz ikut bilangan parsel, dipeluk di hadapan badan;
- teks HUD dan butang Lari jujur semasa membawa barang;
- bangunan alamat ikut jenis premis, dengan papan tanda nama;
- pakaian penerima ikut premis;
- API dev pengukuran.

**Tidak termasuk:**
- larian sambil membawa barang (peraturan kekal);
- model watak baharu atau muat turun aset (pakaian dibina dengan mesh/bahan dalam kod);
- susun atur lot atau jalan;
- ekonomi;
- 049 (online).

## Kontrak (C9 tidak boleh menyunting)

- `src/__contract__/049b-premis-guni-lari.test.ts`, bahagian A–D:
  - A: peta `PREMISES`;
  - B: bangunan ikut jenis, papan tanda, ketinggian flat/bengkel/industri, kedudukan kekal;
  - C: `receiverOutfit`, dan `Receiver.tsx` memakai `premiseOf(` + `receiverOutfit(` + `penerima-${…}` + `pakaian-${…}`;
  - D: `staminaHint`, dan HUD memakainya.
- `tests/contract/e2e/laju-guni-premis.spec.ts`:
  - kamera pada ≥ 15 m/s (E-Skuter ≥ 6.8 m, hatchback ≥ 8.5 m, ≤ 16 m, tunduk ≤ 32°);
  - guni ≥ 4/3 isi padu tindanan 3, tidak lebih sempit daripada kotak, lebar ≤ 0.9 m, guni 8 ≥ guni 4;
  - pusat guni antara pinggul dan bahu, di hadapan, kedua-dua tangan ≤ 0.06 m daripada guni (kedua-dua profil);
  - teks lari dan butang Lari (kedua-dua profil);
  - pakaian penerima di zon 1/4/5/7.

### Pindaan kontrak lama (perancang, 2026-12-14) — dibuktikan masih lulus pada kod semasa

- `010-alamat-minimap`: `h.model` diuji ikut `kit`:
  - Suburban `building-type-[a-u]`;
  - Commercial `building-[a-n]`;
  - selain itu `kit === "prosedural"`.

  Peraturan lain kekal:
  - `Destinations.tsx` memakai `useMergedModels(` + `fitMatrix(` + `models/city-kit-suburban/` + `<Suspense`, tanpa `<mesh>`/`<boxGeometry>`/`<coneGeometry>`;
  - kotak `cameraObstacles` = badan bangunan;
  - `rotY` 0;
  - pintu di hadapan bangunan.
- `025-skala-seragam`: premis alamat Suburban masuk kumpulan rumah (satu faktor skala 5–8, ±5%). Premis Commercial masuk kumpulan kedai (±10% dengan kedai/bangunan bandar). Prosedural dikecualikan.
- Bukti: `010` + `025` + `005` → 26/26 lulus pada kod semasa.

### Kekangan kontrak lama yang mesti dipatuhi

Semua `.ts` + `.tsx` dalam `src/__contract__/` dan `tests/contract/` telah disemak.

- **Kamera:**
  - `kereta-visual.spec.ts` (041c): kamera ≤ 16 m dari kereta pada ≥ 15 m/s.
  - `kamera-watak.spec.ts` (049a): jarak berhenti, potret ≥ 9 m / FOV ≤ 80 / ≤ 16 m, FOV desktop 60.
  - `005` Langkah 12: `cameraObstacles()` peringkat modul; `occluders(` + `containing(` dalam `useFrame`; tiada `clampCamera(`.
  - `007b`: `1 - Math.exp(-CAMERA_LERP * dt)`.
- **Bawa barang:**
  - `013`: `carryKind` / `SACK_FROM` = 4 tidak berubah.
  - `008`: `PlayerController` memakai `carryKind(held)`; 2 × `<CharacterGLB model="courier"`.
  - `026`: membawa barang ≤ 2.0 m/s walaupun Shift; tiada gelinciran kaki.
  - `042`: pukal ≤ 75% laju membawa.
  - `027`: tiada perubahan.
  - `pukal-kemas.spec.ts`: `bulkGrip`, `miniParcelGrip` kekal.
  - `021-tunggang-ik`: tidak disentuh.
- **Premis:**
  - `005` (kotak Mak Minah = badan bangunan, `maxZ` < pintu); B14: muka hadapan 2 m di belakang pintu, jadi dinding z = 27 kekal.
  - `010`: 9 alamat, tiada tindih dengan bangunan bandar, jalan hadapan wujud, ≥ 8 alamat ada penerima.
  - `025`, seperti pindaan di atas.
  - `007`: zon dan titik mula bebas halangan.
  - Kawasan industri 042/043 (kilang, palet, pekerja `receiverHome: false` di zone-delivery-3) tidak berubah.
- **Penerima:**
  - `008`: `visibleReceivers(spots, pos)` dengan `RECEIVER_SHOW_RADIUS` ≥ 30.
  - `010`: `Receiver.tsx` memakai `<CharacterGLB ` dan `visibleReceivers(`.
  - `watak-mini-kadar.spec.ts`: nisbah `hip/top` penerima 0.17–0.27. Objek pakaian JANGAN diletak dalam kumpulan `character-*` jika ia mengubah kotak sempadan tinggi watak; letakkan sebagai adik-beradik dalam `penerima-<zoneId>`, atau warnakan bahan.
  - `render-budget-serah.spec.ts`: bajet semasa serah terima.
- **Bajet draw call:**
  - `bandar-online-bajet`: Pixel 7 ≤ 80 (kini 70), desktop ≤ 110 (kini 80).
  - `render-budget*`: kini 72/75/53 desktop, 68/66/54 Pixel 7.
  - Premis, papan tanda dan pakaian mesti digabung (instancing / satu atlas papan tanda). Sasaran tambahan ≤ +6 draw call di mana-mana ukuran.

## Pindaan perancang selepas pelaksanaan (2026-12-14)

- `laju-guni-premis.spec.ts` ujian kamera: `state()` dan `cameraInfo()` kini dibaca dalam satu `evaluate` (bingkai sama). Ralat pensampelan kontrak, bukan kod C9: suite penuh 086177d mencatat 3.48 m / 47.4° tetapi lulus bila diasingkan. Had tidak berubah.
- `tests/e2e/produksi.spec.ts` laluan z=40: gagal hanya bila mesin sibuk (C9 serentak). Perancang menjalankannya pada 086177d dengan mesin lapang: desktop 1 passed (2.0m), Pixel 7 1 passed (1.3m). Bukan regresi 049b.
- Bajet serah-1: sasaran +6 diukur sebagai median selepas pemanasan sembilan zon (79 → 81, +2). Bacaan pertama suite kontrak goyah ±14 walaupun pada garis dasar.

## A — Kamera laju (`CameraFollow.tsx`)

- Jarak mendatar kamera ke kenderaan tidak boleh mengecil bila laju. Anjakan ke hadapan hanya menampung kelewatan susulan eksponen, contohnya `v / (CAMERA_LERP + CAMERA_SPEED_TRACK·v)`, iaitu ≤ ~1.7 m. Ia tidak boleh menolak terus daripada jarak.
- `CAMERA_SPEED_PULLBACK` kekal: kamera sedikit menjauh bila laju.
- `followFraming` (potret) menerima jarak yang betul.
- Tunduk kamera ≤ 32° pada semua kelajuan. Rehat kekal ~24–27°.
- Kamera tidak boleh tertinggal lebih 16 m (041c).
- Tiada lompatan ketika memecut atau membrek.

## B — Guni dan cara pegang (`PlayerController.tsx`, `parcel-pose.ts`, `player/frame.ts`)

- Saiz guni ikut bilangan parsel di tangan:
  - isi padu ≥ 4/3 tindanan 3 kotak pada 4 parsel;
  - membesar atau kekal pada 8;
  - lebar ≥ lebar kotak dan ≤ 0.9 m;
  - rupa guni: bentuk lembut, tali/ikatan di atas, warna guni sedia ada.
- Pose peluk: guni di hadapan badan, pusat antara paras pinggul dan bahu, kedua-dua tangan memeluk sisi guni (`handGap` ≤ 0.06 m). Pose kekal semasa berjalan.
- Set watak `quaternius`/`asal` kekal berfungsi (tiada ralat). Ukuran kontrak memakai set lalai `mini`.
- Kotak 1–3 dan pukal TIDAK berubah (`miniParcelGrip`, `bulkGrip`).

## C — Teks lari (`src/components/stamina-hint.ts`, `HUD.tsx`, `TouchJoystick.tsx`)

- `staminaHint({ touch, exhausted, carrying })` mengikut kontrak D. HUD memakainya; `carrying` = ada parsel di tangan (biasa atau pukal).
- Butang sentuh "Lari" `disabled` semasa membawa barang dan aktif semula selepas barang diletak. Jika butang sedang ditekan ketika barang diambil, larian dihentikan dengan bersih (tiada `sprint` tersangkut).

## D — Premis ikut jenis

- `src/world/premises.ts` mengikut kontrak A.
- `destinationHouses()` menambah `kind`, `kit`, `sign`, dan memilih bangunan ikut jenis:
  - **rumah** — rumah Suburban (seperti sekarang);
  - **flat** — bangunan Commercial bertingkat (≥ 1.5 × tinggi rumah tertinggi);
  - **kedai / kafe** — bangunan kedai Commercial, model berbeza antara kedai dan kafe, dengan papan tanda;
  - **klinik** — model Commercial lain, papan tanda bersimbol palang/hijau-putih;
  - **bengkel / industri** — bangunan prosedural (pintu gulung, dinding zink/bata, ≥ 4 m) dalam fail berasingan (bukan `Destinations.tsx`), atau model Commercial yang tidak dikongsi dengan jenis lain.
- Papan tanda nama premis (`sign` = nama zon) di muka hadapan, boleh dibaca dari jalan. Satu atlas/tekstur untuk semua papan, atau gaya papan `CityBlocks` sedia ada.
- Kedudukan, kotak perlanggaran, kotak kamera (`cameraObstacles`), pelutsinaran dan sudut serah terima kekal sah untuk setiap premis. Muka hadapan 2 m di belakang pintu. Lot sisi (`blockPlacements`) tidak bertindih.
- `Destinations.tsx` kekal GLB + instancing ikut model (Suburban dan Commercial). Bangunan prosedural dan papan tanda dalam komponen berasingan.

## E — Penerima ikut premis (`src/delivery/receiver-look.ts`, `Receiver.tsx`)

- `receiverOutfit(kind)` mengikut kontrak C.
- Setiap penerima dalam kumpulan bernama `penerima-<zoneId>`. Objek pakaian bernama `pakaian-<outfit>` untuk selain `biasa`:
  - **apron** — apron berwarna di hadapan badan;
  - **kot-putih** — kot/baju putih;
  - **baju-kerja** — baju kerja/overall dan topi keledar atau topi kerja.
- Model watak sedia ada (`receiverF`/`receiverM` set aktif) kekal. Pakaian ialah mesh ringan atau warna bahan per tika (klon bahan, bukan ubah bahan kongsi).
- Pratonton serah terima (`previewHandover`) dan pekerja pukal (`receiverHome: false`) kekal berfungsi.

## F — API ujian dev (`src/dev/test-api.ts`, `src/dev/render-info.tsx`, DEV sahaja)

Semua seperti docblock `laju-guni-premis.spec.ts`:
- `prepareCarry(count)`;
- `carryInfo()`;
- `receiverInfo(zoneId)`.

## G — Ujian sendiri C9 dan dokumen

- Ujian unit untuk:
  - fungsi kamera tulen (jarak tidak mengecil, ikut laju);
  - saiz guni ikut bilangan;
  - `premises`, `receiverOutfit`, `staminaHint`.
- Kemas kini ujian C9 sedia ada yang berubah, contohnya `kenney-building-model.test.ts`.
- Kemas kini `DEVELOPMENT_STATUS.md`, `CHANGELOG.md` dan `TECHNICAL_DECISIONS.md`:
  - kenapa anjakan kamera hanya menampung kelewatan;
  - kenapa tiada lari semasa membawa barang;
  - pemetaan premis.

## Kuasa C9 (arahan pemilik)

C9 melaksanakan seluruh pakej hingga gate lulus tanpa bertanya. Bila ujian gagal, binaan rosak, ujian lama tidak stabil, atau ada isu yang ditemui dalam skop pakej ini:
1. cari punca sebenar (baca kod, ukur, tangkap skrin);
2. baiki dalam kod produksi atau ujian MILIK C9;
3. jalankan semula;
4. catat punca + pembaikan dalam laporan.

C9 boleh:
- menyunting mana-mana kod produksi dan ujian bukan kontrak;
- menambah atau membuang fail dalam skop;
- melaraskan nilai secara empirik (saiz guni, pose, warna, model premis);
- mengulang gate seberapa kali perlu.

Isu "pelik" kecil yang selamat dalam skop kamera/barang/premis boleh dibaiki dan disenaraikan. Isu besar di luar skop disenaraikan sahaja.

Kekal tidak boleh:
- menyunting `src/__contract__/` atau `tests/contract/`;
- mengubah konfigurasi gate untuk melangkau atau melonggarkan ujian;
- menukar versi Playwright (kekal 1.65.1) atau menjalankan `npx playwright install`;
- memuat turun aset;
- menulis `.env*`;
- push, merge atau deploy;
- mula Pelan 049.

## Gate

1. `npx tsc --noEmit` dan `npm run typecheck:server`.
2. `npx biome check src/ server/`.
3. `npm test` — 0 gagal.
4. Knip@6.44.1 berbanding asas — tiada dapatan baharu.
5. Playwright konfigurasi utama, suite penuh: `--project=desktop-chrome --workers=1 --retries=0`, kemudian `--project=pixel-7`.
   - Keputusan: 0 failed, termasuk `laju-guni-premis.spec.ts`, `kamera-watak.spec.ts` dan `kereta-visual.spec.ts`.
   - Laporkan `[bandar-online …]` dan `[render-budget …]` kedua-dua profil.
   - Laporkan juga jarak/tunduk kamera pada ≥ 15 m/s dan saiz guni 3/4/8.
6. Binaan Pages tanpa `VITE_ONLINE_URL` + `produksi.spec.ts`.
7. `npm run test:online-tempatan` — 0 failed.
8. Tangkapan dalam `.playwright-mcp/plan-049b/`:
   - E-Skuter dan kereta pada laju penuh (desktop);
   - E-Skuter laju di Pixel 7 potret;
   - kurier dengan 3 kotak, guni 4 dan guni 8 (hadapan + sisi);
   - HUD semasa membawa barang (desktop + Pixel 7);
   - setiap jenis premis dari jalan (kedai, kafe, klinik, bengkel, industri, flat, rumah), siang dan malam satu contoh;
   - penerima apron / kot putih / baju kerja.
9. Akhiri laporan dengan "sedia untuk semakan perancang".

**STOP dan lapor verbatim hanya jika:**
- kontrak bercanggah atau mustahil dipenuhi bersama, contohnya premis dalam bajet Pixel 7 mustahil walaupun selepas penggabungan (sertakan ukuran setiap cubaan);
- kontrak lama gagal kerana keperluan pelan ini sendiri.

Masalah lain diselesaikan oleh C9.
