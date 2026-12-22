# R1: satu sudut jalan yang cantik

**Status: SIAP, diterima pemilik 2026-12-22** · Pelaksana: Claude · Semakan: pemilik · Cabang: `r1-sudut-jalan` dari `codex/057c-kemasan`

Ini ujian hala tuju rupa, bukan pakej seluruh dunia. Jika pemilik tidak suka, kita berhenti di sini.

## Rujukan pemilik (2026-12-22)

| Rujukan | Apa yang diambil |
|---|---|
| Val d'Aura, https://nurecas.github.io/valdaura/ (Three.js, 8.8 MB). **Rujukan utama** | Matahari rendah dan hangat, bayang panjang, tanah bertekstur foto, rumput padat, latar jauh berupa gambar, komposisi penuh |
| Permainan bola Rive (jalan pekan, gerai, basikal) | Suasana jalan yang hidup, warna hangat, langit berawan |
| Penembak udara dieselpunk (Three.js, semua dijana kod oleh Astra 6.3) | Palet berani, awan, siluet jelas, kesan bergerak |

Rujukan mutu dan suasana sahaja. Jangan salin model, tekstur, kod, watak atau susunan mereka.

Pengajaran daripada Val d'Aura: wataknya sederhana sahaja apabila dilihat dekat. Rupanya datang daripada cahaya, bayang, tanah, tumbuhan dan latar. Dahulukan perkara itu, kemudian baru perincian model.

## Bebas daripada had lama

Bagi R1, seksyen 5 PANDUAN-GAYA (tekstur 512 px, had segi tiga, tiada post-processing) dan bajet draw call 80/110 **tidak terpakai**. Bina adegan baharu dari kosong. Jangan guna semula model atau bahan dunia sekarang; ambil hanya kawalan dan ukuran jika membantu.

- Halaman berasingan `sudut/index.html`, tidak menyentuh permainan, simpanan atau kontrak. Guna versi three, R3F dan drei sedia ada.
- Had: 60 FPS sasaran, 45 FPS minimum pada 1920×1080 dalam Chrome biasa dengan GPU komputer ini (bukan SwiftShader). Muat turun halaman ≤ 25 MB.

## Adegan

Sudut pekan kecil Malaysia, kira-kira 40 × 40 m, jam 17:45 selepas hujan ringan.

- Dua rumah kedai dua tingkat dengan kaki lima, bumbung genting, papan nama rekaan, tingkap berbingkai dan pintu lipat. Sebuah gerai dengan kanopi.
- Jalan aspal dengan tampalan, garisan pudar, lopak yang memantul langit, longkang, bahu jalan dan daun gugur.
- Pokok besar yang rimbun, rumput berhelai, pasu bunga, wayar, tiang, kotak dan basikal.
- Latar jauh: bukit hutan dan awan petang sebagai gambar atau lapisan, bercampur dengan kabus.
- Seorang kurier, seorang NPC di gerai, sebuah motor kapcai dengan kotak kuning, sebuah kereta kompak. Reka bentuk sendiri, tiada jenama.
- Kurier boleh berjalan dengan WASD, naik motor dengan E dan menunggang dalam sudut itu. Kamera belakang seperti permainan.

## Urutan

1. **Komposisi dan cahaya** dengan bentuk ringkas: matahari hangat rendah, langit sebagai environment map, bayang tajam dekat dan lembut jauh, AO, kabus, tone mapping, bloom ringan. Semua objek membuang dan menerima bayang, termasuk yang dimuat lewat.
2. **Permukaan:** tekstur foto dengan normal dan kekasaran, variasi supaya tidak berulang, kotoran di kaki dinding, lopak.
3. **Tumbuhan, latar dan perincian kecil.**
4. **Kenderaan:** siluet kemas, cat berkilat, kaca, celah panel, lampu.
5. **Watak dan gerakan:** 7 hingga 7.5 kepala, pakaian berlipat, rambut berbentuk, muka yang elok dari jarak kamera, berjalan dan naik motor tanpa menggelongsor.
6. **Hidup:** daun dan wayar bergoyang, burung, asap gerai, NPC bergerak.

Selepas setiap langkah, tangkap tiga sudut tetap (kamera permainan, watak dekat, jalan luas) pada 1920×1080. Letak di sebelah rujukan utama, tulis lima kelemahan paling ketara, baiki, kemudian tangkap semula. Sekurang-kurangnya **tiga pusingan** bagi setiap langkah. Buang dan bina semula bahagian yang lemah; jangan tampal.

## Aset

Pemilik meluluskan senarai ini pada 2026-12-22 dan meminta Claude membina semuanya. Muat turun lain perlu kelulusan baharu.

- Poly Haven (CC0): 11 set tekstur 1k, kira-kira 17 model, langit `evening_road_01_puresky`.
- Mint (CC0, model AI): skuter, motosikal, basikal, hatchback, van, deret rumah kedai.
- Microsoft Rocketbox (MIT): 10 watak "mid" dan klip animasi.
- npm: EZ-Tree 1.1.0 (MIT) dan N8AO 2.1.2 (CC0), disalin ke `sudut/vendor/`.

Yang benar-benar digunakan dan lesennya: `sudut/public/aset/LICENSE.txt`. Fail asal disimpan di `assets-src/r1/` (tidak di-commit). Bina semula aset dengan `node sudut/alat/susun-aset.mjs`; langit dengan `python sudut/alat/sedia-aset.py`.

## Selesai apabila

- `npx tsc --noEmit`, Biome dan `npm test` lulus. Playwright penuh tidak perlu kerana permainan tidak disentuh; buktikan dengan `git diff --stat`.
- `plans/LAPORAN-R1.md`: gambar tiga sudut bagi setiap pusingan, FPS dan GPU yang diukur, saiz halaman, dan senarai jujur apa yang masih kalah berbanding rujukan.
- Video 30 saat: berjalan, naik motor, menunggang.
- Gambar dalam `plans/gambar-r1/`. Jangan merge atau push tanpa izin pemilik.

## Keadaan semasa

- 2026-12-22: Claude siap membina dan menguji. Lihat `plans/LAPORAN-R1.md`.
- 2026-12-22: Pemilik: "inilah saya nak". Sambungan ke dunia sebenar: `plans/R2-dunia-sebenar.md`.
