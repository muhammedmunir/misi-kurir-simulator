# PENGAMBILAN TEKNIKAL (TECHNICAL DECISIONS)

| ID | Tarikh | Keputusan | Alternatif | Alasan |
|----|--------|-----------|------------|--------|
| TPD-001 | 2026-11-24 | React 19 + TypeScript Strict | Vue / Svelte / Vanilla JS | React ecosystem R3F paling matang untuk 3D web. TypeScript strict memastikan keselamatan data. |
| TPD-002 | 2026-11-24 | Vite sebagai build tool | Webpack / Rollup / esbuild | Vite pantas, HCD baik, plugin React stabil, ESM-first. |
| TPD-003 | 2026-11-24 | React Three Fiber (R3F) | Raw Three.js / Babylon.js / PixiJS | R3F component model sesuai dengan React. Community besar, Drei helpers banyak. |
| TPD-004 | 2026-11-24 | Rapier 3D (via @react-three/rapier) | Cannon.js / Ammo.js / Matter.js | Rapier cepat (WASM), enkapsul API, R3F integration langsung. (Lihat TPD-017: Rapier belum digunakan.) |
| TPD-005 | 2026-11-24 | Zustand untuk state management | Redux / Jotai / Recoil | Zustand ringkas, boilerplate minimum, TypeScript friendly, bundle kecil. |
| TPD-006 | 2026-11-24 | IndexedDB (via idb) | localStorage / Supabase / Firebase | IndexedDB capacity besar, offline-first, tiada server required. Supabase opsional. |
| TPD-007 | 2026-11-24 | Biome untuk lint/format | ESLint + Prettier / TSLint | Biome lebih pantas, konfigurasi ringkas, Rust-backed. |
| TPD-008 | 2026-11-24 | Vitest untuk testing | Jest / Mocha | Vitest cepat, ESM native, TypeScript support, compatible dengan Vite. |
| TPD-009 | 2026-11-24 | PWA (standalone display) | SPA biasa / Electron / TWA | PWA installable di Android, cross-platform, service worker untuk caching. |
| TPD-010 | 2026-11-24 | Bahasa BM (Malay) sahaja | BM + English serentak | Audience utama Malaysia/Indonesia. i18n structure sedia untuk English kemudian. |
| TPD-011 | 2026-11-24 | Reward Ads sahaja (jika ada) | Paywall / Iklan interstitial / No ads | Less intrusive, player pilih tonton untuk bonus, tak ganggu gameplay. |
| TPD-012 | 2026-11-24 | WebGL 2 baseline, WebGPU opsional | WebGPU only / WebGL 1 only | WebGL 2 supported by 95%+ devices. WebGPU enhancement bila ready. |
| TPD-013 | 2026-11-24 | Placeholder geometri sebelum asset 3D | Beli asset / Buat Blender sendiri | Lebih pantas untuk vertical slice. Asset final boleh tukar kemudian. |
| TPD-014 | 2026-11-24 | Cloudflare Pages untuk deploy | Vercel / Netlify / GitHub Pages | Cloudflare Pages gratis, KV support untuk PWA caching, worldwide CDN. |
| TPD-015 | 2026-11-24 | Nama projek: Misi Kurir Simulator | Courier Life Simulator / Kurir Megah / Laju Express | "Misi Kurir" lebih Melayu/Malaysia, ringkas, jelas maksudnya. |
| TPD-016 | 2026-11-24 | Latar Malaysia: mata wang RM (`ms-MY`), kawasan & nama tempatan Malaysia, teks UI BM | Indonesia + Rp (ikut master prompt seksyen B/K/M); latar Indonesia + teks BM | Keputusan pemilik. **Penyimpangan sengaja daripada master prompt** (Indonesia/Rupiah). Semua rujukan "Indonesia"/"Rp" dalam master prompt dibaca sebagai "Malaysia"/"RM". Ganjaran & harga perlu ditentukur semula ke skala RM. |
| TPD-017 | 2026-11-25 | Rapier tidak digunakan lagi untuk collision: pergerakan pemain & motor dikira manual; `<Physics>` tanpa `RigidBody` | Pasang `RigidBody`/collider sekarang | Vertical slice (Pelan 005) diutamakan. **Had diketahui:** tiada collision, motor & pemain menembusi bangunan. Collision dirancang dalam Pelan 007 (dunia/minimap). |

