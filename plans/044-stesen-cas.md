# Pelan 044 — Stesen cas dan stesen tukar bateri

**Status: SIAP (`master` 23b4803, 2026-12-12).** Garis dasar: `master` pada `3e410fc`. Semakan perancang: typecheck, Biome, unit 934/934, kontrak `stesen-cas.spec.ts` + `simpanan-cas.spec.ts` + `ekonomi-skuter.spec.ts` desktop 10 passed; tangkapan plan-044 disemak (puncak 87 desktop / 74 Pixel 7). Nit tidak menyekat: wang menjadi pecahan sen semasa cas (paparan dibundarkan); tiang pengecas sukar dilihat di bawah kanopi dari sudut kamera biasa.

Diluluskan pemilik pada 2026-12-11: cas mengambil masa, cas perlahan di gudang, dua stesen cas dan satu stesen tukar, e-moto sedia ada sahaja. Bukti pengesahan direkodkan dalam `DEVELOPMENT_STATUS.md`.

## Kenapa

Sekarang e-moto dicas serta-merta di gudang dan di pam minyak. Jadi bateri tidak pernah menjadi keputusan. Pelan ini menjadikan masa sebagai kos:

| | Gudang | Stesen cas (2) | Stesen tukar bateri (1) |
|---|---|---|---|
| Masa hingga penuh | Paling perlahan (1.8–2.5 × stesen) | 15–45 s | Serta-merta |
| Harga | RM1 seunit (`chargeCost`, tidak berubah) | RM1 seunit | 1.5–3 × harga cas (cadangan: 2 ×) |
| Tempat | Meja gudang, tab Bengkel | Penjuru barat laut dan tenggara | Tengah bandar |

Pam minyak hanya untuk petrol. Kenderaan petrol dan basikal tidak berubah.

## Cara kerja (BACA)

- **Ujian dahulu.** Kontrak ditulis perancang dan sudah merah. Untuk setiap bahagian, tulis ujian unit dahulu, pastikan gagal atas sebab yang betul, kemudian tulis kod. Laporan akhir menyenaraikan ujian merah → hijau.
- Buat **A → H** berturut-turut pada cawangan `c9/044-stesen-cas` dari `master`. Commit ikut bahagian. **Jangan merge atau push.**
- **STOP hanya jika** perlu menyunting `src/__contract__/` atau `tests/contract/`, ada risiko simpanan pemain rosak, atau perlu memuat turun aset.
- **Perancang sudah membuktikan kontrak boleh dipenuhi.** Dengan lakaran minimum (dibuang, bukan untuk disalin), `044-stesen-cas.test.ts` lulus 22/22 dan semua kontrak lain kekal hijau. Hanya dua ujian unit biasa gagal kerana cas serta-merta dibuang. Kemas kini kedua-duanya:
  - `src/warehouse/WarehousePanel.test.tsx` — "cas penuh dilumpuhkan; cas selepas tunggangan menolak wang dan memulihkan tenaga";
  - `src/save/autosave.test.ts` — "menyimpan bateri dan wang selepas cas dan naik taraf, bukan setiap susutan".
  Begitu juga e2e biasa `tests/e2e/ekonomi-skuter.spec.ts:157` (butang "Cas bateri" kini memulakan cas perlahan). Senaraikan setiap perubahan dengan format fail:baris, lama → baharu.
- **Tiada aset baharu.** Stesen dibina dengan geometri prosedur, seperti `FuelStationMeshes.tsx`.
- **Playwright:**
  - Chromium Playwright sahaja (config memaksa SwiftShader, Pelan 042c).
  - Jalankan desktop dahulu, kemudian Pixel 7, berturutan, dengan `--workers=1 --retries=0` dan **satu pelayan dev**.
  - Tangkapan dalam `.playwright-mcp/plan-044/`, tidak di-commit. Padam skrip tangkapan sementara sebelum laporan.
- UI ikut doktrin antislop dan gaya `.wh-panel` sedia ada (`FuelPanel`). Teks BM pendek, ikut glosari Pelan 037 (cas, bateri, tukar bateri, stesen).

## Kontrak (perancang; C9 tidak boleh menyunting)

