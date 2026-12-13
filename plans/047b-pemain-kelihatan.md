# Pelan 047b — Pemain saling kelihatan dalam bandar online

**Status: SIAP (`master` c1161d9, 2026-12-13; Actions 49067694074 lulus: lobi + geganti Worker sebenar). DILULUSKAN (pemilik, 2026-12-12: "lulus, beri prompt C9").** Garis dasar: `master` selepas commit pelan ini. Rujukan: `plans/045-seni-bina-online.md` §4, §5, §9 dan `plans/047a-bilik-online.md` (SIAP).

Cawangan: `c9/047b-pemain-kelihatan`.

## Keputusan pemilik (2026-12-12)

| Perkara | Keputusan |
|---|---|
| Apa yang dibuat di bandar | Jalan bebas sahaja: tiada misi, wang atau simpanan |
| Kenderaan | Dipilih di lobi; semua kenderaan katalog terbuka; tiada kaitan dengan simpanan solo |
| Rupa pemain lain | ≤ 3 terdekat dalam 40 m dilukis ringkas (kenderaan + penunggang); selebihnya dalam 150 m satu `InstancedMesh` penanda |
| Nama | Label nama untuk ≤ 3 terdekat; titik minimap untuk semua dalam 150 m |

## Kenapa

047a hanya ada lobi. 047b membawa pemain bilik ke bandar yang sama supaya mereka nampak satu sama lain bergerak. Ini juga meletakkan asas untuk 048: pelayan sudah tahu kedudukan munasabah setiap pemain sebelum penghantaran bersama disahkan.

## Skop

**Termasuk:** mesej `pos`/`snap`/`fix`, semakan kewajaran kedudukan di pelayan, interpolasi di pelanggan, LOD §9, label nama dan titik minimap, pemilih kenderaan dan butang "Masuk bandar" di lobi, mod "dunia online" (tanpa misi/wang/simpanan), API ujian dev untuk pemain palsu.

**Tidak termasuk:** penghantaran bersama, wang/XP online (048); sambung semula automatik selepas rangkaian putus (049); sembang; perubahan mod solo atau format simpanan; deploy (pemilik).

## Kontrak (C9 tidak boleh menyunting)

- `src/__contract__/047b-pemain-kelihatan.test.ts` — A–F: presence, protokol `pos`, `RoomCore.pos`, trek interpolasi, LOD, dunia online tidak menyentuh simpanan solo.
- `tests/contract/e2e/bandar-online-bajet.spec.ts` — konfigurasi utama (tempatan, kedua-dua profil): 7 pemain palsu, LOD, label, bajet draw call desktop ≤ 110 / Pixel 7 ≤ 80, tiada wang, "Keluar ke lobi".
- `tests/contract/e2e/main-bersama-bandar.spec.ts` — konfigurasi online sahaja (Actions, desktop): dua pemain nampak, bergerak, lompatan ditolak, keluar memudar.
- Perancang membuktikan kontrak unit dalam worktree sementara: lakaran 26/26 hijau, suite penuh 94 fail / 1000 ujian lulus, `tsc` bersih (termasuk dua spec e2e). Kontrak e2e belum dibuktikan (perlu pemapar dan Worker). Nota lakaran: `useOnlineWorld` diimport oleh `save-game.ts` dan `gamestate.ts` (baca semasa panggilan, jadi import bulat selamat); C9 bebas memecahkannya ke modul bendera sendiri.
- Kontrak 047a tidak berubah: `PROTOCOL_VERSION` kekal 1 (Worker belum pernah di-deploy, jadi tiada pelanggan lama), `welcome` tidak menambah medan.

## A — Modul tulen `src/online/` (dikongsi pelayan)

Sempadan 047a S terpakai: hanya import `./` atau `@/online/`, tiada `window`/`document`/`localStorage`.

