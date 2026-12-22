# Laporan pakej UI: skrin muat, menu, HUD, peta, panel dan cara membawa barang

2026-12-22 · Cabang `ui-moden` · Menunggu semakan pemilik

Buka: `npm run dev`, kemudian http://localhost:5173/?rupa=baharu

UI baharu juga dipakai tanpa `?rupa=baharu`. Dunia hidup di belakang menu, gambar kenderaan dan gerakan meletak parsel hanya ada dalam rupa baharu.

## Maklum balas pemilik semasa pakej ini

| Aduan | Punca | Sekarang |
|---|---|---|
| Lutut kadang-kadang pelik | Klip berjalan memusing lutut sehingga 109° dari hadapan pada sesetengah bingkai | Semasa bermain, termasuk membelok dan berhenti, lutut kekal antara −16° dan 33° dari hadapan. 99% bingkai di bawah 22° |
| Paha rapat semasa berlari | Jarak antara lutut hanya 13 hingga 15 cm | 24 hingga 25 cm, tapak kaki 20 cm. Lelaki dan perempuan |
| Angkat barang pelik | Kotak terapung jauh di hadapan badan, dan dua kotak menutup dada | Kotak dipegang rapat ke perut, siku di sisi badan |
| Letak kotak ke basikal atau motor pelik | Kotak 42 cm tidak muat dalam peti 42 cm, jadi ia terus hilang apabila `E` ditekan | Lihat jawapan di bawah |
| Satu alamat perlu dua kali angkut | Parsel diambil dan diserahkan satu demi satu | Satu tekan mengambil semua parsel alamat itu. Satu bukti, satu jumlah COD, satu serahan. Penerima mengambil semua kotak sekali gus |

**Kotak untuk basikal dan motor.** Apabila kenderaan aktif ialah basikal atau motor, kotak parsel dikecilkan 26% supaya benar-benar muat dalam peti. Kurier melangkah ke sisi peti, tudung terbuka, kotak dimasukkan dengan tangan, kemudian tudung ditutup. Mengambil kotak ialah gerakan yang sama secara terbalik. Kereta, van dan lori tidak berubah. Kotak pukal masih diangkat satu demi satu kerana ia terlalu besar.

## Apa yang berubah pada UI

| Bahagian | Dahulu | Sekarang |
|---|---|---|
| Skrin muat | Teks pada latar gelap | Menu muncul terus dengan gambar bandar, dunia dimuat di belakangnya, peratus tidak berundur |
| Menu | Logo dan senarai butang | Kurier berdiri di sebelah basikalnya di bandar sebenar. Menekan Mula Misi mengayun kamera terus ke dalam permainan |
| Permainan Baru | Borang | Watak dan warna seragam berubah pada kurier sebenar di sebelah borang |
| HUD | Panel berbingkai dan emoji | Papan tanda jalan hijau menunjukkan belokan dan jarak. Penunjuk laju, tenaga dan tugas lebih kecil. Emoji diganti ikon buatan sendiri |
| Peta | Petak ringkas | Peta mini dan peta penuh daripada data bandar yang sama: jalan, bangunan, laluan ikut jalan, zum dan gerak |
| Gudang, Pengedar, Serah Terima, Ringkasan, Kerjaya, Lobi, Tetapan | Gaya berlainan | Satu bahasa reka bentuk. Pengedar menunjukkan gambar kenderaan |
| Tetapan | Saiz Font, Mod Buta Warna, Kontras Tinggi dan Reset tidak melakukan apa-apa | Semuanya berfungsi |
| Papan kekunci | `Esc` hanya menutup beberapa panel | `Esc` menutup setiap skrin menu, peta, profil, gudang dan serah terima |

## Hasil

1920×1080, komputer riba pemilik.

