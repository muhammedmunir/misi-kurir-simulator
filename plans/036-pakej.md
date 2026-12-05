# Pelan 036 — Pakej penuh: kenderaan (basikal, motosikal petrol & elektrik, isi minyak/cas)

**Status: DONE (2026-12-05).** Cawangan `c9/036-pakej` (garis dasar `02db9d1`). Menunggu semakan perancang.

Gate akhir lulus: TypeScript, Biome `src/`, Vitest (`717 passed`), dan Knip `6.44.1` tanpa penemuan baharu. Playwright berturutan dengan satu worker: desktop `21 passed (10.2m)`, `7 skipped`; Pixel 7 `25 passed (11.5m)`, `3 skipped`; `Desktop=0 Pixel=0`. Panel serah terima dengan paket dimuat mencatat maksimum 93 / 55 draw call (desktop / Pixel 7). Dalam adegan yang sama, menyembunyikan dan memaparkan basikal memberikan 63 → 67 / 45 → 49 draw call. Pose kedua-dua rig disemak dari sisi dan tiga suku ketika naik, pegun, lurus, membelok kiri/kanan dan turun. Tangkapan disimpan setempat, bukan dalam commit.

## Kenapa

Pemain kini bermula dengan skuter elektrik dan tiada kenderaan lain untuk dikejar. Pemilik mahu satu laluan kemajuan: **mula dengan basikal**, kemudian beli motosikal **petrol** atau **elektrik** daripada tahap asas hingga prestasi tinggi. Setiap pilihan berbeza dari segi harga, kos sekilometer, jarak setangki dan muatan. Kereta ialah pakej berasingan (037). Pakej ini menyediakan asas yang akan digunakan kereta: katalog, pemilikan, kenderaan aktif dan pertukaran kenderaan.

## Cara kerja (BACA)

- Buat **A → F** berturut-turut tanpa menunggu perancang. **SATU commit untuk seluruh pakej** selepas gate penuh lulus. Hook gate menyekat commit selagi kontrak 036 gagal.
- **Jangan berhenti** bila tersekat. Catat masalah dengan format: fail:baris, dijangka/sebenar, apa yang sudah dicuba. Kemudian teruskan item lain.
- **STOP hanya jika:**
  - perlu menyunting `src/__contract__/` atau `tests/contract/`;
  - ada risiko simpanan pemain hilang atau rosak;
  - perlu memuat turun aset.
- **Tiada aset baharu dimuat turun.** Basikal dibina secara prosedur. Motosikal petrol menggunakan semula GLB skuter dengan cat dan bahagian tambahan. Model baharu ditangguhkan ke pakej visual.
- Ujian unit biasa boleh dikemas kini. Senaraikan setiap perubahan dengan format fail:baris, lama → baharu.
- Kemas kini `DEVELOPMENT_STATUS.md` dan `CHANGELOG.md` dalam commit yang sama.
- Playwright: desktop dahulu, kemudian Pixel 7, **berturutan**, dengan `--workers=1` dan satu pelayan dev. Simpan tangkapan dalam `.playwright-mcp/plan-036/` dan **jangan commit** tangkapan itu.
- Ujian e2e yang perlu mengubah keadaan stor mesti melalui `window.__mks`. Jangan `import("/src/...")` terus, kerana cara itu gagal pada 034/035.
- UI ikut doktrin antislop (`CLAUDE.md`) dan gaya `.wh-panel` sedia ada. Teks BM, pendek.

**Kontrak:** `src/__contract__/036-kenderaan.test.ts`. Kontrak 033 dipinda oleh perancang: skuter dalam `DEFAULT_VEHICLES` tidak lagi semestinya dimiliki. Modul tulen baharu:
- `src/vehicles/catalog.ts`
- `src/vehicles/energy.ts`
- `src/vehicles/garage.ts`

## A — Katalog dan tenaga (logik tulen)

