# R2 hingga R8: bawa rupa R1 ke dunia sebenar

**Status: R2 diterima pemilik ([laporan](LAPORAN-R2.md)). R3 diterima pemilik ([laporan](LAPORAN-R3.md)). R4 diterima pemilik ([laporan](LAPORAN-R4.md)). R5 ([laporan](LAPORAN-R5.md)), R6 ([laporan](LAPORAN-R6.md)), R7 ([laporan](LAPORAN-R7.md)) dan R8 ([laporan](LAPORAN-R8.md)) siap, menunggu semakan pemilik. Semuanya ada pada cabang `r8-mutu-peranti`** · Pelaksana: Claude (keputusan pemilik 2026-12-22, "sekarang anda buat semua") · Semakan: pemilik · Cabang: `r2-dunia-sebenar` dari `r1-sudut-jalan`

Pemilik (2026-12-22) selepas mencuba R1: "saya dah tengok inilah saya nak cuma masih banyak yang perlu dibaiki dan di update/upgrade dari animation, dunia dan lain lain biar menjadi power dan realistik dan memanjakan mata".

R1 menjadi ukuran rupa. Setiap pakej dibandingkan dengan `gambar-r1/akhir-*.jpg`, bukan dengan versi lama permainan.

## Keadaan sekarang (diukur 2026-12-22)

Gambar: `gambar-r2/asas-1.jpg` dan `asas-2.jpg`. RTX 3060 Laptop, 1920×1080, pratetap Sederhana, lapan tempat.

| | Dunia sebenar | R1 |
|---|---|---|
| FPS | 291 hingga 300 | 88 hingga 92 |
| Draw call | 38 hingga 73 | tidak diukur dengan kaedah yang sama |
| Segi tiga | 197 ribu hingga 380 ribu | tidak diukur dengan kaedah yang sama |

Komputer ini mempunyai banyak ruang yang tidak digunakan. Had lama ditulis untuk Redmi 9 dan digunakan pada semua peranti. Itulah sebab utama rupa sekarang rata.

Yang kelihatan dalam gambar:

1. Langit satu warna. Tiada awan, matahari atau bukit. Bayang hampir tidak kelihatan pada waktu petang.
2. Tanah ialah satah hijau yang besar dan kabur. Pemain sentiasa berdiri di atasnya, jadi ia menutup separuh skrin.
3. Jalan berwarna kelabu-ungu yang sekata. Tiada retak, tampalan atau lopak.
4. Bangunan ialah kotak dengan tingkap yang dilukis. Tiada kedalaman, kotoran atau barang di hadapannya.
5. Watak kecil dan gelap, tanpa tekstur kain atau muka. Kamera tidak boleh dipusing.
6. Kereta parkir berbentuk ringkas dengan kaca legap.
7. Lot antara bangunan kosong.

## Keputusan reka bentuk

**Satu dunia, dua rupa.** Kedudukan jalan, lot, alamat, petak parkir, pelanggar, ekonomi, simpanan dan online dikongsi. Hanya lukisannya berbeza. Pemain Tinggi dan Sederhana boleh berada dalam bilik online yang sama tanpa melihat kedudukan yang berlainan.

| Pratetap | Rupa | Untuk |
|---|---|---|
| Rendah, Sederhana | seperti sekarang | telefon, komputer tanpa GPU, ujian SwiftShader |
| Tinggi | R1 | komputer dengan GPU |

- Semasa dibina, rupa baharu dibuka dengan `?rupa=baharu`. Pemain biasa tidak nampak dunia separuh siap. Ia menjadi pratetap Tinggi dalam R8.
- Kod dan aset baharu dimuat secara malas. Pratetap lain tidak memuat turunnya.
- Kontrak dan bajet lama (Pixel 7 ≤ 80, desktop ≤ 110 draw call) kekal bagi Sederhana. Had seksyen 2, 5 dan 8 PANDUAN-GAYA tidak terpakai kepada Tinggi.
- Modul R1 dipindahkan ke TypeScript di `src/components/3d/realistik/`. Aset disimpan sekali sahaja dalam `public/` dan halaman R1 membaca salinan yang sama.
- `ShaderChunk` kabus R1 mengubah semua bahan three. Dalam permainan ia dipasang hanya apabila Tinggi aktif, dan menukar pratetap memuat semula adegan.

