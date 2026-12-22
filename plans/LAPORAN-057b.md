# Laporan 057b · Gerak dan model

Cabang codex/057b-realisme bermula pada master df42a3c. Kod akhir 7d25790. [Audit sebelum](AUDIT-057b.md) dan [galeri tempatan](../.playwright-mcp/codex/057b/index.html). Bukti diabaikan Git. Semua model dan peta baharu dijana kod. Tiada muat turun aset, perubahan bunyi, ujian telefon fizikal, merge, push atau deploy.

## Gerak manusia

| Ukuran | Sasaran jalan | Jalan | Sasaran jog/lari | Jog | Lari |
| --- | --- | ---: | --- | ---: | ---: |
| Kelajuan m/s | 1.3–1.5 | 1.46 | 2.5–4 | 3.36 | 4.00 |
| Langkah m | 0.65–0.8 | 0.760 | 1.0–1.6 | 1.335 | 1.335 |
| Langkah/min | 100–120 | 115.26 | 150–180 | 151.01 | 179.78 |
| Lantun pelvis cm | 3–5 | 3.77 | 6–10 | 7.94 | 7.94 |
| Goyang sisi cm | 2–4 | 3.18 | kecil | 1.40 | 1.40 |
| Pelvis ±° | 4–8 | 5.79 | lebih besar | 8.76 | 8.76 |
| Bahu ±° | 6–10 | 7.96 | lebih besar | 11.86 | 11.86 |
| Hayun lengan ±° | 20–30 | 24.63 | — | 35.52 | 35.52 |
| Siku ° | sedikit bengkok | 12.61–28.64 | sekitar 90 | 81.36–97.40 | 81.36–97.40 |
| Lutut maksimum ° | sekitar 60 | 59.51 | 90–120 | 111.87 | 111.87 |
| Gelincir maksimum cm, dua kurier | ≤2 | 0.61 | ≤2 | 0.64 | 0.64 |

B dd197ef. Skrip measure.mjs, asal.txt dan akhir.txt mengambil 501 sampel setiap klip GLB selepas skala rehat 1.75 m. Jadual menggunakan kurier lelaki kecuali gelincir. Jarak lantun dan sisi ialah beza puncak dengan lembah. Putaran bahu menganggar yaw dunia dengan menambah yaw pelvis dan tulang belakang. Amplitud lengan ialah separuh julat. Tempoh jalan 1.0411 s dan lari 0.7026 s pada kelajuan asas 1.46 dan 3.80 m/s. Jog dan lari berkongsi klip. Kadens dikira daripada tempoh klip dan kadar main sebenar, 60 × laju / panjang langkah. Pada kelajuan asas lari, kadens 170.79/min.

Tumit berpusing pada z −0.076 m dan jari pada +0.198 m, kedua-duanya 0.096 m di bawah buku lali. Fasa sokongan jalan 56% dan lari 32% daripada kitaran. Gelincir ialah diameter mendatar trajektori titik sentuh selepas menambah anjakan akar, pada 0–65% fasa sokongan untuk tumit dan 22–100% untuk jari. Sebelum 19.59 cm jalan dan 25.17 cm lari bagi dua kurier. Ujian realistik.test.ts turut mengehadkan pepenjuru kotak 3D kepada 2 cm pada kedua-dua belah dan klip bawa. Ukuran ini untuk gerakan lurus mantap. Semasa membrek dan membelok terdapat fleksi tambahan pada kaki sebelah dalam. Campuran klip sedia ada mengekalkan fasa. Enam rupa pejalan kaki mempunyai variasi langkah ±2.5%, hayun dan condong badan.

Had kontrak 026 di src/__contract__/026-gerakan.test.ts:45 menetapkan input Shift penuh sekurang-kurangnya 4.5 m/s. Pecut penuh 4.50 m/s bersamaan 202.25/min, di luar rujukan jog/lari. Jalan biasa 1.30–1.46 m/s. Jog bermula 3.34 m/s dengan input analog. Kotak pukal kekal 75% kelajuan bawa.

## Naik, turun dan sentuhan

