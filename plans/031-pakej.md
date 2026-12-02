# Pelan 031 — Pakej: watak low-poly, pegangan bungkusan, naik/turun motor

Pelaksana: **C9**, dari mula hingga akhir. Penyemak: Claude (sekali, pada akhir pakej). Cawangan `c9/031-pakej` (dicabang daripada master `729c6b3`).

## Kenapa (maklum balas pemilik selepas bermain, 2026-12-02)

1. **Watak tidak sepadan dengan dunia.** Kurier dan penerima menggunakan manusia realistik Mixamo, manakala dunia ialah low-poly Kenney. Pelan 027 A (ubah bahan) tidak membantu. **Pemilik memilih arah: watak low-poly.**
2. **Pegangan bungkusan tidak betul.** Bungkusan nampak terapung atau menembusi tangan/badan.
3. **Naik/turun motor tiada animasi.** `toggleMotor()` dalam `PlayerController.tsx:123` terus menukar postur.

(Pepijat E tidak membuka serahan bila dua paket ke alamat sama sudah dibaiki dalam `3416bc8`.)

## Cara kerja pakej

- Laksanakan item **A → C** mengikut turutan, dengan **satu commit setiap item** (mesej tanpa awalan @). Gate ringkas (tsc, biome, vitest) selepas setiap item; gate penuh sekali pada akhir.
- **Jangan berhenti** bila satu item tersekat. Catat dalam laporan, kemudian teruskan.
- **STOP hanya jika:**
  - perlu menyunting `src/__contract__/` atau `tests/contract/`;
  - risiko data atau simpanan pemain hilang;
  - perlu commit model atau klip Mixamo (`public/models/mixamo/`, `public/models/quaternius/` kekal diabaikan git);
  - perlu memuat turun aset dari internet (laporkan URL, lesen dan saiz; pemilik yang memutuskan).
- Ujian unit biasa boleh dikemas kini. Senaraikan setiap perubahan (fail:baris, lama → baharu).
- **Bukti gerakan wajib berbentuk urutan bingkai atau rakaman pendek**, bukan satu tangkapan statik. Bukti mesti datang daripada berjalan/mendekati/menekan E secara sebenar, bukan teleport sahaja.
- Playwright: jalankan `--project=desktop-chrome --workers=1` dan `--project=pixel-7 --workers=1` secara berasingan (larian serentak pernah dibunuh kerana memori). Satu pelayan dev sahaja.

## A — Pilihan watak low-poly (lalai TIDAK ditukar)

**Calon:**

| Id | Sumber | Lesen / commit |
|---|---|---|
| `asal` | Mixamo sekarang (`public/models/mixamo/`) | Rujukan. Tidak di-commit. |
| `kenney` | Kenney Mini Characters dalam sejarah git: `git show f09ad3a:public/models/characters/<fail>` (`character-worker` untuk kurier; `character-female-b/d`, `character-male-a/c` untuk penerima; `Textures/colormap.png`) | CC0, **boleh di-commit** ke `public/models/characters/`. Kemas kini `THIRD_PARTY_NOTICES.md`. |
| `quaternius` | Fail tempatan `public/models/quaternius/*.glb` (sudah wujud, diabaikan git) | Hanya untuk perbandingan. Klipnya Mixamo, jadi **tidak boleh di-commit**. Jika pemilik memilihnya, laporkan apa yang perlu untuk sumber animasi CC0. |

**Kerja:**
1. Jadikan `character-style.ts` menyokong set watak (`asal` | `kenney` | `quaternius`): URL setiap peranan (kurier, penerima P/L), peta nama tulang (`RIG_BONES` kini andaikan Mixamo), skala supaya ketinggian ≈ 1.7 m mengikut faktor dunia Pelan 025, dan peta klip (`idle`, `walk`, `run`, `carry`, `carryWalk`, `ride`, serah).
   - **Kontrak 008** (`src/__contract__/008-model-kurier.test.ts:25`) mewajibkan setiap nilai `CHARACTER_URL` (dieksport melalui `CharacterGLB`) bermula `/models/mixamo/`. Kekalkan `CHARACTER_URL` sebagai set `asal`; letak set lain dalam peta berasingan (contohnya `CHARACTER_SETS`). Ujian `retargetClips`/`layeredClip` 008 juga mesti kekal lulus.
   - Kontrak 005-8 dan 013 mengunci label `NAIK MOTOR`/`TURUN MOTOR`; jangan ubah label (item C).
