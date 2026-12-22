# Laporan R5: bangunan pusat bandar dan gudang

2026-12-22 · Cabang `r5-bangunan` (kod `90f44f1`), terkandung dalam `r6-industri` · Menunggu semakan pemilik

Buka: `npm run dev`, kemudian http://localhost:5173/?rupa=baharu

Semua bangunan dibina daripada kod dan tekstur yang sudah ada. Tiada muat turun baharu.

## Apa yang berubah

| Bahagian | Dahulu | Sekarang |
|---|---|---|
| 129 rumah | Kotak berwarna dengan tingkap dicat | Teres dan banglo dengan bumbung genting, anjung, pintu, jeriji dan pasu |
| 34 kedai | Kotak dengan papan nama | Kaki lima, kedai kopi, runcit, klinik, gunting, buku dan bengkel. Barang jualan kelihatan di dalam |
| 23 bangunan tinggi | Blok rata | Pejabat dan flat dengan balkoni, jemuran, pendingin udara dan tangki air |
| 8 alamat penghantaran | Model kit | Setiap satu mengikut jenis premisnya, dengan nama sendiri |
| Gudang | Kotak | Rangka besi, rak, tingkap bumbung, lampu dan pintu gulung |
| Tanah kosong | Rumput sahaja | Gelanggang badminton, padang, kebun sayur dan taman |
| Tingkap | Warna rata | Setiap tingkap mempunyai bilik di belakangnya. Pada waktu malam kira-kira separuh menyala |

Tapak, ketinggian, alamat dan pelanggar bangunan sama seperti dahulu. Rupa lama tidak berubah.

## Hasil

1920×1080, komputer riba pemilik. Setiap baris diukur berselang-seli dengan pakej UI.

| Laluan | AMD terbina: UI | AMD terbina: R5 | RTX 3060: UI | RTX 3060: R5 |
|---|---|---|---|---|
| Berlari | 61 dan 53 | 67 dan 63 | 94 | 97 dan 89 |
| Di jalan | 70 dan 53 | 81 dan 75 | 101 | 101 dan 96 |
| Pusat bandar | 74 dan 51 | 78 dan 80 | 111 | 107 dan 106 |
| Bangunan tinggi | 68 dan 49 | 69 dan 68 | 102 | 95 dan 98 |

Nombor ialah FPS purata bagi setiap larian. Buka halaman hingga dunia siap: UI 7.4 hingga 8.3 s, R5 7.6 hingga 8.1 s.

| Kriteria | Keputusan |
|---|---|
| Kontrak lulus, rupa lama tidak berubah | dicapai |
| Lapan tempat siang, senja dan malam, tiga pusingan baiki | dicapai |
| Kurier tidak menembusi premis | dicapai: 41 premis dilalui, 0 kali masuk dinding, 0 ralat konsol |
| FPS tidak lebih rendah daripada UI | AMD dicapai. **RTX hampir sama: 4 hingga 7 FPS lebih rendah pada dua laluan** |
| Masa muat tidak lebih lama | dicapai |

## Gate

| Semakan | Keputusan |
|---|---|
| `npx tsc --noEmit`, Biome | bersih |
| Ujian unit dan kontrak | 1,455 lulus |
| Playwright desktop, rupa lama | 109 lulus, 17 dilangkau, 1 gagal |
| Playwright Pixel 7, rupa lama | 95 lulus, 32 dilangkau, 0 gagal |
| Online tempatan | 11 lulus, 0 gagal |
| Knip | tidak dapat dijalankan: `Cannot find native binding` |

Kegagalan desktop ialah `bundle.spec.ts:46`. Fail wasm belum disalin ke folder kerja, iaitu kesilapan persediaan saya. Selepas `node scripts/salin-wasm.mjs`, keempat-empat ujian dalam fail itu lulus.

## Yang masih lemah

- Kedai dan rumah tidak boleh dimasuki. Isi kedai kelihatan dari luar sahaja.
- Rumah sejenis berulang. Yang berbeza ialah warna dinding, warna aksen dan barang di anjung.

Gambar dalam `gambar-r5/`: `kedai-malam`, `kafe-malam`, `simpang-malam`, `bengkel-malam`, `pasar-malam`, `gudang-malam`, `gudang-dalam`, `rumah-menara-senja`, `flat-senja`.
