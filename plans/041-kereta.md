# Pelan 041 — Kereta tahap 1–2 (garaj Pelan 036)

**Status: DONE (2026-12-07).** Garis dasar `master` 2b6c202. Commit setiap bahagian pada `master`: A–C `8768cbd`, B3 `360ba62`, D `c2b58aa`, E `d03b7da`, F+G `a85a94f`, G6 (pembetulan ujian) `95c5f39`, docs `c8f2394`. Gate lulus: tsc exit 0; biome 0; vitest `Test Files 73 passed (73)` / `Tests 800 passed (800)`; knip tanpa baris baharu; e2e kereta G1–G8 lulus pada kedua-dua profil (desktop 8 lulus + 1 dilangkau, Pixel 7 9 lulus); draw call dalam bajet. Kegagalan suite penuh (6 spec, 12 ujian) dibuktikan pre-existing pada garis dasar 2b6c202 melalui worktree baca-sahaja — bukan regressi 041.

## Kenapa

Fasa 2 dalam `plans/HALA-TUJU.md` bermula dengan kereta. Selepas Pelan 036, laluan kemajuan berhenti pada motor tahap 3 (Sport 250 / E-Moto Prestasi). Kereta ialah langkah seterusnya, dengan pertukaran yang jelas:

| | Motor | Kereta |
|---|---|---|
| Parsel sekali jalan | 5 (kekal) | 8–10 |
| Jarak setangki | 27–45 km | ≈ 100 km |
| Kos sekilometer | RM0.06–0.45 | > RM0.60 |
| Lincah | Condong, belok tajam, mudah diparkir | Tiada condong, belok lebar, badan 4.4 m |

Tanpa kumpulan parsel yang lebih besar, kereta tiada makna. Kumpulan gudang sekarang ialah 5 parsel (≤ 30 L / 25 kg), dan semua motor sudah muat kesemuanya. Jadi pelan ini menjadikan **saiz kumpulan gudang mengikut kenderaan aktif**, tetapi hanya untuk kereta. Ekonomi motor tidak berubah.

Pakej ini menggunakan semula semua asas Pelan 036: katalog, pemilikan, kenderaan aktif, tukar di gudang, Pengedar, stesen minyak, simpanan dan migrasi. Van dan kerja pukal ialah Pelan 042, bukan di sini.

## Cara kerja (BACA)

- **Ujian dahulu, kemudian kod.** Kontrak ditulis oleh perancang dan sudah merah. Untuk setiap bahagian B–G, tulis ujian unit atau e2e bahagian itu **dahulu**, jalankan dan pastikan ia **gagal atas sebab yang betul**, kemudian tulis kod sehingga lulus. Laporan akhir menyenaraikan setiap ujian berserta output merah → hijau.
- Buat **A → G** berturut-turut tanpa menunggu perancang.
- **Commit:** jangan commit sehingga kontrak 041 dan 036 (dipinda) hijau. Hook gate menyekat commit selagi kontrak gagal. Selepas itu, satu commit bagi setiap bahagian pada `master` (kebenaran pemilik 2026-11-20). Kemas kini `DEVELOPMENT_STATUS.md` dan `CHANGELOG.md` dalam commit terakhir.
- **Jangan berhenti** bila tersekat. Catat masalah dengan format: fail:baris, dijangka/sebenar, apa yang sudah dicuba. Kemudian teruskan item lain.
- **STOP hanya jika:**
  - perlu menyunting `src/__contract__/` atau `tests/contract/`;
  - ada risiko simpanan pemain hilang atau rosak;
  - perlu memuat turun aset.
- **Tiada aset baharu.** Satu gaya seni: Kenney `car-kit` yang sudah ada dalam `public/models/car-kit/` (CC0, sama dengan trafik). Tambahan prosedur ringkas sahaja.
- Ujian unit biasa (bukan kontrak) boleh dikemas kini. Senaraikan setiap perubahan dengan format fail:baris, lama → baharu.
- **Playwright:** Chromium Playwright sahaja. **Jangan** tambah `channel` atau `executablePath`; Chrome sistem mengunci akaun Windows pemilik (2026-12-06), dan hook C9 akan menyekatnya. Jalankan desktop dahulu, kemudian Pixel 7, **berturutan**, dengan `--workers=1` dan satu pelayan dev. Simpan tangkapan dalam `.playwright-mcp/plan-041/` dan **jangan commit** tangkapan itu.
- Ujian e2e yang perlu mengubah keadaan stor mesti melalui `window.__mks`. Jangan `import("/src/...")` terus.
- UI ikut doktrin antislop (`CLAUDE.md`) dan gaya `.wh-panel` sedia ada. Teks BM, pendek, ikut glosari Pelan 037.

