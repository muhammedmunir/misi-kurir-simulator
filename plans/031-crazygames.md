# Pelan 031: CrazyGames secepat mungkin

Keutamaan pemilik, 30 Disember 2026: terbit di CrazyGames (atau platform popular) secepat mungkin dan dapatkan pendapatan. Pelan ini didahulukan daripada 0.33 dan 0.34, kecuali kerja yang menyentuh masa memuat.

## Syarat (docs.crazygames.com, dibaca 30 Disember 2026)

- Pelancaran Asas: 7 hingga 21 hari, sekurang-kurangnya 500 permainan, tiada pendapatan. SDK pilihan. Tanpa SDK had 50 MB keseluruhan; dengan SDK 250 MB dan 50 MB sebelum permainan bermula. Paling banyak 1,500 fail.
- Telefon: 20 MB atau kurang sebelum permainan bermula untuk layak ke halaman utama telefon.
- Bahasa Inggeris wajib. Alamat relatif. Tiada log masuk luar (Google), butang skrin penuh sendiri, promosi atau pautan ke permainan di luar. Teks sekurang-kurangnya 11 px. Kandungan PEGI 12.
- Pelancaran Penuh: dijemput jika purata masa bermain, pemain kembali, penukaran ke permainan dan kadar klik baik. Iklan dan pendapatan bermula di sini. Bayaran bulanan selepas €100, melalui PayPal atau pindahan bank.
- Tidak eksklusif. Poki meminta eksklusif web, jadi CrazyGames dahulu.

## Keadaan sekarang

- Binaan 46 MB; 19.6 MB hingga menu. Muat, tetapi hampir dengan had.
- Kira-kira 1,700 teks unik (9,600 perkataan) dalam Bahasa Melayu.
- Menu 13 hingga 33 saat di Poco. Ini risiko terbesar kepada "penukaran ke permainan".

## Susunan

1. **Mod portal. Siap (`npm run build:portal`): 294 fail, 47.5 MB, tiada sambungan luar.** Satu suis binaan yang membuang Google, SociaBuzz, radio luar, Google Fonts, PWA, permintaan skrin penuh, sejarah versi dan pautan luar. Solo sahaja dahulu.
2. **Bahasa Inggeris.** Kamus tunggal; Bahasa Melayu kekal sebagai asal di laman sendiri. Ujian memastikan tiada teks Melayu tertinggal dalam binaan portal.
3. **Masa memuat.** Kurangkan program shader dan aset yang tidak dipakai dalam mod portal.
4. **SDK.** Isyarat mula bermain, simpanan awan CrazyGames, dan iklan yang hanya hidup pada Pelancaran Penuh.
5. **Bahan kedai.** Tajuk, penerangan, gambar muka dan video pendek.
6. **Pemilik:** buka akaun pembangun, terima terma, hantar permainan dan isi maklumat bayaran sendiri.