1. Buat `catalog.ts` yang mengandungi:
   - `VehicleModel { id, name, energy: "manusia" | "petrol" | "elektrik", tier, price, topSpeed (m/s), accel (0–1, skala sama dengan SCOOTER_BASE_ACCEL), capacity (L atau unit bateri), perKm, cargo: { maxVolume, maxWeight } }`
   - `VEHICLE_CATALOG`
   - `STARTER_VEHICLE_ID`
   - `PETROL_PRICE_PER_L`
   - `modelOf(id)`

   Nilai yang dicadangkan (boleh dilaraskan selagi kontrak lulus):

   | id | Nama | Tenaga | Tahap | Harga | topSpeed | accel | Tangki/bateri | perKm | Muatan L/kg |
   |---|---|---|---|---|---|---|---|---|---|
   | `basikal` | Basikal | manusia | 0 | RM0 | 6.5 | 0.35 | — | 0 | 12 / 10 |
   | `gen-2-matic` | E-Skuter Gen-2 | elektrik | 1 | RM650 | 25 | 0.6 | 5 | 0.25 | 20 / 15 |
   | `e-moto-pantas` | E-Moto Pantas | elektrik | 2 | RM1,500 | 26 | 0.75 | 8 | 0.30 | 28 / 22 |
   | `e-moto-prestasi` | E-Moto Prestasi | elektrik | 3 | RM3,600 | 29 | 0.9 | 11 | 0.35 | 36 / 28 |
   | `kapcai-110` | Kapcai 110 | petrol | 1 | RM800 | 24 | 0.6 | 4 L | 0.15 L | 22 / 18 |
   | `motor-150` | Motor 150 | petrol | 2 | RM1,800 | 27 | 0.75 | 7 L | 0.18 L | 30 / 24 |
   | `sport-250` | Sport 250 | petrol | 3 | RM4,000 | 30 | 0.9 | 10 L | 0.22 L | 38 / 30 |

   Petrol berharga RM2.05 seliter. Dengan nilai ini, elektrik lebih murah sekilometer, manakala petrol pergi lebih jauh setangki penuh. Inilah pertukaran yang dikunci oleh kontrak.

2. Buat `energy.ts` dengan fungsi berikut:
   - `consumeEnergy(model, fuel, metres)`
   - `refillCost(model, fuel, capacity)`
   - `rangeKm(model, fuel)`
   - `energySpeedFactor(model, fuel, capacity)`

   Peraturan setiap jenis tenaga:
   - **Elektrik** memanggil fungsi Pelan 033 (`drainBattery`, `chargeCost`, `batterySpeedFactor`), jadi tiada perubahan untuk pemain sedia ada.
   - **Petrol** berjalan pada laju penuh selagi ada minyak. Bila tangki kosong, motor hanya boleh "ditolak" pada laju ≤ 1.6 m/s, supaya pemain tidak terperangkap.
   - **Basikal** tidak menggunakan tenaga.

## B — Garaj, simpanan dan kenderaan aktif

1. Buat `garage.ts` dengan fungsi `newGameVehicles()`, `migrateVehicles(vehicles, activeVehicleId?)`, `buyVehicle(vehicles, money, id)` dan `canSwitchVehicle(vehicles, id, { atWarehouse, cargo })`.
   - Rekod `Vehicle` menggunakan `id` = id model.
   - `specs.fuelCapacity`, `specs.cargoCapacity` dan `specs.cargoWeight` dipindahkan daripada model semasa kenderaan dibeli.
   - Upgrade Bengkel kekal pada rekod `gen-2-matic`.
2. Tambah `activeVehicleId` dalam `gamestate`.
   - `createNewGame` dan `resetGame` menggunakan `newGameVehicles()`.
   - Tindakan stor yang diperlukan: `buyVehicle(id)`, `switchVehicle(id)`, dan `refillActive()` untuk mengecas atau mengisi minyak kenderaan aktif.
3. Semua tempat yang menggunakan `scooterOf(...)` untuk kenderaan pemain ditukar kepada kenderaan aktif:
   - `cargoLimitsOf` (muatan gudang)
   - penggunaan tenaga dalam `PlayerController`
   - HUD
   - `test-api`

   Bengkel upgrade hanya muncul bila kenderaan aktif ialah `gen-2-matic`.