| Perkara | Sasaran | RTX 3060 (Brave) | AMD terbina (Chrome) |
|---|---|---|---|
| Berlari, orang di jalan | ≥ R4 | 84 (R4: 80) | **57 hingga 63 (R4: 67)** |
| Menunggang kapcai | ≥ R4 | 93 (R4: 73) | **61 hingga 64 (R4: 69)** |
| Memandu lori | ≥ R4 | 89 (R4: 68) | **55 hingga 58 (R4: 66)** |
| 95% bingkai | ≤ 20 ms | ≤ 16.7 ms, paling lambat 97 ms | 19.9 hingga 20.1 ms, paling lambat 83 ms |
| Buka halaman hingga dunia siap | ≤ 6 s | **6.2 hingga 7.0 s** (pagi: 5.9 hingga 6.8 s) | **5.8 hingga 6.7 s** |
| Menu boleh ditekan | | 0.2 hingga 1.2 s | 0.4 hingga 1.1 s |
| Mula Misi hingga boleh bermain | ≤ 1 s | 0.13 hingga 0.16 s | 0.14 hingga 0.27 s |

Dua sasaran tidak dicapai dengan pasti:

- **AMD lebih perlahan daripada ukuran R4.** Saya bina versi sebelum perubahan hari ini dan mengukurnya berselang-seli dengan versi sekarang. Berlari: 61 lawan 59 FPS, kira-kira 3%. Versi lama itu sendiri mencatat 71 FPS lebih awal hari ini. Jadi kebanyakan kejatuhan datang daripada keadaan GPU, dan puncanya belum dikenal pasti.
- **Masa muat berada di sekitar 6 s**, kadang-kadang melebihinya. Pemain tidak lagi menunggu di skrin gelap, kerana menu sudah boleh digunakan.

## Gate

| Semakan | Keputusan |
|---|---|
| `npx tsc --noEmit`, Biome `src` dan `sudut` | bersih |
| Ujian unit dan kontrak | 1,374 lulus |
| Playwright desktop, rupa lama | 106 lulus, 17 dilangkau, 4 gagal. Keempat-empat lulus apabila dijalankan semula |
| Playwright Pixel 7, rupa lama | 91 lulus, 32 dilangkau, 4 gagal. Keempat-empat lulus apabila dijalankan semula |
| Online tempatan | 11 lulus, 0 gagal |
| Papan kekunci sahaja, menu hingga serah terima | 13 daripada 13 langkah, setiap fokus kelihatan |
| Audit 7 saiz skrin (320×568 hingga 1920×1080) | bersih: tiada limpahan, kontras ≥ 4.5:1, sasaran ≥ 44 px, setiap kawalan bernama |
| Knip | tidak dapat dijalankan: `Cannot find native binding` (oxc-parser), sama seperti R4 |

Kegagalan dalam larian penuh dan tindakannya. Larian penuh tidak diulang selepas pembaikan; ujian yang gagal dan ujian panel sahaja dijalankan semula.

| Ujian | Punca | Tindakan |
|---|---|---|
| Permainan Baru (desktop) | **Pepijat pakej ini.** Satu `Esc` menutup dialog "Ganti permainan lama?" dan borang di belakangnya | Dibaiki, dan ujian unit ditambah |
| Kapcai dan Bengkel (telefon) | **Pepijat pakej ini.** Butang pengedar tersembunyi di bawah kepala panel gudang apabila telefon dipusing | Dibaiki |
| Misi COD dan Mini Characters (desktop) | Ujian menjangka dua serahan bagi satu alamat | Ujian ditulis semula untuk satu lawatan. Jumlah wang yang dijangka sama |
| Ekonomi skuter (telefon) | Naik motor mengambil 8 hingga 9 saat dalam pelukis perisian. Kod R4 gagal dengan cara yang sama hari ini | Masa menunggu ditambah dari 5 s ke 20 s. Nilai yang dijangka sama |
| HUD landskap (telefon) | Lulus dalam larian penuh, kemudian gagal dalam ulangan ujian panel: naik basikal melebihi had 10 s. Kod R4 juga gagal dua kali daripada dua pada masa itu | Masa menunggu ditambah ke 25 s. Ukuran HUD yang dijangka sama |
| Kapcai (desktop) | Permainan berjalan lebih perlahan daripada masa sebenar. **Punca tidak terbukti** | Lulus bersendirian. Kod sekarang tidak lebih perlahan daripada R4 dalam ujian berselang-seli (2.3 hingga 2.6 lawan 2.2 FPS) |
| Watak pemain lain (telefon) | Tiada bacaan diterima, semasa saya merakam gambar R5 pada komputer yang sama | Lulus bersendirian: 28 lukisan, had 80 |