| Fail | Isi |
|---|---|
| `presence.ts` | `INTEREST_RADIUS` 150, `ONLINE_SPAWN` (0, 0), `SPAWN_RADIUS` 40, `FIX_INTERVAL_MS` 1000, `REMOTE_KINDS` (`kaki`, `basikal`, `motor`, `kereta`, `van`, `lori`), `KIND_MAX_SPEED` (m/s), `WORLD_BOUNDS`, `PosMessage`, `roundPresence`, `plausibleMove` |
| `protocol.ts` | `ClientMessage = HelloMessage \| PosMessage`; `parseClientMessage` mengesahkan `pos` (nombor terhingga, dalam `WORLD_BOUNDS`, `vk` dalam `REMOTE_KINDS`, `|s| ≤ 60`, `seq` integer ≥ 0). `ServerMessage` + `snap` (`p: [id, x, z, h, vk, s][]`) dan `fix` (`x`, `z`, `h`) |
| `room-core.ts` | `pos(socket, msg, now)`, `posOf(socket)`, `restorePos(socket, stored)`. Kedudukan ikut **soket**, bukan pemain: tab pengganti dan `leave` memadamnya |
| `remote-track.ts` | Penimbal sampel (≤ 10), `sampleTrack(track, now)`: paparan 150 ms di belakang, lerp + heading lengkok terpendek, ekstrapolasi ≤ 300 ms selepas sampel terakhir, pudar linear 3–4 s, `null` pada ≥ 4 s |
| `remote-lod.ts` | `pickLod(self, remotes)` → `{ full, markers, labels }` ikut jarak (seri: id), had 150 m |

Peraturan `RoomCore.pos` (diuji kontrak C):
- Soket bukan ahli, atau `seq` ≤ `seq` terakhir diterima → abai.
- Tiada kedudukan lagi: terima hanya dalam `SPAWN_RADIUS` dari `ONLINE_SPAWN`; jika tidak → `fix` ke `ONLINE_SPAWN` (h 0).
- Ada kedudukan: `plausibleMove` (had = max(laju jenis lama, baharu) × 1.5 × dt + 2 m, dt ≤ 10 s). Gagal → tiada geganti, garis dasar kekal, `fix` ke garis dasar paling kerap sekali setiap `FIX_INTERVAL_MS` setiap soket.
- Diterima → simpan (dibundarkan `roundPresence`) dan geganti `snap` satu entri kepada soket ahli lain **yang sudah ada kedudukan** dalam 150 m. Bukan kepada diri.
- Geganti dipacu peristiwa (tiada pemasa DO): mesej keluar percuma dan DO boleh hibernasi apabila semua diam.

## B — Pelayan `server/`

- `Bilik.webSocketMessage`: selepas `hello` diterima, mesej `pos` masuk ke `room.pos`. Mesej lain sebelum `hello` → `mesej` dan tutup (seperti sekarang). Hash rahsia tidak dikira semula untuk `pos`.
- Kedudukan tidak ditulis ke storan DO (kuota tulis percuma). Simpan dalam **lampiran soket** (`serializeAttachment({ socket, pos })`) setiap kali diterima. Konstruktor memulihkan `restorePos` daripada `ctx.getWebSockets()`.
- Had kadar 45/3 s sedia ada kekal. Pelanggan menghantar 5 Hz bergerak, 1 Hz diam, 0 apabila tab tersembunyi.
- Log: jangan log kedudukan atau nama.

## C — Pelanggan: dunia online

`src/lib/online-world.ts`:
- `useOnlineWorld` zustand `{ active, vehicleId }`.
- `enterOnlineWorld(vehicleId)`: id tidak dalam `VEHICLE_CATALOG` → `false`. Jika sah: simpan salinan keadaan `useGameStateStore`, `useDeliveryStore` dan `getWorldState()` dalam memori; pasang profil online (pemain baharu bernama nama samaran, satu kenderaan = pilihan, tenaga penuh, `activeVehicleId` = pilihan); `restoreWorld` dengan pemain berjalan kaki di `ONLINE_SPAWN` dan kenderaan di `MOTOR_START`; `active: true`.
- `leaveOnlineWorld()`: pulihkan ketiga-tiga salinan tepat (kontrak F membandingkan JSON keadaan gamestate) dan `active: false`.
- Pengawal: `saveNow` pulang `false` tanpa menulis semasa `active`; `drainActive` pulang `false` (tiada amaran tenaga rendah) tanpa mengurangkan tenaga; `startAutosave` tidak dipanggil dalam dunia online.

`GameScene3D` dalam dunia online tidak memasang: `DeliveryZones`, `Receiver`, `DeliverySystemController`, `InteractionPrompt` (melainkan naik/turun kenderaan memerlukannya — C9 sahkan), `WarehousePanel`, `FuelPanel`, `ChargePanel`, `NavArrow`, autosave. Dunia statik, trafik NPC tempatan, `Minimap` dan cuaca kekal. `HUD` menyorok wang, tahap, misi dan menu jeda solo; ganti dengan bar `region` "Bilik online": teks "Bilik KOD · N pemain" dan butang "Keluar ke lobi" (≥ 44 px). Tiada nama pemain dalam bar.