**Kontrak:**
- `src/__contract__/041-kereta.test.ts` (baharu, 20 ujian).
- `src/__contract__/036-kenderaan.test.ts` dipinda oleh perancang: `motors()` kini menapis `kind === "motor"`, supaya kereta petrol tidak dikira sebagai motor tahap 4.
- Kontrak 009 (rasa memandu), 033, 005-5 dan 031 mesti terus lulus **tanpa pindaan**.

Modul tulen:
- `src/vehicles/catalog.ts` — medan `kind` + dua kereta
- `src/vehicles/motor-physics.ts` — pilihan `chassis`
- `src/vehicles/car.ts` (baharu) — badan, perlanggaran, pintu
- `src/warehouse/warehouse-logic.ts` — `inboundBatchFor`
- `src/lib/delivery-system.ts` — `ctx.inboundBatch`, `ctx.vehicle: "kereta"`

## A — Katalog (logik tulen)

1. Tambah `kind: "basikal" | "motor" | "kereta"` pada `VehicleModel`. Isi untuk semua 7 model sedia ada: basikal → `"basikal"`, enam motor → `"motor"`.
2. Tambah dua kereta petrol. Nilai yang dicadangkan (boleh dilaraskan selagi kontrak lulus):

   | id | Nama | Tahap | Harga | topSpeed | accel | Tangki | perKm | Muatan L/kg | Model |
   |---|---|---|---|---|---|---|---|---|---|
   | `hatchback-13` | Hatchback 1.3 | 1 | RM6,000 | 25 | 0.55 | 30 L | 0.30 L | 50 / 40 | `car-kit/hatchback-sports.glb` |
   | `sedan-16` | Sedan 1.6 | 2 | RM10,000 | 28 | 0.7 | 40 L | 0.34 L | 62 / 52 | `car-kit/sedan.glb` |

   Jangan guna nama jenama sebenar (Perodua, Proton, Honda dan lain-lain).
3. `garage.ts`: `recordFor` memberi `type: "kereta"` untuk kereta. Tambah `"kereta"` ke `VehicleType` dalam `src/types/game.ts`. Tiada perubahan lain diperlukan pada `newGameVehicles`, `migrateVehicles`, `buyVehicle` dan `canSwitchVehicle`; kontrak mengesahkannya.
4. Semak semua penggunaan `modelOf(...)?.energy === "petrol"` dan `energy === "manusia"` (`interact.ts`, `vehicle.ts`, `EngineAudio.tsx`, `HUD.tsx`, `Dealer.tsx`, `ScooterGLB.tsx`, `test-api.ts`). Tukar kepada `kind` di mana maksudnya ialah jenis kenderaan, bukan jenis tenaga. Contohnya, `ScooterGLB` tidak boleh melukis kereta sebagai skuter petrol.

**Kontrak A hijau:** bahagian "katalog", "tenaga kereta" dan "garaj" dalam 041, serta seluruh 036.

## B — Fizik dan badan kereta (logik tulen)

1. `stepMotor(..., { speedFactor, accelFactor, chassis })`. `chassis` lalai `"motor"`, dan untuk `"motor"` output mesti **sama tepat** seperti sekarang (kontrak 009). Untuk `"kereta"`:
   - condongan sentiasa 0;
   - kadar belok ≈ 0.7 × motor (belok lebih lebar);
   - had undur 6 m/s (motor 4).

   Hujan kekal mengurangkan brek dan belok, sama seperti motor.
2. `src/vehicles/car.ts`:
   - `CAR_RADIUS` ≈ 0.9 dan dua bulatan pada paksi kereta, ±1.3 m dari pusat, menghasilkan badan 4.4 × 1.8 m.
   - `carCircles(state)` memulangkan dua pusat bulatan.
   - `resolveCar(state, rects)` menolak kereta sehingga **kedua-dua** bulatan bebas daripada perintang. Ia boleh mengulang `resolveCircle` beberapa kali. Ia memulangkan `{ x, z, hit }`, dan memulangkan input tanpa perubahan jika tiada perlanggaran.
   - `carExitPosition(state)` meletakkan pemandu di sebelah **kanan** (pintu pemandu, pemanduan sebelah kiri Malaysia), di luar badan, ≈ 1.9 m dari paksi.
