# STATUS PEMBANGUNAN

Fasa ikut roadmap master prompt (seksyen Q). Skala status (seksyen S):
**Not started / In progress / Implemented / Tested / Accepted**

- **Implemented**: kod wujud dan berjalan, belum ada ujian atau bukti visual
- **Tested**: ada ujian unit dan/atau disahkan di pelayar (bukti dalam `BUG_TRACKER.md` / commit)
- **Accepted**: diuji di telefon sebenar dan diterima pemilik (belum ada setakat ini; telefon sebenar Redmi 9 lulus potret + landskap 2026-11-25, menunggu keputusan pemilik)

Latar: Malaysia, RM, teks BM (TPD-016).

## Phase 0 — Audit & fondasi

| Ciri | Status | Catatan |
|------|--------|---------|
| Vite + React 19 + TypeScript strict | Tested | typecheck + build lulus |
| Vitest | Tested | 488 ujian (Pelan 010) |
| Biome | Tested | 0 ralat |
| Playwright | Tested | E2E vertical slice, `desktop-chrome` + `pixel-7` (emulasi), `bacccb5` |
| PWA manifest | Implemented | Service worker belum ada |
| Dokumen wajib (seksyen S) | Implemented | README, DEVELOPMENT_STATUS, BUG_TRACKER, TECHNICAL_DECISIONS, THIRD_PARTY_NOTICES, QA_REPORT, CHANGELOG |

## Phase 1 — Playable foundation

| Ciri | Status | Catatan |
|------|--------|---------|
| Navigasi menu → permainan | Tested | Dibaiki `dc5d761`; disahkan di Chrome |
| Scene 3D: tanah, jalan, bangunan | Tested | Jalan dan bangunan Kenney; blok perumahan, kedai dan perabot jalan (Pelan 023) |
| Seni bina kod pemain (039) | Tested | Pelan 039 (DONE): `src/components/3d/PlayerController.tsx` 901 baris dipecah kepada 15 modul dalam `src/components/3d/player/`; `PlayerController.tsx` tinggal 174 baris (rujukan mesh, JSX dan satu `useFrame` yang memanggil `stepPlayerFrame`). Tiada ciri baharu dan tiada perubahan tingkah laku: 69 fail ujian / 739 ujian lulus tanpa pindaan jangkaan. Draw call purata semasa memandu 71.8 (039) berbanding 72.2 (037); FPS purata 216.1 lwn 216.7 — dalam ±2 draw call dan < 5% FPS. |
| Karakter berjalan/berlari | Tested | Pelan 035 (DONE): berjalan secara lalai; tahan `Shift` atau butang `Lari` untuk berlari apabila stamina mencukupi. Animasi mengikut anjakan sebenar selepas perlanggaran. Meter stamina dan notis letih disemak dengan NVDA. Desktop Chrome dan emulasi Pixel 7 lulus; telefon fizikal tidak diuji untuk pelan ini. |
| Optimasi watak Mixamo | Tested | Pelan 017: geometri berkulit dikurangkan, tekstur penerima dikecilkan dan penerima ditapis ikut paket aktif. Pose berjalan, menunggang dan penerima di pintu disemak dalam Chrome. |
| Gaya watak (031/032) | Tested | Pemilik memilih watak low-poly Quaternius (Universal Base Characters + animasi UAL1/UAL2, CC0) sebagai lalai, menggantikan Mixamo. Model di-commit dengan `public/models/quaternius/SOURCES.md`; `?watak=asal` jatuh balik ke Quaternius bila fail Mixamo tiada. Kotak, timbunan dan guni dipegang dua tangan di hadapan dada (tapak tangan ≤ 2.6 cm, gegaran ≤ 1.2 cm dalam 32 bingkai); naik/turun motor beranimasi ~0.8 s. Disahkan dalam salinan repo tanpa Mixamo, Chrome desktop dan emulasi Pixel 7. |
| Kamera orang ketiga | Tested | Pelan 019: jarak penuh semasa berjalan kaki; hanya bangunan atau rumah yang menghalang pandangan menjadi separa lutsinar. Disahkan di pintu Mak Minah dalam Chrome. Kamera motor dan serah terima kekal. |
| Kawalan papan kekunci (WASD, E) | Tested | A/D ikut skrin (B25), disahkan di Chrome oleh E2E Pelan 007; stereng motor juga |
| Kawalan sentuh (joystick, tindakan, BREK) | Tested | `1b88949`; telefon sebenar Redmi 9 (9b): joystick memandu, butang tindakan berfungsi; potret + landskap lulus selepas B18 (`97da0f4`) |
| Motor: naik, pandu, brek, turun | Tested | Motor kekal di tempat ditinggalkan; turun hanya bila < 1 m/s. Pelan 009: fizik `stepMotor` (pecutan beransur, condong, belok ikut laju), bunyi enjin, km/j sebenar. Disahkan di Chrome |
| Bajet draw call tunggang (027) | Tested | Chrome desktop (had 110) dan emulasi Pixel 7 (had 80): siang 97/69, malam dengan lampu 99/71, hujan 99/71, simpang `(0, 40)` 66/64, menghadap menara 74/67. Dua siri pada kedudukan tetap dalam mod tunggang memberi bacaan sama; tiada optimasi atau pemotongan ciri diperlukan untuk senario ini. |
| Postur menunggang | Tested | Pelan 021: IK meletakkan tangan pada genggaman dan kaki pada lantai skuter. Pelan 035: pose Quaternius dan Mixamo disemak semasa lurus, membelok dan transisi naik/turun. |
| Kotak parkir di setiap alamat | Tested | Direkod betul/tidak (tiada penalti lagi); ujian unit sahaja, belum dipandu ke kotak di pelayar |
| Collision watak & motor | Tested | `world-collision.ts`: bulatan vs kotak XZ untuk bangunan, pagar, kereta diparkir, tong sampah dan halangan gudang. Perabot jalan tidak pejal (Pelan 007 dan 023). |
| HUD asas | Tested | Wang, level, kad misi dan status pandu reaktif (B19); petunjuk ikut mod input (B20). Disahkan di telefon sebenar |
| Simpan/muat | Tested | Skema v1 + validasi + autosave + Teruskan (Pelan 005 Langkah 7); E2E muat semula halaman. Pelan 027: `interact()` mengkredit wang dan XP sebelum autosave mengambil snapshot; ujian regresi menggunakan backend dalam memori. Pelan 028: tulisan berkongsi sambungan IndexedDB dan bermula mengikut turutan; autosave turut menyimpan apabila halaman disembunyikan atau ditinggalkan semasa bermain. Status paket dan wang dipulihkan dalam lima muat semula segera pada setiap profil Chrome desktop dan emulasi Pixel 7. Pelan 052b: dialog ganti permainan sebelum menindih simpanan (B30), kurier baharu tidak mewarisi parsel (B31), butang Menu menyimpan dahulu (B32) dan menu utama satu Teruskan + Permainan Baru (B33); unit `inspect-save`, `MainMenu` dan `online-world` serta E2E `simpanan-baru.spec.ts`. |

