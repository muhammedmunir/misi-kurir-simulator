# Pelan 043 — Lori + kawasan industri timur

**Status: SIAP (`master` 1d7f807, 2026-12-11).** Diluluskan pemilik 2026-12-11 (model Kenney dimuat turun, kawasan baharu di timur, palet dengan syarat tahap). Semakan perancang: typecheck, Biome, unit 907/907, kontrak e2e lori + `simpanan-lori` desktop 5/5 diulang sendiri; suite penuh C9 desktop 61 passed, Pixel 7 54 passed, Pages 2 passed. Puncak draw call 95 (desktop) / 77 (Pixel 7 emulasi, had 80). Nit dibawa ke hadapan: pengepala Meja Isihan lori menyebut "unit" untuk isipadu walaupun palet dalam L.

## Kenapa

Van (042) membawa kotak pukal ke kedai. Lori ialah langkah seterusnya: **palet** dari gudang ke **kilang** di kawasan industri baharu di timur bandar, dengan jalan yang lebih lebar. Lori dibuka selepas pemain mencapai tahap tertentu, jadi ia menjadi matlamat jangka panjang.

| | Van | Lori |
|---|---|---|
| Kerja | 3–6 kotak pukal ke premis perniagaan bandar | 4–8 palet ke kilang kawasan industri |
| Di alamat | Satu kotak di tangan, berjalan kaki | Tidak diangkat: parkir di dok kilang, **PUNGGAH PALET** dari tempat duduk |
| Ganjaran | RM18–45 sebuah | RM70–140 sebuah (min > 1.5 × pukal maks) |
| Syarat | Wang | Wang + tahap pemain (Lv.5–10) |
| Badan | 4.8 × 1.9 m | 6.5–8.0 × 2.2–2.5 m |

## Cara kerja (BACA)

- **Ujian dahulu.** Kontrak ditulis perancang dan sudah merah. Untuk setiap bahagian, tulis ujian unit bahagian itu dahulu, pastikan ia gagal atas sebab yang betul, kemudian tulis kod. Laporan akhir menyenaraikan ujian merah → hijau.
- Buat **A → I** berturut-turut pada cawangan `c9/043-lori-industri` dari `master`. Commit ikut bahagian. **Jangan merge atau push.**
- **STOP hanya jika** perlu menyunting `src/__contract__/` atau `tests/contract/`, ada risiko simpanan pemain rosak, atau perlu memuat turun aset.
- **Aset:**
  - Model lori `public/models/car-kit/delivery-flat.glb` (Kenney Car Kit 3.1, CC0) sudah dalam repo. Ia dimuat turun oleh perancang, dan versinya sama dengan `delivery.glb` dan `Textures/colormap.png` sedia ada.
  - Tiada muat turun lain.
  - Kilang, palet dan dok: model Kenney sedia ada dalam `public/models/` atau geometri prosedur.
- Ujian unit biasa (bukan kontrak) boleh dikemas kini. Senaraikan setiap perubahan dengan format fail:baris, lama → baharu.
- **Playwright:**
  - Chromium Playwright sahaja (config sudah memaksa SwiftShader, Pelan 042c).
  - Jalankan desktop dahulu, kemudian Pixel 7, berturutan, dengan `--workers=1 --retries=0` dan **satu pelayan dev**.
  - Tangkapan dalam `.playwright-mcp/plan-043/`, tidak di-commit. Skrip tangkapan sementara mesti dipadam sebelum laporan.
- UI ikut doktrin antislop dan gaya `.wh-panel`/kad Pengedar sedia ada. Teks BM pendek, ikut glosari Pelan 037 (lori, palet, kilang, dok, punggah).

## Kontrak (perancang; C9 tidak boleh menyunting)

- `src/__contract__/043-lori-industri.test.ts` (baharu). Antara muka penuh dalam pengepala fail.
- `tests/contract/e2e/lori-industri.spec.ts` (baharu):
  - bajet draw call di kilang: desktop ≤ 110, Pixel 7 ≤ 80;
  - lori bersyarat tahap, kemudian beli, guna, dan meja gudang menyenaraikan ≥ 4 palet;
  - lori dipandu dengan 4 roda dan badan bertekstur;
  - **PUNGGAH PALET** di dok menambah wang.
  - API dev baharu `preparePallets(zoneId, count)` ditakrif dalam pengepala fail.
