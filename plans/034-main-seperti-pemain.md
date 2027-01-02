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
| Selepas selekoh motor memecut ke tiang bucu simpang pada 36 hingga 41 km/j | Hendal memeriksa laluan 0.8 s ke hadapan dan turun ke 25 km/j sebelum tepi jalan |
| Kereta di hadapan dirempuh dari belakang, pejalan kaki yang melintas dilanggar pada 50 km/j | Hendal mengikut kereta dan memperlahankan motor untuk orang; pedal kuasa kekal milik pemain |
| Kawan yang membuka pautan jemputan melihat "Masuk bandar awam" dahulu; "Sertai" berada di bawah pilihan watak | Butang "Sertai bilik KOD" melekat di bawah borang; 15 saat dari pautan ke bandar |
| Selepas membeli skuter, sasaran melompat ke Lv.10 | "Untuk esok" menyebut perkara yang terbuka pada level berikutnya |
| Bertolak serong dari petak di tepi jalan, hendal memecut ke tiang lampu: jatuh di tempat yang sama dalam dua sesi | Laju yang bakal dicapai diambil kira dan stereng dibetulkan setengah saat lebih awal. Enam perjalanan tetap: E-Skuter 1 jatuh menjadi 0 dan haus 27% menjadi 3%; Sport 250 2 menjadi 0 dan 33% menjadi 6% |
| Dari pintu gudang, selekoh ke jalan kadang-kadang terlajak ke tepi seberang (30, −5) pada 7 hingga 13 km/j, keadaan −2% hingga −4% | Belum dibaiki |
| Skuter sampai ke alamat pada 50 km/j, terlajak dan mengelilingi blok 2 hingga 3 minit; skrip yang membrek lewat gagal berhenti di hampir semua alamat dalam 75 s | Hendal beransur ke 16 km/j sebelum petak, dan "Pusing balik" berdekatan alamat membuat pusingan U. Basikal, E-Skuter dan Sport 250 berhenti di semua 9 alamat dalam 3 hingga 5 s selepas hampir |
| Hari 2: motor rosak, wang RM0 | Raju menunda dan membaiki percuma, penghantaran bersambung |

Jadual kemajuan anggaran bagi pemain bot: hari 1 Lv.3 hingga 4, hari 2 Lv.5 (motor baharu), hari 3 Lv.7 (Lumba Risalah), hari 6 atau 7 Lv.10 (kereta dan gudang). Hari 4 hingga 6 hanya membawa cerita pelanggan (kunjungan ke-3) dan misi harian; Lv.8 dan Lv.9 tidak membuka apa-apa.