## Phase 2 — World

| Ciri | Status | Catatan |
|------|--------|---------|
| Grid jalan bandar kecil | Tested | Satu kawasan; jalan utara–selatan kini rata (B29, Pelan 009) |
| Jalan lingkar dan sempadan dunia (037) | Tested | `WORLD_RING = 160` dengan lebar 12 m; setiap jalan grid berakhir pada simpang T di lingkar, jubin di luar lingkar dibuang. `worldBoundary()` menambah empat kotak halangan pada ±169 dengan kedalaman 20 m, dan `restoreWorld` mengepung kedudukan serta motor pada ±166 supaya simpanan lama yang di luar sempadan masuk ke dalam dunia. Tepi semula jadi: hutan pokok di utara, sungai berpagar di timur, ladang sawit di selatan, bukit di barat (`WorldEdges.tsx`). Motor dipandu lurus ke utara tersekat pada z = 168.30 pada kedua-dua profil; jalan lingkar boleh dipandu sepenuhnya (304.53 m dalam 30 s, tanpa tersangkut). |
| Bahasa Melayu Malaysia (037) | Tested | Semua teks paparan (HUD, panel, butang, mesej, `aria-label`, tajuk halaman, manifest) dalam BM: `paket` → `parsel`, `meja sortir` → `meja isihan`, `Motor Matic Gen-2` → `Skuter Gen-2`, `berangkat` → `bertolak`. Id dalaman (`"titip"`, `"matic"`, `"truk"`, `"sortir"`) tidak ditukar. Kontrak 037 menyekat 17 perkataan Indonesia dalam `src/`. |
| Bangunan, rumah dan pokok Kenney | Tested | Pelan 025: rumah dan bangunan komersial menggunakan dimensi asli GLB × 7.8 pada semua paksi. Kotak kamera dan perlanggaran ikut saiz model; kepadatan blok dan laluan ke pintu kekal lulus kontrak Pelan 023. |
| Kawasan bersambung (perumahan, kampung, dll.) | Not started | |
| Navigasi / minimap | Tested | Anak panah dan minimap (Pelan 010); E2E minimap tidak menutup butang |
| Chunk streaming, LOD | Not started | |

