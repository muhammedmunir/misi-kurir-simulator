# Pelan 049 — Sambung semula online, tahan muatan 60 s, lobi bersih, landskap + aksesibiliti bilik

**Status: SIAP (2026-12-14, `master` 1e34f81).** Garis dasar: `master` selepas commit ini. Cawangan: `c9/049-sambung-semula`.

## Keputusan pemilik (2026-12-13)

- Bila sambungan putus, klien cuba semula secara automatik (~30 s) dan pemain kekal di bandar.
- Pelayan menahan parsel dan kedudukan pemain selama 60 s.
- Isu terbuka 047b/048 diselesaikan: papan bilik dalam landskap, label nama, aksesibiliti lobi/papan, dan mesej bila pelayan mencapai had harian.
- Claude menguji sendiri di Redmi 9 selepas merge, setelah pemilik deploy Worker.
- 049 ditangguhkan sehingga 049a dan 049b siap. Kedua-duanya SIAP 2026-12-14.

## Kenapa — punca disahkan perancang (master 2deb4e0, kontrak dibawa dari `plan/049-sambung-semula` c3f1425)

| # | Masalah | Punca | Bukti (kod semasa) |
|---|---|---|---|
| 1 | Rangkaian telefon terputus seketika → pemain dicampak ke lobi, parsel hilang ke kolam | `online-client.ts:206` `close` → `fail(networkError)`; `bilik.ts` `webSocketClose` → `room.leave` melepaskan muatan serta-merta tanpa mengira kod tutup | `sambung-worker.spec`: tiada `held` selepas `welcome` ("Tiada mesej sepadan dalam 5000 ms"). `main-bersama-sambung.spec`: `window.__mks.onlineDrop is not a function` |
| 2 | Keluar ke lobi lalu masuk semula → pelayan "membetulkan" pemain ke kedudukan lama | Kedudukan terakhir kekal dalam `RoomHost` selepas lobi | Kontrak unit B (`lobi`) |
| 3 | Papan bilik menutup panduan arah dalam landskap telefon | Susun atur papan/bar tidak mengambil kira `.nav-hud` pada 823×309 | `main-bersama-sambung.spec` landskap: "papan bilik menutup panduan arah" |
| 4 | Label nama pemain menutup panduan arah dalam landskap | Label `.online-player-name` tidak mengelak `.nav-hud` | `bersama-label-landskap.spec` Pixel 7: "Demo 1 × panduan arah" |
| 5 | Had harian Cloudflare dicapai → mesej "rangkaian" yang mengelirukan | Tiada `ErrorCode` untuk pelayan | Kontrak unit A (`errorText("pelayan")`) |

## Skop

**Termasuk:**
- protokol `lobi`/`held`/`pelayan`;
- tahan muatan dan kedudukan 60 s dalam `RoomHost`, Worker DO dan pelayan tiruan;
- sambung semula automatik di klien;
- lobi bersih;
- papan bilik dan label nama dalam landskap;
- aksesibiliti bar, lobi dan papan;
- API dev `onlineDrop`;
- daftar spec 049 dalam konfigurasi online.

**Tidak termasuk:**
- perubahan `PROTOCOL_VERSION`, yang kekal 1;
- akaun pengguna;
- tahan lebih lama daripada 60 s;
- perubahan mekanik solo;
- deploy Worker, yang dibuat pemilik.

## Kontrak (C9 tidak boleh menyunting)

- `src/__contract__/049-sambung-semula.test.ts`: A protokol, B RoomHost, C jadual sambung semula, D `sameHeld`, E sempadan `reconnect.ts`. API penuh ada dalam docblock.
- `tests/contract/e2e/sambung-worker.spec.ts`: Worker/DO sebenar (Actions) dan pelayan tiruan (tempatan), tanpa pelayar.
- `tests/contract/e2e/main-bersama-sambung.spec.ts`: pelayar, pelayan tiruan, desktop-chrome; satu ujian landskap 823×309 sentuh.
- `tests/contract/e2e/bersama-label-landskap.spec.ts`: konfigurasi utama, pixel-7 sahaja, 823×309, `onlineDemo(7)`.