Penghantar `pos` (`src/lib/online-presence.ts` atau dalam `online-client.ts`): baca `playerState` (kedudukan, heading, laju, `isOnFoot`, jenis kenderaan aktif) pada 5 Hz jika bergerak > 0.05 m atau berpusing > 0.02 rad, 1 Hz jika diam, berhenti apabila `document.visibilityState === "hidden"`. `seq` menaik. Terima `snap` → `pushSample` ke trek setiap id; `fix` → alihkan pemain (dan kenderaan jika menunggang) ke titik itu, laju 0. `leave` → buang trek.

"Keluar ke lobi": `leaveOnlineWorld()` lalu `Scene.ONLINE`; soket bilik **tidak** ditutup. "Keluar bilik" di lobi kekal seperti 047a. Jika soket tertutup ketika dalam dunia → keluar dunia, kembali ke lobi dengan `alert` 047a.

## D — Lobi

Dalam bilik (selepas `welcome`): `radiogroup` "Kenderaan", satu `radio` setiap model katalog (label = `name`; kumpul ikut `kind` dibenarkan), lalai `SCOOTER_ID` ("E-Skuter Gen-2"); butang "Masuk bandar" → `enterOnlineWorld(id)` lalu `Scene.GAME`. Sasaran sentuh ≥ 44 px; tiada limpahan mendatar 360 px dan landskap Pixel 7. Pilihan terakhir boleh disimpan dalam `localStorage` `mks-online-kenderaan` (bukan simpanan solo).

## E — Paparan pemain lain

Komponen `RemotePlayers` di dalam `Canvas`, satu `useFrame`:
- `sampleTrack` setiap trek, kemudian `pickLod(diri, …)`.
- **Penuh (≤ 3):** kenderaan + penunggang ringkas mengikut `vk` (`kaki` = figura berdiri). Sasaran ≤ 2 draw call setiap seorang (geometri dicantum, `merged-model.ts` sedia ada boleh diguna). Tiada GLB Mixamo (tidak di-commit). Warna badan dari palet 8 warna ikut hash id.
- **Penanda:** satu `InstancedMesh` (kapasiti 8) untuk semua yang lain; `count` dikemas kini setiap bingkai.
- Kelegapan ikut `opacity` trek (bahan `transparent` hanya bila < 1).
- **Label:** ≤ 3 elemen DOM teks (overlay HTML, bukan kanvas WebGL), kedudukan diunjur setiap bingkai, `aria-hidden` tidak perlu — teks nama mesti boleh dicari `getByText`. Nama dipapar sebagai teks React (bukan HTML).
- **Minimap:** titik bagi setiap pemain lain dalam 150 m (warna sama dengan badan), dilukis dalam gelung kanvas sedia ada.

## F — API ujian dev (`src/dev/test-api.ts`)

- `onlineDemo(others)`: `enterOnlineWorld(SCOOTER_ID)` + `Scene.GAME` tanpa soket; pemain palsu "Demo 1"…"Demo N" disuap melalui fungsi pengendali `snap` yang sama dengan rangkaian (≥ 1 Hz). Susunan 7: Demo 1–3 dalam 40 m dari `ONLINE_SPAWN`, Demo 4–7 antara 40 dan 150 m. Bar menunjuk "Bilik DEMO · 8 pemain" (kod demo bukan kod sah; tiada rangkaian). "Keluar ke lobi" menghentikan suapan.
- `onlineWorld()`: `{ active, remotes: [{ id, name, x, z, vk, lod, label, opacity }] }` dari keadaan yang sama dengan pemapar (bukan kiraan berasingan).
- `goTo` dan `state()` sedia ada mesti berfungsi dalam dunia online (kontrak online menggunakan `goTo` sebagai lompatan).

## G — Konfigurasi ujian dan dokumen

- `playwright.config.ts`: `testIgnore` juga mengecualikan `main-bersama-bandar.spec.ts`. `bandar-online-bajet.spec.ts` berjalan dalam suite utama.
- `playwright.online.config.ts`: `testMatch` merangkumi `main-bersama.spec.ts` dan `main-bersama-bandar.spec.ts`.
- `DEVELOPMENT_STATUS.md`, `CHANGELOG.md`, `TECHNICAL_DECISIONS.md` (geganti dipacu peristiwa, lampiran soket untuk kedudukan, `fix`), `server/README.md` (tiada langkah deploy baharu kecuali deploy semula).

