# 022: Kerjaya 50 level, sasaran dan tiga watak (0.23.0)

Dipersetujui pemilik pada 25 Disember 2026 ("saya ikut semua recommanded dari anda"). Punca: selepas tutorial, pemain bebas terlalu awal, tidak tahu apa yang dikejar, dan naik level tidak bermakna.

## Ukuran

Simulasi 40 hingga 60 pemain, trip demi trip, dengan peta, saiz kumpulan, bayaran, kos tenaga, reputasi, pangkat dan misi daripada kod sebenar. Andaian: kelajuan purata 55% daripada kelajuan tertinggi, 22 saat setiap alamat, 12% cubaan gagal, tiada naik taraf dibeli. Ini anggaran, bukan data pemain.

Masalah sekarang:

- Lv.10 dicapai selepas kira-kira 1.1 jam dengan wang RM456. Van berharga RM6,500 dan baru mampu dibeli pada kira-kira 7.6 jam.
- Hasil seminit: basikal RM7, motor RM13 hingga RM14, kereta RM17 hingga RM20, van RM54, lori RM293. Bahagian tengah panjang dan hambar, dan lori terlalu tinggi.
- Lengkung XP naik 30% setiap level: Lv.50 memerlukan 126 juta XP.

## Reka bentuk

1. **Lengkung XP:** sama seperti sekarang hingga Lv.15, kemudian kos naik 350 XP setiap level. Lv.20 = 35,652; Lv.50 = 357,282. Tiada pemain turun level. Had 50. Pelayan (`tahapDaripadaXP`) dan solo (`tahapDaripada`, `withXP`) mesti memakai satu fungsi yang sama.
2. **Hadiah naik level:** RM20 x level baharu.
3. **Harga dan bayaran:** van RM5,500; palet RM48 hingga RM90, purata 66% daripada sekarang (kontrak 043: sentiasa lebih daripada kotak pukal RM45). Pelayan memakai nilai yang sama.
4. **Pembukaan:**

| Level | Dibuka | Masa (laluan biasa) |
|---|---|---|
| 1 | Hantar parsel, servis, topi, bonus harian, main bersama | mula |
| 2 | Naik taraf kenderaan di bengkel | |
| 3 | E-Skuter, hantar makanan malam | |
| 5 | Motor | 0.3 jam |
| 7 | Lumba Risalah | |
| 10 | Kereta, gudang tahap 1 | 1.6 jam |
| 15 | Van, gudang tahap 2, kurier upahan | 4.4 jam |
| 20 | Lori, gudang tahap 3 | 8.6 jam |
| 25, 30 | Cawangan pertama, cawangan kedua | |
| 35, 40, 50 | Hiasan dan gelaran khas | Lv.50: kira-kira 25 jam |

5. Dalam simulasi tiada pemain menunggu level apabila wang sudah cukup, dalam ketiga-tiga laluan (biasa, beli semua, terus ke van). E-Skuter dibuka pada Lv.3 kerana pada Lv.5 pemain menunggu 7.7 minit. Simulasi ini kini ujian tetap: `src/career/kerjaya.test.ts`.
6. Pemain lama mengekalkan semua yang dimiliki atau pernah dibuka. Yang terkunci kekal kelihatan bersama syaratnya.
7. **Sasaran:** satu baris yang sentiasa kelihatan, mengira wang dan level, contohnya "Kereta pertama: Lv.8 / 10, RM1,240 / RM2,800". Pada telefon ia tidak menambah kad baharu.
8. **Tiga watak:** Abang Din di gudang (sasaran, naik taraf gudang), penjual di sebelah kenderaan pameran (beli kenderaan), Raju di bengkel (servis, naik taraf, topi). Panel sedia ada dibuka dengan bercakap kepada mereka.
9. Profil menerangkan level, reputasi dan pangkat.

## Syarat siap

- Simulasi menjadi ujian kekal: gagal jika pemain perlu menunggu level selepas wangnya cukup, atau jika jarak antara dua kenderaan melebihi 5 jam pada laluan biasa.
- Kontrak 043 (`minLevel` 5 hingga 10, hanya lori bersyarat) dikemas kini oleh perancang.
- Worker dideploy dahulu, kemudian laman.
- Semakan bergambar telefon dan desktop, kedua-dua rupa.

## Kemajuan

- [x] Lengkung 50 level, hadiah level, harga van, bayaran palet dan syarat level kenderaan, untuk solo, bilik dan pelayan (`src/career/tahap.ts`). Simulasi ialah ujian tetap (`src/career/kerjaya.test.ts`).
- [x] Ciri lain dibuka mengikut level; pemain lama mengekalkan ciri yang sudah terbuka.
- [x] Sasaran yang sentiasa kelihatan.
- [x] Tiga watak: Abang Din, penjual, Raju.
- [x] Penerangan level, reputasi dan pangkat dalam profil.
- [x] Semakan bergambar, papan iklan dan ajakan menyokong, ujian penuh, terbitan 0.23.0 pada 2026-12-26 (`b2d5f81`, Worker `79272bd8`).
