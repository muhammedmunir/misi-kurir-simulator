# Changelog

Semua perubahan penting dicatat di sini. Format: [Keep a Changelog 1.1.0](https://keepachangelog.com/ms/1.1.0/). Butiran pepijat: `BUG_TRACKER.md`. Keputusan: `TECHNICAL_DECISIONS.md`.

## [0.1.0-alpha] — Belum dikeluarkan

Vertical slice mudah alih (Pelan 004 & 005).

### Ditambah
- **Kereta tahap 1–2 (Pelan 041):** Hatchback 1.3 (RM6000) dan Sedan 1.6 (RM10000) boleh dibeli di Pengedar gudang. Kereta ada model 3D sendiri (dicantum daripada kit kereta Kenney, cat aksen kurier), roda berputar semasa memandu, dan casis pemanduan dua bulatan supaya badan 4.4 m tidak menembusi dinding. Butang tindakan menjadi MASUK/KELUAR KERETA (pintu pemandu kanan, jatuh balik ke kiri), HUD memandu menunjukkan kelajuan dan baki minyak, dan meja gudang memberi 8 (Hatchback) atau 10 (Sedan) parsel mengikut kes terburuk setiap paket — kenderaan bukan kereta kekal 5. Tangki kosong membataskan laju kepada 1.6 m/s sehingga isi di stesen. Simpanan pra-041 (tiada kereta) dimuat tanpa ralat dan basikal kekal aktif.
- **Mini Characters menjadi watak lalai (Pelan 038b):** tanpa parameter URL permainan memuat Kenney Mini Characters (CC0) — kurier `character-worker.glb` dan penerima `character-female-a.glb`/`character-male-a.glb`. `?watak=quaternius` dan `?watak=asal` kekal berfungsi; bila aset sesuatu set tiada, permainan jatuh ke set yang di-commit (Mini → Quaternius), bukan Mixamo yang tidak ada dalam binaan awam. Laju langkah Mini disamakan dengan klip in-place supaya kaki tidak meluncur. Preload hanya memuat set lalai. ID, alamat, harga, fizik dan format simpanan tidak berubah.
- **Seni bina kod pemain (Pelan 039):** tiada perubahan permainan — `PlayerController.tsx` (901 baris) dipecah kepada modul `src/components/3d/player/` (input, gerakan kaki, kenderaan, peralihan, interaksi, pose penunggang, pose parsel, keadaan dunia, lampu) dengan satu objek keadaan dikongsi. Semua 739 ujian dan kontrak lulus tanpa pindaan jangkaan; draw call 71.8 lwn 72.2 dan FPS 216.1 lwn 216.7 (037) — dalam had ±2 draw call dan < 5% FPS.
- **Satu gaya seni untuk dunia kurier (Pelan 038):** watak pilihan `?watak=mini` (Kenney Mini Characters, CC0) dengan rangka siku/lutut tambahan dan IK; motor prosedur gaya Kenney menggantikan model skuter lama sebagai paparan (elektrik dan petrol dibezakan dengan tangki dan ekzos, bukan warna sahaja); zon bandar deterministik (menara di pusat, kedai dan gerai di jalan utama, rumah rendah di pinggir) dengan papan tanda Bahasa Melayu dan variasi genting pada bumbung sahaja. Quaternius kekal lalai; ID, alamat, harga, fizik dan format simpanan tidak berubah.
- **Sedia dimainkan sehingga ke hujung dunia (Pelan 037):** jalan grid kini bersambung pada jalan lingkar 160 m, setiap jalan berakhir pada simpang T dan jubin di luar lingkar dibuang. Dunia mempunyai empat tepi semula jadi — hutan di utara, sungai berpagar di timur, ladang sawit di selatan dan bukit di barat — dengan halangan pada ±169 m; simpanan lama yang berada di luar sempadan dibawa masuk ke dalam dunia. Bumbung gudang bertutup penuh dan kekal legap pada malam.
- **Terbit di GitHub Pages (Pelan 037):** `vite.config.ts` membaca `VITE_BASE_PATH`, `index.html` dan `manifest.json` memakai `%BASE_URL%` dan laluan relatif, dan setiap URL aset 3D melalui `assetUrl()`. Alur terbit ditambah dalam `.github/workflows/`.
- **Basikal dan motosikal (Pelan 036):** permainan baharu bermula dengan basikal. Di Pengedar gudang, pemain boleh membandingkan, membeli dan menukar motosikal petrol atau elektrik. Muatan dan tolok HUD mengikut kenderaan aktif. Stesen bandar menawarkan isi minyak dan cas. Simpanan v1 dengan skuter lama memulihkan pemilikan Gen-2, naik taraf dan baki bateri.
- **Kerjaya dan misi harian (Pelan 034):** apabila reputasi mencapai 20, Meja Sortir boleh menawarkan paket ekspres dengan had empat minit. Serahan tepat masa mendapat gandaan ganjaran, dan reputasi menaikkan pendapatan sehingga 25%. Misi harian memberi wang dan XP; kemajuan dipaparkan dalam Profil dan kekal selepas muat semula. Simpanan v1 lama masih boleh dimuat.
- **Ekonomi skuter (Pelan 033):** bateri susut mengikut jarak sebenar dan memperlahankan skuter apabila lemah. Bengkel di Meja Sortir menawarkan cas berbayar dan naik taraf muatan, pecutan dan bateri. Pembelian disimpan secara automatik tanpa menukar format simpanan.
- **Watak low-poly Quaternius (Pelan 031–032):** kurier dan penerima kini watak low-poly yang sepadan dengan dunia (Quaternius, CC0), dengan animasi CC0 sahaja. Bungkusan dipegang dengan dua tangan di hadapan dada, dan naik/turun motor kini beranimasi.
- **Kerjaya kurier (Pelan 029):** setiap serahan kini mengemas kini statistik dan reputasi (0–100, lima bintang). Serahan terus memberi +2, titip +1; parkir dalam kotak di alamat memberi +1 dan di luar kotak −2. HUD memaparkan bar XP dan bintang, notis `Naik ke Lv.N` muncul bila naik level, dan panel Profil menunjukkan jumlah penghantaran, kadar kejayaan dan pendapatan.
- **Simpanan tahan muat semula (Pelan 028):** permainan disimpan serta-merta bila tab disembunyikan atau ditutup, dan simpanan terbaharu sentiasa menang walaupun halaman dimuat semula sejurus selepas serahan. Kamera serah terima pada skrin lebar lebih rapat, dan gudang dilukis dengan lebih sedikit draw call (desktop ≤ 89 di semua alamat).
- **Skala dunia seragam (Pelan 025):** rumah dan bangunan mengikut nisbah model asal dengan satu faktor skala (7.8), jadi pintu setinggi kira-kira 2.1 m dan tingkap sama saiz di seluruh bandar. Kereta diparkir dan trafik bersaiz sebenar (4–4.8 m) serta sama untuk setiap jenis. Kereta trafik kini menjarakkan diri kira-kira 2 m dari bampar kereta di hadapan.
- **Suasana malam dan hujan (Pelan 024):** lampu jalan menyinari asfalt, tingkap terpilih bercahaya dan lampu motor menyala pada malam atau ketika hujan. Langit bertukar warna pada senja dan subuh. Hujan menambah garisan titis, kabus yang lebih dekat, asfalt lebih gelap dan bunyi yang mengikut tetapan Bunyi. Pilihan Kurangkan Gerakan menyembunyikan garisan tanpa mengubah cuaca.
- **Isi dunia (Pelan 023):** deretan rumah dengan jiran, pagar dan kereta diparkir; kedai berkanopi, tiang berwayar, lampu isyarat serta papan tanda jalan dalam Bahasa Melayu. Gudang pos mendapat dinding zink, pintu gulung dan van penghantaran tanpa mengubah ruang laluan.
- **Kamera berjalan kaki (Pelan 019):** kamera mengekalkan jarak asal berhampiran dinding. Hanya bangunan atau rumah yang menghalang pandangan antara kamera dan kurier menjadi separa lutsinar. Kamera motor dan serah terima tidak berubah.
- **Pilihan pelanggan (Pelan 018):** pelanggan boleh berada di rumah, tiada, diwakili jiran atau menolak paket. Titipan apabila penerima tiada mengurangkan ganjaran, dan ringkasan manifest memaparkan jumlah penolakan.
- **Bangunan Kenney (Pelan 016):** model GLB menggantikan kotak bangunan dan rumah alamat; lot kosong ditumbuhi pokok.
- **Kereta trafik (Pelan 015):** enam jenis kereta menggunakan model 3D Kenney Car Kit (CC0).
- **Trafik pintar (Pelan 014):** kereta berhenti di garis berhenti setiap simpang, tidak merempuh kereta di hadapan, dan berhenti bila pemain berada di hadapannya dalam lorong.
- **Watak realistik dan skuter sebenar (Pelan 012c):** kurier dan penerima kini manusia realistik (Mixamo) dengan animasi berjalan, berlari, memegang dan membawa kotak, mengambil barang dan menunggang. Motor ialah skuter elektrik penghantaran (Sketchfab, CC BY 4.0) dengan kotak penghantaran di rak. Kredit dalam Tetapan.
- **Jalan bandar (Pelan 012b):** jalan, simpang, kaki lima dan lampu jalan Kenney.
- **Watak sebenar dan interaksi fizikal (Pelan 012a + 013b):** kurier dan penerima kini watak 3D beranimasi (Kenney Mini Characters, CC0): berjalan, berlari, menunggang, memegang kotak dengan dua tangan, dan menghulur tangan semasa serahan. Kotak (1–3) atau guni (≥ 4) kelihatan di tangan; penerima COD menghulur wang kertas. Kamera serah terima sinematik membingkai kurier dan penerima; pada skrin lebar panel berada di kanan.
- **Siang hari (Pelan 011):** langit bergradien, kabus jarak jauh, cahaya matahari petang dengan bayang-bayang lembut (desktop; ditutup di telefon pada tetapan Sederhana), jalan asfalt kelabu, bangunan berwarna pastel, dan HUD legap supaya mudah dibaca.
- **Angkat dan bawa paket (Pelan 013a):** selepas Berangkat kurier memegang paket dan mesti meletakkannya dalam motor sebelum menunggang. Di alamat, paket diambil dari motor dan dibawa ke penerima. Tangan kosong di pintu = "AMBIL DI MOTOR". Paket di tangan disimpan bersama simpanan permainan.
- **Kandungan (Pelan 010):** 9 alamat penghantaran (sebelum ini 3), penerima dengan baju berbeza, dan minimap bulat (arah hadapan ke atas) yang menunjukkan jalan, gudang dan sasaran. Rumah dan penanda dilukis dengan instancing; lampu titik per zon dibuang. Draw call turun walaupun alamat bertambah.
- **Model kurier dan kapcai (Pelan 008a):** kurier bersendi dengan topi keledar, jaket bergaris dan beg kurier, beranimasi berjalan dan berlari, dan duduk di atas motor. Motor kini kapcai underbone dengan perisai kaki, lampu, ekzos dan kotak penghantaran di belakang. Semuanya dibina dengan kod, tanpa fail aset.
- **Rasa memandu (Pelan 009):** pecutan beransur hingga 90 km/j, luncur dan brek, belok bergantung laju, motor dan penunggang condong semasa membelok, roda berputar, FOV kamera melebar ikut laju, bunyi enjin (Web Audio, ikut tetapan Bunyi), dan HUD dalam km/j sebenar.
- **Trafik:** kenderaan memandu di lorong kiri; motor tidak lagi tembus kereta.
- **Gudang 3D:** bangunan gudang, meja sortir dan panel gudang (imbas, muat, berangkat) dengan had kargo berat/isi padu. Status paket ikut mesin keadaan dengan sejarah.
- **Motor:** naik/turun, motor kekal di tempat ditinggalkan, turun hanya bila hampir berhenti, kotak parkir di setiap alamat.
- **Kawalan sentuh:** joystick, butang tindakan kontekstual dan BREK.
- **Navigasi:** anak panah ke sasaran seterusnya (gudang atau alamat), dengan jarak.
- **Serah terima:** pemain mesti turun dari motor. Panel menunjukkan penerima, alamat dan nombor penjejakan, dengan butang Ambil bukti → Serahkan paket, Penerima tiada dan Batal. Paket gagal dipulangkan ke gudang.
- **Ringkasan manifest:** manifest ditutup di meja gudang (TUTUP MANIFEST / PULANGKAN PAKET). Ringkasan memaparkan dihantar, dipulangkan, pendapatan RM, XP dan masa.
- **Simpan/muat:**
  - skema save v1 dengan validasi dan migrasi
  - butang Simpan
  - autosave selepas berangkat, selepas setiap serah terima, dan selepas manifest ditutup
  - butang **▶ Teruskan** di menu utama
  - simpanan rosak ditolak dengan mesej yang jelas
- **COD:** kira-kira 40% paket dibayar tunai semasa serahan. Pelanggan membayar dengan wang kertas RM20/50/100 dan pemain memilih baki yang betul daripada 3 pilihan sebelum boleh menyerahkan paket. Tunai disetor ke gudang dan ditunjukkan sebagai "COD disetor" dalam ringkasan; ia bukan pendapatan kurir (`75883b4`).
- **E2E:** Playwright (`npm run test:e2e`) untuk vertical slice penuh pada `desktop-chrome` dan `pixel-7` (emulasi). API ujian `window.__mks` hanya wujud dalam mod dev.
- **Dev:** `npm run dev:host` untuk ujian telefon di rangkaian tempatan; paparan FPS `?fps` (dev sahaja).
- **Dokumen:** `THIRD_PARTY_NOTICES.md`, `QA_REPORT.md` dan `CHANGELOG.md`.

### Diubah
- **Kemasan maklum balas pemilik (Pelan 041b):** watak Kenney Mini kekal pada kadar GLB asal — agihan semula tinggi (redistribute) dan pengecilan kasut dibuang daripada `mini-courier-rig.ts`; API dev `__mks.rigProportions()` membolehkan nisbah pinggul/tinggi diukur (kontrak 0.17–0.27, diukur 0.212). Motor Skuter Gen-2 dibina semula lebih bulat gaya basikal (tayar torus, fender separuh torus, pelana dan lampu silinder) dengan draw call casis kekal. Tiang elektrik pindah ke sisi bertentangan lampu (z = line + 20) supaya jarak ke lampu jalan ≥ 14.9 m dan tidak serabut. Trafik NPC tidak lagi mengundur apabila pemain melawan arus: anjakan diklamp ≥ 0 dan kereta berhenti pada garis, bukan mengundur. Gelung fizik pemain guna substep (maks 0.05 s, simulasi maksimum 5 s per bingkai) supaya jam simulasi tidak mengundur pada FPS rendah.
- **Bahasa Melayu Malaysia (Pelan 037):** semua teks paparan ditukar ke BM — `paket` → `parsel`, `meja sortir` → `meja isihan`, `Motor Matic Gen-2` → `Skuter Gen-2`, `berangkat` → `bertolak`. Tajuk halaman, huraian manifest dan `aria-label` turut ditukar. Id dalaman (`"titip"`, `"matic"`, `"truk"`, `"sortir"`) tidak berubah, jadi simpanan v1 masih boleh dimuat. Kontrak 037 menyekat 17 perkataan Indonesia dalam `src/`.
- **README (Pelan 037):** ditulis semula dalam BM mengikut keadaan sebenar permainan — apa yang boleh dimainkan, cara menjalankan secara tempatan, dan apa yang belum ada.
- **Berjalan dan lari (Pelan 035):** kurier berjalan secara lalai. Tahan `Shift` atau butang `Lari` untuk berlari apabila stamina mencukupi dan tangan tidak membawa paket. HUD memaparkan baki stamina dan memberi notis apabila kurier letih. Format simpanan v1 tidak berubah.
- **Gaya watak (Pelan 022b):** pemilik memilih `asal`, iaitu Mixamo bertekstur. Pilihan `rata` menjadikan penerima perempuan kelabu. Model `quaternius` berkadar adiwira dan tiada baju sebenar; tangan kurier tersasar 0.21–0.25 m daripada pemegang skuter selepas IK. Kod perbandingan dan kredit prototaip dibuang.
- **Postur skuter (Pelan 021):** penunggang membengkokkan siku dan lutut secara analitik supaya tangan mengikut pemegang yang berpusing dan kaki kekal di lantai skuter. Badan condong ke hadapan dan mengimbangi sedikit condongan skuter ketika membelok.
- **Watak lebih ringan (Pelan 017):** model Mixamo dihadkan kepada 12,000 segi tiga setiap watak; penerima bertekstur sehingga 512 px hanya muncul berhampiran alamat dengan paket aktif.
- Latar Malaysia: mata wang RM dan teks BM (TPD-016), termasuk huraian manifest PWA.
- Manifest tidak lagi ditutup secara automatik di alamat terakhir. Pemain mesti kembali ke gudang (master prompt H.10).
- **Prestasi telefon:** kesan Bloom dan pakej `@react-three/postprocessing` dibuang (~5 FPS pada Redmi 9).
- **Prestasi:** bangunan dan jalan dilukis dengan instancing (`2ad40f8`). Draw call di kedudukan mula turun daripada 265 ke 51–78 (desktop) dan daripada 127–145 ke 25–40 (emulasi Pixel 7); susun atur bandar tidak berubah.

### Dibaiki
- **Pose skuter dan HUD (Pelan 035):** tangan dan kaki lebih sejajar dengan genggaman dan pelantar semasa menunggang. Dalam landskap, `Menu` tidak lagi menutup `BUKA GUDANG`. Status simpanan kekal kelihatan walaupun notis serahan masih aktif.
- **Gudang telefon (Pelan 034):** tajuk Meja Sortir kekal di atas semasa senarai ditatal. Bengkel berkongsi ruang tatal panel supaya naik taraf bateri boleh dicapai dalam landskap.
- **Semakan akhir Pelan 016–024:** wayar elektrik kini kabel nipis yang melendut antara tiang (model Kenney yang diregang 20 m menjadi gumpalan hitam). Lampu skuter hanya menyala ketika ditunggang, bukan semasa diparkir. Kamera berjalan kaki yang masuk ke dalam rumah kini menyorok rumah itu sepenuhnya, bukan menutup skrin dengan lapisan lutsinar.
- **Dunia (B28, B29):** dinding hitam gergasi (Terrain yang tegak) dibuang, dan jalan utara–selatan yang berdiri tegak sebagai dinding kini rata. Separuh rangkaian jalan sebelum ini tidak wujud.
- **Kamera motor (B27):** kamera kini dikemas kini selepas motor bergerak dalam setiap frame, dengan redaman yang tidak bergantung pada FPS. Ini mengurangkan gegaran semasa memandu (Pelan 007b).
- **Pergerakan (B24–B26):** watak dan motor kini berdiri di atas jalan (tidak terapung); A/D dan joystick ikut arah skrin, termasuk stereng motor; watak dan motor tidak lagi tembus bangunan, rumah, dinding gudang, meja dan rak. Penunggang kelihatan di atas motor (Pelan 007).
- **COD (B23):** memilih baki yang salah kini memaparkan "Baki salah — kira semula" di dalam panel Serah Terima (Pelan 006b).
- **Panel (B22):** label dan nilai dalam panel kini berjarak ("Penerima: Aminah") (`75883b4`).
- **Kamera (B14):** kamera berhenti di luar dinding bangunan dan rumah alamat, tidak lagi masuk ke dalam rumah di pintu (`8022722`).
- **Landskap (B21):** penunjuk arah disembunyikan semasa panel Serah Terima terbuka; menu utama boleh ditatal dan teks versi tidak lagi menutup butang Tetapan (`8022722`).
- **B1–B13:** kestabilan gelung penghantaran, butang sentuh, kamera tidak mengikut pemain (B12) dan lain-lain (Pelan 004).
- **B15:** panel serah terima dan ringkasan tidak boleh diklik kerana HUD `pointerEvents: none`.
- **B16:** autosave selepas serahan menyimpan wang lama; ganjaran hilang selepas Teruskan.
- Simpan sebelum ini gagal secara senyap (rekod IndexedDB tanpa `id`); diganti dengan backend baharu.

### Diketahui
- B14 (kamera dalam rumah), B17 (ikon PWA tiada — kini juga menyekat ikon PWA di GitHub Pages), Rapier tidak digunakan (TPD-017). Lihat `QA_REPORT.md`.
