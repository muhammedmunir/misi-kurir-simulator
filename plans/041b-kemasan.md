# Pelan 041b — Kemasan maklum balas pemilik

**Status: DILULUSKAN (pemilik, 2026-12-07).** 042 (van) ditangguh sehingga pakej ini siap.

Pemilik bermain selepas 041 dan melaporkan:

1. Watak Kenney nampak pelik: badan kecil, kaki panjang.
2. Tiang lampu dan lampu isyarat nampak serabut.
3. Motor dan kereta nampak terlalu bersegi.
4. Bila pemain melawan arus dan dekat dengan kereta di hadapan, kereta itu mengundur.

Ditambah perancang: laporan 041 mencatat `12 failed` dalam suite e2e penuh, dan mendakwa ia "pre-existing". Suite merah tidak boleh dibiarkan. Pakej ini mesti mengembalikannya kepada hijau.

## Punca (disahkan oleh perancang)

| # | Punca | Fail |
|---|---|---|
| 1 | `buildMiniCourierRig()` mengagihkan semula tinggi. Pinggul diangkat dari y 0.176 ke 0.40, jadi nisbah pinggul/tinggi menjadi 0.49 (asal 0.21). Ini dibuat supaya kaki sampai pedal dan lantai motor. | `src/components/3d/mini-courier-rig.ts` (`redistribute`, `newHip`, `newHeadBase`) |
| 2 | Tiang elektrik di `x = road + 6.7, z = line + 30`. Lampu jalan di `x = line + 5.4, z = k·40 + 30`. Jaraknya ≈ 1.3 m, jadi lengan lampu bersilang dengan palang dan kabel tiang. Lampu isyarat dan papan tanda di penjuru simpang menambah himpitan. | `city-blocks.ts` `streetProps()`, `road-tiles.ts` `streetLamps()`, `power-lines.ts` |
| 3 | Motor ialah geometri prosedur 038, dibina daripada kotak (`scooter-geometry.ts`). Kereta pemain menggunakan Kenney Car Kit (sengaja bersegi, sepadan dengan dunia). | `scooter-geometry.ts`, `bicycle-geometry.ts` (rujukan gaya yang baik) |
| 4 | `free = ahead − FOLLOW_GAP` menjadi negatif bila pemain atau kereta hadapan < 7 m. `displacement = Math.min(displacement, free)` lalu menjadi negatif, jadi kereta bergerak ke belakang. | `src/lib/npc-traffic.ts` `updateNPCTraffic()` |

## Kontrak (ditulis perancang; C9 tidak boleh menyunting)

- `src/__contract__/041b-kemasan.test.ts`:
  - **A.** Trafik tidak pernah mengundur. Diuji dengan pemain 0.5–6.5 m di hadapan pada dua arah, pemain mendekat dari 20 m ke 1 m, dan dua kereta terlalu rapat. Kereta mesti bergerak semula selepas pemain pergi.
  - **B.** Tiang elektrik mesti ≥ 4 m dari lampu jalan, lampu isyarat dan papan tanda. Lampu isyarat dan papan tanda mesti ≥ 3 m dari lampu jalan. Tiang elektrik mesti ≥ 12 m antara satu sama lain. Ketiga-tiga set mesti masih wujud.
- `tests/contract/e2e/watak-mini-kadar.spec.ts`: dalam babak sebenar, nisbah pinggul/tinggi setiap rangka Mini (kurier dan penerima yang dipaparkan) mesti dalam julat 0.17–0.27. Untuk itu, tambah API dev `__mks.rigProportions(): { name: string; hip: number; top: number; riding: boolean }[]`.
  - `name`: `"courier"`, `"receiverF"` atau `"receiverM"`.
  - `hip`: tinggi purata tulang `leg-left`/`leg-right` dari tapak kaki.
  - `top`: tinggi kotak sempadan mesh dari tapak kaki.
  - Ukur pada pose rehat (bind pose), dalam ruang dunia.
  - Diletak dalam `src/dev/test-api.ts` sahaja, di bawah `import.meta.env.DEV`.
