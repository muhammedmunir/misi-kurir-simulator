# Audit visual 053 selepas cdaec8c

Bukti tempatan dalam `.playwright-mcp/codex/`. Setiap nama fail di bawah relatif kepada folder itu. Saiz ialah viewport CSS 1280×720, 412×915 dan 823×309. Chromium SwiftShader dengan profil desktop dan Pixel 7. API dev menyediakan wang, lokasi, jam dan muatan. Interaksi melalui papan kekunci dan butang. Bacaan satu bingkai tidak mengukur kelancaran Redmi 9.

| Keutamaan | Kesan dan bukti | Cadangan |
|---|---|---|
| 1 | Bajet 80 terlepas dalam landskap Pixel 7. Sampel awal 85 siang, 86 malam di pam, 81 malam di jalan. `pam-823x309.png`, `pam-malam-823x309.png`, `malam-823x309.png` | Ukur objek yang dilukis dalam sudut lebar. Gabungkan geometri statik dan singkir butiran jauh yang tidak terbaca. Uji semula perjalanan dan serah terima. |
| 2 | Watak kurier, penerima dan pejalan kaki berkepala hampir separuh badan, tangan berketul, langkah pendek. Topi menghalang pandangan parsel. `serah-1280x720.png`, `pam-malam-823x309.png` | Uji rangka dewasa tujuh kepala, ayunan bahu melawan pinggul, tapak kaki mendarat rata, variasi rambut, kulit dan pakaian. Semak genggaman dan tempat duduk selepas kelulusan. |
| 3 | Kapcai nampak seperti roda kecil di bawah peti, siluet enjin dan tempat duduk hilang. Kereta trafik berbadan bongkah. `jalan-823x309.png`, `pam-malam-823x309.png` | Prototaip kapcai berskala meter dengan rim, fork, ekzos, pelana dan panel melengkung. Selepas kelulusan, semak juga nisbah roda, kaca dan lampu trafik. |
| 4 | Lorong dan sisi bangunan hampir hitam. Kaki penunggang tenggelam dalam bayang. `malam-1280x720.png` | Laras cahaya pantulan hemisfera pada waktu malam sahaja. Kekalkan kontras lampu jalan. |
| 5 | Panduan arah melindungi persimpangan atau fasia kanopi. `jalan-823x309.png`, `pam-malam-823x309.png` | Pendekkan jalur dan alih ke ruang antara HUD atas. Uji nama panjang serta pertindihan kawalan. |
| 6 | Menu landskap memotong Tetapan walaupun ada ruang kosong antara tajuk dan tindakan. `menu-823x309.png` | Letak tajuk dan tindakan bersebelahan pada skrin rendah, kekalkan sasaran sentuh 44 px. |
| 7 | Kaunter kayu polos, rak seperti tiga jalur, kotak seragam, lantai kelabu rata dan celah besar di bawah bumbung. `garaj-1280x720.png` | Bina bibir kaunter, kaki, label, pita, sambungan konkrit dan penutup segi tiga hujung bumbung dalam kelompok sedia ada. |
| 8 | Rumah berulang dengan bingkai tingkap terlalu tebal, pintu gelap dan halaman kosong. Pokok berbentuk polihedron dan semak seperti bola. `serah-1280x720.png`, `pam-1280x720.png` | Pelbagaikan fasad, kedalaman kaca, ambang dan warna cat. Variasikan tinggi batang serta kelompok daun secara instans. |
| 9 | Asfalt licin, garis tengah berterusan, rumput rata, tepi jalan kurang jelas. `jalan-1280x720.png` | Tambah variasi tona, sambungan bebendul dan tanda persimpangan pada atlas jalan. |
| 10 | Skrin pam hanya dua jalur, penghadang seperti bongkah hitam kuning. Kedai pudar masih meninggalkan segi empat di jalan masuk. `pam-1280x720.png`, `pam-malam-823x309.png` | Gunakan atlas angka dan label, bentuk palang paip, semak pemudaran kaca bersama dinding tanpa menukar kamera. |
| 11 | Cincin interaksi tebal dan bola penanda besar menarik perhatian daripada penerima. `serah-1280x720.png`, `gudang-1280x720.png` | Nipiskan cincin, lembutkan tepi dan gunakan ikon kecil dengan siluet jelas. |
| 12 | Dalam panel pengedar desktop, HUD belakang tinggal sebagai jalur di tepi kanan. Teks spesifikasi kecil dan harga terbenam dalam nama. `garaj-1280x720.png` | Sembunyikan petunjuk bertindih semasa panel dibuka, sejajarkan harga dan naikkan kontras butiran. |

