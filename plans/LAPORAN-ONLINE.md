# Laporan online O1 hingga O4: satu bandar yang sama

2026-12-23 · Cabang `r7-dunia-hidup` · Menunggu semakan pemilik

Pelan: [ONLINE-bandar-bersama.md](ONLINE-bandar-bersama.md). Semuanya diuji pada komputer ini dengan pelayan tiruan yang memakai kod bilik yang sama. **Pelayan Cloudflare sebenar belum menerima perubahan ini.**

## Soalan pemilik

| Soalan | Jawapan |
|---|---|
| Bolehkah watak ditukar selepas dipilih? | Tidak. Jantina dan warna seragam dikunci pada pelayan sebaik pemain masuk bilik pertama |
| Berapa orang dalam satu bandar? | 8. Apabila penuh, pemain seterusnya masuk bandar awam yang lain |
| Adakah permainan rosak apabila ramai? | Jam, cuaca, lampu isyarat dan trafik dikira daripada masa pelayan, jadi semua pemain melihat perkara yang sama. Wang dan pembelian diputuskan oleh pelayan |

## Apa yang dibina

| Langkah | Sekarang |
|---|---|
| O1 jam dan cuaca | Sama bagi semua pemain walaupun jam peranti mereka berbeza |
| O2 trafik | Kereta dan lampu isyarat mengikut jadual yang sama tanpa mesej tambahan kepada pelayan |
| O3 kemajuan kekal | Wang, XP, tahap, watak dan kenderaan disimpan pada pelayan bagi setiap pemain. Semua bermula dengan basikal dan membeli kenderaan lain |
| Kod pemulihan | 16 aksara, ditunjukkan sekali. Memindahkan kemajuan ke peranti lain. Tiada e-mel atau kata laluan disimpan, dan pelayan hanya menyimpan hash kod |
| O4 bandar awam | Butang "Masuk bandar awam". Bilik berkod untuk kawan kekal |
| HUD online | Setara dengan HUD solo: wang, jam, kelajuan, tenaga, tugasan dan gesaan tindakan. Sebelum ini hanya satu bar lama, dua baris tinggi di telefon |

## Pepijat yang ditemui semasa ujian

Pemain yang memulihkan kemajuan pada peranti baharu ditolak daripada bilik yang sama, kerana bilik itu masih mengingati rahsia peranti lama. Kini bilik mengikut rekod pemain. Dua ujian kontrak ditambah: peranti baharu diterima dan peranti lama ditolak, dan tempat pemain tetamu tidak boleh dirampas dengan cara yang sama.

## Gate

| Semakan | Keputusan |
|---|---|
| Kontrak O1, O2, O3 dan ujian unit | lulus, sebahagian daripada 1,584 ujian |
| Online tempatan: dua pelayar, serahan, sambung semula | 11 lulus, 0 gagal |
| Online kekal: rekod pemain, bandar awam, kod pemulihan | 4 lulus, 0 gagal |

Satu komit selepas ujian online menyentuh penyedia shader rupa realistik sahaja. Selebihnya dalam [laporan R7](LAPORAN-R7.md).

## Yang belum

- **Deploy pelayan** (`wrangler deploy`, migrasi `v2`) dibuat oleh pemilik, dan mesti mendahului penerbitan laman. Tanpanya lobi baharu berfungsi seperti dahulu: bilik berkod, semua kenderaan terbuka, tiada kemajuan kekal.
- **Ujian pada Cloudflare sebenar** belum dibuat. Pelayan tiruan tidak mengukur kependaman atau had pelan percuma.
- **O5 (20 hingga 30 orang sebilik)** memerlukan pelan Cloudflare berbayar dan ujian beban. Ia menunggu keputusan pemilik.
- Pejalan kaki masih dikira di setiap peranti, jadi dua pemain boleh melihat orang yang berbeza di kaki lima.

Gambar dalam `gambar-r7/`: `online-lobi`, `online-komputer`, `online-telefon`.
