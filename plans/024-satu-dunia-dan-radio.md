# Pelan 024: radio, satu butang Main, dan solo digabungkan dengan online

Dipersetujui pemilik pada 2026-12-26. Solo tidak dibuang; ia digabungkan supaya pemain merasa satu permainan sahaja.

## Susunan

1. Terbitkan 0.25.0 (Worker dahulu, kemudian laman). **Selesai 2026-12-26.**
2. **Radio** (`cabaran-027`).
   - [x] Teras: 19 stesen sebenar, disambung terus dari peranti pemain (`src/radio/`). Berbunyi hanya di atas kenderaan. Turun, menyembunyikan halaman atau menutup bunyi menghentikan muat turun.
   - [x] Panel dan butang (telefon: di kiri butang pandangan; komputer: kekunci R). ERA, Suria dan BFM diuji berbunyi pada Redmi 9.
   - [x] Rupa ringan: pemegang telefon berpengapit, radio papan pemuka, meter dan cermin sisi hidup pada semua 11 kenderaan (`kelengkapan-ringan.ts`, `CerminKenderaan.tsx`). Dilihat satu demi satu pada Redmi 9; kos cermin kira-kira 3 bingkai sesaat.
   - [x] Rupa realistik: pemegang telefon, meter dan cermin pada semua 11 kenderaan dilihat pada komputer (60 bingkai sesaat). Kaca mengikut segi tiga cermin model (`realistik/cermin.ts`); hatchback, sedan dan van mendapat cermin tengah kerana cermin pintunya di luar gambar.
   - [x] Ujian e2e panel, dasar privasi (alamat IP pemain dilihat oleh stesen), nota lesen.
   - Kebenaran stesen belum diperoleh. Nama sahaja dipaparkan, tanpa logo atau rakaman. Stesen yang membantah dibuang dari `stesen.ts`.
3. **Satu butang Main dan satu kemajuan** serta 4. **semua ciri solo di bandar awam** diselesaikan bersama melalui *kehadiran* (`src/bandar/`): permainan solo kekal seperti sedia ada, dan sambungan ke bilik awam hanya memunculkan pemain lain di dalamnya. Tiada kemajuan yang perlu dipindahkan, dan minyak, bengkel, makanan, Lumba, acara serta cawangan terus boleh dimainkan.
   - [x] Pelayan: `hello.hadir` (tiada rekod kekal, tiada parsel bilik, kedudukan bebas, identiti dibuang apabila keluar).
   - [x] Klien: sambung semula senyap, tiada mesej semasa bersendirian (had percuma Cloudflare), bandar yang sama dicuba dahulu.
   - [x] Soalan sekali sahaja, suis Bandar awam dalam Tetapan, panel Bandar, pautan ajak kawan (`?bandar=KOD`).
   - [ ] Bilik kawan lama (parsel dan papan markah dikongsi) kekal di "Main bersama kawan". Putuskan kemudian sama ada ia masih diperlukan.
   - Had percuma: masa aktif Durable Object dikira selagi sekurang-kurangnya dua pemain bergerak dalam satu bilik. Apabila had harian dicapai, permainan diteruskan tanpa pemain lain.
5. **Banyak acara online** (permintaan pemilik, selepas langkah 4). Acara direka untuk pelayan sejak awal. Bermula dengan Gotong-royong dalam `plans/025-acara-hujung-minggu.md`.
