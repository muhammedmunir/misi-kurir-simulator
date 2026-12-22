# Laporan 057c | Naik kenderaan, kilang dan watak

Kerja tempatan pada codex/057c-kemasan dari 3413411 di codex/057b-realisme. Tiada merge, push atau ujian telefon fizikal. Semua aset baharu dijana kod. Aset Kenney sedia ada yang masih digunakan dikenal pasti dalam [inventori](AUDIT-057c.md).

[Galeri setempat](../.playwright-mcp/codex/057c/index.html) menghimpunkan GIF, helaian besar dan gambar audit. Buka terus daripada ruang kerja asal kerana folder bukti diabaikan oleh Git.

## Ringkasan

Pada 2abdf09, ujian desktop, emulasi Pixel 7, Pages dan online tempatan lulus. Masa bingkai median berbanding df42a3c berubah sebanyak -0.31% pada desktop dan +3.79% pada Pixel 7. Knip masih mengembalikan kod 1 dengan bilangan isu yang sama seperti 057b. Bahagian yang masih memerlukan semakan visual termasuk siku penunggang, langkah lori dan sentuhan anggota di luar isipadu yang diuji.

## A | Gerakan

426aca2 memperkenalkan laluan berjalan dan jam berasingan untuk kaki, tolakan pelvis, tangan dan pintu. Masa berjalan bergantung pada jarak. Rakaman bermula 0.92 m dari sisi, kira-kira 0.63 s sebelum fasa naik. Setelah sampai, dua roda mengambil 1.8 s dan kabin 2.2 s. Turun mempunyai masa pelepasan dan pendaratan sendiri. Lori menggunakan tapak perantaraan. Kamera ikut pemain beralih ke sisi semasa peralihan.

Dalam semakan pertama, siku kanan hilang di belakang pinggang dan kasut skuter terangkat hampir ke paras pelana. f894a09 memusingkan bahu, mengubah arah siku dan lutut, membuka ruang di bawah hendal dan membawa kaki melalui ruang depan skuter. Rakaman dua roda diambil semula selepas pembetulan.

### Bukti kamera

Kanvas permainan sebenar 896 x 504, tanpa HUD. Kamera CameraFollow biasa tanpa kedudukan paksa. Simulasi dimajukan 50 ms setiap bingkai dan GIF dimainkan 50 ms setiap bingkai. Ini mengekalkan masa gerakan walaupun SwiftShader lebih perlahan daripada masa nyata. Saya menyemak 727 bingkai yang dinyahkod daripada 14 GIF mengikut urutan masa. Helaian studio menggunakan 13 sampel pose pada petak 1000 x 1000 untuk mengasingkan gerakan anggota. Rangka badan penuh melebihi 400 px apabila kelihatan. Pintu, bumbung dan kaca boleh menyembunyikan sebahagiannya.

