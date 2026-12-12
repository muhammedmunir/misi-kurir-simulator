# Pelan 047a — Pelayan bilik online + lobi "Main bersama"

**Status: DILULUSKAN (pemilik, 2026-12-12: "lulus, mula rancang 047a").** Garis dasar: `master` selepas commit pelan ini. Rujukan reka bentuk: `plans/045-seni-bina-online.md` (DILULUSKAN).

Cawangan: `c9/047a-bilik-online`.

## Kenapa

Ini langkah pertama mod online. Pemain boleh mencipta bilik berkod, rakan menyertai dengan kod itu, dan semua nampak senarai pemain yang sama. Belum ada pergerakan bersama (047b) atau penghantaran bersama (048). 047a hanya membina paip: Worker, Durable Object bilik, protokol, identiti peranti dan lobi.

## Skop

**Termasuk:** modul tulen `src/online/`, Worker + DO dalam `server/`, identiti peranti, lobi dalam menu utama, pengehadan kadar, alarm tamat 24 jam, ujian tempatan dengan `wrangler dev`, dokumen deploy untuk pemilik.

**Tidak termasuk:** masuk ke dunia 3D secara online, `pos`/`snap`, sebarang perubahan mod solo atau format simpanan, deploy ke Cloudflare (pemilik buat sendiri), akaun.

## Kontrak (C9 tidak boleh menyunting)

- `src/__contract__/047a-bilik-online.test.ts`: 30 ujian A–S (protokol, kod bilik, pengehad, `RoomCore`, snapshot, identiti, sempadan kod dikongsi).
- `tests/contract/e2e/main-bersama.spec.ts`: 4 ujian dua-peranti dengan Worker tempatan.
- `src/__contract__/005-langkah-9a-dokumen-fps.test.ts`: lesen `wrangler` dan `@cloudflare/workers-types` ditambah (`MIT OR Apache-2.0`).

Perancang sudah membuktikan kontrak unit boleh dipenuhi dalam worktree sementara (lakaran 30/30 hijau; suite penuh 91 fail / 964 ujian lulus; `tsc` bersih). Kontrak e2e belum dibuktikan kerana memerlukan `wrangler` dipasang.

## A — Modul tulen `src/online/`

Antara muka tepat ada dalam ulasan kepala kontrak. Ringkasan:

| Fail | Isi |
|---|---|
| `protocol.ts` | Pemalar, jenis mesej, `cleanName`, `parseClientMessage`, `errorText`, `hashSecret` (Web Crypto, tersedia dalam pelayar, Node dan Workers) |
| `room-code.ts` | Abjad 31 aksara, `makeRoomCode(rng)`, `normaliseRoomCode` |
| `limiter.ts` | `createLimiter({ limit, windowMs })` tetingkap gelongsor, dalam memori |
| `room-core.ts` | `RoomCore`: keadaan bilik tulen. DO hanya menukar peristiwa WebSocket kepada panggilan `hello`/`leave`/`allow` dan menghantar `Outbound` |

Peraturan:
- Fail dalam `src/online/` hanya mengimport `./` atau `@/online/`. Tiada `window`/`document`/`localStorage` (kontrak S).
- `RoomCore.snapshot()` mesti cukup untuk membina semula bilik selepas DO dihibernasi: pemain dikenali (id, nama, **hash** kunci), soket bersambung (id soket → playerId), `emptySince`. Rahsia mentah tidak pernah disimpan.
- Susunan `players()` ikut susunan masuk. Tab pengganti mengambil tempat soket lama.

## B — Worker + Durable Object `server/`

```
server/
  wrangler.jsonc      # name "mks-online", main src/index.ts, compatibility_date terkini,
                      # durable_objects.bindings [{ name: "BILIK", class_name: "Bilik" }],
                      # migrations [{ tag: "v1", new_sqlite_classes: ["Bilik"] }]   ← wajib untuk pelan percuma
                      # vars: { ALLOWED_ORIGINS: "https://muhammedmunir.github.io", DEV_ORIGINS: "1" dalam env dev sahaja }
  tsconfig.json       # types @cloudflare/workers-types, paths "@/*" → "../src/*", include src + ../src/online
  src/index.ts        # Worker: penghala
  src/bilik.ts        # class Bilik extends DurableObject
```

**Laluan Worker:**

| Kaedah | Laluan | Tindakan |
|---|---|---|
| `GET` | `/sihat` | 200 `{ "ok": true }` (tanpa sentuh DO) |
| `POST` | `/bilik` | Had per IP 5/jam (`createLimiter` dalam memori Worker; boleh reset bila isolate ditukar — diterima). Jana kod dengan `crypto.getRandomValues`, panggil DO `init`; jika kod sudah wujud, cuba kod lain (≤ 5 kali). 201 `{ code }` |
| `GET` + `Upgrade: websocket` | `/bilik/:kod` | `normaliseRoomCode`; tidak sah → 400. Semak `Origin`. Hantar ke `env.BILIK.idFromName(kod)` |
| `OPTIONS` | `*` | CORS preflight untuk asal yang dibenarkan |

