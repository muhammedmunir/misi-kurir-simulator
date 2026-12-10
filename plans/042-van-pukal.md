# Pelan 042 — Van + kerja pukal

**Status: DILULUSKAN (pemilik, 2026-12-10: "buat apa yang patut").** Garis dasar: `master` selepas commit pelan ini.

## Kenapa

`plans/HALA-TUJU.md` menyatakan: tanpa jenis kerja sendiri, van tiada makna. Sedan sudah membawa 10 parsel biasa. Jadi van datang bersama **kerja pukal**: kotak besar (kotak stok, alat ganti, bekalan) ke kedai, kafe, klinik dan kawasan industri. Kotak ini tidak muat dalam kenderaan lain.

| | Kereta (Sedan) | Van |
|---|---|---|
| Kerja | 10 parsel biasa ke mana-mana alamat | 3–6 kotak pukal ke premis perniagaan |
| Ganjaran | RM3–8 sebuah | RM18–45 sebuah |
| Di alamat | Bawa beberapa parsel sekali | Satu kotak sahaja di tangan, berjalan perlahan, tiada lari |
| Pemanduan | Lincah, 4.4 m | Lebih perlahan, pecutan lemah, 4.8 m, lebih mahal sekilometer |

## Cara kerja (BACA)

- **Ujian dahulu.** Kontrak ditulis perancang dan sudah merah. Untuk setiap bahagian, tulis ujian unit bahagian itu dahulu, pastikan ia gagal atas sebab yang betul, kemudian tulis kod. Laporan akhir menyenaraikan ujian merah → hijau.
- Buat **A → H** berturut-turut pada cawangan `c9/042-van-pukal` dari `master`. Commit ikut bahagian. **Jangan merge atau push.**
- **STOP hanya jika** perlu menyunting `src/__contract__/` atau `tests/contract/`, ada risiko simpanan pemain rosak, atau perlu memuat turun aset.
- **Tiada aset baharu.** Van ialah `public/models/car-kit/delivery.glb` (Kenney CC0, sama dengan trafik). Kotak pukal dan pekerja industri: prosedur atau model Mini sedia ada sahaja.
- Ujian unit biasa (bukan kontrak) boleh dikemas kini. Senaraikan setiap perubahan dengan format fail:baris, lama → baharu.
- **Playwright:** Chromium Playwright sahaja. Jalankan desktop dahulu, kemudian Pixel 7, berturutan, dengan `--workers=1` dan **satu pelayan dev**. Tangkapan dalam `.playwright-mcp/plan-042/`, tidak di-commit. Skrip tangkapan sementara mesti dipadam sebelum laporan, bukan dibiarkan untracked.
- UI ikut doktrin antislop dan gaya `.wh-panel`/kad Pengedar sedia ada. Teks BM pendek, ikut glosari Pelan 037.

## Kontrak (perancang; C9 tidak boleh menyunting)

- `src/__contract__/042-van-pukal.test.ts` (baharu). Antara muka penuh ada dalam pengepala fail.
- `tests/contract/e2e/van-pukal.spec.ts` (baharu, desktop): beli dan guna `van-kargo`; meja gudang menyenaraikan ≥ 3 kotak "pukal"; van dipandu dengan 4 roda dan badan bertekstur.
- `src/__contract__/041-kereta.test.ts` **dipinda perancang**: senarai `kind` sah kini termasuk `"van"`. Ujian lain 041 tidak berubah. Contohnya, `inboundBatchFor(van)` mesti kekal `INBOUND_BATCH`.
- Semua kontrak lain kekal hijau tanpa suntingan: 036, 041, 041b, 041c (`kereta-visual`), 041d (`skala-mini`), 009 dan rng `generateInbound` (turutan gulungan tidak berubah).

## A — Katalog dan garaj (tulen)

1. `kind` menerima `"van"`. Tambah satu van:

   | id | Nama | Tahap | Harga | topSpeed | accel | Tangki | perKm | Muatan L/kg |
   |---|---|---|---|---|---|---|---|---|
   | `van-kargo` | Van Kargo 2.0 | 1 | RM16,000 | 22 | 0.45 | 55 L | 0.45 L | 400 / 250 |

   Nilai boleh dilaras selagi kontrak lulus.
