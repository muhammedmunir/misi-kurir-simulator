# Pelan 048 — Penghantaran bersama dalam bilik online

**Status: SIAP (2026-12-13).** Gate tempatan 1–8 lulus; Actions `online.yml` 49115490667 lulus (10 passed, 2 skipped; `penghantaran-worker` dan `geganti-worker` lulus pada Worker sebenar). Merge `--no-ff` d19ea9f. Pemilik perlu deploy semula Worker. Isu terbuka (ke 049/pelan aksesibiliti): papan bilik menutup sebahagian panduan arah di Pixel 7 landskap; audit kontras + axe papan/lobi belum dijalankan; `confirmHandover` online senyap jika tindakan lain masih menunggu. Garis dasar: `master` selepas commit pelan ini. Rujukan: `plans/045-seni-bina-online.md` §4, §5, §6, §9; `plans/047a-bilik-online.md` dan `plans/047b-pemain-kelihatan.md` (SIAP).

Cawangan: `c9/048-penghantaran-bersama`.

## Keputusan pemilik (2026-12-13)

| Perkara | Keputusan |
|---|---|
| Sumber parsel | Satu kolam parsel bilik yang bernih; siapa muat dulu dia dapat, pelayan menolak yang kedua |
| Aliran | Biasa + COD: muat di gudang, pandu, serah di pintu (foto bukti), COD dengan kira baki — disahkan pelayan. Ekspres, pukal/palet dan mood pelanggan ditangguhkan |
| Kemajuan orang lain | Senarai ringkas: bilangan parsel dihantar dan wang setiap pemain, dikemas kini pelayan |
| Kos jalan | Tiada kos dalam online: tenaga tidak berkurang, tiada pam/cas/servis. Wang hanya bertambah daripada penghantaran |

Wang dan XP online dipegang pelayan setiap pemain (045 §5), bermula RM500 / 0 XP, kekal sepanjang hayat bilik (24 jam selepas kosong).

## Kenapa

047b membawa pemain ke bandar yang sama tetapi tiada kerja. 048 menjadikan bilik satu gudang bersama: pemain berebut parsel yang sama dan melihat kemajuan satu sama lain. Pelayan memegang kuasa ke atas parsel, ganjaran dan wang, jadi pelanggan yang diubah suai tidak boleh menambah wang sendiri.

## Skop

**Termasuk:** mesej `act`/`result`/`pool`/`board`; modul dikongsi `src/bersama/` (kolam bilik, peraturan muat/hantar, dompet); integrasi Durable Object dan pelayan bilik tiruan dengan glue yang sama; sistem penghantaran solo dipasang semula dalam dunia online (gudang, alamat, serah terima, anak panah) dengan langkah berkuasa melalui pelayan; wang online di bar, "Papan bilik" di bandar, kiraan + wang dalam senarai lobi; API ujian `travelTo`.

**Tidak termasuk:** ekspres, pukal, palet, mood pelanggan (tiada/menolak/jiran), reputasi online; pembelian kenderaan, kos tenaga, pam/cas; sambung semula automatik dan isu kedudukan lama selepas masuk semula ke bandar (049); had harian (049); ekonomi kekal/akaun (050+); perubahan mod solo atau format simpanan; deploy (pemilik).

## Kontrak (C9 tidak boleh menyunting)

