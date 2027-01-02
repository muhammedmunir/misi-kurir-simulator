# Changelog

Semua perubahan penting dicatat di sini. Format: [Keep a Changelog 1.1.0](https://keepachangelog.com/ms/1.1.0/). Butiran pepijat: `BUG_TRACKER.md`. Keputusan: `TECHNICAL_DECISIONS.md`.

## [0.41.1] — 2027-01-02

### Diubah

- Telefon dalam permainan direka semula. Kurier memegang telefon dengan sebelah tangan dan kamera melihatnya dari hadapan (`player/telefon.ts`); aplikasinya dibuka di sebelah kanan. Dahulu kamera berada di dalam kepala kurier, dengan dua tangan besar di belakang panel.
- Semua aplikasi telefon berkongsi satu bingkai (`src/malam/telefon.css`): tajuk dan Tutup kekal di atas, tab gudang berikon di sisi pada skrin landskap, dan kad pengedar dipadatkan.
- Butang Telefon membuka grid aplikasi, bukan senarai.
- Gambar skrin pembuka, menu dan pautan kongsi dirakam semula dengan kapcai semasa, untuk musim biasa dan lapan musim perayaan.

### Dibaiki

- Seretan jari pada senarai Pengedar tidak menggulung apa-apa kerana setiap senarai ialah kotak gulung di dalam panel yang juga bergulung. Dikawal oleh `tests/e2e/telefon-gulung.spec.ts`.
- Panel Lumba Risalah tidak memenuhi tinggi skrin telefon, dan butang Tutupnya berada di bawah lipatan.

## [0.41.0] — 2027-01-02

### Ditambah

- Stesen minyak, cas dan tukar bateri dengan tangan: pelana, penutup tangki, pintu kabinet bateri, hos dan kabel yang tidak menembusi lantai, bayaran kad, pekerja pam dan bunyi (`aksi-stesen.ts`, `alat-stesen.ts`, `pekerja-stesen.ts`).
- Raju membaiki kenderaan dengan sepana (`kerja-raju.ts`), dan resit servis menyenaraikan bahagiannya.
- Kenderaan rosak pada 5% keadaan: dorong, panggil lori Raju (`tunda.ts`, `LoriRaju.tsx`), minta petrol dihantar, atau pembaikan asas percuma apabila wang habis.
- Keadaan, minyak dan bateri dalam akaun dan bilik (`src/bersama/haus.ts`, mesej `haus`). Worker mesti diterbitkan sebelum laman.
- Satu Profil untuk simpanan dan akaun Google, peringatan menyimpan, dan corak topi `cop`.
- Baris "Untuk esok" pada rumusan hari.

### Diubah

- Roda dua berlanggar sebagai badan selebar 0.8 m, menggelongsor pada sentuhan perlahan, dan lepas sendiri dari tiang yang dilanggar tepat dari depan.
- Hendal sentuh turun ke 25 km/j sebelum bucu simpang dan di luar jalan, mengikut kereta di hadapan dan memperlahankan motor untuk pejalan kaki (pedal kuasa tidak dihadkan); motor yang bertolak serong dari petak dibetulkan sebelum sampai ke tiang di bahu jalan; hendal beransur perlahan apabila menghampiri petak yang dituju, dan stereng penuh berpusing balik apabila papan arah menyuruhnya (`tuju-pandu.ts`); had jatuh basikal dinaikkan; hentakan berulang pada benda yang sama dikira sekali; rosak separuh untuk 10 serahan pertama.
- Kenderaan yang baru dibeli terus digunakan, dan kenderaan seterusnya berada di atas senarai pengedar.
- Navigasi membawa pulang selepas pukul 8 malam, dan keluar dari halaman ke jalan dahulu.
- Silau pada cermin depan lori dihadkan.
- Corak topi melukis setiap gambar sekali sahaja dalam shader: skrin pemuatan 12.3 s menjadi 10.7 s (realistik) dan 7.7 s menjadi 6.4 s (ringan) pada komputer ujian.

## [0.40.0] — 2027-01-02

### Ditambah

- Kawalan sentuh: selekoh berpandu di simpang, pusingan U dan halaman gudang, serta pulangan ke lorong dari kaki lima (`bantu-pandu.ts`). Papan kekunci dan fizik kenderaan tidak berubah.
- Tutorial menyebut simpang seterusnya, dan menyuruh kurier berhenti di depan gudang.
- Parsel pulangan dibawa sekali jalan dari kenderaan ke meja isihan (`pemulangan.ts`, `pulangan.ts`). Kurier meletaknya di atas meja, dan slip membezakan parsel yang disimpan untuk esok daripada yang dipulangkan.
- Pekerja gudang memunggah kereta dan van (tahap 1 ke atas) dan lori (tahap 3) di petak muat tanpa disuruh; palet hilang dari lori satu demi satu.

### Diubah

- Brek pada hendal basikal dan motor (sentuh) beransur-ansur, 3.5 hingga 6.6 m/s², dahulu 30 m/s² sebaik ditarik. Ibu jari yang melengkung ke bawah semasa membelok tidak lagi menekan brek, dan brek perlahan mengekalkan selekoh berpandu.
- Butang bertolak di meja isihan tidak lagi lut sinar di atas senarai parsel pada skrin komputer.
- Kaki dan tayar tidak lagi tenggelam 6 cm di lantai stesen minyak, cas dan tukar bateri dalam rupa realistik.
- Kemalangan sebelum tiga serahan berjaya tidak memotong wang atau reputasi.
- Selepas serahan yang jauh, tutorial membawa kurier ke kenderaannya. Dahulu jejaknya menyuruh berjalan kaki ke gudang dan menembusi dinding.
- Meja isihan tidak lagi menerima pulangan semasa parsel masih dalam kenderaan. Kotak pukal dan palet diterima terus apabila kenderaan berada di halaman gudang.

## [0.39.1] — 2027-01-01

### Diubah

- Lori dijana oleh kod (`kereta-reka.ts`, `kereta-katil.ts`), jadi tiada lagi kereta pemain yang memakai model imbasan. Failnya turun daripada 710 KB kepada 320 KB.
- Cermin depan dan tingkap lori lebih besar, dengan tiang depan selebar van.

### Dibuang

- Tampalan shader dan geometri untuk muka, rim dan bukaan kabin model imbasan (`muka-kenderaan.ts`, `roda-kereta.ts`).

## [0.39.0] — 2027-01-01

### Ditambah

- Penutup but sedan, pintu belakang hatchback dan dua daun van dipotong daripada badan sebenar dan berputar pada engselnya semasa memuat.
- Panel dalam pintu pemandu berpusing bersama daunnya, dan kabin mempunyai lantai.
- Ujian bagi penjana kereta, penutup belakang dan gambar kad kenderaan.
- Bantuan memandu untuk kawalan sentuh (`bantu-pandu.ts`): hendal mengekalkan 50 km/j, laju diturunkan di selekoh, dan arah diluruskan di atas jalan apabila ibu jari di tengah. Papan kekunci dan `motor-physics.ts` tidak berubah.

### Diubah

- Sedan, hatchback dan van dijana oleh kod (`scripts/jana-kereta.ts`), bukan lagi model imbasan. Kereta jauh tidak lagi retak di antara cat dan kaca.
- SUV dijana daripada resipi hatchback yang diskalakan; teksi memakai badan sedan dengan papan yang dibina semasa berjalan (`jadiTeksi`); van kecil memakai van baharu. Tiga model imbasan lama dibuang.
- Daun di tepi jalan disembunyikan semasa musim salji.
- Condong motor dan basikal dikira daripada laju dan kadar belok sebenar. Kamera motor lebih dekat dan rendah.
- Motor menjatuhkan penunggang mulai 34 km/j, bukan 30 km/j.

### Dibaiki

- Kad E-Moto Pantas kosong dan kad Sport 250 menunjukkan model lama di kedai kenderaan.
- Telefon: menolak hendal ke atas dan ke sisi serentak menghadkan stereng kepada kira-kira 60%.
- Telefon kecil: notis di bawah peta mini, papan arah melekat pada kad wang, stereng menyentuh peta mini, dan butang utama panel musim di luar skrin.

### Keselamatan

- `ws` 8.23.4 (kebergantungan pembangunan sahaja).

## [0.38.0] — 2026-12-31

### Ditambah

- Tetapan "Anak panah di jalan": Auto (10 penghantaran pertama, dahulu 5), Sentiasa atau Tutup. Tutorial sentiasa menunjukkannya. Permainan bersendirian sahaja.
- Selepas tutorial, anak panah juga muncul semasa berjalan: ke kenderaan jika parsel masih di dalamnya, ke pintu jika parsel di tangan.

### Diubah

- Anak panah di tanah: tepi gelap dan saiz lebih besar. Masih satu panggilan lukis.
- Lampu depan sedan tanpa bucu jingga yang bergerigi.

## [0.37.0] — 2026-12-31

### Ditambah

- Sembang taip bebas dalam bilik berkod sahaja: 80 aksara, selang 1.5 saat, penapis pada pelayan, belon kata dan senyapkan pemain. Bandar awam kekal dengan isyarat siap. Worker mesti dikemas kini sebelum laman.
- Bayaran QR bagi kira-kira 6 daripada 10 pelanggan COD, tetap bagi parsel yang sama. Kod dalam permainan ialah hiasan dan tidak boleh diimbas. Protokol pelayan tidak berubah.
- Kurier mengambil wang dan memulangkan baki (wang kertas dan syiling sebenar jumlahnya) dalam kedua-dua rupa.
- Halaman "Cara bermain" di menu utama, dan dua petua baharu bagi enam penghantaran pertama.

### Diubah

- Pelanggan COD mengeluarkan wang dari poket dan menghulurnya rata; dahulu wang muncul terus di tangan. Kamera mengikut pertukaran sehingga selesai, kecuali jika gerakan dikurangkan.
- Klip jalan lelaki: jarak buku lali 13.6 cm kepada 22 cm, lutut dan jari kaki ke luar, berat badan beralih ke kaki yang memijak. Perempuan 13.6 cm kepada 16.5 cm.
- Tutorial menyebut cara membuat selepas 6 saat, dan cara bergerak selepas 3 saat (dahulu 9). Istilah manifest dan COD diterangkan.
- E-Skuter, Motor 150 dan Sport 250 dilukis dengan kod; model asalnya tidak lagi dimuat untuk pemain. Pemain lain dan bilik pameran memakai badan yang sama.

### Dibaiki

- E-Moto Pantas tidak lagi mempunyai ekzos.

## [0.36.0] — 2026-12-31

### Ditambah

- Tetapan "Tepi licin" untuk telefon dalam rupa realistik, dimatikan secara asal. Kosnya kira-kira 1 hingga 3 FPS di Poco M8 Pro.
- Senarai "Pemain lain" dalam peta penuh, dengan jarak dan laluan yang mengikut pemain itu sehingga 10 m.
- Enam isyarat baharu (jumlah 12). Worker lama menolak isyarat baharu.
- Hadiah RM20 selepas serahan pertama dalam tutorial, dan kad yang menunjukkan jumlah sebenar serta kenderaan seterusnya.
- Petua selepas tutorial: ambil dua atau tiga parsel, dan harga kenderaan pertama.

### Diubah

- "Ganti dan mula" mengosongkan tahap, wang dan kenderaan akaun semasa, bukan permainan pada peranti sahaja. Papan pendahulu tidak berubah. Worker mesti dikemas kini sebelum laman.
- Peta mini: segi empat, condong ke hadapan semasa memandu dan rata semasa berjalan; pemain lain ialah anak panah berwarna mengikut arah mereka.
- Kaki langit Kuala Lumpur dibina semula mengikut gambar sebenar: bidai keluli, dinding kaca, undur bertingkat, jambatan langit, kepala menara bertingkat dan 74 bangunan kota. Masih satu jaring dan satu panggilan lukis, dalam rupa realistik sahaja.
- Parsel pertama dalam tutorial sentiasa dekat, tanpa COD, dan penerimanya ada. Butang naik kenderaan tidak menonjol semasa Abang Din menunjuk ke tempat lain.
- Bonus harian: tujuh bungkusan yang dibuka. Upahnya tidak berubah.
- Mata gaya memberi paling banyak 6 XP setiap serahan (dahulu 20), dan hanya kombo dipaparkan, selama 1.6 saat.
- Kapcai: lampu depan segi empat, tempat duduk lebih tebal dan peredam lebih besar.

### Dibaiki

- Wajah Abang Din dan gambar kad kenderaan dimuat di skrin pembuka pada kedua-dua rupa.
- Rupa ringan tidak lagi melukis mercu tanda, telefon hendal dan kereta yang terlalu jauh, supaya bajet 80 panggilan lukis dipatuhi.
- Permainan Baru memulakan panduan dan petua semula walaupun pernah ditamatkan pada peranti itu.
- Mesej pengesahan menyatakan dengan tepat apa yang dipadam bagi pemain yang pernah bermain online.

## [0.35.0] — 2026-12-31

### Ditambah

- Butang "pergi ke kenderaan" (kekunci F di komputer): kurier mencari jalan mengelilingi halangan dalam jarak 40 m, kemudian naik sendiri.
- Kaki langit Kuala Lumpur dalam rupa realistik: satu jaring, satu panggilan lukis, tanpa nama atau logo pemilik bangunan.
- Papan pemuka sendiri bagi hatchback, sedan, van dan lori: panel tengah dengan radio terbina, bolong angin, tombol dan suis, serta meter dua dail. Terdapat dalam kedua-dua rupa, realistik dan ringan.
- Parsel dan papan klip dalam van dan lori, wau kecil yang berayun, dan beg hendal basikal.

### Diubah

- Peta mini: 96 px pada telefon melintang, latar gelap, julat mengikut laju, tanda disusun mengikut kepentingan, dan utara ditunjukkan.
- Kapcai: kepak putih lebar, roda jejari, raga depan dan ekzos krom.
- Hendal kapcai dalam satu penutup bercat dengan meter jarum, lampu amaran dan tolok minyak. Bekas meter motor lain dibentuk semula.
- Kamera penunggang melihat ke dalam selekoh, condong bersama motor dan terdorong semasa membrek. Dimatikan oleh tetapan kurangkan pergerakan.

### Dibaiki

- Lampu yang padam tidak lagi dikira bagi setiap piksel: 28.0 kepada 25.9 ms sebingkai di Poco M8 Pro.
- Gambar mod foto dan kad hasil tidak lagi menunggu 4.2 saat pada telefon.

## [0.34.0] — 2026-12-30

### Ditambah

- Cabaran pendek: "Sebelum hujan", "Waktu puncak" dan "Lorong sempit", dengan bintang, rekod peranti dan kad hasil. Wang, XP dan simpanan tidak berubah.
- Mata gaya: selit, selekoh kemas dan serahan awal mengumpul kombo, dan bertukar kepada paling banyak 20 XP bagi setiap serahan.
- Sudut bergambar: Menara Jam yang menunjukkan jam permainan, papan MISI KURIR dan Mural Kampung, dalam kedua-dua rupa dan pada peta.
- Latar kabur dalam mod foto dan kamera serahan sahaja. Dimatikan pada telefon jimat.

### Diubah

- Pandangan penunggang: kokpit mengikut model kenderaan, meter yang dilukis semula dan navigasi pada telefon di hendal.
- Kamera merapat selepas serahan, dengan slip upah.

### Dibaiki

- Lapisan bangunan yang sesatah tidak lagi berjalur apabila kamera bergerak.

## [0.33.0] — 2026-12-30

### Ditambah

- Pilihan bahasa: Bahasa Melayu atau English, di menu utama dan dalam Tetapan > Umum. Halaman privasi, terma dan kredit juga ada versi English.

### Diubah

- Telefon, rupa realistik: orang di kejauhan dilukis sebagai satu jaring. Jalan yang sama di Poco M8 Pro naik daripada kira-kira 31 kepada 35 FPS.
- Telefon Adreno: shader disusun satu demi satu sebelum tekstur dihantar, supaya halaman masih menjawab sentuhan semasa memuat.
- Muat turun rupa realistik berkurang: langit, tekstur kenderaan dan orang jauh dimampatkan semula.
- Fon Barlow disimpan bersama permainan. Halaman tidak lagi memanggil Google Fonts.

## [0.32.0] — 2026-12-30

### Ditambah

- Mod foto: kamera bebas, zum, "Pandang kamera", "Lambai", dan gambar yang boleh dikongsi atau disimpan. HUD dan nama pemain lain disorok dalam gambar.
- Rupa realistik: barang kaki lima di hadapan kedai, papan menu, poster, paip hujan, kabel, kotak meter dan piring satelit.
- Rupa realistik: lampu jalan menerangi dinding bangunan pada waktu malam. Simen dan kaki lima yang basah memantulkan cahaya.

### Diubah

- Menu rupa realistik siap lebih cepat. Program shader berkurang daripada 165 kepada 104, dan bandar tidak lagi dilukis sebelum cahayanya siap.
- Hujan rupa realistik dikira dalam shader dan tinggal dalam ruang dunia, dengan titisan yang lebih halus dan diterangi lampu jalan.
- Telefon: basikal dan motor boleh dikawal dengan satu ibu jari. Tolak hendal ke atas untuk jalan, leret ke sisi untuk belok, tarik ke bawah untuk brek. Pedal di kanan kekal.
- Cara berjalan: jari kaki tidak lagi terbuka lebar, kedua-dua lengan menghayun sama, dan badan naik turun mengikut langkah.

### Dibaiki

- Jatuh dari basikal atau motor: lutut tidak lagi melipat ke arah yang salah, dan kaki berehat di atas jalan semasa terbaring.
- Telefon, rupa realistik: skrin tidak lagi berkelip gelap sekali-sekala. Bangunan jauh mengeluarkan piksel rosak yang dibesarkan oleh kesan cahaya.
- "Teruskan" dan "Mula Misi": kamera masuk ke permainan dengan satu gerakan. Dahulu ia mengezum dua kali.

## [0.31.0] — 2026-12-29

### Ditambah

- Deretan motosikal penduduk di hadapan kedai dan surau, dalam kedua-dua rupa, dengan pelanggaran. Tempat berinteraksi, parkir dan laluan ke pintu kekal lapang.

### Diubah

- Muat turun rupa realistik sebelum menu berkurang daripada 27.6 MB kepada 19.6 MB. Kunci gerakan berlebihan dibuang, dan tekstur disimpan pada saiz yang benar-benar dipakai.
- Rupa realistik: siang lebih cerah dan kontras, dinding mempunyai kesan hujan dan kotoran di kaki, dan jalan mempunyai kesan tayar dengan retak yang lebih jarang.
- Enjin fizik Rapier dibuang kerana tidak pernah digunakan. Perlanggaran ialah kod permainan sendiri.

### Dibaiki

- Kenderaan berwarna cerah tidak lagi kelihatan bercalar hitam.

## [0.30.0] — 2026-12-29

### Ditambah

- Kedai Gunting Harmoni dan Butik Melur berhampiran Dataran, dengan ruang dalam sebenar pada rupa realistik. Kurier mencuba rambut, misai, warna baju, corak, tudung dan cermin mata sebelum membayar dengan wang permainan. Barang yang dibayar kekal dimiliki, dan tiada barang memberi kelebihan.
- Enam warna baju dan corak jalur, petak serta batik, dalam kedua-dua rupa.
- Almari pakaian dengan tiga set, di butik dan bilik sewa.
- Kod rupa menerima dua digit pilihan untuk baju dan corak. Pelayan mengunci watak lelaki atau perempuan, bukan gayanya.

### Dibaiki

- Gambar pemilih watak dan kad kenderaan disimpan dalam memori semasa skrin pembuka, jadi pelayar tidak memintanya semula selepas menu dibuka.

## [0.29.0] — 2026-12-29

### Ditambah

- Kawalan memandu telefon mengikut kenderaan: hendal atau stereng, pedal KAYUH, KUASA atau MINYAK, dan BREK yang menjadi UNDUR apabila berhenti.
- Pilihan penampilan kurier memakai gambar model sebenar. Ikon Google pada butang log masuk.
- Kurier memakai dan menanggalkan topi keledar dengan dua tangan, mengangkat kenderaan yang rebah, dan mengendap ketika berhenti dari larian.
- Rupa realistik pada komputer: pancaran matahari rendah dan kabur halus ketika laju. Kabur dimatikan oleh tetapan kurang gerakan.
- Kebun sayur dan taman bunga dengan tumbuhan bersaiz sebenar.

### Diubah

- Rupa realistik di telefon: resolusi lebih tinggi, bayang empat sampel dan shader pokok dikongsi. Diukur pada Poco M8 Pro: 33 kepada 40 FPS di gudang, 37 hingga 38 FPS di jalan, dan masa ke menu 37 saat kepada 17 hingga 32 saat.
- Telefon bermemori rendah memuatkan tekstur kecil dalam rupa realistik. Rupa ringan kekal sebagai pilihan automatik bagi telefon lemah.
- Bahagian dalam hatchback, sedan, van dan lori, cermin, tayar, lampu, gril, lencana, cat dan katil lori dibina semula.
- Daun tidak lagi menjadi siluet hitam pada waktu pagi dan petang. Pancaran lampu depan lebih rata pada waktu malam.

### Dibaiki

- Badan kereta, van dan lori senget ke dalam selekoh; kini ke luar.
- Tapak kaki tenggelam ke dalam tanah apabila badan merendah.
- Tayar berlubang dan enjin motor 150 berwarna cat.

## [0.28.0] — 2026-12-29

### Ditambah

- Penampilan kurier: enam warna kulit, lima gaya rambut lelaki, lima gaya rambut wanita dan tudung dalam enam warna, warna rambut, misai dan janggut, serta cermin mata. Kurier bertudung memakai lengan panjang. Kedua-dua rupa grafik menyokong pilihan yang sama, termasuk dengan topi keledar dan bagi pemain lain.
- Skrin pilih watak baharu dengan tab Badan, Rambut dan Muka, gambar setiap gaya, kamera yang mendekati muka, kurier yang boleh dipusing dan butang "Cuba rupa lain". Lobi Main bersama memakai skrin yang sama.
- Kod rupa `<model>-<seragam>-<5 angka>`. Pelayan mesti dikemas kini sebelum laman.

### Diubah

- Kurier baharu bermula dengan penampilan baharu. Kurier lama kekal dengan rupa asalnya.
- "Mula Misi" sentiasa kelihatan pada telefon melintang walaupun pilihan ditatal.

## [0.27.1] — 2026-12-28

### Ditambah

- Log masuk Google di menu utama, di bawah Main. Tetamu masih boleh bermain terus.
- Seluruh permainan disimpan dalam akaun Google: hari, misi, cerita, wang, kenderaan, topi, parsel, kurier upahan, cawangan dan acara. Log masuk di peranti lain membukanya terus dari menu. Tetapan grafik dan bunyi kekal mengikut peranti.
- Jika akaun dan peranti memegang permainan berlainan, kedua-duanya ditunjukkan (nama, hari, tahap, wang, masa) dan pemain memilih. Tiada yang diganti sebelum itu.
- Skrin Akaun Google: masa simpanan terakhir dan log keluar pada peranti ini.
- Pelayan: `POST /pemain/simpanan`, dan `simpanan` dengan `asas` dalam `POST /pemain/selaras`. Permainan dan wang diubah dalam satu tulisan, jadi wang tidak dikira dua kali.
- Dashboard pemilik: bilangan akaun Google dan ruang sandaran yang dipakai daripada had pelan percuma.

### Diubah

- Papan pendahulu mengambil jumlah tertinggi bagi setiap permainan, jadi salinan lama pada peranti lain tidak mengira hantaran yang sama semula.
- Dasar Privasi dan Terma menerangkan simpanan penuh.

## [0.27.0] — 2026-12-26

### Ditambah

- Acara hujung minggu, bergilir setiap Sabtu dan Ahad waktu Malaysia. Ia berjalan bersama acara musim; bilik berkod dan tutorial tidak terlibat.
- Jualan Mega: tiga parsel tambahan setiap kali gudang mengisi meja isihan, dan bonus tunai pada 5, 12 dan 25 hantaran.
- Gotong-royong: hantaran semua kurier dijumlahkan oleh pelayan, dan setiap peringkat yang dicapai dibayar kepada kurier yang membuat sekurang-kurangnya tiga hantaran. Tanpa sambungan, sumbangan disimpan dan dihantar kemudian.
- Pasar Malam: empat gerai di Dataran, pesanan makanan dari 5 petang dengan upah tambahan RM5, dibuka kepada semua level. Ia berehat semasa musim kerana Dataran dipakai oleh binaan musim.
- Tiga musim baharu dengan acara, binaan Dataran, hiasan tiang lampu, gambar menu, barang dan corak topi sendiri: Tahun Baru Cina (Limau Mandarin), Kaamatan dan Gawai (Beras Baharu), Deepavali (Muruku Deepavali).
- Pelayan: `POST /gotong` dengan nombor rawak bagi setiap minggu, tanpa nama atau nombor pemain. Dasar Privasi dikemas kini.

## [0.26.1] — 2026-12-26

### Dibaiki

- Rupa realistik: mata penunggang berada di kedudukan kepala sebenar, jadi kedua-dua cermin sisi dan meter masuk ke dalam gambar pada semua basikal dan motor, termasuk pada skrin telefon.
- Tangan kurier perempuan kekal memegang hendal. Lengannya lebih pendek dan sebelum ini terlepas hingga 9 cm pada Sport 250 semasa membelok. Bahu kini berpusing bersama hendal; pemain lain mendapat pose yang sama.
- Kaca cermin Sport 250 kekal pada bingkainya semasa membelok.
- Kemajuan tidak lagi hilang apabila halaman dimuat semula atau ditutup. Pelayar kadangkala membuang transaksi IndexedDB yang bermula semasa halaman ditutup (6 daripada 24 cubaan); setiap tulisan kini mempunyai salinan serta-merta sehingga transaksinya siap.
- Kurier baharu disimpan sebaik masuk ke bandar, bukan hanya selepas bertolak kali pertama.
- Pemain lain tidak lagi terpelanting berpuluh meter seketika apabila dua kemas kini kedudukan tiba hampir serentak pada rangkaian tersekat atau peranti perlahan. Ramalan gerakan kini dihadkan oleh kelajuan kenderaannya.
- Skrin "Paparan 3D terhenti" menyimpan permainan dahulu, seperti yang dikatakan oleh mesejnya.

## [0.26.0] — 2026-12-26

### Ditambah

- Radio kenderaan: 19 stesen Malaysia, dimainkan terus dari pelayan stesen. Ia berbunyi hanya di atas kenderaan, mengikut kelantangan muzik, dan muat turunnya berhenti apabila turun, menutup bunyi atau meninggalkan halaman. Butang di sebelah pandangan penunggang pada telefon; kekunci R pada komputer.
- Pemegang telefon berpengapit pada hendal basikal dan motor. Telefonnya, serta skrin pada papan pemuka kereta, van dan lori, memaparkan nama stesen dan keadaan sambungannya.
- Meter kelajuan pada semua 11 kenderaan dalam pandangan penunggang rupa ringan; sebelum ini hanya rupa realistik memilikinya.
- Cermin sisi memantulkan jalan, bangunan, kenderaan dan orang di belakang. Basikal kini mempunyai cermin.
- Satu dunia: butang Main membawa permainan solo ke bandar awam. Pemain lain muncul di jalan bersama nama, tahap, kenderaan dan isyarat, sementara wang, parsel dan kemajuan kekal milik sendiri. Pemain ditanya sekali sahaja dan boleh bermain bersendirian; pilihan itu ada dalam Tetapan.
- Panel Bandar dalam telefon kurier: senarai pemain, isyarat, dan pautan untuk mengajak kawan ke bandar yang sama.
- Pelayan: mod kehadiran (`hadir`) yang hanya menyampaikan kedudukan dan isyarat. Ia tidak membuka rekod kekal dan tidak boleh menyentuh parsel bilik.
- Dasar Privasi menerangkan bahawa stesen yang dipilih menerima alamat IP pemain.

### Diubah

- Mata penunggang basikal dan motor rupa ringan diundurkan ke kedudukan kepala sebenar, supaya hendal, meter dan kedua-dua cermin masuk ke dalam gambar.
- Papan pemuka kereta, van dan lori ditinggikan hingga ke aras stereng.

## [0.25.0] — 2026-12-26

### Ditambah

- Skrin **Sokong** (menu utama dan Tetapan) dengan kod penyokong. Pemain yang menampal kod itu dalam mesej sumbangan menerima corak topi Hati. Ia hiasan sahaja, tanpa kelebihan dalam permainan atau papan pendahulu.
- Papan pemuka pemilik: bahagian Penyokong dengan alamat webhook SociaBuzz, masa makluman terakhir, dan senarai kod yang boleh ditambah atau dipadam.
- Pelayan: `POST /penyokong` dan webhook sumbangan. Hanya kod dan masanya disimpan (Durable Object `Penyokong`, migrasi `v6`), dan kedua-duanya termasuk dalam sandaran harian berkunci.

### Diubah

- Ajakan dalam ringkasan hari menunjukkan kod penyokong dan menyalinnya apabila butang Belanja kopi ditekan.
- Tetapan: setiap pilihan, suis dan butang mempunyai lebar dan tinggi yang sama, sebaris di sebelah kanan. Suis menunjukkan Tutup dan Buka serentak.
- Panel dan dialog: butang yang belum boleh ditekan tidak lagi berisi warna, jalan keluar seperti Batal dalam Serah Terima menjadi teks bergaris, dan dialog pengesahan memakai kertas putih seperti panel lain dengan butang yang sama lebar.
- Pilihan watak, warna seragam dan jenis topi sama lebar. Butang Tutup sentiasa di penjuru kanan, termasuk dalam Kerjaya.

### Dibaiki

- Pada skrin sentuh, gelang fokus papan kekunci tidak lagi muncul di sekeliling butang Tutup setiap kali panel dibuka, dan butang tidak kekal pucat selepas disentuh.
- Butang Faham pada petua Abang Din tidak lagi menghimpit teksnya pada telefon melintang.
- Petua Abang Din yang terlindung di belakang notis tidak lagi dikira sudah dibaca. Ia muncul selepas notis beredar.
- Barang acara yang tertinggal selepas musimnya tamat (contohnya hadiah Krismas yang dihantar pada 2 Januari) tidak lagi menanda alamat dalam acara musim baharu.
- Kayu kawalan yang sudah ditolak semasa kiraan mula Lumba, atau semasa menutup peta dan panel, terus berfungsi. Sebelum ini jari perlu digerakkan semula.
- Notis musim tidak lagi menutup kiraan mula Lumba, dan notis pesanan makanan hilang apabila senarai pesanan dibuka.
- Kata-kata beberapa pelanggan tidak lagi bergabung menjadi satu notis besar. Dua misi yang siap dalam satu lawatan kini kedua-duanya disebut.
- Notis naik pangkat muncul selepas notis hasil serahan, di tempat yang sama, dan tidak lagi menutup kurier atau tertinggal di belakang panel. Ia hanya menyebut syarat yang belum cukup.
- Serah Terima: apabila hanya ada satu langkah (Pelanggan menolak, atau Penerima tiada tanpa jiran), butang itu kini kuning. Foto bukti tidak lagi menindih butang Serahkan.
- Selepas serahan gagal, kad tugas menyebut berapa parsel perlu dipulangkan, bukan "Semua parsel selesai".
- Bilik online pada telefon: butang Bertolak sentiasa kelihatan di bawah senarai parsel. Sebelum ini separuh terpotong.
- Meja isihan pada telefon: nombor penjejakan yang panjang tidak dipaparkan dalam senarai, jadi lebih banyak parsel kelihatan tanpa menatal.
- Lobi bilik: butang Masuk bandar dan Keluar bilik sentiasa kelihatan di bawah skrin, tanpa perlu menatal melepasi senarai kenderaan.
- Kayu kawalan dan butang Lari disembunyikan di belakang ringkasan manifest pada telefon.
- Bandar dipasang semula sendiri apabila telefon mematikan proses grafik pelayar di latar. Kedudukan, parsel, panel dan bilik online kekal. Sebelum ini pemain melihat "Paparan 3D terhenti". Kegagalan berulang di hadapan pemain masih menunjukkan mesej itu, dan kemajuan kini disimpan sebelum memuat semula.
- Dalam skrin penuh, satu tekanan butang Kembali menutup panel. Sebelum ini tekanan pertama hanya keluar dari skrin penuh. Skrin penuh kembali apabila skrin disentuh.
- Peta kecil pada telefon: pin, garis laluan dan anak panah dikecilkan supaya jalan kelihatan.
- Kotak pilihan dalam Tetapan mempunyai anak panah semula.

## [0.24.2] — 2026-12-26

### Ditambah

- Permainan solo yang dimatikan telefon di latar (contohnya semasa membalas mesej) disambung terus ke bandar, tanpa melalui menu.

### Diubah

- Butang Kembali telefon menutup panel yang terbuka dahulu. Semasa bermain ia memberi amaran, dan hanya tekanan kedua keluar.
- Selepas pemasangan, Tetapan menerangkan bahawa ikon mengambil sedikit masa untuk muncul.

## [0.24.1] — 2026-12-26

### Diubah

- Rupa ringan: Motor 150, Sport 250 dan E-Moto Prestasi mempunyai badan motosikal sendiri dengan tangki, rangka dan enjin; Sport 250 kini merah dengan fairing penuh. Sebelum ini semuanya memakai badan skuter yang sama. Pelana semua motor kini kelihatan.
- Rak gudang menipis apabila berada di antara kamera dan kurier, jadi kurier di penjuru belakang tidak lagi terlindung.
- Pada skrin rendah, semua butang serah terima kelihatan tanpa menatal, dan foto bukti duduk di sebelah maklumat parsel.
- Notis naik level menunggu sehingga panel tempat ditutup, dan petua Abang Din menunggu sehingga notis pergi.

### Dibaiki

- Mengisi minyak pada peranti yang melukis 60 bingkai sesaat atau lebih: meter tangki kecil tidak bergerak dan kurier memegang hos tanpa henti sehingga panel ditutup.
- Butang stesen menulis "penuh" semasa minyak atau bateri masih dalam proses; kini ia menulis "sedang mengisi" dan "Menukar bateri".
- Angka 0 dan 20, serta 100 dan 120, tidak lagi bertindih pada meter kelajuan motor dan kereta.

## [0.24.0] — 2026-12-26

### Ditambah

- Acara untuk setiap musim, dengan cara main yang sama seperti Hadiah Krismas: sembilan alamat, tiga barang sekali jalan, RM100, satu corak topi dan satu kenangan. Bantuan Banjir pada musim tengkujuh (dari 2 Januari) membuka payung di Pohon Payung, Bubur Lambuk pada bulan Ramadan menyalakan fanus di wakaf, Kuih Raya menyalakan pelita di gerbang panjut, dan Kibar Bendera pada bulan kemerdekaan menaikkan Jalur Gemilang.
- Empat corak topi: Titisan hujan, Bulan sabit, Anyaman ketupat dan Jalur Merdeka.

### Diubah

- Rupa ringan: pelanggan di Bengkel Motor Raju tidak lagi berulang-alik di hadapan pintu semasa menunggu parselnya.
- Rupa ringan: serah terima di serambi yang dilindungi bayang bangunan kini lebih terang, jadi muka pelanggan dan wangnya jelas.
- Notis berkala menunggu sehingga panel tempat ditutup, jadi ia tidak menutup pemandangan di Dataran atau tamat tanpa dibaca.

### Dibaiki

- Acara tengkujuh yang sudah tamat sebelum Krismas tidak dibuka semula pada bulan Januari.
- Apabila grafik realistik tersekat semasa memuat, skrin pembuka menyebut punca sebenar dan memberi butang "Guna rupa ringan". Pada telefon, muat semula selepas tersekat memakai rupa ringan dengan sendirinya.

## [0.23.0] — 2026-12-26

### Ditambah

- Acara Hadiah Krismas, hingga 1 Januari: ambil hadiah di bawah pokok Krismas di Dataran, sebelah gudang, dan hantar kepada sembilan penduduk, tiga sekali jalan. Setiap hadiah yang sampai menyalakan satu tingkat lampu pokok. Selepas semuanya sampai, kurier menyalakan bintangnya dan menerima RM100, corak topi Kepingan salji dan kenangan dalam profil. Butang Acara berada dalam telefon, untuk permainan solo.
- Kerjaya 50 level. Setiap kenderaan dan kemudahan dibuka pada levelnya, bermula dengan E-Skuter pada Lv.3, motor Lv.5, kereta Lv.10, van Lv.15 dan lori Lv.20, dan setiap naik level memberi wang. Simpanan lama mengekalkan semua yang sudah terbuka.
- Garis sasaran di bawah wang dan level: apa yang sedang dikejar, dan berapa lagi yang diperlukan.
- Tiga orang untuk ditemui. Abang Din di dalam gudang memberi nasihat, menetapkan sasaran dan menaik taraf gudang. Kak Lina di halaman menjual kenderaan, dan model seterusnya dipamerkan di sebelahnya bersama papan harga. Raju menunggu di depan bengkelnya.
- Profil menerangkan level, reputasi dan pangkat, menyenaraikan apa yang dibuka pada setiap level, dan memaparkan kalendar musim. Notis musim menyebut tarikh tamatnya.
- Topi keledar emas untuk kurier Lv.40.
- Tiga papan iklan di tepi jalan, termasuk satu ruang untuk penaja. Selepas hari kerja yang baik, ringkasan hari sekali-sekala mengajak pemain menyokong permainan ini; ajakan itu boleh ditolak.
- Resolusi menyesuaikan diri: apabila peranti tidak sempat melukis, permainan menurunkan ketajaman sedikit demi sedikit supaya kekal lancar.

### Diubah

- Van berharga RM5,500, dan palet dibayar RM48 hingga RM90, supaya wang dan level sampai pada masa yang sama bagi setiap kenderaan.
- Kereta trafik memberi laluan di simpang, dan berpatah balik lebih awal apabila hujung jalan dihalang kenderaan yang diparkir.
- Panel Raju, Abang Din dan Kak Lina duduk di sisi, dan kamera menghadap orang yang bercakap.

### Dibaiki

- Peti surat lumba, perabot taman dan dok sisi stor sejuk kini padat.
- Pelayan menolak badan permintaan yang terlalu besar dan menghadkan sambungan bagi setiap bilik.
- Permainan tidak lagi bermula dengan van yang menutup kurier.
- Notis musim tidak lagi menyentak telefon setiap saat semasa terpapar.
- Semua pejalan kaki rupa realistik dimuat pada skrin pembuka, dan wang COD serta pintu premis lebih ringan dilukis.

## [0.22.0] — 2026-12-25

### Ditambah

- Tutorial hidup: Abang Din menunggu di gudang, berjalan bersama kurier baharu, menunjuk ke meja isihan dan basikal, dan bercakap melalui belon kata. Jejak kuning di jalan dan anak panah menunjukkan arah, dan cara mengawal hanya diterangkan apabila pemain tersekat.
- Pesanan makanan dalam telefon: pukul 7 malam telefon berbunyi, dan butang Pesanan menyenaraikan gerai, alamat, jarak dan upah. "Terima" menghalakan papan arah ke gerai. Jika masih ada kerja lain, telefon menyebut apa yang perlu disiapkan dahulu. Untuk basikal dan motor dalam permainan solo.
- Pintu premis terbuka apabila penerima keluar dan masuk, kemudian tertutup semula: pintu rumah, pintu kaca klinik, dan pengadang bengkel serta kilang.

### Diubah

- Skrin telefon lebih lapang: satu butang gerak yang tidak beralih di penjuru (Lari atau BREK), dan butang kuning di sebelahnya hanya muncul apabila ada tindakan. Tenaga yang penuh dan alamat yang sudah tertulis pada papan arah tidak lagi diulang di bawah.
- Bonus, Mesej, Pesanan dan Lumba berkumpul dalam satu butang Telefon dengan nama penuh, apabila ada dua atau lebih.
- Petua Abang Din menjadi kad kecil di sisi, beredar sendiri, menunggu seminit sebelum yang berikutnya, dan tidak muncul semasa memandu kecuali tenaga hampir habis. Telefon memaparkan satu notis pada satu masa.
- Rupa ringan: pekerja kilang membawa kotak pukal masuk ke dalam, bukan lenyap sebaik menerimanya.

### Dibaiki

- Penerima tidak lagi menembusi dinding, pintu tertutup atau tiang semasa membawa parsel masuk, di semua sembilan alamat dan dalam kedua-dua rupa.
- Rupa realistik: di kedai, kafe dan bengkel yang terbuka, penerima meletakkan parsel dan kekal di dalam, bukan lenyap di depan mata.
- Rupa realistik: bumbung, tiang dan dinding gudang di antara kamera dan kurier menjadi kaca jernih, bukan corak titik berkotak.
- Kamera tidak lagi melepasi dinding gudang ketika kurier berada di dalam.
- Telefon kecil: nama pada papan arah tidak lagi terpotong, semua butang serah terima kelihatan tanpa menatal, dan butang sentuh tidak lagi terjulur di tepi peta.
- Telefon: "Naik ke Lv." dan misi yang selesai sentiasa kelihatan, bersama hasil serahan.
- Rupa ringan: rambut pekerja gudang tidak lagi terkeluar dari topi keselamatan.

## [0.21.0] — 2026-12-25

### Ditambah

- Lumba Risalah: naik basikal, lalu di lima peti surat dalam susunan pilihan anda, kemudian balik ke gudang secepat mungkin. Laluannya sama untuk semua pemain dan bertukar setiap tengah malam. Ahli papan pendahulu bersaing pada papan masa hari itu; pemain lain menyimpan masa pada peranti sendiri. Jam permainan berhenti sepanjang lumba.
- Cerita pelanggan: selepas tiga kunjungan ke alamat yang sama, penghuninya menghantar mesej. Kemudian mereka meminta anda membawa barang kepada jiran, dan akhirnya memberi hadiah. Sembilan penghuni, tiga bab setiap seorang.
- Musim Krismas, 18 Disember hingga 1 Januari: salji turun di seluruh bandar, bumbung, pokok dan halaman memutih, dan kalungan berlampu dipasang di tiang jalan. Hujan petang menjadi salji lebat dengan jalan yang tetap licin. Setiap pelanggan memberi hadiah RM2.
- Musim mengikut tarikh sebenar. Bulan Kemerdekaan: Jalur Gemilang di tiang lampu, dan tip RM1 daripada setiap pelanggan. Ramadan: bulan dan bintang bercahaya, gerai membuka pesanan dari 4 petang. Syawal: ketupat, dan duit raya RM2 daripada setiap pelanggan. November hingga Januari: hujan petang dari 3 hingga 6, dengan tip RM1 ketika hujan.
- Skrin pembuka, skrin muat dan menu mengikut musim: gambar kurier di jalan bersalji, senja Raya dan Ramadan, Jalur Gemilang atau hujan tengkujuh, hiasan pada bucu kotak dan ucapan musim. Hanya gambar musim itu dimuat turun.
- "Yang baharu" di menu: sejarah kemas kini untuk pemain, dengan tanda versi selagi belum dibaca.

### Diubah

- Pesanan makanan dibawa dalam beg plastik berjalur yang digenggam dengan satu tangan, bukan kotak parsel. Penerima menyambutnya dengan satu tangan dan membawanya masuk. Kiriman pelanggan kepada jiran kekal sebagai kotak.
- Rupa ringan: orang yang dilanggar kini jatuh terduduk, menahan badan dengan tangan, terbaring, bangun dan bercekak pinggang. Dahulu badannya rebah lurus seperti papan.
- Rupa ringan: kurier yang berdiri lama mengalih berat badan dan menoleh ke sekeliling.

### Dibaiki

- Kenderaan tidak lagi boleh dibawa masuk ke dalam gudang. Empat tiang besi di pintu menahan basikal hingga lori, manakala kurier dan pekerja lalu di celahnya. Semasa memandu, papan arah menunjuk ke petak letak dan bukan ke meja isihan. Kenderaan yang tersimpan di dalam gudang dipindahkan ke petaknya.
- Kurier tidak lagi menembusi kereta di jalan, atau kereta, van dan lori miliknya yang diparkir. Orang awam mengelilingi seluruh panjang lori, bukan bahagian tengahnya sahaja.
- Pam minyak, pengecas, tiang kanopi, batang pokok, palet gudang dan perabot halaman kilang kini padat.
- Penerima tidak lagi berdiri di dalam dinding rumahnya apabila kurier rapat ke pintu.
- Kereta yang diparkir rapat ke dinding dinaiki dari pintu kiri, bukan menembusi dinding.
- Rupa ringan: kurier berlari dengan badan tegak dan lutut yang betul, bukan separuh mencangkung.
- Butang "Pasang" dalam Tetapan tidak lagi hilang tanpa mesej. Pemain diberitahu bahawa telefon sedang memasang, sudah siap atau dibatalkan, dan Android tanpa tawaran pasang mendapat langkah manual.
- Hujung jari tidak lagi menembusi skrin telefon di meja isihan, dan kamera tidak lagi melalui muka kurier semasa mendekati telefon.

## [0.20.0] — 2026-12-25

### Ditambah

- Kad pukul 9 malam mempunyai butang "Kongsi hasil": gambar label dengan foto serahan terakhir, pendapatan dan bilangan parsel hari itu. Gambar dibuat pada peranti anda sahaja.
- Telefon Android bergetar semasa melanggar, menyerah parsel dan mengutip COD. Boleh dimatikan dalam Tetapan.
- Kurier upahan: selepas gudang dinaik taraf, lima calon boleh diambil bekerja dengan kenderaan yang anda tidak pandu. Hasil tolak gaji masuk pukul 9 malam, dan kenderaan mereka tetap perlu diservis. Dua cawangan memberi tempat tambahan.
- Hantar makanan dari Gerai Pak Mat dan Warung Tepi Jalan, 7 malam hingga 1 pagi, untuk basikal dan motor. Upah mengikut jarak, tambah 50% jika sampai dalam 3 minit.
- Permainan solo boleh dibuka tanpa internet selepas lawatan pertama yang lengkap. Versi baharu tetap diterima sebaik ada sambungan.
- Tetapan menawarkan "Pasang permainan" pada pelayar yang menyokongnya, dan menunjukkan caranya pada iPhone.
- Main bersama: butang Isyarat menghantar satu daripada enam mesej tetap, seperti "Ikut saya" dan "Tunggu saya", kepada semua pemain sebilik.

### Diubah

- Harga kenderaan diturunkan supaya setiap jenis kenderaan boleh dicapai dalam beberapa jam bermain: kereta dari RM2,800, van RM6,500 dan lori RM18,000. Bayaran serahan tidak berubah. Harga naik taraf dan servis turut berkurang kerana ia mengikut harga kenderaan.
- Penyisih automatik di gudang kini RM4,000.

### Dibaiki

- Permainan tidak lagi terhenti seketika ketika pertama kali naik kenderaan. Topi keledar kini disediakan semasa skrin muat.
- Menekan Batal semasa serah terima tidak lagi menukar keadaan pelanggan, dan wang COD yang sudah dikutip tidak diminta sekali lagi.
- Baki yang sama dengan harga kini sentiasa cukup untuk membeli. Dahulu pecahan sen boleh menolak pembelian dengan mesej "Kurang RM0.00".

## [0.19.1] — 2026-12-25

### Ditambah

- Sandaran harian: salinan kemajuan online, papan pendahulu, maklum balas dan kiraan pemain dikunci pada pelayan, kemudian disimpan di pelayan kedua selama 30 hari. Dasar Privasi menerangkannya.
- Pautan sokongan sukarela ke SociaBuzz dalam menu dan Tetapan. Ia tidak memberi kelebihan dalam permainan.
- Papan pemuka pemilik menunjukkan masa sandaran terakhir dan sebab jika ia gagal.

### Dibaiki

- Pautan sokongan dalam menu tidak lagi menolak nombor versi keluar dari skrin telefon.

## [0.19.0] — 2026-12-25

### Ditambah

- Pelanggaran mengikut hentaman sebenar: terkena tiang, tembok atau kereta dengan laju menjatuhkan penunggang basikal dan motor. Kurier bangun sendiri dan naik semula. Kereta, van dan lori berhenti mengejut.
- Pejalan kaki tidak lagi mengelak serta-merta. Orang yang dilanggar jatuh, bangun dan memarahi kurier. Reputasi berkurang dan pampasan kecil dibayar. Tiada kecederaan.
- Kereta yang dilanggar berhenti sekejap dengan lampu kecemasan dan hon.
- Parsel mudah pecah: ditanda di meja isihan. Jika kurier jatuh semasa membawanya, bayarannya separuh dan reputasi berkurang.
- Rupa realistik: cat kenderaan bercalar apabila keadaannya merosot, dan bersih semula selepas dibaiki.
- Rupa realistik: daun kering, sampah kecil dan poster kini ada di seluruh bandar, dengan bunting di lima belas tempat lagi.

## [0.18.0] — 2026-12-25

### Ditambah

- Kedai topi keledar di bengkel: tujuh warna, lima corak (jalur, petak, songket, bunga raya) dan empat visor. Gaya dicuba terus pada kurier sebelum dibeli, dan pemain lain nampak topi itu dalam main bersama. Topi asas kekal percuma; gaya tidak memberi kelebihan.
- Rupa ringan: kurier kini memakai topi keledar semasa menunggang basikal dan motor.
- Kiraan pemain tanpa nama: permainan memberitahu pelayan bahawa seorang pemain sedang bermain, tanpa nama, nombor pemain atau kemajuan. Butirannya dalam Dasar Privasi.
- Papan pemuka pemilik di `/pemilik`: bilangan pemain sekarang, hari ini, minggu ini dan bulan ini, carta harian, waktu paling ramai, maklum balas yang boleh ditapis dan ditanda selesai, serta jadual kedudukan.

### Diubah

- Meter laju bulat yang besar diganti dengan meter kecil yang mengikut kenderaan: digital untuk basikal dan motor elektrik, jarum untuk kenderaan petrol. Motor elektrik turut mendapat meter digital pada hendalnya.
- Skrin permainan lebih lapang: tekan peta mini untuk membuka peta penuh, dan tekan kad wang untuk membuka profil. Butang Simpan kini berada dalam profil, dan Menu tetap menyimpan sebelum keluar.
- Selepas 9 malam, waktu gudang dibuka hanya ditulis sekali, pada kad tugasan.
- Peta dibuka terus pada skrin semasa berjalan, sama seperti di atas kenderaan.
- Rupa realistik: badan kapcai dibina semula dengan panel berlipat dua warna, rim sukan, brek cakera hadapan dan pelekat.

### Dibaiki

- Cara berjalan: lutut kini lurus semasa memijak dan tumit mendarat dahulu. Larian lebih melantun.
- Genggaman telefon di meja isihan: tapak tangan berada di belakang telefon, bukan terbuka di sebelahnya.
- Serah terima: kurier melambai memberi salam dari laman, bukan mengetuk udara, dan memandang penerima sehingga kotak bertukar tangan.

## [0.17.0] — 2026-12-25

### Ditambah

- Pandangan penunggang: lihat jalan dari mata kurier semasa memandu. Tukar dengan kekunci V atau butang mata pada skrin. Pilihan diingat oleh peranti.
- Rupa realistik: meter sebenar pada hendal motor dan papan pemuka kereta, van dan lori semasa pandangan penunggang.
- Permainan baharu dibuka dengan kamera turun dari atas bandar ke gudang. Ketik skrin atau tekan mana-mana kekunci untuk melangkaunya. Tetapan "Kurangkan pergerakan" mematikannya.
- Basikal elektrik moden dengan skrin digital: jam, kelajuan dan bar. Motor elektrik prestasi turut mendapat skrin yang sama.
- Topi keledar mengikut kenderaan: topi berlubang angin untuk basikal, muka terbuka untuk kapcai dan skuter, muka penuh untuk motor besar.
- Rupa realistik: jalan di hadapan gudang kini ada bunting, daun kering di tepi bebendul dan poster pada tiang lampu.

### Diubah

- Kapcai dan motor elektrik prestasi dibentuk semula. Gambar pembuka, gambar kongsi dan kad kenderaan memakai model baharu.

### Dibaiki

- Kaki tidak lagi melipat seperti patah semasa naik dan turun basikal atau motor.
- Rambut ekor kuda tidak lagi menembusi topi keledar.
- Lampu belakang lori tidak lagi terapung, dan tulisan pada belakang peti tidak lagi terlindung tali.

## [0.16.1] — 2026-12-25

### Dibaiki

- Permainan yang dibuka dalam dua tab: tab yang menunggu di menu mengambil kemajuan terkini dan tidak lagi menindihnya, dan amaran "dibuka di tab lain" kekal kelihatan semasa menghantar.
- "Log masuk Google semula" dengan akaun Google yang salah ditolak dengan sebabnya dan tidak lagi memindahkan pautan kemajuan.
- Notis pelanggan tetap tidak lagi menggantikan notis ganjaran misi.
- Telefon: notis ganjaran misi dan naik level yang tiba semasa serah terima kekal sehingga panel ditutup dan sempat dibaca.
- Rupa realistik: tekstur yang gagal dimuat dicuba semula, dan geometri kenderaan lama dilepaskan apabila kenderaan ditukar.
- Kereta di jalan memintas kenderaan yang anda parkir semasa menghantar, dan tidak lagi melaluinya.
- Kedai, klinik dan kilang tidak lagi menulis "Tiada orang di rumah" apabila penerima tiada.
- Telefon melintang: kad tutorial duduk di sebelah peta kecil dan tidak lagi menutup pemain atau kenderaannya.
- Main bersama: nama pemain tidak lagi tersembunyi di bawah peta kecil.
- Rupa ringan: pemain lain dan penerima parsel mempunyai bayang di kaki.
- Bengkel di telefon: arahan membawa kenderaan memenuhi lebar panel.
- Memulangkan parsel gagal terus dari tangan tidak lagi merosakkan simpanan, dan simpanan yang sudah terjejas boleh dibuka semula.
- Kenderaan elektrik boleh dinaiki semula di stesen cas walaupun bateri belum penuh atau wang tidak cukup.
- Kenderaan dan pemain berhenti apabila anda bertukar tetingkap (Alt+Tab), dan tidak lagi bergerak sendiri.
- Solo: jam permainan dan masa parsel ekspres berhenti semasa tab tersembunyi, telefon dikunci, menu dibuka atau permainan ditutup.
- Bayaran tunai bagi beberapa parsel sentiasa menunjukkan baki yang betul antara tiga pilihan.
- Bermain di dua tab: tab lama tidak lagi menindih kemajuan tab baharu.
- Kedudukan pemain tidak lagi berubah ke gudang apabila akaun diselaraskan di menu.
- Main bersama: masuk semula ke bilik tidak lagi meninggalkan parsel hantu, dan parsel yang belum bertolak pada 9 malam kembali ke rak.
- Main bersama: sambungan yang tersekat seketika tidak lagi mengundurkan kenderaan atau mengeluarkan pemain dari bilik.
- Akaun yang dipindahkan ke peranti lain boleh dilupakan di peranti lama, dan akaun yang dipadam tidak dicipta semula.
- Telefon: butang naik kenderaan berfungsi semasa ibu jari satu lagi memegang kayu bedik, dan butang menyebut kenderaan sebenar.
- Setiap palet lori dikira sebagai satu serahan. Lori tidak lagi hilang seketika semasa palet dimuat.
- Rupa ringan: dinding kilang tidak lagi menutup lori semasa anda mengundur ke dok.
- Tutorial bersambung selepas profil, menu atau muat semula, dan arahannya betul apabila pelanggan menolak atau alamat sudah tutup.
- Peta dan ringkasan 9 malam tidak lagi tertutup bersama. Esc menutup panel stesen minyak.
- Skrin pembuka dan ralat grafik sentiasa menunjukkan sebab serta butang Muat semula, termasuk pada telefon melintang.
- Rupa ringan: langit dan cahaya terus bergerak selepas kembali dari menu.

## [0.16.0] — 2026-12-24

### Diubah

- Rupa baharu: menu ialah sisi kotak kurier kuning, dan setiap pilihan ialah petak pada label penghantaran.
- Skrin pembuka mencetak kod bar dari kiri ke kanan semasa bandar dimuat.
- Panel gudang, serah terima, stesen, bengkel dan profil dicetak atas kertas putih. Setiap parsel mempunyai kod bar nombor penjejakannya.
- Ringkasan manifest dan tamat hari menjadi resit bercop.
- Peta terang seperti peta telefon biasa. Papan hijau kini untuk arah jalan sahaja.
- Peta dan meja isihan sebentuk dengan telefon sebenar, menegak pada komputer dan melintang pada telefon.
- Meter laju ialah dail berjarum dengan skala mengikut kenderaan yang dipakai.
- Kad bonus harian menjadi kad cop kertas. Ia mengecil apabila anda membuat perkara lain, dan butang hadiah di bar atas membukanya semula.
- Kad kongsi pautan memakai rupa yang sama.

## [0.15.0] — 2026-12-24

### Ditambah

- Peta dibuka pada telefon di tangan kurier.
- Stesen minyak dan stesen cas: kamera mendekati pam dan kenderaan semasa anda mengisi atau mengecas.
- Bunyi kampung: ayam berkokok pada waktu pagi, ayam berketak di kebun, dan air mengalir berhampiran sungai.

### Diubah

- Kemudi kenderaan bertindak balas lebih cepat. Semasa berlari, kurier dan kamera membelok lebih cepat.

### Dibaiki

- Pokok di antara kamera dan pemain menjadi lutsinar, jadi daun tidak lagi menutup jalan.
- Dinding di sebelah kamera menjadi lutsinar di selekoh dan lorong, jadi titik buta berkurang.
- Main bersama: selepas sambungan atau pelayar tersekat seketika, pemain lain muncul semula tanpa permainan tersentak.

## [0.14.0] — 2026-12-24

### Ditambah

- Di meja isihan kurier mengangkat telefon dan memilih parsel pada skrinnya. Setiap imbasan berbunyi.
- Telefon berdering apabila pelanggan menelefon.
- "Ambil bukti" membuka kamera telefon dan menyimpan foto sebenar penerima bersama parsel dalam panel serah terima.
- COD: pelanggan menghulur wang kertas RM20, RM50 atau RM100, dan kamera melihat ke tangannya sebentar.
- Bengkel: kamera mengelilingi kenderaan semasa anda memilih naik taraf.

### Diubah

- Skrin pembuka memuat seluruh permainan. Menu, Permainan Baru dan Main bersama tidak lagi memuat apa-apa selepas itu.

### Dibaiki

- Membuka laman tepat semasa versi baharu diterbitkan tidak lagi memaparkan "Permainan tidak dapat dimuatkan"; laman memuat semula sendiri.

## [0.13.2] — 2026-12-24

### Diubah

- Basikal dan motosikal dinaiki dari belah yang paling dekat dengan anda. Kurier tidak lagi mengelilinginya dahulu, dan turun di sebelah kiri.
- Rupa ringan: jalan lebih terang pada waktu malam dan semasa hujan.

### Dibaiki

- Lampu depan menyuluh jalan di hadapan semua kenderaan pada waktu malam dan hujan. Dalam rupa ringan, basikal, kereta, van dan lori sebelum ini tiada lampu depan.
- Lampu isyarat kekal merah, kuning dan hijau pada waktu malam, bukan putih.
- Rupa ringan: dinding yang dilihat dekat tidak lagi berbelang.
- Rupa ringan: penerima memegang parsel yang diserahkan dan membawanya masuk. Sebelum ini parsel hilang dan penerima terlompat ke pintu.

## [0.13.1] — 2026-12-24

### Diubah

- Main bersama: watak di belakang menu memakai pilihan anda terus, dan pilihan bermula dengan watak solo anda.
- Main bersama: susun atur sama seperti menu lain, dengan butang kembali di atas dan dua lajur pada telefon.
- Bilik online dibuka dari atas supaya kod bilik terus kelihatan.
- Skrin pembuka baharu: gambar sebenar permainan memenuhi skrin, bar menunjukkan kemajuan sebenar, dan logo serta tajuk kekal di tempatnya apabila menu muncul. Skrin muat memakai gambar yang sama.
- Menu rupa realistik sentiasa pada cahaya petang. Apabila permainan bermula, matahari bergerak ke jam permainan anda.
- Pautan yang dikongsi di WhatsApp dan Facebook memaparkan gambar permainan.

### Dibaiki

- Bar muat tidak lagi kembali ke 0% selepas menekan Mula Misi.
- Borang Permainan Baru tidak lagi terkeluar dari tepi kanan telefon menegak.

## [0.13.0] — 2026-12-24

### Ditambah
- Log masuk dengan Google (pilihan): wang, tahap dan kenderaan boleh dibuka di telefon atau komputer lain. Hanya hash nombor akaun disimpan. Dasar Privasi dan Terma dikemas kini.
- Kad kehadiran: satu cop bagi setiap hari sebenar anda bermain solo, dari RM10 hingga RM80 pada cop ketujuh. Cop tidak hilang jika terlepas sehari.
- Pelanggan tetap: setiap alamat mempunyai penghuni bernama. Selepas 5, 15 dan 30 kunjungan mereka memberi tip RM1 hingga RM3. Kemajuan dipaparkan dalam Profil.
- Panggilan pelanggan: semasa anda di jalan, seorang pelanggan kadang-kadang meminta parselnya didahulukan sebelum waktu tertentu dengan bonus RM4 hingga RM10. Bermula selepas tiga serahan.
- Rupa ringan: dalam gudang kini terang dan seragam kurier jelas, siang dan malam.
- Rupa realistik untuk telefon dan tablet yang kuat, dengan jadual mutu yang lebih ringan. Telefon lemah, bermemori kecil atau yang menjimatkan data kekal memakai rupa ringan, dan telefon yang kehabisan memori kembali ke rupa ringan sendiri.

### Dibaiki
- Gudang dalam rupa ringan: bumbung kekal kelihatan dari dalam, dan bahagian dalam diterangi semasa hujan dan malam.
- Rupa ringan: kedai menurunkan pintu gulung pada pukul 8 malam, sama seperti waktu alamatnya tutup.
- Rupa ringan: stesen yang ditelan kabut dan isi gudang di belakang dinding tidak lagi dilukis, jadi telefon bekerja lebih ringan.
- Kamera menetap sama pantas pada komputer yang perlahan.
- Kamera terus berada di belakang pemain selepas tidur atau memuat simpanan, bukan terbang merentas bandar.
- Rupa ringan: kasut tidak lagi tertanam di kaki lima dan jalan, dan pemain, kenderaan serta trafik mempunyai bayang di bawahnya, termasuk pada telefon.
- Rupa realistik: kedai menurunkan pintu gulung selepas pukul 8 malam dan orang di dalamnya pulang. Kopitiam kejiranan buka lebih lewat.
- Rupa realistik: koridor flat dan bengkel berlampu waktu malam, pemain dan pekerja tidak lagi gelap di dalam gudang, dan petak palet dicat penuh.
- Rupa realistik: setiap alamat mempunyai penerima yang berbeza.

## [0.12.0] — 2026-12-23

### Ditambah
- Petak bertanda di hadapan gudang: petak kecil untuk basikal dan motosikal, petak besar untuk kereta, van dan lori.
- Tutorial penghantaran pertama dalam 8 langkah untuk kurier baharu, boleh dilangkau dan diulang dari Tetapan.
- Petua sekali sahaja apabila ciri baharu mula relevan: tenaga, van, lori, ekspres dan kenderaan yang mampu dibeli.
- Pengedar menunjukkan beza laju, muatan dan parsel berbanding kenderaan semasa.
- Waktu malam: rumah dan kedai tutup pukul 8 malam, kerja tamat pukul 9 malam dengan satu ringkasan hari. Penunjuk di bawah jam bertukar hijau, kuning dan merah mengikut jarak ke gudang.
- Parsel yang dibawa balik sebelum 9 malam menunggu di gudang untuk esok. Parsel yang lewat diberikan kepada kurier lain dan menolak 2 reputasi setiap satu, paling banyak 10 sehari; hari pertama amaran sahaja.
- Kerja malam ke kilang dan stor untuk van dan lori sahaja, dengan bayaran +50%.
- Bilik sewa di Flat Sri Mawar untuk tidur ke pagi, dan gerai makan yang menjadikan tenaga lari lebih tahan.
- Bengkel Motor Raju menaik taraf dan menservis semua kenderaan. Kenderaan yang haus memecut lebih perlahan.
- Gudang boleh dinaik taraf dalam tiga tahap: rak dinding, kaunter ekspres dan penyisih automatik. Setiap tahap menambah parsel dan perabot yang kelihatan.
- Pekerja gudang memuat kereta dan van yang diletak di petak bertanda; pada tahap tiga mereka memuat palet ke lori dengan troli angkat. Berdiri di belakang kenderaan untuk membantu supaya kerja lebih cepat.
- Papan arah dan peta menunjukkan jalan ke bilik sewa, bengkel dan gerai.
- Telefon dimainkan secara melintang: Android dikunci melintang dalam skrin penuh, dan telefon yang menegak diminta berpusing sementara jam solo berhenti.

### Diubah
- Butang "Tamat kerja" dan bonus pulang RM10 dibuang; hari tamat sendiri pukul 9 malam.
- Naik taraf kenderaan berpindah dari meja gudang ke bengkel. Meja gudang masih menunjukkan harga dan kesannya.
- Main bersama: selepas 9 malam parsel siang kembali ke rak bilik, dan kerja malam mengikut peraturan yang sama.

### Dibaiki
- Kenderaan yang ditukar di Pengedar muncul di petak hadapan gudang, bukan di tengah simpang.
- Halaman gudang dalam rupa ringan bersimen.

## [0.11.1] — 2026-12-23

### Dibaiki
- Kamera tidak lagi masuk ke dalam badan van atau lori, atau terperangkap di belakang kabinet tukar bateri.
- Kenderaan pada permulaan permainan menghadap jalan, dan kenderaan panjang boleh dinaiki dari sisi belakang.
- Parsel tidak lagi boleh diserahkan dari petak parkir di Pusat Industri Timur dan Bengkel Motor Raju.
- Kotak pukal diterima dan dibawa masuk oleh penerima atau pekerja kilang; sebelum ini kotak itu hilang.
- Bateri dan bayaran cas hanya bergerak selepas kabel dicucuk. Panel stesen tidak lagi menulis "Penuh" semasa mengisi.
- Bumbung gudang kekal kelihatan dari dalam, hujan tidak lagi turun di dalam gudang, dan papan jadual tidak menutup kurier.
- Apron, kot putih dan ves kerja penerima dalam rupa ringan membalut badan, bukan blok di dada.
- Notis menyebut kenderaan sebenar (basikal, van, lori), nama penerima sepadan dengan jantina, dan kad tugas menyuruh tutup manifest semasa pulang.
- Permainan tidak lagi membeku selepas malam dilangkau ke pagi pada peranti perlahan.
- Kamera kekal menghadap arah pejalan kaki selepas simpanan dimuat atau kedudukan online dibetulkan.

## [0.11.0] — 2026-12-23

### Ditambah
- Satu akaun: wang, kenderaan dan tahap dikongsi antara solo dan main bersama. Penggabungan pertama menyimpan semua kenderaan dan baki yang lebih tinggi. Solo masih boleh dimain tanpa internet.
- Papan pendahulu mengira penghantaran solo dan bersama, dengan penapis Semua, Solo dan Bersama. Pemain solo memilih sendiri untuk menyertainya.
- Waktu kerja 8 pagi hingga 9 malam. Selepas itu rumah dan pejabat tutup; kedai, klinik dan kilang masih menerima dengan bayaran +50%. Parsel yang tidak sempat dihantar boleh dipulangkan ke gudang tanpa denda.
- Solo: "Tamat kerja" menunjukkan ringkasan hari dan melangkau malam ke pukul 8 pagi. Online: malam berlalu tiga kali lebih laju.

## [0.10.1] — 2026-12-23

### Dibaiki
- Fail yang gagal dimuat turun kerana gangguan sekejap dicuba semula hingga tiga kali.
- Jika permainan masih tidak dapat dimuatkan, mesej dan butang "Muat semula" dipaparkan, bukan skrin kosong.

## [0.10.0] — 2026-12-23

### Ditambah
- Aksi stesen dengan tangan: kurier mengambil muncung minyak, palam cas atau bateri, kemudian memulangkannya.
- Pautan penguji `?penguji`: semua kenderaan, kawasan dan wang dibuka, dengan simpanan berasingan.
- Papan pendahulu online, jemputan bilik melalui pautan, dan halaman privasi, terma dan kredit.
- Penerangan cara reputasi dikira dalam panel Profil.
- Amaran sebelum memilih Realistik pada peranti yang tidak sesuai, dan panduan menghidupkan kad grafik bagi enam pelayar.

### Diubah
- Kotak ditampung dari bawah mengikut saiz kurier; timbunan mengecil ke atas; bakul bagi muatan banyak.
- Penghuni memegang kotak sebelum kurier melepaskannya.
- Rupa dunia bermula semula pada Automatik untuk semua peranti.
- Skrin muat kekal sehingga gambar pertama siap dilukis, jadi bandar tidak lagi beku selepas dibuka.
- Nombor versi dibaca daripada `package.json` sahaja.

## [0.1.0-alpha] — Belum dikeluarkan

Vertical slice mudah alih (Pelan 004 & 005).

### Ditambah
- **Stesen minyak dan EV (Pelan 053):** isi minyak kini boleh RM10, RM20 atau penuh dengan sebut harga dan meter tangki; panel cas dan tukar bateri menunjukkan meter bateri, anggaran masa dan kos. Stesen minyak direka semula dengan kanopi 11 × 7.5 m, tiang, pulau pam, papan harga sebenar, kedai berkaca dan papan nama "Kedai Stesen"; stesen cas mempunyai kanopi nipis dengan panel suria condong, dua pengecas 1.7 m dan petak bertanda kilat; stesen tukar mempunyai kabinet 8 slot berpintu dengan lampu status. Lampu stesen menyala waktu malam melalui `dayPhase(...).lampsOn`. Tiga kumpulan stesen dinamakan mengikut `station.id` (≤ 3 mesh, 1,200–6,000 segi tiga setiap satu).
- **Pejalan kaki bandar (Pelan 054a):** 24 pejalan kaki beranimasi (`idle`/`walk`) berjalan di kaki lima mengikut masa (puncak pagi 7–9, malam sunyi, hujan separuh), melintas jalan bila ruang kosong dan kereta NPC berhenti memberi laluan. Tiga warna baju bagi setiap model melalui satu shader instans; keseluruhan pejalan kaki dilukis dalam 3 draw call. Kamera serah terima kini memutarkan titik pandang ke tengah kurier–penerima supaya kurier tidak menutup penerima, dan tongkat lengan penerima perempuan Mini dibuang tanpa menukar warna baju ungu.
- **Pilih watak (Pelan 052):** Dalam set Mini, pilih kurier lelaki atau perempuan dan seragam biru, hijau atau merah. Lihat pratonton 3D sebelum memulakan misi solo, atau tukar rupa di Tetapan. Pilihan lobi online diingati berasingan daripada simpanan solo.
- **Sambung semula online (Pelan 049):** Selepas gangguan rangkaian, pemain kekal di bandar sementara permainan cuba menyambung semula. Bilik menahan parsel dan kedudukan sehingga 60 saat. Keluar ke lobi melepaskan parsel dan membolehkan pemain masuk semula dari titik mula. Dalam landskap telefon, papan bilik dan label pemain tidak menutup panduan arah.
- **Penghantaran bersama (Pelan 048):** Ambil parsel daripada kolam bilik yang sama, serahkan penghantaran biasa atau COD, dan lihat kiraan penghantaran serta baki wang dalam papan bilik dan lobi. Ganjaran online tidak mengubah simpanan solo.
- **Bandar bersama (Pelan 047b):** Pilih kenderaan di lobi dan masuk bandar untuk melihat pemain lain pada jalan dan minimap. Keluar ke lobi tanpa meninggalkan bilik. Bandar online tidak mengubah simpanan solo.
- **Lobi Main bersama (Pelan 047a):** Jika pelayan online dikonfigurasi, cipta bilik atau sertai dengan kod enam aksara dan lihat siapa yang berada dalam bilik. Tiada akaun diperlukan. Simpanan solo kekal berasingan.
- **Stesen cas dan tukar bateri (Pelan 044):** Cas e-moto di barat laut atau tenggara, atau tukar bateri serta-merta di tengah bandar dengan bayaran dua kali kos cas. Bengkel gudang mengecas lebih perlahan; berhenti awal hanya membayar tenaga yang sudah dicas. Minimap membezakan stesen cas, tukar dan minyak, sementara panduan bateri lemah menunjukkan stesen tenaga yang sesuai. Pam minyak kini khusus untuk petrol. Bateri separa dan baki wang kekal selepas muat semula tanpa perubahan format simpanan v1.
- **Lori + kawasan industri timur (Pelan 043):** Lori Kargo 3 Tan boleh dibeli di Pengedar pada Lv.6 dengan RM42,000. Lori membawa 4–8 palet dari meja isihan ke tiga kilang melalui jalan industri 18 m. Parkir seluruh lori di dalam dok, kemudian pilih **PUNGGAH PALET** dari tempat duduk pemandu. Minimap menunjukkan jalan dan dok kilang. Simpanan v1 lama kekal serasi; pemilikan lori, kargo palet dan kedudukan di kawasan industri dipulihkan melalui **Teruskan**.
- **Van + kerja pukal (Pelan 042):** Van Kargo 2.0 (RM16000, petrol, 22 m/s, muatan 400 L · 250 kg, RM0.92/km) boleh dibeli di Pengedar sebagai kumpulan "Van". Meja gudang dengan van menjana 3–6 kotak pukal (64–96 L, 20–45 kg, RM18–45 + 60–89 XP sebuah) yang hanya muat dalam van — kenderaan lain kekal parsel biasa, dan kotak pukal ditanda "Pukal" (plus "Perlu van" bila kenderaan aktif bukan van). Kotak pukal hanya ke 7 zon perniagaan (termasuk Pusat Industri Timur, `receiverHome: false`): pekerja premis muncul di pintu hanya bila ada kotak pukal untuk zon itu dalam kargo; mood serah terima sentiasa "home". Satu kotak di tangan: kadbod besar dipegang dua tangan (tiada guni), jalan maksimum 75% laju biasa tanpa lari. Van dipaparkan dengan model `car-kit/delivery.glb` (Kenney CC0, saiz trafik 1.9 × 1.95 × 4.8 m), 4 roda berputar, jalur amber di sisi sebagai identiti kurier (tiada kotak bumbung), kamera 6.5 m. HUD menunjukkan "Memandu Van" dan kiraan kotak pukal. Simpanan: van dimiliki + aktif dengan kotak pukal dalam kargo bertahan melalui muat semula (e2e `simpanan-van-pukal.spec.ts`); simpanan lama tanpa `van-kargo` dan tanpa `Packet.bulk` dimuat tanpa ralat.
- **Kereta tahap 1–2 (Pelan 041):** Hatchback 1.3 (RM6000) dan Sedan 1.6 (RM10000) boleh dibeli di Pengedar gudang. Kereta ada model 3D sendiri (dicantum daripada kit kereta Kenney, cat aksen kurier), roda berputar semasa memandu, dan casis pemanduan dua bulatan supaya badan 4.4 m tidak menembusi dinding. Butang tindakan menjadi MASUK/KELUAR KERETA (pintu pemandu kanan, jatuh balik ke kiri), HUD memandu menunjukkan kelajuan dan baki minyak, dan meja gudang memberi 8 (Hatchback) atau 10 (Sedan) parsel mengikut kes terburuk setiap paket — kenderaan bukan kereta kekal 5. Tangki kosong membataskan laju kepada 1.6 m/s sehingga isi di stesen. Simpanan pra-041 (tiada kereta) dimuat tanpa ralat dan basikal kekal aktif.
- **Mini Characters menjadi watak lalai (Pelan 038b):** tanpa parameter URL permainan memuat Kenney Mini Characters (CC0) — kurier `character-worker.glb` dan penerima `character-female-a.glb`/`character-male-a.glb`. `?watak=quaternius` dan `?watak=asal` kekal berfungsi; bila aset sesuatu set tiada, permainan jatuh ke set yang di-commit (Mini → Quaternius), bukan Mixamo yang tidak ada dalam binaan awam. Laju langkah Mini disamakan dengan klip in-place supaya kaki tidak meluncur. Preload hanya memuat set lalai. ID, alamat, harga, fizik dan format simpanan tidak berubah.
- **Seni bina kod pemain (Pelan 039):** tiada perubahan permainan — `PlayerController.tsx` (901 baris) dipecah kepada modul `src/components/3d/player/` (input, gerakan kaki, kenderaan, peralihan, interaksi, pose penunggang, pose parsel, keadaan dunia, lampu) dengan satu objek keadaan dikongsi. Semua 739 ujian dan kontrak lulus tanpa pindaan jangkaan; draw call 71.8 lwn 72.2 dan FPS 216.1 lwn 216.7 (037) — dalam had ±2 draw call dan < 5% FPS.
- **Satu gaya seni untuk dunia kurier (Pelan 038):** watak pilihan `?watak=mini` (Kenney Mini Characters, CC0) dengan rangka siku/lutut tambahan dan IK; motor prosedur gaya Kenney menggantikan model skuter lama sebagai paparan (elektrik dan petrol dibezakan dengan tangki dan ekzos, bukan warna sahaja); zon bandar deterministik (menara di pusat, kedai dan gerai di jalan utama, rumah rendah di pinggir) dengan papan tanda Bahasa Melayu dan variasi genting pada bumbung sahaja. Quaternius kekal lalai; ID, alamat, harga, fizik dan format simpanan tidak berubah.
- **Sedia dimainkan sehingga ke hujung dunia (Pelan 037):** jalan grid kini bersambung pada jalan lingkar 160 m, setiap jalan berakhir pada simpang T dan jubin di luar lingkar dibuang. Dunia mempunyai empat tepi semula jadi — hutan di utara, sungai berpagar di timur, ladang sawit di selatan dan bukit di barat — dengan halangan pada ±169 m; simpanan lama yang berada di luar sempadan dibawa masuk ke dalam dunia. Bumbung gudang bertutup penuh dan kekal legap pada malam.
- **Terbit di GitHub Pages (Pelan 037):** `vite.config.ts` membaca `VITE_BASE_PATH`, `index.html` dan `manifest.json` memakai `%BASE_URL%` dan laluan relatif, dan setiap URL aset 3D melalui `assetUrl()`. Alur terbit ditambah dalam `.github/workflows/`.
- **Basikal dan motosikal (Pelan 036):** permainan baharu bermula dengan basikal. Di Pengedar gudang, pemain boleh membandingkan, membeli dan menukar motosikal petrol atau elektrik. Muatan dan tolok HUD mengikut kenderaan aktif. Stesen bandar menawarkan isi minyak dan cas. Simpanan v1 dengan skuter lama memulihkan pemilikan Gen-2, naik taraf dan baki bateri.
- **Kerjaya dan misi harian (Pelan 034):** apabila reputasi mencapai 20, Meja Sortir boleh menawarkan paket ekspres dengan had empat minit. Serahan tepat masa mendapat gandaan ganjaran, dan reputasi menaikkan pendapatan sehingga 25%. Misi harian memberi wang dan XP; kemajuan dipaparkan dalam Profil dan kekal selepas muat semula. Simpanan v1 lama masih boleh dimuat.
- **Ekonomi skuter (Pelan 033):** bateri susut mengikut jarak sebenar dan memperlahankan skuter apabila lemah. Bengkel di Meja Sortir menawarkan cas berbayar dan naik taraf muatan, pecutan dan bateri. Pembelian disimpan secara automatik tanpa menukar format simpanan.
- **Watak low-poly Quaternius (Pelan 031–032):** kurier dan penerima kini watak low-poly yang sepadan dengan dunia (Quaternius, CC0), dengan animasi CC0 sahaja. Bungkusan dipegang dengan dua tangan di hadapan dada, dan naik/turun motor kini beranimasi.
- **Kerjaya kurier (Pelan 029):** setiap serahan kini mengemas kini statistik dan reputasi (0–100, lima bintang). Serahan terus memberi +2, titip +1; parkir dalam kotak di alamat memberi +1 dan di luar kotak −2. HUD memaparkan bar XP dan bintang, notis `Naik ke Lv.N` muncul bila naik level, dan panel Profil menunjukkan jumlah penghantaran, kadar kejayaan dan pendapatan.
- **Simpanan tahan muat semula (Pelan 028):** permainan disimpan serta-merta bila tab disembunyikan atau ditutup, dan simpanan terbaharu sentiasa menang walaupun halaman dimuat semula sejurus selepas serahan. Kamera serah terima pada skrin lebar lebih rapat, dan gudang dilukis dengan lebih sedikit draw call (desktop ≤ 89 di semua alamat).
- **Skala dunia seragam (Pelan 025):** rumah dan bangunan mengikut nisbah model asal dengan satu faktor skala (7.8), jadi pintu setinggi kira-kira 2.1 m dan tingkap sama saiz di seluruh bandar. Kereta diparkir dan trafik bersaiz sebenar (4–4.8 m) serta sama untuk setiap jenis. Kereta trafik kini menjarakkan diri kira-kira 2 m dari bampar kereta di hadapan.
- **Suasana malam dan hujan (Pelan 024):** lampu jalan menyinari asfalt, tingkap terpilih bercahaya dan lampu motor menyala pada malam atau ketika hujan. Langit bertukar warna pada senja dan subuh. Hujan menambah garisan titis, kabus yang lebih dekat, asfalt lebih gelap dan bunyi yang mengikut tetapan Bunyi. Pilihan Kurangkan Gerakan menyembunyikan garisan tanpa mengubah cuaca.
- **Isi dunia (Pelan 023):** deretan rumah dengan jiran, pagar dan kereta diparkir; kedai berkanopi, tiang berwayar, lampu isyarat serta papan tanda jalan dalam Bahasa Melayu. Gudang pos mendapat dinding zink, pintu gulung dan van penghantaran tanpa mengubah ruang laluan.
- **Kamera berjalan kaki (Pelan 019):** kamera mengekalkan jarak asal berhampiran dinding. Hanya bangunan atau rumah yang menghalang pandangan antara kamera dan kurier menjadi separa lutsinar. Kamera motor dan serah terima tidak berubah.
- **Pilihan pelanggan (Pelan 018):** pelanggan boleh berada di rumah, tiada, diwakili jiran atau menolak paket. Titipan apabila penerima tiada mengurangkan ganjaran, dan ringkasan manifest memaparkan jumlah penolakan.
- **Bangunan Kenney (Pelan 016):** model GLB menggantikan kotak bangunan dan rumah alamat; lot kosong ditumbuhi pokok.
- **Kereta trafik (Pelan 015):** enam jenis kereta menggunakan model 3D Kenney Car Kit (CC0).
- **Trafik pintar (Pelan 014):** kereta berhenti di garis berhenti setiap simpang, tidak merempuh kereta di hadapan, dan berhenti bila pemain berada di hadapannya dalam lorong.
- **Watak realistik dan skuter sebenar (Pelan 012c):** kurier dan penerima kini manusia realistik (Mixamo) dengan animasi berjalan, berlari, memegang dan membawa kotak, mengambil barang dan menunggang. Motor ialah skuter elektrik penghantaran (Sketchfab, CC BY 4.0) dengan kotak penghantaran di rak. Kredit dalam Tetapan.
- **Jalan bandar (Pelan 012b):** jalan, simpang, kaki lima dan lampu jalan Kenney.
- **Watak sebenar dan interaksi fizikal (Pelan 012a + 013b):** kurier dan penerima kini watak 3D beranimasi (Kenney Mini Characters, CC0): berjalan, berlari, menunggang, memegang kotak dengan dua tangan, dan menghulur tangan semasa serahan. Kotak (1–3) atau guni (≥ 4) kelihatan di tangan; penerima COD menghulur wang kertas. Kamera serah terima sinematik membingkai kurier dan penerima; pada skrin lebar panel berada di kanan.
- **Siang hari (Pelan 011):** langit bergradien, kabus jarak jauh, cahaya matahari petang dengan bayang-bayang lembut (desktop; ditutup di telefon pada tetapan Sederhana), jalan asfalt kelabu, bangunan berwarna pastel, dan HUD legap supaya mudah dibaca.
- **Angkat dan bawa paket (Pelan 013a):** selepas Berangkat kurier memegang paket dan mesti meletakkannya dalam motor sebelum menunggang. Di alamat, paket diambil dari motor dan dibawa ke penerima. Tangan kosong di pintu = "AMBIL DI MOTOR". Paket di tangan disimpan bersama simpanan permainan.
- **Kandungan (Pelan 010):** 9 alamat penghantaran (sebelum ini 3), penerima dengan baju berbeza, dan minimap bulat (arah hadapan ke atas) yang menunjukkan jalan, gudang dan sasaran. Rumah dan penanda dilukis dengan instancing; lampu titik per zon dibuang. Draw call turun walaupun alamat bertambah.
- **Model kurier dan kapcai (Pelan 008a):** kurier bersendi dengan topi keledar, jaket bergaris dan beg kurier, beranimasi berjalan dan berlari, dan duduk di atas motor. Motor kini kapcai underbone dengan perisai kaki, lampu, ekzos dan kotak penghantaran di belakang. Semuanya dibina dengan kod, tanpa fail aset.
- **Rasa memandu (Pelan 009):** pecutan beransur hingga 90 km/j, luncur dan brek, belok bergantung laju, motor dan penunggang condong semasa membelok, roda berputar, FOV kamera melebar ikut laju, bunyi enjin (Web Audio, ikut tetapan Bunyi), dan HUD dalam km/j sebenar.
- **Trafik:** kenderaan memandu di lorong kiri; motor tidak lagi tembus kereta.
- **Gudang 3D:** bangunan gudang, meja sortir dan panel gudang (imbas, muat, berangkat) dengan had kargo berat/isi padu. Status paket ikut mesin keadaan dengan sejarah.
- **Motor:** naik/turun, motor kekal di tempat ditinggalkan, turun hanya bila hampir berhenti, kotak parkir di setiap alamat.
- **Kawalan sentuh:** joystick, butang tindakan kontekstual dan BREK.
- **Navigasi:** anak panah ke sasaran seterusnya (gudang atau alamat), dengan jarak.
- **Serah terima:** pemain mesti turun dari motor. Panel menunjukkan penerima, alamat dan nombor penjejakan, dengan butang Ambil bukti → Serahkan paket, Penerima tiada dan Batal. Paket gagal dipulangkan ke gudang.
- **Ringkasan manifest:** manifest ditutup di meja gudang (TUTUP MANIFEST / PULANGKAN PAKET). Ringkasan memaparkan dihantar, dipulangkan, pendapatan RM, XP dan masa.
- **Simpan/muat:**
  - skema save v1 dengan validasi dan migrasi
  - butang Simpan
  - autosave selepas berangkat, selepas setiap serah terima, dan selepas manifest ditutup
  - butang **▶ Teruskan** di menu utama
  - simpanan rosak ditolak dengan mesej yang jelas
- **COD:** kira-kira 40% paket dibayar tunai semasa serahan. Pelanggan membayar dengan wang kertas RM20/50/100 dan pemain memilih baki yang betul daripada 3 pilihan sebelum boleh menyerahkan paket. Tunai disetor ke gudang dan ditunjukkan sebagai "COD disetor" dalam ringkasan; ia bukan pendapatan kurir (`75883b4`).
- **E2E:** Playwright (`npm run test:e2e`) untuk vertical slice penuh pada `desktop-chrome` dan `pixel-7` (emulasi). API ujian `window.__mks` hanya wujud dalam mod dev.
- **Dev:** `npm run dev:host` untuk ujian telefon di rangkaian tempatan; paparan FPS `?fps` (dev sahaja).
- **Dokumen:** `THIRD_PARTY_NOTICES.md`, `QA_REPORT.md` dan `CHANGELOG.md`.

### Diubah
- **Menu utama (Pelan 052b):** menu kini hanya "▶ Teruskan" dan "📦 Permainan Baru" — butang "Mula Misi" dan "Muat / Simpan" dibuang. Teruskan mengutamakan permainan dalam memori (selepas tekan Menu dalam permainan) daripada simpanan di disk. Butang Menu dalam permainan menunggu simpanan selesai sebelum keluar; jika gagal, permainan kekal dalam memori dan menu utama memaklumkan pemain (B32, B33).
- **Basikal kurier Mini (Pelan 051):** Rangka blok, tayar lebih lebar, tiga jejari tebal dan kotak penghantaran oren berlabel biru. Engkol Mini mengikut jarak pada nisbah satu putaran bagi tiga putaran roda. Kotak ialah hiasan dan tidak mengubah muatan.
- **Kamera, guni dan premis (Pelan 049b):** kamera menampung kelewatan susulan ketika memandu laju. Kurier memeluk guni untuk empat parsel atau lebih, dan HUD menerangkan sebab kurier tidak boleh berlari ketika membawa barang. Rupa serta papan tanda premis membezakan alamat, manakala penerima memakai pakaian mengikut jenis premis.
- **Skala dunia: watak Mini, basikal Mini dan kereta pemain (Pelan 041d):** watak Mini diturunkan daripada 1.75 m ke 1.45 m supaya tidak nampak gergasi berbanding kenderaan dan pintu (kontrak 1.40–1.55 m); genggaman parsel, kamera serah terima, `MINI_SEAT_DROP` motor dan pose dalam kereta disemak semula. Basikal Mini bukan lagi skala seragam 0.55 — geometri sendiri gaya BMX budak: roda 0.24 m (dulu 0.18 m), pelana 0.31 m, pemegang 0.68 m, engkol 0.13 m dengan lengan 0.07 m supaya kaki pendek Mini (jangkauan diukur 0.318 m daripada rig GLB) sampai ke pedal; pedal sentiasa ≥ 0.04 m di atas tanah dan IK tidak dilonggarkan. Kereta pemain tidak lagi ~30% lebih kecil daripada trafik: modul tulen `player-car-fit.ts` menykala model + roda supaya sama dengan `trafficCarSize()` dan badan fizik 4.4 × 1.8 m; kotak parsel dan jalur duduk di atas bumbung yang telah berskala, roda depan berbelok dengan urutan Euler YXZ (berhenti bergoyang). API dev baharu `__mks.pedalGap()` (mod dev sahaja) mengukur jarak tapak kaki ke pedal semasa kayuhan. Basikal penuh Quaternius dan watak Quaternius tidak berubah.
- **Kemasan kereta pemain dan kamera laju (Pelan 041c):** badan kereta pemain kekal pada tekstur atlas Car Kit asal (tingkap, lampu dan bampar kelihatan) — cat seluruh badan dibuang; identiti kurier datang daripada kotak parsel amber di bumbung dan jalur biru. Empat roda GLB dipaparkan pada kedudukan asal, berputar ikut laju dan roda hadapan berbelok ikut stereng (`PlayerCar.tsx` tidak lagi mencantum mesh). Kamera tidak tertinggal pada laju tinggi: look-ahead `0.32 × v` dan kadar susulan `CAMERA_LERP + 0.6 × v` (tiada perubahan pada laju rendah); pada 20–28 m/s jarak kamera ke kereta ≤ 11 m (kontrak ≤ 16 m). Ujian lawan arus tidak lagi boleh dilangkau senyap — `test.skip` dibuang dan kereta NPC dijana deterministik melalui `__mks.spawnTraffic()`. Punca G3 tidak tetap dibetulkan: `clearLane()` kini benar-benar memarkir kereta NPC (berhenti dan bukan halangan) supaya tidak kembali ke lorong ujian; ambang 80% topSpeed tidak dilonggarkan, bukti `--repeat-each=5` pixel-7 5/5 lulus. API dev baharu `__mks.playerCarInfo()`, `__mks.cameraInfo()` dan `__mks.spawnTraffic()` (mod dev sahaja).
- **Kemasan maklum balas pemilik (Pelan 041b):** watak Kenney Mini kekal pada kadar GLB asal — agihan semula tinggi (redistribute) dan pengecilan kasut dibuang daripada `mini-courier-rig.ts`; API dev `__mks.rigProportions()` membolehkan nisbah pinggul/tinggi diukur (kontrak 0.17–0.27, diukur 0.212). Motor Skuter Gen-2 dibina semula lebih bulat gaya basikal (tayar torus, fender separuh torus, pelana dan lampu silinder) dengan draw call casis kekal. Tiang elektrik pindah ke sisi bertentangan lampu (z = line + 20) supaya jarak ke lampu jalan ≥ 14.9 m dan tidak serabut. Trafik NPC tidak lagi mengundur apabila pemain melawan arus: anjakan diklamp ≥ 0 dan kereta berhenti pada garis, bukan mengundur. Gelung fizik pemain guna substep (maks 0.05 s, had masa simulasi 0.25 s per bingkai) supaya jam simulasi tidak mengundur pada FPS rendah. Basikal Mini digambar pada skala 0.55 (keputusan pemilik) supaya sepadan dengan watak Mini; basikal Quaternius tidak berubah. API dev `__mks.npcTraffic()`, `__mks.standAt()` dan `__mks.aerialCamera()` ditambah untuk e2e lawan arus dan tangkapan udara.
- **Pepijat binaan Pages (Pelan 041b):** plugin `rapier-wasm-external` dalam `vite.config.ts` dahulu menghantar `ArrayBuffer` kepada `toByteArray` (penyahkod base64) → `s.indexOf is not a function` → permainan produksi rosak selepas Mula Misi. Kini wasm di-fetch terus sebagai `ArrayBuffer` kepada `initWasm`; `produksi.spec.ts` lulus pada kedua-dua profil.
- **Bahasa Melayu Malaysia (Pelan 037):** semua teks paparan ditukar ke BM — `paket` → `parsel`, `meja sortir` → `meja isihan`, `Motor Matic Gen-2` → `Skuter Gen-2`, `berangkat` → `bertolak`. Tajuk halaman, huraian manifest dan `aria-label` turut ditukar. Id dalaman (`"titip"`, `"matic"`, `"truk"`, `"sortir"`) tidak berubah, jadi simpanan v1 masih boleh dimuat. Kontrak 037 menyekat 17 perkataan Indonesia dalam `src/`.
- **README (Pelan 037):** ditulis semula dalam BM mengikut keadaan sebenar permainan — apa yang boleh dimainkan, cara menjalankan secara tempatan, dan apa yang belum ada.
- **Berjalan dan lari (Pelan 035):** kurier berjalan secara lalai. Tahan `Shift` atau butang `Lari` untuk berlari apabila stamina mencukupi dan tangan tidak membawa paket. HUD memaparkan baki stamina dan memberi notis apabila kurier letih. Format simpanan v1 tidak berubah.
- **Gaya watak (Pelan 022b):** pemilik memilih `asal`, iaitu Mixamo bertekstur. Pilihan `rata` menjadikan penerima perempuan kelabu. Model `quaternius` berkadar adiwira dan tiada baju sebenar; tangan kurier tersasar 0.21–0.25 m daripada pemegang skuter selepas IK. Kod perbandingan dan kredit prototaip dibuang.
- **Postur skuter (Pelan 021):** penunggang membengkokkan siku dan lutut secara analitik supaya tangan mengikut pemegang yang berpusing dan kaki kekal di lantai skuter. Badan condong ke hadapan dan mengimbangi sedikit condongan skuter ketika membelok.
- **Watak lebih ringan (Pelan 017):** model Mixamo dihadkan kepada 12,000 segi tiga setiap watak; penerima bertekstur sehingga 512 px hanya muncul berhampiran alamat dengan paket aktif.
- Latar Malaysia: mata wang RM dan teks BM (TPD-016), termasuk huraian manifest PWA.
- Manifest tidak lagi ditutup secara automatik di alamat terakhir. Pemain mesti kembali ke gudang (master prompt H.10).
- **Prestasi telefon:** kesan Bloom dan pakej `@react-three/postprocessing` dibuang (~5 FPS pada Redmi 9).
- **Prestasi:** bangunan dan jalan dilukis dengan instancing (`2ad40f8`). Draw call di kedudukan mula turun daripada 265 ke 51–78 (desktop) dan daripada 127–145 ke 25–40 (emulasi Pixel 7); susun atur bandar tidak berubah.

### Dibaiki
- **Simpanan solo dan slot watak online (B30–B34, Pelan 052b):** "Permainan Baru" bertanya melalui dialog "Ganti permainan lama?" sebelum menindih simpanan (Batal fokus awal, Escape = Batal, batal mengekalkan nama dan watak); bacaan simpanan yang gagal memaklumkan pemain dan bukan menindih senyap-senyap; kurier baharu tidak lagi mewarisi parsel kurier lama; pemain online baharu tidak lagi merampas slot watak pemain kekal (pemberian slot dua fasa).
- **Arah kayuhan basikal (Pelan 051):** Pedal hadapan kini turun ketika basikal bergerak ke hadapan, dan kaki penunggang mengikut putaran engkol pada kedua-dua set basikal.
- **HUD telefon dan serah terima (Pelan 050):** Jalur status dan tugas memberi lebih ruang kepada jalan, manakala panel mengambil alih kawalan sentuh ketika dibuka. Papan bilik demo boleh dibuka tanpa memaparkan wang. Kamera serah terima membingkai penerima di ruang yang tidak dilitupi panel dan tidak merentas bandar dari kedudukan sebelum teleport.
- **Kamera dan kurier (Pelan 049a):** Kamera kenderaan tidak lagi ditarik masuk di belakang bangunan. Halangan gudang dilutsinarkan, pandangan telefon menegak dilebarkan, dan permainan solo baharu bermula di luar lorong trafik. Lengan kurier Mini dipendekkan dan pose berdiri serta genggaman skuter dilaraskan.
- **Kestabilan ujian e2e (Pelan 042c):** kedua-dua profil Chromium menggunakan SwiftShader secara eksplisit, dan imbasan Vite dihadkan kepada `index.html`. Ujian kenderaan mengasingkan trafik daripada ukuran pecutan; ujian skuter mengukur fasa naik mengikut keadaan simulasi. Ujian brek menggunakan input penuding sebenar; ujian pilihan watak dan preview Pages mengurangkan kerja raster pada desktop. Ujian simpanan v1 menunggu rekod IndexedDB sebelum muat semula. Sasaran fizik dan bajet draw call kekal.
- **Kemasan kerja pukal (Pelan 042b):** kotak kadbod bergeometri sendiri dipegang di hadapan badan, di bawah kepala, dengan kedua-dua tangan pada sisi kotak. Nama premis tidak berulang di gudang, HUD atau serah terima. Serahan pukal tidak menawarkan tindakan penerima tiada atau penolakan.
- **Pose skuter dan HUD (Pelan 035):** tangan dan kaki lebih sejajar dengan genggaman dan pelantar semasa menunggang. Dalam landskap, `Menu` tidak lagi menutup `BUKA GUDANG`. Status simpanan kekal kelihatan walaupun notis serahan masih aktif.
- **Gudang telefon (Pelan 034):** tajuk Meja Sortir kekal di atas semasa senarai ditatal. Bengkel berkongsi ruang tatal panel supaya naik taraf bateri boleh dicapai dalam landskap.
- **Semakan akhir Pelan 016–024:** wayar elektrik kini kabel nipis yang melendut antara tiang (model Kenney yang diregang 20 m menjadi gumpalan hitam). Lampu skuter hanya menyala ketika ditunggang, bukan semasa diparkir. Kamera berjalan kaki yang masuk ke dalam rumah kini menyorok rumah itu sepenuhnya, bukan menutup skrin dengan lapisan lutsinar.
- **Dunia (B28, B29):** dinding hitam gergasi (Terrain yang tegak) dibuang, dan jalan utara–selatan yang berdiri tegak sebagai dinding kini rata. Separuh rangkaian jalan sebelum ini tidak wujud.
- **Kamera motor (B27):** kamera kini dikemas kini selepas motor bergerak dalam setiap frame, dengan redaman yang tidak bergantung pada FPS. Ini mengurangkan gegaran semasa memandu (Pelan 007b).
- **Pergerakan (B24–B26):** watak dan motor kini berdiri di atas jalan (tidak terapung); A/D dan joystick ikut arah skrin, termasuk stereng motor; watak dan motor tidak lagi tembus bangunan, rumah, dinding gudang, meja dan rak. Penunggang kelihatan di atas motor (Pelan 007).
- **COD (B23):** memilih baki yang salah kini memaparkan "Baki salah — kira semula" di dalam panel Serah Terima (Pelan 006b).
- **Panel (B22):** label dan nilai dalam panel kini berjarak ("Penerima: Aminah") (`75883b4`).
- **Kamera (B14):** kamera berhenti di luar dinding bangunan dan rumah alamat, tidak lagi masuk ke dalam rumah di pintu (`8022722`).
- **Landskap (B21):** penunjuk arah disembunyikan semasa panel Serah Terima terbuka; menu utama boleh ditatal dan teks versi tidak lagi menutup butang Tetapan (`8022722`).
- **B1–B13:** kestabilan gelung penghantaran, butang sentuh, kamera tidak mengikut pemain (B12) dan lain-lain (Pelan 004).
- **B15:** panel serah terima dan ringkasan tidak boleh diklik kerana HUD `pointerEvents: none`.
- **B16:** autosave selepas serahan menyimpan wang lama; ganjaran hilang selepas Teruskan.
- Simpan sebelum ini gagal secara senyap (rekod IndexedDB tanpa `id`); diganti dengan backend baharu.

### Diketahui
- B14 (kamera dalam rumah), B17 (ikon PWA tiada — kini juga menyekat ikon PWA di GitHub Pages), Rapier tidak digunakan (TPD-017). Lihat `QA_REPORT.md`.