4. **Simpanan:**
   - Tambah medan PILIHAN `activeVehicleId?: string`. `SAVE_VERSION` kekal 1.
   - `loadSaved` menjalankan `migrateVehicles(save.vehicles, save.activeVehicleId)`. Dengan itu, simpanan lama yang memiliki skuter **kekal memiliki skuter** (bersama upgrade dan baki bateri), mendapat basikal, dan skuter menjadi kenderaan aktif.
   - Entri lama di luar katalog (`bebek-classic`, `kargo-up`, `pickup-doble-kabin`, `van-combi`) dibuang. Entri ini tidak pernah boleh digunakan dan berharga RM0.
   - `activeVehicleId` yang rosak tidak boleh menolak seluruh simpanan. Ia jatuh balik kepada nilai yang dipilih oleh `migrateVehicles`.
   - Ujian regresi wajib:
     - fixture v1 lama dimuat tanpa ralat;
     - pemilikan dan upgrade kekal;
     - simpan → muat semula → kenderaan aktif sama;
     - tiada id pendua.
5. **Tukar kenderaan:**
   - Hanya dibenarkan di gudang (zon pickup), tanpa paket dalam kenderaan atau di tangan, dan bukan semasa naik atau turun.
   - Kenderaan aktif dipaparkan di tempat letak gudang (`MOTOR_START`).
   - Kenderaan lain tidak dipaparkan di dunia, kerana bajet render.

## C — Pengedar dan pam

1. Tambah tab **"Pengedar"** dalam panel gudang (bersebelahan Bengkel).
   - Senarai disusun mengikut tenaga, kemudian tahap.
   - Setiap kad menunjukkan harga, laju maksimum (km/j), jarak penuh (km), kos sekilometer, dan muatan L/kg.
   - Butang: **Beli** (dinyahdaya jika wang tidak cukup; sebutkan kekurangannya), **Guna** (untuk kenderaan dimiliki yang bukan aktif), dan label **"Sedang digunakan"**.
   - Sebab penolakan daripada `canSwitchVehicle` dipaparkan sebagai teks (`role="status"`), bukan butang yang hilang tanpa penjelasan.
2. **Stesen minyak:**
   - Buat satu stesen di bandar, pada lot berhampiran jalan utama dan berlainan daripada lot alamat.
   - Data stesen disimpan dalam `FUEL_STATIONS` yang berasingan, **bukan** dalam `DELIVERY_ZONES`, kerana kontrak 005 S2 mengunci senarai zon.
   - Gunakan model prosedur ringkas: bumbung dan dua pam.
   - Pemain berjalan kaki ke pam dan menekan E. Panel "Isi minyak / Cas" memaparkan kos dan baki wang.
   - Kenderaan aktif mesti diparkir dalam radius stesen. Jika tidak, paparkan "Bawa kenderaan ke pam".
   - Jika wang tidak cukup untuk tangki penuh, isi sebanyak yang mampu dibayar (bundarkan ke sen).
   - Cas elektrik di Bengkel gudang kekal. Stesen boleh mengisi minyak dan mengecas.
3. Minimap dan penunjuk arah: tambah ikon stesen. Penunjuk HUD menuding ke stesen bila tenaga < 15% dan pemain tiada tugasan aktif.

## D — Fizik, HUD dan label

1. `stepMotor` menerima `speedFactor = (topSpeed / MOTOR_PHYS.maxSpeed) × energySpeedFactor` dan `accelFactor = specs.acceleration / SCOOTER_BASE_ACCEL`. Untuk `gen-2-matic`, rasa memandu mesti sama seperti sekarang; kontrak 009 dan 033 mesti terus lulus.
2. HUD menyesuaikan paparan tenaga dengan kenderaan aktif:
   - elektrik: bateri % (sedia ada);
   - petrol: tolok minyak dengan liter dan %;
   - basikal: tiada tolok tenaga.

   Setiap tolok menggunakan `<meter>` dengan label yang boleh dibaca oleh pembaca skrin.
3. Label mengikut kenderaan:
   - "NAIK/TURUN BASIKAL" untuk basikal, "NAIK/TURUN MOTOR" untuk motor;
   - petunjuk HUD juga mengikut kenderaan;
   - mesej `interact` di alamat untuk basikal ialah "Turun dari basikal dahulu", melalui medan ctx baharu yang pilihan.

   Panggilan tanpa ctx kenderaan mesti kekal "Turun dari motor dahulu", kerana kontrak 005-5 menguncinya.
