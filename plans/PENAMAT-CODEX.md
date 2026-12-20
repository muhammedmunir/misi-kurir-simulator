# Pakej penamat P1–P5

20 Disember 2026 · `codex/055g-polish` · mula `7ca2eb0`. Chromium dan SwiftShader, satu pekerja, tanpa telefon fizikal. Tiada merge atau push.

| Langkah | Komit | Perubahan |
|---|---|---|
| P1 | c97ece2 | Kanopi hujan dengan sembilan gugus dan normal licin, anjung, lebar fasad, aras, balkoni dan bumbung mengikut model. Pintu berengsel dalam kelompok badan dan peralihan 0.8 saat. |
| P2 | e812955 | Dua jalur di x atau z = −140. Dua belas lot hiasan dengan ruang bebas di stesen. |
| P3 | 9bc0ae5 | Menu, pemilih watak, Tetapan, HUD dan panel berkongsi warna hijau dan aksen ambar. Rak berlabel, petak isihan dan troli. |
| P4 | 8382834 | WebAudio melalui satu konteks selepas interaksi. Isipadu utama, muzik dan kesan disimpan secara tempatan. |
| P5a | f5edae3 | Arahan mengosongkan lorong menunggu senarai trafik sebenar. Ujian regresi simpang −40. |
| P5b | 3bf7500 | Kekalkan latar asal kad status HUD dan letakkan stereng terakhir dalam penimbal dinamik. |

## Geometri dan bajet

Kiraan model merangkumi roda dan kaca. Draw call dalam jadual mengira kelompok geometri untuk satu pas warna. Kos seluruh adegan diukur berasingan. Tiada tekstur baharu, penggunaan tambahan 0 MB. Tiada perubahan pelanggar bangunan atau stesen.

| Model | Segi tiga | Draw call |
|---|---:|---|
| Basikal realistik / Mini | 3,800 / 2,656 | 2 / 3 |
| Motor petrol / elektrik | 5,452 / 5,292 | 2 |
| Hatchback / sedan pemain | 5,836 | 3 |
| Van / lori penuh | 5,748 / 5,418 | 3 |
| Panel pintu dengan kaca dan pemegang | 96 termasuk dalam jumlah di atas | 0 tambahan |
| Trafik sedan, teksi, hatchback, SUV, van / delivery | 2,372 / 2,428 | 1 setiap model secara instans |
| Pokok hujan / palma | 396 / 316 | 1 setiap jenis secara instans |
| Rumah d, m, o, r | 1,668 / 1,320 / 1,892 / 1,668 | 1 setiap model secara instans |
| Fasad komersial dan menara | 1,084–3,244 | 1 setiap model secara instans |
| Taman / padang / parkir termasuk pagar | 408 / 516 / 300 | 0 tambahan, digabung dengan tanah |
| Surau / gerai / kedai termasuk pagar | 864 / 1,020 / 1,020 | 0 tambahan, digabung dengan tanah |
| Troli dengan dua parsel / petak dan bibir meja / label rak | 168 / 72 / 384 | 0 tambahan, instans rak dan parsel |

Pokok, kereta parkir dan papan tanda menggunakan kelompok asal. Papan tanda tambahan menggunakan dua segi tiga setiap satu. Bilangan kelompok yang kelihatan boleh berubah mengikut kamera.

## Draw call serah terima dan pam

Urutan setiap baris ialah zon penghantaran 1–9 dan pam. Setiap baris juga menjadi garis dasar langkah berikutnya. Angka ini ialah sampel sesi, bukan maksimum setiap bingkai. Trafik dan kedudukan pejalan kaki berubah antara sesi. Skrip menggunakan `previewHandover` di rumah dan `parkAtPump` dengan motor elektrik. Ukuran P2–P4 membaca sumber setiap komit melalui pemuat Vite tempatan tanpa menukar cabang.

| Versi | Profil | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | Pam |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 7ca2eb0 | Desktop | 57 | 44 | 42 | 46 | 64 | 64 | 47 | 44 | 62 | 70 |
| 7ca2eb0 | Pixel 7 | 31 | 23 | 23 | 26 | 26 | 29 | 25 | 24 | 27 | 57 |
| P1 | Desktop | 61 | 47 | 44 | 48 | 64 | 67 | 51 | 46 | 65 | 69 |
| P1 | Pixel 7 | 31 | 22 | 23 | 26 | 26 | 28 | 25 | 24 | 27 | 56 |
| P2 | Desktop | 59 | 44 | 43 | 46 | 61 | 65 | 49 | 44 | 61 | 71 |
| P2 | Pixel 7 | 30 | 23 | 23 | 26 | 26 | 29 | 25 | 24 | 27 | 57 |
| P3 | Desktop | 62 | 44 | 43 | 46 | 62 | 66 | 48 | 44 | 64 | 69 |
| P3 | Pixel 7 | 31 | 23 | 23 | 27 | 26 | 29 | 26 | 24 | 27 | 56 |
| P4 | Desktop | 61 | 46 | 42 | 48 | 63 | 66 | 48 | 46 | 63 | 70 |
| P4 | Pixel 7 | 31 | 23 | 23 | 26 | 26 | 29 | 25 | 24 | 28 | 57 |
| P5 | Desktop | 63 | 48 | 43 | 49 | 64 | 67 | 49 | 46 | 65 | 68 |
| P5 | Pixel 7 | 31 | 23 | 23 | 27 | 26 | 29 | 25 | 24 | 27 | 56 |

Dalam gate berasingan `render-budget-serah.spec.ts:115`, zon 1–9 mencatat 65/46/44/47/65/67/48/44/66 pada desktop dan 27/21/22/23/25/25/23/22/25 pada Pixel 7. Sampel penghantaran sebenar desktop di zon 6 mencapai 72 draw call.