C 6a25fe1 dan pembetulan gate 697fb01. Pemain menghampiri pada 2.5 m/s, berdiri setengah meter di belakang pusat tempat duduk kabin untuk mengelak sapuan pintu, kemudian melangkah dan menunduk. Untuk dua roda, buku lali kiri melintas pelana sebelum turun. Stereng dan kedua-dua tangan menggunakan fungsi sudut yang sama. Kaki kiri menyokong badan semasa berhenti, kaki kanan kekal pada pemijak atau pedal. Titik sentuhan motor, titik kayuhan dan sasaran pedal kabin mengambil kira ketebalan tapak.

| Model | Pelvis asal cm | Pelvis akhir cm | Buku lali akhir cm | Tangan ke pemegang cm | Buku lali ke sasaran cm |
| --- | ---: | ---: | ---: | ---: | ---: |
| Basikal | 6.08 | 4.512 | 9.176 | 0.542 | <0.01 |
| Kapcai 110, skuter, motor 150, sport 250, kedua-dua e-moto | 6.41 | 4.677 | 9.393 | <0.01 | <0.01 |
| Hatchback dan sedan | 11.90 untuk hatchback | 5.794 | 7.567 | <0.01 | <0.01 |
| Van | 12.21 | 5.747 | 7.888 | <0.01 | <0.01 |
| Lori | 23.92 | 6.482 | 9.099 | <0.01 | <0.01 |

