# 021 — Susunan kerja selepas 0.19.1

**Status: DIPERSETUJUI pemilik (2026-12-25): "siap yang sedia ada, teruskan dengan pelan yang belum siap, baru buat lain-lain".** Pelaksana: Claude.

Had: tiada kos bulanan. Perbelanjaan kecil sekali-sekala (contohnya domain) perlu izin pemilik dahulu.

## 1. Siapkan yang sedang berjalan

| Versi | Isi | Keadaan |
|---|---|---|
| 0.19.1 | Sandaran harian, pautan sokongan SociaBuzz | Terbit 2026-12-25 (`ced5e11`, Worker `a143a6b4`) |
| 0.20.0 | Pelan 060 dan pepijat: Batal mengundi pelanggan semula, COD diminta dua kali, wang tidak dibundarkan ke sen | Terbit 2026-12-25 (`df78387`, Worker `533cd78f`) |
| 0.21.0 | Musim dengan salji Krismas, cerita pelanggan, Lumba Risalah, sejarah kemas kini, perlanggaran kurier | Terbit 2026-12-25 (`403c36d`, Worker `3cfd9fa7`) |
| 0.22.0 | Tutorial hidup dengan Abang Din, app pesanan makanan, skrin telefon yang tenang, pintu gudang dan rumah | Terbit 2026-12-25 (`32d72ee`, Worker kekal `3cfd9fa7`) |
| 0.23.0 | Kerjaya 50 level, tiga watak bandar, acara Hadiah Krismas, papan iklan | Terbit 2026-12-26 (`b2d5f81`, Worker `79272bd8`) |
| 0.24.0 | Acara Tengkujuh, Ramadan, Raya dan Merdeka, butang "Guna rupa ringan", pelanggan bengkel tidak lagi berulang-alik | Terbit 2026-12-26 (`51d967a`, Worker `34cdfffe`) |
| 0.24.2 | Butang Kembali telefon, sambung semula selepas telefon mematikan tab, isi minyak dibaiki, badan motosikal rupa ringan (termasuk 0.24.1) | Terbit 2026-12-26 (`9c00f55`, tiada perubahan Worker) |
| 0.25.0 | Skrin Sokong dan kod penyokong, corak topi Hati, susun atur Tetapan dan dialog, paparan 3D pulih selepas telefon mematikan grafik | Terbit 2026-12-26 (`0a398dd`, Worker `c1cd9338` dahulu) |
| 0.26.0 | Satu dunia, radio, meter, cermin sisi dan pemegang telefon ([Pelan 024](024-satu-dunia-dan-radio.md)) | Terbit 2026-12-26 (`db2f401`, Worker `261fc5cb` dahulu) |
| 0.26.1 | Rupa realistik: kedua-dua cermin dalam gambar, tangan kekal pada hendal, cermin Sport 250. Simpanan tidak hilang semasa muat semula | Terbit 2026-12-26 (`505aa0d`, tiada perubahan Worker) |
| 0.27.0 | Acara hujung minggu (Jualan Mega, Gotong-royong, Pasar Malam) dan musim Tahun Baru Cina, Kaamatan dan Gawai, Deepavali ([Pelan 025](025-acara-hujung-minggu.md)) | **Terbit 2026-12-26** (`0b7170e`, Worker `10de08e7`) |
| 0.27.1 | Google menyimpan seluruh permainan, log masuk dari menu utama, dan had pelan percuma dalam dashboard ([Pelan 026](026-senarai-baki.md) bahagian 1) | **Terbit 2026-12-28** (`73ce0da`, Worker `8fba5fc1`) |

## 2. Pelan lama yang belum siap (`HALA-TUJU.md`)

| Giliran | Pelan | Isi | Selesai apabila |
|---|---|---|---|
| 1 | 060 Imbangan ekonomi (kod siap) | Ukur masa bermain untuk setiap kenderaan dan tahap gudang, kemudian laraskan harga dan bayaran | Tiada kenderaan yang rugi dibeli, dan tiada jurang yang terlalu lama tanpa ganjaran |
| 2 | 064 Prestasi dan kestabilan (sentakan: siap) | Sentakan semasa mula, memori telefon, ujian yang goyah | Diukur sebelum dan selepas |
| 3 | 058 Main luar talian (siap, ujian pelayar lulus) | Solo boleh dibuka tanpa internet selepas lawatan pertama; boleh dipasang pada skrin utama | Dibuka dalam mod kapal terbang tanpa ralat, dan versi baharu masih diterima |
| 4 | 062 Online lebih lengkap (isyarat: siap, ujian dua pemain lulus) | Isyarat cepat antara pemain; jatuh diuji dengan dua pemain sebenar. Had yang diterima: pemain lain melihat kurier berdiri di sebelah kenderaan, bukan animasi rebah, kerana mesej kedudukan tidak membawa keadaan jatuh | Tiada sembang bebas, supaya tidak perlu penyelia |
| 5 | 061 Jenis kerja baharu (makanan malam: siap) | Hantar makanan dari gerai, 7 malam hingga 1 pagi, basikal dan motor, solo sahaja. Memakai aliran parsel ekspres, manifest ditutup di pintu (`src/delivery/makanan.ts`) | Dimainkan dari gerai hingga pintu rumah pada waktu malam |
| 6 | 063 Perniagaan sendiri (siap) | Lima calon kurier, gaji, dua cawangan (`src/career/pasukan.ts`, `urus-pasukan.ts`, `src/warehouse/KurierUpahan.tsx`). Solo sahaja | Kurier diambil, bekerja sehari, dan hasilnya muncul pada kad pukul 9 malam |