## Cara menyemak audio

| Bunyi | Langkah |
|---|---|
| Butang | Muat semula halaman. Sebelum input pertama tiada AudioContext. Tekan Tetapan dengan tetikus, sentuhan atau papan kekunci. |
| Muzik | Masuk dunia, turunkan Kesan bunyi ke 0 dan ubah Muzik. Corak lapan nota berulang. |
| Ambien bandar | Tetapkan Muzik ke 0 dan Kesan bunyi melebihi 0. Bandingkan 08:00 dan 23:00. Bunyi trafik latar lebih rendah pada malam hari, kicauan bertukar kepada cengkerik. |
| Hujan | Bandingkan mod hujan hidup dan mati dalam Tetapan. |
| Langkah kaki | Berjalan, berlari dan berhenti. Sela langkah berubah mengikut laju. |
| Basikal | Naik untuk bunyi loceng. Kayuh perlahan kemudian laju untuk mendengar rentak rantai. |
| Motor dan kereta | Pecut dan lepaskan pendikit. Enjin petrol berubah pic dan kelantangan, kereta bernada lebih rendah dan elektrik berdengung. |
| Parsel | Muat parsel ke kargo. Dengar geseran kertas dan nada pendek. |
| Serah terima dan wang | Selesaikan penghantaran. Perubahan status kepada delivered memainkan bunyi serahan dan kenaikan baki memainkan dua nada wang. |
| Isipadu | Ubah ketiga-tiga gelangsar, muat semula dan semak nilai. Matikan Bunyi atau turunkan utama ke 0. Tukar tab untuk menyemak penggantungan konteks. |

Probe Chromium bagi tiga saiz mengesahkan tiada konteks awal, satu konteks selepas input, penciptaan osilator, nilai utama 99% kekal selepas muat semula dan keadaan suspended/running apabila visibilitychange disimulasi. Kualiti audio tidak dinilai melalui pembesar suara fizikal.

## Gate

| Arahan | Keputusan |
|---|---|
| `npx playwright test tests/e2e/ekonomi-skuter.spec.ts --project=pixel-7 --repeat-each=5 --workers=1 --retries=0` | 5 lulus, 0 gagal, 0 langkau |
| `npx tsc --noEmit` | Lulus |
| `npm run typecheck:server` | Lulus |
| `npx biome check src/ server/` | Lulus |
| `npm test` dua kali selepas pembaikan | 1,270 lulus, 0 gagal, 0 langkau setiap kali |
| `npx --yes knip@6.44.1` | Kod 1. Garis dasar 2/1/11/5/12 kekal. |
| `npx playwright test --project=desktop-chrome --workers=1 --retries=0` | 109 lulus, 0 gagal, 17 langkau |
| `npx playwright test --project=pixel-7 --workers=1 --retries=0` | 94 lulus, 0 gagal, 32 langkau |
| `$env:VITE_BASE_PATH='/misi-kurir-simulator/'` diikuti `npm run build` | Lulus |
| `npx playwright test --config=.playwright-mcp/produksi-051.config.ts` diikuti `Remove-Item Env:VITE_BASE_PATH` | Desktop dan Pixel 7 masing-masing 1 lulus, 0 gagal, 0 langkau |
| `npm run test:online-tempatan` | Desktop 11 lulus, 0 gagal, 0 langkau |

### Kegagalan awal

- `tests/e2e/ekonomi-skuter.spec.ts:118` gagal dalam 055G. Arahan clearLane boleh mendahului pemuatan trafik. Dengan taxi.glb dilambatkan, renderer sudah melaporkan 21 draw call dan senarai trafik masih kosong. Selepas model siap, 8 pelanggar muncul sebelum pembaikan dan 0 selepasnya. Ujian unit menghasilkan semula z = −40 − 3 − 0.9 − 0.7 = −44.6.
- Dua larian unit awal masing-masing 1,265 lulus, 5 gagal. `src/__contract__/011-pencahayaan.test.ts:39` memerlukan latar kad status asal. `src/components/3d/vehicle-geometry.test.ts:49` memeriksa putaran stereng melalui bucu terakhir untuk empat model. Kedua-duanya diperbetulkan dalam kod aplikasi.
- Desktop awal 105 lulus, 4 gagal, 17 langkau. `tests/contract/e2e/pejalan-kaki.spec.ts:106` dan `tests/contract/e2e/simpanan-baru.spec.ts:118,138,155`. Selepas suntingan semasa Vite hidup, komponen mengimport gamestate.ts dengan parameter masa manakala ujian mengimport URL tanpa parameter. Jam kekal 08:24 selepas percubaan menetapkan 23:00. Empat kes lulus dengan pelayan baharu, tanpa suntingan kontrak atau had.

## Bukti dan batas semakan

Gambar tempatan berada dalam `.playwright-mcp/codex/penamat-P1/` hingga `penamat-P5/`. Nama bermula dengan sebelum atau selepas, pada 1280×720, 412×915 dan 823×309. Skrip dan log tempatan dikecualikan oleh Git. P1 turut mempunyai 36 sampel 800×500, pada 0.24, 0.40 dan 0.56 saat untuk dua watak, tiga kenderaan dan dua arah peralihan. Semakan visual sampel tidak menjamin semua sendi bebas tindihan di setiap bingkai atau sudut kamera. Semakan kawalan tiga saiz meliputi menu, Tetapan, watak, HUD dan isihan, ditambah ujian panel sedia ada. Tiada audit semua kombinasi teks dinamik atau saiz fon. Lot tambahan bersifat hiasan dan boleh dilalui. Prestasi telefon fizikal belum diukur.
