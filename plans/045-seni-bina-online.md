# Pelan 045 — Seni bina online (dokumen, tanpa kod)

**Status: DRAF — menunggu kelulusan pemilik.** Garis dasar: `master` 4dff309 (044 siap). Dokumen ini tidak menukar kod. Ia menetapkan reka bentuk yang akan dilaksanakan C9 dalam 047 dan seterusnya.

## Keputusan pemilik (2026-12-12)

| Perkara | Keputusan |
|---|---|
| Pelayan bilik | Cloudflare Durable Objects (DO) |
| Identiti | Tanpa akaun dahulu: kod bilik + nama samaran, ID rawak dalam peranti |
| Simpanan | Berasingan: simpanan solo (IndexedDB) tidak berubah, kemajuan online dipegang pelayan |
| Bajet | Percuma sahaja (Workers Free) |

## Matlamat dan batas

**Matlamat:** Beberapa pemain dalam satu bilik persendirian berkod nampak satu sama lain bergerak di bandar yang sama, dan kemudian menghantar parsel bersama. Wang dan penghantaran disahkan pelayan supaya tidak boleh ditipu dari konsol pelayar.

**Bukan matlamat (fasa ini):** pelayan awam, carian bilik, sembang teks, akaun/log masuk, ekonomi bersama yang kekal antara bilik, fizik di pelayan, dan sebarang perubahan pada mod solo.

## 1. Topologi

```
Pelayar (GitHub Pages, statik — tidak berubah)
   │  wss://mks-online.<akaun>.workers.dev/bilik/<KOD>
   ▼
Worker "mks-online"  ── laluan HTTP sahaja: cipta bilik, sahkan kod, naik taraf WebSocket
   │  idFromName(KOD)
   ▼
Durable Object "Bilik" (satu objek = satu bilik, SQLite, WebSocket Hibernation API)
   ├─ senarai pemain + kedudukan terkini (memori)
   ├─ lejar wang/XP/penghantaran bilik (SQLite)
   └─ alarm: padam bilik selepas 24 jam tanpa pemain
```

- Laman permainan kekal di GitHub Pages. Hanya mod online menyambung ke Worker; mod solo tidak membuat sebarang panggilan rangkaian.
- Worker hanya menghala. Semua keadaan bilik berada dalam DO bilik itu, jadi tiada pangkalan data berasingan.
- DO menggunakan **Hibernation API** (`ctx.acceptWebSocket`), bukan `ws.accept()`. Bilik tanpa mesej tidak dibilkan tempoh, dan pemain kekal bersambung semasa DO tidur.
- Free plan hanya membenarkan DO bersandarkan SQLite; itu yang digunakan.
- URL Worker disimpan dalam `VITE_ONLINE_URL` (pemboleh ubah binaan awam, bukan rahsia). Tiada nilai → butang online disembunyikan.

## 2. Identiti tanpa akaun

- Kali pertama masuk mod online, pelanggan menjana `playerId` (UUID) dan `secret` (128 bit rawak, `crypto.getRandomValues`) dan menyimpannya dalam `localStorage` (`mks-online-id`). Ini bukan simpanan permainan; ia hanya kunci untuk kembali ke bilik yang sama.
- Pelayan menyimpan `sha256(secret)` bagi setiap `playerId` dalam bilik. Sambung semula dengan `playerId` yang sama tetapi `secret` salah → ditolak. Ini menghalang orang lain mengambil alih wang pemain dalam bilik.
- Nama samaran: 3–16 aksara, huruf/nombor/ruang/`-_`, dipangkas; pelayan menolak nama lain. Tiada e-mel, nombor telefon atau data peribadi lain dikumpul.
- Kehilangan `localStorage` = pemain baharu dalam bilik itu. Ini diterima untuk fasa tanpa akaun.

## 3. Bilik

