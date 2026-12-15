# Pelan 052 — Pilih watak: lelaki atau perempuan, dan warna seragam

**Status: pembetulan selepas semakan (2026-12-15).** Garis dasar: `master` selepas commit kelulusan. Cawangan: `c9/052-pilih-watak`.

Pelan ketiga daripada audit `plans/050-audit-uiux.md`.

## Keputusan pemilik

- Pemilik (2026-12-14): "kenapa watak memang kalau player hanya 1 saja ke tak ada kelamin dan lain-lain".
- Pemilik (2026-12-15): setuju urutan 052 → 054 → 053 → 055.
- Tiada muat turun aset. `character-worker.glb` dan `character-female-a.glb` sudah ada dalam repo.

## Yang diukur perancang (master 8fdd4ea, prototaip dibuang)

Tangkapan: `.playwright-mcp/plan-052-pratonton/semua.png` (tidak di-commit).

| Dapatan | Ukuran | Kesan pada pelan |
|---|---|---|
| Model perempuan boleh menunggang dan membawa parsel dengan rangka sedia ada | jarak pedal ≤ 0.044 m; pegangan parsel ~0 m | tiada rangka baharu |
| `character-female-a` membawa tongkat lengan yang dilekat pada mesh lengan | capaian \|x\| 0.549 berbanding 0.384 tanpa tongkat | buang SEBELUM `buildMiniCourierRig`; jika tidak, tulang tangan berada di hujung tongkat |
| Warna baju ialah petak UV pada `colormap.png` | lelaki 1:1; perempuan 5:1 | warna ditukar melalui UV; tiada tekstur atau bahan baharu |
| Kasut Mini menunduk semasa mengayuh | 42–78° | ratakan kepada ≤ 25° |
| Bajet online Pixel 7 | 71/80 draw call | 3 watak 3D berjalan kaki dijangka menambah ~3 |

## Skop

**Termasuk:** pemilih dan pratonton, simpanan solo, Tetapan, lobi online, watak pemain online yang berjalan kaki, kasut pada pedal.

**Tidak termasuk:**
- penunggang online atas basikal/motor (kekal bentuk ringkas);
- penerima dan pekerja kilang: rupa kekal, termasuk tongkat lengan penerima;
- topi, rambut, warna kulit dan pakaian tambahan;
- reka bentuk semula menu utama (055);
- kurier yang menutup penerima dalam syot serah terima potret (dibawa ke 054a).

## Kontrak (C9 tidak boleh menyunting)

- `src/__contract__/052-pilih-watak.test.ts`: kod watak, model, tongkat, rangka, warna, simpanan, protokol. Bahagian model (B) sudah disahkan boleh dipenuhi dengan prototaip perancang.
- `tests/contract/e2e/pilih-watak.spec.ts`: UI, dunia, simpanan, kayuhan, online dan bajet.

**Kekangan kontrak lama:**
- `008-model-kurier`: `PlayerController.tsx` mesti kekal mempunyai tepat dua `<CharacterGLB model="courier"`. Hantar watak melalui prop tambahan selepas `model`.
- `FactoryWorkers.tsx` juga memakai `model="courier"`: mesti kekal pekerja biru walaupun pemain memilih perempuan.
- Lalai ialah lelaki biru = rupa sekarang (`watak-mini-kadar`, `mini-characters`, `pilihan-watak`).
- `pilihan-watak`: dengan `?watak=quaternius`, tiada GLB Mini dimuat. Pemilih dan pratonton hanya muncul untuk set `mini`.
- `bundle.spec`: menu utama tidak memuat three/rapier. Pratonton dimuat secara `lazy`.
- Semua E2E lama mengisi nama lalu terus menekan "Mula Misi": aliran itu mesti kekal berfungsi tanpa memilih apa-apa.
- `047a`: `hello` dan `players` tanpa watak mesti kekal tanpa kunci `look`.

## A — Data dan simpanan

- `src/data/courier-look.ts` (tulen): API dalam pengepala kontrak unit.
- `Player.look?: string`; `createNewGame(name, look?)`. Simpanan lama atau kod rosak → lalai, tanpa menolak simpanan. `SAVE_VERSION` kekal 1.

## B — Model

- `src/components/3d/courier-look-mesh.ts`: `courierUrl(look)` dan `dressCourier(root, look)`.
  - Buang segi tiga lengan `character-female-a` pada petak 1:1 dan 5:3 (tongkat dan manset).
  - Pindahkan petak baju pada badan dan lengan: biru 1:1, hijau 9:2, merah 15:2. Seluar kekal biru.
  - Salin geometri sebelum mengubah; GLB dikongsi dengan penerima. Lupuskan salinan semasa unmount.
- `CharacterGLB` menerima `look?` (hanya berkesan untuk `courier` + `mini`). Menukar watak semasa bermain membina semula model tanpa ralat.
- Kasut: ikat mesh kasut pada tulang `kasut±1` dan ratakan tapak semasa menunggang basikal (≤ 25°). Berjalan, berlari, motor dan `pedalGap` ≤ 0.06 tidak berubah.

## C — Antara muka

- Satu komponen pemilih dikongsi oleh Permainan Baru, Tetapan dan lobi online.
  - Radio sebenar dalam `radiogroup` "Watak" dan "Warna seragam", ≥ 44 px, fokus papan kekunci jelas, kontras ≥ 4.5:1.
  - Warna ditunjukkan dengan petak warna DAN nama.