- Kontrak sedia ada (005-11b lampu, 007, 008, 021, 026, 032, 037 dan lain-lain) mesti kekal hijau tanpa suntingan. Jika satu kontrak lama bercanggah dengan 041b, berhenti dan laporkan. Jangan longgarkan mana-mana kontrak.

## Kerja C9 (satu cawangan `c9/041b-kemasan` dari master)

### A — Trafik tidak mengundur
- Hadkan anjakan kepada ≥ 0, dan laju sasaran kepada 0 apabila `free ≤ 0`.
- Kereta yang sudah terlalu dekat berhenti dan menunggu. Ia tidak mengundur dan tidak melompat ke hadapan.
- Ujian biasa tambahan: pemain berdiri di tengah lorong selama 10 s. Kereta tidak menembusi pemain dan tidak mengundur. Selepas pemain beredar, kereta bergerak semula.

### B — Perabot jalan tidak berhimpit
- Alihkan tiang elektrik supaya jaraknya mematuhi kontrak B. Contoh: lampu di satu sisi jalan dan tiang elektrik di sisi bertentangan, atau anjakan z yang berbeza.
- Kabel mesti kekal bersambung antara tiang berjiran dan tidak melintasi bangunan.
- Lampu isyarat dan papan tanda nama jalan tidak bertindih dengan lengan lampu.
- Kontrak 023 masih terpakai: ≥ 30 tiang elektrik, setiap tiang 6–9 m dari jalan terdekat, dan lampu isyarat di ≥ 4 simpang. Perancang sudah semak bahawa tiang di sisi jalan bertentangan dengan lampu (contoh: `road − 6.7`) memenuhi 023 dan 041b serentak.
- Jangan ubah kedudukan lampu yang dikunci oleh kontrak 005-11b/037 (lampu ≤ 166, liputan lingkar). Ubah tiang elektrik dahulu.
- Kekalkan bajet render: desktop ≤ 110, Pixel 7 ≤ 80.
- Tangkapan sebelum/selepas: jalan pada paras mata, penjuru simpang dari dekat, dan pandangan udara satu simpang.

### C — Watak Mini berkadar asal
- Buang agihan semula tinggi (`redistribute`) daripada `mini-courier-rig.ts`. Bentuk badan, kaki dan kepala mesti sama seperti GLB asal. Tambahan tulang siku/lutut untuk IK boleh dikekalkan jika tidak mengubah bentuk rehat.
- Sesuaikan sasaran tunggang mengikut set watak, bukan watak mengikut kenderaan:
  - Mini: kedudukan pelana, pedal, lantai kaki dan pemegang dikira untuk kaki pendek. Contohnya, offset duduk lebih rendah atau kaki boleh tergantung pada motor tanpa menyentuh lantai.
  - Quaternius kekal seperti sekarang.
  - Kontrak 021 (`riderTargets`) tidak boleh berubah. Jika perlu, tambah fungsi baharu seperti `miniRiderTargets()`.
- Kaki tidak menembusi badan kenderaan atau tanah, dan tangan sampai ke pemegang. Jika kayuhan basikal penuh mustahil dengan kaki asal Mini, laporkan pilihan seperti basikal kecil atau pose kaki pendek dengan tangkapan, dan berhenti untuk kelulusan pemilik. Jangan regangkan watak semula.
- Laju langkah (`SET_GROUND_SPEED` Mini) diukur semula selepas kaki kembali pendek. Tiada kaki meluncur, dan kontrak 026 kekal hijau.