- `src/__contract__/044-stesen-cas.test.ts` (baharu). Antara muka penuh dalam pengepala fail.
- `tests/contract/e2e/stesen-cas.spec.ts` (baharu):
  - bajet draw call di setiap stesen: desktop ≤ 110, Pixel 7 ≤ 80;
  - stesen cas: **CAS BATERI**, "Mula cas", bateri naik beransur-ansur dan wang ditolak; "Berhenti" dan "Tutup" menghentikan cas;
  - stesen tukar: **TUKAR BATERI**, terus penuh, bayaran ≥ 1.5 × harga cas;
  - pam minyak tidak mengecas e-moto;
  - gudang: "Cas bateri" ialah cas perlahan; menutup panel menghentikannya.

## A — Logik cas (tulen)

`src/vehicles/charging.ts` (baharu):

1. `CHARGE_RATE = { stesen, gudang }` dalam unit bateri sesaat. Cadangan: `stesen: 0.3`, `gudang: 0.15`.
   - Dengan kadar ini, penuh dari kosong di stesen mengambil 17 / 27 / 37 s untuk tiga e-moto katalog (bateri 5 / 8 / 11).
   - Skuter yang bateri dinaik taraf hingga 10 memerlukan 33 s.
2. `chargeSeconds(fuel, capacity, rate)`.
3. `chargeTick({ fuel, capacity, money, rate, dt })` → `{ fuel, cost }`:
   - kos RM1 seunit, tanpa pembundaran setiap bingkai (kontrak menuntut jumlah ≈ `chargeCost` ±RM0.02);
   - dihadkan kapasiti dan baki wang.
4. `swapCost(fuel, capacity)` = 2 × kos cas, dibundarkan ke sen. Penuh → 0.

`refillCost` dan `chargeCost` **tidak berubah** (kontrak 033/036).

## B — Data stesen

`src/vehicles/charge-stations.ts` (baharu, tulen):

| id | kind | Kedudukan | Lot |
|---|---|---|---|
| `stesen-cas-1` | cas | (−148, 100) | halfX 5, halfZ 4 |
| `stesen-cas-2` | cas | (108, −140) | halfX 5, halfZ 4 |
| `stesen-tukar-1` | tukar | (−20, 10) | halfX 5, halfZ 4 |

- Ketiga-tiga tapak sudah disemak perancang terhadap semua syarat kontrak B: tiada jalan, `worldColliders`, `blockPlacements`, lot pam atau zon alamat, dan lot menghadap jalan. Jika saiz lot diubah, kontrak B mesti kekal hijau.
- Nama BM pendek dan unik, contohnya "Stesen Cas Barat Laut", "Stesen Cas Tenggara", "Stesen Tukar Bateri".
- `chargeStationAt(point)` dan `energyStationFor(model, from)` seperti dalam pengepala kontrak.

## C — Interaksi di stesen

1. `pumpFor(..., { electric })`: kenderaan elektrik tidak lagi ditawarkan pam. Kontrak 037 untuk pam kekal hijau.
2. `MotorContext.atCharger`. Ia ditetapkan apabila pemain berjalan kaki dan kenderaan aktif elektrik yang belum penuh diparkir dalam lot stesen (`chargeStationAt(motor)`). Butang menjadi **CAS BATERI** atau **TUKAR BATERI**.
   - Keutamaan sama seperti pam: barang di tangan dan ambil parsel didahulukan.
   - `PlayerController` mesti terus memakai `pumpFor(` (kontrak 037).
3. Tekan E → panel stesen, mengikut corak `FuelPanel`/`useFuelStation`:
   - **Panel cas:** `<section aria-label="Stesen cas">`, mengandungi:
     - baki wang, peratus bateri dan anggaran masa (`chargeSeconds`);
     - butang **Mula cas**, yang bertukar kepada **Berhenti** semasa mengecas;
     - butang **Tutup**.
   - **Panel tukar:** `<section aria-label="Stesen tukar bateri">`, dengan butang **Tukar bateri · RMx** (`swapBattery()`) dan **Tutup**.
   - Pergerakan pemain dibekukan semasa panel terbuka, seperti panel pam (`frame.ts`/`input.ts`).
