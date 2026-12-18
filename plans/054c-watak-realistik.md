# Pelan 054c — Watak realistik

**Status: SEDIA** · Pelaksana: Codex · Semakan: Claude · Cabang: `c9/053-stesen` (teruskan; jangan buat cabang baharu)

## Matlamat

Pemilik tidak mahu rupa chibi. Watak mesti realistik seperti The Sims. Prototaip Codex (komit 39081ac, `prototaip/`) diluluskan sebagai arah, dengan pembaikan. Pelan ini menyiapkan prototaip itu, kemudian menggantikan kurier, penerima dan pejalan kaki dalam permainan.

## Fakta sedia ada

- Set watak: `src/components/3d/character-style.ts` (`CharacterSet = "asal" | "quaternius" | "mini"`, `CHARACTER_SETS`, `DEFAULT_CHARACTER_SET = "mini"`, klip `idle walk run carry carryWalk pickup take drive`, `RIG_BONES`). Pemuat: `CharacterGLB.tsx` (`UPPER_BY_SET` untuk klip berlapis). Pejalan kaki: `Pedestrians.tsx` dengan animasi dibakar (`pedestrian-bake.ts`, `pedestrian-look.ts`). Penerima: `src/delivery/Receiver.tsx`. Postur tunggang: `player/rider-pose.ts`. Pilih watak: Pelan 052.
- Kontrak yang menyebut set `mini`: 032, 041d, 052, 054a. **Pelaksana tidak boleh menyuntingnya.** Set baharu ditambah di sebelah set lama; set lalai ditukar hanya selepas perancang mengemas kini kontrak (Langkah E).

## Bajet (Redmi 9)

| Perkara | Had |
|---|---|
| Kurier dan penerima (dekat) | ≤ 8,000 segi tiga, 1–2 bahan, ≤ 2 draw call setiap satu |
| Pejalan kaki | ≤ 3,000 segi tiga (LOD), dilukis berkelompok seperti sekarang; bilangan dan draw call tidak lebih daripada 054a |
| Fail `.glb` | ≤ 600 KB setiap watak, termasuk animasi |
| Draw call keseluruhan | pixel-7 ≤ 80, desktop ≤ 110 (semua ujian bajet sedia ada mesti lulus) |

## Langkah (satu komit setiap langkah)

**A — baiki prototaip** (`feat: prototaip watak realistik v2 (054c-A)`)
1. Tangan berbentuk: tapak, ibu jari dan jari bergabung (2–4 kelompok), bukan hujung runcing.
2. Leher, bahu dan kolar baju kemas; buang jalur kolar yang terapung; bahagian celah seluar licin.
3. Variasi: lelaki dan wanita, 3 bentuk badan (kurus, sederhana, berisi), 5 warna kulit, 4 gaya rambut (termasuk tudung), pakaian berbeza. Satu rangka dikongsi.
4. Postur tunggang pada kapcai prototaip: tangan pada pemegang, kaki pada pemijak, tiada bahagian menembusi motosikal.
5. Tangkapan ke `.playwright-mcp/codex/054c-A/`: depan, sisi, belakang dan serong bagi setiap variasi, jalan, lari, dan tunggang. Kemudian **BERHENTI** untuk kelulusan pemilik.

**B — eksport aset** (`feat: aset watak realistik dijana skrip (054c-B)`)
1. Skrip Node `scripts/jana-watak.mjs` menjana `.glb` ke `public/models/realistik/` (kurier, 2 penerima, pejalan kaki LOD). Hasil boleh di-commit (dicipta sendiri). Skrip berulang dengan hasil sama.
2. Klip mengikut nama `Clip` sedia ada; nama tulang sesuai dengan `RIG_BONES` atau pemetaan baharu dalam set.

**C — set "realistik"** (`feat: set watak realistik boleh dipilih (054c-C)`)
1. Tambah `realistik` kepada `CharacterSet`, `CHARACTER_SETS`, `isCharacterSet`, `UPPER_BY_SET`, dan pemilih watak 052. Set lalai **kekal** `mini` dalam langkah ini.
2. Kurier, penerima dan serah terima berfungsi dengan set ini (memegang kotak, ambil, beri, tunggang basikal, motor dan kereta). `?watak=realistik` atau pemilih untuk menguji.

**D — pejalan kaki realistik** (`feat: pejalan kaki realistik (054c-D)`)
1. Bakar animasi daripada model realistik dengan variasi Langkah A. Bilangan, bajet dan logik 054a tidak berubah.

**E — perancang** (bukan Codex): kemas kini kontrak 032, 041d, 052, 054a dan tukar lalai kepada `realistik`. Codex berhenti selepas D.

## Syarat

- Ikut semua syarat dalam prompt Codex dan `CLAUDE.md`.
- Jika kontrak menghalang langkah, jangan cari jalan pintas: tulis puncanya dalam `plans/SERAHAN.md`, kemudian berhenti.
- Setiap langkah: tangkapan sebelum/selepas dalam `.playwright-mcp/codex/054c-<langkah>/` (tidak di-commit).
