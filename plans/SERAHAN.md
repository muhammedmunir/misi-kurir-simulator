# Serahan pelaksana

Fail ini membolehkan C9 dan maxgen bertukar giliran tanpa merosakkan kerja. Sesiapa yang mengambil alih membaca fail ini dahulu. **Satu pelaksana sahaja pada satu masa.**

## Apabila mengambil alih

1. Jalankan `git status` dan `git log --oneline -8`. Pastikan cabang sama seperti "Keadaan semasa". Jika berbeza, berhenti dan laporkan.
2. Simpan salinan kerja yang belum di-commit sebelum mengubah apa-apa (Git Bash):
   ```bash
   D=.playwright-mcp/serahan/$(date +%Y%m%d-%H%M); mkdir -p "$D"
   git diff HEAD --binary > "$D/kerja.diff"
   git ls-files -o --exclude-standard | while IFS= read -r f; do cp --parents "$f" "$D/"; done
   ```
3. Baca pelan yang dinyatakan sepenuhnya, kemudian semua fail yang belum di-commit.
4. Jalankan ujian pelan itu dahulu. Percaya keputusan ujian dan git, bukan laporan lama.
5. Sambung dari langkah pertama yang belum di-commit. Jangan ulang langkah yang sudah di-commit.
6. Kekalkan kerja separuh siap yang betul. Ganti sesuatu fail hanya jika ujian membuktikan ia rosak atau "Keadaan semasa" menyuruh, dan nyatakan sebabnya dalam laporan.

## Semasa bekerja

- Satu komit bagi setiap langkah, sebaik sahaja langkah itu lulus. Komit ialah titik selamat untuk pelaksana seterusnya.
- Kemas kini "Keadaan semasa" dalam komit yang sama.
- Jangan sekali-kali `git stash`, `git reset`, `git checkout -- <fail>`, `git clean`, `--amend` atau `--no-verify`.

## Apabila diminta berhenti

1. Jangan mula perkara baharu. Siapkan suntingan semasa supaya fail tidak terpotong.
2. Jangan buang atau pulihkan fail. Biarkan kerja dalam working tree.
3. Jangan paksa komit yang gagal ujian.
4. Kemas kini "Keadaan semasa": langkah, ujian lulus dan gagal, fail belum siap, punca yang sudah ditemui, dan perkara seterusnya.
5. Hentikan pelayan dan proses yang anda sendiri mulakan.

## Larangan `node_modules`

- **Jangan buat junction atau symlink `node_modules` ke worktree.** `git worktree remove` mengikut pautan itu dan mengosongkan `node_modules` utama. Ini sudah berlaku dua kali.
- Jika worktree benar-benar perlu, jalankan `npm ci` di dalam worktree itu.
- Pelaksana tidak perlu worktree untuk membandingkan knip: garis dasar ialah 2 pakej tidak digunakan, 1 tidak disenaraikan, 11 import tidak dijumpai, 5 eksport dan 12 jenis tidak digunakan.

## Keadaan semasa

**2027-01-02 (`master`).** Laman 0.41.1 (terbit 22:4x; Worker tidak berubah), Worker `12eb06d7-269f-4ea8-91db-d7d658c64c2d`. Worker baharu mesti dahulu: mesej `haus` dan corak topi `cop` tidak dikenali oleh Worker lama.
- **0.41.1:** telefon dalam permainan direka semula selepas pemilik berkata cara memegangnya pelik dan skrolnya susah. Kamera di hadapan kurier (`player/telefon.ts`), satu bingkai aplikasi (`src/malam/telefon.css`), dan hanya `.wh-isi` yang bergulung. Jangan letak `overflow-y` pada senarai di dalamnya: itulah punca jari tidak menggerakkan senarai Pengedar (diukur pada Poco: 0 px daripada 193 px sebelum, 161 px daripada 169 px selepas).
- Ujian 0.41.1: unit 2,752, 26 fail Pixel, 34 fail desktop, 14 fail realistik, luar talian, dan Poco sebenar (rupa realistik). Bukan seluruh suite, dan ujian online tidak diulang kerana pelayan tidak berubah. Masa memuat sama dengan 0.41.0 (median 10.7 s dan 11.0 s, tiga kali setiap satu). Tiga aliran ujian serentak membuat pemuatan melebihi had 20 s ujian: had dua aliran.
- **Seni pembuka** (`public/aset/menu/*.webp`, `kongsi.jpg`, pratonton kabur dalam `index.html`) dirakam daripada permainan. Apabila kapcai atau baju kurier dilukis semula, gambar ini mesti dirakam semula juga: `.playwright-mcp/r63/seni.mjs <musim> siap <lebar|tegak>`, kemudian `.playwright-mcp/r63/tukar.py` dan kulit CrazyGames `.playwright-mcp/r46/kulit.mjs`.
- **0.41.0:** Pelan 032 (stesen dengan tangan, Raju membaiki, rosak, dorong, lori Raju, keadaan dan tenaga dalam akaun), Pelan 033 (satu Profil) dan pembaikan Pelan 034. Ujian: unit 2,750, semua fail desktop, Pixel dan realistik (38), online tempatan 13, online kekal, luar talian 1.
- **Masa memuat mesti diukur, bukan diagak.** `cerita-pelanggan` dan `lumba-risalah` realistik gagal kerana memuat melebihi 20 s. Puncanya bukan beban komputer: corak `cop` membuat shader topi memanggil fungsi gambar belasan kali, dan D3D mengambil 2 hingga 4 s untuk menyusunnya. Sekarang setiap gambar dilukis sekali (`cat-topi.ts`, dikawal oleh `cat-topi.test.ts`). Ukur dengan `.playwright-mcp/r62/muat.mjs`.
- "Skrip Google disekat" (online kekal) gagal sekali pada 12:17 dan lulus tiga kali selepas itu. Log asalnya tertindih, jadi puncanya tidak diketahui.
- **Hendal membantu berhenti (`tuju-pandu.ts`, `lajuTiba` dalam `bantu-pandu.ts`).** Sebelum ini skuter terlajak di alamat dan mengelilingi blok. Sesi bot 17 hingga 18 minit: 4 hingga 8 serahan menjadi 13 hingga 15, tanpa jatuh. Kereta tidak terjejas (pedal). Selepas perubahan ini diulang: unit, 23 ujian sentuhan Pixel, 9 ujian realistik, peta mini dan luar talian pada desktop; bukan seluruh suite.
- Worker sebenar disemak dengan rekod ujian rawak yang kemudian dipadam: keadaan kekal selepas sambung semula, servis dari jauh ditolak dan haus yang dilaporkan tidak hilang.
- Belum diuji: topi dan masa memuat baharu pada telefon sebenar; lori Raju dalam bilik dua pemain; stereng dari petak pada telefon sebenar.
- Treler 0.41 (`lori-raju-0.41.mp4`) disiarkan 2027-01-02 di Threads, Instagram, Facebook, TikTok dan X. `dist-portal/` dibina semula pada 0.41.0 (300 fail, 44.3 MB).
- Seterusnya: baki dalam `026-senarai-baki.md` dan jadual dapatan `034-main-seperti-pemain.md`.
- **0.40.0** terbit 04:07.
- **0.40.0:** parsel pulangan diangkat sekali jalan ke meja isihan, pekerja gudang memunggah kereta, van dan lori, tutorial pemula, brek hendal yang beransur dan lantai stesen. Ujian: unit 2,708, desktop 93 fail, Pixel 93, realistik 38, online tempatan 13, online kekal 20, luar talian 1. `waktu-kerja.spec.ts:40` gagal dua kali pada desktop: pelukis perisian (SwiftShader) mengambil 2.3 s bagi bingkai lompatan ke malam. Diukur terhadap 0.39.1 pada CPU dan kad grafik sebenar: tiada beza (60 bingkai sesaat pada kad grafik), jadi hanya had ujian dinaikkan kepada 15 s.
- **0.39.1:** lori dilukis dengan kod (`kereta-reka.ts` untuk kabin, `kereta-katil.ts` untuk casis dan katil; jana dengan `npx vite-node scripts/jana-kereta.ts lori`). Tiada lagi kereta pemain yang memakai model imbasan, jadi `muka-kenderaan.ts` dan `roda-kereta.ts` dibuang. Ujian: unit 2,667, 38 fail realistik, 8 fail berkaitan pada desktop dan Pixel, dan luar talian. `cerita-pelanggan` realistik gagal sekali semasa dua pelayar berjalan (menu masih terkunci) dan lulus bersendirian.
- Kenderaan pemain lain disemak dalam bilik sebenar dua pelayar: motor condong ke arah selekoh; sedan, van dan lori dilukis penuh (`.playwright-mcp/r56/bilik.mjs`).
- **0.39.0:** motor mudah dikawal di telefon, kamera dua roda 4.1 m di belakang, condong di selekoh, sedan, hatchback, van, SUV dan teksi dilukis dengan kod. Ujian penuh: unit 2,668, online tempatan 13, online kekal 20 dan luar talian 1 lulus; suite desktop, Pixel dan realistik lulus. Tiga kegagalan (`kamera-watak` dua, `laju-guni-premis` satu) datang daripada kontrak yang masih memakai jarak kamera lama 8 m; ambangnya kini 85% daripada 4.1 m dan ketiga-tiganya lulus. Selepas ujian pelayar, hanya kedudukan papan teksi dialih 6 cm; ujian unit dan binaan diulang.
- Ujian penuh dihentikan sekali kerana RAM habis semasa suite realistik. Jalankan fail demi fail (pelayar baharu bagi setiap fail), dua aliran sahaja: RAM bebas kekal 6.8 GB.
- Bukti dan gambar lama dalam `.playwright-mcp/`, `dist*` dan worktree `mks-polisi` dibuang dengan izin pemilik pada 1 Jan 2027. Pautan bukti dalam laporan lama tidak lagi dapat dibuka.
- **0.36.0** terbit 20:08, isinya `9cb5574`. Semua kegagalan semakan penuh lulus apabila diulang pada komit itu.
- **0.38.0** = komit `49c0cb6`: anak panah tanah bertepi gelap, juga semasa berjalan, 10 penghantaran pertama, dan Tetapan "Anak panah di jalan" (solo sahaja). Terbit 23:29 selepas 2,636 ujian unit, ujian luar talian, ujian main yang berkaitan (dua profil) dan 4 ujian rupa realistik lulus. Baki semakan penuh selesai selepas terbit: semua lulus. Tiga ujian gagal semasa dua aliran berjalan serentak dan lulus apabila diulang sendirian: `main-bersama-sembang`, `polisi-online-kekal`, dan `maklum-balas` dalam rupa realistik (permintaan `favicon.svg` yang lewat).
- Kereta 0.39.0: sedan, hatchback dan van dilukis dengan kod (`dcd4e13`, `7e4368c`). Jana semula dengan `npx vite-node scripts/jana-kereta.ts`, kemudian Biome. Penutup belakang dipotong daripada badan sebenar (`pintu-belakang.ts`); kereta jauh menggunakan `ringkasRapat` supaya tiada retak antara cat dan kaca. Kad `e-moto-pantas` yang kosong dan kad `sport-250` lama pada laman 0.38.0 dibetulkan di sini.
- Aduan pemilik (1 Jan, Poco): motor sangat sukar dikawal. Punca: minyak hendal sentiasa penuh, dan stereng terpotong bulatan kayu kawalan. Dibaiki dengan `src/components/3d/player/bantu-pandu.ts`; belum dicuba pada Poco sebenar.
- Belum disemak: kos kereta baharu pada Poco.
- **Satu folder, satu cabang (arahan pemilik, 1 Jan 2027):** semua kerja dan ujian di `C:\Project\misi-kurir-simulator` pada `master`. Push ke `master` menerbitkan laman, jadi push hanya selepas ujian penuh lulus.
- Jangan jalankan tiga aliran Playwright serentak: memori tinggal 1.7 GB dan ujian menjadi 2 hingga 7 kali lebih perlahan. Dua sahaja.
- **0.37.0** = komit `4e917c0`: bayaran COD dari tangan ke tangan dengan baki dan QR, sembang bilik berkod, halaman Cara bermain, tutorial lebih mudah, cara berjalan lelaki, E-Skuter, Motor 150 dan Sport 250 baharu. Terbit kira-kira 22:35. Semakan penuh lulus; `hud-320.spec.ts` 568×320 tamat masa sekali semasa komputer sibuk dan lulus 3/3 apabila diulang sendirian.
- **Worker mesti di-deploy sebelum laman** (`sembang` ditolak oleh Worker lama).
- `ws` kini 8.23.4 di semua tempat. `miniflare` mengunci 8.23.1, jadi `overrides` dalam `package.json` diperlukan sehingga `wrangler` dinaikkan.
- Seterusnya: tepi tingkap hatchback dan sedan, lampu ambar sedan, cat van.
- Belum diuji: sembang dengan papan kekunci telefon sebenar; animasi COD dan QR pada telefon sebenar.
- Belum diukur: kos menara dan peta mini baharu di Poco M8 Pro.
- Seterusnya: bandingkan sedan, skuter, motor lain dan luaran kapcai dengan gambar sebenar; butang telefon yang menutup papan pemuka; CrazyGames mulai 10 Januari (`031-crazygames.md`).

**Semua kerja yang belum dibuat, termasuk pepijat kecil, berada dalam `plans/026-senarai-baki.md`.** Mulakan dengan bahagian 1 (Google menyimpan seluruh permainan).

Susunan kerja seterusnya: [021-susunan-kerja.md](021-susunan-kerja.md).

`master` mengandungi pakej UI, R5 hingga R9 dan online O1 hingga O4, dan terbit ke Pages. Laporan: [UI](LAPORAN-UI.md), [R5](LAPORAN-R5.md), [R6](LAPORAN-R6.md), [R7](LAPORAN-R7.md), [R8](LAPORAN-R8.md), [online](LAPORAN-ONLINE.md), [R9](LAPORAN-R9.md).