4. Bunyi enjin (jika ada) tidak dimainkan untuk basikal dan elektrik.

## E — Basikal: model dan pose

1. **Model prosedur rendah poligon:**
   - roda dengan jejari, rangka, hendal, tempat duduk, engkol dan pedal, serta bakul atau rak belakang untuk paket;
   - skala sebenar: roda Ø ≈ 0.66 m, tempat duduk ≈ 0.95 m;
   - geometri statik dicantum (merge) supaya penambahan ≤ 4 draw call.

   Bajet render kekal: desktop ≤ 110, Pixel 7 ≤ 80.
2. **Animasi basikal:**
   - roda berputar ikut laju;
   - engkol berputar ikut laju roda, dengan nisbah gear tetap;
   - basikal condong ketika membelok (gunakan `lean` sedia ada).
3. **Pose penunggang** (Quaternius dan Mixamo):
   - pinggul pada tempat duduk;
   - tangan pada hendal;
   - **kaki mengikut pedal**: IK dua tulang dengan sasaran pada bulatan engkol, bertentangan 180°;
   - badan condong ke hadapan sedikit;
   - naik/turun menggunakan semula peralihan Pelan 031, dengan sisi dan tinggi basikal.

   Bukti yang diperlukan: rakaman pegun, lurus, belok kiri/kanan, naik dan turun, dari sisi dan sudut tiga suku, sama seperti format rakaman 035.
4. **Motosikal petrol:**
   - gunakan semula GLB skuter, dengan cat berbeza bagi setiap model;
   - tambah ekzos dan tangki prosedur ringkas supaya berbeza daripada elektrik;
   - pose penunggang Pelan 035 kekal.

   E-Moto Pantas dan E-Moto Prestasi juga menggunakan GLB skuter dengan cat berbeza.

## F — E2E

Buat `tests/e2e/kenderaan.spec.ts` dan jalankan pada kedua-dua profil. Gunakan input sebenar untuk berjalan, menunggang dan menekan E. Teleport hanya untuk menjimatkan perjalanan jauh.

1. **Permainan baharu:**
   - kenderaan di gudang ialah basikal;
   - HUD tiada tolok tenaga;
   - muatan gudang dihadkan kepada muatan basikal;
   - tunggang basikal hingga laju menghampiri `topSpeed`, kemudian turun.
2. **Beli dan tukar:**
   - set wang melalui `__mks`, beli Kapcai 110 dan pastikan wang ditolak tepat;
   - tekan **Guna**, dan kenderaan di gudang bertukar;
   - cuba tukar dengan paket dalam kenderaan → ditolak, dengan mesej.
3. **Minyak:**
   - kosongkan tangki melalui `__mks`, dan laju maksimum ≤ 1.6 m/s;
   - tolak motor ke stesen, isi minyak, dan wang ditolak = `refillCost`;
   - laju kembali penuh.
4. **Simpanan:**
   - muat semula, dan kenderaan aktif serta pemilikan kekal;
   - muat fixture simpanan lama yang memiliki skuter, dan skuter kekal dimiliki dan aktif bersama upgrade.
5. **Pixel 7:** tab Pengedar boleh ditatal dalam potret dan landskap, dan butang terakhir tidak tertutup kawalan sentuh.

## Gate akhir (sebelum satu commit)

Semua perkara berikut mesti lulus sebelum commit:
- `tsc`
- `biome check src/` (kod keluar 0)
- vitest SEMUA, termasuk kontrak 036 dan 033 yang telah dipinda
- `knip@6.44.1` tanpa baris baharu berbanding `02db9d1`
- Playwright penuh, dua profil, berturutan
- bajet render: desktop ≤ 110, Pixel 7 ≤ 80

## Laporan akhir

Laporan akhir mesti mengandungi:
- hash commit;
- output gate;
- jadual nilai katalog akhir;
- keputusan ujian keserasian simpanan lama;
- laluan tangkapan: Pengedar potret/landskap, stesen dan panel isi minyak, HUD petrol/elektrik/basikal, dan rakaman pose basikal (kontak sheet seperti 035);
- draw call sebelum dan selepas;
- apa-apa yang dilangkau.

**Jangan tanda DONE jika pose basikal belum disahkan atau gate gagal. Jangan push atau merge.**