**Bajet Tinggi** (1920×1080, RTX 3060 Laptop, lima tempat: gudang, jalan utama, perumahan, flat, industri):

- Purata ≥ 60 FPS dan 95% bingkai ≤ 20 ms, semasa berdiri, menunggang laju dan memandu lori.
- Muat turun sebelum boleh bermain ≤ 30 MB. Kawasan lain dimuat semasa bergerak, jumlah ≤ 70 MB.
- Sedia dimainkan ≤ 6 s pada komputer ini daripada pelayan setempat.
- Jika gagal, kurangkan dahulu pantulan, resolusi AO dan jarak rumput. Jangan buang tekstur atau bayang.

**Cara mencapainya:** dunia dipecahkan mengikut blok 40 m. Setiap blok digabung mengikut bahan, dengan tiga jarak: dekat (penuh), sederhana (tanpa barang kecil), jauh (jisim dan tekstur). Bayang 4096 mengikut pemain. Pantulan lopak hanya untuk jalan di hadapan kamera.

## Pakej

Setiap pakej berakhir dengan permainan yang boleh dimainkan.

### R2: cahaya, kamera dan tanah (seluruh dunia)

Kesan paling besar dahulu, kerana ia mengubah setiap skrin.

- Langit gambar sebenar mengikut waktu: pagi, tengah hari, petang (sudah ada), malam, mendung. Pertukaran beransur, dan arah matahari mengikut jam permainan.
- Cahaya persekitaran, bayang 4096 yang mengikut pemain, AO, pendar ringan, SMAA dan gred warna R1.
- Baiki pepijat `Atmosphere.tsx`: `castShadow` ditanda sekali sahaja selepas 300 ms, jadi model yang dimuat lewat tiada bayang. Pembetulan ini untuk semua pratetap yang mempunyai bayang.
- **Kamera boleh dipusing** dalam semua pratetap: seret tetikus atau jari pada kawasan kosong, roda atau cubit untuk zum. Ia kembali ke belakang kenderaan selepas 1.4 s tanpa seretan. Butang, joystick dan panel tidak boleh mencetuskannya. Kamera serah terima dan peralihan naik kenderaan kekal dikunci.
- Kamera berjalan kaki lebih rendah dan dekat, supaya watak dan jalan memenuhi skrin, bukan rumput.
- Jalan: aspal foto, retak, tampalan, garisan pudar, bebendul, longkang bergril, kaki lima. Basah ketika hujan, lopak memantul, kemudian kering beransur.
- Tanah: rumput berhelai berhampiran kamera, tanah dan laluan pejalan antara lot, pokok rimbun, semak, bunga. Bukit dan hutan di sempadan dunia.
- Baiki kelemahan R1: rumput jauh yang nampak seperti ladang, dan tepi hutan yang rata.

### R3: kurier, orang dan animasi

- Kurier lelaki dan perempuan daripada Rocketbox. Pilihan warna seragam Pelan 052 kekal, dan simpanan lama dipetakan secara automatik.
- Pejalan kaki, penerima dan pekerja kilang daripada Rocketbox. Pemain online menggunakan model yang sama.
- Klip yang sudah ada: berdiri, berjalan, mula dan berhenti berjalan, pusing 90°, duduk, bercakap, mendengar, melambai, telefon, minum, mengetuk pintu, bekerja di meja.
- Klip yang tiada: berlari, membawa kotak, mengangkat, memandu. Sasarkan semula klip Quaternius CC0 yang sudah ada di komputer (`Jog_Fwd_Loop`, `Sprint_Loop`, `Walk_Carry_Loop`, `PickUp_Table`, `Driving_Loop`) kepada rangka Rocketbox, kemudian betulkan kaki dan tangan dengan IK.
- Jika lari hasil sasaran semula masih kaku, berhenti dan minta izin memuat turun klip rakaman gerak yang sebenar. Jangan tampal dengan kod.
- Peralihan: mula, berhenti dan pusing mempunyai langkah sendiri. Kaki tidak menggelongsor lebih 2 cm. Badan condong ketika membelok dan memecut.
- Muka: kelip mata, mata mengikut lawan bercakap, mulut bergerak semasa serah terima.
- Serah terima: ketuk pintu, tunggu, penerima keluar, bercakap, tangan benar-benar memegang bungkusan, melambai.

