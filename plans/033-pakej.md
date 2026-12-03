# Pelan 033 — Pakej penuh: ekonomi skuter (bateri, cas, bengkel) + kemasan watak

Pelaksana: **C9, dari mula hingga akhir, tanpa berhenti di tengah.** Penyemak: Claude, **sekali di hujung**. Cawangan `c9/033-pakej` (dicabang daripada master selepas merge Pakej 032).

## Kenapa

Wang dikumpul tetapi tiada guna, dan skuter elektrik tidak pernah kehabisan bateri. Data kenderaan (`vehicles` dalam simpanan v1: `specs.cargoCapacity/cargoWeight/acceleration/fuelCapacity`, `fuel`) sudah wujud tetapi tidak digunakan. Pakej ini menghidupkannya **tanpa medan simpanan baharu**.

## Cara kerja (BACA)

- Buat **A → B → C** berturut-turut tanpa menunggu perancang. **SATU commit untuk seluruh pakej** di hujung, selepas gate penuh lulus (hook anda menyekat commit selagi kontrak gagal; kontrak 033 hanya lulus selepas A dan B).
- **Jangan berhenti** bila sesuatu tersekat: catat (fail:baris, dijangka/sebenar, apa yang dicuba), teruskan item lain.
- **STOP hanya jika:** perlu menyunting `src/__contract__/` atau `tests/contract/`; risiko simpanan pemain hilang/rosak; perlu muat turun aset.
- Ujian unit biasa boleh dikemas kini (senaraikan fail:baris, lama → baharu).
- Playwright: `--project=desktop-chrome --workers=1`, kemudian `--project=pixel-7 --workers=1`, **berturutan, satu pelayan dev**. Jangan jalankan dua profil serentak.
- Tangkapan dalam `.playwright-mcp/plan-033/` — **jangan commit**.
- UI ikut doktrin antislop (`CLAUDE.md`) dan gaya `.wh-panel` / HUD sedia ada.

Kontrak: `src/__contract__/033-ekonomi-skuter.test.ts` (modul tulen baharu `src/vehicles/scooter-economy.ts`).

## A — Bateri dan cas

1. **Modul `scooter-economy.ts`** (lihat kontrak):
   - `scooterOf(vehicles)` = kenderaan `type: "matic"` pertama yang `owned`.
   - `BATTERY_PER_KM` (julat penuh asas 10–30 km); `drainBattery(fuel, metres)`; `batterySpeedFactor(fuel, capacity)` (1 pada ≥ 20%, 0.3–0.5 pada 0%, monoton); `chargeCost(fuel, capacity)` (RM, dibundarkan ke sen; cas penuh asas RM3–RM8).
2. **Permainan:**
   - Jarak sebenar ditunggang (anjakan motor, bukan input) menyusutkan `fuel` skuter dalam `useGameStateStore` (kemas kini berkelompok, contohnya setiap 50 m atau bila turun motor; jangan `set` setiap frame).
   - Laju maksimum dan pecutan motor didarab `batterySpeedFactor`. Tambah parameter pilihan pada `stepMotor` (contohnya `opts?: { speedFactor?: number; accelFactor?: number }`) supaya kontrak 009 kekal lulus tanpa perubahan.
   - **HUD:** tolok bateri kecil (ikon + %) semasa menunggang; amaran `"Bateri lemah — cas di gudang"` sekali bila jatuh bawah 20%. `aria-label` pada tolok.
   - **Cas:** dalam panel gudang sedia ada, butang `"Cas bateri · RM x.xx"` (dilumpuhkan jika penuh atau wang tidak cukup). Bayar dengan `spendMoney`; bateri penuh serta-merta.
3. Autosave: bateri dan wang selepas cas mesti ada dalam simpanan terakhir (ikut corak `src/save/autosave.test.ts`).

## B — Bengkel upgrade