059 (kerosakan dan servis) siap melalui bengkel 0.12.0 dan pelan 019 jatuh.

## 3. Idea baharu yang dipersetujui

1. **Cabaran Harian** (kod siap di `cabaran-022`, dinamakan "Lumba Risalah" kerana "Cabaran harian" sudah dipakai oleh misi): lima peti surat dengan basikal, laluan dijana daripada tarikh Malaysia (`src/bersama/cabaran.ts`, `src/cabaran/`). Pelayan menolak masa yang mustahil atau tidak sepadan dengan jamnya sendiri (`POST /cabaran`). Solo sahaja.
2. **Kad hasil untuk dikongsi** (siap): gambar hasil sehari kerja melalui menu kongsi telefon. Dijana dalam pelayar; tiada gambar dihantar ke pelayan.
3. **Getaran telefon** (kod siap; belum dirasa pada telefon sebenar) semasa melanggar, menyerah dan mengambil COD. Boleh dimatikan. Tidak disokong pada iPhone.
4. **Acara bermusim** (kod siap, `src/world/musim.ts`, `src/components/3d/HiasanMusim.tsx`): Ramadan, Raya, Merdeka, tengkujuh. Ramadan dan Syawal dikira daripada kalendar Hijrah pelayar (Umm al-Qura tambah sehari untuk 1 Syawal); 2027 dan 2028 sepadan dengan tarikh yang diterbitkan, tetapi anak bulan boleh mengubahnya sehari. `?musim=raya` memaparkan satu musim. Pelayar ujian tidak bermusim.
5. **Pelanggan bercerita** (siap, `src/cerita/`, ujian pelayar lulus): mesej pendek dan kerja khas selepas beberapa kunjungan.

6. **App pesanan makanan dalam telefon** (kod siap untuk 0.22.0, `src/malam/AppPesanan.tsx`; semakan bergambar belum; idea pemilik 25 Disember 2026):
   - Pukul 7 malam telefon kurier berbunyi: "Pesanan makanan dibuka". Tiada bunyi jika kenderaan aktif bukan basikal atau motor.
   - App menunjukkan senarai pesanan: gerai, penerima, jarak dan upah. Butang "Terima" menetapkan papan arah ke gerai.
   - Beg diambil di gerai, dihantar ke rumah, kemudian app menawarkan pesanan seterusnya.
   - Jika masih ada parsel, app menyebut apa yang perlu disiapkan dahulu. Pergi terus ke gerai masih boleh.
   - Selesai apabila pemain baharu boleh memulakan kerja malam tanpa mengetahui lokasi gerai terlebih dahulu.

7. **Tutorial hidup** (sedang dibina untuk 0.22.0, arahan pemilik 25 Disember 2026): Abang Din memimpin kurier baharu dalam dunia; tiada kad arahan. App pesanan makanan (6) menyusul selepasnya.
9. **Skrin telefon yang tenang** (arahan pemilik 25 Disember 2026, untuk 0.22.0, dibuat sebelum 8):
   - Penjuru kanan bawah sentiasa butang gerak (Lari atau BREK). Butang kuning di sebelahnya muncul hanya apabila ada tindakan.
   - Maklumat yang tidak membantu pada saat itu disembunyikan; Bonus, Mesej, Pesanan dan Lumba berada dalam satu butang Telefon.
   - Diukur pada lima saiz telefon, kedua-dua rupa: sasaran sekurang-kurangnya 44 px, tiada pertindihan, dan bahagian skrin yang tertutup berkurang.
   **Didahulukan untuk 0.23.0:** kerjaya 50 level, sasaran dan tiga watak, `plans/022-kerjaya-dan-watak.md`.