- `src/__contract__/048-penghantaran-bersama.test.ts` — A–H: protokol `act`, kolam bilik (saiz, isian semula, benih), muat (siapa cepat, jarak, kenderaan, had muatan), hantar (zon, berjalan kaki, COD, ganjaran, dompet, papan), lepas, snapshot hibernasi, `parcelToPacket`/`mergePool`, sempadan import transitif `src/bersama`.
- `tests/contract/e2e/penghantaran-worker.spec.ts` — konfigurasi online (Actions, Worker sebenar) **dan** tempatan (pelayan tiruan): dua WebSocket Node; kolam, siapa cepat, `jauh`/`turun`/`baki`, hantar COD, papan, lepas, keluar bilik memulangkan muatan, `result` hanya kepada pelaku.
- `tests/contract/e2e/main-bersama-hantar.spec.ts` — konfigurasi online-tempatan sahaja (desktop): A di bandar 3D, B di lobi; imbas/muat/bertolak, serah COD, wang di bar, "Papan bilik", senarai lobi B, tiada `fix` sepanjang `travelTo`.
- Bukti perancang (worktree sementara, lakaran di §A–§B): kontrak unit 25/25; suite penuh 96 fail / 1027 ujian lulus; `tsc --noEmit` bersih; `typecheck:server` bersih untuk rantai `src/bersama` (selepas `include` ditambah — ralat yang tinggal hanya cabang `act` dalam `bilik.ts` yang belum ditulis). Spec Worker lulus terhadap pelayan tiruan lakaran (9.0 s); mutasi "`result` disiar kepada semua" menggagalkannya. Spec 3D tempatan belum dibuktikan (perlu UI); kedua-dua spec e2e lulus `tsc --strict`.
- Kontrak 047a/047b tidak berubah. `PROTOCOL_VERSION` kekal 1 (Pages produksi tiada butang online; tiada pelanggan lama). `welcome` tidak menambah medan — kolam dan papan dihantar sebagai mesej berasingan selepasnya. `onlineDemo` tiada dompet, jadi kontrak `bandar-online-bajet` "tiada RM" kekal.

## A — Protokol `src/online/protocol.ts`

Sempadan 047a S kekal (hanya `./` atau `@/online/`).

| C→S / S→C | `t` | Isi |
|---|---|---|
| C→S | `act` | `{ a: "load", id, vm }` — `vm` = id model katalog kenderaan aktif; `{ a: "deliver", id, change? }` — `change` = baki COD yang dipilih (0–100); `{ a: "drop" }` |
| S→C | `pool` | `p: Parcel[]` — kolam bilik penuh, `Parcel = { id, tn, zone, name, w, v, cod }` |
| S→C | `board` | `p: [id, delivered, money][]` — pemain **bersambung** dalam susunan senarai bilik |
| S→C | `result` | kepada pelaku sahaja: `{ a, id?, ok: true, money, xp, reward?, xpReward? }` atau `{ a, id?, ok: false, e }` |

- `id` dan `vm`: `^[A-Za-z0-9-]{1,40}$`. `change`: nombor terhingga 0–100. `a` lain → `null` (DO tolak `mesej` dan tutup, seperti 047a).
- `ActError` dan `actErrorText` (BM): `diambil` "Parsel sudah diambil pemain lain.", `jauh`, `penuh`, `turun`, `baki` (= "Baki salah — kira semula", sama dengan solo), `bukan-milik`, `kenderaan`. Teks selain `baki` bebas asalkan BM, jelas dan berbeza.

## B — Modul dikongsi `src/bersama/`

Folder baharu kerana logik penghantaran (`@/warehouse`, `@/delivery`, `@/lib/delivery-system`, `@/data/economy`, `@/vehicles/catalog`) tidak boleh diimport oleh `src/online` (047a S). Kontrak H menyemak rantai import transitif: tiada React, three, zustand, `@/store`, `window.`/`document.`/`localStorage.`, dan tiada pakej luar. `server/tsconfig.json` `include` menambah `../src/bersama`.

`room-delivery.ts` — `RoomDelivery(seed, snapshot?)`:
- Kolam: `POOL_SIZE` 10 dijana dengan `generateInbound` sedia ada (reputasi 0 → tiada ekspres) ke `ONLINE_DESTINATIONS` (zon `delivery` dengan `receiverHome !== false`; Pusat Industri Timur dikecualikan kerana tiada penerima). `createId` = kaunter bilik (`p1`, `p2`, …; tidak pernah berulang), rng bernih (contoh mulberry32) yang **keadaannya** disimpan dalam snapshot. Isi semula hingga 10 apabila kolam < `POOL_REFILL_BELOW` 4 selepas muat.
- `act` muat: semakan mengikut susunan `kenderaan` (`modelOf(vm)` tiada) → `jauh` (tiada kedudukan, kedudukan > `ACT_MAX_AGE_MS` 10 s, atau > `ACT_RADIUS` 8 m dari `ONLINE_DESK`) → `diambil` (tiada dalam kolam) → `penuh` (jumlah berat/isi padu muatan pemain + parsel melebihi `model.cargo`). Boleh dari atas kenderaan.
- `act` hantar: `bukan-milik` (bukan dalam muatan pelaku) → `jauh` (pintu zon sasaran parsel) → `turun` (`vk` kedudukan terakhir bukan `kaki`) → `baki` (COD dan `change` ≠ `codChange(cod)`; parsel kekal). Berjaya: `rollDeliveryReward(rng)` (RM3–8 bulat), XP `25 + floor(rng × 25)`, dompet `{ money, xp, delivered }` dikemas kini; `board: true`.
- `act` lepas / `drop(id)`: semua muatan pemain kembali ke hujung kolam; dompet kekal.
- `wallet(id)` lalai `{ STARTING_MONEY, 0, 0 }`; `board(ids)` ikut susunan diberi; `snapshot()` boleh disiri JSON, < 16 KB, dan memulihkan rng supaya tindakan seterusnya sama tepat.

