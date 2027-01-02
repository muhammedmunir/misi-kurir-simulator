# Pelan 032: kerosakan, dorong dan tunda (selepas 0.40.0)

Permintaan pemilik (2027-01-02): kerosakan dikira dalam bilik online juga, kerana kemajuan solo dan online sudah digabungkan. Kenderaan yang rosak didorong (basikal, motor) atau dibawa orang ke bengkel (basikal hingga lori). Resit servis dipersetujui. Minyak atau bateri habis mengikut cara yang sama, dan semuanya disimpan dalam akaun: keadaan, minyak dan bateri.

## Keadaan semasa

- Satu angka `condition` bagi setiap kenderaan. Haus 100% dalam 40 km, hentaman 3 hingga 25%, pecutan lemah di bawah 30%. Kenderaan tidak pernah mati di jalan.
- Dalam bilik online tiada haus, kerosakan atau penggunaan minyak (`drainActive` dan `langgar` pulang awal). Akaun menyimpan wang, XP dan senarai kenderaan, tanpa keadaannya.

## Langkah

0. **Nampak jelas semasa mengisi dan dibaiki** (diuji di Poco, 2027-01-02). Isi minyak, cas dan tukar bateri sudah ada animasi tangan, tetapi panel menutup separuh bawah skrin, tangki kapcai terlindung, dan kurier hampir hilang di belakang katil lori.
   - Selepas bayar, panel mengecil menjadi jalur nipis (meter, harga, Tutup) sehingga isian selesai.
   - Kamera di sisi tangki dan dekat dengan tangan, bagi setiap jenis kenderaan; lori dari sisi tangki.
   - Isi minyak: kurier membuka tempat isian dahulu dan menutupnya selepas itu. Kapcai: pelana diangkat, penutup tangki dibuka. motor-150 dan sport-250: penutup di atas tangki. Kereta, van, lori: pintu kecil dan penutup.
   - Tukar bateri: pelana diangkat, bateri keluar dari ruang di bawahnya. Pintu kabinet terbuka, bateri lama masuk, pintu lain terbuka dengan bateri penuh, pintu ditutup. Sekarang bateri menembusi pintu yang tertutup. Cas: penutup port dibuka.
   - Stesen: skrin pam memaparkan RM dan liter yang bergerak (sekarang kosong), nombor pam, papan harga, skrin cas dengan peratus, lampu status pada setiap pintu kabinet, tepi dan permukaan yang tidak rata dan kosong. Tiada logo jenama sebenar. Had draw call dan segi tiga kekal.
   - Hos dan kabel berbaring di atas lantai, mengelilingi penahan tayar, tiang dan pulau pam; sekarang ia menembusinya. (Lantai yang tenggelam 6 cm sudah dibetulkan dalam 0.40.0.)
   - Bayar di pam: kurier menyentuh kad atau telefon pada pembaca di pam, atau membayar pekerja dengan wang kertas; skrin pam menunjukkan jumlah dan "Diterima". Guna semula animasi bayaran COD. Kira-kira 2 saat, dan isian tidak menunggu animasi.
   - Pekerja stesen minyak: mengikut waktu kerja, mengisi minyak, mengelap pam, kemudian balik apabila syif tamat. Stesen tetap boleh digunakan tanpa mereka (layan diri). Had orang dan draw call di telefon kekal.
   - Ketiga-tiga kenderaan elektrik (E-Skuter Gen-2, E-Moto Pantas, E-Moto Prestasi) kekal boleh dicas dan ditukar baterinya. Kenderaan elektrik beroda empat, jika ada kelak, hanya dicas.
   - Servis: Raju datang ke kenderaan, mencangkung dan membaiki, dengan bunyi alatan, kemudian meter keadaan naik. Kira-kira 4 saat dan boleh dilangkau.
   - Naik taraf: Raju memasang bahagian itu (kotak, enjin, tangki atau bateri), kemudian perubahan ditunjukkan.
   - Kapcai bertangki 15% memaparkan "Tangki hampir penuh" pada Isi RM10 dan RM20. Sebab sebenar: jumlah itu melebihi ruang tangki. Betulkan teks.
1. **Resit servis.** Satu butang dan satu harga. Resit menyenaraikan kerja ikut jenis kenderaan (rantai, brek, tayar, minyak hitam, bateri).
2. **Rosak (solo).** Pada 5% ke bawah kenderaan tidak boleh ditunggang. Amaran pada 30% dan 15%. Tidak berlaku sebelum tiga serahan berjaya.
3. **Dorong.** Basikal, skuter dan motor: percuma, selaju berjalan, anak panah ke bengkel.
4. **Panggil Raju.** Semua kenderaan: lori tunda membawa kenderaan, kurier dan parsel ke bengkel. Bayaran kecil ikut jenis. Tanpa wang yang cukup, tundaan percuma: pemain tidak boleh tersangkut.
5. **Minyak atau bateri habis.** Motor dan skuter boleh didorong ke stesen, percuma. Semua kenderaan berenjin atau berbateri boleh memanggil Raju: petrol dihantar ke tempat itu, kenderaan elektrik ditunda ke stesen cas. Tanpa wang yang cukup, bantuan percuma dengan isian sedikit. Merangkak perlahan seperti sekarang dikekalkan sebagai pilihan.
6. **Online.** Keadaan, minyak dan bateri setiap kenderaan disimpan dalam akaun dan digabungkan dengan solo, bersama-sama; bengkel, stesen minyak dan stesen cas dibuka dalam bilik; servis dan isian dibayar daripada wang akaun. Pelayan mengesahkan bayaran. Dilanggar pemain lain tidak merosakkan kenderaan mangsa. Worker diterbitkan sebelum laman.

## Siap apabila

- Ujian unit dan pelayar bagi setiap langkah, dua pemain dalam satu bilik, dan dimainkan di telefon dengan sentuhan.

## Keadaan (2 Jan 2027)

Langkah 0 hingga 6 siap dalam kod (`5142efc`, `144e723`, `44a6071`, `0498e11`).

- Keadaan, minyak dan bateri disimpan dalam akaun melalui mesej `haus`. Peraturannya dikongsi dalam `src/bersama/haus.ts`, dan pelayan yang mengira bayaran.
- Worker mesti di-deploy sebelum laman: protokol baharu dan corak topi `cop`.
- Bilik tetamu dan Worker lama berkelakuan seperti dahulu: kenderaan tidak haus.
- Belum dibuat: adegan lori Raju menunda kenderaan. Sekarang tirai pendek dipaparkan.