## Phase 3 — Warehouse

| Ciri | Status | Catatan |
|------|--------|---------|
| Gudang 3D (bangunan, rak, meja isihan) | Tested | Dinding zink, pintu gulung, papan tanda PUSAT POS KURIR dan van penghantaran (Pelan 023); halangan gudang Pelan 007 dikekalkan. Pelan 037: bumbung zink bertutup penuh dan legap dari luar, kekal legap pada malam (22:00), dan masih kelihatan dari dalam pada paras mata di meja isihan. |
| Imbas (simulasi), muat, kapasiti berat/isipadu, berangkat | Tested | Ujian unit + Chrome: paket ke-5 ditolak pada 20/20 unit |
| Manifest | Tested | Dibuka pada muatan pertama, ditutup di meja gudang dengan ringkasan (Langkah 6, `2600f2f`); E2E |

## Phase 4 — Delivery

| Ciri | Status | Catatan |
|------|--------|---------|
| Gelung gudang → hantar berbilang paket → ganjaran → ulang | Tested | Ujian unit stor (3 manifest); Chrome: 4 paket ke 2 alamat, RM500 → RM518 |
| Zon gudang/penghantaran | Tested | 1 meja gudang, 9 alamat (Pelan 010) |
| Pelanggan NPC, serah terima, bukti | Tested | Pelan 018: penerima di rumah, tiada, diwakili jiran atau menolak; bukti dan COD mengikut laluan, penolakan dikira dalam ringkasan |
| Penghantaran gagal / retur | Tested | Penerima tiada → failed → PULANGKAN PAKET → returned (Langkah 5–6); E2E |
| COD | Tested | Pelan 006 (`75883b4`): ~40% paket COD, baki wang kertas (3 pilihan), Serahkan dikunci sehingga dikutip, "COD disetor" dalam ringkasan; kontrak 006 dan E2E `payCod`. B23 dibaiki (Pelan 006b) |
| Watak Mini Characters lalai (038, 038b) | Tested | Kenney Mini Characters (CC0) ialah set lalai sejak Pelan 038b: tanpa parameter URL permainan memuat `character-worker.glb`, penerima memakai `character-female-a.glb`/`character-male-a.glb`, dan `?watak=quaternius`/`?watak=asal` kekal berfungsi. Fallback aset jatuh ke set yang di-commit (Mini → Quaternius), bukan Mixamo. Laju langkah Mini disamakan dengan klip in-place (`tools/measure-mini-ground-speed.mjs`). Kurier Mini mempunyai tulang siku/lutut tambahan dengan IK selepas mixer; pose angkat, bawa, serah terima dua watak, basikal dan motor disemak dalam matriks Chrome dan emulasi Pixel 7. Aliran gudang → serahan mengredit `RM8`. |
| Motor prosedur gaya Kenney (038) | Tested | `buildScooter()` dalam `scooter-geometry.ts` menjana E-Skuter Gen-2 (elektrik) dan varian petrol (tangki + ekzos) dengan warna verteks; tapak tayar pada sifar melalui `axleY = radius - VEHICLE_ROOT_Y`. Model skuter lama (CC-BY-4.0) kekal sebagai sandaran. Regresi kenderaan `10 passed`; matriks 037 vs 038 menunjukkan draw call +2 hingga +5 dan segi tiga menurun. |
| Zon bandar dan papan tanda (038) | Tested | `cityZone()` membahagikan lot secara deterministik (menara pusat, kedai jalan utama, rumah pinggir); tint UV genting hanya pada `building-type-m`; papan tanda `Kedai Runcit`/`Gerai Minuman` pada lot bebas. Alamat, zon interaksi dan laluan 037 tidak berubah. |