- Semua kontrak lain kekal hijau tanpa suntingan, terutamanya:
  - 005 dan 010: `DELIVERY_ZONES` tidak berubah. Kilang ialah senarai berasingan `INDUSTRIAL_ZONES`.
  - 041 dan 041d: kereta.
  - 042 dan 042b: van, `BULK_ZONE_IDS`, `bulkBatchFor`.
  - Bajet render dan rng `generateInbound`.

## A — Katalog, tahap dan garaj (tulen)

1. `kind` menerima `"lori"`, dan `isCarLike("lori") === true`. Tambah satu lori:

   | id | Nama | Tahap | Harga | minLevel | topSpeed | accel | Tangki | perKm | Muatan L/kg |
   |---|---|---|---|---|---|---|---|---|---|
   | `lori-kargo` | Lori Kargo 3 Tan | 1 | RM42,000 | 6 | 17 | 0.3 | 120 L | 0.9 L | 4800 / 3000 |

   Nilai boleh dilaras selagi kontrak lulus.
2. `VehicleModel.minLevel?: number`. Medan ini hanya ada pada lori.
3. `buyVehicle(vehicles, money, id, level = 1)`: jika `level < minLevel`, pulangkan `{ ok: false, reason: "Perlu Lv.N" }`.
   - Semakan tahap dibuat sebelum semakan wang.
   - `gamestate.buyVehicle` menghantar `player.level`.
4. Pengedar: kad lori sama gaya dengan van.
   - Bila tahap belum cukup, butang beli dikunci dengan teks "Perlu Lv.6" (atau nilai `minLevel` sebenar), dan tahap semasa pemain ditunjukkan.
   - Tunjuk muatan, "Kerja palet" dan kos sekilometer.
5. `garage.ts`: `recordFor` memberi `type: "lori"`. Migrasi menambah lori belum dimiliki ke simpanan lama.
6. Semak setiap `isCarLike`/`kind === "van"` (pintu, kamera, HUD, `EngineAudio`, stesen minyak, `test-api.ts`). Lori berkelakuan seperti van, kecuali perkara khusus lori dalam pelan ini.
   - Mesej: "Keluar dari lori dahulu", "Hantar parsel dalam lori dahulu", "Ambil parsel dari lori dahulu".

## B — Palet (tulen, `src/delivery/pallet.ts`)

1. `Packet.pallet?: boolean`. Rekod tanpa medan ini bukan palet.
2. `PALLET_ZONE_IDS`: semua id `INDUSTRIAL_ZONES` (bahagian E).
3. `generatePalletInbound(count, destinations, senderAddress, deps, now)`:
   - isi padu `PALLET_VOLUME` (cadangan 500–700 L; minimum mesti melebihi muatan van 400 L);
   - berat `PALLET_WEIGHT` (cadangan 150–300 kg);
   - prabayar, tanpa COD, keutamaan biasa;
   - penerima ialah nama kilang;
   - satu atau dua gulungan rng sahaja per palet.

   **Jangan sentuh `generateInbound` atau `generateBulkInbound`.**
4. `palletBatchFor(model)`: lori → `min(8, floor(min(maxVolume / PALLET_VOLUME.max, maxWeight / PALLET_WEIGHT.max)))`; lain → 0. Kontrak menuntut 4–8.
   - `bulkBatchFor(lori)` = 0, iaitu lori tidak menerima kotak pukal.
   - `inboundBatchFor(lori)` kekal `INBOUND_BATCH`.
5. Ganjaran asas `PALLET_REWARD_MIN`–`MAX` (cadangan RM70–140) setiap palet. Bonus reputasi kekal seperti kotak pukal.
   - XP palet 120–179.
   - Setiap palet dikira sebagai satu `delivered` untuk misi harian.

## C — Gudang

1. Peraturan isi semula di meja, selaras dengan 042:
   - **lori** (`ctx.palletBatch > 0`): jika tiada palet dalam `inbound` dan kargo kosong → jana kumpulan palet ke `PALLET_ZONE_IDS`;
   - **van** dan lain-lain: seperti sekarang.

   Hasilnya tiada kebuntuan bila pemain bertukar kenderaan. Palet yang tertinggal kekal di rak.
2. `WarehousePanel`:
   - palet dilabel "Palet" dengan isi padu, berat dan nama kilang;
   - ditanda **"Perlu lori"** (dikelabukan) bila kenderaan aktif bukan lori;
   - parsel biasa boleh dimuat ke dalam lori;
   - mesej muatan: "Tiada ruang dalam lori".