| TPD-018 | 2026-12-12 | Worker dan satu Durable Object SQLite setiap bilik, dengan WebSocket Hibernation (047a) | Pelayan WebSocket sentiasa hidup | Bilik memegang keadaan sendiri dan boleh tidur antara mesej. |
| TPD-019 | 2026-12-12 | Identiti peranti tanpa akaun; kemajuan online dan solo berasingan (045, 047a) | Akaun atau simpanan kemajuan dikongsi | Pemain terus menyertai dengan kod bilik; lobi tidak membaca atau meminda simpanan solo. |
| TPD-020 | 2026-12-12 | Geganti kedudukan dipacu peristiwa WebSocket (047b); versi protokol dan `welcome` kekal | Pemasa pelayan atau tulisan SQLite bagi setiap kedudukan | Lampiran soket memulihkan kedudukan selepas hibernasi. Pelayan menyemak jejari mula, turutan dan jarak gerak; `fix` membetulkan kedudukan tanpa mengubah simpanan solo. Interpolasi dan LOD dilakukan oleh pelanggan. |
| TPD-021 | 2026-12-13 | Kolam parsel, wang dan XP berautoriti di pelayan bilik (048) | Ganjaran dikira di pelanggan; kolam berasingan bagi setiap pemain | `src/bersama` menyimpan benih RNG dalam snapshot supaya isian semula berterusan selepas sistem bangun. Worker dan pelayan tiruan berkongsi `RoomHost` untuk menyambung domain penghantaran dengan `RoomCore`. |
| TPD-022 | 2026-12-29 | Buang `@react-three/rapier` dan wasmnya | Kekalkan `<Physics>` kosong | Tiada badan fizik pernah didaftarkan; setiap telefon memuat dan menjalankan enjin itu tanpa kegunaan. Perlanggaran ialah kod sendiri (`src/components/3d/world-collision.ts`). |

---

## Sambung semula online (049)

- Klien menunggu 1, 2, 4, 8 dan 15 saat sebelum percubaan masing-masing (jumlah sela 30 saat). Setiap percubaan yang tidak menerima `welcome` tamat selepas 4 saat. Tempoh tahan 60 saat memberi ruang kepada sela dan rundingan sambungan tanpa menahan parsel selama-lamanya.
- Kod tutup `1000` melepaskan muatan serta-merta. Kod lain, termasuk `4000` daripada API ujian dan `1011` daripada ralat soket Worker, menahan muatan dan kedudukan. Worker menyimpan tarikh tamat bersama keadaan bilik dan menetapkan penggera pada tarikh tamat terawal, sama ada tempoh tahan atau TTL bilik.
- `held` menyelaraskan muatan klien selepas `welcome`; muatan yang sepadan tidak disentuh. `lobi` melepaskan muatan serta membersihkan posisi dan lampiran soket tanpa meninggalkan bilik. Versi protokol kekal 1.

## Kamera dan rig kurier (049a)

- **Kamera kenderaan:** Guna pelutsinaran pada halangan antara sasaran dan kamera, dan sembunyikan bahagian yang mengandungi kamera. Jarak tidak lagi ditarik ke hadapan dinding. Gudang menggunakan pendekatan visual yang sama tanpa mengubah collider.
- **Potret:** Lebar pada satah sasaran ialah `2 × hypot(distance, rise) × tan(fov / 2) × aspect`. Sasaran 9.6 m memberi ruang semasa redaman menghampiri bingkai akhir. Lebarkan FOV dahulu; jika had 80° dicapai, tambah jarak mendatar tanpa melepasi jarak serong 16 m. Bingkai landskap dan formula redaman eksponen dikekalkan. Kamera serah terima menggunakan FOV pegun 60° supaya bingkainya tidak bergantung pada FOV susulan sebelum panel dibuka.
- **Permainan baharu:** Mula di luar lorong trafik supaya NPC tidak menutup kurier. Kedudukan tersimpan dan `ONLINE_SPAWN` tidak menggunakan titik mula solo ini.
- **Rig Mini:** Pendekkan geometri lengan sebelum bind supaya tulang IK dan permukaan tangan sepadan. Fleksi siku untuk `idle` menaikkan tangan tanpa mengubah panjang kaki. Geometri getah hendal dan IK Mini berkongsi koordinat genggaman yang sama.

## Kamera laju, guni dan premis (049b)

- **Kamera laju:** Jarak bingkai dikira berasingan daripada pampasan susulan `v / (CAMERA_LERP + CAMERA_SPEED_TRACK × v)`. Pampasan mengurangkan kelewatan semasa bergerak, bukan menggantikan anjakan yang menentukan jarak bingkai.
- **Guni:** Skala linear mengikut punca kuasa tiga bilangan parsel supaya isi padu bertambah tanpa membesarkan lebar secara linear. Saiz yang sama digunakan oleh mesh dan sasaran IK; kotak dan pukal kekal pada laluan tersendiri.
- **Larian:** Kargo di tangan menyekat larian seperti sebelum ini. HUD menerangkan sekatan itu; butang sentuh dilumpuhkan dan input lari yang masih ditahan dibersihkan supaya kurier tidak mula berlari sendiri selepas meletakkan parsel.
- **Premis:** Rumah menggunakan kit perumahan; flat, kedai, kafe dan klinik menggunakan kit komersial. Bengkel dan industri menggunakan geometri prosedural. Satu atlas menggabungkan papan nama; pakaian berada di luar kumpulan rig agar tidak mengubah ukuran tinggi watak.

