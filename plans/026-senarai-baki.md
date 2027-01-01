# Pelan 026: senarai baki

Arahan pemilik, 26 Disember 2026: semua yang belum dibuat, termasuk pepijat kecil, disimpan di sini dan dibuat kemudian. Selepas 0.27.0, kerja biasa ialah memantau dan membaiki pepijat yang dijumpai pemain atau kita sendiri. Tanda setiap baris apabila siap, dan tambah pepijat baharu di sini.

## 1. Kerja pertama: Google menyimpan seluruh permainan (0.27.1)

Dipersetujui pemilik. Sekarang log masuk Google hanya ada di "Main bersama kawan" dan membawa wang, XP dan kenderaan sahaja (`src/lib/selaras.ts`, `src/bersama/akaun.ts`, `src/bersama/pemain-kekal.ts`).

- [x] Pelayan menyimpan simpanan penuh (`SaveV1`): hari, misi, topi, cerita, kurier upahan, cawangan, acara, hujung minggu. Had saiz, pengesahan bentuk, dan padam bersama "Padam kemajuan online".
- [x] Peranti baharu yang log masuk membuka permainan itu terus dari menu.
- [x] Dua peranti dengan kemajuan berbeza: tunjukkan kedua-duanya (nama, hari, tahap, wang, tarikh) dan pemain memilih. Tiada yang ditimpa tanpa ditanya.
- [x] Wang dan XP tidak dikira dua kali apabila simpanan penuh dan penyelarasan lama berjalan bersama.
- [x] Menu utama: "Main" kekal butang utama untuk tetamu; "Log masuk Google" di bawahnya; "Simpan dengan Google" bagi yang sudah ada kemajuan. Tiada skrin pilihan sebelum menu.
- [x] Tetapan grafik dan bunyi kekal mengikut peranti.
- [x] Sandaran `Sandaran` dan `scripts/pulih-sandaran.ts` merangkumi data baharu; semak had pelan percuma Cloudflare.
- [x] Kemas kini `public/privasi.html` dan `public/terma.html`.
- [x] Ujian dua peranti, luar talian, akaun dipadam dan versi permainan yang berbeza. Worker diterbitkan sebelum laman.

Had untuk dipantau: sandaran harian menghantar bahagian 44 KB, dan pelan percuma Cloudflare membenarkan 50 permintaan luar bagi setiap panggilan, jadi lebih kurang 2.2 MB selepas dimampatkan. Simpanan baharu ialah 1.4 KB termampat; simpanan lama lebih besar. Pecahkan sandaran kepada beberapa jam sebelum bilangan akaun Google menghampiri 1,000. `/pemilik` menunjukkan bilangan akaun Google dan "Ruang sandaran dipakai" (amaran pada 35 daripada 50), serta ralat jika sandaran gagal.

## 2. Pepijat dan ujian goyah yang diketahui

- [x] Acara Tahun Baru Cina: `Cannot read properties of null (reading 'boundingSphere')` selepas limau diambil. Punca: buah limau tanpa indeks tidak boleh digabungkan dengan kotaknya, jadi barang di tangan tiada bentuk. Dibaiki sebelum 0.27.0; `src/components/3d/barang-acara.test.ts` menyemak barang semua musim.
- [ ] `tests/e2e/hud-320.spec.ts` 640×360: ketikan NAIK BASIKAL tamat masa sekali semasa dua set ujian berjalan serentak; lulus 6 daripada 6 selepas itu. Pantau.
- [ ] `tests/contract/e2e/bandar-online-bajet.spec.ts`: kanvas tidak muncul dalam 5 saat pada ujian pertama pelayan baharu, sekali; lulus 4 daripada 4 selepas itu.
- [ ] Skrin memuat tersangkut pada 92% selama lebih 60 saat, sekali, dalam `tests/e2e/musim.spec.ts` (Krismas, paparan telefon) semasa komputer sibuk; lulus 6 daripada 6 selepas itu. Semak jika pemain melaporkan skrin memuat yang tidak selesai: satu muat turun yang tergantung tidak dicuba semula.

## 3. Kecacatan kecil pada rupa

- [x] Tepi tingkap van bergerigi. (van dilukis semula, 0.39.0)
- [x] Cat sedan tidak rata. (0.39.0)
- [x] Pemegang pintu hatchback ada kesan pelik. (0.39.0)
- [x] Tepi putih pada topi keledar basikal. (disemak 1 Jan 2027: bersih)
- [x] Daun kaku di atas jalan bersalji. (disembunyikan semasa salji, 0.39.0)
- [x] Kalungan perayaan bertindih dengan papan iklan. (tiang terdekat 9 m; garis pandangan sahaja)
- [x] Joystick bertindih dengan tepi kiri radio kereta. (tidak lagi pada 568 hingga 851 piksel)
- [x] Meter kapcai separuh terlindung oleh petua HUD pada tetingkap komputer yang sempit. (disemak pada 1024×640)
- [x] Notis panggilan bertindih dengan peta mini pada 568×320. (0.39.0, ada ujian)
- [x] Pautan undang-undang menu terlalu rapat dengan tepi bawah pada telefon melintang. (0.39.0)
- [x] Butang utama panel musim terpotong sedikit pada telefon pendek. (melekat di bawah panel, 0.39.0)
- [ ] Label "SERAH PARSEL" juga dipakai untuk makanan dan barang acara. Label ini dirujuk oleh ujian.

## 4. Sudah dibina, belum diuji dalam keadaan sebenar

- [ ] Sumbangan SociaBuzz sebenar hingga kod penyokong diterima.
- [ ] Pulih sandaran ke Worker sebenar.
- [ ] Rupa realistik pada telefon yang kuat.
- [ ] Getaran pada telefon sebenar.
- [ ] Simpanan kekal selepas aplikasi ditutup mengejut pada telefon sebenar.
- [ ] Paparan 3D terhenti kerana GPU dimatikan oleh sistem, pada peranti sebenar.
- [ ] Lumba Risalah terhadap Worker sebenar, dan pembersihan berjadual `kemasCabaran`.
- [ ] Bilik penuh 8 pemain, dan 5 hingga 10 orang sebenar.

## 5. Perlu keputusan atau tindakan pemilik

- [ ] Kekalkan atau buang "Main bersama kawan". Cadangan: kekalkan dahulu dan lihat penggunaannya.
- [ ] Acara online selepas Gotong-royong. Cadangan: tunggu reaksi pemain.
- [x] Fail kunci sandaran diletakkan dalam Google Drive oleh pemilik pada 26 Disember 2026. Jangan buka atau kongsi isinya.

## 6. Kemudian

- [ ] Penampilan kurier: kulit, rambut, misai, janggut, tudung, pakaian, kasut dan aksesori. `plans/027-penampilan-dan-idea-besar.md`, Bahagian A. Kerja ciri pertama selepas bahagian 1.
- [ ] Pilih idea besar daripada Bahagian B pelan yang sama.
- [ ] Papan nama penyokong (belum dijanjikan kepada pemain).
- [ ] Iklan ganjaran pilihan sendiri, apabila pemain sudah ramai.
- [ ] Domain sendiri, selepas pemilik meluluskan kosnya.
- [ ] Jadual `perayaan` dalam `src/world/musim.ts` tamat pada 2030; tambah tarikh Tahun Baru Cina dan Deepavali sebelum itu.
- [ ] `plans/035-pakej.md` masih ada kotak kosong daripada pelan lama. Semak mana yang masih relevan, kemudian tutup.

Digugurkan pemilik: 20 hingga 30 pemain sebilik, dan baling selipar.
