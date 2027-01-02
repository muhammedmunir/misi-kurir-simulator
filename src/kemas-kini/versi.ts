/** Sejarah kemas kini untuk pemain, terbaru dahulu. Butiran penuh dan hal teknikal kekal dalam `CHANGELOG.md`. */
export interface Versi {
  versi: string;
  tarikh: string;
  isi: readonly string[];
}

export const SEJARAH: readonly Versi[] = [
  {
    versi: "0.41.1",
    tarikh: "2027-01-02",
    isi: [
      "Telefon dalam permainan direka semula: kurier memegangnya dengan sebelah tangan, dan aplikasinya dibuka besar di sebelah kanan.",
      "Senarai Pengedar dan panel gudang yang lain kini bergulung mengikut jari.",
      "Gambar skrin pembuka dan menu dirakam semula dengan kapcai yang baharu.",
    ],
  },
  {
    versi: "0.41.0",
    tarikh: "2027-01-02",
    isi: [
      "Isi minyak, cas dan tukar bateri kini dibuat dengan tangan: buka tempat duduk, sambung hos atau kabel, dan sentuh kad untuk membayar.",
      "Pekerja stesen menunggu di pam dari pukul 7 pagi hingga 10 malam.",
      "Raju membaiki kenderaan di depan mata anda, dan resit menyenaraikan apa yang diservis.",
      "Kenderaan yang rosak atau kehabisan tenaga boleh didorong ke bengkel, atau panggil Raju. Lorinya datang membawa kenderaan, anda dan parsel.",
      "Keadaan, minyak dan bateri kenderaan disimpan dalam akaun, dan dibawa bersama semasa main dalam bilik.",
      "Simpanan dan akaun Google kini di satu tempat: Profil. Daftar masuk pilihan anda, dan memberi corak topi Cop pos.",
      "Di telefon, basikal dan motor perlahan sendiri apabila hampir ke petak alamat, dan berpusing balik dengan satu leretan penuh.",
      "Basikal dan motor muat di celah yang sempit, menggelongsor di tepi halangan dan lebih jarang jatuh.",
      "Sepuluh penghantaran pertama, kenderaan hanya rosak separuh apabila terlanggar.",
      "Selepas pukul 8 malam, anak panah menunjuk jalan pulang, dan rumusan hari menyebut perkara yang hampir siap untuk esok.",
    ],
  },
  {
    versi: "0.40.0",
    tarikh: "2027-01-02",
    isi: [
      "Telefon: leret ke sisi sebelum simpang, dan kenderaan membelok kemas ke lorong yang betul. Pusingan U dan masuk ke halaman gudang juga dibantu.",
      "Brek pada hendal basikal dan motor kini beransur-ansur: tarik sedikit untuk perlahan, tarik penuh untuk berhenti. Pedal BREK masih berhenti serta-merta.",
      "Tiga penghantaran pertama ialah masa belajar: terlanggar tidak memotong wang atau reputasi.",
      "Kurier baharu dipandu sehingga selesai: simpang disebut sebelum sampai, dan jejak kuning membawa anda naik kenderaan untuk balik ke gudang.",
      "Parsel yang tidak sempat dihantar atau ditolak kini dibawa balik dengan betul: ambil semuanya dari kenderaan sekali jalan, kemudian letak di meja isihan.",
      "Gudang yang ada pekerja memunggah kereta, van dan lori anda sendiri apabila diletak di petak muat.",
      "Slip meja menunjukkan parsel yang disimpan untuk esok dan yang dipulangkan.",
    ],
  },
  {
    versi: "0.39.1",
    tarikh: "2027-01-01",
    isi: [
      "Lori Kargo dilukis semula: kabin moden, katil biru dengan dinding berusuk dan selak, tayar berkembar, tangki dan lampu belakang sebenar.",
      "Pemandu lori nampak lebih luas ke hadapan dan ke sisi.",
    ],
  },
  {
    versi: "0.39.0",
    tarikh: "2027-01-01",
    isi: [
      "Motor lebih mudah dikawal di telefon: hendal mengekalkan 50 km/j, selekoh diperlahankan sendiri, dan pedal kanan untuk laju penuh.",
      "Motor dan penunggang condong mengikut selekoh sebenar, dan kamera lebih dekat.",
      "Sedan, hatchback dan van dilukis semula dari luar hingga ke dalam: badan licin, lampu dan gril kemas, tingkap jelas.",
      "Teksi merah putih dengan papan TEKSI dan SUV baharu di jalan raya.",
      "But dan pintu belakang terbuka pada engselnya semasa memuat barang, dan ruang barang di dalamnya kelihatan.",
      "Gambar E-Moto Pantas di kedai kenderaan tidak lagi kosong, dan gambar Sport 250 menunjukkan bentuk baharunya.",
      "Pada telefon kecil, notis, papan arah dan stereng tidak lagi bertindih dengan peta mini.",
    ],
  },
  {
    versi: "0.38.0",
    tarikh: "2026-12-31",
    isi: [
      "Anak panah kuning di tanah kini bertepi hitam dan lebih besar, jadi jelas di jalan, rumput dan salji.",
      "Anak panah juga menunjuk jalan semasa berjalan: ke kenderaan, ke meja isihan dan terus ke pintu pelanggan.",
      "Pemain baharu ditunjukkan jalan untuk 10 penghantaran pertama. Dalam Tetapan, pilih Auto, Sentiasa atau Tutup.",
      "Lampu depan sedan lebih kemas.",
    ],
  },
  {
    versi: "0.37.0",
    tarikh: "2026-12-31",
    isi: [
      "Bayaran COD kelihatan dari mula hingga akhir: pelanggan menghulur wang, anda mengambilnya dan memulangkan baki ke tangannya.",
      "Sesetengah pelanggan COD boleh membayar dengan kod QR: tunjuk telefon anda, dan tiada baki perlu dikira.",
      "Berbual dengan menaip dalam bilik berkod, dengan belon kata di atas kepala dan butang senyap bagi setiap pemain.",
      "Kurier lelaki berjalan lebih semula jadi: kaki selebar pinggul, bahu dan lengan lebih terbuka.",
      "Cara bermain di menu utama: langkah kerja, kawalan dan maksud perkataan, untuk dibuka bila-bila masa.",
      "Abang Din memberitahu caranya lebih awal, dengan ayat yang lebih mudah.",
      "E-Skuter, Motor 150 dan Sport 250 dilukis semula mengikut motor sebenar, luar dan pandangan penunggang.",
      "Kenderaan di halaman Kak Lina dan kenderaan pemain lain memakai bentuk baharu yang sama.",
    ],
  },
  {
    versi: "0.36.0",
    tarikh: "2026-12-31",
    isi: [
      "Permulaan lebih mudah: parsel pertama dekat dan sudah dibayar, dengan hadiah RM20 daripada Abang Din.",
      "Bonus harian kini tujuh bungkusan untuk dibuka, dan mata gaya muncul sekejap sahaja untuk kombo.",
      "Permainan Baru benar-benar bermula dari kosong: tahap, wang dan kenderaan lama tidak lagi kembali daripada akaun.",
      "Panduan langkah demi langkah muncul semula setiap kali anda memulakan permainan baharu.",
      "Tepi licin dalam Tetapan: garisan kurang bergerigi di telefon yang memakai rupa realistik.",
      "Peta mini memandang ke hadapan: condong semasa memandu, rata semasa berjalan, dan menunjukkan arah pemain lain.",
      "Nama pemain lain dalam peta penuh, dengan jalan terus kepada mereka, dan 12 isyarat untuk berbual.",
      "Menara di kaki langit dibina semula: bidai keluli, kaca, jambatan langit dan bangunan kota di sekelilingnya.",
      "Kapcai lebih menyerupai yang sebenar: lampu depan segi empat, tempat duduk tebal dan ekzos besar.",
    ],
  },
  {
    versi: "0.35.0",
    tarikh: "2026-12-31",
    isi: [
      "Butang kenderaan semasa berjalan: tekan sekali, dan kurier berlari ke kenderaannya lalu naik sendiri.",
      "Peta mini baharu: lebih besar dan gelap, dengan laluan jelas, tanda yang tidak bertindih dan tempat kenderaan anda.",
      "Kuala Lumpur di kaki langit utara: menara berkembar, Merdeka 118 dan Menara KL, menyala pada waktu malam.",
      "Kapcai dibentuk semula: kepak putih yang lebar, roda jejari, raga depan dan ekzos krom.",
      "Papan pemuka sendiri bagi setiap kereta, van dan lori: meter dua dail, radio dalam panel tengah, bolong angin dan suis. Meter kapcai dan motor turut dibina semula.",
      "Grafik realistik lebih lancar di telefon, dan gambar mod foto siap serta-merta.",
    ],
  },
  {
    versi: "0.34.0",
    tarikh: "2026-12-30",
    isi: [
      "Cabaran pendek: tiga cabaran satu hingga dua minit di menu utama, dengan bintang dan kad untuk dikongsi.",
      "Mata gaya: selit dan ambil selekoh dengan kemas untuk kombo, kemudian terima XP tambahan semasa serahan.",
      "Sudut bergambar: Menara Jam, papan MISI KURIR dan Mural Kampung kini ada dalam bandar dan peta.",
      "Pandangan penunggang dibina semula: hendal, meter, suis dan pemegang telefon mengikut setiap kenderaan.",
      "Kamera merapat semasa serahan, dan mod foto boleh mengaburkan latar pada peranti yang mampu.",
    ],
  },
  {
    versi: "0.33.0",
    tarikh: "2026-12-30",
    isi: [
      "Pilih bahasa: Bahasa Melayu atau English, di menu utama atau dalam Tetapan.",
      "Grafik realistik lebih lancar di telefon apabila ramai orang di jalan.",
      "Permainan memuat turun lebih sedikit data, dan skrin masih menjawab sentuhan semasa memuat.",
    ],
  },
  {
    versi: "0.32.0",
    tarikh: "2026-12-30",
    isi: [
      "Mod foto: buka telefon, tekan Kamera, pilih sudut dan kongsi gambar kurier anda.",
      "Telefon: kawal basikal dan motor dengan satu ibu jari. Tolak hendal ke atas, leret untuk belok, tarik untuk brek.",
      "Cara berjalan dan jatuh dari basikal dibaiki supaya kaki dan lengan bergerak dengan betul.",
      "Skrin telefon tidak lagi berkelip gelap, dan kamera masuk ke permainan tanpa zum dua kali.",
      "Menu grafik realistik terbuka lebih cepat.",
      "Malam lebih hidup: lampu jalan menerangi bangunan, dan jalan serta kaki lima yang basah berkilat.",
      "Hujan lebih halus dan jatuh dengan betul semasa anda memandu.",
      "Hadapan kedai kini ada barang jualan, papan menu, poster dan kabel.",
    ],
  },
  {
    versi: "0.31.0",
    tarikh: "2026-12-29",
    isi: [
      "Permainan realistik memuat turun lebih sedikit data: 19.6 MB, dahulu 27.6 MB.",
      "Siang lebih cerah, dan jalan serta dinding kelihatan lebih lama digunakan.",
      "Motosikal penduduk kini diparkir di hadapan kedai dan surau.",
      "Cat kenderaan berwarna cerah lebih bersih.",
    ],
  },
  {
    versi: "0.30.0",
    tarikh: "2026-12-29",
    isi: [
      "Kedai Gunting Harmoni dan Butik Melur dibuka berhampiran Dataran. Cuba dahulu, bayar jika suka.",
      "Baju baharu dalam enam warna, dengan corak jalur, petak atau batik.",
      "Tukar gaya rambut, misai, janggut, tudung dan cermin mata bila-bila masa dengan wang permainan.",
      "Simpan tiga set pakaian dalam almari di butik atau bilik sewa.",
    ],
  },
  {
    versi: "0.29.0",
    tarikh: "2026-12-29",
    isi: [
      "Kawalan telefon baharu: hendal atau stereng di kiri, pedal minyak, kuasa atau kayuh dan brek di kanan, mengikut kenderaan anda.",
      "Grafik realistik lebih tajam dan lebih lancar di telefon, dan menu terbuka lebih cepat.",
      "Pandangan memandu dibina semula: papan pemuka, tiang, cermin dan tangan yang mengikut stereng.",
      "Kenderaan digilap semula: lampu, gril, tayar, cat, dan katil lori. Badan kereta kini senget dengan betul di selekoh.",
      "Kurier memakai topi keledar dengan tangan, dan membongkok untuk mengangkat motor yang rebah.",
      "Pilih penampilan kurier dengan melihat gambar modelnya.",
      "Kebun sayur dan taman bunga baharu, serta cahaya pagi dan petang yang lebih lembut.",
    ],
  },
  {
    versi: "0.28.0",
    tarikh: "2026-12-29",
    isi: [
      "Bina rupa kurier anda sendiri: warna kulit, gaya dan warna rambut, misai, janggut dan cermin mata.",
      "Kurier wanita boleh memakai tudung dalam enam warna, lengkap dengan lengan panjang.",
      "Skrin pilih watak baharu: lihat muka dari dekat, pusingkan kurier, atau tekan Cuba rupa lain.",
      "Kurier sedia ada kekal dengan rupa asalnya.",
    ],
  },
  {
    versi: "0.27.1",
    tarikh: "2026-12-28",
    isi: [
      "Log masuk Google kini ada di menu utama. Anda masih boleh bermain terus tanpanya.",
      "Akaun Google menyimpan seluruh permainan: hari, misi, cerita, wang, kenderaan, topi dan kurier upahan.",
      "Tukar telefon atau komputer, log masuk, dan sambung permainan yang sama dari menu.",
      "Jika dua peranti ada permainan berlainan, anda memilih yang mana mahu disambung.",
    ],
  },
  {
    versi: "0.27.0",
    tarikh: "2026-12-26",
    isi: [
      "Acara baharu setiap hujung minggu: Jualan Mega, Gotong-royong dan Pasar Malam bergilir-gilir.",
      "Jualan Mega memberi lebih banyak parsel dan bonus tunai hingga RM150.",
      "Gotong-royong mengira hantaran semua kurier di bandar bersama. Hadiahnya dikongsi.",
      "Pasar Malam membuka gerai di Dataran dari 5 petang, dan kurier baharu juga boleh menghantar makanannya.",
      "Tiga perayaan baharu akan tiba pada musimnya: Tahun Baru Cina, Kaamatan dan Gawai, serta Deepavali.",
    ],
  },
  {
    versi: "0.26.1",
    tarikh: "2026-12-26",
    isi: [
      "Grafik realistik: kedua-dua cermin sisi kini kelihatan penuh pada semua basikal dan motor, pada telefon juga.",
      "Tangan kurier tidak lagi terlepas daripada hendal semasa membelok.",
      "Kemajuan anda disimpan dengan lebih selamat apabila halaman dimuat semula atau ditutup, dan kurier baharu disimpan sebaik bermula.",
      "Pemain lain di jalan bergerak lebih kemas apabila talian tersekat.",
    ],
  },
  {
    versi: "0.26.0",
    tarikh: "2026-12-26",
    isi: [
      "Satu dunia: tekan Main dan jumpa pemain lain di jalan, dengan permainan dan kemajuan anda sendiri. Anda juga boleh memilih bersendirian.",
      "Ajak kawan ke bandar yang sama dengan satu pautan, dan hantar isyarat melalui telefon kurier.",
      "Radio semasa menunggang dan memandu: 19 stesen Malaysia, daripada ERA dan Suria hingga BFM dan RAAGA.",
      "Pemegang telefon pada hendal basikal dan motor memaparkan nama stesen. Kereta, van dan lori ada skrinnya sendiri.",
      "Pandangan penunggang kini ada meter kelajuan dan cermin sisi yang menunjukkan jalan di belakang, pada semua kenderaan.",
      "Radio menggunakan data internet anda, dan berhenti sendiri apabila anda turun.",
    ],
  },
  {
    versi: "0.25.0",
    tarikh: "2026-12-26",
    isi: [
      "Suka permainan ini? Skrin Sokong di menu utama memberi anda kod penyokong untuk ditampal semasa menyumbang.",
      "Penyokong menerima corak topi Hati. Ia hiasan sahaja; permainan kekal percuma dan sama untuk semua.",
      "Tetapan dan semua panel lebih kemas: kotak sama saiz, dan satu butang kuning menunjukkan langkah seterusnya.",
      "Buka aplikasi lain sekejap, kemudian kembali: bandar dipasang semula sendiri di tempat anda berhenti.",
      "Pin pada peta kecil telefon tidak lagi menutup jalan, dan kayu kawalan berfungsi terus selepas kiraan Lumba.",
    ],
  },
  {
    versi: "0.24.2",
    tarikh: "2026-12-26",
    isi: [
      "Butang Kembali telefon tidak lagi menutup permainan serta-merta: ia menutup panel dahulu, kemudian memberi amaran.",
      "Balas mesej sekejap? Permainan solo yang ditutup telefon di latar kini disambung terus di bandar.",
    ],
  },
  {
    versi: "0.24.1",
    tarikh: "2026-12-26",
    isi: [
      "Isi minyak dibaiki: meter tangki kini naik sehingga penuh dan hos dipulangkan sendiri.",
      "Motor 150, Sport 250 dan E-Moto Prestasi mempunyai bentuk sendiri dalam grafik ringan.",
      "Rak gudang tidak lagi melindungi anda di penjuru belakang.",
      "Angka pada meter kelajuan lebih jelas, dan semua butang serah terima muat pada skrin kecil.",
    ],
  },
  {
    versi: "0.24.0",
    tarikh: "2026-12-26",
    isi: [
      "Bantuan Banjir mulai 2 Januari: hantar sembilan kit bantuan dan buka Pohon Payung di Dataran.",
      "Ramadan, Hari Raya dan bulan kemerdekaan juga ada acaranya sendiri. Tarikhnya dalam kalendar musim di profil.",
      "Setiap acara memberi RM100, satu corak topi dan satu kenangan.",
      "Notis tidak lagi menutup pemandangan semasa anda membuka panel di sesuatu tempat.",
    ],
  },
  {
    versi: "0.23.0",
    tarikh: "2026-12-26",
    isi: [
      "Acara Hadiah Krismas hingga 1 Januari: hantar sembilan hadiah dan nyalakan pokok Krismas di Dataran, sebelah gudang.",
      "Kerjaya 50 level: kenderaan dan kemudahan dibuka satu demi satu, dan setiap naik level memberi wang. Pemain lama mengekalkan semuanya.",
      "Garis sasaran di bawah wang anda menunjukkan apa yang dikejar dan berapa lagi yang diperlukan.",
      "Jumpa Abang Din di gudang, Kak Lina di halaman dan Raju di bengkel untuk nasihat, kenderaan dan servis.",
      "Kenderaan seterusnya dipamerkan di halaman gudang bersama harganya.",
      "Profil menerangkan level, reputasi dan pangkat, serta tarikh setiap musim.",
      "Topi keledar emas menunggu di Lv.40.",
      "Telefon lama lebih lancar: ketajaman gambar menyesuaikan diri dengan peranti.",
    ],
  },
  {
    versi: "0.22.0",
    tarikh: "2026-12-25",
    isi: [
      "Abang Din menemani kurier baharu: dia berjalan bersama anda, menunjuk arah dan bercakap semasa anda bekerja.",
      "Skrin telefon lebih lapang: satu butang gerak di penjuru, dan butang tindakan hanya muncul apabila diperlukan.",
      "Pesanan makanan kini dipilih dalam telefon: tekan Pesanan selepas 7 malam dan ikut papan arah ke gerai.",
      "Pintu rumah, klinik, bengkel dan kilang benar-benar terbuka apabila penerima keluar dan masuk.",
      "Penerima tidak lagi menembusi dinding semasa membawa parsel masuk.",
      "Rupa realistik: dinding dan bumbung gudang tidak lagi berkotak-kotak apabila kamera di belakangnya.",
    ],
  },
  {
    versi: "0.21.0",
    tarikh: "2026-12-25",
    isi: [
      "Lumba Risalah: lima peti surat dengan basikal, laluan baharu setiap hari dan sama untuk semua pemain.",
      "Pelanggan yang selalu anda kunjungi mula menghantar mesej, meminta bantuan dan memberi hadiah.",
      "Musim Krismas: salji turun di seluruh bandar sehingga 1 Januari.",
      "Bandar, skrin pembuka dan menu berubah mengikut musim: Merdeka, Ramadan, Raya, tengkujuh dan Krismas.",
      "Makanan dari gerai kini dibawa dalam beg plastik, bukan kotak.",
      "Kenderaan berhenti di petak luar gudang; hanya kurier yang berjalan masuk.",
      "Kereta, pam minyak dan pokok kini padat dan tidak boleh ditembusi.",
      "Rupa ringan: cara berlari, berdiri dan jatuh dibuat semula supaya lebih semula jadi.",
      "Pasang permainan pada telefon: Tetapan kini memberitahu apabila ikonnya sudah sedia.",
      "Sejarah kemas kini boleh dibaca di sini.",
    ],
  },
  {
    versi: "0.20.0",
    tarikh: "2026-12-25",
    isi: [
      "Ambil kurier bekerja dengan kenderaan yang anda tidak pandu, dan buka dua cawangan.",
      "Hantar makanan dari gerai pada waktu malam dengan basikal atau motor.",
      "Main solo tanpa internet selepas lawatan pertama, dan pasang permainan pada skrin utama.",
      "Kongsi gambar hasil kerja sehari.",
      "Main bersama: butang Isyarat dengan enam mesej tetap.",
      "Harga kereta, van dan lori diturunkan.",
      "Permainan tidak lagi terhenti ketika pertama kali naik kenderaan.",
    ],
  },
  {
    versi: "0.19.1",
    tarikh: "2026-12-25",
    isi: ["Kemajuan online disalin setiap hari ke pelayan kedua.", "Pautan untuk menyokong permainan ini."],
  },
  {
    versi: "0.19.0",
    tarikh: "2026-12-25",
    isi: [
      "Melanggar dengan laju menjatuhkan kurier dan merosakkan kenderaan.",
      "Orang yang dilanggar jatuh dan marah; anda membayar pampasan dan hilang reputasi.",
      "Parsel mudah pecah dibayar separuh jika anda jatuh semasa membawanya.",
    ],
  },
  {
    versi: "0.18.0",
    tarikh: "2026-12-25",
    isi: [
      "Kedai topi keledar di bengkel, dengan warna, corak dan visor.",
      "Meter kecil yang mengikut jenis kenderaan, dan skrin permainan yang lebih lapang.",
      "Cara berjalan, berlari dan menyerah parsel diperbaiki.",
    ],
  },
  {
    versi: "0.17.0",
    tarikh: "2026-12-25",
    isi: [
      "Pandangan penunggang: lihat jalan dari mata kurier.",
      "Basikal elektrik moden, dan topi keledar yang berbeza bagi setiap jenis kenderaan.",
      "Kaki kurier tidak lagi kelihatan patah semasa naik dan turun.",
    ],
  },
  {
    versi: "0.16.1",
    tarikh: "2026-12-25",
    isi: [
      "Lebih dua puluh pembaikan, termasuk simpanan apabila permainan dibuka dalam dua tab.",
      "Jam solo berhenti apabila telefon dikunci atau tab disembunyikan.",
    ],
  },
  {
    versi: "0.16.0",
    tarikh: "2026-12-24",
    isi: [
      "Rupa menu dan panel baharu berdasarkan label penghantaran dan resit.",
      "Peta terang seperti peta telefon biasa.",
    ],
  },
  {
    versi: "0.15.0",
    tarikh: "2026-12-24",
    isi: [
      "Pokok dan dinding yang menghalang kamera menjadi lutsinar.",
      "Bunyi kampung: ayam berkokok dan air sungai.",
      "Kemudi kenderaan bertindak balas lebih cepat.",
    ],
  },
  {
    versi: "0.14.0",
    tarikh: "2026-12-24",
    isi: [
      "Pilih parsel pada telefon kurier, dan ambil foto sebenar sebagai bukti serahan.",
      "Pelanggan COD menghulur wang kertas.",
      "Semua dimuat pada skrin pembuka, jadi menu tidak lagi menunggu.",
    ],
  },
  {
    versi: "0.13.2",
    tarikh: "2026-12-24",
    isi: ["Naik kenderaan dari sisi yang paling dekat.", "Lampu depan menyuluh jalan pada waktu malam dan hujan."],
  },
  {
    versi: "0.13.1",
    tarikh: "2026-12-24",
    isi: ["Skrin pembuka baharu dengan gambar sebenar permainan.", "Susunan Main bersama lebih kemas."],
  },
  {
    versi: "0.13.0",
    tarikh: "2026-12-24",
    isi: [
      "Log masuk Google, supaya kemajuan boleh dibuka pada peranti lain.",
      "Kad kehadiran harian, pelanggan tetap yang memberi tip, dan panggilan pelanggan.",
      "Rupa realistik untuk telefon yang kuat.",
    ],
  },
  {
    versi: "0.12.0",
    tarikh: "2026-12-23",
    isi: [
      "Kerja tamat pukul 9 malam. Selepas itu tidur, makan di gerai atau ambil kerja malam.",
      "Bengkel Motor Raju, tiga tahap gudang dan pekerja yang memuat kenderaan besar.",
      "Tutorial untuk kurier baharu.",
      "Telefon dimainkan secara melintang.",
    ],
  },
  {
    versi: "0.11.1",
    tarikh: "2026-12-23",
    isi: ["Pembaikan kamera, serahan, stesen cas dan bumbung gudang."],
  },
  {
    versi: "0.11.0",
    tarikh: "2026-12-23",
    isi: [
      "Satu akaun untuk solo dan main bersama.",
      "Papan pendahulu mengira kedua-dua cara bermain.",
      "Rumah dan kedai mempunyai waktu tutup.",
    ],
  },
  {
    versi: "0.10.1",
    tarikh: "2026-12-23",
    isi: ["Fail yang gagal dimuat turun dicuba semula sendiri."],
  },
  {
    versi: "0.10.0",
    tarikh: "2026-12-23",
    isi: [
      "Terbitan pertama yang dibuka kepada orang ramai.",
      "Papan pendahulu dan jemputan bilik melalui pautan.",
      "Kurier mengisi minyak dan mengecas dengan tangan.",
    ],
  },
  {
    versi: "0.1.0-alpha",
    tarikh: "",
    isi: [
      "Permulaan: bandar 3D, gudang, basikal hingga lori, stesen minyak dan cas, serta penghantaran bersama rakan.",
    ],
  },
];

const KUNCI = "mks-versi";

/** Versi terakhir yang senarainya dibuka pada peranti ini. */
export function versiDibaca(): string | null {
  try {
    return localStorage.getItem(KUNCI);
  } catch {
    return null;
  }
}

export function catatVersi(versi: string): void {
  try {
    localStorage.setItem(KUNCI, versi);
  } catch {
    // Storan disekat: tanda kemas kini kekal dipaparkan.
  }
}
