# Laporan R3: kurier, orang dan animasi

2026-12-22 · Cabang `r3-watak-animasi` · Menunggu semakan pemilik

Buka: `npm run dev`, kemudian http://localhost:5173/?rupa=baharu

Tanpa `?rupa=baharu`, watak kekal seperti sebelum ini.

## Hasil

| Perkara | Sasaran | Diukur (1920×1080, RTX 3060 Laptop) |
|---|---|---|
| Kaki menggelongsor, berjalan 1.46 m/s | ≤ 2 cm | 0.11 dan 0.27 cm dalam dua ukuran |
| Kaki menggelongsor, berlari 4.5 m/s | ≤ 2 cm | 0.00 cm, tapak dikunci sepanjang pijakan |
| Berlari 4.5 m/s dengan orang di jalan | purata ≥ 60 FPS, 95% bingkai ≤ 20 ms | 87 FPS, 95% ≤ 16.6 ms |
| Menunggang kapcai | sama | 74 FPS, 95% ≤ 16.7 ms, paling lambat 60 ms (sekali) |
| Memandu lori | sama | 90 FPS, 95% ≤ 16.7 ms |
| Muat turun sebelum bermain (binaan produksi) | ≤ 30 MB | 21.5 dan 22.4 MB (R2: 16.2 MB) |
| Sedia dimainkan (binaan produksi, setempat) | ≤ 6 s | 5.9 dan 6.1 s. Tepat pada had |

## Gate

| Semakan | Keputusan |
|---|---|
| `npx tsc --noEmit`, Biome `src` | bersih |
| Ujian unit dan kontrak | 1,335 lulus |
| Playwright desktop, rupa lama | 110 lulus, 17 dilangkau, 0 gagal |
| Playwright Pixel 7, rupa lama | 95 lulus, selebihnya dilangkau, 0 gagal |
| Online tempatan | 11 lulus |

Playwright menguji rupa lama sahaja, kerana SwiftShader tidak mampu melukis rupa baharu. Rupa baharu diuji dengan bermain pada GPU sebenar: berjalan, berlari, membawa kotak, basikal, kapcai, hatchback, lori, dan serah terima di rumah, klinik, bengkel dan kedai (COD, pelanggan menolak, pelanggan tiada), serta pekerja yang menunggu kotak pukal.

Knip masih tidak dapat dijalankan (Smart App Control menyekat komponennya).

## Apa yang berubah

- **Kurier:** lelaki dan perempuan daripada Rocketbox. Tiga warna seragam Pelan 052 kekal, dan simpanan lama terus berfungsi kerana nilai yang disimpan tidak berubah.
- **Gerakan:** kelajuan klip mengikut jarak sebenar yang dilalui. Tapak yang memijak dikunci pada tanah. Mula, berhenti dan berpusing mempunyai langkah sendiri. Badan condong ketika memecut dan membelok, kepala menoleh, mata berkelip.
- **Berlari:** disasarkan semula daripada klip Quaternius yang sudah ada. Hasilnya tidak kaku, jadi tiada muat turun klip baharu diperlukan.
- **Kenderaan:** tapak tangan menggenggam hendal dengan jari melengkung, topi keledar dipakai semasa menunggang, pemandu memegang stereng.
- **Bungkusan:** dua tangan memegang sisi kotak. Lengan bertukar pose beransur, tidak melompat.
- **Orang di jalan:** 24 orang daripada 15 rupa, termasuk wanita bertudung. Mereka berjalan, duduk menggunakan telefon, bersembang, dan memandang pemain yang dekat.
- **Serah terima:** kurier mengetuk, penerima keluar dari pintu, mereka bercakap, kotak berpindah dari tangan ke tangan, kurier melambai, penerima masuk semula membawa kotak. Penerima mengikut premis: penghuni, tukang masak, doktor, pekerja bertopi keselamatan. Pelanggan COD menghulurkan wang.
- **Kamera serah terima** menunggu sehingga babak itu selesai, atau terus kembali apabila pemain bergerak.

## Pepijat lama yang dibaiki

**Bangunan hilang.** Kedai Runcit Mak Minah dan Pasar Mini Pak Din tinggal papan tanda terapung dalam rupa baharu. Apabila React memasang semula kesan paparan semasa bangunan di luar pandangan, senarai bangunan yang sudah dipendekkan disangka senarai penuh. Kod ini dikongsi dengan rupa lama, jadi ia mungkin punca "rumah hilang" yang pernah dilaporkan. Ujian regresi ditambah.

## Yang masih lemah

- Di rumah berpagar, penerima muncul di hadapan pagar, bukan membuka pagar. Pagar itu sebahagian daripada model rumah lama (R6).
- Kurier mengetuk di tempat ia berdiri. Jika pemain jauh dari pintu, ia kelihatan seperti memberi salam dari jauh.
- Penunggang pemain lain dalam mod online masih model lama kerana ia bercantum dengan kenderaan (R4). Pemain online yang berjalan sudah baharu.
- Klip lari lelaki dan perempuan berasal daripada sumber yang sama, jadi gayanya serupa.
- Pada kotak pukal, jari kurier belum rapat sepenuhnya pada permukaan kotak.
- Kereta, bangunan dan guni bungkusan masih bentuk lama (R4 hingga R6).

Gambar dalam `gambar-r3/`: `jalan`, `langkah-kurier`, `orang-awam`, `serah-terima`, `naik-kenderaan`, `menunggang`, `bawa-kotak`.