`online-parcel.ts` (pelanggan): `parcelToPacket(parcel, now)` → `Packet` `received` melalui `createPacket` (alamat/kod kawasan dari zon, `cod` > 0 → `paymentMethod: "cod"`); `mergePool(session, pool, now)` → `inbound` = kolam mengikut susunan kolam, paket sedia ada dikekalkan (status imbasan tempatan), `targets` = kolam + kargo; `cargo` tidak disentuh.

## C — Pelayan (`server/src/bilik.ts`) dan pelayan tiruan

Glue dikongsi supaya DO dan `scripts/bilik-tiruan.ts` berkelakuan sama (cadangan: `src/bersama/room-host.ts` yang menggabungkan `RoomCore` + `RoomDelivery` dan memulangkan `Outbound[]`; kedua-dua pelayan hanya menghantar). Peraturan:
- `init`: benih 32-bit dari `crypto.getRandomValues`. `StoredRoom` menambah `delivery: RoomDeliverySnapshot`; bilik lama tanpa medan itu → `RoomDelivery` baharu.
- `hello` ok: `welcome` (dan `join` kepada yang lain) seperti dahulu, kemudian `pool` kepada pemain baharu, kemudian `board` kepada **semua** ahli.
- `act`: hanya ahli (bukan ahli → `mesej` + tutup). Kedudukan = `room.posOf(socket)` (kedudukan sah terakhir 047b). Balasan `result` kepada pelaku; `pool: true` → `pool` kepada semua ahli; `board: true` → `board` kepada semua ahli. Simpan ke storan DO hanya apabila keadaan berubah (muat/hantar berjaya, lepas yang memulangkan parsel).
- Soket keluar bilik (bukan diganti tab lain): `leave` seperti dahulu, kemudian `drop(playerId)` → `pool` (jika berubah) dan `board` kepada yang tinggal; simpan.
- Had kadar 45/3 s kekal (merangkumi `act`). Jangan log nama, kedudukan atau kandungan parsel.

## D — Pelanggan

**Keadaan:** `online-client` menyimpan `pool`, `board` dan dompet sendiri (dari `result` dan `board`) dalam store online (bukan `useGameStateStore`). Keadaan ini dikosongkan oleh `leaveRoom`.

**Dunia online** memasang semula `DeliveryZones`, `Receiver`, `DeliverySystemController`, `InteractionPrompt`, `WarehousePanel`, `HandoverPanel`, `NavArrow`. `FuelPanel`, `ChargePanel`, kedai kenderaan, autosave dan wang/tahap solo HUD kekal tersembunyi; pengawal 047b (`saveNow`, `drainActive`) kekal. Mod solo tidak berubah.