3. `player/vehicle.ts`: bila kenderaan aktif berjenis kereta, guna `chassis: "kereta"`, `resolveCar` untuk dunia dan trafik (`liveTrafficRects()`), dan hentaman yang sama (½ laju untuk dinding, notis "Hati-hati! Anda melanggar kenderaan" untuk trafik).

**Kontrak B hijau:** bahagian "fizik" dan "badan kereta".

## C — Gudang dan alamat

1. `inboundBatchFor(model?: VehicleModel)`:
   - bukan kereta → `INBOUND_BATCH` (5);
   - kereta → `min(10, floor(min(maxVolume / 6, maxWeight / 5)))`, iaitu 8 untuk Hatchback 1.3 dan 10 untuk Sedan 1.6. Kes terburuk tetap muat.
2. `interact` menerima `ctx.inboundBatch?: number`. Stor `delivery` menghantar `inboundBatchFor(modelOf(activeVehicleId))` semasa membuka meja gudang. Kumpulan yang **sudah** dijana tidak berubah bila pemain bertukar kenderaan.
3. Mesej mengikut kenderaan: `ctx.vehicle` menerima `"kereta"`.
   - Di alamat dalam kereta: "Keluar dari kereta dahulu" (dikunci kontrak).
   - Tanpa ctx kekal "Turun dari motor dahulu" (kontrak 005-5).
   - Mesej lain yang menyebut "motor" ("Hantar parsel dalam motor dahulu", "Ambil parsel dari motor dahulu") juga mengikut kenderaan, melalui medan ctx yang sama.
4. **Parkir:** `checkParking` menggunakan pusat kereta, jadi kotak parkir 5 × 3 m sedia ada mencukupi. Jangan ubah saiz kotak. Ujian e2e (G) membuktikan kereta boleh sampai dan diparkir di kotak alamat sebenar.

## D — Masuk, keluar dan kamera

1. **Masuk:** berjalan ke kereta dan tekan E dalam `MOUNT_DISTANCE`. Guna semula peralihan Pelan 031 sehingga kurier sampai ke pintu kanan, kemudian kurier **disorok**. Kereta Kenney tidak mempunyai bahagian dalam; tiada pose duduk dan tiada IK.
2. **Keluar:** hanya bila laju < `DISMOUNT_MAX_SPEED`. Kurier muncul di `carExitPosition` dan berpaling ke arah yang sama dengan kereta. Jika titik itu terhalang (dinding, pagar), cuba sebelah kiri. Jika kedua-duanya terhalang, tolak penolakan dengan mesej "Tiada ruang untuk keluar" (jangan letak kurier di dalam dinding).
3. **Kamera:** bila dalam kereta, jarak 8 → 10 m dan tinggi 5 → 5.5 m. Perlanggaran kamera (`camera-collision.ts`) kekal.
4. **Label:** "MASUK KERETA" / "KELUAR KERETA" pada butang sentuh dan petunjuk HUD. Bunyi enjin petrol dimainkan untuk kereta (nada lebih rendah jika mudah, tidak wajib).

## E — Model dan rupa

1. `PlayerCar.tsx` memuatkan GLB `car-kit` mengikut model katalog dan menggunakan `merged-model.ts` (seperti bangunan/trafik) supaya draw call kekal rendah.
2. **Berbeza daripada trafik:** cat badan tersendiri (satu warna aksen kurier, sama untuk kedua-dua model) dan kotak parsel prosedur di atas bumbung (satu mesh dicantum). Tiada teks 3D.
3. Roda berputar ikut laju jika GLB mempunyai nod roda yang boleh diputar. Jika tidak, langkau dan catat dalam laporan.
4. Kereta aktif dipaparkan di tempat letak gudang. Jika `MOTOR_START` bertindih dengan dinding gudang bagi badan 4.4 m, tambah `CAR_START` dan buktikan dengan ujian unit bahawa kedua-dua bulatan bebas daripada `COLLIDERS`.
5. **Bajet render kekal:** desktop ≤ 110, Pixel 7 ≤ 80 draw call, diukur di gudang dan di bandar dengan kereta aktif.

## F — Pengedar, HUD dan simpanan

