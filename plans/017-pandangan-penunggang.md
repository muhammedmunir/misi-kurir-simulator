# 0.17.0: pandangan penunggang, pembukaan sinematik, jalan contoh

Permintaan pemilik 2026-12-24. Bermula selepas 0.16.1 terbit dan pepijat yang ditemui dibaiki.

## 1. Pandangan penunggang

- Butang HUD "Pandangan" dan kekunci V bertukar antara kamera susulan dan mata penunggang. Pilihan disimpan dalam tetapan.
- Hanya semasa memandu. Turun, serah terima, stesen, bengkel, telefon, foto dan wang kekal memakai kamera masing-masing.
- Kamera ditulis pada hujung `CameraFollow` (sebelum `kameraTelefon`), dalam fail baharu `src/components/3d/player/kamera-penunggang.ts`. `cameraObstacles()`, `occluders(` dan `containing(` kekal dalam `CameraFollow.tsx` (kontrak 005-12).
- Kedudukan mata: tulang kepala model realistik; `rideFit.seat` atau `rideFit.cabin.hip` untuk rupa ringan. Kepala kurier disorokkan daripada kamera sahaja, bayangnya kekal.
- `near` kamera dikecilkan hanya dalam pandangan ini. Semak kelipan permukaan jauh.
- Seretan melihat sekeliling dihadkan kepada 100 darjah kiri dan kanan, kemudian kembali ke hadapan apabila bergerak.
- Gegaran kepala mengikut laju, dan sifar apabila tetapan tenang aktif.

## 2. Meter pada kenderaan

- Muka meter dilukis pada satu kanvas kecil yang dikongsi, dikemas kini paling banyak 10 kali sesaat dan hanya dalam pandangan penunggang.
- Tempat: hendal bagi basikal dan motor, papan pemuka bagi kereta, van dan lori (`cabin.wheelY`, `cabin.wheelZ`).
- Meter HUD disorokkan secara visual sahaja dalam pandangan ini. Teks "Memandu Motor" kekal dalam DOM (kontrak 005-10).

## 3. Pembukaan sinematik

- Kamera turun dari atas bandar ke gudang selepas "Mula Misi", paling lama 4 saat, dan boleh dilangkau dengan ketikan atau mana-mana kekunci.
- Dilangkau terus apabila gerakan dikurangkan. `data-dunia="siap"` tidak dilewatkan.

## 4. Jalan contoh

- Satu jalan di hadapan gudang dahulu: kereta diparkir, daun dan sampah, papan tanda kedai, pantulan tingkap. Rupa realistik sahaja.
- Pemilik melihat jalan contoh sebelum ia dibuat di seluruh bandar.

## Had

- Lukisan: 80 pada telefon dan 110 pada desktop bagi rupa ringan. Kadar bingkai tidak turun berbanding 0.16.1 (`laju.mjs`).
- Tiada lampu Three.js ditambah atau dibuang semasa bermain, kerana semua shader disusun semula.
- bikenyc.netlify.app dirujuk untuk idea sahaja, bukan aset atau kod.