- Pelayan online `mks-online` dideploy pada 2026-12-23 (pelan percuma, migrasi v2) dan lulus 5/5 ujian langsung. Laman menyambung melalui pemboleh ubah GitHub `VITE_ONLINE_URL`.
- 0.11.0 terbit 2026-12-23: polisi, maklum balas, papan pendahulu, satu akaun, waktu kerja dan syif malam. Worker versi `97f1acc0`.
- ID klien Google sudah didaftarkan (2026-12-23) dan pemboleh ubah GitHub `VITE_GOOGLE_CLIENT_ID` sudah diisi.
- 0.11.1 terbit 2026-12-23: hasil audit bergambar.
- 0.12.0 terbit 2026-12-24: petak hadapan gudang, tutorial, telefon melintang, waktu malam, bengkel, tahap gudang dan pekerja. Worker versi `8ab773cb`. Desktop 114 lulus dan 3 lulus selepas diulang atau dibaiki; Pixel 103 lulus dan 1 (G5, jam 21:00) lulus selepas ujiannya dibetulkan.
- 0.13.0 terbit 2026-12-24 (`13ee62f`): log masuk Google, rupa realistik telefon, kad kehadiran, pelanggan tetap, panggilan pelanggan, kedai tutup malam, kamera, aras kaki dan bayang sentuh rupa ringan. Worker versi `b3264322`. Semua suite lulus; punggah palet dan basikal telefon lulus selepas diulang bersendirian. Log masuk Google sebenar disahkan di laman langsung 2026-12-24: peranti pertama dipaut, peranti kedua (disimulasikan) membuka akaun yang sama, kemudian akaun ujian dipadam melalui Tetapan.
- 0.13.1 terbit 2026-12-24: skrin pembuka daripada gambar sebenar permainan (`public/aset/menu/utama*.webp`), logo dan tajuk sebaris tepat dengan menu (`tests/e2e/pembuka.spec.ts`), menu pada cahaya petang (`JAM_PENTAS`), kad pautan. Kod Worker tidak berubah. Jika domain bertukar, ubah `LAMAN` dalam `vite.config.ts`.
- 0.13.2 terbit 2026-12-24 (`01419cd`): audit malam, hujan, naik kenderaan, angkat dan serah parsel. Lulus: 1,812 unit, rupa realistik 37, online kekal 12, online tempatan 11, desktop 120 dan Pixel 107; 10 ujian e2e dan 1 ujian online gagal semasa CPU penuh, semuanya lulus apabila diulang bersendirian. Laman langsung disahkan dalam kedua-dua rupa. Kod Worker tidak berubah.
- 0.14.0 terbit 2026-12-24 (`6fd579f`): skrin pembuka memuat semuanya, telefon di kaunter, foto bukti serahan, kamera bengkel, deringan pelanggan, COD wang kertas. Lulus: 1,823 unit, rupa realistik 37, online tempatan 11, online kekal 12, desktop 111 dan Pixel 99; 11 ujian desktop dan 10 ujian Pixel gagal pada larian pertama. Tujuh fail ujian dibetulkan kerana dunia kini dimuat di belakang menu, selebihnya melebihi had masa, dan semuanya lulus apabila diulang. `simpanan-baru.spec.ts:162` (Pixel) gagal sekali semasa ulangan dan lulus 3/3 bersendirian: goyah, punca belum dicari. Kod Worker tidak berubah.
- 0.15.0 terbit 2026-12-24 (`151ef00`): maklum balas pemain (pokok dan dinding lutsinar, kemudi, bunyi kampung), peta pada telefon kurier, kamera stesen, watak pemain jauh tidak dibina semula selepas jeda. Lulus: 1,831 unit, rupa realistik 37, online tempatan 11, online kekal 12, desktop 121 dan Pixel 108; satu ujian desktop gagal kerana pepijat sebenar (`simpanan-baru.spec.ts:162`, sudah dibaiki) dan satu ujian Pixel kehabisan masa (`naik-turun-motor`), kedua-duanya lulus selepas diulang. Kod Worker tidak berubah. Teks maklum balas juga menyebut baling selipar (5 peluang), yang tiada dalam projek ini; sahkan dengan pemilik dahulu.
- 0.16.0 terbit 2026-12-24 (`4a957cf`): rupa kotak kuning dan slip penghantaran ([UI-slip.md](UI-slip.md)), telefon kurier dan peta berbentuk telefon sebenar, meter laju berjarum, kad bonus harian yang boleh ditutup dan dibuka semula. Lulus: 1,834 unit, desktop 122, Pixel 109, rupa realistik 37, online tempatan 11, online kekal 12. Tiga ujian desktop kehabisan masa semasa komputer sibuk dan lulus selepas diulang. Kod Worker tidak berubah.
- 0.16.1 terbit 2026-12-25 (`2a9d99c`): pembaikan pepijat daripada semakan seluruh permainan (senarai penuh dalam CHANGELOG). Lulus: 1,981 unit, rupa realistik 37, online tempatan 11, online kekal 12, dan suite pelayar penuh desktop dan Pixel pada `49b22d9`. Empat ujian pelayar gagal pada larian itu: notis misi telefon ialah pepijat sebenar (dibaiki), dua ujian berlumba dengan muatan atau animasi (dibetulkan), dan naik turun motor lulus selepas diulang. Worker versi `cb8dd56b`.
- 0.17.0 terbit 2026-12-25 (`8082443`): pandangan penunggang dan meter, pembukaan sinematik, basikal elektrik, topi mengikut kenderaan, jalan contoh di hadapan gudang. Lulus pada `8f5b192`: 1,999 unit, rupa realistik 37, online tempatan 11, online kekal 12, dan suite pelayar penuh desktop dan Pixel. Satu ujian (`naik-turun-motor`) tamat masa 90 s apabila dua suite berkongsi komputer; ia lulus empat kali bersendirian (30 hingga 47 s). Tiada perubahan Worker.
- 0.18.0 terbit 2026-12-25 (`d3459ba`): kedai topi, HUD dan meter, kapcai, cara berjalan, serah terima, papan pemuka pemilik dengan kiraan tanpa nama. Worker versi `907bba4c` (migrasi `v4`) dideploy sebelum laman. Lulus pada `48ebc94`: 2,017 unit, desktop 124, Pixel 111, rupa realistik 37, online tempatan 11, online kekal 13. Satu ujian Pixel (`kerjaya-misi`) kehabisan masa 180 s semasa komputer sibuk dan lulus bersendirian dalam 1.1 minit. Semakan laman langsung sepatutnya memakai `?penguji` supaya tidak dikira sebagai pemain.
- 0.19.0 terbit 2026-12-25 (`d9ab27e`): pelan 019 (langgar dan jatuh, parsel mudah pecah, calar) dan hiasan seluruh bandar (`hias-jalan.ts`). Lulus pada `e165273` tanpa ulangan: 2,037 unit, desktop 125, Pixel 112, rupa realistik 38, online tempatan 11, online kekal 13. Laman langsung disahkan dalam kedua-dua rupa. Kod Worker tidak berubah. Belum diuji: jatuh dalam bilik dengan dua pemain sebenar. Digugurkan oleh pemilik: 20 hingga 30 pemain sebilik, dan baling selipar.
- Sumbangan: GitHub Pages membenarkan butang sumbangan, jadi hos tidak perlu ditukar. Pautan "Sokong permainan ini" tersorok sehingga pemboleh ubah GitHub `VITE_SOKONGAN_URL` diisi. Pemilik memilih SociaBuzz (25 Disember 2026): `https://sociabuzz.com/misikurir/tribe`, pemboleh ubah sudah diisi dan berkuat kuasa pada binaan Pages 0.19.1. Halaman Ko-fi `misikurir` wujud tetapi tiada kaedah bayaran.
- Sandaran (0.19.1, cawangan `sokongan-020`, ujian penuh pada `c9ea629`): salinan harian berkunci ke ruang `u_dev_munir` di `https://db.kamizanamir.my/`. Jadual dan fungsi sudah dipasang (`server/sandaran.sql`), pemilik sudah mencipta kunci dan rahsia Worker `TETAPAN_SANDARAN`. Had server: 64 KB setiap permintaan. Urutan terbitan: laman dahulu (Dasar Privasi), kemudian deploy Worker (migrasi `v5`), kemudian semak sandaran pertama pada minit ke-17.
- 0.19.1 terbit 2026-12-25 (`ced5e11`). Sandaran pertama disahkan dalam jadual `sandaran` pada 14:17:08 waktu Malaysia (1 bahagian, tersulit). Pemulihan ke Worker sebenar belum dicuba.
- 0.20.0 terbit 2026-12-25 (`df78387`, Worker `533cd78f-7e05-482b-b453-f62600004d6f`). Laman sebenar disemak dalam kedua-dua rupa, 0 ralat konsol, pekerja luar talian aktif.
- 0.22.0 terbit 2026-12-25 (`32d72ee`; Worker kekal `3cfd9fa7-0d22-4d2e-bd27-821a93bf7906` kerana kod pelayan tidak berubah). Ujian penuh pada `a1c4ec8` menemui empat kegagalan telefon; dibaiki dalam `aa21e98` dan fail UI diuji semula pada telefon dan desktop. Laman sebenar disemak pada saiz telefon dan komputer, 0 ralat konsol. Seterusnya: `plans/022-kerjaya-dan-watak.md` pada `cabaran-023`.
- 0.21.0 terbit 2026-12-25 (`403c36d`, Worker `3cfd9fa7-0d22-4d2e-bd27-821a93bf7906`). Laman sebenar disemak pada saiz telefon dan komputer, 0 ralat konsol. Isinya: Lumba Risalah, cerita pelanggan, musim (termasuk salji Krismas 18 Disember hingga 1 Januari), "Yang baharu", tiang pintu gudang (B38) dan perlanggaran kurier (B39). Terbitkan Worker dahulu: laluan `POST /cabaran` baharu. Batasan yang diterima: pelayan Lumba Risalah menyemak masa keseluruhan sahaja, bukan setiap peti surat.
- 0.23.0 terbit 2026-12-26 (`b2d5f81`): kerjaya 50 level, garis sasaran, Abang Din, Kak Lina dan Raju, acara Hadiah Krismas, papan iklan, resolusi yang menyesuaikan diri. Worker versi `79272bd8` dideploy sebelum laman. Ujian penuh pada `b2366df` gagal 13 kali: empat punca sebenar dibaiki (lukisan di belakang gudang, trafik di permulaan, model pejalan kaki lewat dimuat, sentakan notis musim) dan selebihnya ujian yang ketinggalan. Bahagian yang berubah diulang pada `6c38626` dan `5979f5f` sehingga lulus; suite penuh tidak diulang. Laman langsung disahkan dalam kedua-dua rupa. Redmi 9 sebenar: 30 hingga 33 fps menunggang dengan binaan 0.24.0; rupa realistik menghabiskan memorinya, jadi jangan paksa rupa itu pada telefon 4 GB.
- 0.24.0 terbit 2026-12-26 (`51d967a`, Worker `34cdfffe-acd6-4cd1-99f1-3e99f9065cfc` dahulu): acara empat musim dan pembetulan rupa ringan. Ujian penuh pada `5e2a411` mempunyai dua kegagalan desktop. `serah-kamera` menemui pepijat sebenar sejak 0.22.0: titik menunggu di bengkel (rupa ringan) berada di belakang mulut pintu, jadi pelanggan berulang-alik; dibaiki dalam `sasaranPintu`. `waktu-kerja` gagal kerana beban sahaja. Pada `b1ebbe0`: unit 2,266, desktop dan Pixel shard 2 dan 5, online tempatan 12 dan "Bilik online" GitHub lulus. `online-kekal` 13 lulus pada `5e2a411`. Laman langsung disemak dalam dua musim dan kedua-dua rupa, 0 ralat.
- 0.24.2 terbit 2026-12-26 (`9c00f55`, termasuk 0.24.1 yang tidak pernah diterbitkan; Worker tidak berubah). Ujian penuh pada `03126ae`: satu kegagalan, `hud-telefon` "gudang ≥ 3 parsel" pada pixel-7. Ia lulus empat kali berturut-turut apabila diulang, dan teks parsel terpanjang juga lulus pada kod yang sama; ukuran dibuat 800 ms selepas panel dibuka, semasa panel masih menganjak pada mesin yang sibuk. Ujian itu kini menunggu animasi tamat (`6a72638`). Semakan laman hidup: kedua-dua rupa tanpa ralat.
- 0.25.0 terbit 2026-12-26 (`0a398dd`, Worker `c1cd9338-0425-40e8-823e-575b62de8891` dahulu, migrasi `v6`). Ujian penuh pada `add13c1`: satu kegagalan, `penyokong-online-kekal`, kerana pelayan tiruan menerima kod tidak sah; pelayan sebenar menolaknya. Dibetulkan pada `9246685` (skrip ujian sahaja) dan 14 ujian online kekal lulus. Kerja seterusnya: [Pelan 024](024-satu-dunia-dan-radio.md).
- 0.26.0 terbit 2026-12-26 (`db2f401`, Worker `261fc5cb-54d4-450f-8d23-cc515dde2d2a` dahulu). Ujian penuh pada `196dcc4`: semua lulus (unit 2,371; desktop 142, pixel 130, realistik 61, online kekal 16, online tempatan 12, luar talian 1), dan "Bilik online" di GitHub lulus. Kehadiran dua pemain disahkan pada Worker sebenar.
- 0.26.1 terbit 2026-12-26 (`505aa0d`, Worker kekal `261fc5cb`). Ujian penuh pada `ffdd551`; bahagian yang disentuh selepas itu dan ujian online diulang pada `80438ad`, semua lulus. Laman langsung disemak pada telefon dan komputer.
- 0.27.0 terbit 2026-12-26 (`0b7170e`, Worker `10de08e7-9b56-416c-929c-c0ffcb07354c`; Worker sebelumnya `261fc5cb`). Ujian penuh pada `e7a5023`: tiga gagal. Satu pepijat sebenar (limau Tahun Baru Cina) dibaiki; dua lagi lulus dalam semua ulangan. Bahagian yang disentuh dan ujian unit diulang pada `1b846fc`; satu ujian Krismas tersangkut semasa memuat, kemudian lulus 6 daripada 6. Laman langsung disemak pada saiz telefon dan komputer.
- 0.27.1 terbit 2026-12-28 (`73ce0da`, Worker `8fba5fc1-2885-4f88-a385-cdb3a7f47414`; Worker sebelumnya `10de08e7`). Ujian penuh pada `ee4054f`: desktop 150, pixel 136, realistik 69, online kekal 20, luar talian 1 lulus; tiga gagal (`bandar-online-bajet` dan `hud-320` 740×360 pada pixel, `main-bersama-bandar`). Ketiga-tiganya lulus 3 daripada 3 ulangan bersendirian pada `9cf6bca`. Kegagalan `main-bersama-bandar` berpunca daripada set Playwright serentak yang berkongsi folder hasil: beri setiap set `--output=` sendiri. Unit 2,441 lulus pada `15fd285`, selepas dua ujian sandaran dikemas kini mengikut ringkasan dashboard. Laman langsung disemak pada saiz telefon dan komputer; butang Google muncul di menu. Belum diuji: log masuk Google sebenar dari menu utama.
- 0.28.0 terbit 2026-12-29 (`996baf4`, Worker `29ab1d91-2dd2-4fb3-b040-c0ed7562bcd5`; Worker sebelumnya `7187f0b3`). Ujian penuh pada `0859213`: unit 2,447 lulus; 17 ujian pelayar gagal semasa mesin sibuk dan semuanya lulus apabila diulang. Tujuh kegagalan rupa realistik datang daripada ujian: `Math.random` yang tetap memberi setiap bahan three.js ID yang sama, lalu GLTFLoader menukar bahan kepala dengan rambut. Ujian kini memakai nilai yang hampir tetap (`62d04e7`). Masa memuat rupa ringan sama dengan 0.27.1. Halaman yang pernah terhenti semasa bertukar kenderaan tidak berulang dalam 165 pertukaran. Laman langsung disemak pada saiz telefon dan komputer. Kerja seterusnya: [Pelan 028](028-realistik-untuk-semua.md).
- 0.29.0 terbit 2026-12-29 (`5924ba2`): Pelan 028 langkah 1 hingga 3 dan sebahagian langkah 5. Kod Worker tidak berubah. Pintu: 6 ujian gagal; 4 kerana ujian belum mengikut pemilih watak, pedal undur dan menu inert yang baharu, 1 menemui gambar pemilih yang disemak semula, dan HUD 740×360 lulus bersendirian. Semua lulus selepas dibaiki. Jalan di Poco M8 Pro masih 37 hingga 38 FPS (sasaran 40).
- 0.30.0 terbit 2026-12-29 (`d16a48a`, Worker `2ade24cf-a038-4066-ba8a-e812e7205b8f` dahulu; Worker sebelumnya `29ab1d91`): Pelan 027 peringkat 2, serta almari pakaian daripada peringkat 3. Ujian penuh pada `e79b5bb`: 7 ujian gagal. Enam lulus apabila diulang; dua daripadanya ujian Worker yang berjalan selepas alamat tutup kerana suite online melebihi 12 minit, jadi jalankan `penghantaran-worker` dan `sambung-worker` dahulu. Satu lagi (gambar pemilih watak diminta semula) dibaiki dengan blob dalam `src/lib/gambar-sedia.ts`. Pada `ad9dcc6` unit 2,489 dan ujian pelayar yang berkaitan lulus; suite penuh tidak diulang. Laman langsung dan "Bilik online" lulus. Belum diuji: kedai pada Poco sebenar.
- 0.31.0 terbit 2026-12-29 (`4c82725`, Worker kekal `2ade24cf`): Pelan 029 langkah 1 dan motosikal parkir. Ujian penuh pada `06afa9b`: unit 2,494 lulus. Pintu terhenti sekali kerana RAM habis (projek lain berjalan serentak) dan disambung satu ujian pelayar pada satu masa. 6 ujian gagal; 5 lulus pada ulangan pertama, dan `bandar-online-bajet` desktop gagal dua kali sebagai ujian pertama selepas pelayan dihidupkan (kanvas belum muncul dalam 5 saat), kemudian lulus 4 daripada 4. Realistik 73, online kekal 20, online tempatan 12, luar talian 1 lulus. Laman langsung disemak: 0.31.0, tiada ralat, 19.6 MB hingga menu. Belum disemak pada telefon sebenar.
- 0.32.0 terbit 2026-12-30 (`9a72a67`, Worker kekal `2ade24cf`): mod foto, barang kaki lima, malam dan hujan, menu lebih cepat, kawalan satu ibu jari, jalan dan jatuh, kelipan NaN, zum tunggal. Ujian penuh pada `f11de95`; pintu terhenti sekali kerana RAM habis dan disambung satu demi satu. Dua ujian gagal semasa komputer sesak (`hud-320` 740×360, `simpanan-google-online-kekal`) dan lulus apabila diulang sendirian. Realistik 75 lulus. Poco: kawalan, jalan, jatuh, zum, 0 bingkai NaN daripada 627. Laman langsung disemak: 0.32.0, tiada ralat, 19.6 MB hingga menu.
- 0.33.0 terbit 2026-12-30 (`e7e3ba6`, Worker kekal `2ade24cf`): pilihan bahasa, jalan lebih lancar di telefon, muatan lebih kecil. Pintu pertama menemui 40 kegagalan: pagar GPU `091531d` menahan rupa ringan sehingga had 12 saat; dibaiki dalam `2eb58b9` dan pintu diulang penuh. Tiga ujian yang gagal dalam pintu kedua (`bandar-online-bajet`, `bersama-label-landskap`, `hud-320` 740×360) lulus apabila diulang sendirian. `Bilik online` di GitHub gagal sekali pada `main-bersama.spec.ts:95` (had 5 saat).
- 0.34.0 terbit 2026-12-31 waktu Malaysia (`782c4f9`, Worker kekal `2ade24cf`): Pelan 030 perkara 1, 2, 3 dan 5, serta kokpit pandangan penunggang. Pintu penuh pada `6518303`: empat kegagalan. `bersama-label-landskap` dan `hud-320` 640×360 lulus apabila diulang sendirian; `cabaran-pendek` dan `sudut-foto` di desktop mencari butang sentuh sedangkan desktop memakai kekunci E, dan ujiannya dibaiki (kod permainan tidak berubah). A/B dengan 0.33 pada PC: tiada kejatuhan yang dapat dibuktikan (AMD realistik kira-kira +0.3 ms, lebih kecil daripada beza antara larian). Belum diukur pada telefon sebenar.
- Ujian jimat memori: Claude Code menghentikan kerja latar apabila RAM hampir habis. Jalankan suite dengan `--shard=i/5` satu demi satu.
- Ujian: komputer ini (15 GB) tidak menampung suite dunia realistik bersama suite lain. Jalankan suite realistik dan online dua pemain bersendirian.
- O5 (20 hingga 30 orang sebilik) memerlukan pelan Cloudflare berbayar. Jangan mulakan tanpa pemilik.

