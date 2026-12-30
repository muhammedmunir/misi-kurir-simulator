# Pelan 031: CrazyGames secepat mungkin

Keutamaan pemilik, 30 Disember 2026: terbit di CrazyGames (atau platform popular) secepat mungkin dan dapatkan pendapatan. Pelan ini didahulukan daripada 0.33 dan 0.34, kecuali kerja yang menyentuh masa memuat.

## Syarat (docs.crazygames.com, dibaca 30 Disember 2026)

- Pelancaran Asas: 7 hingga 21 hari, sekurang-kurangnya 500 permainan, tiada pendapatan. SDK pilihan. Tanpa SDK had 50 MB keseluruhan; dengan SDK 250 MB dan 50 MB sebelum permainan bermula. Paling banyak 1,500 fail.
- Telefon: 20 MB atau kurang sebelum permainan bermula untuk layak ke halaman utama telefon.
- Bahasa Inggeris wajib. Alamat relatif. Tiada log masuk luar (Google), butang skrin penuh sendiri, promosi atau pautan ke permainan di luar. Teks sekurang-kurangnya 11 px. Kandungan PEGI 12.
- Pelancaran Penuh: dijemput jika purata masa bermain, pemain kembali, penukaran ke permainan dan kadar klik baik. Iklan dan pendapatan bermula di sini. Bayaran bulanan selepas €100, melalui PayPal atau pindahan bank.
- Portal pembangun, dibaca 30 Disember 2026: permainan baharu daripada pembangun baharu ditutup 21 Disember hingga 10 Januari. Draf masih boleh disediakan. Satu permainan sahaja boleh menunggu semakan pada satu masa.
- Tidak eksklusif. Poki meminta eksklusif web, jadi CrazyGames dahulu.

## Keadaan sekarang

- Binaan 46 MB; 19.6 MB hingga menu. Muat, tetapi hampir dengan had.
- Kira-kira 1,700 teks unik (9,600 perkataan) dalam Bahasa Melayu.
- Menu 2 hingga 3 saat di Poco (dahulu 13 hingga 33). Bandar siap di belakangnya kira-kira 26 hingga 29 saat selepas halaman dibuka, dengan shader yang belum pernah disusun.

## Susunan

1. **Mod portal. Siap (`npm run build:portal`): 294 fail, 47.5 MB, tiada sambungan luar.** Satu suis binaan yang membuang Google, SociaBuzz, radio luar, Google Fonts, PWA, permintaan skrin penuh, sejarah versi dan pautan luar. Solo sahaja dahulu.
2. **Bahasa Inggeris. Siap, dengan suis bahasa di kedua-dua laman.** Setiap teks dalam `src/` dibina dalam dua bahasa melalui `portal/inggeris.json`; `index.html` memilihnya sebelum apa-apa dilukis (`src/lib/bahasa.ts`). Laman sendiri bermula dalam Bahasa Melayu; portal dalam Bahasa Inggeris, atau Bahasa Melayu jika pelayar pemain berbahasa Melayu. Teks baharu mesti ditambah ke dalam `portal/inggeris.json` (`portal/terjemah.test.ts` gagal jika tertinggal).
   - Teks baharu dalam `src/` mesti ditambah ke kamus, jika tidak `portal/terjemah.test.ts` gagal. Nama dan kod yang sengaja kekal ada dalam `portal/dibiarkan.json`.
   - Binaan menyemak jenis kod yang sudah diterjemah, kerana teks yang juga dipakai sebagai nama dalaman boleh tertukar sebelah pihak sahaja.
   - Gaya dan kod tidak boleh memilih elemen mengikut `aria-label` Melayu; guna `data-panel` atau kelas.
   - Papan kedai, nama jalan, nama orang dan RM kekal sebagai warna tempatan.
3. **Masa memuat. Menu awal siap, untuk binaan portal sahaja** (persetujuan pemilik 30 Disember 2026; laman sendiri tetap memuat semuanya di skrin pembuka).
   - Pembuka terus menjadi menu tanpa bar kemajuan. Satu-satunya skrin muat keluar jika pemain menekan main sebelum bandar siap; jam dan tutorial menunggu.
   - Chrome di Adreno melukis halaman dalam giliran GPU yang sama dengan shader. Shader dihantar satu demi satu (`susun-shader.ts`), jadi ketikan pertama dijawab dalam 1.1 saat, bukan 10 saat.
   - Tekstur dihantar selepas shader pada GPU itu, di kedua-dua laman.
   - Belum dibuat: kurangkan bilangan program shader; pecahkan binaan bandar (dua sekatan 1.5 dan 2 saat pada saat ke-2 hingga ke-6).
4. **SDK.** Isyarat mula bermain, simpanan awan CrazyGames, dan iklan yang hanya hidup pada Pelancaran Penuh.
5. **Bahan kedai.** Tajuk, penerangan, gambar muka dan video pendek.
6. **Pemilik:** buka akaun pembangun, terima terma, hantar permainan dan isi maklumat bayaran sendiri.

## Bahan halaman kedai (draf)

- Tajuk: **Misi Kurir**
- Kategori yang dicadangkan: Driving. Tag: 3D, simulation, delivery, motorcycle, city.
- Penerangan:

  > Start with one bicycle and a stack of parcels in a small Malaysian city. Scan your parcels, load up, ride to each address and hand them over in person. Earn enough and you move up to motorbikes, cars, a van and a truck. Deliver food from the stalls at night, upgrade your warehouse, hire other couriers and dress your own courier.

- Kawalan komputer: WASD atau anak panah untuk bergerak dan memandu, E untuk tindakan, tetikus untuk memandang. Kawalan telefon: sentuhan, melintang. (Sahkan kekunci dalam permainan sebelum dihantar.)
- Gambar kulit 1920×1080, 800×1200 dan 800×800 sudah dibuat dan disimpan di luar repo. Video 18.3 saat (1920×1080 dan 1080×1620, tanpa bunyi, bermula dengan gambar kulit) juga sudah siap di luar repo.
- Muatan pertama rupa realistik: 19.6 MB (had laman telefon CrazyGames 20 MB); rupa ringan kira-kira 4 MB.
