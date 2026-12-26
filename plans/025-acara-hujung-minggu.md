# Pelan 025: acara hujung minggu dan perayaan yang belum ada

Dipersetujui pemilik pada 26 Disember 2026 ("saya setuju, teruskan ikut susunan anda"). Bermula selepas 0.26.1 terbit.

## Masalah

Acara sekarang semuanya bermusim. Dari 8 April hingga 15 Ogos dan 17 September hingga 14 November tiada acara langsung. Semasa musim pula, acaranya hanya sembilan hantaran, jadi pemain yang sudah habis tiada sebab untuk kembali.

## Peraturan

- Hujung minggu ialah Sabtu dan Ahad sebenar, waktu Malaysia, dikira dalam `src/bersama/hujung-minggu.ts`. Klien dan pelayan bersetuju tanpa menghantar jadual.
- Satu acara setiap minggu, bergilir. Semasa musim, Pasar Malam dilangkau kerana Dataran dipakai oleh binaan musim.
- Acara musim memegang Dataran dan notis besar. Acara hujung minggu memakai notis kecil sekali sehari dan satu baris dalam telefon kurier.
- Pemain baharu tidak nampak acara sehingga tutorial tamat.
- Kemajuan dalam `Career`, disahkan semasa simpanan dibaca. Simpanan lama tanpa medan itu kekal sah.
- `?acara=jualan` (atau `pasar`, `gotong`) memaparkan satu acara dalam DEV dan pelayar automatik. Pelayar ujian tidak beracara mengikut tarikh.
- Susunan rng dalam `generateInbound` ialah kontrak dan tidak disentuh.

## Acara

1. **Jualan Mega** (solo). Lebih banyak parsel di meja isihan, dan bonus wang pada tiga anak tangga jumlah hantaran sepanjang hujung minggu.
2. **Gotong-royong** (acara online pertama). Semua pemain menyumbang kepada satu sasaran bandar. Lima peringkat (30 hingga 600 hantaran) supaya yang pertama boleh dicapai walaupun pemain sedikit. Pelayan mengira, dengan had bagi setiap pemain; laporan dibuat selepas manifest ditutup, bukan setiap parsel, supaya kekal dalam pelan percuma. Tanpa sambungan, sumbangan disimpan dan dihantar kemudian.
3. **Pasar Malam** (solo). Gerai dan lampu di Dataran waktu malam, dan pesanan makanan bertambah.

Selepas itu: **Tahun Baru Cina**, **Gawai dan Kaamatan**, **Deepavali**, memakai sistem Pelan 023 (data `ACARA`, satu fail Dataran, barang, corak topi, dialog). Tarikh Tahun Baru Cina dan Deepavali perlu jadual yang disemak dengan sumber rasmi, bukan dikira sendiri.

## Senarai

- [x] Jadual hujung minggu, pilihan pratonton dan ujian unit
- [x] Jualan Mega
- [x] Gotong-royong: pelayan, klien, panel, ujian dua pemain
- [x] Pasar Malam: kedua-dua rupa, belanjawan lukisan telefon
- [x] Semakan bergambar pada telefon dan komputer, ujian penuh, terbitan 0.27.0 pada 2026-12-26
- [x] Tiga perayaan. Jadual tarikh dalam `musimPada` tamat pada 2030 dan perlu ditambah sebelum itu