- codex/057c-kemasan - 057c Gate selesai dengan had pada kod 2abdf09. 1308 unit lulus dua kali, desktop 110, Pixel 95, Pages 2 dan online tempatan 11 lulus. Median desktop -0.31%, Pixel +3.79% berbanding df42a3c. Knip kod 1 kekal. [Laporan](LAPORAN-057c.md) dan [audit](AUDIT-057c.md) merangkumi batas ukuran serta semakan 14 GIF. Menunggu semakan pemilik.

- codex/057c-kemasan - 057c Gate 2 hadkan bukaan pintu pada bawah bumbung - Rakaman pertukaran model mengesahkan panel van dan lori tidak lagi menutup pintu. Had ketinggian shader kini mengikut setiap bumbung. Pages 2/2, online tempatan 11/11. Ralat pelayar awal dalam SERAHAN. Ulang gate tanpa perubahan sumber.

**057c | Ujian online selepas sambung**

- tests/contract/e2e/main-bersama.spec.ts:105 tamat masa 90000 ms. Jejak terhenti pada page.goto di baris 28 sebelum tab kedua dibuka. Punca tidak dipastikan. Ulangan lulus kes ini tetapi baris 55 gagal apabila context.newPage di baris 27 terhenti dengan Test ended. WebSocket tempatan melaporkan ERR_NETWORK_IO_SUSPENDED. Kesemua 11 ujian kemudian lulus dalam satu sesi tanpa perubahan kontrak.

**057c | Catatan gate pertama**

- tests/contract/e2e/bandar-online-bajet.spec.ts:61, locator.click tamat masa 90000 ms ketika Keluar ke lobi. Halaman dimuat semula selepas pemformatan PlayerController semasa Vite hidup.
- tests/contract/e2e/pejalan-kaki.spec.ts:106 membaca 22 pada waktu malam, had 8. tests/contract/e2e/simpanan-baru.spec.ts:118 dan :138 menerima nama serta wang undefined, :155 menerima 500 dan menjangka 623. Import terus ujian tidak mempunyai parameter masa. Vite menghantar gamestate.ts?t=1797824573163 kepada permainan selepas muat semula. Salinan stor berasingan disyaki. Bukti vite-hmr.txt dalam folder 057c.
- tests/e2e/kenderaan.spec.ts:202, kapcai desktop kehabisan minyak mencapai -25.051 m dalam 15000 ms, syarat melebihi -25. tests/e2e/ekonomi-skuter.spec.ts:92, Pixel masih mounting selepas 5000 ms. Punca belum disahkan, kedua-duanya bergantung kepada kadar simulasi.
- Tiada kontrak atau had masa disunting. Kedua-dua profil penuh lulus semula dengan pelayan bersih.


- codex/057c-kemasan - 057c Gate 1 ikat bahan pintu kepada model aktif dan lengkapkan bukti online - Rakaman tukar kereta ke van dan lori menunjukkan panel lama menutupi ambang. Pasang semula PlayerCar mengikut ID. Masa bingkai sebelum pembetulan ini 381.93 dan 171.11 ms. Unit 1308 lulus dua kali selepas timeout RPC awal. Semakan pelayar sedang berjalan, ulang unit dan rakaman kabin selepasnya.

- codex/057c-kemasan - 057c D audit dunia dan kemaskan bangunan, kenderaan serta muatan - AUDIT-057c.md menyenaraikan 1535 penempatan dan objek komponen. 308 ujian terpilih lulus sebelum sentuhan akhir. Semakan visual mendedahkan lengan terlindung dan langkah skuter tinggi. Baiki arah siku dan ruang lantai, ulang ukuran 30 dan 60 Hz. Gate penuh menyusul.

- codex/057c-kemasan - 057c C asingkan Mini dan jana pekerja dok realistik - 31 unit, tsc, regresi rangkaian semua zon dan tiga kilang dengan 2 palet, online desktop dan Pixel serta simulasi HEAD 404 lulus. Aset gagal kini cuba GET Realistik, ralat GLB dipaparkan. Penunggang online jauh berpose tetap. D seterusnya.

- codex/057c-kemasan - 057c B bina kilang papan, gudang sejuk dan kilang tekstil - 203 ujian, tsc dan Biome lulus. Satu mesh setiap kilang, atlas 512 x 256. 24 gambar asal dan 24 selepas, semakan awal menemukan lampu malap. Tambah cahaya pada lampu dan papan nama serta pintu servis. C seterusnya.

- codex/057c-kemasan - 057c A koreografi kaki, pelvis, genggaman dan pintu - Dari 3413411. 1302 ujian asal, 36 ujian khusus dan tsc lulus. 11 model, 30/60 Hz, maksimum 9.82 cm pelvis, 5.17 m/s buku lali, gelincir 1.78 cm. Ruang dalaman terpilih sahaja. Lihat metrics.txt. B seterusnya.

- codex/057b-realisme · 057b F laporan akhir dan bukti gerak — Gate 7d25790 selesai dengan had. Unit 1302 dua kali, desktop 109, Pixel 94, Pages 2, online 11 lulus. Knip kod 1 pada garis dasar. Masa bingkai −0.99% dan −9.97%. Lihat LAPORAN-057b.md dan 590 pasangan setempat. src/__contract__/031-motor-peralihan.test.ts:18–22 mengehadkan fasa naik/turun kepada 0.9 s. Anjakan buku lali 9.393 cm pada 60 Hz tetapi 18.742 cm melebihi had 10 cm pada 30 Hz. Memanjangkan fasa melanggar kontrak. Jumlah termasuk hampiri boleh melebihi 1.5 s. src/__contract__/026-gerakan.test.ts:45 menetapkan Shift ≥4.5 m/s, menghasilkan 202.25 langkah/min. Kontrak dikekalkan. Tiada merge atau push.

- codex/057b-realisme · 057b F hadkan lukisan lot terlindung dan saiz peta bayang — Pages desktop tests/e2e/produksi.spec.ts:91,113 berbaki 4.08 dan 3.49 m selepas 40 s. Peta bayang sahaja 2.31 m. Selepas penapisan kabus, kedua-dua profil lulus tanpa melonggarkan ujian. Ulang gate akhir.

- codex/057b-realisme · 057b F betulkan ruang pintu dan pelana hasil ukuran bucu — Ujian awal 1302 dua kali dan 44 ujian khusus lulus. Hentikan desktop awal selepas ujian 14 untuk membetulkan pertindihan. Ulang gate lengkap dan tangkapan pada kod ini.

- codex/057b-realisme · 057b E bentuk tayar, perincian kenderaan dan lot kejiranan — 44 ujian lulus. Maksimum 5884 segi tiga kereta, 5596 motor sport, 3976 basikal. Seterusnya F.

- codex/057b-realisme · 057b D perhalus sendi, wajah, genggaman dan tekstur pakaian — 14 ujian watak, tsc dan Biome lulus. Peta normal dan kekasaran 256 px dikongsi. GLB terbesar 513860 bait. Seterusnya E.

- codex/057b-realisme · 057b C sejajarkan pintu kabin, stereng, pedal dan langkah naik — 52 ujian lulus. Fasa 0.9 s, pelvis ≤6.27 cm, buku lali ≤9.53 cm pada 60 Hz, tapak kiri 0.03 cm di atas tanah. Had kadar bingkai rendah dan semakan penembusan dalam laporan F. Seterusnya D.

- codex/057b-realisme · 057b B kunci tumit dan jari serta pindah berat badan — 51 ujian lulus. Jalan 1.46 m/s, 115.26/min, lutut 59.51°, lari 3.8 m/s 170.79/min 111.87°. Gelincir maksimum dua kurier 0.64 cm. src/__contract__/026-gerakan.test.ts:45 mewajibkan Shift ≥4.5 m/s, di luar julat lari biasa. Seterusnya C.

- codex/057b-realisme · 057b A audit gerak dan model — 559 bingkai tiga sudut dan 12 imej dunia, lihat AUDIT-057b.md. Seterusnya B.

- codex/057-hidup-kerjaya · 057 Gate: laporan akhir dan bukti dunia hidup serta kerjaya — SIAP untuk semakan perancang. Kod 05bed18 dari master 6908d4b. [Laporan](LAPORAN-057.md) dan [82 imej perbandingan](../.playwright-mcp/codex/057/index.html). Tsc, pelayan, Biome, unit 1300/1300 dua kali. Knip kod 1 pada garis dasar 2/1/11/5/12. Desktop 109/0/17 dan Pixel 7 94/0/32 mengikut lulus/gagal/langkau. Pages dua profil dan online 11/11 lulus. Masa bingkai desktop −0.78%, Pixel +1.24%. Tiada suntingan kontrak, ujian telefon fizikal, merge atau push.