| Kenderaan | GIF naik | GIF turun | Helaian naik | Helaian turun |
|---|---|---|---|---|
| basikal | [GIF](../.playwright-mcp/codex/057c/baru/basikal-naik.gif) | [GIF](../.playwright-mcp/codex/057c/baru/basikal-turun.gif) | [4000 px](../.playwright-mcp/codex/057c/besar-basikal-naik.jpg) | [4000 px](../.playwright-mcp/codex/057c/besar-basikal-turun.jpg) |
| gen-2-matic | [GIF](../.playwright-mcp/codex/057c/baru/gen-2-matic-naik.gif) | [GIF](../.playwright-mcp/codex/057c/baru/gen-2-matic-turun.gif) | [4000 px](../.playwright-mcp/codex/057c/besar-gen-2-matic-naik.jpg) | [4000 px](../.playwright-mcp/codex/057c/besar-gen-2-matic-turun.jpg) |
| kapcai-110 | [GIF](../.playwright-mcp/codex/057c/baru/kapcai-110-naik.gif) | [GIF](../.playwright-mcp/codex/057c/baru/kapcai-110-turun.gif) | [4000 px](../.playwright-mcp/codex/057c/besar-kapcai-110-naik.jpg) | [4000 px](../.playwright-mcp/codex/057c/besar-kapcai-110-turun.jpg) |
| sport-250 | [GIF](../.playwright-mcp/codex/057c/baru/sport-250-naik.gif) | [GIF](../.playwright-mcp/codex/057c/baru/sport-250-turun.gif) | [4000 px](../.playwright-mcp/codex/057c/besar-sport-250-naik.jpg) | [4000 px](../.playwright-mcp/codex/057c/besar-sport-250-turun.jpg) |
| hatchback-13 | [GIF](../.playwright-mcp/codex/057c/baru/hatchback-13-naik.gif) | [GIF](../.playwright-mcp/codex/057c/baru/hatchback-13-turun.gif) | [4000 px](../.playwright-mcp/codex/057c/besar-hatchback-13-naik.jpg) | [4000 px](../.playwright-mcp/codex/057c/besar-hatchback-13-turun.jpg) |
| van-kargo | [GIF](../.playwright-mcp/codex/057c/baru/van-kargo-naik.gif) | [GIF](../.playwright-mcp/codex/057c/baru/van-kargo-turun.gif) | [4000 px](../.playwright-mcp/codex/057c/besar-van-kargo-naik.jpg) | [4000 px](../.playwright-mcp/codex/057c/besar-van-kargo-turun.jpg) |
| lori-kargo | [GIF](../.playwright-mcp/codex/057c/baru/lori-kargo-naik.gif) | [GIF](../.playwright-mcp/codex/057c/baru/lori-kargo-turun.gif) | [4000 px](../.playwright-mcp/codex/057c/besar-lori-kargo-naik.jpg) | [4000 px](../.playwright-mcp/codex/057c/besar-lori-kargo-turun.jpg) |

### Apa yang masih kelihatan pelik

Masa di bawah merujuk kepada GIF, termasuk pendekatan semasa naik. Pergerakan kamera ke sisi memudahkan semakan pelana tetapi jalan turut berputar dengan ketara ketika kenderaan pegun.

| Model | Naik | Turun |
|---|---|---|
| Basikal | Pada 1.3 hingga 1.6 s, kaki naik tinggi dekat kotak belakang. Kotak menutup lintasan kasut di atas pelana. | Pada 0.8 hingga 1.1 s, kaki yang dihayun kelihatan sangat dekat dengan sisi kotak. Badan tegak agak cepat selepas itu. |
| Gen-2 Matic | Pada 1.4 hingga 1.7 s, lutut kini melalui ruang depan. Siku kanan masih rapat ke rusuk dan lengan bawah hilang dari pandangan seketika. | Pada 0.7 hingga 1.1 s, kasut berada rapat ke panel depan dan lutut berpusing keluar sebelum badan tegak. |
| Kapcai 110 | Pada 1.3 hingga 1.6 s, kasut kaki yang dihayun sukar dipisahkan daripada kotak. Condongan badan agak mendadak. | Pada 0.8 hingga 1.1 s, kaki muncul tinggi di sisi pinggang. Peralihan kepada pose berdiri agak kaku. |
| Sport 250 | Pada 1.4 hingga 1.7 s, siku dan lutut bertindih dari belakang. Posisi badan masih menyerupai kapcai. | Pada 0.8 hingga 1.2 s, ayunan kasut hanya kelihatan sekejap di sisi kotak. Bahu kembali tegak dengan cepat. |
| Hatchback 1.3 | Sekitar 1.6 s, kepala menghampiri bingkai atas dan badan cepat merendah ke kerusi. Kotak atas bumbung menutup tangan dari belakang. | Pada 0.5 hingga 1.0 s, kedua-dua lutut kelihatan rapat ketika badan keluar dari kerusi rendah. |
| Van kargo | Sekitar 1.6 s, kaki kedua hanya sebentar kelihatan di bawah ambang. Tangan hampir menyentuh stereng sebelum badan duduk sepenuhnya. | Pada 0.6 hingga 1.1 s, panel belakang menyembunyikan kaki dalam sehingga badan sudah jauh di luar. |
| Lori kargo | Pada 1.5 hingga 1.8 s, tapak kasut bertindih dengan tayar dalam pandangan kamera. Gerakan memanjat tampak cepat dan tangan pada pemegang sukar dibaca. | Sekitar 1.0 s, jatuhan dari anak tangga nampak curam. Pusingan kamera menampakkan pelantar mendominasi bingkai sebelum kaki mendarat. |