## Gate

1. `npx tsc --noEmit` dan `npm run typecheck:server`.
2. `npx biome check src/ server/`.
3. `npm test` — 0 gagal.
4. Knip@6.44.1 berbanding asas — tiada dapatan baharu.
5. Playwright konfigurasi utama `--project=desktop-chrome --workers=1 --retries=0` suite penuh, kemudian `--project=pixel-7` — 0 failed. Laporkan nilai `[bandar-online …]` dan `[render-budget …]` kedua-dua profil. Satu pelayan dev sahaja; Playwright dikunci 1.65.1 — jangan `npm install` versi lain atau `npx playwright install`.
6. Binaan Pages tanpa `VITE_ONLINE_URL` + `produksi.spec.ts`; butang "Main bersama" tiada.
7. Tangkapan `.playwright-mcp/plan-047b/` dengan `onlineDemo(7)`: desktop, Pixel 7 potret dan landskap (bar, label, penanda, minimap); lobi dengan pemilih kenderaan (Vite dengan `VITE_ONLINE_URL` ke port tertutup boleh menunjukkan lobi luar bilik sahaja — pemilih dalam bilik cukup ditunjukkan oleh ujian unit komponen).
8. **Online e2e:** bukan gate tempatan. C9 melapor "sedia untuk Actions"; perancang push cawangan selepas kebenaran pemilik dan menyemak `online.yml`.

**STOP dan lapor verbatim jika:** kontrak bercanggah atau mustahil; mana-mana kontrak lama gagal; bajet draw call tidak dapat dicapai dengan LOD di atas. Jangan sunting `src/__contract__/` atau `tests/contract/`. Jangan merge, push, deploy atau mula 048.

## Pindaan 1 (2026-12-13)

Larian `online.yml` 49018377566 pada `b304cc8`: 8 lulus, 1 gagal. Ujian `main-bersama-bandar.spec.ts` gagal pada `enterCity(b, "Basikal")`: `canvas[data-engine]` tiada dalam 5 s. Trace menunjukkan pemain A masuk bandar dan dilukis sempurna. Bagi B, modul statik permainan dimuat tetapi kandungan `Canvas` tidak pernah bermula (tiada tekstur, tiada init wasm Rapier). Bingkai video B berhenti tepat ketika A mula melukis WebGL. Punca: dua konteks dalam satu proses pelayar berkongsi satu proses GPU perisian di runner Ubuntu. Ini bukan regresi kod 047b.

Perubahan kontrak (perancang): pemain B dilancarkan dengan `playwright.chromium.launch()` dalam proses pelayar berasingan, dengan `baseURL` diberi secara jelas. Masa tunggu kanvas dinaikkan kepada 20 s untuk muat sejuk Vite dev di CI. Asersi lain tidak berubah. Tiada kerja C9 diperlukan kecuali jika larian seterusnya gagal atas sebab lain.

## Pindaan 2 (2026-12-13)

Larian 49018938769 selepas Pindaan 1: kanvas B kini muncul, tetapi `window.__mks` B belum sedia 5 s kemudian. Dua pelayar WebGL perisian berebut CPU runner. Perubahan kontrak: viewport 800×450 untuk kedua-dua pemain, `__mks` ditunggu di lobi hingga 30 s (sebelum bandar dilukis), dan ralat konsol/halaman dicetak ke log untuk diagnosis. Asersi tidak berubah.

## Pindaan 3 (2026-12-13)

Larian 49019391655 selepas Pindaan 2: kedua-dua pemain masuk bandar, tetapi B tidak nampak A dalam 20 s. Perancang menjalankan aliran yang sama secara tempatan dengan pelayan bilik tiruan Node yang memakai `RoomCore` sebenar: geganti `pos`/`snap`, pergerakan dan penolakan lompatan **lulus**. Kegagalan tempatan hanya pada langkah terakhir, iaitu pepijat kod:

- **Pepijat (C9):** `OnlineLobby.tsx` mempunyai kesan unmount `if (!useOnlineWorld.getState().active) leaveRoom()`. `returnToOnlineLobby()` sudah menetapkan `active: false` sebelum lobi dipasang semula, jadi React StrictMode (mount → cleanup → mount) memanggil `leaveRoom()` dan menutup soket. "Keluar ke lobi" lalu menunjukkan lobi luar bilik. Buang kesan unmount itu (butang "Kembali" sudah memanggil `leaveRoom()`), dan tambah ujian regresi komponen di bawah `StrictMode`.
- **Alat tempatan (C9):** tambah pelayan bilik tiruan Node `scripts/bilik-tiruan.ts` (meniru `server/src` dengan `RoomCore`, `ws`, port 8787, CORS terbuka, dev sahaja) dan `playwright.online-tempatan.config.ts` (desktop sahaja, `vite-node scripts/bilik-tiruan.ts` + Vite 5181). Rujukan lakaran perancang ada dalam pad gores sesi. Ini bukan pengganti Actions: ia membolehkan C9 menjalankan kedua-dua spec online secara tempatan walaupun `workerd.exe` disekat.
- **Kontrak (perancang):** cetak kadar bingkai A dan B selepas masuk bandar; jika gagal, lampirkan tangkapan skrin B dan cetak keadaan online A/B. Asersi tidak berubah.

## Pindaan 4 (2026-12-13) — ujian dua pemain dipecah dua

Larian 49021697250 dan 49023146505 (log WebSocket): pelayan sebenar tidak menghantar `fix` atau `err`. `pos` A dihantar kira-kira sekali setiap 15 s walaupun penghantar berdetik 200 ms, dan A hanya bergerak 0.2 m dalam 15 s. Selepas bandar dimuat, satu bingkai WebGL perisian di runner tanpa GPU mengambil ~15 s dan thread utama hampir beku. Ujian 3D dua pemain tidak praktikal di Actions. Keputusan pemilik: **pecah dua**.

| Ujian | Di mana | Pelayan |
|---|---|---|
| `tests/contract/e2e/geganti-worker.spec.ts` (baharu): dua/tiga WebSocket Node — snap dalam radius, fix lompatan, fix kedudukan pertama, `err mesej` untuk `pos` tidak sah, `leave` | Actions (`playwright.online.config.ts`) | Worker sebenar (`wrangler dev --env dev`) |
| `tests/contract/e2e/main-bersama.spec.ts` (047a, lobi) | Actions **dan** tempatan | sebenar / tiruan |
| `tests/contract/e2e/main-bersama-bandar.spec.ts` (3D dua pemain) | Tempatan sahaja (gate C9) | tiruan |

Kerja C9:
1. **Pepijat "Keluar ke lobi"** (Pindaan 3): buang kesan unmount `leaveRoom()` dalam `OnlineLobby.tsx`; ujian regresi di bawah `StrictMode`.
2. **`scripts/bilik-tiruan.ts`** (dev sahaja, jalan dengan `vite-node`): meniru `server/src` dengan `RoomCore` sebenar dan pakej `ws`. Ia mesti meliputi `GET /sihat`, CORS/`OPTIONS`, `POST /bilik` → 201 `{ code }`, naik taraf `/bilik/:kod` (kod tiada → tolak), `allow`/`kadar`, `parseClientMessage` → `err` `mesej` **dihantar sebelum** tutup 1008, `hello`, `pos`, `leave` semasa tutup. Port 8787, 127.0.0.1 sahaja. `ws` mesti disenaraikan sebagai `devDependencies` (lesen MIT; perancang sudah menambahnya ke kontrak 005; `THIRD_PARTY_NOTICES.md` perlu baris `ws` dengan `MIT`).
3. **`playwright.online-tempatan.config.ts`**: projek desktop-chrome sahaja; `testMatch` `main-bersama(-bandar)?.spec.ts`; `webServer` = `npx vite-node scripts/bilik-tiruan.ts` (url `/sihat`) + Vite 5181 dengan `VITE_ONLINE_URL=http://127.0.0.1:8787`.
4. **`playwright.online.config.ts`**: `testMatch` `(main-bersama|geganti-worker)\.spec\.ts$` (tanpa `-bandar`).
5. **`playwright.config.ts`**: `testIgnore` juga mengecualikan `geganti-worker.spec.ts`.
6. Skrip `npm run test:online-tempatan`, dokumen ringkas dalam `server/README.md` dan `DEVELOPMENT_STATUS.md`. Knip: masukkan `scripts/bilik-tiruan.ts` sebagai entri jika perlu.

Gate tambahan: `npx playwright test --config=playwright.online-tempatan.config.ts --workers=1 --retries=0` — 0 failed (5 ujian desktop: 4 lobi + 1 bandar). Gate lain tidak berubah. Selepas itu lapor "sedia untuk Actions" (Actions kini menjalankan lobi + `geganti-worker`).