Playwright menguji rupa lama sahaja, kerana SwiftShader tidak mampu melukis rupa baharu. Rupa baharu diperiksa dengan bermain pada GPU sebenar dan melihat filem bingkai demi bingkai.

Kontrak yang dipinda dan sebabnya disenaraikan dalam [UI-moden.md](UI-moden.md). Kontrak baharu: `UI-satu-trip.test.ts` dan `UI-gerakan.test.ts`.

## Yang masih lemah

- Tindanan tiga kotak lebih tinggi daripada peti. Kotak yang sudah melepasi dasar peti disembunyikan, jadi peti kelihatan memuatkan lebih daripada saiznya.
- Fon Barlow dimuat daripada Google Fonts. Tanpa internet, fon sistem digunakan.
- Bangunan masih rupa lama (R5 dan R6).
- Kasut kurier masih terlalu putih.
- Penerima masih muncul di hadapan pagar, dan kurier mengetuk di tempat ia berdiri.

## Delivery Gate antislop

Design Read dan dial (ENERGY 2, RHYTHM 2, MOTION 2) diisytiharkan dalam [UI-moden.md](UI-moden.md) sebelum pembinaan.

| Semakan | Keputusan | Bukti |
|---|---|---|
| R-02 teks | PASS | Carian `—` dalam teks UI `src`: kosong |
| R-03, R-25 susun atur dan kontras | PASS | Audit 7 saiz skrin: tiada limpahan, kontras ≥ 4.5:1, sasaran ≥ 44 px |
| R-17, R-18, R-36, R-38 kejujuran | PASS | Setiap nombor datang daripada keadaan permainan. Tiada testimoni atau statistik |
| R-24, R-26 kawalan | PASS | Empat tetapan yang dahulu kosong kini berfungsi |
| R-27 keadaan | PASS | Muat, kosong dan ralat ada pada simpanan, gudang dan lobi |
| R-32, R-39 papan kekunci dan nama | PASS | 13 daripada 13 langkah tanpa tetikus. `Esc` menutup setiap skrin |
| R-34 tema | tidak berkenaan | Satu tema sahaja |
| R-35 dijalankan | PASS | Dimainkan pada GPU sebenar dan melalui Playwright |
| R-40 prestasi | PASS | Setiap angka diukur. Tiada skor Lighthouse dilaporkan |
| R-01, R-06, R-10, R-13 hiasan | PASS | Hijau papan lebuh raya, fon Barlow yang menyerupai huruf papan jalan, tiada kaca atau cahaya |
| Blok 3 identiti | PASS | Papan tanda jalan menjadi motif pada HUD, menu dan peta. Satu aksen kuning |

## Di mana kita sekarang

| Pakej | Keadaan |
|---|---|
| R1 sudut jalan, R2 dunia, R3 orang, R4 kenderaan | diterima |
| **UI** | **siap, menunggu semakan** |
| R5 bangunan pusat bandar dan gudang | sedang dibina di cabang `r5-bangunan` semasa ujian ini berjalan |
| R6 baki bandar dan industri | belum |
| Online kekal | belum |
| R7 malam, hujan, dunia hidup | belum |
| R8 mutu mengikut peranti dan terbit | belum |

Gambar dalam `gambar-ui/`. Dahulu di kiri atau atas, sekarang di kanan atau bawah: `menu`, `permainan-baru`, `hud`, `gudang`, `serah-terima`, `lari`. Sekarang sahaja: `peta`, `letak-peti-basikal`, `ambil-peti-kapcai`, `serah-dua-parsel`, `belok-lari-berhenti`.