Semakan pertukaran kereta, van dan lori dalam satu sesi mendedahkan panel lama masih kelihatan apabila pintu model seterusnya dibuka. d95d7d8 memasang semula bahan mengikut ID model. 2abdf09 mengehadkan potongan panel di bawah bumbung. [Bingkai lori sebelum](../.playwright-mcp/codex/057c/gerak/lori-kargo/naik-033.jpg) dan [selepas](../.playwright-mcp/codex/057c/baru/lori-kargo/naik-033.jpg) menunjukkan perubahan pada ambang. Rakaman akhir menggunakan fail dalam baru/. Helaian dekat menunjukkan bahagian dalam van dan lori masih jarang dengan sedikit kemasan di sekitar stereng. Pada sudut rendah, sambungan tepi bumbung lori masih mempunyai garis kecil.


### Ukuran dan had semakan

[Data ringkas](../.playwright-mcp/codex/057c/metrics.txt) menggunakan susunan Hz, model dan arah, jarak maksimum pelvis setiap bingkai dalam cm, kelajuan buku lali dalam m/s, gelincir tumpuan dalam cm, sisihan tinggi dalam cm dan bilangan bingkai yang masuk isipadu ujian. Setiap baris mewakili satu urutan. Sampel meliputi kedua-dua arah untuk kesemua 11 model dengan rangka lelaki.

| Hz | Pelvis (cm) | Buku lali (m/s) | Gelincir (cm) | Tinggi (cm) | Bingkai bertindih dalam isipadu ujian |
|---|---:|---:|---:|---:|---:|
| 30 | 9.82 | 5.144 | 1.776 | 1.223 | 0 |
| 60 | 4.953 | 5.169 | 1.776 | 1.223 | 0 |

[Semakan tangan](../.playwright-mcp/codex/057c/handles.txt) mengukur pusat tapak tangan berbanding sasaran pemegang dalam koordinat kenderaan. Pada sampel terakhir sebelum pintu bergerak, jarak terburuk 0.20 cm. Pada sampel pertama pintu bergerak, 0.63 cm dari kedudukan asal pemegang. Jarak jari individu dan daya genggaman tidak diukur.

Pengukuran kaki menggunakan sendi buku lali dan ofset tapak 9.6 cm dalam selang tumpuan yang ditetapkan. Sokongan tempat duduk diandaikan selepas pertukaran berat ke pelana atau kerusi. Pemeriksaan bucu menggunakan ruang dalam terpilih pada pintu, tempat duduk dan bahagian hadapan motor. Ia tidak meliputi seluruh permukaan segi tiga, tayar, bingkai bumbung atau sentuhan sesama anggota. Tiada pengesahan penuh bagi setiap sampel sokongan pelvis, semua variasi watak, arah keluar alternatif apabila terhalang atau fasa berjalan. Syarat sifar tembus seluruh model belum dapat disahkan.

## B | Kilang

1df7375 menggantikan tiga blok dengan tiga geometri gabungan, setiap satu menggunakan satu panggilan lukisan dan atlas nama 512 x 256. Papan Jaya menggunakan bumbung gigi gergaji dan rak kayu. Gudang Sejuk Timur mempunyai panel tebal, bingkai dok dan dua kipas. Tekstil Seri Murni mempunyai bumbung bertingkat, tingkap jalur dan menara tangki. Jejak FACTORY_BODY, parkir dan titik punggah kekal.

[Semua sudut akhir](../.playwright-mcp/codex/057c/factall.jpg) merangkumi belakang, depan, luas dan sisi pada siang dan malam. Galeri menyediakan 24 foto asal dan 24 foto akhir. Dari arah dok, ketiga-tiganya masih berkongsi bentuk pintu gulung dan susunan tong. Pada sudut rendah, bumbung tekstil menutup sebahagian tangki. Panel sisi gudang sejuk masih rata dari jauh. Di belakang, paip dan tingkap memecahkan dinding panjang tetapi jarak tingkap sangat seragam.

## C | Watak

