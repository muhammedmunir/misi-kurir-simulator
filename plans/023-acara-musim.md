# Pelan 023: acara bermusim (diterbitkan bersama 0.23.0)

Diminta pemilik: "jika ada event seperti krismas akan ada event baru yang menarik". Solo sahaja, satu sistem berasaskan data untuk semua musim.

## Cara main

1. Pada musimnya, butang **Acara** muncul dalam telefon kurier selepas tutorial, dan Dataran ditanda pada peta (−20, 29.2), sebelah gudang.
2. Di Dataran, kurier mengambil sehingga 3 hadiah sekali jalan. Tiga perjalanan meliputi sembilan alamat.
3. Penerima sentiasa menunggu, siang atau malam, tanpa had masa. Setiap penerima ada kata-kata sendiri.
4. Setiap hadiah yang sampai menyalakan satu tingkat lampu pokok. Lampu itu menunggu sehingga pemain cukup dekat untuk melihatnya.
5. Selepas sembilan: "Nyalakan bintang" di Dataran. Ganjaran RM100, corak topi "Kepingan salji" dan kenangan "Krismas 2026" dalam profil.

## Peraturan

- Data setiap musim dalam `ACARA` (`src/acara/acara.ts`). Tambah musim baharu di situ, dan rupa Dataran dalam `src/components/3d/dataran/` (satu fail bagi setiap musim).
- Barang acara ialah parsel dengan `makanan` (upah) dan `acara` (musim), jadi ia mengikut aliran pesanan makanan.
- Kemajuan dalam `Career.acara`, disahkan semasa simpanan dibaca. Tahun acara ialah tahun ia bermula; Januari milik tahun sebelumnya.
- Tiada kelebihan papan pendahulu, dan tidak dibuka dalam main bersama.
- Corak topi baharu perlu Worker diterbitkan dahulu.

## Senarai

- [x] Data, muatan, kemajuan, ganjaran, simpanan dan ujian unit
- [x] Panel, butang telefon, notis, peta, kenangan dalam profil
- [x] Pokok Krismas, lampu, bintang dan percikan
- [x] Semakan bergambar kedua-dua rupa, siang dan malam, telefon dan komputer (Krismas)
- [x] Ujian pelayar untuk satu perjalanan penuh (`tests/e2e/acara.spec.ts`)
- [x] Nota keluaran, ujian penuh, terbitan 0.23.0 pada 2026-12-26
- [x] Tengkujuh, Ramadan, Raya dan Merdeka: data, binaan Dataran, barang dan corak topi (cawangan `cabaran-025`, untuk 0.24.0)
- [ ] Semakan bergambar empat musim itu dalam kedua-dua rupa, dan ujian pelayarnya
- [ ] Terbitan 0.24.0 sebelum 2 Januari (Worker dahulu, kerana empat corak topi baharu)