## Sudah diuji

G4 membetulkan butang minyak yang terkeluar. Bandingkan `sebelum-minyak-823x309.png` dengan `selepas-minyak-823x309.png`. Untuk cas dan tukar gunakan nama yang sama dengan `stesen-cas-1` dan `stesen-tukar-1` menggantikan `minyak`. Ketiga-tiga panel lulus semakan tanpa tatal.

## Had semakan

Kelulusan pemilik dan perancang diperlukan untuk menggantikan watak atau kenderaan. Katalog Pengedar diperiksa sebagai UI. Model setiap kenderaan yang tidak ditunggang dan semua variasi cuaca belum disahkan. Semakan peranti fizikal masih diperlukan.

Prototaip berasingan 39081ac di `/prototaip/` menggunakan 4,712 segi tiga untuk kurier dan 5,024 untuk kapcai. Gambar dalam `prototaip/` termasuk `depan.png`, `sisi.png`, `belakang.png`, `jalan0.png` hingga `jalan4.png` dan `lari0.png` hingga `lari4.png`. Tiada penggantian dalam permainan.

10 • Apabila pandangan pulih selepas kamera keluar dari belakang kedai, dinding dan kaca kembali dalam 0.2 s. Semasa terhalang, kelegapan dinding kekal 0.25 mengikut G2. Lihat `kamera-pam-823x309.png`.

## Susulan pembaikan dan bukti

9 • Rumput zaitun bertekstur 256 px menggunakan satah asal. Bandingkan `jalan-jalan-823x309.png` dengan `rumput-jalan-823x309.png`.

7 • Panel hujung segi tiga kini menutup celah di bawah rabung dan berkongsi mesh zink. Lihat `bumbung-garaj-1280x720.png`.

13 • Pada landskap rendah, Penerima tiada dan Batal berada di bawah lipatan. Tindakan disusun berpasangan. Bandingkan `zon-serah-823x309.png` dan `serah-serah-823x309.png`.

12 • Harga lebih jelas dan butiran pengedar berkontras tinggi. HUD tugas kekal dalam DOM. Bandingkan `garaj-1280x720.png` dengan `garaj-garaj-1280x720.png`.

11 • Cincin 16 cm dan penanda kecil membebaskan ruang di sekitar penerima. Bandingkan `serah-1280x720.png` dengan `zon-serah-1280x720.png`.

10 • Palang tiub berjalur dan paparan harga sebenar menggunakan atlas lampu. Lihat `pam-pam-1280x720.png`. Kelegapan kedai dan kaca semasa terhalang mengikut G2.

9 • Variasi asfalt serta sambungan kaki lima menggunakan peta kelabu 256 px. Lihat `jalan-jalan-1280x720.png`. Garisan simpang asal dikekalkan.

8 • Variasi cat dinding, ketinggian dan arah pokok. Lihat `rumah-jalan-823x309.png`. Bentuk tingkap dan kanopi daun masih bergantung pada model asal.

7 • Rak terbuka, kaunter berangka, kotak berlabel serta lantai konkrit. Lihat `gudang-gudang-1280x720.png`. Celah bumbung diselesaikan dalam f62a91a.

6 • Tajuk dan tindakan menu landskap kini bersebelahan. Bandingkan `menu-823x309.png` dan `menu-menu-823x309.png`.

5 • Panduan arah solo kini sebaris dengan HUD atas pada landskap lebar. Bandingkan `jalan-823x309.png` dan `hud-jalan-823x309.png`.

4 • Cahaya hemisfera malam dinaikkan secara beransur hingga 0.74. Bandingkan `malam-1280x720.png` dan `malam-malam-1280x720.png`.

1 • Kelompok bangunan jauh di telefon berkongsi satu model sedia ada. Sampel pam 823×309 turun daripada 86 kepada 75 siang dan 87 kepada 76 malam. Bandingkan `ukur-780-true.png` dan `selepas-ukur-780-true.png`, atau 1380 untuk malam. Perubahan siluet ketika melintasi 78–85 m perlu dinilai pada telefon. Kekunci E kini tersedia bersama HUD semasa Rapier dimuat.
