# Pelan 041c — Kereta pemain kemas, kamera laju dan ujian kereta stabil

**Status: DICADANGKAN (perancang, 2026-12-09) — menunggu kelulusan pemilik.** Pakej kecil sebelum 042 (van).

Perancang menemui isu ini semasa menyemak tangkapan 041b, dan ia sepadan dengan aduan pemilik bahawa kereta "kotak".

| # | Isu | Punca disahkan |
|---|---|---|
| 1 | Kereta pemain nampak seperti blok oren | `PlayerCar.tsx` `mergeBody()` membuang tekstur atlas Car Kit dan memakai satu `meshStandardMaterial color={ACCENT}`, jadi tingkap, lampu dan bampar hilang. |
| 2 | Kereta pemain tiada roda | Nod `wheel-*` dirujuk oleh `WheelRef` tetapi `scene` GLB tidak pernah dipaparkan, jadi roda tidak dilukis. |
| 3 | Kamera tertinggal jauh semasa laju | Tangkapan `mini-kereta-jalan.png` (73 km/j): kereta kira-kira 40 m di hadapan kamera. |
| 4 | Ujian lawan arus boleh dilangkau senyap | `test.skip(before === null, …)` dalam e2e 041b A apabila tiada kereta NPC sesuai semasa boot. |
| 5 | G3 kereta tidak tetap pada pixel-7 dalam suite penuh | `motorSpeed` 3.0 < 20 sekali, lulus 2/2 bila diulang. Kemungkinan kereta NPC masuk semula ke lorong selepas `clearLane()`. |

## Kontrak (perancang; C9 tidak boleh menyunting)

`tests/contract/e2e/kereta-visual.spec.ts` (desktop):
- **Kereta pemain:** `playerCarInfo().visibleWheels === 4`, dan `bodyTextured === true` (atlas Car Kit asal dipakai).
- **Kamera:** pada ≥ 15 m/s, jarak mendatar kamera ke kereta mesti ≤ 16 m bagi lima sampel.
- **API dev baharu** (dalam `src/dev/test-api.ts`, di bawah `import.meta.env.DEV`): `playerCarInfo()` dan `cameraInfo()`. Takrif penuh ada dalam pengepala fail kontrak.

Semua kontrak lain, termasuk 041 dan 041b, kekal hijau tanpa suntingan.

## Kerja C9 (cawangan `c9/041c-kereta-kemas` dari master)

1. **Badan kereta:** kekalkan bahan dan tekstur asal GLB Car Kit, sama seperti kereta trafik. Identiti kurier datang dari kotak parsel di bumbung dan satu jalur/pelekat amber, bukan cat seluruh badan. Kekalkan bajet draw call: badan ≤ 2 draw call, roda ≤ 1 (instancing atau cantum). Bajet render desktop ≤ 110 dan Pixel 7 ≤ 80 kekal.
2. **Roda:** empat roda dipaparkan pada kedudukan GLB, berputar ikut laju. Roda hadapan berbelok ikut stereng.
3. **Kamera:** baiki pengekoran kamera supaya tidak tertinggal pada laju kereta (sehingga 28 m/s, Sedan) dan motor (30 m/s). Contohnya: pelinciran ikut laju, atau sasaran kamera dikira dari kedudukan semasa, bukan kedudukan lalu. Tiada gegaran pada laju rendah. Kontrak kamera sedia ada (serah terima, perlanggaran kamera, 037) kekal hijau.
4. **Ujian lawan arus:**
   - Buang `test.skip` bersyarat.
   - Letakkan kereta NPC secara deterministik melalui API dev (contoh `spawnTraffic({ roadAxis, roadValue, direction, z })`) supaya ujian sentiasa berjalan.
   - Assertion kekal: kereta berhenti dan `z` tidak mengundur.
5. **G3 stabil:**
   - Cari punca kegagalan tidak tetap itu (log kedudukan NPC dan pemain semasa gagal).
   - Pastikan `clearLane()` menghalang kereta NPC kembali ke lorong ujian sepanjang ujian, atau letakkan laluan ujian di lorong bebas.
   - Jangan longgarkan ambang 80% topSpeed.
   - Bukti: `--repeat-each=5` pada pixel-7 dengan 5/5 lulus.
6. **Dokumen:** kemas kini `CHANGELOG.md`, `DEVELOPMENT_STATUS.md` dan `plans/HALA-TUJU.md` (041c → Siap).

## Gate

1. `npm run typecheck`
2. `npx biome check src/`
3. `npm test`
4. `knip@6.44.1`, tiada dapatan baharu
5. Suite e2e penuh desktop-chrome, kemudian pixel-7, dengan `--workers=1` dan **satu pelayan dev sahaja**: `0 failed`
6. Binaan Pages dan `produksi.spec.ts`
7. Tangkapan dalam `.playwright-mcp/plan-041c/` (tidak di-commit):
   - kereta pemain sisi, tiga suku dan belakang, siang dan malam
   - memandu 20+ m/s dengan kereta kelihatan dekat
   - motor 25+ m/s
   - kereta pemain di sebelah kereta trafik

Commit ikut bahagian. Jangan merge, push atau sunting kontrak. Jangan mula 042.