1. **Pengedar:** kumpulkan mengikut `kind`. Susunannya Basikal, Motor elektrik, Motor petrol, kemudian **Kereta**. Kad kereta menunjukkan harga, laju maksimum (km/j), jarak penuh (km), kos sekilometer, muatan L/kg dan **"Parsel sekali jalan: N"** (`inboundBatchFor`). Butang Beli, Guna dan label "Sedang digunakan" ikut Pelan 036.
2. **HUD:** tolok minyak petrol sedia ada (`<meter>`, liter dan %). Laju dalam km/j.
3. **Simpanan:** tiada medan baharu dan `SAVE_VERSION` kekal 1. Ujian regresi wajib:
   - fixture simpanan sebelum 041 dimuat tanpa ralat, dan kereta muncul sebagai belum dimiliki;
   - beli kereta → simpan → muat semula → kereta aktif dengan baki minyak sama.
4. `test-api` (`window.__mks`): tambah apa yang diperlukan oleh e2e sahaja, contohnya `beliKenderaan(id)` dan bacaan `chassis` / `lean` semasa. Jangan dedahkan stor penuh.

## G — E2E

Tulis `tests/e2e/kereta.spec.ts` **sebelum** menyambung UI (D–F). Jalankan pada kedua-dua profil. Gunakan input sebenar untuk berjalan, memandu dan menekan E. Teleport hanya untuk menjimatkan perjalanan jauh.

1. **Beli dan guna:** set wang melalui `__mks`, beli Hatchback 1.3 di Pengedar, dan pastikan wang ditolak tepat. Tekan **Guna**, dan kereta muncul di gudang.
2. **Gudang:** dengan kereta aktif, meja gudang memberi 8 parsel dan kesemuanya boleh dimuat. Tukar ke motor (tanpa muatan), dan kumpulan seterusnya kekal 5.
3. **Pandu:**
   - masuk dengan E;
   - pecut lurus sehingga ≥ 80% `topSpeed`;
   - belok penuh, dan condongan kekal 0;
   - undur melebihi 4 m/s.
4. **Perlanggaran:** pandu terus ke dinding gudang. Kereta berhenti, dan tiada bulatan badan menembusi dinding.
5. **Hantar:** pandu ke alamat. Parkir dalam kotak dan keluar; tiada amaran parkir. Ambil parsel dan serahkan. Cuba tekan E di alamat semasa masih dalam kereta, dan mesej "Keluar dari kereta dahulu" muncul.
6. **Minyak:** kosongkan tangki melalui `__mks`, dan laju ≤ 1.6 m/s. Tolak ke stesen, isi, dan wang ditolak = `refillCost`.
7. **Simpanan:** muat semula, dan kereta aktif serta pemilikan kekal. Muat fixture sebelum 041, dan tiada ralat.
8. **Pixel 7:** kad kereta dalam Pengedar boleh ditatal dalam potret dan landskap. Butang MASUK/KELUAR KERETA tidak tertutup kawalan sentuh.

## Gate akhir

Semua perkara berikut mesti lulus:
- `tsc`
- `biome check src/` (kod keluar 0)
- vitest SEMUA, termasuk kontrak 041 dan 036 (dipinda)
- `knip@6.44.1` tanpa baris baharu berbanding 2b6c202
- Playwright penuh, dua profil, berturutan, `--workers=1`
- bajet render: desktop ≤ 110, Pixel 7 ≤ 80

## Laporan akhir

Laporan akhir mesti mengandungi:
- hash commit setiap bahagian;
- output gate;
- senarai ujian yang ditulis dahulu, dengan output merah → hijau;
- jadual katalog akhir, termasuk "Parsel sekali jalan";
- keputusan ujian keserasian simpanan;
- draw call sebelum dan selepas;
- laluan tangkapan:
  - Pengedar potret/landskap;
  - kereta di gudang (siang/malam);
  - memandu di bandar;
  - parkir di alamat;
  - stesen minyak;
  - tangkapan sebelah-menyebelah dengan kereta trafik (bukti satu gaya, warna berbeza);
- apa-apa yang dilangkau.

Semakan visual mesti melalui `lihat-imej.mjs` jika model semasa MaxGen. Jangan dakwa visual lulus tanpa output alat itu.

**Jangan tanda DONE jika gate gagal atau e2e kereta belum lulus pada kedua-dua profil. Jangan push.**