3. `dispatch`: palet **tidak** diangkat ke tangan.
4. `store/delivery.ts` dan `interact-button.ts`: hantar `palletBatch: palletBatchFor(activeModel)`.

## D — Punggah di dok kilang

1. `takeFromMotor`: palet tidak boleh diambil dengan tangan (dilangkau). Jika hanya palet berbaki untuk zon itu, mesej: "Palet dipunggah di dok kilang".
2. `interact` di kilang (`zone.id` dalam `PALLET_ZONE_IDS`):
   - **dalam lori** (`onFoot: false`, `vehicle: "lori"`) dengan palet untuk kilang itu dalam kargo: semua palet kilang itu ditanda `delivered` sekali gus. Hasilnya `action: "deliver"`, `reward` = jumlah ganjaran, `xpReward` = jumlah XP, dan mesej "Palet dipunggah: N".
     - Tiada panel serah terima dan tiada bukti foto.
     - Palet ke kilang lain tidak disentuh.
   - **berjalan kaki** dengan palet kilang itu dalam lori: mesej "Naik lori untuk punggah palet".
   - **dalam lori di alamat bandar**: "Keluar dari lori dahulu" (selaras dengan van).
3. Butang tindakan/HUD: label **"PUNGGAH PALET"** bila dalam lori, laju < 0.5 m/s, di dalam kotak dok (`zone.parking`) kilang yang ada palet dalam kargo. Bila masih bergerak: "Berhenti di dok".
4. **Visual:**
   - palet di atas dek lori ialah instanced mesh: kotak kayu + balutan plastik, satu instance setiap palet dalam kargo yang belum dihantar;
   - selepas punggah, palet hilang dari dek dan muncul bertindan di dok kilang (pilihan; langkau jika melebihi bajet draw call);
   - pekerja kilang (model Mini sedia ada) berdiri di dok hanya bila ada palet untuk kilang itu.

## E — Kawasan industri timur (`src/world/industrial.ts`, tulen)

1. `INDUSTRIAL_AREA`, cadangan `{ minX: 172, maxX: 300, minZ: -150, maxZ: 10 }`, di luar jalan lingkar timur (x = 160). `INDUSTRIAL_ROAD_WIDTH = 18`.
2. `industrialRoadTiles(): RoadTile[]`, dengan semua jubin `w = 18`. Cadangan rangkaian:
   - dua jalan timur–barat dari jalan lingkar, pada z = −120 dan z = −40, hingga x ≈ 290;
   - satu jalan utara–selatan pada x ≈ 240 yang menyambung keduanya.

   Kontrak menuntut rangkaian bersambung ke jalan lingkar dan sampai ke setiap kilang. Persimpangan dengan jalan lingkar mesti kelihatan bersambung, tanpa celah atau jubin bertindih yang berkelip.
3. `INDUSTRIAL_ZONES`: ≥ 3 kilang, dengan `type: "delivery"`, `areaCode: "industri"`, `receiverHome: false`, dan `parking` = **dok** yang muat lori (kontrak).
   - Cadangan nama: Kilang Papan Jaya, Gudang Sejuk Timur, Kilang Tekstil Seri Murni.
   - Bukan sebahagian `DELIVERY_ZONES`.
4. `src/lib/delivery-system.ts`: `zoneById(id)` mencari kedua-dua senarai.
   - Gantikan `DELIVERY_ZONES.find` dengan `zoneById` di `carry.ts`, `handover.ts`, `nextTargetZone`, `CameraFollow.tsx` dan tempat lain yang mencari zon sasaran parsel.
   - Stor `zones` (`useDeliveryStore`) memasukkan kilang, supaya `goTo`, `findNearbyInteractable` dan navigasi berfungsi.
   - `DESTINATIONS` (parsel biasa) dan `BULK_DESTINATIONS` **tidak berubah**.
5. Sempadan dunia (`worldBoundary`): buka laluan dari jalan lingkar timur ke kawasan industri sahaja.
   - Tutup kawasan industri dengan dinding di utara, selatan dan timurnya.
   - Sempadan barat, utara dan selatan bandar tidak berubah.
   - `restoreWorld` (`world-state.ts`) membenarkan kedudukan dalam kawasan industri, dan kedudukan lain kekal dikepit seperti sekarang.
   - `WorldEdges.tsx` (pagar/tepi) mengikut sempadan baharu.