- **Gudang:** `interact` pada meja tidak menjana parsel tempatan dalam online (contoh: `inboundBatch: 0`); `session.inbound` = `mergePool` setiap kali `pool` diterima dan semasa masuk bandar. "Imbas" tempatan. "Muat" → hantar `pos` terkini dahulu, kemudian `act load { id, vm: activeVehicleId }`; butang dinyahaktif semasa menunggu; `result` ok → `loadOntoVehicle` tempatan; gagal → mesej `actErrorText` dalam panel (teks, bukan hanya warna). "Bertolak" tempatan.
- **Serah terima:** pelanggan sentiasa "home" (zon tanpa penerima tiada dalam kolam). Butang "Penerima tiada" disorok dalam online. "Ambil bukti" dan pilihan baki COD tempatan seperti solo; "Serahkan parsel" → `pos` terkini + `act deliver { id, change }`; ok → parsel `delivered`, mesej dan ringkasan manifest menggunakan `reward`/`xpReward` pelayan; gagal → mesej `actErrorText`, serah terima kekal terbuka. Tiada `addMoney`/XP tempatan dalam online.
- **Manifest selesai** di gudang: tempatan seperti solo (ringkasan). Selepas ditutup, hantar `act drop` sebagai pengawal (no-op jika kosong).
- **"Keluar ke lobi":** hantar `act drop` sebelum `leaveOnlineWorld` (parsel yang belum dihantar kembali ke kolam).
- **Bar "Bilik online":** teks "Bilik KOD · N pemain" + wang sendiri `formatRinggit` (hanya selepas `board` diterima; `onlineDemo` tiada dompet → tiada "RM"), butang "Papan bilik" (`aria-expanded`, ≥ 44 px) membuka `list` "Papan bilik": satu `listitem` setiap pemain bersambung, "Nama · N parsel · RM…", pemain sendiri ditanda "(anda)". Tiada limpahan mendatar 360 px / landskap Pixel 7.
- **Lobi:** setiap `listitem` "Pemain dalam bilik" menambah "N parsel · RM…" (047a `toContainText("(anda)")` kekal). Ujian komponen sendiri C9 dikemas kini.

## E — API ujian dev

- `travelTo(zoneId): Promise<void>` — berjalan kaki dari kedudukan semasa ke titik interaksi zon dalam lompatan ≤ 8 m setiap 1000 ms (had `kaki` 047b ≈ 10.25 m/s), menghantar `pos` serta-merta selepas setiap lompatan, selesai apabila `nearbyZoneId === zoneId`. Juga berfungsi dalam solo (tanpa soket).
- `goTo` kekal teleport (047b menggunakannya untuk menguji `fix`).

## F — Konfigurasi ujian dan dokumen

- `playwright.config.ts`: `testIgnore` juga `main-bersama-hantar.spec.ts` dan `penghantaran-worker.spec.ts`.
- `playwright.online.config.ts` (Actions): `testMatch` `(main-bersama|geganti-worker|penghantaran-worker)\.spec\.ts$`.
- `playwright.online-tempatan.config.ts`: `testMatch` semua lima: `main-bersama`, `main-bersama-bandar`, `main-bersama-hantar`, `geganti-worker`, `penghantaran-worker`.
- `scripts/bilik-tiruan.ts` menggunakan glue §C yang sama.
- `DEVELOPMENT_STATUS.md`, `CHANGELOG.md`, `TECHNICAL_DECISIONS.md` (kolam bilik, rng bernih dalam snapshot, `src/bersama`, glue dikongsi), `server/README.md` (deploy semula Worker oleh pemilik selepas merge).

## Gate

1. `npx tsc --noEmit` dan `npm run typecheck:server`.
2. `npx biome check src/ server/`.
3. `npm test` — 0 gagal.
4. Knip@6.44.1 berbanding asas — tiada dapatan baharu.
5. Playwright konfigurasi utama `--project=desktop-chrome --workers=1 --retries=0` suite penuh, kemudian `--project=pixel-7` — 0 failed. Laporkan `[bandar-online …]` dan `[render-budget …]` kedua-dua profil (bajet bandar online desktop ≤ 110, Pixel 7 ≤ 80 — kini dengan zon penghantaran dipasang).
6. Binaan Pages tanpa `VITE_ONLINE_URL` + `produksi.spec.ts`.
7. `npm run test:online-tempatan` — 0 failed (8 ujian desktop: 4 lobi + bandar + hantar + geganti + penghantaran).
8. Tangkapan `.playwright-mcp/plan-048/`: bar dengan wang dan "Papan bilik" terbuka (desktop, Pixel 7 potret + landskap), panel gudang online, lobi dengan kiraan.
9. **Actions:** bukan gate tempatan. C9 melapor "sedia untuk Actions"; perancang push cawangan selepas kebenaran pemilik dan menyemak `online.yml` (lobi + geganti + penghantaran-worker).

**STOP dan lapor verbatim jika:** kontrak bercanggah atau mustahil; mana-mana kontrak lama gagal; bajet draw call bandar online melebihi had selepas zon dipasang. Jangan sunting `src/__contract__/` atau `tests/contract/`. Jangan merge, push, deploy atau mula 049.