2. Klip yang tiada dalam set: guna klip terdekat dan **laporkan** (jadual set × klip: ada / ganti / tiada). Jangan reka klip baharu dalam item A.
3. Tukar set melalui `?watak=asal|kenney|quaternius` dan `__mks.setCharacterSet(id)`. Lalai kekal `asal` sehingga pemilik memilih.
4. Kekalkan kontrak 008 (laju tanah, gelinciran) bagi setiap set. Jika `CLIP_GROUND_SPEED` berbeza bagi set lain, ukur dengan `tools/measure-courier-ground-speed.mjs` dan simpan nilai per set.
5. **Tangkapan untuk pemilik** `.playwright-mcp/plan-031/watak-<sudut>.png`, grid 3 lajur berlabel (asal | kenney | quaternius), kamera dan cahaya sama:
   - `pintu-siang` (12:00, serah terima, kurier + penerima);
   - `pintu-malam` (20:30, bawah lampu jalan);
   - `jalan` (kurier berjalan memegang bungkusan, pandangan sisi);
   - `motor` (menunggang).
6. Laporkan `renderInfo()` adegan `alamat` bagi setiap set (desktop, Pixel 7).

## B — Pegangan bungkusan

1. **Sahkan masalah dahulu** pada set `asal`: urutan bingkai berdiri, berjalan, berlari anak dan serah terima. Ukur jarak permukaan kotak ke tulang tangan kiri/kanan dan ke badan (`Spine1`). Laporkan nilai.
2. **Pembetulan:** bungkusan dilekatkan pada titik tengah antara dua tulang tangan (bukan pada badan/akar), dengan orientasi mengikut lengan bawah. Saiz kotak/guni diskala supaya tangan berada di sisi kotak, bukan di dalamnya. Offset per set watak dalam `character-style.ts`.
3. Sasaran: tiada tembusan kotak ke badan; jarak permukaan kotak ke tapak tangan ≤ 3 cm dalam semua bingkai; kotak tidak bergetar lebih daripada 2 cm antara bingkai ketika berjalan lurus.
4. Berfungsi untuk set `asal` dan `kenney` (dan `quaternius` jika rangkanya serasi; jika tidak, laporkan).
5. Bukti: `.playwright-mcp/plan-031/pegang-<set>-<keadaan>.png` (jalur 6 bingkai) sebelum/selepas; ujian unit bagi fungsi kedudukan (input pose tulang → matriks kotak).

## C — Animasi naik dan turun motor

1. **Keadaan baharu** dalam mesin keadaan pemain: `mounting` dan `dismounting` (kira-kira 0.6–0.9 s setiap satu).
   - Naik: kurier berjalan ke sisi kiri skuter jika belum di situ (sehingga ~1 m), berpusing menghadap hadapan skuter, melangkah dan duduk, kemudian postur tunggang IK Pelan 021 diambil alih secara licin.
   - Turun: terbalik; kurier berdiri di sisi kiri skuter (`dismountPosition`).
   - Peralihan dibuat dengan campuran klip + interpolasi IK/kedudukan. Jika set watak tiada klip duduk/naik, guna interpolasi pose (berdiri → postur tunggang) dengan lengkung `easeInOut`. Jangan tukar postur dalam satu frame.
2. **Input:** semasa peralihan, gerakan dan E diabaikan; motor tidak bergerak. Kamera beralih secara licin antara mod jalan kaki dan mod motor.
3. **Kekalkan peraturan sedia ada:** turun hanya bila < 1 m/s (`canDismount`), syarat `canMount`, rekod parkir (`recordParking`) selepas turun selesai, dan pemain tidak tersekat dalam perlanggaran selepas turun.
4. Fungsi masa peralihan tulen (contoh `mountProgress(t)`) dengan ujian unit: tempoh, monotonik, akhir = postur tunggang/berdiri tepat.
5. **Bukti:** urutan 8 bingkai naik dan 8 bingkai turun, desktop (E) dan Pixel 7 (butang sentuh), `.playwright-mcp/plan-031/motor-naik-<profil>.png`, `motor-turun-<profil>.png`. E2E biasa `tests/e2e/naik-turun-motor.spec.ts`: berjalan (kekunci/joystick, bukan teleport) ke motor, naik, pandu sedikit, berhenti, turun; semak keadaan `mounting`→`riding`→`dismounting`→jalan kaki dan input diabaikan semasa peralihan.

## Gate akhir

- tsc; biome src/ (kod keluar 0); vitest (SEMUA);
- knip@6.44.1 tanpa baris baharu berbanding `729c6b3` (worktree sementara di luar repo, buang selepas itu);
- Playwright penuh, dua profil berasingan, `--workers=1`;
- bajet render (desktop ≤ 110, Pixel 7 ≤ 80) bagi setiap set watak.

Pastikan fail kontrak kekal LF (`git ls-files --eol`).

## Laporan akhir

- Hash setiap commit (A, B, C) dan fail yang diubah.
- Keputusan gate.
- Item yang tersekat.
- Jadual set × klip (A), `renderInfo` setiap set, ukuran pegangan sebelum/selepas (B), tempoh peralihan (C).
- Laluan semua tangkapan, yang sudah anda semak sendiri. Pemilik akan memilih set watak berdasarkan grid A.
