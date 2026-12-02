# Pelan 032 — Pakej: watak Quaternius sebagai lalai (animasi CC0)

Pelaksana: **C9**. Penyemak: Claude (sekali, pada akhir pakej). Cawangan `c9/032-pakej` (dicabang daripada master `ff1408c`).

## Kenapa

Pemilik memilih set **`quaternius`** sebagai watak lalai (2026-12-02), kerana paling sepadan dengan dunia low-poly dan tangan tepat pada hendal. Halangannya: model di `public/models/quaternius/` kini mengandungi **klip Mixamo**. Klip itu tidak boleh diedarkan, jadi folder itu diabaikan git dan permainan yang di-deploy tiada watak.

Rangka Quaternius ini menggunakan nama tulang gaya UE (`pelvis`, `spine_01`, `upperarm_l`, `hand_l` …, lihat `character-style.ts:90`), jadi pustaka animasi Quaternius yang menggunakan rangka sama sepatutnya serasi tanpa retarget berat.

## Cara kerja pakej

- Item **A → C** mengikut turutan, satu commit setiap item. Gate ringkas selepas setiap item; gate penuh pada akhir.
- **STOP:** sunting `src/__contract__/` atau `tests/contract/`; risiko simpanan hilang; commit apa-apa yang mengandungi Mixamo; **dan langkah A.1 di bawah (kelulusan muat turun pemilik).**
- Playwright: `--project=desktop-chrome --workers=1` dan `--project=pixel-7 --workers=1` berasingan; satu pelayan dev.
- Bukti gerakan = urutan bingkai, bukan satu tangkapan.

Kontrak: `src/__contract__/032-watak-quaternius.test.ts` (gagal pada titik permulaan): lalai `quaternius`; `public/models/quaternius/` tidak diabaikan; `public/models/mixamo/` kekal diabaikan; setiap GLB quaternius wujud dan tiada rentetan `mixamo` (nama trek, tulang atau `asset.generator`).

## A — Sumber aset CC0

1. **Kenal pasti dan STOP untuk kelulusan.** Senaraikan sumber rasmi Quaternius (laman quaternius.com atau halaman pengedar rasminya) untuk:
   - model watak asal yang sepadan dengan tiga model tempatan (kurier, penerima P, penerima L), tanpa klip Mixamo;
   - pustaka animasi CC0 yang serasi dengan rangka itu (idle, walk, run, carry/holding, pickup, interact/give, duduk/menunggang jika ada).
   
   Bagi setiap fail: URL tepat, lesen (mesti CC0, petik baris lesen), saiz. **Jangan muat turun sebelum pemilik meluluskan dalam sesi perancang.** Laporan STOP ini menamatkan giliran anda; sambung bila pemilik/perancang memberi kelulusan.
2. Selepas kelulusan: muat turun ke folder arkib yang diabaikan git (`.gitignore:56`), simpan fail lesen, dan catat sumber dalam `THIRD_PARTY_NOTICES.md` (gantikan baris "Watak Quaternius dengan klip Mixamo").

## B — Bina semula GLB quaternius tanpa Mixamo

1. Hasilkan `public/models/quaternius/{courier,receiver-f,receiver-m}.glb` daripada model CC0 + klip CC0 (gunakan atau luaskan `tools/convert/`). Nama klip dipetakan dalam `CHARACTER_SETS.quaternius.clips` (bukan lagi `mixamoClips`). Klip yang tiada: jadual klip (ada / ganti / tiada) dan pengganti terdekat.
2. Kekalkan saiz fail munasabah (sasaran ≤ 1.5 MB setiap watak; tekstur ≤ 1024 px) dan bajet render.
3. Ukur semula laju tanah klip untuk set ini (`tools/measure-courier-ground-speed.mjs`); simpan nilai per set. Kontrak 026/027 (laju, gelinciran ±5%, larian anak timeScale ≥ 0.85) mesti lulus untuk set lalai.
4. Kalibrasi semula pegangan (B Pakej 031: tapak tangan ≤ 3 cm, gegaran ≤ 2 cm, 32 bingkai berturutan, kotak/timbunan/guni), postur tunggang IK (tangan pada hendal, kaki pada lantai skuter) dan animasi naik/turun motor (kontrak 031).
5. Tulis `public/models/quaternius/SOURCES.md`: bagi setiap GLB, URL rasmi dan lesen CC0 model asal dan setiap pek animasi yang digunakan, serta senarai nama klip asal → nama dalam permainan. (Kontrak menyemak fail ini wujud; perancang menyemak isinya terhadap nama klip dalam GLB.)
6. Buang `public/models/quaternius/` daripada `.gitignore` dan commit tiga GLB itu. Sahkan sendiri: `git grep -i -a mixamo -- public/models/quaternius` kosong.

## C — Jadikan quaternius lalai

1. `useCharacterSet` lalai = `quaternius`. `?watak=asal|kenney` kekal untuk perbandingan (asal hanya berfungsi jika fail Mixamo tempatan wujud; jika tiada, jatuh balik ke quaternius tanpa ralat).
2. Kredit dalam Tetapan dan `THIRD_PARTY_NOTICES.md` dikemas kini.
3. Sahkan permainan berjalan dalam klon bersih repo (worktree sementara di luar repo, tanpa `public/models/mixamo/`): kurier dan penerima kelihatan dan beranimasi. Buang worktree selepas itu.
4. Tangkapan `.playwright-mcp/plan-032/` (JANGAN commit): `pintu-siang`, `pintu-malam`, `jalan-pegang` (jalur), `motor`, `naik` dan `turun` (jalur 8 bingkai), desktop dan Pixel 7. Semak sendiri.

## Gate akhir

tsc; biome src/ (kod keluar 0); vitest (SEMUA); knip@6.44.1 tanpa baris baharu berbanding `ff1408c`; Playwright penuh dua profil berasingan; bajet render (desktop ≤ 110, Pixel 7 ≤ 80). Kontrak LF.

## Laporan akhir

Hash commit, gate, jadual klip, laju tanah baharu, ukuran pegangan, saiz GLB, `renderInfo`, laluan tangkapan, dan bukti klon bersih.