**Kekangan kontrak lama yang mesti dipatuhi:**
- 047a, 047b dan 048 (`src/__contract__/047*`, `048*`, `tests/contract/e2e/main-bersama*.spec.ts`, `geganti-worker`, `penghantaran-worker`):
  - tutup bersih kod 1000 kekal melepaskan muatan serta-merta;
  - `PROTOCOL_VERSION` = 1;
  - had kadar dan pengesahan `pos` tidak dilonggarkan.
- Sempadan `src/online/` (047a S): tiada import `@/` di luar `src/online`, tiada `window`/`document`/`localStorage`. `reconnect.ts` tertakluk kepada peraturan yang sama.
- 049a dan 049b, termasuk bajet draw call `bandar-online-bajet`: Pixel 7 ≤ 80 (kini 71), desktop ≤ 110 (kini 83).
- `landscape-overlap.spec.ts` dan kontrak HUD lain.

## A — Protokol (`src/online/protocol.ts`)

- `ActMessage` menambah `{ t: "act", a: "lobi" }`; `parseClientMessage` menolak varian lain.
- `ServerMessage` menambah `{ t: "held", p: Parcel[] }`.
- `ErrorCode` menambah `"pelayan"`. Teks mesti menyebut "had harian", "8:00" dan "solo", contohnya: "Pelayan bilik mencapai had harian. Cuba lagi selepas 8:00 pagi, atau main solo." Had Cloudflare ditetapkan semula 00:00 UTC, iaitu 8:00 pagi waktu Malaysia.
- Klien memaparkan `pelayan` bila:
  - `POST /bilik` membalas 5xx;
  - `POST /bilik` membalas 429 yang BUKAN JSON `{ code: "kadar" }` (halaman ralat Cloudflare);
  - `err` `pelayan` diterima.

  429 JSON `kadar` kekal dengan teks `kadar`.

## B — `RoomHost` (`src/bersama/room-host.ts`)

Ikut docblock kontrak unit:
- `HOLD_MS = 60_000`.
- `AwayEntry = [playerId, until, pos | null]`.
- Konstruktor menerima `away?`; `awaySnapshot()` boleh di-JSON.
- `leave(socket, now, keep = false)`. Bila `keep` dan pemain itu ahli: muatan TIDAK ke kolam; entri `away` direkod dengan kedudukan terakhir (atau `null`). Pemain tanpa muatan dan tanpa kedudukan tidak mendapat entri.
- `sweep(now)`: entri dengan `until ≤ now` melepaskan muatan ke kolam. `pool` dihantar hanya kepada ahli yang bersambung; tiada outbound jika tiada ahli.
- `hello` menghantar `held` (kosong pun) kepada soket itu sahaja, selepas `welcome`:
  - entri yang belum tamat → kedudukan dan `seq` dipulihkan, kemudian entri dipadam;
  - entri yang sudah tamat → dilepaskan dahulu, kemudian `held` kosong.
- Soket separuh terbuka yang diganti oleh `hello` baharu membawa `held` dan kedudukan ke soket baharu. `leave` soket lama selepas itu tidak mencipta entri.
- `act lobi` → `result` `ok` dengan `money`/`xp` semasa. Muatan ke kolam; kedudukan dipadam, jadi `pos` seterusnya diuji dengan radius titik mula.

## C — Worker DO (`server/src/bilik.ts`) dan pelayan tiruan (`scripts/bilik-tiruan.ts`)