6. **Visual kawasan** (gaya Kenney, warna rata):
   - bangunan kilang besar dengan pintu dok;
   - pagar, tiang lampu dan beberapa palet atau tong di halaman;
   - tanah konkrit atau kelabu yang berbeza daripada rumput bandar.
   - Gunakan instancing atau mesh tergabung supaya **bajet draw call kekal**: desktop ≤ 110 dan Pixel 7 ≤ 80 di kilang, gudang dan alamat bandar.
   - Ukur `renderInfo()` di gudang dan di kilang sebelum dan selepas.
7. Minimap: lukis jalan industri dan penanda kilang. Skala minimap boleh dilaras supaya kawasan timur kelihatan bila pemain berada di sana. Kontrak 010 (minimap) mesti kekal hijau.
8. Trafik NPC: tidak perlu memasuki kawasan industri. `npc-traffic.ts` kekal pada grid bandar.

## F — Fizik, model dan kamera lori

1. `car.ts`: `carBody("lori")`, cadangan 6.6 × 2.3 m. Pintu keluar pemandu dan semakan parkir ikut badan lori.
2. Fizik:
   - casis serupa kereta dengan laju dan pecutan katalog lori;
   - belokan lebih lebar daripada van (`turnScale` lebih rendah);
   - brek lebih lemah;
   - tiada condong.
3. `player-car-fit.ts`: `lori-kargo` → `car-kit/delivery-flat`. `GLB_NATIVE_SIZE` = 1.5 × 1.35 × 3.25 (diukur perancang).
   - `trafficCarSize` (`car-models.ts`) mendapat entri `car-kit/delivery-flat` yang hampir `carBody("lori")`, contohnya w 2.3, h 2.4, d 6.6.
   - Kontrak menuntut ±3% terhadap GLB × skala dan ±10% terhadap badan fizik.
   - `PlayerCar.tsx` memaparkan lori dengan tekstur asal dan 4 roda berputar.
   - Skala tidak seragam (x ≈ 1.53, z ≈ 2.03) memanjangkan roda. Pampas skala nod roda supaya roda kekal bulat.
4. Kamera: `LORI_CAMERA_HEIGHT` dan jarak lebih jauh daripada van, supaya dek dan jalan di hadapan kelihatan. `kereta-visual.spec.ts` kekal hijau.
5. Lori **bukan** kenderaan trafik NPC. `CAR_MODELS` trafik tidak berubah.

## G — HUD dan navigasi

1. HUD: "Memandu Lori". Petunjuk kerja menyebut palet bila berkenaan, contohnya "Hantar 6 palet ke Kilang Papan Jaya".
2. Navigasi: anak panah HUD dan minimap menunjuk ke dok kilang bila sasaran seterusnya ialah palet.
3. Profil/Pengedar: syarat "Perlu Lv.N" jelas, dengan bar XP sedia ada.

## H — Simpanan

- Simpanan lama dimuat tanpa ralat: lori ditambah belum dimiliki, dan rekod tanpa `pallet` bukan palet.
- Lori dimiliki dan aktif, dengan palet dalam kargo dan kedudukan dalam kawasan industri, bertahan melalui simpan → muat semula. Tulis e2e biasa untuk ini (`tests/e2e/simpanan-lori.spec.ts`).
- `SAVE_VERSION` kekal 1. Medan baharu semuanya pilihan.

## I — Dokumen

Kemas kini `CHANGELOG.md`, `DEVELOPMENT_STATUS.md` dan `plans/HALA-TUJU.md` (043 → Siap pada cawangan).

## Gate

1. `npm run typecheck`
2. `npx biome check src/`
3. `npm test`
4. `knip@6.44.1`, tiada dapatan baharu berbanding asas
5. Suite e2e penuh desktop-chrome, kemudian pixel-7, `--workers=1 --retries=0`, satu pelayan dev: `0 failed` pada kedua-dua profil
6. Binaan Pages (`VITE_BASE_PATH=/misi-kurir-simulator/`) dan `produksi.spec.ts`
7. Tangkapan `.playwright-mcp/plan-043/` (tidak di-commit), dengan nilai `renderInfo()` dicatat:
   - lori di gudang (sisi dan belakang), dengan palet di atas dek;
   - persimpangan jalan lingkar → jalan industri (siang dan malam);
   - setiap kilang dengan dok;
   - Pengedar: kad lori terkunci dan terbuka;
   - meja gudang dengan palet;
   - minimap di kawasan industri.

Padam skrip tangkapan sementara sebelum laporan. Commit ikut bahagian. Jangan merge, push atau sunting kontrak. Jangan mula 044.
