# Laporan 057 · Dunia hidup dan kerjaya kurier

Cabang `codex/057-hidup-kerjaya` daripada `master` `6908d4b`. Tiada merge, push, deploy atau ujian telefon fizikal. Semua ukuran pelayar menggunakan Chromium, satu profil pada satu masa. Lihat [galeri setempat](../.playwright-mcp/codex/057/index.html) untuk memainkan perbandingan atau memilih bingkai satu demi satu. Direktori bukti diabaikan Git.

## 1. Perubahan

| Langkah | Komit | Perubahan |
| --- | --- | --- |
| B0a–b | `90a2b95` | Kongsi susunan halangan bangunan. Asingkan penjanaan LOD bagi setiap rupa pejalan kaki dan jana semula model yang berubah. |
| B0c | `02b34ce` | [Mod ujian DEV](http://localhost:5173/?ujian=penuh), slot IndexedDB `ujian-penuh`, kenderaan, lokasi, cuaca, masa dan muatan. |
| H1 | `764fc4f` | Campuran klip 0.16–0.25 s dengan pemberat semasa, fasa langkah dan laju sebenar, condong badan, pandangan, nafas, lihat pergelangan selepas 5 s, gerak tangan pada parsel. |
| H2 | `93c0c38` | Kelajuan dan fasa individu, perbualan, pose duduk dibakar, pandangan dan selekoh lebih licin. Penerima keluar, melambai, mencapai parsel, memberi reaksi dan pulang. |
| H3 | `6b66783` | Isyarat, brek, stereng, pusingan U, hon, angin, langsir, burung, lampu rumah dan asap gerai. Goyangan kamera dan carian sudut lebih halus di bucu. |
| K1 | `645f1f9` | Pangkat, bonus dan notis naik pangkat. Muatan DEV melalui imbasan, muat dan pelepasan manifest. |
| K2 | `2818698` | Cabaran harian, dua misi mingguan dan empat lencana. |
| K3 | `a7516d4` | Panel Kerjaya, jarak, kenderaan kegemaran, kadar tepat masa dan syarat pangkat. |
| K4 | `bf8a984` | Medan pilihan simpanan v1, migrasi dan pangkat pada label online. |
| Gate B0b | `a3bd88b` | Uji luas kepala, bingkai duduk sebenar dan semua bingkai lapan klip kedua-dua penerima. Laras pelvis dan pinggul. |
| Gate K3–K4 | `0210e78` | Asingkan elemen nama dan pangkat. Laras jarak mengikut tinggi label dan pisahkan cabaran tambahan daripada tiga misi harian. |
| Gate H2 | `05bed18` | Ikat senarai pejalan kaki kepada hayat komponen dan pisahkan pembersihan sumber grafik. |
| Gate akhir | `HEAD` semasa serahan | Laporan dan kemas kini Keadaan semasa. |

### B0a · Rumah

Pemain di (−50.1, 117.9), kamera (−50.1, 3, 109.9) menghadap +Z pada yaw 0. Ulang pada yaw 0.18 rad dan waktu 13:00 serta 23:00. Kamera berada di lot 46, indeks halangan 81. Susunan kamera mengandungi tiga kilang industri selepas alamat penghantaran. `CityBlocks` melangkau ketiga-tiga kilang ketika mengira indeks instans. Akibatnya, kamera menyembunyikan lot 49 di (−50.1, 130.1) dan memaparkan bahagian dalam lot 46. Kedua-dua pengguna kini mengambil awalan yang sama daripada `buildingObstacles()`. Saiz pelanggar kekal.

`lot-visibility.test.ts` menyemak padanan tapak dan ID setiap lot. `sweep.mjs` menukar kedudukan di 64 blok dalam mod kaki, kapcai dan hatchback pada siang serta malam, 384 sampel dengan arah berbeza. Dalam semakan berasingan, kamera dihalakan satu demi satu ke setiap lot blok. `onBeforeRender` mengesan 163/163 instans yang disasarkan. Selain persampelan ini, `road.mjs` menjalankan fizik `stepFoot` dan `stepVehicle` sepanjang 18 jalan grid, dengan kedudukan ditetapkan semula di awal setiap jalan dan trafik dialihkan. Siang dan malam menggunakan arah bertentangan. Kaki, kapcai dan hatchback masing-masing sampai ke semua 144 titik bagi setiap waktu. Jumlah 864 titik setiap versi, tanpa tersekat dalam `road-asal.log` dan `road-kini.log`. Semakan perjalanan mengukur liputan laluan. Semakan instans dan imej sudut tetap mengesahkan pembaikan rumah.

### B0b · Badan NPC

Kamera (1.65, 1.28, −60) memandang (5.2, 0.93, −60). Dalam siri `pudar`, perhatikan kepala dan lengan Aina, rupa `ped-3`, di tengah. Masalah wujud pada geometri hasil pemudahan sebelum `compactMesh` dan sebelum pembakaran atlas. Dengan input sama sebanyak 6,000 segi tiga, hasil MeshoptSimplifier berubah mengikut turutan panggilan dalam instans WASM. Eksperimen `seq.mjs` dan `detail.mjs` membezakan kedua-dua keadaan.

| Keadaan | Segi tiga | Ralat pemudahan | Luas permukaan m² | Anggaran kepala m² |
| --- | ---: | ---: | ---: | ---: |
| Selepas rupa 0, 1, 2 | 2,950 | 0.049606 | 2.49138 | 0.164334 |
| Rupa 3 dijana sendirian | 2,700 | 0.003510 | 3.32382 | 0.425466 |

Anggaran kepala menjumlahkan segi tiga dengan bucu pertama melebihi y=1.5. Kotak sempadan sahaja masih lulus pada model rosak kerana permukaan runtuh ke dalam badan. Penjana menggunakan worker baharu bagi setiap rupa dan had ralat 0.01. Regresi menguji luas, indeks, semua bucu enam rupa pada 20 bingkai termasuk duduk, serta dua penerima pada 25 bingkai setiap klip.

## 2. Bajet

Perbandingan berpasangan `asal.log` dan `muktamad.log` (kod `05bed18`) pada pelayan Vite baharu, satu demi satu, melalui `serve.mjs` dan `run.mjs`. Salinan sumber master daripada `git archive 6908d4b`. Chromium headless dengan SwiftShader, 1280×720 dan 412×915. Kamera biasa selepas `prepareVehicleRoute("jalan")`. Purata 60 sela `requestAnimationFrame` selepas 20 sela pemanasan. Angka ini mengukur mesin ujian dengan pemaparan perisian. Ia tidak meramalkan FPS telefon.

| Profil | Master ms | 057 ms | Perubahan | Had |
| --- | ---: | ---: | ---: | ---: |
| Desktop | 354.43 | 351.65 | −0.78% | +10% |
| Pixel 7 | 156.38 | 158.33 | +1.24% | +10% |

Bilangan draw call menggunakan pratonton serahan dan e-moto di pam. Trafik dan masa pengambilan sampel berubah antara larian.

| Profil | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | Pam | Had |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop master | 62 | 48 | 42 | 50 | 64 | 67 | 50 | 46 | 64 | 71 | 110 |
| Desktop 057 | 58 | 45 | 44 | 48 | 62 | 64 | 50 | 45 | 60 | 71 | 110 |
| Pixel 7 master | 30 | 24 | 23 | 26 | 26 | 29 | 25 | 23 | 27 | 57 | 80 |
| Pixel 7 057 | 32 | 25 | 25 | 28 | 28 | 31 | 27 | 25 | 30 | 57 | 80 |

Dalam ujian kontrak akhir `render-budget-serah.spec.ts:115`, draw call zon 1–9 ialah 62/49/48/51/68/71/53/47/70 pada desktop dan 29/23/24/25/27/27/25/24/27 pada Pixel 7. Bacaan terdahulu dalam `kini.log` sebelum pembetulan hayat senarai NPC ialah 359.43 ms (+1.41%) dan 157.77 ms (+0.89%).

Pemeriksaan sampingan mendapati 772 pelanggar dunia, 202 halangan kamera dan 5,934 sentuhan bagi 30,000 sampel pada kedua-dua binaan. Bacaan awal `master.log` ialah 333.88 dan 149.72 ms. Larian `akhir.log` mencatat 351.93 dan 167.49 ms sebelum terputus semasa suntingan dan ujian unit serentak. Pasangan awal ini termasuk kenaikan 11.87% pada Pixel 7. Kedua-dua versi diukur semula tanpa kerja tersebut untuk jadual di atas.

## 3. Bukti setempat

Semua fail di `.playwright-mcp/codex/057/`. Chromium berjaya menyahkod 82/82 imej perbandingan dalam `gallery.log`. Galeri `index.html` memainkan pasangan imej dengan jeda tetap. Masa simulasi, trafik dan fasa watak boleh berbeza antara rakaman.

| Siri | Fail dan sudut |
| --- | --- |
| B0a | `{sebelum,selepas}-B0a-{780,1380}-{0,0.18}-896x504.png`, empat pasangan |
| B0b | `{sebelum,selepas}-pudar-{0..4}-896x504.png`, lima pasangan, kelegapan 1, 0.5, 0.25, 0, 1 |
| B0c | `mod.png` dan semakan slot biasa selepas keluar |
| H1 | `{sebelum,selepas}-H1-{0..5}-896x504.png`, kamera (2.2, 1.35, −58.1) ke (0, 1, −60). Lihat tangan pada bingkai 4. |
| H2 | `{sebelum,selepas}-H2-{0..5}-896x504.png`, kamera (3, 1.3, −56) ke (5, 1, −61), tiga pejalan kaki termasuk seorang berhenti. |
| H3 | `{sebelum,selepas}-H3-{0..5}-896x504.png`, kamera (6, 2, −47) ke (−3, 1.8, −37), simpang dengan trafik rawak. |
| H3 gerai | `{asal,kini}-gerai-{0..5}-896x504.png`, kamera (63.7, 2.6, −132) ke (61.4, 2.45, −139). Asap di atas bumbung dan bendera di tiang kanan. |
| H3 trafik | `{asal,kini}-brek-{0..7}-896x504.png`, kamera (6, 1.65, −60) ke (2.6, 1, −52). Kereta bermula pada z=−55 dan 7 m/s. Lihat lampu belakang pada bingkai 0 dan 7. |
| Pam | `{asal,muktamad}-pam-{1280x720,412x915}.png` |
| K3 | `kerjaya-{1280,412,823}.png`, saiz 1280×720, 412×915, 823×309. |

## 4. Pangkat dan ekonomi

| Pangkat | Tahap minimum | Reputasi minimum | Bayaran asas solo |
| --- | ---: | ---: | ---: |
| Kurier Pelatih | 1 | 0 | Kadar asal |
| Kurier | 2 | 5 | +5% |
| Kurier Kanan | 4 | 20 | +10% |
| Ketua Pasukan | 6 | 45 | +15% |
| Pengurus Hab | 9 | 80 | +25% |

Bonus terpakai pada kadar asas termasuk palet. Syarat kenderaan dan kutipan COD kekal. Tiga misi harian asal dikekalkan. Cabaran tambahan bergilir antara tiga serahan dalam dua minit setiap satu dan tiga tanpa perlanggaran sejak keluar gudang, dengan RM15 dan 45 XP. Minggu permainan berlangsung tujuh hari. Ganjaran 20 serahan ialah RM100 dan 300 XP. Ganjaran 12 serahan tanpa perlanggaran ialah RM60 dan 150 XP. Lencana kekal diberikan untuk serahan pertama, 100 serahan, satu hari aktif tanpa lewat ketika hari berganti, dan 10 ekspres tepat masa.

Pangkat simpanan lama dikira daripada tahap dan reputasi. Jika reputasi tiada, gunakan minimum pangkat yang sepadan dengan tahap. Statistik baharu bermula kosong. Hanya ekspres mempunyai ukuran tepat masa. Kenderaan kegemaran ditentukan melalui jarak paling jauh, manakala jarak keseluruhan termasuk berjalan kaki.

## 5. Gate akhir

| Arahan sebenar | Profil | Lulus | Gagal | Langkau |
| --- | --- | ---: | ---: | ---: |
| `npx tsc --noEmit` | Klien | 1 | 0 | 0 |
| `npm run typecheck:server` | Pelayan | 1 | 0 | 0 |
| `npx biome check src/ server/` | 350 fail | 1 | 0 | 0 |
| `npm test` | Pusingan 1 | 1,300 | 0 | 0 |
| `npm test` | Pusingan 2 | 1,300 | 0 | 0 |
| `npx --yes knip@6.44.1` | Kod keluar 1, garis dasar kekal 2/1/11/5/12 | — | — | — |
| `npx playwright test --project=desktop-chrome --workers=1 --retries=0` | Desktop awal | 108 | 1 | 17 |
| `npx playwright test --project=desktop-chrome --workers=1 --retries=0` | Desktop ulangan pertama | 108 | 1 | 17 |
| `npx playwright test --project=desktop-chrome --workers=1 --retries=0` | Desktop akhir | 109 | 0 | 17 |
| `npx playwright test --project=pixel-7 --workers=1 --retries=0` | Pixel 7 | 94 | 0 | 32 |
| `$env:VITE_BASE_PATH='/misi-kurir-simulator/'` kemudian `npm run build` | Pages | 1 | 0 | 0 |
| `npx playwright test --config=.playwright-mcp/produksi-051.config.ts` | Desktop | 1 | 0 | 0 |
| Arahan Pages yang sama | Pixel 7 | 1 | 0 | 0 |
| `npm run test:online-tempatan` | Desktop | 11 | 0 | 0 |

Log akhir dalam `akhir-*.log`. Keputusan terdahulu dalam `desktop.log`, `ulang.log`, `pixel.log`, `pages.log` dan `online.log`. Konfigurasi Pages menjalankan dua profil secara bersiri. Tiada `--max-failures`, perubahan kontrak atau pelonggaran had. Knip melaporkan dua kebergantungan tidak digunakan, satu tidak disenaraikan, 11 import tidak dijumpai, lima eksport dan 12 jenis tidak digunakan.

Dev menguji semua 11 pilihan kenderaan, 4–10 parsel bergantung pada model, waktu, hujan dan zon 4. Menu biasa tidak menawarkan Teruskan selepas itu. Dalam produksi, `?ujian=penuh` memaparkan menu biasa tanpa panel atau `__mks` dalam `akhir-prod.log`. Panel Kerjaya tiada limpahan mendatar pada ketiga-tiga saiz. Butang Tutup berukuran 73.7×44 dan Escape berfungsi.

## 6. Kegagalan awal dan ulangan

- `src/__contract__/054a-pejalan-kaki.test.ts:223` gagal untuk benih 13 apabila arah perbualan menyebabkan NPC berjalan mengiring. Selepas arah muka diasingkan daripada arah perjalanan, 53/53 ujian pejalan kaki lulus.
- `src/components/3d/realistik.test.ts:77` gagal bagi rupa 0, 2 dan 4 apabila ujian menggunakan bingkai duduk sebenar. Bucu kasut mencecah z=0.659 m berbanding had 0.65 m. Selepas pelarasan pose, 12/12 lulus.
- `run.mjs:37` kehilangan `__mks` dan `full.mjs:13` membaca pemain kosong selepas Vite memuat semula kod ketika pelarasan pose. Pengukuran terputus dan diulang dengan pelayan baharu.
- `tests/contract/e2e/bandar-online-bajet.spec.ts:50` gagal pada desktop. Carian tepat `Demo 1` tidak menemui nama apabila pangkat turut berada dalam nod teks yang sama. Selepas pemisahan elemen, ujian ini lulus pada kedua-dua profil.
- `tests/contract/e2e/pejalan-kaki.spec.ts:80` lulus pada desktop pertama tetapi gagal pada ulangan pertama. Bacaan kedua mendapat sifar rupa selepas bacaan awal sekurang-kurangnya 20 orang. Pembersihan sumber grafik boleh mengosongkan senarai antara dua bingkai. Pendaftaran kini dipulihkan apabila kesan komponen dipasang semula dan hanya pemilik senarai boleh mengosongkannya. Lulus pada gate akhir kedua-dua profil.

## 7. Had semakan dan keputusan pelaksanaan

- Permainan tiada had tahap mutlak. Mod DEV menetapkan tahap 99, reputasi 100, RM9,999,999, pangkat tertinggi dan semua lencana. Menukar kenderaan mengosongkan manifest ujian. Butang isi membina manifest baharu mengikut jenis kenderaan.
- Bilik online menggunakan XP pelayan dan dua mata reputasi bagi setiap serahan berjaya dalam bilik. Pangkat ini bebas daripada simpanan solo. Pelayan lama perlu dikemas kini untuk menghantar XP.
- Gerak halus dan sentuhan tangan dengan kotak masih memerlukan penilaian mata pemilik pada kadar bingkai peranti sebenar. Siri bingkai menunjukkan sampel terpilih. Tiada ujian telefon fizikal.
- Model realistik mengikut bajet khusus [054c](054c-watak-realistik.md). Pejalan kaki menggunakan 2,699–2,700 segi tiga, kurier dan penerima 6,000–6,748. Ini melebihi panduan umum 1,000 bagi watak. Lebar tekstur data pose sedia ada kekal 1,024 texel. Tiada tekstur imej baharu melebihi 512 px.