2. `garage.ts`: `recordFor` memberi `type: "van"`. Migrasi dan pembelian tidak memerlukan kod lain; kontrak mengesahkannya.
3. Sediakan pembantu `isCarLike(kind)` (kereta atau van), dan semak setiap `kind === "kereta"` (≈ 12 tempat: `interact.ts`, `vehicle.ts`, `PlayerController.tsx`, HUD, `EngineAudio`, kamera, pintu keluar, stesen minyak, `test-api.ts`). Van berkelakuan seperti kereta (masuk/keluar pintu, tiada condong, kamera kereta) kecuali pada perkara yang khusus van.
4. `ctx.vehicle` (`delivery-system.ts`, `interact-button.ts`, `store/delivery.ts`, `interact.ts`) menerima `"van"`. Mesej: "Keluar dari van dahulu", "Hantar parsel dalam van dahulu", "Ambil parsel dari van dahulu".

## B — Kotak pukal (tulen, `src/delivery/bulk.ts`)

1. `Packet.bulk?: boolean`. Rekod tanpa medan ini ialah parsel biasa.
2. `BULK_ZONE_IDS`: premis perniagaan sahaja, iaitu zon 1, 2, 3, 5, 6, 7 dan 8. Rumah Pak Abu (4) dan Flat Sri Mawar (9) dikecualikan.
3. `generateBulkInbound(count, destinations, senderAddress, deps, now)`:
   - isi padu `BULK_VOLUME` (cadangan 64–96 L, mesti melebihi muatan Sedan 62 L);
   - berat `BULK_WEIGHT` (cadangan 20–45 kg);
   - prabayar, tanpa COD, keutamaan biasa;
   - nama penerima ialah nama premis, bukan nama orang.

   **Jangan sentuh `generateInbound`**: turutan gulungan rng ialah kontrak.
4. `bulkBatchFor(model)`: van → `min(6, floor(min(maxVolume / BULK_VOLUME.max, maxWeight / BULK_WEIGHT.max)))`; lain → 0.
5. Ganjaran asas pukal `BULK_REWARD_MIN`–`MAX` (cadangan RM18–40) dalam `completeHandover`, menggantikan `rollDeliveryReward` untuk kotak pukal sahaja. Bonus reputasi kekal. XP pukal lebih tinggi daripada parsel biasa.

## C — Gudang

1. Peraturan isi semula di meja (gantikan syarat "inbound kosong"):
   - **van** (`ctx.bulkBatch > 0`): jika tiada kotak pukal dalam `inbound` dan kargo kosong → jana kumpulan pukal ke `BULK_ZONE_IDS`;
   - **lain:** jika tiada parsel biasa dalam `inbound` dan kargo kosong → jana `inboundBatch` parsel biasa seperti sekarang.

   Hasilnya tiada kebuntuan bila pemain bertukar kenderaan. Kotak pukal yang tertinggal kekal di rak.
2. `WarehousePanel`:
   - kotak pukal dilabel "Pukal" dengan isi padu dan berat, ditanda **"Perlu van"** (dikelabukan) bila kenderaan aktif bukan van;
   - parsel biasa boleh dimuat ke dalam van seperti biasa;
   - mesej ralat muatan ikut kenderaan ("Tiada ruang dalam van").
3. `dispatch`: kotak pukal **tidak** diangkat ke tangan (dimuat terus ke dalam van). Parsel biasa kekal diangkat seperti sekarang.

## D — Di alamat

1. `takeFromMotor`:
   - kotak pukal hanya boleh diambil dengan tangan kosong;
   - bila sebuah kotak pukal di tangan, tiada barang lain boleh diambil;
   - mesej: "Satu kotak pukal sahaja".