## HUD telefon dan kamera serah terima (050)

- **HUD:** Latar jalur legap mengekalkan kebolehbacaan di atas jalan yang berubah warna. Status gerak dan tugas berkongsi satu jalur; petunjuk panjang masih dalam DOM walaupun tidak dipaparkan pada landskap rendah. Panel menyembunyikan kawalan permainan supaya sasaran sentuh tidak terpotong di tepi panel.
- **Kamera:** Probe potret zon 1 menunjukkan kamera asal masih berhampiran kedudukan lama selepas pemain diteleport, menyebabkan penerima berada di luar bingkai. Bingkai asal `handoverShot(door, aspect)` kini diselaraskan menggunakan kedudukan penerima dan kotak panel sebenar. Anjakan komposisi memutar pandangan tanpa merendahkan kamera. Apabila jarak ke syot melebihi 20 m, kamera berpindah terus; peralihan dekat masih menggunakan redaman eksponen.
- **Papan demo:** `onlineDemo` mengisi `board: []` tanpa menetapkan `wallet`. Butang `Papan bilik` tersedia dan baris memaparkan `Menunggu kiraan` tanpa wang. Paparan wang untuk bilik sebenar tidak berubah.

## Pelan 051: Basikal kurier Mini

- Engkol berpusing sekali bagi setiap tiga putaran roda supaya kayuhan lebih perlahan tanpa mengubah laju kenderaan. Kedua-duanya masih berkadar dengan jarak, termasuk ketika mengundur. Set penuh kekal pada nisbah asal.
- Sudut engkol bertambah ketika bergerak ke hadapan. Putaran positif pada paksi X menurunkan pedal di hadapan (+Z), jadi `bicyclePedal` menggunakan `-sin(crank)` pada Y dan kumpulan `bicycle-crank` menggunakan `rotation.x = crank`. Sasaran kaki dan pedal yang dilukis kekal sepadan tanpa mengubah nisbah gear atau geometri.
- Rangka tebal, tayar gelap dan rim cerah membezakan bahagian basikal pada skala Mini. Tiga jejari tebal mengurangkan alias putaran tanpa menutup siluet roda. Kedua-dua roda masih dilukis sebagai satu `InstancedMesh`.
- Kotak amber dan label biru meneruskan identiti kurier motosikal, terutama dari belakang. Geometri kotak dicantum sebagai satu mesh bernama `bicycle-crate`; ia tidak terlibat dalam muatan atau ekonomi.
- Permukaan pelana dan pusat pemegang dibina pada sasaran IK sedia ada. Mengekalkan titik hubungan mengelakkan perubahan jangkauan kaki, tangan dan kamera.

## Pelan 052: Rupa kurier Mini

- Simpan rupa sebagai kod pilihan `Player.look`. Simpanan lama atau kod yang tidak sah menggunakan lelaki biru. Set Quaternius dan pekerja kilang tidak menggunakan pilihan pemain.
- Kurier perempuan menggunakan GLB Mini sedia ada. Geometri salinan diubah sebelum ikatan IK supaya mesh asal penerima kekal utuh. Kasut mempunyai tulang hujung sendiri supaya tapak boleh diratakan ketika mengayuh tanpa mengalihkan titik sentuh pedal.
- `hello.look` dan `RoomPlayer.look` ialah medan pilihan dalam protokol versi 1. Bandar online memaparkan GLB Mini untuk pejalan kaki terdekat mengikut had LOD, tanpa bayang. Rupa lobi disimpan berasingan daripada rupa solo. Worker perlu dideploy semula selepas merge untuk menyebarkan rupa antara pemain.

## Pejalan kaki (054a)

