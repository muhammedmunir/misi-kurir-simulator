# Pelan 052b — Simpanan solo tidak hilang, dan slot watak online

**Status: SIAP (2026-12-16, `master` e5f107c).** Cawangan: `c9/052b-simpanan`. Pelaksana: maxgen.

## Dibuktikan perancang pada master 20cffbc

| Masalah | Bukti |
|---|---|
| Permainan Baru menindih satu-satunya simpanan tanpa bertanya | tiada dialog; kunci IndexedDB `current` ditulis semula |
| Kurier baharu mewarisi parsel lama | Ali (1 parsel) → Menu → Permainan Baru "Budi": Budi ada 1 parsel |
| "Menu" tidak menyimpan | RM123 ditambah, Menu, muat semula: wang kembali kepada nilai lama |
| Menu utama mengelirukan selepas bermain | "Teruskan", "Mula Misi" dan "Muat / Simpan" serentak; "Muat / Simpan" membuka Permainan Baru |
| Pemain online baharu yang lebih dekat merampas slot watak sedia ada | Demo 4 dibina semula apabila bergerak dari z 44 ke z 60 |

## Skop

### A — Permainan Baru
- "Mula Misi" memeriksa simpanan DAN permainan dalam memori. Jika salah satu wujud: `alertdialog` "Ganti permainan lama?" yang menyebut nama kurier lama dan menyatakan wang, kenderaan dan kemajuannya akan diganti.
- Butang: "Batal" (fokus awal) dan "Ganti dan mula", kedua-duanya ≥ 44 px. Escape = Batal. Batal mengekalkan nama dan watak yang dipilih, serta memulangkan fokus kepada "Mula Misi".
- Utamakan `<dialog>` asli dengan `showModal()`. Warna ikut token sedia ada. Muat sepenuhnya pada 823×309.
- Tiada simpanan dan tiada permainan dalam memori: terus mula, tanpa dialog.
- Simpanan rosak: masih bertanya, dengan teks tanpa nama. Ralat membaca simpanan: beritahu pemain dan minta pengesahan yang sama; jangan menindih senyap-senyap.
- Tekan dua kali tidak memulakan dua permainan.
- Sesi penghantaran dikosongkan apabila kurier baharu dicipta. `enterOnlineWorld`/`leaveOnlineWorld` mesti kekal memulihkan sesi solo.

### B — Menu
- "Menu" dalam permainan solo menunggu `saveNow` sebelum keluar. Jika simpanan gagal, tetap keluar (permainan masih dalam memori) dan beritahu pemain.
- Menu utama: satu "Teruskan" (ke permainan dalam memori jika ada, jika tidak ke simpanan) dan satu "Permainan Baru". Buang "Mula Misi" dan "Muat / Simpan".
- Menu utama mesti kekal tidak memuat three/rapier (`bundle.spec`).

### C — Online
- `RemotePlayers.tsx`: simpan dahulu slot semua pemain yang kekal "penuh", kemudian barulah beri slot kosong kepada pemain baharu.

### D — Ujian dan dokumen
- Ujian unit milik pelaksana: simpanan rosak, ralat membaca, kegagalan menyimpan semasa Menu, dan sesi solo pulih selepas online.
- `DEVELOPMENT_STATUS.md`, `CHANGELOG.md`, `BUG_TRACKER.md`.

**Di luar skop:** slot simpanan berbilang, simpanan awan, reka bentuk semula menu (Codex), `SAVE_VERSION`, pelayan online.

## Kontrak

- `tests/contract/e2e/simpanan-baru.spec.ts` (baharu). Disahkan boleh dipenuhi dengan prototaip perancang, kedua-dua profil.
- `tests/contract/e2e/pilih-watak.spec.ts`: satu langkah kini mengesahkan dialog.
- Dengan prototaip, 642 kontrak unit dan E2E simpanan lama kekal lulus.

## Gate

Satu proses pada satu masa.

1. `npx tsc --noEmit` dan `npm run typecheck:server`.
2. `npx biome check src/ server/`.
3. `npm test`.
4. `npx knip@6.44.1`: tiada dapatan baharu berbanding asas.
5. Playwright suite penuh, kedua-dua profil, `--workers=1 --retries=0`.
6. Binaan Pages (PowerShell, `VITE_BASE_PATH=/misi-kurir-simulator/`) dan `produksi.spec.ts`, kedua-dua profil.
7. `npm run test:online-tempatan`.
8. Tangkapan dalam `.playwright-mcp/plan-052b/`: dialog dan menu utama selepas bermain, pada 1280×720, 412×915 dan 823×309.
