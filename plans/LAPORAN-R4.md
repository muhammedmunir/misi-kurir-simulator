# Laporan R4: kenderaan

2026-12-22 · Cabang `r4-kenderaan` · Menunggu semakan pemilik

Buka: `npm run dev`, kemudian http://localhost:5173/?rupa=baharu

Tanpa `?rupa=baharu`, kenderaan kekal seperti sebelum ini.

## Aduan pemilik semasa R4

| Aduan | Punca | Sekarang |
|---|---|---|
| Kaki pelik semasa naik basikal | Kaki dihayun tinggi ke belakang, melepasi pelana dan bakul | Kaki melangkah melalui bingkai rendah, lutut naik di hadapan, kemudian tapak turun di sisi sebelah. Kapcai dan skuter sama. Motor sport masih dilangkah dari atas pelana |
| Kotak basikal jadi bakul | Bakul itu sebahagian daripada model asal | Bakul dibuang. Basikal membawa kotak "MISI KURIR" yang sama seperti motor, termasuk basikal pemain dalam talian |
| Lag banyak | Komputer ini ada dua GPU. Chrome memakai AMD terbina, bukan RTX. Semua ukuran R1 hingga R3 dibuat pada RTX sahaja | Kualiti turun atau naik sendiri mengikut kelajuan sebenar, dalam empat tahap |
| Hujan lag teruk | Lampu kenderaan dipasang ketika hujan. Three.js menyusun semula semua shader dan permainan beku 13 hingga 15.6 saat | Lampu sentiasa ada dan hanya ditutup. Bingkai paling lambat ketika hujan mula: 74 ms (RTX), 147 ms (AMD) |
| Cara berjalan dan berlari pelik | Klip lari membuka siku 25° hingga 54° ke sisi. Lengan ketika berjalan tidak berayun ke hadapan. Apabila laju bertukar, tapak tertinggal sehingga 34 cm dan badan ditarik turun 10 cm | Siku lari 12° hingga 20° dan mengayun di sisi badan. Lengan jalan berayun ke hadapan dan ke belakang. Badan tidak lagi melutut (0 cm). Lelaki dan perempuan |
| Watak, seragam dan cuaca boleh ditukar di Tetapan | Tiga pilihan itu memang dibuka di situ | Dibuang. Watak dan seragam dipilih sekali dalam Permainan Baru. Dalam mod online, pilihan terkunci selepas masuk bilik pertama, dan pelayan bilik menolak pertukaran. Cuaca mengikut jam permainan |

## Hasil

1920×1080, komputer riba pemilik.

| Perkara | Sasaran | RTX 3060 (Brave) | AMD terbina (Chrome) |
|---|---|---|---|
| Berlari, orang di jalan | purata ≥ 60 FPS | 80 | 67 (dahulu 22 hingga 29) |
| Menunggang kapcai | ≥ 60 | 73 | 69 |
| Memandu lori | ≥ 60 | 68 | 66 |
| Berdiri, cerah / hujan / senja | ≥ 60 | 107 hingga 131 / 114 / 133 | 60 hingga 72 / 64 / 69 |
| 95% bingkai (berlari, kapcai, lori) | ≤ 20 ms | ≤ 16.7 ms, paling lambat 63 ms (sekali) | ≤ 16.8 ms, paling lambat 63 ms (sekali) |
| Muat turun sebelum bermain | ≤ 30 MB | 25.6 hingga 28.8 MB | sama |
| Sedia dimainkan (binaan produksi, setempat) | ≤ 6 s | **6.4 hingga 7.4 s, tidak capai** (R3: 5.8 hingga 6.5 s dalam ujian yang sama) | tidak diukur |

Pada AMD, setiap tahap kualiti memberi 25, 34, 49 dan 72 FPS. Permainan bermula pada tahap kedua terendah dan melaraskan diri. Gambarnya lebih lembut daripada RTX. Untuk rupa penuh dalam Chrome, pilih GPU berprestasi tinggi untuk Chrome di Windows Settings > Display > Graphics. Itu tetapan komputer, jadi saya tidak mengubahnya.