4. **Cas berjalan setiap bingkai** melalui `chargeActive(CHARGE_RATE.stesen, dt)`, hanya ketika panel cas terbuka dan mengecas.
   - Berhenti apabila penuh, wang habis, "Berhenti" ditekan, atau panel ditutup.
   - Bayaran berlaku sedikit demi sedikit, jadi berhenti awal hanya membayar apa yang sudah dicas.
   - `dt` dihadkan, contohnya ≤ 0.25 s, supaya tab yang tidak aktif tidak mengecas sekali gus.
5. Keadaan "sedang mengecas" bersifat sementara: tidak disimpan dan dibuang semasa `restoreWorld`.

## D — Gudang

1. Butang "Cas bateri" di tab Bengkel (`ScooterService` dan butang kenderaan elektrik lain) memulakan **cas perlahan** `CHARGE_RATE.gudang`, bukan `refillActive()`.
   - Teks semasa mengecas: "Berhenti cas", disertai peratus dan masa.
   - Menutup panel gudang menghentikan cas.
2. `refillActive()` untuk elektrik memulangkan false. Petrol tidak berubah (`FuelPanel` dan kontrak 041/042/043).

## E — Dunia dan prestasi

1. `ChargeStationMeshes.tsx`: lantai lot, kanopi dan pengecas (stesen cas) atau rak bateri (stesen tukar). Warna aksen berbeza daripada stesen minyak supaya mudah dikenal, contohnya hijau-teal untuk cas.
2. **Bukan pepejal:**
   - jangan tambah ke `cameraObstacles()`, `worldColliders()` atau `blockPlacements()`;
   - jangan ubah atau buang placement sedia ada.
   Kontrak 005/023 mengira kotak tersebut.
3. Draw call: gabung atau instance geometri. Sasaran ≤ 4 draw call bagi setiap stesen. Kontrak menuntut desktop ≤ 110 dan Pixel 7 ≤ 80 di setiap stesen. Puncak 043 pada Pixel 7 sudah 77, jadi jangan tambah apa-apa ke kawasan lain.
4. Lampu malam: guna bahan emisif, bukan `pointLight` (prestasi; selaras dengan kontrak 010 untuk zon).

## F — Navigasi dan HUD

1. `NavArrow`: amaran tenaga rendah memakai `energyStationFor(model, pos)`. Kenderaan elektrik dibawa ke stesen cas atau tukar terdekat; petrol ke stesen minyak seperti sekarang. Kontrak 005 navigasi kekal hijau.
2. Minimap: ikon stesen cas dan tukar, berbeza daripada stesen minyak.
3. HUD tenaga rendah untuk elektrik menyebut "Cas di stesen cas atau tukar bateri".

## G — Simpanan

- Tiada medan baharu. `SAVE_VERSION` kekal 1.
- Bateri separa selepas cas dihentikan bertahan melalui simpan → muat semula, kerana `fuel` sudah disimpan. Tambah satu e2e biasa: `tests/e2e/simpanan-cas.spec.ts`.

## H — Dokumen

Kemas kini `CHANGELOG.md`, `DEVELOPMENT_STATUS.md` dan `plans/HALA-TUJU.md` (044 → Siap pada cawangan).

Bawa juga **nit 043** (kecil, dalam bahagian D): pengepala Meja Isihan semasa memandu lori menyebut "0/4800 unit". Isipadu lori dan van mesti dipaparkan dalam L, sama seperti baris palet dan pukal.

## Gate

1. `npm run typecheck`
2. `npx biome check src/`
3. `npm test`
4. `knip@6.44.1`, tiada dapatan baharu berbanding asas
5. Suite e2e penuh desktop-chrome, kemudian pixel-7, `--workers=1 --retries=0`, satu pelayan dev: `0 failed` pada kedua-dua profil
6. Binaan Pages (`VITE_BASE_PATH=/misi-kurir-simulator/`) dan `produksi.spec.ts`
7. Tangkapan `.playwright-mcp/plan-044/` (tidak di-commit), dengan nilai `renderInfo()` dicatat:
   - setiap stesen, siang dan malam;
   - panel cas semasa mengecas, dan panel tukar;
   - tab Bengkel gudang semasa cas perlahan;
   - minimap dengan ikon stesen;
   - anak panah tenaga rendah menuju stesen cas.

Padam skrip tangkapan sementara sebelum laporan. Commit ikut bahagian. Jangan merge, push atau sunting kontrak. Jangan mula 045.