2. `footTargetSpeed(m, sprint, carrying, heavy)`: `heavy` → ≤ 75% laju membawa biasa, tiada lari. `foot.ts` menghantar `heavy` bila kotak pukal di tangan.
3. Serah terima kotak pukal di premis perniagaan: mood sentiasa `"home"`, iaitu premis buka, tiada tolak atau tiada orang. Bukti foto kekal wajib. Parsel biasa ke zon industri kekal `"absent"` seperti sekarang.
4. **Pekerja premis:**
   - di zon `receiverHome: false` (Pusat Industri Timur), seorang pekerja (model Mini sedia ada) muncul di pintu hanya bila ada kotak pukal untuk zon itu dalam kargo;
   - di premis lain, penerima sedia ada menerima kotak.
5. **Visual angkat:**
   - kotak pukal di tangan ialah kotak kadbod besar prosedur, dipegang dua tangan (klip `carry`), dan genggaman tidak menembusi kotak;
   - tiada guni;
   - semasa memandu, satu hingga tiga kotak kelihatan melalui pintu belakang van terbuka semasa memunggah (pilihan; langkau jika melebihi bajet draw call).

## E — Fizik dan model van

1. `car.ts`:
   - `carBody(kind)`: kereta 4.4 × 1.8 (kekal); van ≈ 4.8 × 1.9;
   - `carCircles`/`resolveCar` menerima `body` pilihan; tanpa `body` = kereta, seperti kontrak 041;
   - pintu keluar pemandu dan semakan parkir ikut badan van.
2. Fizik memakai casis kereta dengan laju/pecutan katalog van. Tiada condong. Belok lebih lebar daripada kereta jika mudah dicapai melalui parameter sedia ada.
3. `player-car-fit.ts`: `van-kargo` → `car-kit/delivery`, skala = `trafficCarSize` (kontrak 041d/042). `PlayerCar.tsx` memaparkan van dengan tekstur asal dan 4 roda berputar. Identiti kurier datang dari jalur amber di sisi, bukan kotak bumbung.
4. Kamera: van lebih tinggi. Semak jarak dan tinggi kamera supaya van dan jalan di hadapan kelihatan. `kereta-visual.spec.ts` kekal hijau.
5. Bajet render kekal: desktop ≤ 110, Pixel 7 ≤ 80.

## F — Pengedar dan HUD

1. Kad van di Pengedar, sama gaya dengan kereta. Tunjuk muatan "400 L · 250 kg" dan "Kerja pukal" sebagai kelebihan, serta kos sekilometer.
2. HUD: "Memandu Van". Petunjuk kerja menyebut kotak pukal bila berkenaan, contohnya "Hantar 4 kotak pukal".
3. Minimap/penanda alamat: kotak pukal menggunakan penanda alamat sedia ada. Tiada ikon baharu diperlukan.

## G — Simpanan

- Simpanan lama dimuat tanpa ralat: van ditambah belum dimiliki, `Packet.bulk` tiada = parsel biasa.
- Van dimiliki, aktif, dengan kotak pukal dalam kargo bertahan melalui simpan → muat semula. Tulis e2e biasa untuk ini.

## H — Dokumen

Kemas kini `CHANGELOG.md`, `DEVELOPMENT_STATUS.md` dan `plans/HALA-TUJU.md` (042 → Siap pada cawangan).

## Gate

1. `npm run typecheck`
2. `npx biome check src/`
3. `npm test`
4. `knip@6.44.1`, tiada dapatan baharu
5. Suite e2e penuh desktop-chrome, kemudian pixel-7, `--workers=1`, satu pelayan dev: `0 failed`
6. Binaan Pages (`VITE_BASE_PATH=/misi-kurir-simulator/`) dan `produksi.spec.ts`
7. Tangkapan `.playwright-mcp/plan-042/`, diukur dengan DIAG koordinat:
   - van pemain di sebelah van trafik (saiz sama)
   - panel gudang dengan kotak pukal (dan "Perlu van" bila menunggang motor)
   - kurier mengangkat kotak pukal (sisi), dengan tangan di kotak
   - serah terima kepada pekerja di Pusat Industri Timur
   - memandu van 20+ m/s, dengan kamera membingkai van

Laporan: hash setiap commit, output gate verbatim, ujian merah → hijau, dan perkara belum diukur. Jangan mula 043.