Nilai maksimum dibundarkan bagi sentuhan dan anjakan akhir. probe2.mjs, ruang/*.json dan ringkasan.txt merekodkan 11 model. Setiap urutan naik dan turun mengandungi 55 sampel dari titik sisi pada 60 Hz. Pemegang diuji pada 61 sampel stereng sinusoida ±1 semasa bergerak, satu putaran engkol. Pusat tapak tangan 5.6 cm dari pergelangan. Ukuran kaki menggunakan pusat buku lali berbanding sasaran yang mengimbangi tapak kasut. Apabila berhenti, tapak kiri dua roda berada 0.032 cm dari tanah. Jarak ke pedal semasa sengaja menurunkan kaki dikecualikan.

Pemeriksaan tambahan menguji bucu berkulit dalam kotak dalaman kusyen, pelana, tangki dan panel pintu berputar. Ujian awal menemui pertindihan termasuk pintu lori pada bingkai 5. Selepas perubahan, 0 daripada 2,552 sampel kurier lelaki mencatat bucu dalam kotak ini. Kotak dalaman tidak meliputi keseluruhan permukaan melengkung, semua aksesori, bentuk badan atau laluan keluar kiri. Pemeriksaan ini belum menolak semua persilangan segi tiga.

**Had bingkai.** Had 10 cm dipenuhi pada 60 Hz. Mengambil setiap sampel kedua menghasilkan maksimum 18.74 cm bagi buku lali pada 30 Hz. Tempoh 0.90 s mengikut had src/__contract__/031-motor-peralihan.test.ts:18–22. Masa menghampiri bergantung jarak dan ditambah kepada tempoh itu. Jumlah boleh melebihi 1.5 s jika bermula lebih 1.5 m dari titik sisi. Untuk sasaran 30 Hz, semak semula kontrak tempoh dan takrif had mengikut sela simulasi. Pengehadan masa simulasi pada mesin perlahan turut memanjangkan masa dinding.

## Bentuk dan bahan

D 18467f8. Pemberat bahu, siku, pergelangan dan lutut menggunakan lengkung licin. Bentuk ibu jari, kelompok jari ketika menggenggam, kontras mata, kening, hidung, mulut dan lapisan rambut diperhalus. Peta normal dan kekasaran 256 × 256 dikongsi pada mesh yang sama. Kain 226/255 dan kulit 151/255. Sepuluh GLB dijana semula. Kurier 6,292 dan 6,000 segi tiga, penerima 6,192 dan 6,748, pejalan kaki 2,699–2,700. Penerima terbesar 513,860 bait. Bajet khusus 054c terpakai.

E 25a3c03. Profil tayar berputar mengelilingi gandar, kilauan rim, kaca lebih jernih, kemasan plat dan lampu. Lengkung ruang roda, bevel dan cermin sisi sedia ada dikekalkan. Basikal mendapat rantai dan kabel, motor sport mendapat panel dan pengadang angin, model elektrik mendapat penutup bateri. Bentuk motor masih berkongsi casis. Segi tiga termasuk roda dan muatan dalam count.mjs ialah 5,884 hatchback/sedan, 5,796 van, 5,466 lori, 5,596 motor sport dan 3,976 basikal penuh. Surau mendapat panel pintu, bangku dan bingkai tingkap. Kedai mendapat kaunter berpanel dan mesin daftar. Taman mendapat sokongan gelongsor. Sudut pelepah palma dan tapak lampu isyarat berubah. Audit mendapati rumah sudah mempunyai anjung dan bingkai, jadi model rumah dikekalkan.

Aset luar hanya diperlukan jika pemilik mahukan rakaman persembahan individu sebenar, imbasan anatomi atau tekstur foto bahan tertentu. Kod boleh menghasilkan variasi lanjut, termasuk langkah pendek adaptif, cengkaman jari mengikut diameter hendal dan ujian perlanggaran permukaan penuh. Tiada data rakaman gerak manusia digunakan.

## Prestasi

Chromium SwiftShader, port 5173, Vite baharu, laluan jalan melalui prepareVehicleRoute. Skrip serve.mjs dan run.mjs di .playwright-mcp/codex/057b/. Purata 60 sela requestAnimationFrame selepas 20 sela pemanasan, desktop kemudian Pixel 7. Satu larian setiap versi, pengukuran awal pada df42a3c sebelum suntingan dan akhir pada 7d25790. Log master.log dan muktamad.log. Ini mengukur raster perisian pada hos dan tidak meramalkan FPS telefon.

| Profil | Master ms | Akhir ms | Perubahan | Had |
| --- | ---: | ---: | ---: | ---: |
| Desktop 1280×720 | 363.875 | 360.263 | −0.99% | +10% |
| Pixel 7 412×915 | 178.325 | 160.550 | −9.97% | +10% |

| Profil dan versi | Draw call zon 1–9 | Pam | Had |
| --- | --- | ---: | ---: |
| Desktop master | 61/46/47/48/65/66/53/45/64 | 69 | 110 |
| Desktop akhir | 62/45/45/47/64/67/52/44/64 | 69 | 110 |
| Pixel master | 33/25/25/28/28/31/27/26/29 | 57 | 80 |
| Pixel akhir | 33/25/25/28/28/31/27/26/29 | 59 | 80 |

Ujian kontrak berasingan dalam akhir-desktop.log dan akhir-pixel.log memberikan 64/48/47/51/67/70/51/47/68 dan 24/23/24/25/27/27/25/24/27 bagi sembilan zon. Maksimum ujian serahan tiga alamat 76 dan 37. Pejalan kaki online 72 dan 49. Masa trafik berubah antara larian. Kedua-dua versi mengira 772 pelanggar dunia, 202 halangan kamera dan 5,934 sentuhan daripada 30,000 sampel.

## Gate F

Arahan sebenar dalam gate.ps1 menggunakan pakej tempatan luar talian. Log status.log dari baris 7d25790 dan akhir-*.log. Tiada perubahan kontrak, retries atau timeout. Pusingan pertama sebelumnya menemui format CRLF pada tiga fail. Biome memulihkannya. Desktop pertama dihentikan selepas ujian ke-14 untuk membetulkan ruang pintu dan tempat duduk. Gate dijalankan dari awal selepas pembetulan.

| Semakan | Keputusan |
| --- | --- |
| npx tsc --noEmit | Lulus |
| npm run typecheck:server | Lulus |
| npx biome check src/ server/ | 351 fail, kod 0. Tiga amaran asal di src/lib/npc-traffic.test.ts |
| npm test dua kali | 1,302/1,302 setiap kali, 135 fail |
| npx --offline knip@6.44.1 | Kod 1, garis dasar kekal 2/1/11/5/12 |
| npx playwright test --project=desktop-chrome --workers=1 --retries=0 | 109 lulus, 0 gagal, 17 langkau |
| npx playwright test --project=pixel-7 --workers=1 --retries=0 | 94 lulus, 0 gagal, 32 langkau |
| VITE_BASE_PATH=/misi-kurir-simulator/ dan npm run build | Lulus |
| npx playwright test --config=.playwright-mcp/produksi-051.config.ts --workers=1 --retries=0 | 2/2 lulus, desktop 1.4 min dan Pixel 7 1.6 min |
| npm run test:online-tempatan | 11/11 lulus |

Pada 697fb01, tests/e2e/produksi.spec.ts:91 dan :113 merekodkan baki 4.0756 m ke z=40 selepas 40,000 ms, had 1.2 m. Input penuh kini lebih perlahan dan player/frame.ts mengehadkan masa simulasi setiap bingkai kepada 0.25 s. Pada 1.46 m/s, jarak 37.90 m memerlukan kira-kira 104 bingkai simulasi maksimum. Ujian ini sensitif kepada kadar raster hos. Tiada perubahan kepada ujian atau kadar simulasi.

Ulangan desktop berbaki 3.4926 m dan percubaan peta bayang kecil sahaja berbaki 2.3125 m (697fb01/akhir-pages.log, ulang-pages.log, bayang-pages.log). Dalam 7d25790, lot statik di luar had kabus dikecualikan. Pada pratetap sederhana dengan bayang aktif dan tinggi paparan sehingga 512 px, peta bayang menjadi 512 px dengan separuh liputan setiap paksi. Kabus bermula selewat-lewatnya pada 56 m dan meliputi seluruh pandangan pada 120 m atau lebih dekat. Ini mengurangkan jarak pandang dan jarak bayang dalam paparan rendah. Kedua-dua profil lulus dua kali selepas perubahan ini (kabus-pages.log dan akhir-pages.log).

## Bukti visual 057b

[Galeri 590 pasangan](../.playwright-mcp/codex/057b/index.html) dengan 57 pilihan. Folder audit menyimpan master, selepas menyimpan hasil akhir dan pasangan menyimpan imej bersebelahan. gallery3.log mengesahkan Chromium menyahkod kesemuanya. Nama fail berakhir dengan nombor bingkai atau minit dunia.

- B dan D merangkumi rehat, jalan, jog, lari, mula hingga berhenti, pusing, angkat, bawa, serah, npc dan penerima. Setiap siri mengandungi 13 bingkai dengan sisi, depan dan sudut belakang. [Contoh jalan](../.playwright-mcp/codex/057b/pasangan/jalan-3.jpg).
- C dan E merangkumi empat siri naik, gerak, berhenti dan turun pada basikal, kapcai-110, gen-2-matic, sport-250, e-moto-prestasi, hatchback-13, van-kargo dan lori-kargo. [Lori](../.playwright-mcp/codex/057b/pasangan/lori-kargo-naik-6.jpg) dan [basikal berhenti](../.playwright-mcp/codex/057b/pasangan/basikal-berhenti-12.jpg). Studio menggunakan komponen sebenar pada grid dengan input terkawal. Roda dan trafik tidak disimulasikan seperti perjalanan penuh. Siri penerima menggunakan klip jalan dan terima, NPC menggunakan GLB ped-3 sebelum pembakaran atlas. Sudut belakang mengikut jarak asas permainan. Studio bukan rakaman masa nyata.
- Dunia merangkumi rumah, kedai, surau, pokok, lampu dan taman pada 13:00 dan 23:00. [Surau](../.playwright-mcp/codex/057b/pasangan/surau-780.jpg). Kamera DEV tetap pada kedua-dua versi.
- Siri kamera menggunakan kamera susulan permainan sebenar tanpa HUD pada 896×504 di jalan (2, −65), kaki di (2, −69). Master dibaca daripada git archive df42a3c. Lapan keadaan pada 13:00 dan 23:00 meliputi kaki dan tujuh kelas kenderaan. Kapcai turut diuji pada 08:00, 19:30 dan [hujan](../.playwright-mcp/codex/057b/pasangan/kamera-kapcai-110-781.jpg). Log live-asal.log, live-terkini.log dan world-terkini.log. Butiran muka dan kain sukar dilihat daripada kamera ini terutama pada waktu malam. Imej contoh telah diperiksa secara visual. Semakan semua fail ialah semakan nyahkod.

Komit audit 63d0d09, gerak dd197ef, kenderaan 6a25fe1, watak 18467f8, dunia 25a3c03, pembetulan ruang 697fb01 dan penapisan lot 7d25790. Tiada proses pelayan diperlukan untuk membuka galeri setempat.