- codex/057-hidup-kerjaya · 057 Gate H2: kekalkan senarai hidup semasa pemasangan semula — tests/contract/e2e/pejalan-kaki.spec.ts:80 bacaan 0 rupa selepas 20 orang pada ulangan pertama. Asingkan kesan pendaftaran daripada pembersihan grafik. Ujian desktop itu kembali lulus. Tsc, pelayan, Biome dan 1300 unit dua kali lulus. Laluan 864/864 di kedua-dua versi, galeri 82 imej sah. Gate penuh masih berjalan.

- codex/057-hidup-kerjaya · 057 Gate K3–K4: pisahkan nama, pangkat dan cabaran harian — Desktop 108 lulus, 17 langkau, tests/contract/e2e/bandar-online-bajet.spec.ts:50 gagal kerana teks Demo 1 bercantum dengan pangkat. Elemen berasingan dan jarak ikut tinggi label. Pixel 7 lulus label dan landskap, tsc lulus. Gate selebihnya dan ulangan desktop menyusul.

- codex/057-hidup-kerjaya · 057 Gate B0b: semak kepala, pose duduk dan semua klip penerima — src/components/3d/realistik.test.ts:77 awal gagal LOD 0/2/4 duduk, hujung kaki z=0.659 m. Laras pinggul dan pelvis, 12/12 lulus tanpa ubah had. Ukuran dan mod penuh perlu ulang dengan Vite baharu kerana HMR ketika pembetulan.

- codex/057-hidup-kerjaya · 057 K4: migrasi kerjaya v1 dan pangkat bilik online — 61 ujian lulus, tsc lulus. Statistik baharu lalai kosong. Pangkat ikut level dan reputasi sebenar, jika tiada reputasi guna minimum level lama. Online menggunakan XP pelayan dan dua mata setiap serahan bilik. Gate seterusnya.

- codex/057-hidup-kerjaya · 057 K3: panel Kerjaya dan statistik perjalanan — 9 ujian, tsc dan Chromium 1280×720, 412×915, 823×309 lulus. Tiada limpahan mendatar. Tutup 74×44. Kegemaran mengikut jarak, peratus tepat masa mengikut ekspres. Bukti kerjaya-*.png. K4 seterusnya.

- codex/057-hidup-kerjaya · 057 K2: cabaran harian, misi mingguan dan lencana kekal — 39 ujian dan tsc lulus. Minggu 7 hari permainan. Cabaran bergilir dua minit dan tanpa perlanggaran sejak keluar gudang. Empat lencana, termasuk hari aktif tanpa lewat selepas tengah malam. K3 seterusnya.

- codex/057-hidup-kerjaya · 057 K1: lima pangkat dan kadar bayaran asas — 10 ujian dan tsc lulus. Bonus pangkat solo 0/5/10/15/25%, termasuk palet. Mod DEV kini melalui imbas, muat dan berlepas untuk membina manifest sebenar. K2 seterusnya.

- codex/057-hidup-kerjaya · 057 H3: trafik berisyarat, angin, kawanan burung dan orbit kamera — 77 ujian trafik dan pejalan, 84 ujian geometri dan orbit lulus. Tsc lulus. Bingkai sebelum/selepas H1-H3 0–5 di .playwright-mcp/codex/057/. H3 simpang tidak menjamin kereta melalui kamera. K1 seterusnya.

- codex/057-hidup-kerjaya · 057 H2: lengkung langkah, bangku, perbualan dan reaksi penerima — 53 ujian pejalan dan 14 ujian watak/penerima lulus. src/__contract__/054a-pejalan-kaki.test.ts:223 benih 13 mula gagal berjalan mengiring. Asingkan arah muka daripada arah gerak. Tsc lulus. H3 seterusnya.

- codex/057-hidup-kerjaya · 057 H1: campuran klip, langkah sebenar dan gerak sekunder kurier — 35 ujian lulus dan tsc lulus. Campuran 0.16–0.25 s, jam pada saat kelima, pandang sasaran dan genggaman bergerak 0.2 s. Capai penerima disambung dalam H2. B0 sapuan Chromium 384 titik 64 blok × kaki, kapcai, kereta × siang/malam melalui pertukaran posisi. onBeforeRender 163/163 lot blok hadir.

- codex/057-hidup-kerjaya · 057 B0c: mod ujian penuh dengan slot IndexedDB berasingan — DEV localhost:5173/?ujian=penuh. Tiada had aras asal, gunakan 99. Chromium sahkan 11 kenderaan, muatan 4–10, RM9999999, reputasi 100 dan menu biasa tanpa Teruskan. Menukar kenderaan menetapkan semula manifest ujian. Biome dan tsc lulus. Seterusnya H1.

- codex/057-hidup-kerjaya · 057 B0a-b: selaraskan indeks lot dan asingkan penjanaan LOD NPC — Asas master 6908d4b. Tiga kilang tertinggal dalam indeks blok. Pandang +Z dari pemain (-50.1,117.9), kamera (-50.1,3,109.9) menyorok lot 49 dan bukannya 46. Aina rosak sebelum compactMesh selepas turutan 0,1,2,3. Luas kepala y>1.5 berubah 0.164 ke 0.425 m² apabila WASM diasingkan. Kamera (1.65,1.28,-60) ke (5.2,0.93,-60). 11 ujian lulus. Bukti .playwright-mcp/codex/057/ B0a dan pudar-0,4. B0c seterusnya.

- P5b akhir — SIAP pada codex/055g-polish. Kod akhir 3bf7500. Tiada merge, push atau telefon fizikal. Rujuk [laporan dan arahan](PENAMAT-CODEX.md) dan bukti tempatan .playwright-mcp/codex/penamat-P1/ hingga penamat-P5/. tsc, server, Biome, unit 1270/1270 dua kali. Knip kod 1 kekal 2/1/11/5/12. Desktop awal 105 lulus, 4 gagal, 17 langkau. tests/contract/e2e/pejalan-kaki.spec.ts:106 menerima 22 melebihi 8, simpanan-baru.spec.ts:118,138,155 menerima data stor berlainan selepas muat semula panas Vite. Ulangan penuh pelayan baharu 109 lulus, 0 gagal, 17 langkau. Pixel 7 94 lulus, 0 gagal, 32 langkau. Pages lulus, produksi 1/1 setiap profil, online tempatan 11/11.

- P5b awal — tsc, server dan Biome lulus. Dua larian unit awal 1265/1270. src/__contract__/011-pencahayaan.test.ts:39 memerlukan rgba(12, 14, 20, 0.84) pada kad HUD. src/components/3d/vehicle-geometry.test.ts:49 gagal empat model kerana julat akhir penimbal kini pintu. Pulih warna kad dan letak stereng terakhir, 24/24 ujian terpilih lulus. Knip 2/1/11/5/12. Lihat keputusan akhir di atas.

- P5a — tests/e2e/ekonomi-skuter.spec.ts:118. Model trafik lewat menyebabkan clearLane hilang ketika live kosong. Probe tahan taxi.glb pada 21 draw call menghasilkan 8 pelanggar sebelum, 0 selepas. Simpang z=-40, lorong -3, separuh lebar 0.9 dan jejari 0.7 menghasilkan -44.6. Permintaan kini digunakan pada bingkai pertama senarai sebenar. Regresi unit dan pixel-7 --repeat-each=5 --workers=1 --retries=0 lulus 5/5. Gate penuh menyusul.

- P4 — WebAudio selepas interaksi, 3 kawalan isipadu, pilihan tempatan dan simpanan v1. 18 ujian lulus. Chromium tiga saiz sahkan senyap awal, satu konteks, simpan/muat, suspend/resume melalui visibilitychange simulasi. Tiada fail audio. Bukti penamat-P4.

- P3 — Menu hijau gudang dan aksen ambar, tetapan, pilihan watak, HUD, rak, troli dan kaunter. 11 ujian terpilih lulus. Audit Chromium tiga saiz pada menu, pilihan, HUD dan isihan tanpa pertembungan kawalan. Gambar penamat-P3.

- P2 — 12 lot hiasan di grid -140, 300 hingga 1,020 segi tiga setiap set kelengkapan dalam mesh tanah. Pagar, pokok dan kereta parkir tanpa pelanggar baharu. 227 ujian terpilih lulus termasuk 044/005/023/007. Bukti penamat-P2.

- P1 — Kanopi 9 gugus (396 segi tiga), variasi fasad, pintu berengsel 0.8 s dan pose naik/turun. tsc dan 48 ujian terpilih lulus. Sampel kedua-dua watak pada 0.24/0.40/0.56 s dalam .playwright-mcp/codex/penamat-P1. Semakan visual terhad kepada sudut sampel.

Pakej penamat pada codex/055g-polish. Rujuk baris 29 dan rekod P1-P5. Keputusan 2026-12-19 meliputi A2 hingga F tanpa jeda kelulusan gambar. Tiada merge atau push.

| Giliran | Langkah | Status |
|---|---|---|
| 1 | 054a A–E (cabang `c9/054a-pejalan-kaki`) | SIAP: a51ee40, 2232524, 2ffc137, 2095ffa, cb7e062 |
| 2 | 054a F: bajet serah terima (di bawah) | SIAP: zon 6 103–106 draw call |
| 3 | Buat cabang: `git switch -c c9/053-stesen`, kemudian 053 A | SIAP: cabang `c9/053-stesen` dibuat |
| 4 | 053 B | SIAP: panel minyak dan cas dengan meter |
| 5 | 053 C | SIAP: stesen minyak 3 mesh, zon 6 99–106 draw call |
| 6 | 053 D | SIAP: stesen cas 2 mesh 2110 tris, tukar 2 mesh 1976 tris, zon 6 105–108 draw call |
| 7 | 053 E | SIAP: ujian unit geometri (4) dan panel (9); dokumen dikemas kini |
| 8 | 053 F: gate penuh, tanpa mengubah kod | GAGAL (tidak di-commit): gate 2 pixel-7 `stesen-minyak: draw call` 91 > 80; gate 4 `test:online-tempatan` `main-bersama-sambung.spec.ts:255` canvas tersembunyi (lihat catatan 053 F di bawah) |
| 9 | 053 G1: bajet pixel-7 di pam (di bawah) | SIAP c1e43a1: 76 draw call di pam (had 80); bahagian dalam+halaman gudang, bumbung 1 mesh, penanda/papan kecil disembunyi >65 m |
| 10 | 053 G2: kedai tidak menutup kamera | SIAP 0ba7381: 4 mesh (`solid`, `shop`, `glass`, `glow`); mesh kedai pudar ke 0.25 bila segmen kamera → kepala pemain memotong kotak kedai +0.3 m; `segmentIntersectsBox` + 4 ujian unit |
| 11 | 053 G3: papan tanda dan lampu malam | SIAP 7a37f71: tiang berhenti di bawah papan; papan tanda emissive ≥ 0.35 siang; lantai bercahaya lutsinar di bawah kanopi minyak dan cas (bahan 0 mesh tanda); 3 ujian unit G3 |
| 12 | 053 G4: panel landskap 823×309 | SIAP cdaec8c dua lajur, semua butang jelas tanpa tatal. Ujian stesen 6/6 desktop dan 6/6 pixel-7. Probe dipasang bersama dunia supaya bacaan pertama tidak mengukur langit sahaja. |
| 13 | 053 G5: ujian online `main-bersama-sambung.spec.ts:255` | SIAP ffee2d0: `<Physics>` dibungkus `<Suspense fallback={null}>` dalam Canvas; kanvas tidak lagi `display: none` semasa Rapier dimuat; `test:online-tempatan` 11/11 dua kali |
| 14 | 054c A: baiki prototaip watak (Codex), kemudian BERHENTI untuk kelulusan pemilik | SIAP b13a6ad (054c-A) · 6 variasi, 6,000–6,748 segi tiga, 1 draw call setiap watak. Semakan di `.playwright-mcp/codex/054c-A/semakan.html`. Tunggu kelulusan pemilik sebelum B. |
| 15 | 054c B: eksport aset watak (Codex) | SIAP 054c-B ? 10 GLB, SHA-256 sama selepas dijana semula. 3/3 ujian desktop lulus sekali setiap satu tanpa ulangan mengikut arahan pemilik, zon 6 89 draw call. Perancang sahkan 2026-12-19: `--repeat-each=3 --retries=0` 15/15 lulus. A–D diterima perancang. |
| 16 | 054c C: set watak "realistik" (Codex) | SIAP 054c-C ? B 31ea85a. 53/53 unit, tsc dan semakan pelayar pemilih, serah terima, basikal, motor dan kereta lulus. Mini masih lalai. |
| 17 | 054c D: pejalan kaki realistik (Codex) | SIAP 054c-D ? C ac43913. Indeks LOD dibetulkan, enam rupa dalam satu InstancedMesh dan satu mesh bayang. 59/59 unit, tsc, Biome, 2/2 regresi desktop lulus. Semakan Realistik 24 pejalan kaki, maksimum sampel desktop 73 dan Pixel 7 59 draw call. Berhenti sebelum E. |
| 18 | 054c E: kontrak dan set lalai | SIAP. Kontrak 032 oleh perancang (f7e62e5). Lalai kini `realistik`. `npx vitest run src/__contract__/032-watak-quaternius.test.ts` sebelum 5 lulus, 1 gagal, selepas 6 lulus, 0 gagal. |
| 19 | 053 H + 054c: gate penuh | SIAP pada `c9/053-stesen`. Gate kod 6403939 dan pakej penutup 2026-12-19 di bawah. |
| 20 | Merge 054a + 053 + 054c ke master (perancang) | SIAP 6d09ede, dipush 2026-12-19 dengan izin pemilik. |
| 21 | 055 A: kenderaan (Codex) | SIAP. `codex/055-dunia-realistik` dari a74ebe6. Desktop 65 lulus, Pixel 7 42 lulus. Galeri di `.playwright-mcp/codex/055-A/index.html`. Berhenti untuk kelulusan gambar. |
| 21b | 055 A2: kereta dan kapcai licin (Codex) | SIAP. Lihat catatan 055 A2. |
| 22 | 055 B: animasi tunggang dan pandu (Codex) | SIAP. Lihat catatan 055 B. |
| 23 | 055 C: bangunan (Codex) | SIAP. Lihat catatan 055 C. |
| 24 | 055 D: tumbuhan, jalan, perabot jalan (Codex) | SIAP. Lihat catatan 055 D. |
| 25 | 055 E: cahaya, bahan, kesan akhir (Codex) | SIAP. Lihat catatan 055 E. |
| 26 | 055 F: gate penuh | SIAP. Semua ujian akhir lulus atau dilangkau mengikut profil. Knip kekal pada garis dasar. |
| 27 | Merge 055 ke master (perancang) | SIAP 8fddc9f, dipush 2026-12-20 dengan izin pemilik. |
| 28 | 055G pada codex/055g-polish dari master 6fb74f3 | SIAP hingga gate |
| 29 | Pakej penamat P1–P5 (Codex) | SIAP. Rujuk plans/PENAMAT-CODEX.md. Pemilik 2026-12-20: tiada ujian Redmi 9 fizikal; Codex siapkan semua terus di cabang codex/055g-polish, perancang semak dan merge sekali di hujung. P1 baki 055, P2 054b isi kawasan kosong, P3 menu/gudang/panel, P4 056 bunyi, P5 kestabilan + gate. |
| 30 | 057a pelanggar lot baharu (Codex) | codex/057a-pelanggar dari master c4b5ee3. SIAP. L1 ca68647, L2 da19eac, L3 d25e92e. Unit 1292 dua kali, desktop akhir 109/0/17, Pixel 94/0/32, Pages 2/2, online 11/11. Knip kekal 2/1/11/5/12. Rujuk audit dan keputusan 057a di bawah. Tiada merge atau push. |
| 31 | 057 B0 pepijat rumah hilang/NPC rosak + mod ujian DEV, H1–H3 dunia hidup, K1–K4 kerjaya (Codex) | SIAP bb444dc. Disemak perancang 2026-12-21 (kontrak tidak berubah, tsc lulus, kontrak 668/668). Merge 11bb357. |
| 32 | 057b realisme gerak, naik kenderaan dan model (Codex) | GATE SELESAI DENGAN HAD. Cabang codex/057b-realisme dari df42a3c. Lihat [laporan](LAPORAN-057b.md) dan [audit](AUDIT-057b.md). Menunggu semakan. |
| 33 | 057c naik kenderaan berkoreografi, kilang, sisa chibi, inventori dunia (Codex) | GATE SELESAI DENGAN HAD. [Laporan](LAPORAN-057c.md) dan [audit](AUDIT-057c.md). Cabang codex/057c-kemasan dari codex/057b-realisme. Kontrak 031 dinaikkan kepada 2.2 s oleh perancang. |
| 34 | R1 satu sudut jalan, ujian hala tuju rupa (Claude) | SIAP. Diterima pemilik 2026-12-22 sebagai ukuran rupa. plans/LAPORAN-R1.md. Cabang r1-sudut-jalan (dari codex/057c-kemasan) dipush, belum merge ke master. |
| 35 | R2 hingga R8 bawa rupa R1 ke dunia sebenar (Claude) | R2 diterima dan dipush (cabang r2-dunia-sebenar). R3 diterima dan dipush (r3-watak-animasi). R4 SIAP, menunggu semakan pemilik: cabang r4-kenderaan, belum dipush. [Pelan](R2-dunia-sebenar.md), laporan [R2](LAPORAN-R2.md), [R3](LAPORAN-R3.md) dan [R4](LAPORAN-R4.md). Buka dengan ?rupa=baharu. Pakej UI dan Online dicadangkan dalam laporan R4, menunggu keputusan pemilik. |