- **Asal (Origin):** `ALLOWED_ORIGINS` (senarai dipisah koma). Dalam `wrangler dev` sahaja (`DEV_ORIGINS`), benarkan juga `http://localhost:*`, `http://127.0.0.1:*` dan IP LAN persendirian (`192.168.*`, `10.*`) untuk ujian telefon. Asal lain → 403.
- **Cubaan kod salah:** had 20/jam per IP. Worker mengira apabila DO menjawab `bilik-tiada`.
- **Persekitaran `dev`:** kedua-dua had IP dimatikan (`vars.IP_LIMITS = "0"`), supaya suite e2e berulang dengan `reuseExistingServer` tidak tersekat. Had mesej setiap soket (`MESSAGE_LIMIT`) kekal aktif.

**DO `Bilik`:**
- WebSocket Hibernation API sahaja: `this.ctx.acceptWebSocket(server)`, handler `webSocketMessage` / `webSocketClose` / `webSocketError`. Jangan guna `ws.accept()`.
- Id soket: rawak semasa sambungan, disimpan dengan `ws.serializeAttachment({ socket })`. Selepas bangun daripada hibernasi, `RoomCore` dibina semula daripada snapshot dalam SQLite (`ctx.storage.sql` atau `ctx.storage.kv`), dan soket dicari dengan `ctx.getWebSockets()` + `deserializeAttachment()`.
- Simpan snapshot selepas setiap perubahan keadaan (hello berjaya, leave). Ini jarang (bukan setiap mesej), jadi kos storan kecil.
- `init`: tanda bilik wujud + `createdAt`. Sambungan ke DO yang tidak di-`init` → hantar `{ t: "err", code: "bilik-tiada" }` lalu tutup.
- Setiap mesej masuk: `parseClientMessage`; `null` → `err mesej` + tutup. `allow(socket, now)` palsu → `err kadar` + tutup. Mesej pertama mesti `hello`.
- `hashSecret` dikira dalam DO sebelum `RoomCore.hello`.
- Alarm: selepas `leave` yang mengosongkan bilik, `setAlarm(emptySince + ROOM_TTL_MS)`. Dalam `alarm()`, jika `expired(now)` → `ctx.storage.deleteAll()`. Hello baharu memadam alarm.
- Log: kod bilik + kod ralat sahaja. Jangan log `secret`, hash, nama samaran atau IP.

## C — Identiti peranti dan klien

- `src/lib/online-identity.ts` mengikut kontrak N. `crypto.randomUUID()` + 16 bait rawak hex.
- `src/lib/online-client.ts` (bukan dalam `src/online/` kerana menggunakan `WebSocket` dan stor):
  - `onlineUrl()` membaca `import.meta.env.VITE_ONLINE_URL`. Tiada atau kosong → mod online dimatikan.
  - `createRoom()`: `POST {url}/bilik`, kemudian sertai kod itu.
  - `joinRoom(code, name)`: buka `ws(s)://…/bilik/<kod>`, hantar `hello`, kemas kini stor zustand `useOnline` (`status: "luar" | "menyambung" | "dalam-bilik"`, `code`, `you`, `players`, `error`).
  - `leaveRoom()`: tutup soket dengan kod 1000, set semula stor.
  - Ralat rangkaian (fetch gagal, soket tutup sebelum `welcome`) → `error` "Tidak dapat menyambung ke pelayan online."
  - Mesej `err` → `errorText(code)`. Selepas `diganti`, status kembali `luar`.
- Mod online tidak menyentuh `saveBackends`, `useGameStateStore` atau IndexedDB.

## D — Lobi UI

- `Scene.ONLINE = "online"` baharu; `app.tsx` memaparkan `OnlineLobby`.
- `MainMenu`: butang **"👥 Main bersama"** selepas "Muat / Simpan", hanya jika `onlineUrl()` ada. Binaan Pages tanpa `VITE_ONLINE_URL` tidak menunjukkan butang ini.
- `OnlineLobby` (`<section aria-label="Main bersama">`), ikut gaya menu sedia ada dan doktrin antislop (satu aksen amber, tiada kecerunan ungu):
  - **Luar bilik:** input "Nama samaran" (diisi dahulu daripada `localStorage` `mks-online-nama` jika ada; disimpan selepas berjaya masuk), butang utama "Cipta bilik", input "Kod bilik" (`autocapitalize="characters"`, `inputmode="text"`, `maxlength` 7) + butang "Sertai", butang "Kembali".
  - Semakan pelanggan sebelum rangkaian: `cleanName` gagal → alert `errorText("nama")`; `normaliseRoomCode` gagal → alert "Kod bilik mesti 6 aksara (huruf dan nombor)."
  - **Dalam bilik:** kod besar berlabel "Kod bilik semasa" (font monospace, ruang huruf), butang "Salin kod" (`navigator.clipboard`; gagal senyap), senarai `aria-label="Pemain dalam bilik"` dengan pemain sendiri ditanda "(anda)", kiraan "n/8 pemain", butang "Keluar bilik". Satu baris maklumat: "Bandar bersama dibuka dalam kemas kini akan datang."
  - Hanya satu `role="alert"` pada satu masa.
  - Telefon potret dan landskap: tiada limpahan, sasaran sentuh ≥ 44 px.
