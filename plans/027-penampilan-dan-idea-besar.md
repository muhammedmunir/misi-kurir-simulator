# Pelan 027: penampilan kurier, dan idea besar

Arahan pemilik, 26 Disember 2026. **Pelan sahaja.** Dibina selepas 0.27.0 stabil dan Pelan 026 bahagian 1 (Google menyimpan seluruh permainan) siap, supaya pakaian yang dibeli tidak hilang apabila pemain bertukar peranti.

## Bahagian A: penampilan kurier

### Sekarang

Pemain hanya memilih lelaki atau perempuan dan tiga warna seragam (`src/online/courier-look.ts`, `src/components/CourierLookPicker.tsx`). Corak dan warna topi keledar dibeli di bengkel (`src/bengkel/kedai-topi.ts`).

### Apa yang pemain dapat

| Bahagian | Percuma semasa mula | Dibeli semasa bermain |
|---|---|---|
| Kulit | Semua warna kulit | Tiada; warna kulit tidak pernah dijual |
| Rambut lelaki | 3 gaya, warna semula jadi | Gaya lain, warna lain |
| Misai dan janggut (lelaki sahaja) | Tiada, misai nipis, janggut pendek | Gaya lain |
| Rambut wanita | 3 gaya, warna semula jadi | Gaya lain, warna lain |
| Tudung | 2 gaya, beberapa warna | Gaya lain, corak batik dan songket |
| Baju | Seragam dalam warna sedia ada | Jaket, kemeja, baju hujan, baju perayaan |
| Seluar | 1 potongan, 2 warna | Potongan dan warna lain |
| Kasut | Kasut kerja | Kasut sukan, but, selipar |
| Aksesori | Cermin mata, jam | Beg silang, sarung tangan, topi biasa, cermin mata hitam |

"Dibeli" bermaksud wang dalam permainan (RM kurier), bukan wang sebenar. Disahkan pemilik pada 26 Disember 2026. Tiada topup wang sebenar; pemilik mungkin menimbang semula hanya jika pemain sudah ramai. Tiada pakaian yang memberi kelebihan kelajuan, bayaran atau papan kedudukan.

### Skrin pilih watak

1. Kurier berdiri besar di tengah dan boleh dipusing dengan jari. Setiap pilihan terus nampak pada badan.
2. Kategori: Kulit, Rambut, Muka, Tudung, Baju, Seluar, Kasut, Aksesori. Hanya kategori yang sesuai dengan watak dipaparkan.
3. Pilihan ditunjukkan sebagai gambar kecil sebenar, bukan nama sahaja. Warna mempunyai nama untuk pembaca skrin.
4. "Cuba rupa lain" memberi gabungan rawak yang sepadan, untuk pemain yang mahu cepat bermula.
5. Kamera mendekati muka semasa memilih rambut, dan turun ke kaki semasa memilih kasut.
6. Pemain boleh terus menekan "Mula Misi" tanpa menyentuh apa-apa.
7. Telefon melintang 640×360: watak di sebelah kiri, pilihan di sebelah kanan, sasaran sentuhan sekurang-kurangnya 44 px.

### Menukar rupa semasa bermain

- **Kedai gunting dan salon** untuk rambut, misai, janggut; **butik** untuk pakaian, tudung, kasut dan aksesori. Kedua-duanya premis sebenar di bandar.
- Cermin percubaan: cuba semua dahulu, bayar hanya untuk yang belum dimiliki. Yang sudah dibeli kekal milik pemain dan boleh ditukar percuma.
- Set lengkap boleh disimpan, contohnya "Hari hujan" dan "Raya".
- Acara musim memberi pakaian kenangan, seperti corak topi sekarang.

### Cara teknikal

- [ ] **Kajian bentuk dahulu.** Rupa ringan dijana oleh `prototaip/character.js`, yang sudah ada tudung dan ton kulit, jadi ia bahagian mudah. Rupa realistik memakai Microsoft Rocketbox (MIT): badan, baju dan rambut berada dalam model dan tekstur siap, jadi rambut dan baju perlu dipisahkan atau dibina baharu. Ini risiko terbesar; buat satu lelaki dan satu wanita sebagai contoh dan minta pemilik melihatnya sebelum membina semua.
- [ ] Rambut, misai, janggut, tudung dan aksesori ialah bahagian berasingan yang dipasang pada tulang kepala atau badan. Tudung dan rambut mesti muat di bawah topi keledar tanpa menembusinya.
- [ ] Warna kulit ditukar pada muka, leher, tangan dan kaki sekali gus.
- [ ] Kod rupa baharu yang pendek dan disemak dalam `src/online/courier-look.ts`; enam kod lama kekal sah. Pelayan diterbitkan sebelum laman supaya pemain versi lama tidak terputus.
- [ ] Pemain lain di jalan nampak rupa yang sama, dengan versi ringkas apabila jauh.
- [ ] Bajet: had draw call 80 (telefon) dan 110 (komputer) kekal; semua bahagian badan digabungkan selepas dipilih; bahagian yang tidak dipakai tidak dimuat turun.
- [ ] Simpanan lama dibuka dengan rupa yang sama seperti sebelum ini.
- [ ] Semakan bergambar: berjalan, berlari, menunggang semua jenis kenderaan, membawa parsel, jatuh, dan pandangan penunggang.
- [ ] Semua aset baharu dibuat sendiri atau berlesen CC0/MIT, dan dicatat dalam `THIRD_PARTY_NOTICES.md`.