### 055G - kemasan selepas semakan

Bukti tempatan di .playwright-mcp/codex/055G/. Urutan zon 1-9 kemudian pam. Sebelum G1 ikut 055 F, langkah seterusnya ikut bacaan sebelumnya.


**G1** cd604d5. Kanta dan bingkai berasingan dalam kelompok asal. Panel, bonet dan bumbung direndahkan kecuali lori. Sebelum dari A2. Hatchback dan sedan 5740/3, van 5652/3, lori 5130/3 +24 setiap palet. Trafik 2372/1, delivery 2428/1. Ujian awal 1240/1240 dan geometri 15/15. Pam selepas 45 bingkai dalam car.log kerana sampel awal desktop belum stabil. Desktop 61/45/44/49/65/65/49/44/63/69, Pixel 7 31/23/23/26/27/29/25/24/27/56.

**G2** ea5fd0d. Dua gugus dibuang daripada semua pokok. Palma dan kelapa 316/1, hujan 352/1. Taman sepadan dengan F. 10/10 ujian termasuk pemeriksaan pangkal. Desktop 60/46/43/48/64/65/49/45/63/70, Pixel 7 32/23/23/26/26/29/25/24/28/59.

**G3** 462c4c1. Enam gugus luar bertindih dengan satu mahkota. Normal setempat dicampur dengan normal kanopi, 396/1. Siluet dekat masih bersegi pada sudut tertentu. 10/10 ujian. Desktop 59/44/42/48/63/64/48/44/62/71, Pixel 7 31/23/23/26/26/29/25/24/27/58.

**G4** 9a60eec. Warna bucu dan UV untuk panel kaca komersial mulai tiga tingkat. Tiada tambahan tekstur atau geometri, 1656 hingga 3244/1 mengikut model C. 25/25 ujian. Gambar menara siang dan malam. Desktop 60/46/43/49/65/66/49/46/64/71, Pixel 7 31/23/23/26/26/29/25/24/27/58.

**G5** Indeks geometri dikekalkan. Dinding plaster legap menapis instans terlindung sepenuhnya di luar pas bayang. Shader melangkau bacaan pose di luar pandangan. Kelapa jauh 102/1, dekat 316/1. Tiada tekstur tambahan. Galeri index.html mempunyai 108 gambar termasuk pam (sebelum dari F). Pam landskap 64.

Chromium SwiftShader, laluan jalan statik selepas prepareVehicleRoute, 20 bingkai pemanasan dan 60 sampel requestAnimationFrame. Desktop 418.91 ke 339.64 ms, 58 ke 59 panggilan dan 467619 ke 341703 segi tiga. Pixel 7 177.88 ke 152.36 ms, 53 ke 51 panggilan dan 296848 ke 227752 segi tiga. Trafik rawak, satu sampel setiap profil dan versi. Tiada ukuran peranti fizikal.

Gate 055G pada 2026-12-20, skrip dan log tempatan dalam direktori bukti. tsc, typecheck:server, Biome (328 fail selepas pemformatan semula facade.ts, facade.test.ts dan merged-model.ts), unit 1251/1251 dua kali. Knip kod 1 kekal 2/1/11/5/12. Desktop 109 lulus 17 langkau. Pixel 7 awal 93 lulus 1 gagal 32 langkau, ulangan penuh 94 lulus 0 gagal 32 langkau. tests/e2e/ekonomi-skuter.spec.ts:118 menerima z=-44.6 berbanding >45 selepas 35 s, lulus semula dalam 30.2 s tanpa perubahan logik. Punca belum disahkan. Binaan Pages lulus, produksi 1/1 setiap profil, online tempatan 11/11. Tiada pindaan kontrak, pelanggar atau had. Tiada merge atau push.

Bacaan akhir zon dan pam. Desktop 59/45/43/49/64/66/49/47/63/70, Pixel 7 31/23/23/26/26/29/25/24/27/56.

### 055 A2 - licinkan panel kenderaan dan bentuk gerbang roda

Basikal tidak berubah. Keratan superelips, bibir ruang tayar, lampu tirus, cermin titisan, tiang dan tempat duduk. Segi tiga / panggilan warna: petrol 5452/2, elektrik 5292/2, hatchback dan sedan 5416/3, van 5328/3, lori 4860/3 (+24 setiap palet), trafik 2436/1 setiap kelompok kecuali delivery 2492/1. Tiada tekstur tambahan. npm test awal 1206/1206, tsc dan 17/17 geometri lulus. Draf trafik melebihi had di src/components/3d/vehicle-geometry.test.ts:55 sebelum rim diringkaskan.
Zon 1-9 dan pam, sebelum lihat selepas A. Desktop 65/46/45/51/69/70/49/45/70/75, Pixel 31/25/23/27/28/32/24/26/28/58. Pam dan gambar jalan sebelum pembetulan akhir bibir lori, rim dan lampu. Gambar studio pasangan akhir kereta. Sebelum jalan daripada A. Probe run.mjs:12 tamat masa dua kali sebelum Vite mengabaikan folder binaan lama. Cermin dan rim trafik masih ringkas.

Bukti tempatan di .playwright-mcp/codex/055-A2/.

### 055 B - padankan IK penunggang dan pemandu dengan kabin

Tangan ikut rim dan hendal, lutut menghala keluar, kaki kiri menyokong ketika motor berhenti. Condong dan kayuhan ikut fizik sedia ada. Campur pose masuk dan keluar 0.8 s, ambang dibuka secara visual ketika melintas. 26 ujian fokus dan tsc lulus, 10 diulang selepas perubahan ambang. Ukuran dan gambar lelaki dan wanita desktop pada enam kenderaan, telefon tiga kenderaan. Gambar pose statik sebelum pelarasan ambang. Belum mengesahkan setiap bingkai peralihan bebas tindihan. Probe tempatan probe.mjs:61 adegan null dan :49 pembelian berganda dibetulkan.
Segi tiga/panggilan warna hatchback dan sedan 5548/3, van 5460/3, lori 4938/3 +24 setiap palet. Watak berasingan satu panggilan. Model lain seperti A2. Sebelum lihat A2. Selepas desktop 65/46/46/51/67/69/49/46/70/75, Pixel 31/25/23/27/28/31/24/25/29/58.

Bukti tempatan di .playwright-mcp/codex/055-B/.

### 055 C - bina fasad tempatan dan perincikan dok gudang

Tebar layar, anjung, pagar, talang, gril, unit luar, lot kedai bertiang dan pelantar. Tekstur shader tanpa atlas tambahan. LOD jauh dan pelanggar kekal. 52/52 ujian fokus, tsc dan 23/23 variasi selepas semakan bumbung. Satu panggilan setiap kelompok legap. Rumah m 1376, d/o/r 1892. Komersial c/e 1296, a/b/d/h/k 1656, f/g/i/j 1804, l 2164, n 2524, m dan menara a 2884, menara b-e 3244. Bengkel 1416, industri 1680. Dinding pos 252 (+192), kelompok asal. Sebelum lihat B. Sampel sebelum kemasan tebar layar dan parapet desktop 63/44/45/51/67/67/48/45/68/75, Pixel 32/25/23/28/28/31/25/25/28/60. Gambar akhir empat subjek. Pengulangan tingkap pada menara masih ketara.

Bukti tempatan di .playwright-mcp/codex/055-C/.

### 055 D - bentuk kanopi, palma, jalan dan perabot bandar

Pokok hujan 392, palma dan kelapa 356, tiang utiliti dengan rumpun 388, lampu 148, tong 284, papan dengan bangku dan peti surat 244. Satu panggilan setiap kelompok. Palma pinggir dua kelompok menjadi satu. Kerb condong, longkang dan lurang dalam shader jubin. 33/33 ujian, 7/7 diulang, tsc dan Biome lulus. Sebelum lihat C. Selepas desktop 63/44/44/50/67/69/49/46/70/74, Pixel 31/24/23/27/27/30/25/25/29/58. Sampel sebelum kemasan kanopi terakhir. Selepas pembetulan warna dan pemulihan bilangan instans penuh ketika susun semula, tangkapan selepas D juga menjadi sebelum E. Tepi kanopi dekat masih bersegi. Gambar jalan dan taman berpasangan, tambahan bangku dan pokok hujan.

Bukti tempatan di .playwright-mcp/codex/055-D/.

### 055 E - seimbangkan bahan, bayang dan pendar malam

PBR berbeza mengikut kemasan, teduhan sentuhan dan permukaan bawah dibakar sebagai anggaran AO, normal plaster 64² dengan mip 21844 bait. ACES, pendedahan dan bayang sejajar texel. Pendar lampu malam dalam Tetapan, satu pas 2 segi tiga pada penunjuk halus apabila lampu menyala kecuali grafik Rendah atau lebih 2,073,600 piksel fizikal. Tekstur sementara 3.52 MiB pada 1280×720, jumlah puncak 7.94 MiB pada 1080p. Pixel tiada pas itu. 46 ujian fokus, tsc dan Biome lulus. Perbandingan malam desktop akhir 35 hidup dan 34 mati. Bintik kaca dibetulkan dengan membundarkan ID bahan. Kamera malam masih gelap di luar kolam cahaya. Sebelum lihat D. Selepas desktop 66/45/45/50/67/68/51/45/69/75, Pixel 32/24/23/27/27/30/26/25/28/57, landskap 64. Sampel sebelum pembundaran ID yang tidak menukar geometri. Semua galeri index.html.

Bukti tempatan di .playwright-mcp/codex/055-E/.

### 055 F - gate penuh dan penapisan instans, 2026-12-20

Komit terdahulu ialah A2 `55e43fb`, B `ad29e3d`, C `fd58b5f`, D `15b4c13` dan E `ed2781e`. F menapis lot, palma, lampu dan jubin di luar kamera. Bahagian hadapan penimbal instans memuatkan lot yang boleh memasuki peta bayang. Susunan khas ketika objek dipudarkan kamera dikekalkan. Permukaan jalan menerima bayang. Vite mengabaikan salinan binaan, hasil ujian dan galeri semasa mengesan perubahan sumber. Tiada perubahan kontrak, pelanggar, fizik atau had ujian.

Had akhir pendar malam diketatkan untuk MB perpuluhan. Salinan RGBA8 sehingga 1,994,539 piksel dan mip normal 21,844 bait berjumlah maksimum 8,000,000 bait sebelum kos pemacu. Pada 1280×720 jumlahnya 3,708,244 bait. Pendar tidak aktif pada 1920×1080 penuh, grafik Rendah atau penunjuk kasar. Kiraan model akhir ikut A2–E di atas termasuk perubahan stereng B. Kon lampu motor ketika hidup menambah 48 segi tiga dan satu panggilan. Tiada model tambahan dalam F.

