# Pelan 032: kerosakan, dorong dan tunda (selepas 0.40.0)

Permintaan pemilik (2027-01-02): kerosakan dikira dalam bilik online juga, kerana kemajuan solo dan online sudah digabungkan. Kenderaan yang rosak didorong (basikal, motor) atau dibawa orang ke bengkel (basikal hingga lori). Resit servis dipersetujui.

## Keadaan semasa

- Satu angka `condition` bagi setiap kenderaan. Haus 100% dalam 40 km, hentaman 3 hingga 25%, pecutan lemah di bawah 30%. Kenderaan tidak pernah mati di jalan.
- Dalam bilik online tiada haus, kerosakan atau penggunaan minyak (`drainActive` dan `langgar` pulang awal). Akaun menyimpan wang, XP dan senarai kenderaan, tanpa keadaannya.

## Langkah

1. **Resit servis.** Satu butang dan satu harga. Resit menyenaraikan kerja ikut jenis kenderaan (rantai, brek, tayar, minyak hitam, bateri).
2. **Rosak (solo).** Pada 5% ke bawah kenderaan tidak boleh ditunggang. Amaran pada 30% dan 15%. Tidak berlaku sebelum tiga serahan berjaya.
3. **Dorong.** Basikal, skuter dan motor: percuma, selaju berjalan, anak panah ke bengkel.
4. **Panggil Raju.** Semua kenderaan: lori tunda membawa kenderaan, kurier dan parsel ke bengkel. Bayaran kecil ikut jenis. Tanpa wang yang cukup, tundaan percuma: pemain tidak boleh tersangkut.
5. **Online.** Keadaan kenderaan disimpan dalam akaun dan digabungkan dengan solo; bengkel dibuka dalam bilik; servis dibayar daripada wang akaun. Pelayan mengesahkan bayaran. Dilanggar pemain lain tidak merosakkan kenderaan mangsa. Worker diterbitkan sebelum laman.
6. Minyak dan bateri dalam bilik online: selepas langkah 5 terbukti stabil.

## Siap apabila

- Ujian unit dan pelayar bagi setiap langkah, dua pemain dalam satu bilik, dan dimainkan di telefon dengan sentuhan.
