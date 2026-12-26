# Pelan 024: radio, satu butang Main, dan solo digabungkan dengan online

Dipersetujui pemilik pada 2026-12-26. Solo tidak dibuang; ia digabungkan supaya pemain merasa satu permainan sahaja.

## Susunan

1. Terbitkan 0.25.0 (Worker dahulu, kemudian laman).
2. **Radio** (`cabaran-027`).
   - [x] Teras: 19 stesen sebenar, disambung terus dari peranti pemain (`src/radio/`). Berbunyi hanya di atas kenderaan. Turun, menyembunyikan halaman atau menutup bunyi menghentikan muat turun.
   - [x] Panel dan butang (telefon: di kiri butang pandangan; komputer: kekunci R). ERA, Suria dan BFM diuji berbunyi pada Redmi 9.
   - [ ] Telefon pada hendal basikal memaparkan nama stesen; radio pada papan pemuka kenderaan lain. Kedua-dua rupa.
   - [ ] Ujian e2e panel, dasar privasi (alamat IP pemain dilihat oleh stesen), nota lesen.
   - Kebenaran stesen belum diperoleh. Nama sahaja dipaparkan, tanpa logo atau rakaman. Stesen yang membantah dibuang dari `stesen.ts`.
3. **Satu butang Main dan satu kemajuan.** Butang Main memasuki bandar awam yang paling ramai. Tanpa internet, permainan berjalan seperti solo. Kemajuan solo sedia ada mesti dipindahkan, bukan dipadam.
4. **Pindahkan ciri solo ke online satu demi satu:** minyak dan cas, bengkel, pesanan makanan, Lumba, acara musim, cawangan. Pelayan memegang wang dan hadiah.
5. **Banyak acara online** (permintaan pemilik, selepas langkah 4). Acara direka untuk pelayan sejak awal.