8. **Sokongan yang kelihatan** (idea pemilik 25 Disember 2026; dimulakan pada `cabaran-023` untuk 0.23.0). Kod siap: ajakan dalam ringkasan hari (`src/components/AjakSokong.tsx`) dan tiga papan iklan (`src/components/3d/PapanIklan.tsx`). Hiasan penyokong siap dalam 0.25.0: skrin **Sokong** memberi kod `SK-XXXX-XXXX`, webhook SociaBuzz menyimpan kod itu sahaja, dan penyokong menerima corak topi Hati (`src/sokong/`, `src/bersama/penyokong.ts`, `server/src/penyokong.ts`). Pemilik perlu menampal alamat webhook dari `/pemilik`, bahagian Penyokong, ke dalam SociaBuzz sekali sahaja; sebelum itu kod boleh dimasukkan dengan tangan. Bentuk makluman SociaBuzz yang sebenar belum dilihat:
   - Ajakan menyokong pada saat gembira (ringkasan hari yang baik, naik pangkat), boleh ditutup dan jarang berulang.
   - Penyokong mendapat hiasan sahaja: lencana nama atau topi. Tiada kelebihan dalam papan kedudukan.
   - Papan iklan tepi jalan dan papan nama kedai penaja sebagai sebahagian dunia.
   - Iklan ganjaran pilihan sendiri hanya apabila pemain sudah ramai (memerlukan akaun rangkaian iklan atas nama pemilik). Tiada banner dan tiada pop-up.

9. **Acara bermusim yang boleh dimainkan** (idea pemilik 25 Disember 2026; Krismas dibina bersama 0.23.0, reka bentuk dan senarai dalam `plans/023-acara-musim.md`). Musim sekarang mengubah rupa bandar dan memberi tip; acara menambah kerja khas dengan permulaan, kemajuan dan hadiah kenangan yang kekal. Cadangan untuk direka kemudian:
   - Krismas: hantar hadiah ke semua sembilan alamat; setiap serahan menyalakan lampu pada pokok besar di padang.
   - Raya: balang kuih yang mudah pecah, kemudian rumah terbuka. Ramadan: juadah mesti sampai sebelum berbuka.
   - Merdeka: konvoi berhias. Tengkujuh: bantuan kepada rumah yang dilanda banjir.
   - Hadiah ialah hiasan (topi, warna, lencana tahun), tanpa kelebihan dalam papan kedudukan. Kemajuan bersama semua pemain hanya jika pelan percuma Cloudflare mencukupi.

Digugurkan pemilik: 20 hingga 30 pemain sebilik, dan baling selipar.

## Ukuran 060 (2026-12-25)

Simulasi trip dengan peta, saiz kumpulan, bayaran dan kos tenaga sebenar. Kelajuan purata dianggap 55% daripada kelajuan tertinggi, 22 saat bagi setiap alamat. Ini anggaran, bukan data pemain.

| Beli | Harga lama | Masa lama | Harga baharu | Masa baharu |
|---|---|---|---|---|
| Kapcai 110 | RM800 | 0.8 jam | RM800 | 0.8 jam |
| Motor 150 | RM1,800 | 2.3 jam | RM1,400 | 1.8 jam |
| Hatchback | RM6,000 | 5.7 jam | RM2,800 | 3.0 jam |
| Sedan | RM10,000 | 7.1 jam | RM4,200 | 3.0 jam |
| Van | RM16,000 | 10.0 jam | RM6,500 | 4.0 jam |
| Lori | RM42,000 | 13.2 jam | RM18,000 | 5.6 jam |
| Jumlah | | 39.1 jam | | 18.3 jam |

Pelayan online memakai katalog harga yang sama, jadi Worker mesti dideploy bersama versi ini. Selepas lori tiada lagi pembelian besar: pelan 063 (perniagaan) mengisi tempat itu.

## Ukuran 064 (2026-12-25)

Kad grafik terbina komputer pemilik, 1600×900, binaan produksi. Bingkai paling lama ketika kali pertama naik kenderaan:

| Rupa | Sebelum | Selepas |
|---|---|---|
| Realistik | 605 ms | tiada bingkai melebihi 50 ms |
| Ringan | 318 ms | tiada bingkai melebihi 50 ms |

Puncanya shader topi keledar yang baru disusun ketika topi pertama kali dilukis. Memori JavaScript: 221 MB (realistik), 102 MB (ringan). Memori telefon sebenar belum diukur.

## Urutan terbitan 0.20.0

**Worker dahulu, kemudian laman.** Pelayan lama memutuskan sambungan apabila menerima mesej `isyarat` yang tidak dikenali. Klien lama selamat dengan pelayan baharu: ia mengabaikan jenis mesej yang tidak dikenali.
