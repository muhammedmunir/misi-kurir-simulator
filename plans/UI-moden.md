# Pakej UI: skrin muat, menu, HUD, peta dan panel

**Status: siap, menunggu semakan pemilik ([laporan](LAPORAN-UI.md)).** Diluluskan pemilik pada 2026-12-22, sebelum R5. Cabang `ui-moden`, dari `r4-kenderaan`.

Aduan pemilik: "ui/ux dari loading masa buka game ini, menu mula2 dan lain dan intergrasi dari map hingga semua biar lagi nak moden dan tak nampak kaku".

## Arah reka bentuk

Bacaan: antara muka permainan simulasi kurier untuk pemain Malaysia di komputer dan telefon, dalam bahasa **papan tanda lebuh raya Malaysia**. Dial: ENERGY 2, RHYTHM 2, MOTION 2.

| Keputusan | Sebab |
|---|---|
| Dunia permainan ialah latar setiap skrin | Dunia realistik ialah perkara paling menarik dalam permainan ini; menu dahulu menyembunyikannya |
| Papan hijau dengan garis putih di dalam tepi, untuk destinasi sahaja | Pemain Malaysia terus membacanya sebagai "arah ke". Inilah motif identiti; jika dipakai pada semua panel, maknanya hilang |
| Permukaan panel hijau hampir hitam `#0e1f1b`, tanpa kaca kabur | Teks kekal terbaca di atas dunia yang terang dan tidak menambah kerja GPU |
| Ambar `#f59e0b` hanya untuk tindakan seterusnya, sasaran dan laluan | Panduan gaya: ambar ialah perkara yang pemain perlu lihat |
| Fon Barlow dan Barlow Semi Condensed | Dilukis daripada papan tanda jalan; angka sempit muat dalam HUD telefon |
| Ikon piktogram padat buatan sendiri | Bentuk padat seperti papan tanda jalan, terbaca di atas dunia. Menggantikan emoji |
| Jejari 4 px (papan), 10 px (panel), bulat (kawalan sentuh dan peta mini) | Bentuk membezakan maklumat, bekas dan kawalan |
| Gerakan: kamera mengayun dari menu ke belakang kurier; panel masuk 180 ms; nombor wang dan XP berubah | Menunjukkan sebab dan akibat. `prefers-reduced-motion` dan tetapan "Kurangkan pergerakan" mematikannya |

Dua langkah saiz teks utama: 15 px badan dan 13 px kecil, dalam `rem` supaya tetapan saiz teks benar-benar berfungsi.

## Langkah

1. **Asas:** token, fon, ikon, butang, panel, fokus, keadaan hover, aktif dan mati.
2. **Skrin muat dan menu:** gambar bandar sebenar pada bingkai pertama. Dunia dimuat di belakang menu, jadi Teruskan terus masuk. Kemajuan muat yang tidak berundur. Pilih watak dalam dunia sebenar.
3. **HUD:** papan arah, penunjuk laju dan tenaga, gesaan tindakan ikut keadaan, kad tugas, notis.
4. **Peta:** peta mini dan peta penuh daripada data dunia yang sama; laluan ikut jalan; arahan belokan semasa memandu.
5. **Panel:** gudang, pengedar, bengkel, stesen, serah terima, ringkasan, kerjaya, tetapan, lobi, maklum balas.
6. **Semakan:** gate penuh, telefon potret dan landskap, papan kekunci, kontras, laporan.

## Pepijat yang mesti dibaiki bersama

- Saiz Font, Mod Buta Warna, Kontras Tinggi dan Reset Data Permainan dalam Tetapan tidak melakukan apa-apa.
- Tetapan yang diubah sebelum Permainan Baru hilang apabila permainan bermula.
- Skrin muat kosong hitam sementara kod permainan dimuat turun.

## Penerimaan

- Dari butang Teruskan atau Mula Misi ke permainan: ≤ 1 s jika dunia sudah siap di belakang menu.
- Buka halaman sehingga boleh bermain: ≤ 6 s pada pelayan tempatan, seperti sasaran R2.
- FPS dalam permainan tidak lebih rendah daripada R4 pada RTX dan AMD.
- Semua kontrak HUD telefon kekal lulus: dunia kelihatan ≥ 70% landskap dan ≥ 80% potret.
- Tiada kawalan yang tidak berfungsi. Setiap teks ≥ 4.5:1.

## Pindaan kontrak

- 011: latar status HUD tidak lagi ditulis sebagai gaya dalam baris. Ujian kini menyemak token `--hud-bg` dan kontrasnya.
- 049b: teks petunjuk tenaga tanpa sempang panjang ("Membawa barang: tidak boleh lari").
- 006, 006b, 048: "Baki salah, kira semula" menggantikan mesej lama yang memakai sempang panjang.
- 005 (9a): fon dalam `THIRD_PARTY_NOTICES.md` ialah Barlow, bukan Inter.
- 008: bilangan parsel yang dilukis datang daripada `parselDiTangan()`, kerana parsel kekal di tangan sehingga dimasukkan ke dalam peti.
- `delivery-system.test.ts`, `serahan-alamat-sama.spec.ts`: beberapa parsel ke alamat yang sama diambil sekali dan diserahkan dalam satu lawatan.
- Kontrak baharu: `UI-satu-trip.test.ts` dan `UI-gerakan.test.ts`.

## Tambahan daripada maklum balas pemilik (2026-12-22)

| Maklum balas | Pembaikan |
|---|---|
| Lutut kadang-kadang pelik | Klip dibina semula dengan arah lutut dihadkan ke hadapan; IK semasa bermain memakai arah yang sama |
| Paha rapat semasa berlari | Lutut dan tapak kaki direnggangkan, pinggul dinaikkan sedikit |
| Angkat barang pelik | Parsel dipegang rapat ke badan dan tidak menutup dada |
| Letak kotak ke basikal atau motor pelik | Kotak dahulu lebih besar daripada peti dan hilang serta-merta. Kini kotak muat, kurier melangkah ke peti, tudung terbuka, kotak dimasukkan atau dikeluarkan dengan tangan |
| Satu alamat perlu dua kali angkut | Satu trip, satu bukti, satu jumlah COD, satu serahan |