6bf9e0b menambah pekerja dok realistik berhelmet dan bervest dengan klip rehat. [Dok papan](../.playwright-mcp/codex/057c/pekerja-1.jpg), [dok sejuk](../.playwright-mcp/codex/057c/pekerja-2.jpg) dan [dok tekstil](../.playwright-mcp/codex/057c/pekerja-3.jpg) diperiksa semasa membawa palet. Pemilih lalai, pejalan kaki, penerima, pekerja pukal dan pemain online disemak. Gudang utama tidak mempunyai watak pekerja berasingan.

Regresi pilihan-watak.spec.ts melawat sembilan alamat dan tiga kilang dengan lori serta dua palet tanpa permintaan mini-characters atau quaternius pada tetapan lalai. Mini memerlukan ?watak=mini. Jika HEAD Realistik gagal, permainan masih cuba GET Realistik. Kegagalan memuat GLB sebenar ditangani oleh paparan ralat. Ujian 404 mensimulasikan HEAD sahaja. Penunggang online menggunakan pose tetap, jadi kaki basikal jauh tidak mengayuh.

## D | Objek dunia

f894a09 membaiki kereta parkir, pagar, payung, kon, troli, bungkusan, palet, kedai stesen, bengkel, kejiranan, bukit dan tebing. Audit arah kedua menemui tulisan bengkel di sebalik tingkap. Papan dikecilkan dan dialih ke hadapan. Tanah timur dilanjutkan di belakang kilang tekstil.

[Audit dan koordinat](AUDIT-057c.md) meliputi 1535 penempatan serta kelengkapan komponen. Foto mewakili jenis model. Tidak semua salinan, keadaan kesan dan variasi trafik mempunyai gambar tersendiri. Pokok masih mempunyai rumpun daun bulat berulang. Fasad komersial berkongsi corak aras bawah, kabin online berkaca gelap dan latar jauh menggunakan geometri ringkas untuk prestasi.

## Gate

### Keputusan pada 2abdf09

| Semakan | Keputusan |
|---|---|
| TypeScript klien dan pelayan | Kedua-duanya kod 0 |
| Biome pada src dan server | Kod 0, amaran kekal |
| npm test dua kali | 137 fail dan 1308 ujian lulus pada kedua-dua pusingan |
| Knip 6.44.1 | Kod 1. Dua kebergantungan tidak digunakan, satu tidak tersenarai, 11 import tidak dapat diselesaikan, lima eksport serta 12 jenis eksport tidak digunakan. Bilangan sama seperti 057b. |
| [Desktop Chrome](../.playwright-mcp/codex/057c/semula-desktop.log) | 110 lulus, 17 dilangkau, 0 gagal |
| [Emulasi Pixel 7](../.playwright-mcp/codex/057c/semula-pixel.log) | 95 lulus, 32 dilangkau, 0 gagal |
| Binaan dengan VITE_BASE_PATH=/misi-kurir-simulator/ | Kod 0 |
| [Pratonton Pages](../.playwright-mcp/codex/057c/semula-pages.log) | 2/2 lulus |
| [Online tempatan](../.playwright-mcp/codex/057c/akhir-bilik.log) | 11/11 lulus |

Pelayan Vite baharu digunakan untuk pusingan penuh tanpa perubahan kod sewaktu ujian. Playwright menggunakan --workers=1 --retries=0. Selepas sesi dihentikan atas arahan pemilik, ujian online tempatan dimulakan semula dari awal dengan kod yang sama. [Status proses](../.playwright-mcp/codex/057c/semula.log).

### Prestasi

| Profil | Panggilan lukisan zon 1 hingga 9 | Pam | Had |
|---|---|---:|---:|
| Desktop 1280 x 720 | 66, 48, 47, 50, 66, 68, 55, 47, 65 | 66 | 110 |
| Pixel 7 412 x 915 | 33, 25, 26, 28, 28, 31, 27, 26, 29 | 58 | 80 |

[Log profil](../.playwright-mcp/codex/057c/semula-masa.log). Bacaan pertama sebelum pembetulan panel ialah 381.93 ms dan 171.11 ms. Pada 2abdf09, bacaan tunggal 424.15 ms dan 170.27 ms. Desktop melebihi had 400.26 ms jika dibandingkan terus dengan bacaan lama 363.875 ms dalam 057b. Sebagai semakan lanjut, versi df42a3c dan 2abdf09 diukur berselang tiga kali pada mesin yang sama. Setiap bacaan menggunakan purata 60 sela requestAnimationFrame selepas 20 bingkai awal di laluan jalan, Chromium SwiftShader. Peratusan membandingkan median tiga bacaan bagi setiap versi. Kos pemaparan perisian ini tidak mewakili telefon fizikal.


