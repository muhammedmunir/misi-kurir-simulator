# Pelan 038b — Mini Characters sebagai watak lalai

**Status: DILULUSKAN (pemilik, 2026-12-06).** Pemilik meluluskan motor prosedur 038 untuk semua pemain dan Kenney Mini Characters (CC0) sebagai set watak lalai.

## Kontrak

- `src/__contract__/032-watak-quaternius.test.ts` dipinda oleh perancang: `lalai = mini`, aset Mini dan lesen CC0 wujud. Merah sehingga kerja ini siap.
- Semua kontrak lain mesti kekal hijau tanpa suntingan.

## Kerja C9 (cawangan `c9/038b-mini-lalai` dari master)

1. `DEFAULT_CHARACTER_SET = "mini"` dalam `src/components/3d/character-style.ts`. `?watak=quaternius` dan `?watak=asal` kekal berfungsi. Fallback apabila aset tiada mesti jatuh ke set yang wujud dalam binaan (Mini atau Quaternius), bukan ke `asal` (Mixamo tidak di-commit).
2. `courier-anim.ts`: `SET_GROUND_SPEED` / `CLIP_GROUND_SPEED` untuk Mini mesti padan laju langkah klip `walk`/`sprint` Mini (tiada kaki meluncur). Kontrak 026 mesti kekal hijau.
3. Preload: `CharacterGLB` memuat awal model set lalai sahaja (Mini); jangan muat Quaternius jika tidak dipilih.
4. Penerima: semua penerima memakai Mini secara lalai; pose serah terima dua watak Mini disemak dalam pelayar.
5. `tests/e2e/pilihan-watak.spec.ts`: tambah `mini`, dan pastikan tanpa parameter URL permainan memuat `/models/mini-characters/`. Bajet render kekal (desktop ≤ 110, Pixel 7 ≤ 80).
6. Kemas kini `THIRD_PARTY_NOTICES.md` (Mini = lalai; skuter Sketchfab tidak lagi dipaparkan tetapi fail dan notis CC-BY kekal kerana kontrak 008), `DEVELOPMENT_STATUS.md`, `CHANGELOG.md`, `plans/HALA-TUJU.md`.

## Gate

`npm run typecheck`, `npx biome check src/`, `npm test` (termasuk 032 hijau), `knip@6.44.1` tiada dapatan baharu berbanding master, Playwright `--project=desktop-chrome --workers=1` kemudian `--project=pixel-7 --workers=1`, binaan dengan `VITE_BASE_PATH=/misi-kurir-simulator/` dan `produksi.spec.ts` terhadap preview itu. Tangkapan siang/malam (berjalan, bawa parsel, tunggang motor, basikal, serah terima) dalam `.playwright-mcp/plan-038b/`.

Satu commit pada `c9/038b-mini-lalai`; jangan merge atau push. Jangan sunting `src/__contract__/` atau `tests/contract/`.
