# Pelan 034 — Pakej penuh: kerjaya & misi (ekspres, bonus reputasi, misi harian)

Pelaksana: **C9, dari mula hingga akhir, tanpa berhenti di tengah.** Penyemak: Claude, **sekali di hujung**. Cawangan `c9/034-pakej` (dicabang daripada master `9a4d375`).

## Kenapa

Gelung kerja, wang, reputasi dan bengkel sudah ada, tetapi setiap sesi terasa sama: muat, hantar, ulang. Pakej ini memberi **tujuan setiap sesi**: paket ekspres berhad masa, reputasi yang benar-benar menaikkan pendapatan, dan misi harian dengan ganjaran.

## Cara kerja (BACA)

- Buat **A → D** berturut-turut tanpa menunggu perancang. **SATU commit untuk seluruh pakej** selepas gate penuh lulus.
- **Jangan berhenti** bila tersekat: catat (fail:baris, dijangka/sebenar, apa yang dicuba), teruskan item lain.
- **STOP hanya jika:** perlu menyunting `src/__contract__/` atau `tests/contract/`; risiko simpanan pemain hilang/rosak; perlu muat turun aset.
- Ujian unit biasa boleh dikemas kini (senaraikan fail:baris, lama → baharu). Kemas kini `DEVELOPMENT_STATUS.md` dan `CHANGELOG.md` dalam commit yang sama.
- Playwright: desktop kemudian Pixel 7, **berturutan**, `--workers=1`, satu pelayan dev. Tangkapan dalam `.playwright-mcp/plan-034/` — **jangan commit**.
- UI ikut doktrin antislop (`CLAUDE.md`) dan gaya HUD/`.wh-panel` sedia ada. Teks BM, pendek.

Kontrak: `src/__contract__/034-kerjaya-misi.test.ts` (modul tulen baharu `src/delivery/express.ts` dan `src/career/missions.ts`).

## A — Paket ekspres

1. `express.ts`: `EXPRESS_WINDOW_MS` (3–6 minit sebenar), `expressDeadline(packet)` (masa `out_for_delivery` pertama dalam `history` + tempoh), `expressOutcome(packet, deliveredAt)` → `"tepat" | "lewat" | null`.
2. Penjanaan paket masuk: kira-kira 1 daripada 5 paket `priority: "express"` (gunakan `deps.rng` supaya ujian deterministik; medan `priority` sudah wujud). Paket ekspres hanya ditawarkan bila reputasi ≥ 20 (1 bintang).
3. UI: lencana "EKSPRES" pada kad paket di gudang dan HUD; kiraan detik `mm:ss` pada kad misi HUD semasa menghantar paket ekspres; warna amaran bila < 60 s. `aria-label` pada pemasa.
4. Lewat: paket masih boleh dihantar (tanpa bonus), reputasi −1 (tambahan pada `reputationDelta` Pelan 029; jangan ubah kontrak 029 — gunakan fungsi baharu yang membungkus).

## B — Ganjaran dengan bonus

1. `rewardWithBonuses(base, { express, reputation })`: ekspres tepat ≤ ×2 (dicadangkan ×1.5), lewat = asas; reputasi monoton, maksimum +25% pada 100 (dicadangkan +5% setiap bintang); dibundarkan ke sen.
2. Gunakan dalam `deliverPacket` (`src/delivery/handover.ts`) supaya wang, `tally` dan mesej serahan konsisten. Mesej contoh: `"Diserahkan! RM9.00 (ekspres +50%) | +40 XP"`.
3. Kontrak 005-5 S3 (`confirmHandover` = `rollDeliveryReward(() => 0.5)`) mesti kekal lulus: reputasi 0 + paket biasa = asas.

## C — Misi harian

1. `missions.ts`: `DAILY_MISSION_COUNT` (dicadangkan 3), `dailyMissions(dayIndex)` deterministik (jenis berbeza; contoh jenis `MissionEvent`: `delivered`, `parkedProper`, `expressOnTime`, `codCollected`), `advanceMission(m, event)`, `isMissionComplete(m)`.
2. Hari permainan = `floor(worldMinutes / MINUTES_PER_DAY)` (sedia ada dalam `world/daytime`). Bila hari bertukar, misi baharu dijana; misi lama yang belum siap hilang.
3. Acara dicetuskan di tempat yang sudah wujud: serahan berjaya, `recordParking` dalam kotak, ekspres tepat, COD dikutip. Bila misi siap: wang + XP dikreditkan **sekali**, notis `"Misi selesai: … +RM… +… XP"` (`role="status"`).
4. **Simpanan:** tambah medan PILIHAN `career?: { day: number; missions: Mission[] }` dalam simpanan. Simpanan lama tanpa medan ini dimuat seperti biasa (misi hari semasa dijana). `SAVE_VERSION` kekal 1; validasi mesti menerima ketiadaan medan dan menolak bentuk rosak tanpa membuang simpanan lain. Ujian regresi: simpanan v1 lama (fixture sedia ada) dimuat tanpa ralat; misi + kemajuan kekal selepas muat semula; ganjaran misi tidak dikreditkan dua kali selepas muat semula.
5. UI: senarai misi dalam panel Profil (Pelan 029) dan ringkas dalam ringkasan manifest (bilangan siap / jumlah), tanpa menambah medan pada `ManifestSummary` (kontrak 005-6 mengunci bentuknya).

## D — Kemasan

1. **Panel gudang di telefon:** baris paket yang ditatal bertindih dengan tajuk "Meja Sortir" (lihat `.playwright-mcp/plan-033/bengkel-pixel-7.png`, "Klinik Desa Sejahtera · Hafiz" di atas tajuk). Betulkan supaya tajuk melekat (sticky) dengan latar legap atau kandungan bermula di bawahnya. Bukti potret 360×640 sebelum/selepas.
2. Bengkel landskap perlu ditatal: pastikan butang terakhir boleh dicapai dan tidak tertutup kawalan sentuh.

## Gate akhir (sebelum satu commit)

tsc; biome src/ (kod keluar 0); vitest SEMUA (termasuk kontrak 034); knip@6.44.1 tanpa baris baharu berbanding `9a4d375`; Playwright penuh dua profil berturutan; bajet render (desktop ≤ 110, Pixel 7 ≤ 80).

E2E biasa baharu `tests/e2e/kerjaya-misi.spec.ts`, kedua-dua profil: set reputasi ≥ 20 melalui `__mks`, muat paket sehingga ada ekspres (RNG tetap), hantar tepat masa → wang = asas × bonus, misi `delivered` bertambah; siapkan satu misi → notis + wang sekali; muat semula → misi dan kemajuan kekal, tiada kredit berganda. Gunakan input sebenar untuk berjalan/menekan E; teleport hanya untuk menjimatkan perjalanan jauh.

## Laporan akhir

Hash commit, gate, nilai akhir (tempoh ekspres, gandaan, jadual bonus reputasi, senarai jenis misi + ganjaran), keputusan ujian keserasian simpanan lama, laluan tangkapan (lencana ekspres + pemasa HUD, notis misi, Profil dengan misi, ringkasan manifest, panel gudang potret sebelum/selepas, Bengkel landskap), dan apa-apa yang dilangkau.
