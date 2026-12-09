# Pelan 041d — Skala dunia: watak Mini, basikal Mini dan kereta pemain

**Status: DILULUSKAN (pemilik, 2026-12-09; cara basikal dipinda perancang, lihat di bawah).** Pakej kecil sebelum 042 (van).

Aduan pemilik selepas bermain (2026-12-09): "kenapa basikal jadi kecil sangat dan watak jadi macam besar gila?" Semasa semakan 041c, perancang turut menemui masalah skala yang sama pada kereta pemain.

| # | Isu | Punca disahkan (master b2c4a69) |
|---|---|---|
| 1 | Watak Mini nampak gergasi | `CHARACTER_SETS.mini.height = 1.75` (setinggi dewasa). Model Mini berkepala besar, jadi jisimnya nampak jauh lebih besar daripada kenderaan dan pintu. |
| 2 | Basikal Mini seperti mainan | `MINI_BICYCLE_SCALE = 0.55` seragam: jejari roda 0.18 m. Diameter roda / tinggi watak = 0.21 (Quaternius pada basikal penuh = 0.39). |
| 3 | Kereta pemain ~30% lebih kecil daripada trafik | `PlayerCar.tsx` memaparkan GLB Car Kit pada saiz asal (Hatchback 1.30 × 1.10 × 2.85 m). Trafik model yang sama dimuatkan kepada `trafficCarSize()` (1.75 × 1.45 × 4 m), dan badan fizik kereta ialah 4.4 × 1.8 m. |

## Pembetulan perancang pada cadangan asal

Cadangan dalam chat ialah "kecilkan watak, besarkan basikal secara seragam". Semasa menulis kontrak, perancang mendapati cara seragam itu sahaja **tidak cukup**:
- Kaki Mini hanya ~21% daripada tinggi badan (pinggul 0.176 / mercu 0.824 dalam GLB).
- Mengecilkan watak turut memendekkan kaki dengan nisbah yang sama. Jadi nisbah basikal-kepada-watak yang membolehkan kaki sampai ke pedal tidak berubah, berapa pun tinggi watak.

Oleh itu:
- Watak tetap dikecilkan, supaya sepadan dengan kereta, pintu dan kenderaan.
- Basikal Mini perlu **geometri sendiri**, bukan sekadar skala seragam. Roda lebih besar, tetapi pelana dan engkol lebih rendah, dan lengan engkol lebih pendek (gaya BMX/basikal budak). Dengan itu kaki pendek masih sampai ke pedal.

Matlamat pemilik kekal sama: watak tidak gergasi, basikal tidak seperti mainan, dan kaki di atas pedal.

## Kontrak (perancang; C9 tidak boleh menyunting)

`src/__contract__/041d-skala-dunia.test.ts` (unit):
- **Kereta:** modul tulen baharu `src/components/3d/player-car-fit.ts` dengan fungsi `playerCarFit(vehicleId)`, yang memulangkan `{ model, scale }`. Saiz GLB × `scale` mesti sama dengan `trafficCarSize(model)` (±3%), dan dekat dengan badan fizik 4.4 × 1.8 m. `PlayerCar.tsx` wajib memakai fungsi ini.
- **Watak:** `CHARACTER_SETS.mini.height` dalam julat 1.40–1.55 m.
- **Roda basikal Mini:** jejari 0.22–0.33 m, dan diameter / tinggi watak ≥ 0.28.
- **Pedal Mini:** sentiasa ≥ 0.04 m di atas tanah, dan lengan engkol ≥ 0.07 m.
- **Set lain tidak berubah:** basikal penuh (jejari 0.33, pelana 0.9) dan Quaternius 1.7 m.

`tests/contract/e2e/skala-mini.spec.ts` (desktop):
- Kurier Mini berjalan kaki setinggi 1.35–1.55 m dalam babak (`rigProportions()`).
- Semasa mengayuh basikal Mini, jarak tapak kaki ke pedal ≤ 0.06 m bagi setiap sampel, dan engkol benar-benar berputar.
- **API dev baharu:** `pedalGap()`. Takrif penuh ada dalam pengepala fail kontrak.