- `webSocketClose`: `keep = code !== 1000`. Kod 1001, 1005, 1006, 4000 dan seterusnya semuanya menahan muatan.
- `away` disimpan bersama snapshot bilik dan penghantaran, supaya bertahan hibernasi. Konstruktor DO memulihkannya.
- `alarm()` mesti juga memanggil `sweep(now)`, menyimpan hasil dan menghantar `pool`. Jadualkan alarm pada `until` terawal setiap kali entri ditambah. Alarm tamat bilik sedia ada kekal; gunakan masa yang lebih awal antara keduanya.
- Pelayan tiruan meniru perkara yang sama: kod tutup → `keep`, dan pemasa `sweep`. Ia mesti kekal memakai `RoomHost` sebenar.

## D — Klien (`src/online/reconnect.ts`, `src/lib/online-client.ts`, `src/bersama/online-parcel.ts`)

- `reconnect.ts` (tulen):
  - `RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 15000]`;
  - `reconnectDelay(n)` → ms, atau `null` bila di luar julat.
- Bila soket tertutup tanpa `leaveRoom` semasa `dalam-bilik`:
  - status kekal di bandar (kanvas dan bar "Bilik online" kekal);
  - jalur `role="status"` (aria-live) "Menyambung semula…" dipaparkan;
  - cuba semula ikut jadual dengan `hello` identiti yang sama.
  - Selepas `welcome`: jalur hilang dan `seq` diteruskan, bukan diset semula.
  - Bila jadual habis: laluan gagal sedia ada (lobi + mesej rangkaian).
- `held`:
  - jika `sameHeld(session, held)` → tiada perubahan;
  - jika berbeza → kargo tempatan yang belum dihantar diganti dengan `held` (`parcelToPacket`). Fasa dilaras: ada muatan → `delivering`, tiada → kembali ke gudang. Tiada `fix` boleh timbul.
- "Keluar ke lobi" menghantar `act lobi` sebelum meninggalkan bandar. Bila masuk semula, pemain bermula di titik mula tanpa `fix`.
- Tutup halaman atau keluar bilik secara sengaja → `close(1000)`.

## E — UI landskap dan aksesibiliti (`HUD.tsx`, bar/papan bilik, label nama online, CSS)

- Butang "Papan bilik":
  - `aria-expanded`;
  - `aria-controls` = id senarai `aria-label="Papan bilik"`;
  - `:focus-visible` dengan outline atau box-shadow yang kelihatan.
- Landskap 823×309:
  - papan terbuka berada dalam viewport dan tidak bertindih `.nav-hud`, yang kekal kelihatan;
  - tiada skrol mendatar;
  - butang bar dan lobi ≥ 44×44 px;
  - kontras teks baris lobi, papan dan butang ≥ 4.5:1.
- Label `.online-player-name` dalam landskap tidak bertindih `.nav-hud`, bar bilik atau label lain, dan kekal dalam skrin. Sorok atau pendekkan mana-mana label yang tidak boleh dielakkan, tetapi sekurang-kurangnya satu label mesti kelihatan. Hadkan kerja label kepada CSS/DOM tanpa draw call tambahan.

## F — API dev (`src/dev/test-api.ts`, DEV sahaja)

- `onlineDrop()`: tutup soket semasa dengan kod 4000 TANPA `leaveRoom`, supaya klien melalui laluan sambung semula biasa.

## G — Konfigurasi ujian (dibenarkan: MENAMBAH sahaja)

- `playwright.online.config.ts` `testMatch` menambah `sambung-worker`.
- `playwright.online-tempatan.config.ts` `testMatch` menambah `sambung-worker` dan `main-bersama-sambung`.
- Corak lama, had masa dan `retries` tidak boleh dibuang atau dilonggarkan.

## H — Ujian sendiri C9 dan dokumen

- Ujian unit milik C9:
  - klien sambung semula (jadual, jalur status, `seq`);
  - `held` berbeza, sweep alarm DO dan pemulihan selepas hibernasi.
- Kemas kini `DEVELOPMENT_STATUS.md`, `CHANGELOG.md` dan `TECHNICAL_DECISIONS.md`: alasan 60 s / 30 s dan pemetaan kod tutup.