### Dapatan kajian bentuk, 28 Disember 2026

Contoh dibuat dalam `.playwright-mcp/r37` (tidak dikomit); menunggu pandangan pemilik.

- Rupa realistik: **tukar seluruh kepala**, bukan menampal rambut. Koleksi Rocketbox (MIT) sudah ada dalam `assets-src/r1/rocketbox/semua`; semua kepala berkongsi rangka, jadi ia boleh diikat pada badan kurier.
- Kedudukan mata, hidung dan mulut pada tekstur sama bagi semua kepala. Janggut `Male_Adult_17`, `19` dan `15` boleh dipindahkan sebagai satu tekstur alfa ke mana-mana muka lelaki.
- Warna kulit dan rambut ditukar dalam shader dengan satu topeng (R kulit, G rambut) bagi setiap kepala. Mata dikecualikan.
- Calon lelaki: `Male_Adult_10`, `08`, `01`, `Business_Male_02`, `06`. Calon wanita: `Female_Adult_08`, `12`, `05`, `11`; tudung `Female_Adult_06`. Sebahagiannya sudah dimuat turun sebagai orang awam.
- Diselesaikan dalam peringkat 1: lengan panjang apabila bertudung, rumbai tudung, topi keledar, menunggang dan padanan dalam rupa ringan.
- Pemilik bersetuju dengan contoh pada 28 Disember 2026.
- Untuk peringkat 2: model baharu mesti mendapat kumpulan induk baharu (`key={w.akar.uuid}` dalam `WatakKurier.tsx`). Tanpanya, pose penunggang memegang tulang lama dan kurier tercampak dari motor apabila rupa ditukar semasa bermain. Bilik Main bersama masih mengunci rupa pertama (`pemain-kekal.ts` `buka`, `room-core.ts` `hello`).

### Susunan

1. ~~Skrin baharu, warna kulit, rambut, misai, janggut, tudung dan aksesori asas (percuma).~~ Siap dibina dalam 0.28.0 pada 28 Disember 2026; status terbitan dalam `SERAHAN.md`. Topi keledar, menunggang, pandangan penunggang, saiz fail dan rupa ringan sudah disemak.
2. Kedai gunting, salon dan butik dengan pembelian.
3. Pakaian perayaan dan set tersimpan.

## Bahagian B: idea besar

Tiada yang diluluskan lagi. Kos ialah anggaran saiz kerja, bukan masa.

| # | Idea | Kenapa orang mahu bermain | Kos |
|---|---|---|---|
| 1 | **Bandar yang membesar kerana anda.** Kedai yang kerap menerima parsel berubah: Mak Minah tambah kaki lima, kafe letak meja luar, bengkel buka pintu kedua. Tanah kosong menjadi rumah baharu | Pemain nampak kesan kerjanya pada dunia, dan bandar setiap pemain berbeza | Besar |
| 2 | **Rumah sendiri.** Mula dengan bilik sewa, kemudian rumah teres. Almari pakaian, garaj kenderaan, dinding cenderamata acara, perabot | Tempat pulang, dan sebab menyimpan wang | Besar |
| 3 | **Kucing jalanan.** Beri makan beberapa hari, kemudian ia ikut dalam bakul. Boleh pakai reben | Comel, mudah dikongsi, dan murah untuk dibina | Kecil |
| 4 | **Mod foto dan kad kurier.** Berhenti di mana-mana, pilih sudut, cahaya dan bingkai, kemudian kongsi | Pemain mengiklankan permainan untuk kita | Kecil |
| 5 | **Penduduk yang hidup.** Setiap pelanggan ada rutin: pagi di pasar, petang di kedai kopi. Mereka ingat anda, jemput ke kenduri, dan bertegur di jalan | Bandar berasa berpenghuni | Sederhana |
| 6 | **Hari yang tidak dijangka.** Bekalan elektrik terputus, jalan ditutup kerana kenduri, malam perlawanan bola dengan pesanan makanan melonjak | Tiada dua hari yang sama | Sederhana |
| 7 | **Syarikat bersama kawan.** Nama dan logo daripada pilihan sedia ada, seragam sendiri, sasaran mingguan bersama | Sebab untuk mengajak kawan dan kembali esok | Besar |
| 8 | **Kerja yang perlu ramai.** Muatan besar dengan kereta pengiring, atau konvoi bantuan banjir | Saat yang diceritakan kepada kawan | Sederhana |
| 9 | **Kawasan baharu.** Kampung sawah, kemudian pantai dengan feri ke pulau, setiap satu ada cara bekerja sendiri | Sesuatu yang baharu untuk pemain Lv.20 ke atas | Sangat besar |
| 10 | **Syarikat pesaing.** Cerita utama berperingkat dengan pesaing yang merebut pelanggan anda, dan pilihan anda menentukan akhirnya | Matlamat selepas semua kenderaan dibeli | Besar |

**Susunan cadangan:** penampilan (Bahagian A), kemudian 3 dan 4 kerana murah dan mudah dikongsi, kemudian 2, kemudian 1. Idea 1 paling membezakan permainan ini, tetapi memerlukan simpanan penuh dan bandar yang stabil dahulu. Idea 7 dan 8 menunggu bukti bahawa pemain memang bermain bersama.

**Had yang mesti dihormati:** 30 bingkai sesaat pada Redmi 9, pelan percuma Cloudflare, tiada sembang atau tulisan bebas antara pemain, dan tiada kelebihan yang dijual.