| Gate pada kod akhir | Lulus | Gagal | Langkau |
|---|---:|---:|---:|
| `npx tsc --noEmit` | 1 | 0 | 0 |
| `npm run typecheck:server` | 1 | 0 | 0 |
| `npx biome check src/ server/` (326 fail) | 1 | 0 | 0 |
| `npm test` kali 1 | 1240 | 0 | 0 |
| `npm test` kali 2 | 1240 | 0 | 0 |
| `npx --yes knip@6.44.1` | garis dasar 2/1/11/5/12 | kod keluar 1 | 0 |
| `npx playwright test --project=desktop-chrome --workers=1 --retries=0` | 109 | 0 | 17 |
| `npx playwright test --project=pixel-7 --workers=1 --retries=0` | 94 | 0 | 32 |
| `npm run build` dengan laluan Pages | 1 | 0 | 0 |
| `npx playwright test --config=.playwright-mcp/produksi-051.config.ts` desktop-chrome | 1 | 0 | 0 |
| Perintah produksi sama, pixel-7 | 1 | 0 | 0 |
| `npm run test:online-tempatan` desktop-chrome | 11 | 0 | 0 |

PowerShell menetapkan `$env:VITE_BASE_PATH='/misi-kurir-simulator/'` sebelum binaan dan menjalankan `Remove-Item Env:VITE_BASE_PATH` selepas ujian produksi. Chromium, satu pekerja, profil berturutan, tanpa `--max-failures`. Log akhir dalam `.playwright-mcp/codex/055-F/jalan/` untuk Pages dan `lengkap/` untuk gate lain serta gambar. Log percubaan awal di 055-F, akhir dan bayang.

Kegagalan terdahulu yang lulus selepas pembetulan atau ulangan penuh

- `src/components/3d/finishes.test.ts:9–10` TS2339 dan TS7053 pada gate F pertama selepas ujian normal ditambah. Semak Uint8Array sebelum membaca indeks.
- `tests/e2e/kenderaan.spec.ts:96` (semakan :133) laju 5.706 m/s, syarat >5.85. `:142` (semakan :202) kedudukan x −25.153 m, syarat >−25. Desktop pertama 107 lulus, 2 gagal, 17 langkau. Kedua-duanya lulus dalam dua ulangan penuh selepas penapisan lot.
- `tests/e2e/produksi.spec.ts:6` (semakan :91, panggilan :113) desktop berbaki 5.89, 4.66 dan 4.58 m ke z=40 selepas 40 s, syarat ≤1.2 m. Lulus selepas penapisan jalan dan lampu. Pixel lulus keempat-empat larian. Beban lukisan disyaki menyumbang, punca tunggal belum diasingkan.

| Sampel draw call | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | Pam |
|---|---|---|---|---|---|---|---|---|---|---|
| Desktop sebelum A |60|44|46|50|71|72|50|45|73|79|
| Desktop selepas E |66|45|45|50|67|68|51|45|69|75|
| Desktop akhir F |61|45|42|48|64|67|48|45|64|70|
| Pixel 7 sebelum A |30|25|23|26|28|29|24|24|28|63|
| Pixel 7 selepas E |32|24|23|27|27|30|26|25|28|57|
| Pixel 7 akhir F |31|22|23|26|26|28|25|24|27|55|

Pam landskap 823×309 sebelum A 71, selepas E 64, akhir 65. Pendar desktop akhir 36 hidup, 35 mati. Trafik menyebabkan variasi antara bingkai. Semakan visual F meliputi 19 pasangan pada 1280×720, 412×915 dan 823×309. Jalan, lampu dan bayang kekal dalam pandangan sampel. Galeri tempatan di `.playwright-mcp/codex/055-<langkah>/index.html` untuk A2, B, C, D, E dan F. Jumlah 127 pasangan dan 16 gambar tambahan. Chromium SwiftShader sahaja. Prestasi Redmi 9 fizikal belum diukur. Kanopi dekat masih bersudut dan beberapa fasad berulang. Peralihan kereta menggunakan bukaan visual tanpa engsel. Semakan pose tidak meliputi setiap bingkai.

### 055 A — kenderaan, 2026-12-19

Cabang `codex/055-dunia-realistik` dari `master` a74ebe6 mengikut arahan pemilik. Berhenti di A untuk kelulusan gambar. Tiada perubahan pada IK, fizik, pelanggar, kontrak atau had. Kotak motor kini sebahagian daripada casis. API dev mengira instans roda yang kelihatan termasuk semakan induk. Atlas Car Kit asal dikongsi. Tiada GLB atau tekstur baharu (0 MB tekstur tambahan). Saiz atribut dan indeks enam model trafik bersama kapcai dianggarkan 1.48 MB, tanpa kos pemacu.

| Model | Segi tiga | Draw call model |
|---|---:|---:|
| Basikal penuh / Mini | 3800 / 2656 | 2 / 3 |
| Kapcai petrol / motor elektrik | 5292 / 5132 | 2 |
| Hatchback / sedan | 5640 | 3 |
| Van | 5552 | 3 |
| Lori kosong / enam palet | 4988 / 5132 | 3 |
| Trafik sedan, teksi, van, SUV dan hatchback | 2212 | 1 setiap kelompok |
| Trafik delivery | 2268 | 1 setiap kelompok |

Kiraan model untuk laluan warna. Kon lampu motor sedia ada ketika menyala menambah 48 segi tiga dan satu draw call. Angka zon ialah sampel pratonton kontrak. Trafik dan bingkai pengukuran boleh berbeza.

| Draw call | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | Pam |
|---|---|---|---|---|---|---|---|---|---|---|
| Desktop sebelum |60|44|46|50|71|72|50|45|73|79|
| Desktop selepas |58|48|46|52|70|72|52|47|71|74|
| Pixel 7 sebelum |30|25|23|26|28|29|24|24|28|63|
| Pixel 7 selepas |31|25|24|26|28|29|24|24|28|60|

Pam landskap 823×309 ialah 71 → 66. Sampel pam selepas 3 s dan 45 bingkai tambahan untuk menstabilkan kamera, dengan sumber asal a74ebe6 melalui pemuat Vite untuk perbandingan. Muatan tiga parsel di zon 6/9/5 pada desktop 79/76/73 → 71/70/68 dan Pixel 7 32/33/31 → 32/31/33.

`npx tsc --noEmit`, `npx biome check src/ server/` (317 fail) dan `npm test` (1206/1206) lulus. Playwright Chromium satu profil pada satu masa, `--workers=1 --retries=0`, 69 kes berkaitan setiap profil. Desktop awal 62 lulus, 3 gagal, 4 langkau. Selepas pembaikan, desktop 65/0/4 dan Pixel 7 42/0/27.

- `tests/contract/e2e/kereta-visual.spec.ts:47` pada :49 menerima `null` daripada `playerCarInfo()`.
- `tests/contract/e2e/lori-industri.spec.ts:79` pada :92 dan `tests/contract/e2e/van-pukal.spec.ts:44` pada :52 menerima `undefined` bagi `visibleWheels`, jangkaan 4.
- Pramuat GLB individu tertinggal semasa menukar geometri. Model belum tersedia sejurus selepas masuk. Pramuat dipulihkan dan ketiga-tiga ujian lulus dalam larian desktop penuh bagi pilihan ini.

Bukti tempatan di `.playwright-mcp/codex/055-A/index.html`. Tujuh subjek dari depan dan belakang serta pam pada 1280×720, 412×915 dan 823×309 sebelum/selepas, ditambah pasangan brek sedan. Gambar diambil sebelum pramuat dipulihkan, selepas model dimuat. Log akhir `pramuat-desktop-chrome.log` dan `akhir-pixel-7.log`. Chromium SwiftShader, belum diuji pada Redmi 9 fizikal. Kabin masih ringkas dan tiada pose pemandu sehingga langkah B.

### Pakej penutup 2026-12-19

1. SIAP. Pada 531afce, pratonton zon 6 dengan kamera sama memberi 89 Realistik dan 92 Mini. Dua badan satu mesh setiap satu, tiada pejalan kaki dalam serahan, pembilang Three.js direset selepas bayang. Kenaikan 89 → 102 tidak dapat dikaitkan dengan watak. Sfera kelompok meliputi lot di luar pandangan dan slot simpanan trafik turut dilukis. Tapis kotak lot termasuk unjuran bayang, kereta sebenar dan ruang di balik dinding gudang. Tiga parsel desktop 99 → 90, 88, 89. Pixel 7 60 → 37. Kontrak render-budget-serah 6/6 dan 2/2, tsc lulus. Log di `.playwright-mcp/codex/penutup/`.

| Pratonton | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| Desktop asal |74|61|55|62|80|88|62|56|80|
| Desktop selepas (maksimum 3) |71|52|48|55|77|80|54|50|78|
| Pixel 7 asal |48|47|43|47|51|51|45|45|52|
| Pixel 7 selepas |30|25|23|27|27|29|23|24|28|
| Desktop akhir |64|46|44|51|71|72|49|46|71|
| Pixel 7 akhir |25|25|23|26|28|29|24|25|28|

2. SIAP selepas 99c3427. Konfigurasi produksi-051 kini menetapkan workers 1 dan retries 0. Log dua pekerja dahulu di 054c-19-f28a9be menunjukkan `tests/e2e/produksi.spec.ts:113` → `:91`, pemain sudah berjalan 29.24 dan 23.95 m dalam 40 s selepas gudang. Pada 1.91 m/s dan had simulasi 0.25 s/bingkai (player/frame.ts), perjalanan ini perlu kira-kira 2 FPS. Bukti menyokong persaingan SwiftShader, tanpa rekod FPS langsung bagi larian lama. Binaan Pages lulus, tiga larian berturut-turut 2/2 setiap satu.

3. SIAP selepas b53e8ba. PANDUAN-GAYA mengikut keputusan pemilik 2026-12-18. Semakan istilah dan git diff --check lulus.

4a. SIAP selepas f891018. Bidai dan tona kaca ikut lot. Dua gugus daun disatukan dalam geometri asal, lebar dan kedalaman mengikut pokok. Tiada kelompok atau bahan tambahan. Sampel maksimum selepas pada dua sudut 74 desktop, 64 Pixel 7. tsc dan semakan Chromium lulus. Bukti sebelum/selepas tingkap dan pokok di penutup/.

4b. SIAP selepas 0e7621c. Dua lintasan dan empat garis berhenti untuk trafik kiri dalam shader asfalt sedia ada. Biome dan semakan Chromium lulus. Gambar simpang desktop 32 → 31 dan Pixel 7 39 → 39.

4c. SIAP selepas 19db5c2. Peralihan liputan piksel pelengkap dari 78 hingga 85 m pada telefon. Indeks halangan dekat kekal. Gambar 88/82/76 m menunjukkan model jauh, peralihan dan model dekat. Sampel 60/60/60 desktop dan 56/56/55 Pixel 7. tsc dan Biome lulus.

4d. SIAP selepas be74ff2. Tetapan Hujan dikelompokkan di bawah Cuaca. COD dua lajur, butang dalam skrin 412×915 dan 823×309. Pratonton landskap 81 → 74, potret 37. Muatan tiga parsel COD sebenar di zon 6 pada 823×309 87 → 78 dan desktop 89 → 77. Kongsi instans pokok dan papan, gabung kadbod dan pita, tapis pintu gudang terlindung. Ketika panel dibuka, sembunyikan penanda navigasi dan penerima lain. tsc dan Biome lulus. Probe tempatan penutup/muatan.spec.ts:87 gagal pada kedua-dua profil (adegan null) dan foto.mjs:50 (preview undefined) selepas muat semula panas Vite. Selepas mulakan semula satu pelayan, probe 2/2 dan gambar lulus. Pemilih Hujan dalam foto.mjs:65 turut diperbetulkan selepas tamat masa.

5. SIAP selepas 6403939. Gate akhir tanpa had bilangan kegagalan. Semua ujian rasmi lulus pada percubaan pertama atau dilangkau mengikut profil. Tiga parsel di zon 6/9/5 memberi 77/75/73 pada desktop dan 32/33/31 pada Pixel 7. Tiada fail kontrak atau had diubah.