## Kuasa C9 (arahan pemilik)

C9 melaksanakan seluruh pakej hingga gate lulus tanpa bertanya. Bila ujian gagal, binaan rosak, ujian lama tidak stabil, atau ada isu yang ditemui dalam skop pakej ini:
1. cari punca sebenar;
2. baiki dalam kod produksi atau ujian MILIK C9;
3. jalankan semula;
4. catat punca dan pembaikan dalam laporan.

Ujian berasaskan masa yang gagal hanya bila mesin sibuk mesti diulang bersendirian. Laporkan kedua-dua keputusan.

Kekal tidak boleh:
- menyunting `src/__contract__/` atau `tests/contract/`;
- melonggarkan konfigurasi gate (G hanya menambah);
- menukar versi Playwright (kekal 1.65.1) atau menjalankan `npx playwright install`;
- memuat turun aset;
- menulis `.env*`;
- `wrangler login` atau `wrangler deploy`;
- push, merge atau deploy.

## Gate

1. `npx tsc --noEmit` dan `npm run typecheck:server`.
2. `npx biome check src/ server/ scripts/bilik-tiruan.ts`.
3. `npm test` — 0 gagal, termasuk `049-sambung-semula.test.ts`.
4. Knip@6.44.1 berbanding asas — tiada dapatan baharu.
5. Playwright konfigurasi utama, suite penuh, `--workers=1 --retries=0` untuk KEDUA-DUA profil: `--project=desktop-chrome`, kemudian `--project=pixel-7` (larian berbilang worker bukan gate). Keputusan: 0 failed, termasuk `bersama-label-landskap.spec.ts`. Laporkan `[bandar-online …]` kedua-dua profil.
6. Binaan Pages (PowerShell, `VITE_BASE_PATH=/misi-kurir-simulator/`) tanpa `VITE_ONLINE_URL` + `produksi.spec.ts` kedua-dua profil.
7. `npm run test:online-tempatan` — 0 failed, termasuk `sambung-worker` dan `main-bersama-sambung`.
8. `cd server` dan `npx wrangler dev --env dev` (tempatan, tanpa log masuk), kemudian `playwright.online.config.ts` — 0 failed. Jika `wrangler dev` memerlukan log masuk, laporkan; Actions menjalankannya selepas push.
9. Tangkapan dalam `.playwright-mcp/plan-049/`:
   - jalur "Menyambung semula" di bandar (desktop + landskap 823×309);
   - papan bilik terbuka dalam landskap bersama panduan arah;
   - label nama dalam landskap;
   - lobi dalam landskap;
   - mesej `pelayan`.
10. Akhiri laporan dengan "sedia untuk semakan perancang".

**STOP dan lapor verbatim hanya jika:**
- kontrak bercanggah atau mustahil dipenuhi bersama (sertakan ukuran);
- kontrak lama gagal kerana keperluan pelan ini sendiri.

## Selepas merge (perancang dan pemilik)

1. Perancang minta izin sebelum push. Actions menjalankan `sambung-worker` terhadap `wrangler dev`.
2. Pemilik deploy Worker (`cd server`, kemudian `npx wrangler deploy`). Deploy ini merangkumi 048 dan 049.
3. Claude menguji sendiri di Redmi 9 (potret + landskap):
   - matikan dan hidupkan data telefon semasa membawa parsel;
   - sahkan jalur status, parsel kekal dan serahan berjaya.

## Catatan semakan perancang (2026-12-14)

- Dalam landskap 823×309, papan bilik yang dibuka menutup butang tindakan sentuh (contoh "Hantar dulu", "BREK"). Kontrak hanya menyemak `.nav-hud`. Papan dibuka sendiri oleh pemain, jadi tidak menghalang merge. Masuk senarai audit UI/UX.
- Bar bilik mengambil ~50 px daripada 309 px tinggi landskap. Masuk senarai audit UI/UX.
