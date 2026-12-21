# Pelan 057: dunia hidup dan kerjaya kurier

**Status: SIAP UNTUK SEMAKAN** · [Laporan gate dan bukti](LAPORAN-057.md) · Urutan: B0 → H → K → gate · Pelaksana: Codex · Semakan: Claude · Cabang: `codex/057-hidup-kerjaya` dari `master`

Pemilik (2026-12-20):

- Rupa sudah realistik, tetapi **watak, dunia dan NPC masih kaku**.
- Kerjaya kurier (giliran 6 dalam HALA-TUJU) dilaksanakan dalam pakej yang sama.
- Codex menyiapkan semua langkah berturut-turut. Perancang menyemak di hujung.
- Tiada ujian pada telefon fizikal.

## Bahagian B0: pepijat dan mod ujian (dibuat paling awal)

Pemilik melaporkan perkara ini pada 2026-12-20 selepas master 6bdc564.

### B0a: rumah kadang-kadang hilang atau nampak rosak

Kemungkinan punca:

- penapisan objek terlindung atau instans (055F `2e3d1d0`, 055G-G5 `d3612ec`);
- peralihan LOD 78–85 m (`be74ff2`);
- variasi fasad P1.

Langkah:

1. Hasilkan semula masalah dengan berjalan, menunggang dan memandu mengelilingi semua blok, siang dan malam, dari pelbagai sudut kamera.
2. Cari punca sebenar, contohnya kotak sempadan instans yang salah, objek yang ditapis walaupun kelihatan, atau indeks LOD.
3. Baiki punca itu dan tambah ujian regresi: setiap lot bangunan dilukis apabila berada dalam pandangan kamera.

### B0b: badan NPC kadang-kadang rosak

Kemungkinan punca:

- LOD pejalan kaki (054c-D, indeks LOD);
- animasi yang dibakar;
- penerima realistik.

Langkah:

1. Tangkap gambar NPC yang rosak.
2. Cari puncanya, contohnya bucu yang terseret, tulang yang salah, atau atlas pose yang tidak sepadan dengan LOD.
3. Baiki punca itu dan tambah ujian: semua bucu setiap rupa NPC berada dalam kotak sempadan badan yang munasabah bagi setiap bingkai animasi.

### B0c: mod ujian penuh untuk pemilik (DEV sahaja)

1. URL `http://localhost:5173/?ujian=penuh` hanya berfungsi apabila `import.meta.env.DEV` aktif. Dalam binaan produksi, URL ini tiada kesan.
2. Apabila dibuka, mod ini memberi:
   - level maksimum, reputasi penuh dan wang RM 9,999,999;
   - semua kenderaan dalam `src/vehicles/catalog.ts` dimiliki dan boleh digunakan;
   - semua kawasan dan jenis parsel dibuka;
   - selepas K1, semua pangkat, pencapaian dan lencana dibuka.
3. Panel kecil "Mod ujian" hanya kelihatan dalam DEV, dengan butang berikut:
   - tukar kenderaan dengan segera;
   - teleport ke gudang, pam atau zon 1–9;
   - tukar waktu siang atau malam;
   - hidupkan atau matikan hujan;
   - isi parsel penuh.
4. Simpanan permainan biasa pemain tidak boleh tercemar. Mod ini menggunakan slot simpanan ujian yang berasingan.

## Bahagian H: dunia hidup (didahulukan)

### H1: gerak watak pemain

Fail: `courier-anim.ts`, `CharacterGLB.tsx`, `player/*`.

1. Peralihan klip yang licin:
   - campuran (crossfade) 0.15–0.3 s antara rehat, jalan, lari, bawa, ambil dan serah;
   - tiada lompatan pose.
2. Kelajuan langkah ikut laju sebenar, supaya kaki tidak tergelincir (foot sliding).
3. Gerak sekunder:
   - badan condong sedikit ke arah pecutan dan belokan;
   - kepala memandang sasaran dekat (penerima, kaunter, pintu kenderaan);
   - nafas atau gerak bahu ketika rehat.
4. Variasi rehat:
   - selepas 4–8 s diam, mainkan aksi kecil seperti melihat jam, meregang atau melihat telefon;
   - aksi ini terganggu serta-merta apabila pemain bergerak.
5. Ambil dan serah parsel:
   - tangan bertemu kotak dan penerima mencapai kotak;
   - tiada kotak terapung.

### H2: NPC pejalan kaki dan penerima

Fail: `Pedestrians.tsx`, `pedestrian-bake.ts`, `src/world/pedestrians.ts`, `src/delivery/Receiver.tsx`.

1. Kelajuan dan langkah setiap pejalan kaki berbeza (±15%). Fasa animasi juga rawak supaya tiada pejalan kaki bergerak serentak.
2. Tingkah laku:
   - berhenti seketika dan melihat sekeliling;
   - berbual berpasangan;
   - duduk di bangku;
   - menunggu di lintasan zebra;
   - membelok dengan lengkung, bukan pusingan serta-merta;
   - mengelak pemain dan sesama NPC.
3. Penerima:
   - keluar dari pintu, melambai atau memanggil ketika kurier tiba;
   - reaksi ikut hasil serahan: gembira, kecewa jika lewat, atau mengira wang untuk COD;
   - kembali ke dalam selepas serahan.
4. Bilangan NPC dan draw call tidak melebihi bajet. Animasi tambahan dibakar atau dikongsi seperti sekarang.

### H3: trafik dan dunia

Fail: `NPCTraffic.tsx`, `WorldEnvironment.tsx`, `Atmosphere.tsx`, `StreetProps.tsx`.