## Phase 5 — Realism

| Ciri | Status | Catatan |
|------|--------|---------|
| Trafik NPC | Tested | Trafik kekal di lorong kiri (Pelan 009). Pelan 025 menyamakan saiz model kereta diparkir, model trafik dan kotak perlanggaran mengikut jenis kenderaan. |
| Kitaran siang/malam dan hujan | Tested | Pelan 020: jam HUD, simpanan dan cengkaman ketika hujan. Pelan 024: senja dan subuh, lampu jalan dan tingkap, lampu motor, hujan bergaris, kabus, jalan basah dan bunyi hujan. Ujian unit dan Playwright lulus pada desktop dan emulasi Pixel 7. |
| BBM, kerosakan, audio | Not started | |

## Phase 6 — Economy / career

| Ciri | Status | Catatan |
|------|--------|---------|
| Wang & XP daripada penghantaran | Tested | Ujian unit `player.money` / `xp` |
| Level up | Implemented | Logik `addXP` |
| Mata wang RM | Not started | Pelan 005 Langkah 0 |
| Reputasi kurier | Tested | Pelan 029: serahan mengubah reputasi, dipaparkan pada HUD dan disimpan. |
| Ekonomi skuter dan Bengkel (033) | Tested | Bateri susut mengikut jarak; cas dan naik taraf disimpan tanpa perubahan skema v1. Aliran tunggang → cas → naik taraf muatan → muat paket tambahan → sambung simpanan lulus pada Chrome desktop dan emulasi Pixel 7. |
| Paket ekspres, bonus reputasi dan misi harian (034) | Tested | Paket ekspres berhad masa; reputasi menaikkan ganjaran. Misi harian memberi wang dan XP sekali sahaja serta kekal selepas muat semula. Simpanan v1 tanpa misi masih diterima. |
| Meja Sortir dan Bengkel pada telefon (034) | Tested | Tajuk kekal kelihatan semasa tatal potret; butang terakhir Bengkel boleh diketuk dan pembelian bateri berjaya dalam landskap pada emulasi Pixel 7. |
| Basikal, Pengedar dan stesen isi minyak/cas (036) | Tested | Basikal ialah kenderaan permulaan. Pembelian, pertukaran, had muatan, isi minyak dan pemulihan Gen-2 daripada simpanan UUID v1 diuji pada Chrome desktop dan emulasi Pixel 7. Pose basikal bagi kedua-dua rig disemak dalam rakaman setempat. |
| Kereta tahap 1–2 (041) | Tested | `kind: "kereta"` dalam katalog menentukan model 3D, label MASUK/KELUAR KERETA dan casis pemanduan; Hatchback 1.3 (RM6000) dan Sedan 1.6 (RM10000) dibeli di Pengedar. Badan dua bulatan (`resolveCar`) menggantikan satu bulatan motor, roda berputar, dan meja gudang memberi 8/10 parsel ikut kes terburuk paket (bukan kereta kekal 5). Tangki kosong membataskan laju kepada 1.6 m/s. Kontrak 041 (20 ujian) dan 036 (18 ujian, dipinda) lulus; e2e `kereta.spec.ts` 9 ujian lulus pada Chrome desktop dan emulasi Pixel 7. Draw call dengan kereta aktif 72 (gudang) / 54 (bandar) desktop, 62 / 52 Pixel 7 — dalam bajet 110 / 80. Simpanan pra-041 dimuat tanpa ralat. |
| Kemasan maklum balas pemilik (041b) | Tested | Mini Characters kekal pada kadar GLB asal (buang redistribute; `__mks.rigProportions()` mengukur nisbah pinggul/tinggi 0.212, kontrak 0.17–0.27). Motor Gen-2 geometri bulat (tayar torus, fender, pelana silinder) dengan draw call kekal. Tiang elektrik ≥ 14.9 m dari lampu jalan (sisi bertentangan, z = line + 20). Trafik NPC tidak mengundur (anjakan ≥ 0, berhenti pada garis). Fizik substep (maks 0.05 s, had 0.25 s/bingkai) memulihkan jam simulasi pada FPS rendah. Basikal Mini skala 0.55 (keputusan pemilik). Pepijat binaan Pages dibetulkan (wasm Rapier di-fetch terus sebagai ArrayBuffer; permainan produksi tidak lagi rosak selepas Mula Misi). Kontrak 041b lulus; suite e2e penuh desktop-chrome dan pixel-7 0 failed. |
| Kereta kemas + kamera laju (041c) | Tested | Badan kereta kekal tekstur atlas Car Kit asal + kotak parsel amber di bumbung; 4 roda GLB dipaparkan, berputar ikut laju, roda hadapan berbelok (`playerCarInfo()` mengesahkan 4 roda + badan bertekstur). Kamera tidak tertinggal pada laju tinggi: look-ahead 0.32×v + kadar susulan 6 + 0.6×v, jarak ≤ 11 m pada 20–28 m/s (kontrak ≤ 16 m, `cameraInfo()`). Lawan arus tanpa `test.skip` — `spawnTraffic()` deterministik. G3 stabil: `clearLane()` memarkir kereta NPC (berhenti, bukan halangan); `--repeat-each=5` pixel-7 5/5, ambang 80% tidak dilonggarkan. Kontrak `kereta-visual` lulus; suite e2e penuh desktop-chrome dan pixel-7 0 failed. |
| Van + kerja pukal (042) | Tested | Van Kargo 2.0 (`van-kargo`, RM16000, petrol, 22 m/s, muatan 400 L · 250 kg, RM0.92/km) di Pengedar; meja gudang dengan van menjana 3–6 kotak pukal (64–96 L, 20–45 kg, RM18–45 + 60–89 XP) yang hanya muat dalam van; kotak pukal hanya ke 7 zon perniagaan, ditanda "Pukal"/"Perlu van"; pekerja premis muncul di Pusat Industri Timur hanya bila ada kotak pukal untuk zon itu (`visibleBulkWorkers`); satu kotak di tangan = kadbod besar (geometri sendiri sejak 042b), laju ≤ 75% tanpa lari (`HEAVY_FACTOR`); van = `car-kit/delivery.glb` saiz trafik dengan jalur amber sisi, kamera 6.5 m; HUD "Memandu Van". Kontrak 042 lulus; e2e `van-pukal.spec.ts` dan `simpanan-van-pukal.spec.ts` lulus. **Belum diukur:** tangkapan visual DIAG plan-042 (lihat laporan). |
| Lori + kawasan industri timur (043) | Tested | Kontrak Chromium mengesahkan pembelian bersyarat Lv.6, penjanaan palet, empat roda, badan bertekstur dan punggahan di dok. Ujian `simpanan-lori.spec.ts` mengesahkan lori aktif, palet dan kedudukan di dok kekal selepas muat semula. Suite penuh: desktop `61 passed (12.0m)`, Pixel 7 emulasi `54 passed (7.9m)`. Binaan dan pratonton Pages: `2 passed (4.0m)`. Puncak sampel tangkapan: 95 draw calls (desktop), 77 (Pixel 7 emulasi); rekod lokal `.playwright-mcp/plan-043/render-info.json`. |
| Stesen cas dan tukar bateri (044) | Tested | E-moto boleh dicas di stesen, dicas lebih perlahan di Bengkel atau ditukar bateri serta-merta. Berhenti mengecas hanya mengenakan caj untuk tenaga yang diterima; bateri separa dan baki wang kekal selepas muat semula dengan simpanan v1. Minimap membezakan ikon tenaga dan panduan bateri lemah menunjukkan stesen yang sesuai. Suite penuh: desktop `70 passed (13.9m)`, Pixel 7 emulasi `58 passed (8.6m)`. Binaan dan pratonton Pages: `2 passed (3.9m)`. Puncak sampel tangkapan: 87 draw calls (desktop), 74 (Pixel 7 emulasi); rekod lokal `.playwright-mcp/plan-044/render-info.json`. |
| Kemasan kerja pukal (042b) | Tested | Kotak sendiri dengan genggaman sisi semasa berdiri dan berjalan (`bulkGrip()` mengukur mesh terpapar); nama premis sama tidak diulang, tanpa perubahan simpanan. Serah terima pukal tidak menawarkan penerima tiada atau penolakan. |
| Kestabilan suite e2e (042c) | Tested | SwiftShader ditetapkan pada kedua-dua profil Chromium; Vite hanya mengimbas `index.html`. Ujian pecutan mengasingkan trafik, ujian brek menggunakan penuding sebenar, dan ujian simpanan v1 menunggu rekod IndexedDB sebelum muat semula. Gate 5: desktop `56 passed (13.0m)` → Pixel 7 `52 passed (8.8m)` → desktop `56 passed (13.1m)` → Pixel 7 `52 passed (9.1m)`; tiada kegagalan. Binaan dan preview Pages lulus (`2 passed (4.2m)`); log dev tiada `No matching export`. |
| Skala dunia (041d) | Tested | Watak Mini 1.45 m (kontrak 1.40–1.55); basikal Mini geometri sendiri (roda 0.24 m, pelana 0.31 m, pemegang 0.68 m, engkol 0.13 m, lengan 0.07 m) — jangkauan kaki Mini diukur 0.318 m dari rig GLB, jarak maksimum pinggul→sasaran kaki ≈ 0.311 m (jangkauan 0.318 m), `__mks.pedalGap()` ≤ 0.06 m sepanjang kayuhan (e2e `skala-mini.spec.ts`); pedal ≥ 0.04 m di atas tanah. Kereta pemain diskala ikut `player-car-fit.ts` supaya sama dengan `trafficCarSize()` (±3%) dan badan fizik 4.4 × 1.8 m; roda depan berputar dengan Euler YXZ. Basikal penuh dan Quaternius tidak berubah. Kontrak `041d-skala-dunia` lulus; suite e2e penuh desktop-chrome dan pixel-7 0 failed. |