Semua kontrak sedia ada kekal hijau tanpa suntingan, termasuk `watak-mini-kadar.spec.ts` (nisbah pinggul/tinggi 0.17–0.27), `kereta-visual.spec.ts` dan 041b.

## Kerja C9 (cawangan `c9/041d-skala-dunia` dari master)

1. **Kereta pemain:**
   - Tulis `player-car-fit.ts`. Pindahkan pemetaan id → model dari `PlayerCar.tsx` ke modul ini.
   - Skala badan dan roda ikut `playerCarFit()`. Kotak parsel dan jalur di bumbung mesti duduk di atas bumbung yang telah berskala (tidak tenggelam, tidak terapung).
   - Putaran roda ikut jejari selepas skala.
   - Semak kamera kereta (`CAR_CAMERA_DISTANCE`) dan titik keluar pintu dengan kereta yang lebih panjang. `kereta-visual.spec.ts` mesti kekal hijau.
   - Isu kecil dari semakan 041c:
     - Roda depan bergoyang bila belok sambil berputar: guna urutan Euler `YXZ` (stereng dahulu, kemudian putaran).
     - Buang `playerState.getCameraSpeed()` yang tidak dipakai.
2. **Watak Mini:** `height` dalam julat 1.40–1.55 (cadangan 1.45). Ini turut menjejaskan penerima Mini. Semak semula:
   - genggaman parsel (`miniParcelGrip`, kontrak sedia ada);
   - kamera serah terima;
   - `MINI_SEAT_DROP` motor/skuter: kaki di lantai skuter, tidak tenggelam atau terapung;
   - kurier dalam kereta tidak menembusi bumbung.
3. **Basikal Mini:**
   - Gantikan `MINI_BICYCLE_SET` seragam dengan geometri Mini sendiri: roda ≥ 0.22 m, pelana dan engkol rendah, lengan engkol pendek.
   - `buildBicycle()` mesti membina dari medan set (`radius`, `seat`, `crank`, `crankArm`, `grip`, `front`/`rear`), bukan hanya dari `scale`.
   - Namakan objek pedal supaya `pedalGap()` boleh mengukurnya.
   - Jangan longgarkan IK. Kaki mesti benar-benar sampai ke pedal.
   - `riderOffsetFor`/`seatYFor` mesti konsisten dengan pelana baharu.
   - Basikal penuh (Quaternius) tidak berubah.
4. **API dev `pedalGap()`** dalam `src/dev/test-api.ts`, di bawah `import.meta.env.DEV`, ikut takrif dalam kontrak.
5. **Dokumen:** kemas kini `CHANGELOG.md`, `DEVELOPMENT_STATUS.md` dan `plans/HALA-TUJU.md` (041d → Siap).

## Gate

1. `npm run typecheck`
2. `npx biome check src/`
3. `npm test`
4. `knip@6.44.1`, tiada dapatan baharu
5. Suite e2e penuh desktop-chrome, kemudian pixel-7, dengan `--workers=1` dan **satu pelayan dev sahaja**: `0 failed`
6. Binaan Pages (`VITE_BASE_PATH=/misi-kurir-simulator/`) dan `produksi.spec.ts`
7. Tangkapan dalam `.playwright-mcp/plan-041d/` (tidak di-commit). Ukur kedudukan objek dengan DIAG koordinat, jangan bergantung pada model penglihatan sahaja:
   - Mini mengayuh basikal: sisi dan belakang, termasuk satu bingkai pedal di bawah
   - Mini berdiri di sebelah kereta pemain dan sebuah kereta trafik
   - kereta pemain di sebelah kereta trafik model sama (saiz mesti sama)
   - Mini menunggang skuter
   - serah terima parsel kepada penerima Mini

Commit ikut bahagian. Jangan merge, push atau sunting kontrak. Jangan mula 042.