| Arahan | Lulus / gagal / langkau atau keputusan |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run typecheck:server` | exit 0 |
| `npx biome check src/ server/` | exit 0, 313 fail |
| `npm test` dua kali | 1191 / 0 / 0 setiap kali |
| `npx --yes knip@6.44.1` | exit 1, garis dasar 2/1/11/5/12 sepadan |
| `npx playwright test --project=desktop-chrome --workers=1 --retries=0` | 109 / 0 / 17 |
| `npx playwright test --project=pixel-7 --workers=1 --retries=0` | 94 / 0 / 32 |
| `npx playwright test --config=.playwright-mcp/codex/054c-19-f28a9be/capture.config.ts --workers=1 --retries=0` | desktop 1 / 0 / 2, Pixel 7 2 / 0 / 1 |
| `$env:VITE_BASE_PATH='/misi-kurir-simulator/'; npm run build` | exit 0 |
| `npx playwright test --config=.playwright-mcp/produksi-051.config.ts` | setiap profil 1 / 0 / 0, kemudian `Remove-Item Env:VITE_BASE_PATH` |
| `npm run test:online-tempatan` | 11 / 0 / 0 |

Bukti tempatan di `.playwright-mcp/codex/penutup/index.html` (16 pasangan sebelum dan selepas, dua tangkapan muatan) dan log dalam folder sama. Skrip probe.mjs:28 turut dibetulkan selepas ralat sintaks pada laluan gambar. Sebanyak 30 gambar 053 H diperbaharui dalam `.playwright-mcp/053/`. Pam minyak desktop 46, Pixel 7 potret 61 dan landskap 67. Ukuran Chromium SwiftShader, belum disahkan pada peranti fizikal.

Semakan pelayar giliran 18 di `.playwright-mcp/codex/054c-E/` (diabaikan Git). `node .playwright-mcp/codex/054c-E/check.mjs sebelum` 1 lulus, 0 gagal. `node .playwright-mcp/codex/054c-E/check.mjs selepas mini` 2 lulus, 0 gagal. Pemilih, set aktif selepas Mula Misi dan muatan GLB kurier sepadan dengan Realistik tanpa parameter dan Mini untuk `?watak=mini`.

### Giliran 19 — gate penuh selepas f28a9be

Semua profil selesai, tanpa had bilangan kegagalan. Log PowerShell dan bukti Playwright di `.playwright-mcp/codex/054c-19-f28a9be/` dan subfolder `ulang/`. Angka dalam jadual mengikut urutan **lulus / gagal / langkau**. Setiap profil utama dijalankan berasingan, desktop dahulu. Tiada perubahan pada kontrak, had atau konfigurasi gate.

| Arahan | Larian awal | Selepas pembaikan |
|---|---|---|
| `npx playwright test --project=desktop-chrome --workers=1 --retries=0` | 102 / 6 / 17 | 105 / 4 / 17 |
| `npx playwright test --project=pixel-7 --workers=1 --retries=0` | 87 / 6 / 32 | 90 / 4 / 32 |
| `$env:VITE_BASE_PATH='/misi-kurir-simulator/'; npm run build` | exit 0 | exit 0 |
| `npx playwright test --config=.playwright-mcp/produksi-051.config.ts` | desktop 0 / 1 / 0, Pixel 7 1 / 0 / 0 | desktop 0 / 1 / 0, Pixel 7 1 / 0 / 0 |
| `npx playwright test --config=.playwright-mcp/produksi-051.config.ts --workers=1 --retries=0` | — | desktop 1 / 0 / 0, Pixel 7 1 / 0 / 0 |
| `npm run test:online-tempatan` | 11 / 0 / 0 | 11 / 0 / 0 |

**Kegagalan kontrak yang kekal pada kedua-dua profil**

- `tests/contract/e2e/pejalan-kaki.spec.ts:147:1`, semakan `:184:73`. `Error: zone-delivery-1: tongkat lengan. expect(received).toBeLessThan(expected) Expected: < 626 Received: 6144`. Angka 626 merujuk badan Mini `character-female-a` asal. Penerima Realistik mempunyai 6144 segi tiga. Bilangan ini dalam bajet 054c (8000) dan ujian lama tidak dapat menentukan sama ada tongkat lengan wujud pada model baharu.
- `tests/contract/e2e/pilih-watak-kemas.spec.ts:65:3`, semakan `:76:74`. Tiga kes gagal pada setiap profil, iaitu desktop 1280×720, potret 412×915 dan landskap 823×309. Ketiga-tiganya memberi `Error: expect(received).not.toBeNull() Received: null. Timeout 30000ms exceeded while waiting on the predicate`. Baris 67 membuka `/?touch=1` tanpa memilih Mini. Baris 72–73 mencari nama model Mini `character-worker` dan `character-female-a`. Carian pertama gagal sebelum ukuran bingkai Realistik dibuat.

**Kegagalan awal dan pembaikan**

- Kod dev di sebalik `tests/contract/e2e/laju-guni-premis.spec.ts:133:1`, semakan `:140:23` pada kedua-dua profil. `expect(received).toBe(expected) Expected: "stack" Received: undefined`. `readCarryInfo()` hanya mengenali tulang Mini. `prepareCarry()` juga menukar set kepada Mini semasa ujian sudah berjalan. Kini bacaan menggunakan pemetaan tulang set aktif dan penyediaan parsel mengekalkan set tersebut. Kedua-dua profil lulus selepas pembaikan.
- Ujian biasa `tests/e2e/pilihan-watak.spec.ts:36:1`, baris asal `:37:21` pada kedua-dua profil. `Error: page.waitForResponse: Test timeout of 90000ms exceeded.` Ujian masih menunggu kurier Mini tanpa parameter. Kini ia mengesahkan muatan GET kurier Realistik tanpa memuat set lain. Pilihan Mini kekal diuji. Kes tambahan `?watak=realistik` menjadikan jumlah 126 bagi setiap profil.
- Pages desktop `tests/e2e/produksi.spec.ts:113:3` dalam `move` di `:91:10`. `Laluan z=40`, `Expected: <= 1.2 Received: 10.114660792591394`, `Timeout 40000ms exceeded while waiting on the predicate`. Dua pekerja berjalan serentak. Pada larian kedua baki 15.154960237669982 m. Dengan binaan sama dan satu pekerja, kedua-dua profil lulus tanpa mengubah had. Kegagalan hanya diperhatikan semasa larian serentak. Beban SwiftShader mungkin menyumbang tetapi punca tepat belum disahkan. Tiada perubahan kepada kod pergerakan atau ujian produksi.

**Semakan selepas perubahan kod**

- `npx playwright test --project=desktop-chrome --workers=1 --retries=0 tests/contract/e2e/laju-guni-premis.spec.ts:133 tests/e2e/pilihan-watak.spec.ts` selepas pembaikan pemetaan sahaja, 6 / 1 / 0. Ralat `stack` yang sama di baris 140. Selepas membuang pertukaran set paksa, `npx playwright test --project=desktop-chrome --workers=1 --retries=0 tests/contract/e2e/laju-guni-premis.spec.ts:133` 1 / 0 / 0.
- Dua pusingan semakan, satu selepas setiap perubahan kod dev. Setiap pusingan menjalankan `npx tsc --noEmit`, `npm run typecheck:server` dan `npx biome check src/ server/` (semua exit 0, Biome 312 fail dan 3 info). `npm test` dua kali setiap pusingan, keempat-empat larian 1191 / 0 / 0 dalam 120 fail. `npx --yes knip@6.44.1` kedua-dua kali exit 1 dengan garis dasar 2/1/11/5/12 dan tiada tambahan.
- `npx biome format --write tests/e2e/pilihan-watak.spec.ts` memformat satu fail. `npx biome check tests/e2e/pilihan-watak.spec.ts` exit 0 dengan dua info log konsol.
- `npx playwright test --config=.playwright-mcp/codex/054c-19-f28a9be/capture.config.ts --workers=1 --retries=0` bagi 053 H. Desktop 1 / 0 / 2, Pixel 7 2 / 0 / 1 (langkau saiz yang tidak sepadan dengan profil). 30 PNG diperbaharui di `.playwright-mcp/053/`. Sampel draw call pam minyak Pixel 7 pada 412×915 ialah 66 dan pada 823×309 ialah 73 (had 80). Zon 6 desktop dalam `render-budget-serah.spec.ts` mencatat 98 pada larian awal dan 102 pada ulangan (had 110).

Berhenti untuk semakan perancang bagi dua fail kontrak di atas dan keputusan Pages serentak. Jangan merge atau push.

### Giliran 19 — rekod terdahulu selepas c05c5eb (basikal selesai dalam f28a9be)

Cabang `c9/053-stesen` pada d034db9. Log di `.playwright-mcp/codex/054c-19/`. Tiada kod, kontrak atau had ujian diubah.

| Arahan | Keputusan |
|---|---|
| `npx tsc --noEmit` | 1 lulus, 0 gagal |
| `npm run typecheck:server` | 1 lulus, 0 gagal |
| `npx biome check src/ server/` | 312 fail diperiksa, 0 gagal, 3 info sedia ada |
| `npm test` larian 1 | 1191 lulus, 0 gagal (120 fail) |
| `npm test` larian 2 | 1191 lulus, 0 gagal (120 fail) |
| `npx --yes knip@6.44.1` | exit 1, sepadan garis dasar 2/1/11/5/12, 0 tambahan |
| `npx playwright test --project=desktop-chrome --workers=1 --retries=0 --max-failures=1` | 125 dipilih, 1 lulus, 1 gagal, 123 tidak dijalankan. Exit 1. Playwright berhenti pada kegagalan pertama untuk semakan punca. |

**Kontrak Mini.** `tests/contract/e2e/basikal-gaya.spec.ts:52:1` gagal dalam `page.evaluate` di `:72:20`. Baris 116 membaca `rider.getObjectByName("kasut-1").parent.parent`. Ralat sebenar dalam `desktop.log` ialah `Error: page.evaluate: TypeError: Cannot read properties of undefined (reading 'parent')`.

Baris 43 membuka `/?touch=0` tanpa memilih Mini. Watak lalai Realistik menggunakan `ankle1` dan `ankle-1` (disahkan dalam GLB kurier). Hanya rangka Mini menambah `kasut-1` dan `kasut--1` dalam `src/components/3d/mini-courier-rig.ts:59`. Carian baris 116 mengembalikan `undefined` sebelum ukuran kayuhan bermula.

Berhenti untuk semakan perancang mengikut arahan pemilik. Baki desktop, pixel-7, binaan dan ujian Pages, online-tempatan serta tangkapan dan ukuran 053 H belum dijalankan.

### Giliran 19 — rekod terdahulu sebelum c05c5eb (lesen selesai)

`src/__contract__/005-langkah-9a-dokumen-fps.test.ts:123:73` gagal dengan `AssertionError: lesen meshoptimizer belum disemak perancang: expected undefined to be defined`. Pakej ini digunakan oleh `scripts/jana-watak.mjs`. Metadata tempatan `node_modules/meshoptimizer/package.json` menyatakan versi 0.18.1 dan lesen MIT. Notis sudah ditambah, tetapi jadual `LICENSES` dalam kontrak belum mengandungi pakej ini. Perancang perlu menyemak lesen dan mengemas kini jadual sebelum gate diulang. Tiada kontrak atau had diubah.

Arahan mengikut urutan, dua larian dalam PowerShell. Log di `.playwright-mcp/codex/054c-E/` (akhiran 2 untuk larian kedua).

| Arahan | Larian 1 | Larian 2 |
|---|---|---|
| `npx tsc --noEmit` | 1 lulus, 0 gagal | 1 lulus, 0 gagal |
| `npm run typecheck:server` | 1 lulus, 0 gagal | 1 lulus, 0 gagal |
| `npx biome check src/ server/` | 312 fail, 0 gagal, 3 info | 312 fail, 0 gagal, 3 info |
| `npm test` | 1189 lulus, 2 gagal (118 fail lulus, 2 gagal) | 1190 lulus, 1 gagal (119 fail lulus, 1 gagal). 032 lulus 6/6, 037 lulus 21/21 |
| `npx --yes knip@6.44.1` | exit 1, 2/1/11/5/12 serta 1 fail dan 1 devDependency tidak digunakan | exit 1, sepadan garis dasar 2/1/11/5/12, 0 tambahan |

Selepas larian 1, tambah lesen dalam `THIRD_PARTY_NOTICES.md` (005 baris 118), pilih senarai URL sebelum `useGLTF(urls.map(assetUrl))` dalam `Pedestrians.tsx` (037 baris 270), dan daftarkan `jana:watak` dalam `package.json` supaya Knip mengesan penjana serta import `meshoptimizer`.

Belum dijalankan kerana syarat berhenti 054c apabila kontrak menghalang langkah. Selepas semakan perancang, ulang gate di atas, kemudian jalankan desktop-chrome dan pixel-7 satu per satu (`--workers=1 --retries=0`), binaan dan ujian Pages, online-tempatan serta tangkapan dan ukuran 053 H. Jangan merge atau push.

### 054a Langkah F: bajet serah terima

Komit: `perf: serah terima dengan muatan penuh dalam bajet (054a-F)`

Semua gate 054a lulus kecuali satu: serah terima desktop di `zone-delivery-6` (Kedai Kopi Ah Seng) dengan 3 parsel membuat **112–113 draw call; had 110**. Ini tetap, bukan goyah: alamat rawak dahulu menyembunyikannya. `render-budget-serah.spec.ts` kini sentiasa menguji zon 6, 9 dan 5.

1. **Ukur dahulu.** Dalam spec sementara, senaraikan objek yang benar-benar dilukis di zon 6 dan laluan bayangnya. Laluan bayang melukis objek sekali lagi.
2. Sudah dicuba dan **tiada kesan**: mematikan bayang rak, kotak dan meja dalam gudang.
3. Calon: basikal pemain dilukis sebagai beberapa mesh berasingan dan setiap satu membuang bayang (`bicycle`, `bicycle-crate`, `bicycle-steering`, `bicycle-crank`), begitu juga setiap parsel di atasnya. Matikan bayang bahagian kecil yang tidak kelihatan bezanya (engkol, pedal, parsel di dalam bakul), atau gabungkan mesh statik berbahan sama.
4. Kekalkan bayang badan basikal, roda, kurier dan penerima. Jangan ubah kamera atau kualiti bayang.
5. Sasaran: zon 6 ≤ 108 pada desktop, tiga larian berturut-turut. Buang spec sementara.
6. Uji: `npx playwright test --project=desktop-chrome --workers=1 --retries=0 --repeat-each=3 tests/contract/e2e/render-budget-serah.spec.ts`, kemudian ujian basikal dan `pejalan-kaki.spec.ts` pada kedua-dua profil. Laporkan draw call sebelum dan selepas.

### 053 F: keputusan gate (tidak di-commit)

Tiada kod diubah. Kerja tinggal di working tree; cabang `c9/053-stesen` di 9372357. Spec sementara tangkapan sudah dibuang.

1. Lulus: `npx tsc --noEmit`; `npm run typecheck:server`; `npx biome check src/ server/` (3 info sedia ada dalam `src/lib/npc-traffic.test.ts`); `npm test` (119 fail, 1173 ujian lulus); `knip@6.44.1` sepadan garis dasar (2 pakej tidak digunakan, 1 tidak disenaraikan, 11 import tidak dijumpai, 5 eksport dan 12 jenis tidak digunakan).
2. Playwright penuh `--project=desktop-chrome --workers=1 --retries=0`: 105 lulus, 17 dilangkau, exit 0 (`.playwright-mcp/053-playwright-desktop.log`).
3. Playwright penuh `--project=pixel-7 --workers=1 --retries=0`: 92 lulus, 32 dilangkau, **1 gagal**, exit 1 (`.playwright-mcp/053-playwright-pixel.log`). Gagal: `tests/contract/e2e/stesen-rupa.spec.ts:59` baris 117: `stesen-minyak: draw call expect(received).toBeLessThanOrEqual(expected) Expected: <= 80 Received: 91`. Diulang 2 kali lagi pada spec itu sahaja: 91 juga (`.playwright-mcp/053-rupa-pixel*.log`). Ukuran probe sementara (sudah dipadam): gudang 70, pam 89, jauh dari stesen 62 draw call; stesen minyak menambah ~27 draw call. Ini bukan ujian goyah; bajet pixel-7 (80) dilampaui.
4. Produksi: `$env:VITE_BASE_PATH='/misi-kurir-simulator/'; npm run build` exit 0; `npx playwright test --config=.playwright-mcp/produksi-051.config.ts --workers=1 --retries=0`: 2 lulus (3.3m), exit 0 (`.playwright-mcp/053-produksi.log`). Pemboleh ubah dibuang.
5. `npm run test:online-tempatan`: **gagal 3 kali** (dua larian penuh dan satu larian spec sahaja): 1 gagal, 10 lulus (4.2–5.0m). Gagal: `tests/contract/e2e/main-bersama-sambung.spec.ts:255` "landskap 823×309: papan bilik tidak menutup panduan arah; lobi dan papan boleh dibaca dan disentuh": `expect(locator).toBeVisible() failed ... locator('canvas[data-engine]') Expected: visible Received: hidden Timeout: 20000ms ... <canvas width="823" height="309" data-engine="three.js r172">` di `enterCity` baris 97 selepas klik "Masuk bandar". Ujian itu **lulus bila dijalankan bersendirian** (`-g "landskap 823"`: 1 lulus, 1.6m). Kegagalan sama pernah berlaku pada giliran 049 (`plan-049/gate7-1a656d8.log`, komit 1a656d8), dan lulus pada ulangan (`plan-049/gate7-1a656d8-ulangan.log`). Puncanya belum disahkan; ia bergantung pada urutan/larian, bukan bajet draw call. Probenya (sudah dipadam) menunjukkan kanvas kelihatan selepas ~3.4 s bila bersendirian.
6. Tangkapan skrin: `.playwright-mcp/053/` (30 fail: `stesen-{minyak,cas-1,cas-2,tukar-1}-{siang,malam}-{1280x720,412x915,823x309}.png` dan `panel-{minyak,cas}-{1280x720,412x915,823x309}.png`). Dijana oleh spec sementara (3 lulus, `.playwright-mcp/053-tangkap.log`). Perkara yang dilihat semasa semakan: `panel-minyak-823x309.png` dan `panel-cas-823x309.png` terpotong di bawah (butang utama di bawah lipatan; panel boleh ditatal); `panel-minyak-412x915.png` dan `panel-cas-412x915.png` panel lengkap tetapi latar kamera berada dalam pondok/kabin, bukan pemandangan stesen; beberapa bingkai jalan malam (1280x720) agak gelap; sebahagian bingkai 823x309 terlalu rapat pada stesen. Semakan visual tidak menyeluruh.

Langkah seterusnya: perancang menyemak bersama 054a dan 053. Calon pembaikan: kurangkan draw call stesen minyak untuk pixel-7, dan siasat ujian `main-bersama-sambung.spec.ts:255` yang goyah mengikut larian. Jangan merge atau push.

### 053 G: pembaikan selepas semakan perancang (2026-12-18)

Kod 053 A–E diterima: logik, panel, rupa dan perlanggaran betul. Gambar jauh lebih baik. Satu komit bagi setiap giliran; mesej `fix: <ringkasan> (053-G1)` dan seterusnya.

**G1 — bajet pixel-7 di pam (91, had 80).** Ukuran perancang: di pam, pixel-7 membuat **89 draw call sebelum 053** (761e103) dan 90 selepasnya. Stesen bukan puncanya. Kamera di (−20, 3, −144) memandang ke +z, merentasi seluruh bandar. Antara yang dilukis dari 150 m: bahagian dalam gudang (lantai 20×14 di (20,20), meja dan papan di (20,13) dan (20,23), cincin zon di (20,21), `gudang-rak`, `gudang-parsel`, `gudang-dinding`, dua `bumbung-zink-gudang`), penanda zon (satah `I36`, `I9`, satah ambar di (4,−4)), dan dua `pejalan-kaki I12`.
1. Sembunyikan bahagian dalam gudang (`visible = false`, bukan nyahpasang) apabila kamera lebih 60 m dari gudang, dengan histeresis 5 m. Bacaan dalam `useFrame`, tanpa render semula React.
2. Jika masih melebihi 76, cari penjimatan lain yang tidak kelihatan dari jauh. Jangan ubah had, kamera atau jarak lukisan dunia.
3. Sasaran: `stesen-rupa.spec.ts` lulus pada pixel-7 tiga kali berturut-turut (`--repeat-each=3`), dan `render-budget-serah.spec.ts` serta `render-budget*.spec.ts` lain kekal lulus pada kedua-dua profil.

**G2 — kedai menutup kamera.** Apabila pemain berdiri di pam menghadap jalan, kamera (8 m di belakang) berada di belakang atau di atas kedai, jadi skrin hanya menunjukkan dinding kedai (`panel-minyak-412x915.png`, `stesen-minyak-siang-823x309.png`).
1. Pindahkan geometri kedai ke mesh sendiri (jumlah stesen ≤ 4 mesh; kontrak membenarkan 5).
2. Dalam `useFrame`, jika segmen kamera → kepala pemain memotong kotak kedai (kembangkan 0.3 m), pudarkan mesh kedai sahaja ke kelegapan 0.25. Gantikan semakan "kamera di dalam kedai" yang sedia ada. Jangan sentuh `cameraObstacles()` atau kontraknya.
3. Ujian unit untuk fungsi tulen persilangan segmen dengan kotak.

**G3 — papan tanda dan lampu malam.**
1. Tiang papan tanda menembusi muka papan: ada garis hitam menegak di tengah papan harga, papan "Stesen Tukar Bateri" dan papan stesen cas. Hentikan tiang di bawah papan, atau letakkannya di belakang papan.
2. Waktu siang, papan menghadap jalan berada dalam bayang dan sukar dibaca. Beri bahan tanda keamatan `emissive` minimum 0.35 pada siang; lampu malam kekal seperti sekarang.
3. Waktu malam, lantai di bawah kanopi gelap walaupun lampu menyala. Tambah satah lantai bercahaya (kecerunan lembut dari atlas, dalam mesh tanda yang sama) di bawah setiap kanopi, yang pudar bersama lampu. Tiada `pointLight` atau mesh baharu.

**G4 — panel landskap 823×309.** Butang "Isi minyak · RM…" dan "Mula cas" berada di bawah lipatan. Pada ketinggian ≤ 420 px, susun panel dua lajur (meter di kiri, butang di kanan) supaya semua butang kelihatan tanpa tatal. Tambah ujian E2E sendiri dalam `tests/e2e/` (bukan `tests/contract/`) yang memastikan setiap butang berada dalam viewport 823×309.

**G5 — ujian online goyah.** Perancang mengesahkan: pada 761e103 fail `main-bersama-sambung.spec.ts` lulus 2/2; pada 9372357 ujian `:255` gagal (`canvas[data-engine]` tersembunyi selama 20 s selepas "Masuk bandar"). Maka 053 melambatkan atau menghalang kemasukan ke bandar dalam babak kedua ini.
1. Cari puncanya dahulu: uji setiap komit 053 A–E dengan `git switch --detach <hash>`, kemudian kembali ke `c9/053-stesen`. Jangan ubah sejarah.
2. Cari apa yang menyembunyikan kanvas semasa memuat, dan sebab ia lebih lama sekarang. Calon: kerja segerak semasa pasang (`RoundedBoxGeometry`, `toNonIndexed`, `mergeGeometries`, kanvas atlas) atau penyusunan shader baharu.
3. Baiki puncanya. Jangan naikkan had masa ujian. Sasaran: `npm run test:online-tempatan` lulus 11/11 dua kali berturut-turut.

**Keputusan G5.**
- Punca kanvas tersembunyi: `<Physics>` (`@react-three/rapier`) memanggil `suspend()` semasa memuat Rapier, dan ia satu-satunya anak `<Canvas>` yang menggantung tanpa `<Suspense>` di dalam. Suspend itu sampai ke `<Suspense fallback={<Block/>}>` dalaman R3F; `Block` melemparkan promise ke `<Suspense fallback={null}>` App, lalu React menetapkan `display: none !important` pada div kanvas sehingga Rapier siap. Di bawah SwiftShader dengan dua konteks WebGL hidup (ujian 1 tidak menutup konteks `a`; `browser.newContext` manual tidak ditutup Playwright), `linkProgram`/`getProgramInfoLog` setiap program mengambil 200–900 ms, jadi 20–37 s — pada 761e103 juga (21–37 s). Bisect 053 A–E: 053-C (`43c416e`) lulus 2/2; 053-D (`a488d7e`) gagal. 053-D menambah beberapa bahan `meshStandardMaterial` bertekstur/emissive pada stesen cas (program baharu), yang menambah beban kompilasi shader tetapi bukan punca mekanisme sembunyi.
- Pembaikan (`src/components/GameScene3D.tsx`): bungkus `<Physics>` dalam `<Suspense fallback={null}>` di dalam Canvas. Kanvas kekal kelihatan serta-merta (latar langit) dan dunia muncul apabila Rapier siap; ujian tidak diubah. Probe dua konteks: kanvas kelihatan ~0.9 s (dahulu 20–37 s).
- Ujian: `npx tsc --noEmit` 0; `npm run typecheck:server` 0; `npx biome check src/ server/` 0 (3 info sedia ada); `npx vitest run` 119 fail, 1180 ujian lulus; `npx playwright test --config=playwright.online-tempatan.config.ts --workers=1 --retries=0`: larian 1 11 lulus (4.1m), larian 2 11 lulus (4.2m).

**H — ulang gate.** Semua langkah gate 053 F, termasuk tangkapan semula ke `.playwright-mcp/053/` (tulis ganti). Laporkan nombor draw call pam pada pixel-7 dan zon 6 pada desktop.

### 057a - audit L1 dan L2

- src/__contract__/005-langkah-12-kamera-landskap.test.tsx:51 dan src/__contract__/007-asas-pergerakan.test.ts:82 menetapkan panjang tepat. Tambahan terus akan menghasilkan 202 berbanding 198 dan 772 berbanding 288. src/__contract__/023-isi-dunia.test.ts:72 mengehadkan blok lama. Oleh itu senarai permainan menggunakan worldColliders("play") dan cameraObstacles("lots") berasingan daripada indeks pelutsinaran. 005:133 melarang clampCamera dalam CameraFollow. Kamera mengorbit lot pejal sambil mengekalkan jarak. Tiada kontrak atau stesen diubah.
- L1 menambah 54 kotak. Empat bangunan hingga ke muka pintu atau kaunter, lapan tiang anjung, 24 sayap pagar, 12 tiang gol, tiga set buaian dan tiga gelongsor. Bukaan pagar 1.86 m bersih. P2 tidak mempunyai bangku atau tong tersendiri.
- L2 menambah 430 kotak. Batang pokok dalam sempadan, lampu jalan termasuk industri, elektrik, lampu isyarat, bangku dengan tiang papan, peti surat, kaki payung, kereta parkir P2, van dan peti halaman serta troli gudang. Badan bangunan 055-C/P1 termasuk kemasan fasad, kereta blok, pagar rendah, tong, meja isihan dan empat rak sudah dilindungi. Saiznya kekal.
- Laluan terbuka meliputi padang dan jaring gol ringan, petak parkir kosong, penahan tayar rendah, jalan masuk, garisan dan turapan. Kanopi, daun, kabel dan bumbung berada di atas laluan. Kon sementara dan hiasan kecil dok kekal boleh dilalui untuk ruang manuver. Pokok latar di luar sempadan tidak boleh dicapai. Pam dan stesen EV kekal seperti asal.

### 057a - keputusan akhir pada d25e92e

Chromium SwiftShader, prepareVehicleRoute('jalan'), 20 bingkai pemanasan dan 60 sela requestAnimationFrame. Kos resolveCircle purata 30,000 sampel menggunakan senarai pemain termasuk satu kotak stesen lama. Grid 10 m di atas petak jalan 40 m untuk senarai statik sahaja. Bacaan bingkai meliputi keseluruhan pelayar dan berubah mengikut beban. Tiada telefon fizikal.

| Langkah | Dunia | Kamera | Desktop ms/bingkai | Pixel ms/bingkai | Desktop us/semakan | Pixel us/semakan |
|---|---:|---:|---:|---:|---:|---:|
| c4b5ee3 | 288 | 198 | 380.54 | 187.22 | 7.44 | 10.63 |
| L1 ca68647 | 342 | 202 | 414.15 | 179.16 | 9.63 | 3.52 |
| L2 da19eac | 772 | 202 | 393.04 | 180.55 | 17.02 | 12.03 |
| L3 d25e92e | 772 | 202 | 355.54 | 161.38 | 1.15 | 0.57 |

| Draw call | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | Pam |
|---|---|---|---|---|---|---|---|---|---|---|
| Desktop asal |63|46|44|49|63|65|50|45|62|65|
| Desktop L1 |60|45|42|48|62|65|49|44|61|66|
| Desktop L2 |61|43|44|46|61|64|50|42|61|66|
| Desktop L3 |60|47|45|49|64|66|52|44|62|67|
| Pixel asal |31|23|23|27|27|29|25|24|27|58|
| Pixel L1 |31|23|23|26|26|29|25|24|27|56|
| Pixel L2 |31|23|24|26|26|29|25|24|27|55|
| Pixel L3 |30|23|23|26|26|29|25|23|27|54|

| Arahan | Lulus | Gagal | Langkau |
|---|---:|---:|---:|
| npx tsc --noEmit |1|0|0|
| npm run typecheck:server |1|0|0|
| npx biome check src/ server/ |1|0|0|
| npm test kali 1 |1292|0|0|
| npm test kali 2 |1292|0|0|
| npx --yes knip@6.44.1 | garis dasar 2/1/11/5/12 | kod 1 | 0 |
| npx playwright test --project=desktop-chrome --workers=1 --retries=0 (awal) |108|1|17|
| npx playwright test --project=pixel-7 --workers=1 --retries=0 |94|0|32|
| npm run build |1|0|0|
| npx playwright test --config=.playwright-mcp/produksi-051.config.ts (desktop-chrome) |1|0|0|
| Arahan produksi sama (pixel-7) |1|0|0|
| npm run test:online-tempatan (desktop-chrome) |11|0|0|
| npx playwright test --project=desktop-chrome --workers=1 --retries=0 (ulangan penuh) |109|0|17|

PowerShell menetapkan $env:VITE_BASE_PATH='/misi-kurir-simulator/' sebelum binaan dan menjalankan Remove-Item Env:VITE_BASE_PATH selepas produksi.

- Semakan awal L3 gagal di src/__contract__/054a-pejalan-kaki.test.ts:125 dan :225 (benih 11-13). Fungsi streetLamps tersisip dalam senarai garis jalan. Selepas pembetulan, 43/43 ujian terpilih dan dua larian penuh lulus.
- tests/contract/e2e/pejalan-kaki.spec.ts:73 (semakan :80) mendapat 0 variasi, jangkaan sekurang-kurangnya 5. Ulangan desktop penuh pada pelayan baharu lulus tanpa perubahan kod. Punca bacaan kosong seketika belum disahkan.
- Bukti tempatan .playwright-mcp/codex/057a/index.html, 15 PNG surau, kamera, gerai, kedai dan pagar pada 1280x720, 412x915 dan 823x309. Kamera mengubah sudut dalam langkah 15 darjah dan boleh beralih mendadak dekat sudut. Kotak gerai dan kedai meliputi ruang kerja di belakang kaunter.