Dalam satu ukuran pada AMD, bingkai menjadi 80 hingga 90 ms selama kira-kira satu saat selepas hujan berhenti. Puncanya belum dikenal pasti.

## Gate

| Semakan | Keputusan |
|---|---|
| `npx tsc --noEmit`, Biome `src` dan `sudut` | bersih |
| Ujian unit dan kontrak | 1,352 lulus |
| Playwright desktop, rupa lama | 110 lulus, 17 dilangkau, 0 gagal |
| Playwright Pixel 7, rupa lama | 95 lulus, 32 dilangkau, 0 gagal |
| Online tempatan | 11 lulus |
| Knip | tidak dapat dijalankan: `Cannot find native binding` (oxc-parser), sama seperti R3 |

Playwright menguji rupa lama sahaja, kerana SwiftShader tidak mampu melukis rupa baharu. Rupa baharu diperiksa dengan bermain pada GPU sebenar dan melihat gambar bingkai demi bingkai.

## Apa yang berubah

- **11 kenderaan** mempunyai model baharu: basikal, empat motor petrol, dua motor elektrik, hatchback, sedan, van dan lori. Cat berkilat, kaca lut sinar dengan kabin, plat rekaan `MKS`, kotoran di bawah badan.
- **Roda** berpusing dan membelok pada semua kenderaan, termasuk trafik. Badan menunduk ketika brek dan condong ketika membelok.
- **Lampu** depan, brek dan isyarat menyala. Lampu depan menerangi jalan pada waktu malam dan hujan.
- **Naik dan turun:** pintu kereta dan lori terbuka pada engsel, kurier masuk dan memegang stereng. Pada motor yang diukur, jarak tangan dengan hendal 0.0 cm.
- **Kayuhan:** apabila basikal berhenti, kaki kiri di tanah dan pedal kanan berada di hadapan, sedia ditekan.
- **Trafik, kereta parkir dan pemain dalam talian** memakai model yang sama.
- **Skrin gelap semasa memuat** kini menunggu kenderaan dan kurier siap. Gangguan selepas permainan dibuka turun daripada 1,297 ms kepada paling lama 130 ms.
- Pelanggar, laju, minyak, muatan dan kedudukan turun tidak berubah. Kontrak baharu `R4-kenderaan.test.ts` menjaganya.

## Yang masih lemah

- Masa sedia 6.4 hingga 7.4 s, melebihi had 6 s. Dibaiki bersama skrin muat (lihat cadangan).
- Tayar belakang e-moto prestasi mempunyai satu jalur daripada ekor model asal.
- Kasut kurier terlalu putih.
- Dari dekat, cat kereta kelihatan sedikit beralun kerana bentuk model asal.
- Bangunan masih rupa lama. Sekarang ia paling ketara kerana semua yang lain sudah berubah (R5 dan R6).
- Kelemahan R3 yang tinggal: penerima muncul di hadapan pagar, kurier mengetuk di tempat ia berdiri.

## Mod online: keadaan sebenar

Disemak dalam kod pada 2026-12-22.

| Soalan | Jawapan sekarang |
|---|---|
| Berapa orang dalam satu bilik | 8. Bilik persendirian dengan kod 6 aksara. Tiada bandar awam yang semua orang kongsi |
| Berapa bilik serentak | Tiada had bilik, tetapi semua bilik berkongsi kuota percuma Cloudflare: 100,000 permintaan sehari. Satu bilik penuh 8 orang boleh bermain kira-kira 14 jam sehari, dua bilik kira-kira 7 jam |
| Siapa memegang wang dan parsel | Pelayan. Parsel yang diambil seorang pemain hilang daripada senarai pemain lain. Lompatan kedudukan ditolak |
| Internet putus | Tempat dan parsel disimpan 60 saat untuk menyambung semula |

