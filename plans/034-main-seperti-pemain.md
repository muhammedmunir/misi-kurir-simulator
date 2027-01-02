# Pelan 034: main seperti pemain biasa (selepas Pelan 033 dan 032)

Permintaan pemilik (2027-01-02): main berulang kali seperti pemain biasa, belajar daripada game online besar, dan jadikan game ini menarik sehingga pemain mahu kembali.

## Apa yang dicari

Sumber: Roblox Creator Docs (Retention, Engagement) dan GameAnalytics. Angka di bawah ialah sasaran kita sendiri, bukan angka mereka.

1. **Lima minit pertama.** Pemain menunggang dalam 60 saat dan selesai serahan pertama dalam 5 minit, tanpa tersangkut lebih 15 saat di mana-mana langkah.
2. **Gelung yang jelas.** Setiap serahan memberi maklum balas: wang, mata gaya, reputasi, dan apa yang sudah dekat (kenderaan atau tahap seterusnya).
3. **Sebab untuk kembali.** Apabila hari tamat atau pemain keluar, skrin menyebut satu perkara yang belum selesai: pesanan esok, kenderaan yang hampir mampu dibeli, misi cerita.
4. **Hari ke-2 hingga ke-7.** Setiap hari permainan membuka atau menunjukkan sesuatu yang baharu. Catat hari yang kosong.
5. **Main bersama.** Dari menu ke dalam bilik kawan dalam 20 saat.
6. **Tenang dan memuaskan.** Kawalan, bunyi, kamera dan cahaya semasa menunggang tanpa tujuan pun sedap.

## Batas

Ramai pemain mungkin kanak-kanak. Tiada undian berbayar, tiada tekanan masa palsu, tiada hukuman kerana tidak masuk bermain, dan tiada notifikasi yang mendesak.

## Cara

- Sekurang-kurangnya lima sesi penuh dari permainan baharu, dengan sentuhan dan papan kekunci, tanpa fungsi teleport: telefon, komputer, rupa ringan, bilik dua pemain, dan pemain hari ke-5.
- Setiap sesi mencatat masa, kekeliruan, kebosanan dan pepijat, dengan gambar. Baiki, kemudian main semula.
- Sesi saya tidak menggantikan pemain sebenar. Pemilik meminta 5 hingga 10 orang mencuba.

## Dapatan (2 Jan 2027)

Bot sentuhan (`.playwright-mcp/r61/hari.mjs`, tidak dikomit) bermain dari menu dengan kayu kawalan dan butang sahaja, tanpa fungsi teleport.

| Dapatan | Tindakan |
|---|---|
| Penghantaran pertama siap dalam 49 hingga 69 saat (desktop dan Poco) | Sasaran 5 minit dicapai |
| Basikal melekat pada bucu kereta parkir, 0 km/j selama 20 saat | `gelongsor`: tayar menggelongsor di sisi halangan |
| Hidung kereta di alamat hampir menyentuh kaki lima | Kereta diundur 0.7 m |
| Anak panah memintas palet dan rumput dari halaman gudang | Pemandu dibawa keluar ke jalan dahulu |
| Empat kali jatuh sehari pada 17 hingga 22 km/j, keadaan basikal tinggal 17% | Basikal jatuh dari 20 km/j, dan tiga serahan pertama rosak separuh tanpa parsel pecah |
| Lencana kombo kekal selepas turun dari basikal | Kombo disimpan apabila kurier turun |
| Selepas 8 malam meja isihan kosong tanpa sebab | Sebab dinyatakan, dan arah bertukar ke bilik sewa |
| Panel tamat hari tidak menyebut apa yang menunggu | Baris "Untuk esok" |
| Tersangkut sehingga 60 saat apabila melanggar tiang lampu tepat dari depan, dan setiap sentuhan merosakkan kenderaan | Roda dua lepas ke sisi yang dekat; hentakan berulang di tempat yang sama dikira sekali; rosak separuh untuk 10 serahan pertama |
| Skuter jatuh lapan kali berturut-turut pada bumper kereta di halaman: hendal memecut ke 46 km/j di atas rumput, had jatuh 34 km/j | Hendal menahan laju 25 km/j di luar jalan; pedal minyak tidak dihadkan |
| Dorong dan lori Raju pada Poco dengan sentuhan | Berfungsi, 31 hingga 37 FPS, tiada ralat |