## Phase 7–9 — Business, Polish, Release

| Ciri | Status | Catatan |
|------|--------|---------|
| Semua ciri | Not started | Model 3D, animasi, audio, service worker, Cloudflare deploy |
| Terbit di GitHub Pages (037) | Implemented | `vite.config.ts` membaca `VITE_BASE_PATH`; `index.html` dan `manifest.json` memakai `%BASE_URL%` dan laluan relatif `./`; `assetUrl()` dalam `src/lib/asset-url.ts` memetakan setiap URL aset (`/models/...`) kepada `BASE_URL`. Kontrak 037 menyemak setiap `useGLTF`, `useGLTF.preload` dan `fetch` dalam `src/` melalui `assetUrl`. `.github/workflows/` menambah alur terbit. **Belum diukur:** `favicon.svg`, `apple-touch-icon.png`, `icon-192.png` dan `icon-512.png` dirujuk tetapi tiada dalam repo (lihat `BUG_TRACKER.md`); Pages belum dihidupkan oleh pemilik. |

---

## Mod online

| Ciri | Status | Catatan |
|------|--------|---------|
| Pelayan bilik dan lobi (047a) | Tested | Ujian unit klien dan lobi dengan fetch/WebSocket palsu lulus. E2E Worker masih menunggu GitHub Actions Ubuntu; `workerd.exe` disekat pada Windows pemilik. Tiada deploy. |
| Bandar bersama (047b) | Implemented | `npm run test:online-tempatan` menguji lobi dan aliran 3D dua pemain menggunakan pelayan tiruan dengan `RoomCore` sebenar. Actions menguji lobi dan geganti WebSocket terhadap Worker sebenar. Ujian regresi StrictMode menyemak soket kekal terbuka selepas kembali ke lobi. |
| Penghantaran bersama (048) | Tested | Pelayan mengesahkan muatan dan serahan biasa atau COD, menyimpan wang/XP bilik serta menyiarkan kiraan. Gate 1–8 lulus dengan Chromium dan pelayan tiruan. Pada Pixel 7 landskap, papan yang terbuka menutupi sebahagian panduan arah. Worker sebenar belum disahkan di Actions. |