Yang akan nampak tidak betul jika dibuka kepada orang ramai sekarang:

1. **Jam dan cuaca tidak dikongsi.** Setiap pemain bermula pada jam sendiri. Seorang boleh melihat hujan sedangkan kawannya di sebelah melihat cerah.
2. **Trafik dan pejalan kaki tidak dikongsi.** Kereta yang dilihat seorang pemain tidak wujud pada skrin pemain lain.
3. **Kemajuan tidak kekal.** Wang dan XP online dipadam 24 jam selepas bilik kosong, dan tidak bercampur dengan permainan solo.
4. **Tiada akaun.** Identiti disimpan dalam pelayar. Jika data pelayar dipadam, pemain menjadi orang baharu dan boleh memilih watak semula. Kunci watak yang benar-benar kekal memerlukan akaun.
5. **Semua kenderaan percuma** dalam mod online, jadi tiada sebab untuk mengumpul wang.

Pelayan bilik perlu dideploy semula oleh pemilik (`wrangler deploy`) sebelum kunci watak di pelayan berkuat kuasa. Permainan masih serasi dengan pelayan lama.

## Di mana kita sekarang

| Pakej | Keadaan |
|---|---|
| R1 sudut jalan, R2 dunia, R3 orang | diterima |
| **R4 kenderaan** | **siap, menunggu semakan** |
| UI (cadangan baharu) | belum ada dalam pelan |
| Online kekal (cadangan baharu) | belum ada dalam pelan |
| R5 bangunan pusat bandar dan gudang | belum |
| R6 baki bandar dan industri | belum |
| R7 malam, hujan, dunia hidup | belum |
| R8 mutu mengikut peranti dan terbit | kualiti automatik sudah dibuat awal dalam R4 |

## Cadangan: pakej UI sebelum R5

Tiada pakej yang meliputi skrin muat, menu dan peta. Saya cadangkan satu pakej UI terus selepas R4, kerana itulah perkara pertama yang dilihat pemain, dan ia tidak perlu muat turun aset baharu.

1. **Skrin muat:** sekarang hanya teks pada latar gelap. Ganti dengan pemandangan bandar yang sebenar, kemajuan yang jujur, dan masa sedia dikurangkan ke bawah 6 s.
2. **Menu utama:** sekarang logo dan senarai butang. Ganti dengan dunia hidup di belakang menu, kurier berdiri di sebelah kenderaan yang dipilih, dan kamera bergerak terus masuk ke permainan apabila Teruskan ditekan.
3. **HUD:** panel gelap berbingkai diganti dengan paparan yang lebih ringan dan menutup lebih sedikit skrin. Ikon yang sama gaya menggantikan emoji.
4. **Peta:** peta mini dan peta penuh menunjukkan jalan, bangunan, destinasi dan laluan, boleh digerakkan dan dizum.
5. **Panel:** pesanan, bengkel, kedai kenderaan, telefon dan tetapan memakai satu bahasa reka bentuk, dengan peralihan yang lancar.

## Cadangan: pakej Online selepas R6

Dibuat selepas bandar siap, supaya tidak dibuat dua kali.

1. Jam, cuaca dan trafik dikira daripada masa pelayan, jadi semua orang melihat perkara yang sama.
2. Akaun dan simpanan online yang kekal: watak, wang, kenderaan dan tahap.
3. Satu bandar awam yang boleh terus dimasuki, selain bilik berkod untuk kawan.
4. Bilik 20 hingga 30 orang. Ini memerlukan pelan Cloudflare berbayar (USD5 sebulan mengikut Pelan 045) dan ujian beban sebelum dibuka.

Gambar dalam `gambar-r4/`: `jalan-lari`, `naik-basikal`, `naik-kapcai-skuter`, `sedan-lori`, `pemain-talian`, `trafik-parkir`, `kualiti-automatik`, `hujan`.
