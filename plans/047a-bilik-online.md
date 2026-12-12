# Pelan 047a — Pelayan bilik online + lobi "Main bersama"

**Status: SIAP (`master` 70595cd, 2026-12-12).** Gate tempatan: unit 93 fail / 974 lulus, desktop 70 lulus, Pixel 7 58 lulus, binaan Pages + `produksi.spec.ts` 4 lulus (butang "Main bersama" tiada tanpa `VITE_ONLINE_URL`). E2E Worker di GitHub Actions (run 48921882430, Ubuntu): 8 lulus. Playwright dikunci 1.65.1 (Chromium 1259 disekat Smart App Control). Deploy Worker dan pemboleh ubah `VITE_ONLINE_URL` repo dibuat pemilik ikut `server/README.md`. Asal: DILULUSKAN (pemilik, 2026-12-12); Pindaan 1 — lihat bahagian akhir.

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
  - `onlineEndpoint(path, base = onlineUrl())` membina URL penuh (buang `/` di hujung asas). **Setiap `fetch` ke Worker mesti ditulis `fetch(onlineEndpoint("/bilik"), …)`** — kontrak 037 D hanya membenarkan `fetch(assetUrl(…))` atau `fetch(onlineEndpoint(…))`. URL WebSocket juga dibina daripada `onlineEndpoint` (tukar `http` → `ws`).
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

Windows Smart App Control pada mesin pemilik menyekat `workerd.exe` (tidak bertandatangan), jadi `wrangler dev` tidak boleh berjalan di Windows. Keputusan pemilik: **ujian e2e online dijalankan di GitHub Actions (Ubuntu)**.

- `playwright.config.ts` (utama): tambah `testIgnore: /main-bersama\.spec\.ts$/`. Tiada `wrangler` dalam `webServer`. Vite ujian utama **tidak** menetapkan `VITE_ONLINE_URL`.
- `playwright.online.config.ts` (baharu): `testMatch: /main-bersama\.spec\.ts$/`, projek `desktop-chrome` dan `pixel-7` (sama seperti konfigurasi utama, termasuk `launchOptions` SwiftShader), `webServer` senarai:
  1. `npx wrangler dev --config server/wrangler.jsonc --port 8787 --ip 127.0.0.1 --env dev` (url `http://127.0.0.1:8787/sihat`);
  2. Vite pada port **5181** (`--strictPort`) dengan `env: { VITE_ONLINE_URL: "http://127.0.0.1:8787" }`, `baseURL` sepadan.
  - Jangan tulis `.env` atau `.env.*` (peraturan mod auto). Guna `env` dalam konfigurasi sahaja.
- Workflow baharu `.github/workflows/online.yml`:
  - `on: push` untuk cawangan `master` dan `c9/**`, serta `workflow_dispatch`; `permissions: contents: read`.
  - `ubuntu-latest`, Node 24 (sama seperti Pages), `npm ci`, `npm run typecheck:server`, `npx playwright install --with-deps chromium`, kemudian `npx playwright test -c playwright.online.config.ts --workers=1 --retries=0`.
  - Muat naik `playwright-report/` sebagai artifak jika gagal.
  - Tiada rahsia, tiada deploy.
- C9 **tidak boleh** menjalankan konfigurasi online di Windows. Bukti e2e online datang daripada larian Actions selepas perancang push cawangan (dengan kebenaran pemilik).
- Ujian unit C9 sendiri (bukan kontrak): `online-client` dengan `WebSocket` dan `fetch` palsu (welcome/join/leave/err/putus, POST `/bilik`), `OnlineLobby` (semakan nama/kod sebelum rangkaian; senarai pemain; alert tunggal), dan `MainMenu` tanpa URL tidak menunjukkan butang. Ujian ini menggantikan e2e untuk lelaran tempatan.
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
5. Playwright konfigurasi **utama** `--project=desktop-chrome --workers=1 --retries=0` suite penuh, kemudian `--project=pixel-7` — 0 failed (spec online dikecualikan). Satu pelayan dev sahaja; hentikan Vite milik sendiri selepas itu.
6. Binaan Pages (`VITE_BASE_PATH=/misi-kurir-simulator/`, tanpa `VITE_ONLINE_URL`) + `produksi.spec.ts`; sahkan butang "Main bersama" tiada.
7. Tangkapan `.playwright-mcp/plan-047a/`: lobi luar bilik dan alert ralat (Vite tempatan dengan `VITE_ONLINE_URL` menunjuk ke port tertutup) — desktop dan Pixel 7. Tangkapan dalam bilik dua pemain datang daripada artifak Actions jika perlu.
8. **Online e2e:** bukan gate tempatan. C9 melapor "sedia untuk Actions"; perancang push cawangan selepas kebenaran pemilik dan menyemak larian `online.yml`. Jika merah, perancang menghantar log kepada C9.

**STOP dan lapor verbatim jika:** kontrak bercanggah; mana-mana kontrak lama gagal. Jangan sunting `src/__contract__/` atau `tests/contract/`. Jangan merge, push, deploy atau mula 047b.

## Pindaan 1 (2026-12-12)

STOP C9 pada bahagian C (A 24510b3 dan B f86d49f sudah di-commit):
1. Kontrak 037 D menolak `fetch(\`${url}/bilik\`…)`. Ini percanggahan yang tidak dijangka perancang. Pembetulan: kontrak 037 kini membenarkan `fetch(onlineEndpoint(…))`, dan kontrak 047a (ujian O) mengunci `onlineEndpoint`.
2. `workerd.exe` disekat Windows Application Control (Smart App Control aktif; binari tidak bertandatangan). Perancang mengesahkan: `An Application Control policy has blocked this file`. Pemilik memilih GitHub Actions untuk e2e online (bahagian E di atas). Smart App Control tidak diubah.

Sambung: merge `master` ke `c9/047a-bilik-online`, kemudian teruskan dari bahagian C.