- **Logik tulen:** `src/world/pedestrians.ts` tiada React/three dan tiada `Math.random`; semua rawak melalui `rng`. Keadaan setiap orang ialah `(arah, along, lane, side)`; `x`/`z` dikira semula. Melintas hanya bila jurang kereta pada jalan yang dilintasi kosong dalam julat [−3.6, 14] m.
- **Trafik memberi laluan:** `updateNPCTraffic` menerima `pedestrians` dan mengurangkan `free` kepada `ahead − 3.6` untuk orang di atas jalan (`|jarak dari roadValue| < 4.8`, `ahead ≥ 1.2`, `fade > 0`), melalui brek sedia ada.
- **Animasi dibakar:** `bakePedestrian` membakar 8 bingkai `idle` dan 12 bingkai `walk` menjadi kedudukan bucu; `dressCourier` perempuan membuang tongkat melalui `removeCrutches` pada klon geometri sahaja. Normal setiap bingkai dikira daripada geometri berindeks kongsi.
- **Paparan instans:** 2 `InstancedMesh` + 1 bulatan bayang (3 draw call). Kedudukan/normal setiap bingkai dalam `DataTexture` RGBA Float (lebar 1024), dibaca dengan `texelFetch` + `gl_VertexID` melalui `onBeforeCompile`. Warna baju = anjakan UV setiap instans (`aShirtShift`) pada bucu sel atlas hijau 9:2; `aPose`/`aMix` memilih bingkai dan campuran `idle`↔`walk` 0.2 s.
- **Kaki melintas:** `pedestrian-ground.ts` menurunkan aras kaki dari 0.12 m (kaki lima) ke 0 (jalan) secara beransur antara 4.8 m dan 5.2 m dari garis tengah jalan.
- **Kamera serah terima:** titik pandang = tengah kurier–penerima, kamera 7.4 m, tinggi 3.6 m, diputar 0.6 rad dari garis penerima→kurier ke +x kecuali garis > 0.35 rad ke +x; sudut dikunci sepanjang serah terima (`handoverLock`).
- **Tongkat penerima mini:** `CharacterGLB` memanggil `removeCrutches` pada klon `body-mesh` bagi `receiverF` Mini; warna ungu asal dikekalkan dan `head-mesh` tidak diklon. Hanya geometri klon `body-mesh` dilupuskan semasa nyahpasang.

## Stesen minyak dan EV (053)

- **Pembantu geometri kongsi:** `src/components/3d/station-geometry.ts` menyediakan `StationBuilder` (kotak, kotak bersudut bulat, silinder, tiub, kaca, satah atlas) yang menggabungkan geometri mengikut bahan menjadi pejal berwarna bucu, kaca dan tanda/lampu bertekstur atlas (`makeStationAtlas`, kanvas ≤ 256 × 512). Stesen minyak, cas dan tukar berkongsi pembina ini; tiada salinan kod geometri.
- **Bajet mesh stesen:** setiap stesen ≤ 3 mesh (pejal, kaca jika ada, tanda/lampu) dan 1,200–6,000 segi tiga. Lampu, skrin dan jalur status menggunakan satu bahan `emissive` dengan `emissiveIntensity` dianimasikan dalam `useFrame` daripada `dayPhase(worldMinutes).lampsOn` (`stepLampFade`); tiada `pointLight` dan tiada render semula React setiap bingkai. Geometri dan tekstur atlas dilupuskan semasa nyahpasang.
- **Ruang parkir kosong:** tiada geometri stesen dalam |x| < 1.2, |z| < 1.2 relatif pusat antara 0.12 m dan 2.6 m, supaya kenderaan yang diparkir di pusat tidak ditembusi (diuji unit dalam `station-geometry.test.ts`).
- **Orientasi stesen:** kumpulan `station.id` berpusat pada `station.position`; stesen cas/tukar diputar mengikut jalan grid terdekat (`facingRotation`) supaya +z setempat menghadap jalan. Stesen cas 10 × 8 m dan tukar 10 × 8 m kekal dalam `halfX`/`halfZ`.
- **Aksen warna:** ambar `#f59e0b` dikhaskan untuk stesen minyak dan perkara pemain; stesen cas/tukar menggunakan hijau kebiruan `#228d79`. Papan nama dalam Bahasa Melayu menggunakan nama stesen sedia ada.
- **Collider:** hanya kedai stesen minyak ditambah sebagai collider (`station-colliders.ts`, digabung dalam `player/colliders.ts`); pam, tiang, pengecas dan kabinet kekal tanpa collider. `worldColliders()` dan `cameraObstacles()` tidak diubah (kontrak 005/007/023/044).
- **Harga dan logik:** `fuelQuote` dalam `src/vehicles/energy.ts` mengira RM10/RM20/penuh (baki sen penuh jika wang kurang); `refillActive(partial, maxSpend)` mengehadkan belanja. Kadar cas, kos tukar dan format simpanan tidak diubah.

*Dokumen ini dikemaskini apabila keputusan arsitektur dibuat. Setiap perubahan perlu dicatatkan di sini.*