### R4: kenderaan

- 11 kenderaan dalam katalog. Model sedia ada: skuter, motosikal, basikal, hatchback, van. Belum ada: kapcai, motor sport, sedan dan lori.
- Cat berkilat dengan pantulan, kaca lut sinar dengan kabin di dalam, celah panel, lampu yang benar-benar menyala, plat nombor rekaan, kotoran di bawah badan.
- **Semua roda berpusing dan membelok**, termasuk trafik. Suspensi turun naik dan badan menunduk ketika brek.
- Naik, turun, menunggang dan memandu bagi setiap jenis, diukur semula pada rangka baharu: tangan pada hendal atau stereng, kaki pada pemijak atau pedal, pintu dibuka oleh tangan.
- Pelanggar, laju, minyak, muatan dan kedudukan turun tidak berubah.

### R5: bangunan pusat bandar

Lot dalam 60 m dari pusat, gudang, dan premis alamat 1, 2, 4, 5, 6, 7, 8 dan 9.

- Kit bangunan kod R1 dikembangkan: rumah kedai, kedai runcit, kafe, klinik, bengkel, pasar mini, rumah teres, flat, pejabat. Setiap satu muat dalam tapak lot sedia ada supaya pelanggar tidak berubah.
- Kedalaman sebenar: tingkap ke dalam, bidai, birai, balkoni, talang, tangga, wayar, unit penyaman udara, kaki lima. Tekstur foto dengan kesan hujan dan plaster terkopek.
- Sekurang-kurangnya tiga susunan bagi setiap jenis, supaya jiran tidak kelihatan sama.
- Hadapan setiap premis ada barang yang menceritakan isinya: buah, tayar, meja kopi, kerusi menunggu, kain jemuran, kotak surat.
- Lot kosong menjadi padang kecil, tempat letak kereta, gerai, kebun atau taman.
- Gudang: zink berkarat, dok, rak dan kotak bertekstur, cahaya masuk dari pintu, lantai konkrit.

### R6: seluruh bandar dan industri

- Kit R5 disebar ke baki blok, dengan watak kawasan: pusat padat, perumahan rendah dan hijau, pinggir lebih lapang.
- Kawasan industri timur: tiga kilang berlainan, jalan 18 m, dok, pagar, forklift, kontena. Pusat Industri Timur (alamat 3) termasuk di sini.
- Stesen minyak, stesen cas, stesen tukar bateri dan Pengedar.
- Bangunan jauh menggunakan kit yang sama dalam versi ringkas. Deret kedai AI yang kelihatan cair dalam R1 tidak digunakan.

### R7: dunia hidup, malam dan cuaca

- Malam: lampu jalan, papan neon, tingkap menyala dengan bilik di dalam, lampu kenderaan pada jalan basah.
- Hujan: titisan pada lopak, air mengalir di longkang, orang berpayung atau berteduh. Selepas hujan jalan berkilat.
- Orang mempunyai tujuan: membeli di gerai, duduk minum, menunggu di lampu isyarat, membonceng.
- Kucing, burung, daun gugur, asap gerai, kain dan pokok bergerak mengikut angin.
- Bunyi sedia ada (Pelan 056) disemak dengan dunia baharu: hujan, gerai, burung, tapak kaki mengikut permukaan.
- Penanda alamat dan panah navigasi dilukis semula supaya sepadan. HUD menutup lebih sedikit skrin.

### R8: mutu mengikut peranti dan terbit