> **Diumumkan C9 (2026-12-08) — kayuhan basikal Mini MUSTAHIL dengan kaki GLB asal.** Diukur dalam babak sebenar (probe Chromium): pada paras duduk semasa (`MINI_SEAT_DROP = 0.36`, paras pinggul 0.605 m), kaki Mini lurus sepenuhnya (`hipToFoot = 0.384 m = upperLeg 0.187 + lowerLeg 0.197`, iaitu jangkauan IK maksimum) dan hujung kasut masih **0.188 m** dari sasaran pedal (`footToTarget`). `solveTwoBoneIK` mengklamp sasaran ke jangkauan, jadi kaki tidak boleh lebih jauh. Kiraan analitik (`probe-geom`): pada paras duduk ini jarak pinggul→pedal mencecah **0.505 m** pada crank 303° (vs jangkauan 0.384 m). Untuk kayuhan penuh, pelana Mini perlu turun **0.5295 m** (paras duduk 0.370 m, pinggul 0.435 m) — jauh lebih rendah daripada paras duduk skuter Mini (0.565 m) dan akan nampak tidak semula jadi. Tangkapan: `.playwright-mcp/plan-041b/mini-basikal-duduk.png` dan `mini-basikal-sisi.png` (kasut kelihatan hampir pedal tetapi 0.185 m jauh pada saat tangkapan). **Menunggu keputusan pemilik** sama ada: (a) basikal lebih kecil untuk Mini sahaja (turunkan `BICYCLE_SEAT`/crank), (b) pose kaki pendek/tergantung tanpa kayuh penuh, atau (c) terima kasut tergantung sedikit dari pedal. Kontrak 021 (`riderTargets`) dan 026 tidak berubah; e2e `watak-mini-kadar.spec.ts` LULUS (nisbah 0.212).

### D — Motor lebih halus (gaya Kenney, tanpa aset baharu)
- Bina semula `scooter-geometry.ts` dengan bentuk bulat dan bersudut lembut seperti `bicycle-geometry.ts`:
  - Tayar silinder/torus ≥ 16 segmen dengan rim.
  - Fender melengkung.
  - Tempat duduk dan badan bertirus atau berbevel.
  - Lampu bulat.
- Kekalkan satu draw call bagi casis dan satu bagi stereng (vertex colors), titik pivot stereng `RIDER_STEER_PIVOT_Z`, dan ukuran pelana/pemegang yang dipakai oleh IK.
- Elektrik dan petrol masih dibezakan (tangki dan ekzos).
- Kereta tidak diubah dalam pakej ini kerana gaya Car Kit sepadan dengan bangunan. Pemilik akan menilai semula dari tangkapan.
- Tangkapan motor: sisi, tiga suku dan semasa ditunggang Mini. Sertakan juga perbandingan dengan motor 038.

### E — Suite e2e penuh hijau
- Jalankan suite penuh pada desktop-chrome, kemudian pixel-7 (`--workers=1`, satu pelayan dev).
- Bagi setiap ujian yang gagal, cari punca sebenar dan baiki kod.
- Jika ujian e2e biasa (bukan kontrak) sudah lapuk berbanding tingkah laku yang diluluskan (contoh: label, watak lalai Mini), kemas kini ujian itu. Rekod sebab bagi setiap satu dalam laporan.
- Jangan `test.skip` baharu dan jangan longgarkan assertion.
- Sasaran: `0 failed` pada kedua-dua profil, kecuali `produksi.spec.ts` yang memerlukan pratonton Pages (jalankan secara berasingan terhadap preview `VITE_BASE_PATH=/misi-kurir-simulator/`).

### F — Dokumen
- Kemas kini `CHANGELOG.md`, `DEVELOPMENT_STATUS.md` dan `plans/HALA-TUJU.md` (041b → Siap).

## Gate

1. `npm run typecheck`
2. `npx biome check src/`
3. `npm test`, termasuk 041b dan semua kontrak hijau
4. `npx -y knip@6.44.1`, tiada dapatan baharu berbanding master
5. Playwright suite penuh desktop-chrome kemudian pixel-7 (`--workers=1`): `0 failed`
6. Binaan dengan `VITE_BASE_PATH=/misi-kurir-simulator/` dan `produksi.spec.ts` terhadap preview itu
7. Tangkapan dalam `.playwright-mcp/plan-041b/` (tidak di-commit):
   - kurier Mini berdiri, berjalan dan membawa parsel (depan dan sisi)
   - kurier Mini menunggang basikal, motor dan kereta
   - simpang sebelum/selepas
   - motor baharu
   - kereta NPC berhenti di hadapan pemain yang melawan arus, dengan nilai `z` sebelum/selepas 3 s

Commit mengikut bahagian (A–F) pada `c9/041b-kemasan`. Jangan merge dan jangan push. Jangan sunting `src/__contract__/` atau `tests/contract/`. Jangan mula 042.
