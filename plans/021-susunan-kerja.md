# 021 — Susunan kerja selepas 0.19.1

**Status: DIPERSETUJUI pemilik (2026-12-25): "siap yang sedia ada, teruskan dengan pelan yang belum siap, baru buat lain-lain".** Pelaksana: Claude.

Had: tiada kos bulanan. Perbelanjaan kecil sekali-sekala (contohnya domain) perlu izin pemilik dahulu.

## 1. Siapkan yang sedang berjalan

| Versi | Isi | Keadaan |
|---|---|---|
| 0.19.1 | Sandaran harian, pautan sokongan SociaBuzz | Ujian penuh berjalan pada `c9ea629` |
| 0.20.0 | Pelan 060 dan pepijat: Batal mengundi pelanggan semula, COD diminta dua kali, wang tidak dibundarkan ke sen | Kod siap di cawangan `memburu-021` |

## 2. Pelan lama yang belum siap (`HALA-TUJU.md`)

| Giliran | Pelan | Isi | Selesai apabila |
|---|---|---|---|
| 1 | 060 Imbangan ekonomi (kod siap) | Ukur masa bermain untuk setiap kenderaan dan tahap gudang, kemudian laraskan harga dan bayaran | Tiada kenderaan yang rugi dibeli, dan tiada jurang yang terlalu lama tanpa ganjaran |
| 2 | 064 Prestasi dan kestabilan | Sentakan semasa mula, memori telefon, ujian yang goyah | Diukur sebelum dan selepas |
| 3 | 058 Main luar talian (kod siap, ujian pelayar menunggu) | Solo boleh dibuka tanpa internet selepas lawatan pertama; boleh dipasang pada skrin utama | Dibuka dalam mod kapal terbang tanpa ralat, dan versi baharu masih diterima |
| 4 | 062 Online lebih lengkap (isyarat: kod siap; ujian dua pemain menunggu) | Isyarat cepat antara pemain; jatuh diuji dengan dua pemain sebenar | Tiada sembang bebas, supaya tidak perlu penyelia |
| 5 | 061 Jenis kerja baharu (makanan malam: kod siap; semakan bergambar menunggu) | Hantar makanan dari gerai, 7 malam hingga 1 pagi, basikal dan motor, solo sahaja. Memakai aliran parsel ekspres, manifest ditutup di pintu (`src/delivery/makanan.ts`) | Dimainkan dari gerai hingga pintu rumah pada waktu malam |
| 6 | 063 Perniagaan sendiri (logik dan panel: siap; semakan bergambar menunggu) | Lima calon kurier, gaji, dua cawangan (`src/career/pasukan.ts`, `urus-pasukan.ts`, `src/warehouse/KurierUpahan.tsx`). Solo sahaja | Kurier diambil, bekerja sehari, dan hasilnya muncul pada kad pukul 9 malam |

059 (kerosakan dan servis) siap melalui bengkel 0.12.0 dan pelan 019 jatuh.

## 3. Idea baharu yang dipersetujui

1. **Cabaran Harian**: laluan dan parsel yang sama untuk semua pemain pada hari itu, dengan papan masa. Masa disahkan pelayan, dan parsel dijana daripada tarikh.
2. **Kad hasil untuk dikongsi**: gambar hasil sehari kerja melalui menu kongsi telefon. Dijana dalam pelayar; tiada gambar dihantar ke pelayan.
3. **Getaran telefon** semasa melanggar, menyerah dan mengambil COD. Boleh dimatikan. Tidak disokong pada iPhone.
4. **Acara bermusim**: Ramadan, Raya, Merdeka, musim banjir.
5. **Pelanggan bercerita**: mesej pendek dan kerja khas selepas beberapa kunjungan.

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

## Urutan terbitan 0.20.0

**Worker dahulu, kemudian laman.** Pelayan lama memutuskan sambungan apabila menerima mesej `isyarat` yang tidak dikenali. Klien lama selamat dengan pelayan baharu: ia mengabaikan jenis mesej yang tidak dikenali.
