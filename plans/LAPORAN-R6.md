# Laporan R6: kawasan industri, stesen, pinggir bandar, dan tiga aduan pemilik

2026-12-22 · Cabang `r6-industri` · Menunggu semakan pemilik

Buka: `npm run dev`, kemudian http://localhost:5173/?rupa=baharu

Tiada muat turun baharu.

## Aduan pemilik

| Aduan | Punca | Sekarang |
|---|---|---|
| Bawah lutut pelik semasa berlari | Betis tidak dilipat cukup semasa kaki dibawa ke hadapan, dan tapak tidak rata semasa memijak | Lutut, betis dan tapak mengikut lengkung sendi pelari sebenar. Ujian kontrak menjaga hadnya |
| Masih ada lag | Setiap shader yang disediakan lewat membekukan gambar kira-kira 0.2 saat. Pengawal mutu juga membaca masa bingkai dengan salah | 166 shader disediakan di sebalik skrin muat, **0 semasa bermain**. Berlari 20 saat: tiada bingkai melebihi 50 ms pada kedua-dua GPU |
| Watak makin kabur | Dunia dilukis kecil untuk mengejar FPS, kemudian dibesarkan dengan cara yang mengaburkan | Pembesaran FSR dengan penajaman. Lebih tajam pada 70 FPS berbanding dahulu pada 50 FPS (AMD) |

## Apa yang dibina

| Tempat | Sekarang |
|---|---|
| Kilang Papan Jaya | Bumbung gigi gergaji, siklon habuk, longgokan kayu |
| Gudang Sejuk Timur | Dinding panel putih, dok bergetah, pemeluwap |
| Kilang Tekstil Seri Murni | Bata, cerobong, menara air |
| Pusat Industri Timur, pagar, kontena, forklift, palet | Baharu |
| Stesen minyak | Kanopi, pam, kedai serbaneka berisi |
| Stesen cas dan tukar bateri | Pengecas, panel suria, kabinet lapan slot |
| 12 lot pinggir bandar | Gerai makan, kedai kampung, surau, taman permainan, padang, tempat letak kereta |
| Perabot halaman | Kontena, gol dan batas kini pejal, jadi kurier tidak menembusinya |

Dibaiki selepas dilihat pada waktu siang, senja dan malam: rumput tumbuh di atas jalan penghubung industri, papan surau terlindung di belakang tiang, papan lama terapung di hadapan gerai, asap gerai berbentuk keping, jalur pada langit malam, dan separuh daun pokok jauh tidak dilukis.

## Hasil

1920×1080, komputer riba pemilik. R5 dan R6 diukur berselang-seli, dua kali setiap satu.

| Laluan | AMD terbina: R5 | AMD terbina: R6 | RTX 3060: R5 | RTX 3060: R6 |
|---|---|---|---|---|
| Berlari | 66 dan 60 | 60 dan 59 | 82 dan 83 | 90 dan 92 |
| Di jalan | 81 dan 81 | 69 dan 70 | 83 dan 87 | 94 dan 92 |
| Pusat bandar | 80 dan 76 | 71 dan 75 | 93 dan 102 | 104 dan 103 |
| Bangunan tinggi | 63 dan 67 | 59 dan 59 | 88 dan 97 | 99 dan 101 |

| Perkara | R5 | R6 |
|---|---|---|
| Buka halaman hingga dunia siap | 7.5 hingga 8.3 s | 7.1 hingga 7.7 s |
| Bingkai paling lambat | sehingga 138 ms | 24 hingga 42 ms |

Hujan, 7 saat setiap keadaan:

| | Siang kering | Siang hujan | Malam kering | Malam hujan |
|---|---|---|---|---|
| AMD terbina | 65 | 56 | 71 | 71 |
| RTX 3060 | 115 | 87 | 94 | 95 |

| Kriteria | Keputusan |
|---|---|
| Kontrak lulus, ujian lama tidak diubah | dicapai |
| Setiap jenis tempat siang, senja dan malam, tiga pusingan baiki | **sebahagian**: dok, Gudang Sejuk Timur dan stesen cas dirakam siang dan senja, bukan malam |
| Palet dengan lori, minyak, cas, tukar bateri | dicapai pada GPU sebenar dalam rupa baharu |
| FPS tidak lebih rendah daripada R5 | RTX dicapai. **AMD tidak dicapai: 1 hingga 15% lebih rendah**, kerana gambar dilukis lebih tajam. Sentakannya jauh lebih kecil |
| Masa muat | dicapai |

## Gate

| Semakan | Keputusan |
|---|---|
| `npx tsc --noEmit`, Biome, `npm run typecheck:server` | bersih |
| Ujian unit dan kontrak | 1,490 lulus |
| Playwright desktop, rupa lama | 110 lulus, 17 dilangkau, 0 gagal |
| Playwright Pixel 7, rupa lama | 95 lulus, 32 dilangkau, 0 gagal |
| Online tempatan | 11 lulus, 0 gagal |
| Permainan dalam rupa baharu, RTX 3060 | 38 ujian: 30 lulus, 5 dilangkau, 3 gagal kemudian lulus |
| Knip | tidak dapat dijalankan: `Cannot find native binding` |

Tiga kegagalan dalam rupa baharu ialah masa ujian. `ekonomi-skuter` dan `kamera-udara` bermula sebelum permainan sedia, kerana dunia sudah kelihatan di belakang menu. `serahan-alamat-sama` menekan `E` semasa kurier masih meletak kotak. Selepas salinan ujian itu menunggu, ketiga-tiganya lulus. Ujian dalam repo tidak diubah.

## Yang masih lemah

- Pengedar kenderaan ialah halaman dalam panel gudang. Ia tiada bangunan di dunia.
- Kilang tidak boleh dimasuki.

Gambar dalam `gambar-r6/`: `kilang-papan`, `gudang-sejuk`, `kilang-tekstil`, `stesen-minyak`, `surau`, `gerai`, `kedai-lot`, `industri-malam`, `hujan-malam`.