- Pilih pratetap secara automatik: GPU kuat Tinggi, telefon dan pelukis perisian Sederhana. Turun satu tahap secara automatik jika FPS rendah berpanjangan, dan beritahu pemain.
- Sederhana menerima peningkatan yang murah: langit gambar, warna dan tekstur jalan, dalam bajet 80/110 yang sama.
- Buang flag `?rupa=baharu`. Mampatkan aset. Uji simpanan lama dan bilik online campuran.
- Gate penuh, kemudian terbit dengan izin pemilik.

## Muat turun yang perlu kelulusan

Tiada apa-apa dimuat turun sebelum pemilik bersetuju.

**Untuk R2:** empat langit Poly Haven (CC0), saiz 4k dan 1k `.hdr`, jumlah kira-kira 78 MB ke `assets-src/`. Selepas dimampatkan, setiap langit kira-kira 1.8 MB dan hanya langit yang diperlukan dimuat.

| Fail | Guna | 4k | 1k |
|---|---|---|---|
| `kloppenheim_06_puresky` | pagi | 16.6 MB | 1.1 MB |
| `kloofendal_48d_partly_cloudy_puresky` | tengah hari | 19.7 MB | 1.4 MB |
| `qwantani_night_puresky` | malam | 20.2 MB | 1.3 MB |
| `overcast_soil_puresky` | mendung dan hujan | 16.2 MB | 1.1 MB |

**Untuk R4:** model kapcai, motor sport, sedan dan lori. Calon, sumber, lesen dan saiz dibentangkan sebelum R4 bermula. Lesen mesti membenarkan fail disimpan dalam repo awam.

## Cara kerja setiap pakej

1. Tulis kontrak dahulu. Kontrak umum dalam R2: pratetap Tinggi dan Sederhana menghasilkan lot, pelanggar, alamat dan parkir yang sama; pelukis perisian dan telefon tidak pernah menerima Tinggi secara automatik; objek yang dimuat lewat membuang bayang; seretan kamera tidak mengganggu joystick atau panel.
2. Bina, kemudian main sendiri dengan papan kekunci dan tetikus. Rakam video, bukan gambar pegun sahaja, kerana animasi hanya boleh dinilai semasa bergerak.
3. Rakam lapan tempat yang sama seperti `asas-*.jpg`, pada 08:00, 13:00, 17:45 dan 21:00. Letak di sebelah R1, senaraikan lima kelemahan paling ketara, baiki, ulang. Sekurang-kurangnya tiga pusingan.
4. Ukur FPS bersendirian, tanpa ujian lain berjalan serentak.
5. Gate: `npx tsc --noEmit`, Biome, `npm test`, Playwright desktop dan Pixel 7 pada Sederhana, ujian online tempatan, dan main sebenar pada Tinggi dengan GPU.
6. Laporan `plans/LAPORAN-RN.md` dengan nombor dan senarai jujur apa yang masih lemah.

Claude berhenti untuk pemilik apabila: R2 siap (penilaian pertama dalam permainan sebenar), ada muat turun baharu, dan sebelum setiap merge atau push.

## Risiko

| Risiko | Tindakan |
|---|---|
| Dunia sebenar jauh lebih luas daripada R1, dan R1 sudah menggunakan 88 FPS | Ukur dalam R2 dengan blok penuh sebelum membina kit bangunan. Jika bajet gagal di situ, ubah jarak LOD dahulu |
| Bahan baharu dan bangunan lama bercampur semasa R2 hingga R6 | Disembunyikan di sebalik `?rupa=baharu` |
| IK lama ditulis untuk rangka lain | R3 menyediakan peta tulang yang sama untuk `rider-pose.ts`. R4 mengukur setiap kenderaan semula |
| Memori GPU | Jumlah tekstur diukur setiap pakej, tekstur dikongsi antara blok |
| Knip disekat oleh Windows Application Control pada 2026-12-22 | Cuba semula setiap gate. Jika masih disekat, nyatakan dalam laporan; tetapan keselamatan Windows tidak diubah |

## Selesai apabila

Pemilik boleh memulakan permainan baharu, mengambil parsel di gudang, menunggang ke mana-mana alamat, membuat serah terima dan pulang pada waktu malam ketika hujan, tanpa melihat satu bahagian pun yang masih berupa rupa lama.
