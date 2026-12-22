# Panduan gaya realistik

> 2026-12-22: panduan ini kini untuk pratetap Rendah dan Sederhana. Pratetap Tinggi mengikut rupa R1 dan bajet dalam `plans/R2-dunia-sebenar.md`.

Keputusan pemilik pada 2026-12-18 terpakai kepada semua kerja visual. C9 membina mengikut panduan ini, Codex mengaudit dan Claude menyemak hasil akhir.

**Tiada chibi.** Watak kurier, penerima dan pejalan kaki perlu kelihatan realistik seperti The Sims. Gunakan kadar badan dewasa dengan tinggi keseluruhan kira-kira tujuh kali tinggi kepala. Semak panjang anggota, kedudukan tangan ketika memegang parsel dan kedudukan kaki ketika menunggang.

## 1. Bentuk

- **Ukuran sebenar dahulu.** Pintu 2.1 m, kaunter 0.9 m, pam minyak 1.6 m, kanopi stesen 4.5–5 m, bebendul 12 cm. Padankan skala objek yang dipegang atau dinaiki dengan tubuh dewasa.
- **Tiada kotak kosong.** Setiap objek utama ada tiga tahap: siluet, bahagian (bingkai, panel, kaki) dan butiran kecil (engsel, skru, label). Objek jauh cukup dua tahap.
- **Tepi besar dibulatkan** (bevel 1–3 cm) supaya menangkap cahaya. Jangan bevel objek yang jarang dilihat dekat.
- **Ada sebab.** Setiap butiran wujud kerana fungsi sebenar: paip ke tangki, kabel ke pengecas, palang pelindung di hadapan pam.

## 2. Bahan (`MeshStandardMaterial`)

| Bahan | roughness | metalness | Catatan |
|---|---|---|---|
| Cat kenderaan, panel | 0.35–0.5 | 0–0.1 | warna tepu sederhana |
| Logam telanjang | 0.3–0.5 | 0.7–0.9 | tiang, rim, hos |
| Zink, pagar | 0.5–0.7 | 0.4–0.6 | |
| Getah, tayar | 0.85–0.95 | 0 | bukan hitam tulen: `#1d1f22` |
| Konkrit, asfalt | 0.85–0.95 | 0 | variasi tona lembut |
| Plastik | 0.45–0.6 | 0 | |
| Kaca | 0.08–0.2 | 0 | legap atau alpha; jangan guna `transmission` (mahal di telefon) |
| Kain | 0.8–0.95 | 0 | |

- Elakkan hitam dan putih tulen: julat `#1a1c20`–`#f2f1ec`.
- Variasi tona melalui warna bucu atau atlas kongsi, bukan bahan baharu bagi setiap bahagian.

## 3. Warna

- **Identiti kurier:** hijau gudang `#173e35`/`#0b8f5a` dan ambar `#f59e0b`. Ambar dikhaskan untuk perkara yang pemain perlu lihat: parsel, sasaran, butang utama.
- **Bandar:** dinding krim dan kelabu hangat, bumbung hijau, terakota dan biru kelabu, tumbuhan hijau zaitun.
- Satu aksen setiap bangunan. Papan tanda dalam Bahasa Melayu.
- Jenama rekaan sahaja. Jangan tiru logo atau skema warna stesen minyak sebenar.

## 4. Cahaya

- Guna matahari, langit dan bayang sedia ada (`Atmosphere.tsx`). Jangan tambah `pointLight` atau lampu berbayang bagi setiap objek.
- Lampu malam: `emissive` bersama kolam cahaya sedia ada (`StreetLightPools`).
- Objek mesti kelihatan baik pada 08:00, 13:00, 19:30 dan 23:00, serta semasa hujan.

## 5. Had prestasi (Redmi 9)

- Draw call: Pixel 7 ≤ 80, desktop ≤ 110, termasuk online.
- Ciri baharu menyatakan bajetnya dalam pelan. Garis dasar pada `master` selepas 052b:

| Tempat | Pixel 7 | Desktop |
|---|---|---|
| Mula | 71 | 77 |
| Gudang | 69 | 79 |
| Serah terima (paling tinggi) | 66 | 104 |
| Online, 3 pemain berjalan kaki | 75 | 85 |

- Objek berulang: `InstancedMesh`. Objek statik berbahan sama: gabung geometri.
- Segi tiga: objek utama ≤ 6,000; objek jalan ≤ 800; watak ≤ 1,000.
- Tekstur ≤ 512 px, kongsi atlas. Tiada post-processing baharu.

## 6. UI

- Token `src/index.css` sahaja. Kontras ≥ 4.5:1. Kawasan sentuh ≥ 44 px. Fokus papan kekunci kelihatan.
- Satu tindakan utama ambar bagi setiap panel. Tiada gradien ungu/biru, kaca kabur atau kad bertindan.
- Semak pada 1280×720, 412×915 dan 823×309.

## 7. Bukti rupa

- Tangkapan dari sudut pemain sebenar (kamera permainan), bukan hanya dekat.
- Sebelum dan selepas, dari kedudukan yang sama. Siang dan malam.
- Sahkan objek yang dimaksudkan kelihatan dalam gambar. Jika pelaksana tidak boleh melihat gambar, tulis "visual belum disemak".

## 8. Aset

Tiada muat turun tanpa kebenaran pemilik. Utamakan geometri kod dan kit dalam repo. Aset Mixamo tidak di-commit.