1. `SCOOTER_UPGRADES`: tiga jenis × 3 tahap — `kapasiti` (cargoCapacity + cargoWeight), `pecutan` (acceleration), `bateri` (fuelCapacity). Tahap dikira daripada spesifikasi (`upgradeLevel`), bukan medan baharu. Harga dicadangkan: kapasiti 120/250/450, pecutan 150/300/500, bateri 100/200/350 (wang permulaan RM500; serahan ≈ RM6). Laporkan harga akhir.
2. `applyScooterUpgrade(vehicle, kind)` → `{ ok: true, vehicle, price } | { ok: false, reason }`; tidak mengubah input.
3. **Permainan membaca skuter:**
   - had muatan gudang = `cargoLimitsOf(skuter)` (ganti `STARTER_CARGO` dalam `store/delivery.ts:load`; tahap 0 = nilai sama);
   - pecutan motor = `accelFactor` daripada `specs.acceleration` relatif kepada asas.
4. **UI:** tab/seksyen "Bengkel" dalam panel gudang: setiap upgrade dengan tahap (●●○), kesan dalam bahasa mudah (contohnya "Muatan 20 → 26 unit"), harga dan butang "Naik taraf" (dilumpuhkan bila wang tidak cukup atau tahap maksimum). Beli = `spendMoney` + kemas kini kenderaan dalam stor, sekali sahaja setiap klik.
5. Ujian komponen biasa untuk butang dilumpuhkan/aktif dan teks kesan.

## C — Kemasan watak (dari semakan Pakej 031/032)

1. **Buang set `kenney`** (pemilik memilih `quaternius`): model `public/models/characters/`, peta dalam `character-style.ts`, kredit `THIRD_PARTY_NOTICES.md`, laju tanah, dan rujukan dalam `tests/e2e/pilihan-watak.spec.ts` (ujian biasa; kemas kini). Kekalkan `asal` sebagai pilihan dev dengan fallback ke quaternius.
2. **Pixel 7: panel serah terima menutup badan watak.** Laraskan sudut/jarak kamera serah terima potret supaya kurier dan penerima kelihatan penuh di atas panel (kontrak 008/012 kamera serah terima mesti kekal lulus). Bukti tangkapan potret sebelum/selepas.
3. **Pendekatan ke motor:** `canMount` membenarkan sehingga 3 m, jadi kurier "meluncur" laju ke skuter dalam ~0.4 s. Hadkan laju pendekatan visual kepada ≤ 2.5 m/s dengan memulakan pendekatan dari kedudukan semasa dan membiarkan peralihan naik bermula selepas kurier tiba (jumlah masa boleh melebihi 0.9 s bila jauh; tempoh `MOTOR_TRANSITION_S` dalam kontrak 031 ialah fasa duduk sahaja). `isOnFoot()` dan pengabaian E kekal seperti kontrak 031. Jika ini memerlukan perubahan kontrak, catat dan langkau.

## Gate akhir (sebelum satu commit)

tsc; biome src/ (kod keluar 0); vitest SEMUA (termasuk kontrak 033); knip@6.44.1 tanpa baris baharu berbanding titik cabang; Playwright penuh dua profil berturutan; bajet render (desktop ≤ 110, Pixel 7 ≤ 80) dengan HUD bateri. E2E biasa baharu `tests/e2e/ekonomi-skuter.spec.ts`: tunggang hingga bateri turun (boleh set `fuel` rendah melalui `__mks` untuk menjimatkan masa, tetapi susutan mesti diuji dengan menunggang sebenar sekurang-kurangnya 100 m), cas di gudang, beli satu upgrade kapasiti, muat lebih paket daripada had lama, muat semula → bateri, tahap dan wang kekal.

## Laporan akhir

Hash commit, gate, harga dan nilai akhir, jadual julat bateri, laluan tangkapan (HUD bateri, panel cas, Bengkel desktop/potret/landskap, serah terima Pixel 7 sebelum/selepas, jalur pendekatan motor), dan apa-apa yang dilangkau.