- Permainan Baru:
  - pratonton 3D berpusing perlahan, pegun jika `reducedMotion` atau `prefers-reduced-motion`;
  - potret: pratonton di atas, pilihan di bawah; landskap rendah: sebelah-menyebelah;
  - jika WebGL pratonton gagal, pemilih dan "Mula Misi" masih berfungsi;
  - kanvas tanpa atribut `data-engine`; konteks WebGL dilupuskan semasa keluar skrin;
  - slot simpan palsu "Slot 1–3 — Kosong" dibuang kerana tidak berfungsi, kecuali kontrak lama menuntutnya.
- Tetapan: seksyen "Watak kurier", hanya jika permainan sudah dimuat. Perubahan berkuat kuasa dan disimpan serta-merta.
- Kredit Tetapan dibetulkan: watak lalai ialah Kenney Mini Characters (CC0).

## D — Online

- `hello.look?` dan `RoomPlayer.look?` (kod). Nilai rosak diabaikan. `PROTOCOL_VERSION` kekal 1: klien baharu dengan Worker lama masih berfungsi dan semua orang kelihatan lalai.
- Lobi: pemilih sebelum masuk bilik; pilihan diingati dalam `localStorage` (gagal baca/tulis tidak menghalang lobi). `enterOnlineWorld` menerima watak itu dan tidak mengubah watak simpanan solo. Sambung semula menghantar watak yang sama.
- `RemotePlayers`: pemain penuh (≤ 3) dengan `vk: "kaki"` dipaparkan sebagai kurier Mini beranimasi (`idle`/`walk`/`run` ikut kelajuan) dalam kumpulan `pemain-<id>`, tanpa bayang (`noShadow`). Pudar semasa isyarat hilang dikekalkan. Bentuk ringkas dipakai sementara model dimuat. Kenderaan dan penanda tidak berubah.
- Kemas kini `scripts/bilik-tiruan.ts` hanya jika perlu.
- **Selepas merge, pemilik perlu deploy semula Worker** supaya watak dilihat pemain lain. Boleh dibuat sekali dengan deploy 048+049 yang belum selesai.

## E — Ujian dan dokumen C9

- `OnlineLobby.test.tsx`: pilihan dihantar dalam `hello` dan diingati.
- Ujian unit untuk kasut, `FactoryWorkers` kekal lalai, dan `enterOnlineWorld`/`leaveOnlineWorld` mengekalkan watak solo.
- API dev: `onlineDemo(others, vk?)` dan `onlineWorld().remotes[].look`.
- `DEVELOPMENT_STATUS.md`, `CHANGELOG.md`, `TECHNICAL_DECISIONS.md`, `THIRD_PARTY_NOTICES.md` jika kredit berubah.

## Kuasa C9 (arahan pemilik)

C9 melaksanakan seluruh pakej hingga gate lulus tanpa bertanya: cari punca sebenar, baiki dalam kod produksi atau ujian MILIK C9, jalankan semula, dan catat dalam laporan. Ujian masa yang gagal hanya bila mesin sibuk mesti diulang bersendirian; laporkan kedua-dua keputusan.

Kekal tidak boleh:
- menyunting `src/__contract__/` atau `tests/contract/`;
- melonggarkan konfigurasi gate;
- menukar versi Playwright (kekal 1.65.1) atau menjalankan `npx playwright install`;
- memuat turun aset;
- menulis `.env*`;
- push, merge atau deploy;
- mula pelan seterusnya.

## Gate

Mesin lapang, satu proses pada satu masa.

1. `npx tsc --noEmit` dan `npm run typecheck:server`.
2. `npx biome check src/ server/`.
3. `npm test` — 0 gagal.
4. Knip@6.44.1 berbanding asas — tiada dapatan baharu.
5. Playwright konfigurasi utama, suite penuh, `--workers=1 --retries=0` untuk KEDUA-DUA profil. Laporkan `[pilih-watak …]`, `[online-watak …]` dan `[bandar-online …]`.
6. Binaan Pages (PowerShell, `VITE_BASE_PATH=/misi-kurir-simulator/`) + `produksi.spec.ts` kedua-dua profil.
7. `npm run test:online-tempatan` — 0 failed.
8. Tangkapan dalam `.playwright-mcp/plan-052/`:
   - Permainan Baru di desktop, potret 412×915 dan landskap 823×309;
   - enam gabungan watak dan warna dalam dunia;
   - perempuan berjalan, mengayuh (4 fasa engkol), menunggang motor, membawa kotak dan guni, serah terima;
   - Tetapan, lobi online, dan tiga pemain online berjalan kaki.
9. Akhiri laporan dengan "sedia untuk semakan perancang".

**STOP dan lapor verbatim hanya jika** kontrak bercanggah atau mustahil dipenuhi bersama (sertakan ukuran).

## Pembetulan selepas semakan akhir (2026-12-15)

Kontrak: `tests/contract/e2e/pilih-watak-kemas.spec.ts` (gagal 8/8 pada e42fbce).

1. **Pratonton memotong kepala.** Kamera `CourierPreview` memandang (0, 0, 0), jadi kasut berada di tengah kanvas (atas 1.44, bawah −0.05). Pandang tengah badan supaya seluruh badan berada dalam ±0.97.
2. **"Mula Misi" terpotong** pada 823×309: butang 277–321 px, tinggi skrin 309 px.
3. **Model online dibina semula** apabila susunan jarak bertukar. Slot mengikut susunan `pickLod`, dan `getOpacity` sebaris menjadi kebergantungan `useMemo` model, jadi semua watak dibina semula. Slot mesti melekat pada `id` dan fungsi mesti stabil.
4. **Lobi online:** `fieldset` pembalut pemilih memaparkan sempadan putih lalai pelayar dan melekat pada medan nama. Buang sempadan dan beri jarak.