- Meninggalkan lobi ("Kembali" atau navigasi) memanggil `leaveRoom()`.

## E — Ujian dan konfigurasi pelayar

- `playwright.config.ts`: `webServer` menjadi senarai:
  1. `npx wrangler dev --config server/wrangler.jsonc --port 8787 --ip 127.0.0.1 --env dev` (url `http://127.0.0.1:8787/sihat`, `reuseExistingServer: true`);
  2. Vite sedia ada dengan `env: { VITE_ONLINE_URL: "http://127.0.0.1:8787" }`.
  - Jangan tulis `.env` atau `.env.*` (peraturan mod auto). Guna `env` dalam konfigurasi sahaja.
- Ujian unit C9 sendiri (bukan kontrak): `online-client` dengan `WebSocket` palsu (welcome/join/leave/err/putus), `OnlineLobby` (semakan nama/kod sebelum rangkaian), dan `MainMenu` tanpa URL tidak menunjukkan butang.
- Ujian DO: guna `RoomCore` (sudah dikontrak). Tidak perlu `@cloudflare/vitest-pool-workers` dalam 047a.
- `produksi.spec.ts` sedia ada mesti kekal lulus. Binaan Pages tidak mengandungi `VITE_ONLINE_URL`.

## F — Kebergantungan, skrip, CI

- Dev sahaja: `wrangler`, `@cloudflare/workers-types`. Kemas kini `THIRD_PARTY_NOTICES.md` (nama dalam backtick + lesen `MIT OR Apache-2.0` pada baris yang sama).
- Buang `@supabase/supabase-js` daripada `dependencies` dan barisnya dalam `THIRD_PARTY_NOTICES.md` (tidak digunakan; knip sudah melaporkannya).
- Skrip: `"dev:online": "wrangler dev --config server/wrangler.jsonc --env dev"`, `"typecheck:server": "tsc -p server/tsconfig.json --noEmit"`. `typecheck` sedia ada tidak berubah.
- `.github/workflows/pages.yml`: tambah langkah `npm run typecheck:server` selepas typecheck. Jangan tambah deploy Worker.
- Biome: `npx biome check src/ server/`. Knip: tambah `server/src/index.ts` sebagai entry supaya fail pelayan tidak dilapor tidak digunakan; tiada dapatan baharu berbanding asas.
- `.gitignore`: `.wrangler/`.

## G — Dokumen

- `server/README.md` (BM): cara jalankan tempatan, dan langkah **pemilik** untuk deploy: `npx wrangler login`, `npx wrangler deploy --config server/wrangler.jsonc`, kemudian tetapkan `VITE_ONLINE_URL` sebagai pemboleh ubah repo GitHub Actions dan hantar ke langkah binaan Pages. Nyatakan had pelan percuma (045 §8). C9 tidak menjalankan `wrangler login` atau `deploy`.
- `pages.yml`: binaan membaca `VITE_ONLINE_URL: ${{ vars.VITE_ONLINE_URL }}` (kosong jika tidak ditetapkan → butang tersembunyi).
- `CHANGELOG.md`, `DEVELOPMENT_STATUS.md`, `TECHNICAL_DECISIONS.md` (rekod keputusan DO + tanpa akaun + kemajuan berasingan).

## Gate

1. `npx tsc --noEmit` dan `npm run typecheck:server`.
2. `npx biome check src/ server/`.
3. `npm test` — 0 gagal.
4. Knip@6.44.1 berbanding asas — tiada dapatan baharu.
5. Playwright `--project=desktop-chrome --workers=1 --retries=0` suite penuh, kemudian `--project=pixel-7` — 0 failed. Satu pelayan dev sahaja; hentikan `wrangler dev` dan Vite milik sendiri selepas itu.
6. Binaan Pages (`VITE_BASE_PATH=/misi-kurir-simulator/`, tanpa `VITE_ONLINE_URL`) + `produksi.spec.ts`; sahkan butang "Main bersama" tiada.
7. Tangkapan `.playwright-mcp/plan-047a/`: lobi luar bilik, dalam bilik dua pemain, alert ralat — desktop dan Pixel 7.

**STOP dan lapor verbatim jika:** `wrangler dev` meminta log masuk atau akaun; kontrak bercanggah; mana-mana kontrak lama gagal. Jangan sunting `src/__contract__/` atau `tests/contract/`. Jangan merge, push, deploy atau mula 047b.