1. Trafik NPC:
   - pecut dan brek beransur;
   - lampu brek menyala;
   - berhenti di lampu isyarat dan lintasan zebra apabila ada pejalan kaki;
   - jarak selamat antara kereta;
   - roda berputar dan stereng membelok;
   - sesekali bunyi hon apabila dihalang pemain.
2. Dunia:
   - pokok dan rumput bergoyang ditiup angin, dengan kekuatan berbeza ketika hujan;
   - bendera dan langsir bergerak;
   - burung terbang di siang hari, dalam kelompok kecil dengan instans tunggal;
   - lampu rumah menyala ikut waktu malam secara rawak;
   - asap kecil dari gerai makan.
3. Kamera:
   - goyangan halus ketika berlari atau menunggang laju;
   - peralihan orbit dekat bucu bangunan dilicinkan, menggantikan langkah 15° (baki 057a).

## Bahagian K: kerjaya kurier

Kod sedia ada:

- `src/career/missions.ts`: misi harian dengan tiga jenis peristiwa;
- `src/career/reputation.ts`: reputasi dan bintang;
- `src/store/gamestate.ts`: level, xp dan xpToNext.

### K1: tangga pangkat

1. Pangkat diikat kepada level dan reputasi minimum: Kurier Pelatih → Kurier → Kurier Kanan → Ketua Pasukan → Pengurus Hab.
2. Setiap pangkat membuka satu atau lebih perkara berikut:
   - kenderaan (selaras dengan `src/vehicles/catalog.ts`);
   - kawasan atau jenis parsel (rapuh, pukal, ekspres, COD bernilai tinggi);
   - bayaran asas lebih tinggi.
3. Naik pangkat memaparkan skrin ringkas: pangkat baharu, apa yang dibuka dan langkah seterusnya.

### K2: misi dan matlamat

1. Misi harian dikekalkan dan ditambah jenis baharu, contohnya "hantar tanpa calar" dan "selesaikan dalam masa".
2. Misi mingguan dengan ganjaran lebih besar.
3. Pencapaian kekal, contohnya 100 penghantaran atau 0 kelewatan dalam sehari, dengan lencana.

### K3: profil dan statistik

Panel Kerjaya memaparkan:

- pangkat, XP ke pangkat seterusnya dan reputasi;
- statistik: jumlah penghantaran, peratus tepat masa, jarak, pendapatan dan kenderaan kegemaran;
- lencana.

Panel ini mesti mengikut PANDUAN-GAYA dan doktrin antislop, dan sah pada saiz 1280×720, 412×915 dan 823×309.

### K4: simpanan

1. Medan baharu disimpan dengan migrasi untuk simpanan lama (Pelan 052b): simpanan lama dimuat tanpa ralat, dan pemain dipetakan ke pangkat ikut level.
2. Online: pangkat pemain lain kelihatan pada label nama.
3. Aliran sedia ada tidak boleh dirosakkan: ganjaran misi, ekonomi skuter dan bayaran COD.

## Bajet dan syarat

- Draw call: pixel-7 ≤ 80, desktop ≤ 110.
- Masa bingkai purata tidak naik melebihi 10% berbanding `master` dan mesti dilaporkan.
- Model, animasi, tekstur dan bunyi dijana oleh kod. Jangan muat turun apa-apa.
- Jangan sunting `src/__contract__/` atau `tests/contract/`. Ujian baharu diletakkan di `tests/e2e/` atau `src/**/*.test.ts`.
  - Logik kerjaya mesti mempunyai ujian unit untuk perkara berikut: pangkat ikut level dan reputasi, buka kunci, misi mingguan, pencapaian dan migrasi simpanan.
- Jangan longgarkan had atau timeout. Saiz pelanggar tidak boleh berubah.
- Hanya satu pelayan dev. Mulakan semula pelayan jika stor berganda selepas HMR.
- Jalankan Playwright satu profil pada satu masa dengan `--workers=1`, dalam Chromium sahaja. Jangan merge atau push.
- Simpan gambar dan klip GIF pendek sebelum dan selepas ke `.playwright-mcp/codex/057/`.
  - "Kaku" sukar dinilai melalui gambar statik, jadi sertakan GIF atau siri bingkai bagi H1–H3.

## Gate akhir

Jalankan tanpa `--max-failures`:

- `npx tsc --noEmit`
- `npm run typecheck:server`
- `npx biome check src/ server/`
- `npm test` (dua kali)
- `npx --yes knip@6.44.1` (baseline 2/1/11/5/12)
- `npx playwright test --project=desktop-chrome --workers=1 --retries=0`
- `npx playwright test --project=pixel-7 --workers=1 --retries=0`
- Pages:
  - set `$env:VITE_BASE_PATH='/misi-kurir-simulator/'`;
  - `npm run build`;
  - `npx playwright test --config=.playwright-mcp/produksi-051.config.ts`.
- `npm run test:online-tempatan`

Sasaran: 0 gagal.

## Laporan akhir

1. Jadual langkah: komit dan perubahan.
2. Draw call zon 1–9 dan pam, serta masa bingkai sebelum dan selepas.
3. Senarai GIF dan gambar.
4. Jadual pangkat dan perkara yang dibuka setiap pangkat.
5. Jadual gate: arahan sebenar, serta bilangan lulus, gagal dan langkau bagi setiap profil.
6. Ujian yang gagal sekali tetapi lulus pada ulangan (`fail:baris`).
7. Perkara yang belum memuaskan.