## Penambahbaikan kamera dan watak

| Ciri | Status | Catatan |
|------|--------|---------|
| Kamera dan watak (049a) | Tested | Pelutsinaran untuk kenderaan dan gudang, pembingkaian potret, titik mula solo dan rig lengan Mini. Gate 1–8 lulus dengan Chromium desktop dan emulasi Pixel 7, preview Pages serta online tempatan. |
| Kamera, guni dan premis (049b) | Implemented | Pampasan susulan kamera, pose peluk guni, petunjuk lari serta rupa premis dan pakaian penerima. Pengesahan gate penuh belum selesai. |

## HUD telefon dan serah terima

| Ciri | Status | Catatan |
|------|--------|---------|
| HUD telefon, panel dan kamera (050) | Tested | Gate 1–8 disahkan pada `c9/050-hud-panel-telefon`: suite Chromium desktop dan emulasi Pixel 7, preview Pages, online tempatan dan matriks tangkapan skrin. Sedia untuk semakan perancang. |

## Basikal kurier Mini

| Ciri | Status | Catatan |
|------|--------|---------|
| Basikal kurier Mini (051) | Implemented | Model blok dengan kotak hiasan dan kayuhan berdasarkan jarak. Sasaran IK pelana, hendal dan pedal dikekalkan. Penerimaan rupa oleh pemilik masih diperlukan. |