- **Kod:** 6 aksara dari `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (31 aksara, tanpa 0/O/1/I/L) ≈ 887 juta gabungan. Dijana pelayan (`POST /bilik`), bukan pelanggan.
- **Saiz:** had keras dalam DO. 047 bermula dengan **8 pemain**. Sasaran 20–30 dalam hala tuju hanya dibuka selepas bajet di §8 diukur (lihat §8).
- **Hayat:** alarm DO memadam storan bilik 24 jam selepas pemain terakhir keluar. Wang dan XP online hilang bersama bilik (selaras dengan "berasingan"; ekonomi kekal ditangguhkan ke 050+).
- **Hos:** pemain pertama. Hos tiada kuasa tambahan pada 047; menendang pemain ditangguhkan.

## 4. Protokol

JSON dahulu (mudah dinyahpepijat; saiz mesej kecil). Setiap mesej ada `t` (jenis). Sambungan bermula dengan `hello`; versi protokol `v: 1` — pelayan menolak versi lain dengan mesej yang menyuruh pemain muat semula laman.

| Arah | `t` | Isi | Kekerapan |
|---|---|---|---|
| C→S | `hello` | `v`, `playerId`, `secret`, `name` | sekali |
| S→C | `welcome` | `you`, senarai pemain, `seed` bilik, baki wang/XP online | sekali |
| C→S | `pos` | `x`, `z`, `h` (heading), `vk` (jenis kenderaan), `s` (laju), `seq` | 5 Hz bila bergerak, 1 Hz bila diam, 0 bila tab tersembunyi |
| S→C | `snap` | senarai `[id, x, z, h, vk, s]` pemain **dalam 150 m** sahaja | 5 Hz, satu mesej bagi setiap pemain |
| S→C | `join` / `leave` | `id`, `name` | ikut peristiwa |
| C→S | `act` | niat penghantaran: `scan`, `load`, `deliver`, `cod` + id paket | ikut peristiwa (048) |
| S→C | `result` | keputusan pelayan + baki baharu | ikut peristiwa (048) |
| S→C | `err` | kod ralat BM | ikut peristiwa |

- Kedudukan dibundarkan kepada 0.1 m dan heading kepada 0.01 rad untuk menjimatkan saiz.
- **Minat (interest):** pelayan hanya menghantar pemain dalam radius 150 m. Bandar `WORLD_RING` 160 + kawasan industri, jadi 150 m cukup untuk "nampak di jalan berdekatan" tanpa menghantar semua orang.
- **Lancar di pelanggan:** pemain lain dipaparkan ~150 ms di belakang masa sebenar dengan interpolasi linear antara dua `snap`. Tiada ramalan (extrapolation) melebihi 300 ms; pemain yang tiada data > 3 s dipudarkan.

## 5. Siapa memegang kuasa

| Perkara | Pemegang | Sebab |
|---|---|---|
| Pergerakan, fizik Rapier, kamera | Pelanggan | Fizik di pelayan terlalu mahal untuk pelan percuma; permainan ini kerjasama, bukan perlumbaan |
| Semakan kewajaran kedudukan | Pelayan | Tolak `pos` yang melompat lebih laju daripada `maxSpeed` kenderaan × 1.5 + 2 m; pelanggan dibetulkan ke kedudukan terakhir sah |
| Manifest / parsel bilik | Pelayan | Dijana dengan `generateInbound` sedia ada menggunakan `Deps.rng` bernih (seed bilik), bukan `Math.random` |
| Penghantaran selesai + ganjaran | Pelayan | `deliver` sah hanya jika kedudukan sah terakhir berada dalam zon sasaran; ganjaran dikira dengan modul yang sama seperti solo |
| Wang/XP online | Pelayan (SQLite DO) | Pelanggan hanya memaparkan baki yang dihantar pelayan |
| Pembelian kenderaan online | Ditangguhkan | Online 047–049 menggunakan kenderaan tetap yang dipilih semasa masuk |

**Kod dikongsi:** logik penghantaran sudah tulen dan menerima `Deps` (`src/lib/delivery-system.ts`, `src/delivery/*`, `src/warehouse/warehouse-logic.ts`, `src/data/economy.ts`, `src/vehicles/catalog.ts`). Worker mengimport modul ini terus. Syarat: modul dikongsi tidak boleh mengimport `react`, `three`, `@react-three/*`, `zustand` atau `@/store/*`. 047a menambah kontrak yang menyemak sempadan ini supaya tidak pecah secara senyap. (`world/industrial.ts` mengimport `@/components/3d/road-tiles`; fail itu tulen tanpa import, jadi ia boleh kekal atau dipindah ke `src/world/` dalam 047a.)

## 6. Simpanan

- Mod solo dan formatnya (simpanan v1, IndexedDB) **tidak berubah**. Mod online tidak membaca atau menulis simpanan solo.
- Masuk online bermula dengan profil online bilik itu: wang mula `STARTING_MONEY` (RM500, `src/data/economy.ts`), Lv.1, kenderaan pilihan dari senarai tetap.
- Keadaan online yang hilang apabila tab ditutup: kedudukan (pemain muncul semula di gudang). Yang kekal sepanjang hayat bilik: wang, XP, penghantaran selesai.

## 7. Keselamatan dan penyalahgunaan

- Saiz mesej masuk dihadkan 2 KB; mesej lebih besar → putus sambungan.
- Kadar: > 15 mesej/s dari satu soket selama 3 s → putus sambungan. Ini juga melindungi kuota percuma.
- `POST /bilik` dihadkan per IP (contoh: 5 bilik/jam) dan cubaan kod salah dihadkan (contoh: 20/jam) menggunakan Rate Limiting binding Workers atau kiraan dalam DO pengawal. Nombor akhir ditetapkan dalam 047a.
- Nama samaran dipaparkan sebagai teks (React escape), tidak sebagai HTML.
- Tiada data peribadi disimpan. IP tidak disimpan dalam storan DO.
- `secret` tidak pernah dilog. Log Worker hanya mengandungi kod bilik dan kod ralat.

## 8. Bajet pelan percuma

Had Workers Free (Cloudflare, Disember 2026): DO **100,000 permintaan/hari** dan **13,000 GB-s/hari**, set semula 00:00 UTC; melebihi had → operasi gagal (bukan bil). Mesej WebSocket masuk dikira 20:1 (20 mesej = 1 permintaan); mesej keluar percuma; buka sambungan = 1 permintaan.

| Senario (satu bilik) | Mesej masuk/s | Permintaan/s | Jam main sehari sebelum had |
|---|---|---|---|
| 4 pemain, 5 Hz | 20 | 1 | ~27.8 jam (tidak terhad secara praktik) |
| 8 pemain, 5 Hz | 40 | 2 | ~13.9 jam |
| 20 pemain, 5 Hz | 100 | 5 | ~5.6 jam |
| 30 pemain, 10 Hz | 300 | 15 | ~1.9 jam |

Kuota dikongsi oleh semua bilik dalam akaun: dua bilik 8 pemain serentak = ~6.9 jam sehari.

Tempoh: DO 128 MB aktif berterusan = 0.125 GB × 3600 s = 450 GB-s/jam → ~28.9 jam aktif sehari, jadi **permintaan** ialah had yang mengikat, bukan tempoh.

Akibat: 047 mengehadkan bilik kepada 8 pemain dan `pos` kepada 5 Hz (1 Hz bila diam). Sasaran 20–30 pemain hanya realistik dengan pelan berbayar (Workers Paid, USD5/bulan) — itu keputusan pemilik kemudian, bukan sekarang. Bila had harian dicapai, pelanggan memaparkan "Pelayan online penuh untuk hari ini" dan mod solo tetap berfungsi.

## 9. Prestasi pelanggan

Pixel 7 sudah 74/80 draw call selepas 044. Pemain lain tidak boleh menggunakan model penuh untuk semua:

- **≤ 3 pemain terdekat dalam 40 m:** model watak + kenderaan ringkas (sasaran ≤ 2 draw call setiap seorang, geometri dicantum).
- **Selebihnya dalam 150 m:** satu `InstancedMesh` penanda (1 draw call untuk semua).
- Label nama: satu kanvas teks bersama atau HTML overlay bilangan terhad (≤ 3).
- Kontrak 047b menetapkan bajet: Pixel 7 ≤ 80 dengan 7 pemain lain kelihatan.

## 10. Repo dan penghantaran

- Folder baharu `server/` (Worker + DO), `wrangler.toml` sendiri, `tsconfig` sendiri yang memetakan `@/` ke `src/` untuk modul dikongsi.
- Ujian pelayan: Vitest dengan `@cloudflare/vitest-pool-workers` (DO sebenar dalam miniflare, tanpa rangkaian). Ujian pelayar: dua konteks Playwright menyambung ke `wrangler dev` tempatan.
- CI Pages sedia ada tidak deploy Worker. **Akaun Cloudflare dan deploy Worker dibuat oleh pemilik** (`wrangler login` + `wrangler deploy`); Claude/C9 tidak mencipta akaun atau token.
- Kebergantungan baharu (047a): `wrangler`, `@cloudflare/workers-types`, `@cloudflare/vitest-pool-workers` — dev sahaja. `@supabase/supabase-js` dalam `package.json` tidak digunakan oleh mana-mana kod; cadangan buang dalam 047a selepas semakan lesen kontrak 005.

## 11. Pecahan pelan seterusnya

| Pelan | Isi | Bukti selesai |
|---|---|---|
| 047a | Worker + DO bilik: cipta/sertai kod, `hello`/`welcome`, `join`/`leave`, had kadar, alarm 24 jam. UI: Menu → "Main bersama" (cipta / masukkan kod, nama samaran). Kontrak sempadan kod dikongsi | Ujian pool-workers; dua pelayar nampak senarai pemain yang sama |
| 047b | Pemain saling kelihatan: `pos`/`snap`, interpolasi, minat 150 m, LOD §9, semakan kewajaran kedudukan | Dua konteks Playwright: pemain B nampak A bergerak; bajet draw call Pixel 7 |
| 048 | Penghantaran bersama: manifest bilik bernih, `act`/`result`, ganjaran dan wang di pelayan, pelanggan tidak boleh `addMoney` dalam mod online | Ujian pelayan menolak `deliver` di luar zon dan `pos` melompat |
| 049 | Kemasan online: sambung semula selepas rangkaian putus, mesej had harian, telefon sebenar (Redmi 9) | Ujian telefon + 30 minit dua pemain |
| 050+ | Ekonomi bersama/kekal, akaun, bilik lebih besar (perlu keputusan bajet) | — |

## Risiko

1. **Had harian percuma** dicapai jika ramai bermain serentak → mod online gagal hingga 08:00 waktu Malaysia (00:00 UTC). Diterima pada peringkat ujian rakan.
2. **Penipuan kedudukan** masih mungkin dalam had laju kenderaan (pelanggan memegang fizik). Diterima kerana mod kerjasama; ganjaran tetap dikira pelayan.
3. **Modul dikongsi tercemar** oleh import UI kemudian → Worker gagal dibina. Dihalang oleh kontrak sempadan 047a.
4. **Bajet draw call telefon** — dikawal oleh LOD §9 dan kontrak 047b.

## Kelulusan

Pemilik meluluskan dokumen ini → status DILULUSKAN, kemudian perancang menulis pelan + kontrak 047a. Tiada kerja C9 untuk 045.

Rujukan had: Cloudflare Durable Objects — [Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [Limits](https://developers.cloudflare.com/durable-objects/platform/limits/), [WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/), [DO pada Workers Free](https://developers.cloudflare.com/changelog/post/2025-04-07-durable-objects-free-tier/).