| Profil | Versi | Pusingan 1 (ms) | Pusingan 2 (ms) | Pusingan 3 (ms) | Median (ms) | Perubahan |
|---|---|---:|---:|---:|---:|---:|
| Desktop | df42a3c | [360.263](../.playwright-mcp/codex/057c/masa-1-asas.log) | [370.818](../.playwright-mcp/codex/057c/masa-2-asas.log) | [359.708](../.playwright-mcp/codex/057c/masa-3-asas.log) | 360.263 | - |
| Desktop | 2abdf09 | [359.152](../.playwright-mcp/codex/057c/masa-1-muktamad.log) | [365.263](../.playwright-mcp/codex/057c/masa-2-muktamad.log) | [353.873](../.playwright-mcp/codex/057c/masa-3-muktamad.log) | 359.152 | -0.31% |
| Pixel 7 | df42a3c | [160.827](../.playwright-mcp/codex/057c/masa-1-asas.log) | [162.495](../.playwright-mcp/codex/057c/masa-2-asas.log) | [161.105](../.playwright-mcp/codex/057c/masa-3-asas.log) | 161.105 | - |
| Pixel 7 | 2abdf09 | [164.993](../.playwright-mcp/codex/057c/masa-1-muktamad.log) | [167.215](../.playwright-mcp/codex/057c/masa-2-muktamad.log) | [168.050](../.playwright-mcp/codex/057c/masa-3-muktamad.log) | 167.215 | +3.79% |

Kedua-dua median memenuhi had +10%. Ketiga-tiga pasangan individu juga berada dalam had. Bacaan tunggal yang lebih tinggi menunjukkan masa bingkai boleh berubah antara sesi.

### Sejarah semakan

Pusingan pertama Vitest merekodkan 1308 ujian lulus tetapi proses tamat dengan kod 1 kerana Timeout calling onTaskUpdate semasa rakaman lain sedang berjalan. Dua pusingan seterusnya masing-masing lulus 1308 tanpa ralat proses. Semakan selepas pembetulan panel juga lulus dua kali.

Pelayar pertama melaporkan enam kegagalan desktop dan satu pada Pixel. [Log desktop](../.playwright-mcp/codex/057c/akhir-desktop.log) dan [log Pixel](../.playwright-mcp/codex/057c/akhir-pixel.log) disimpan. Semasa ujian pertama saya memformat komponen dan mencetuskan navigasi semula. Pelayan Vite selepas itu memuat gamestate.ts dengan parameter masa. Ujian jam dan simpanan mengimport modul tanpa parameter dan boleh membaca stor berbeza. Kapcai tanpa minyak kurang 0.051 m daripada ambang ujian dan peralihan naik skuter Pixel belum tamat selepas 5 s. Rujuk SERAHAN.md untuk fail, baris dan bacaan. Tiada perubahan had masa, kontrak atau bilangan pekerja. Binaan, Pages 2/2 dan bilik tempatan 11/11 lulus pada pusingan itu.

Pada sambungan kerja, [ujian online pertama](../.playwright-mcp/codex/057c/sambung-online.log) lulus 10 daripada 11. Ujian tests/contract/e2e/main-bersama.spec.ts:105 tamat masa 90000 ms. [Jejak](../.playwright-mcp/codex/057c/dua-tab.zip) berhenti pada page.goto di baris 28 sebelum tab kedua dibuka. Punca navigasi tersekat tidak dapat dipastikan. Ujian diulang sepenuhnya secara berasingan selepas pengukuran prestasi.

Dalam [ulangan kedua](../.playwright-mcp/codex/057c/ulang-online.log), ujian dua tab lulus dalam 5 s. Ujian dua peranti di tests/contract/e2e/main-bersama.spec.ts:55 pula terhenti pada baris 27 semasa membuka halaman baharu. Chromium melaporkan ERR_NETWORK_IO_SUSPENDED pada WebSocket tempatan. Pusingan berikutnya lulus 11/11 tanpa perubahan kod atau kontrak.