## Sambung semula online

| Ciri | Status | Catatan |
|------|--------|---------|
| Sambung semula online (049) | Implemented | Lima sela percubaan berjumlah 30 s; pelayan menahan muatan dan kedudukan 60 s selepas putus tidak bersih. Kod tutup `1000` dan tindakan `lobi` melepaskan muatan serta-merta. Ujian pada Redmi 9 sebenar dijadualkan selepas merge. |

## Pilihan watak Mini

| Ciri | Status | Catatan |
|------|--------|---------|
| Pilihan watak (052) | Implemented | Pilihan rupa solo, pratonton, Tetapan dan pilihan lobi online. Kontrak Chromium khusus Pelan 052 lulus pada desktop dan Pixel 7; ujian penuh dan semakan visual masih diperlukan. Selepas merge, deploy semula Worker untuk menyebarkan pilihan rupa ke pemain lain. |

## Simpanan solo dan slot watak online

| Ciri | Status | Catatan |
|------|--------|---------|
| Simpanan solo dan slot watak (052b) | Tested | Dialog "Ganti permainan lama?" (`<dialog>` showModal, Batal fokus awal, Escape = Batal) sebelum menindih simpanan; `inspectSave()` membezakan tiada/ok/rosak/ralat tanpa melempar; `createNewGame` mengosongkan sesi penghantaran; Menu dalam permainan menyimpan dahulu dan menu utama mengutamakan permainan dalam memori; slot watak online dua fasa (B30–B34). Unit 10 ujian + E2E `simpanan-baru.spec.ts` pada kedua-dua profil; `test:online-tempatan` mengesahkan uuid pemain kekal tidak berubah. |

## Pejalan kaki bandar

| Ciri | Status | Catatan |
|------|--------|---------|
| Pejalan kaki (054a) | Implemented | 24 pejalan kaki beranimasi `idle`/`walk` di kaki lima mengikut masa dan hujan, melintas jalan bila ruang kosong, kereta NPC memberi laluan. Tiga warna baju bagi setiap model; 3 draw call. Kamera serah terima diputar 0.6 rad dan dikunci semasa serah terima; tongkat penerima perempuan Mini dibuang tanpa menukar warna baju ungu. Ujian kontrak 15/15, E2E `pejalan-kaki.spec.ts` 8/8, ujian unit baharu (kaki lima, rupa, tongkat/baju, bake, lintasan, elak, trafik). Gate penuh (Playwright semua, Pages, online) dijalankan dalam laporan akhir pelaksana. |

## Stesen minyak dan EV

| Ciri | Status | Catatan |
|------|--------|---------|
| Stesen minyak dan EV (053) | Tested | Panel minyak: meter "Tangki", butang "Isi RM10", "Isi RM20" dan "Isi minyak · RM…" dengan sebab nyahaktif ("Wang tidak mencukupi", "Tangki hampir penuh"); panel cas/tukar: meter "Bateri", anggaran masa dan kos. Rupa separa realistik: stesen minyak 3 mesh / 2,316 tris, stesen cas 2 mesh / 2,110 tris, stesen tukar 2 mesh / 1,976 tris; ruang parkir kosong, dalam lot; lampu malam melalui `lampsOn`. Kontrak E2E `stesen-rupa` dan `stesen-cas` lulus (desktop), bajet serah terima zon 6 105–108 draw call. Ujian unit: `station-geometry.test.ts` (4) dan `station-panels.test.tsx` (9). Gate penuh 053 F belum dijalankan. |

**Kemas kini terakhir:** 2026-12-17 (Pelan 053: stesen minyak dan EV)
**Versi:** 0.0.0-alpha
