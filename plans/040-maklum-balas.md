# Pelan 040 — Borang maklum balas + kekeliruan yang boleh diukur

**Status: SELESAI (2026-12-06).** Diluluskan pemilik dengan "setuju" pada 2026-12-06.

**Keputusan pemilik (2026-12-06, semua empat cadangan diterima):**

1. Borang dibuka dari **menu utama sahaja**.
2. Maklum balas sampai kepada pemilik melalui **muat turun `.json`**. Tiada Supabase, tiada hantaran keluar.
3. Bahagian B **senarai dahulu** dengan angka; pemilik pilih nombor mana untuk dibetulkan.
4. Pelan ini kekal **040**. Pelan bundle/wasm Rapier diberi nombor **046** (lihat "Percanggahan nombor" di bawah).

---

## 1. Kontrak

Dua penghantar:

- **A.** Borang maklum balas ringkas dalam permainan, boleh dihantar tanpa meninggalkan permainan.
- **B.** Senarai kekeliruan yang boleh diukur **tanpa** pemain — angka sebenar, bukan pendapat.

Tetapan yang tidak boleh dilanggar:

- Fizik permainan tidak dijeda untuk membuka borang (corak `isProfileOpen()` di `src/components/3d/player/frame.ts:110`).
- `SAVE_VERSION` kekal 1 (`plans/HALA-TUJU.md` prinsip #3).
- Tiada `fetch`, `XMLHttpRequest` atau `sendBeacon` dalam `src/feedback/`.
- Semua teks paparan dalam Bahasa Melayu Malaysia.

## 2. Stack

TypeScript + React 19, zustand, IndexedDB stor baharu `"feedback"`, vitest + jsdom, Playwright, Biome, `tsc --noEmit`. Semua ikut baki projek.

## 3. Model data

```ts
// src/feedback/types.ts
export type FeedbackRating = 1 | 2 | 3 | 4 | 5;

export interface FeedbackEntry {
  id: string;                 // generateId() dari @/lib/utils
  createdAt: number;          // epoch ms (UTC disimpan; dipapar waktu tempatan)
  appVersion: string;         // pemalar APP_VERSION
  scene: string;              // scene semasa semasa dihantar
  rating: FeedbackRating;     // WAJIB, 1..5
  confusion: ConfusionTag[];  // boleh kosong, maksimum 4
  note: string;               // boleh kosong, maksimum 300 aksara
  gameMinutes: number | null; // menit dunia permainan, null jika di luar permainan
  deliveries: number | null;  // player.successfulDeliveries, null jika tiada pemain
}

export type ConfusionTag =
  | "tak-tahu-di-mana" | "tak-tahu-cara" | "terlalu-lambat" | "wang"
  | "kenderaan" | "teks" | "kawalan" | "lain";
```

Kekangan dipaksa oleh `validateFeedback()` dan diuji: rating integer 1..5; nota ≤ 300; tag ≤ 4 tanpa duplikat; `id` unik (keyPath IndexedDB); `createdAt` bukan masa depan.

Stor IndexedDB: `DB_NAME = "misikurir-db"` kekal, `DB_VERSION` **1 → 2**. `onupgradeneeded` menambah stor `"feedback"` (keyPath `id`, indeks `createdAt` bukan unik) dan **tidak menyentuh** `"saves"`.

## 4. Metrik eksak (`src/feedback/summary.ts`)

| Metrik | Formula |
|---|---|
| Bilangan | `entries.length` |
| Skor purata | `Math.round((sum(rating) / count) * 10) / 10` |
| Tag teratas | `count(tag)` susun turun; seri diikut turutan dalam `CONFUSION_TAGS` |
| Peratus keliru | `count(rating <= CONFUSED_MAX_RATING) / count × 100`, `CONFUSED_MAX_RATING = 2` |

Semua aritmetik dikira dengan kod dan diuji dengan data contoh.

## 5. Wiring

| Fail | Peranan | Dipanggil dari |
|---|---|---|
| `src/feedback/types.ts` | Jenis + pemalar had | `validate.ts`, `store.ts`, `FeedbackForm.tsx` |
| `src/feedback/validate.ts` | `buildEntry()`, `validateFeedback()` | `store.ts` |
| `src/feedback/summary.ts` | `summarize()` | `FeedbackForm.tsx` |
| `src/feedback/backend.ts` | `feedbackBackend` (corak `src/save/backend.ts`) | `store.ts` |
| `src/feedback/store.ts` | zustand: `load()`, `submit()`, `exportJson()`, `reset()` | `FeedbackForm.tsx` |
| `src/feedback/FeedbackForm.tsx` | UI borang | `src/app.tsx:27` |
| `src/types/scene.ts` | `Scene.FEEDBACK` baharu | `MainMenu.tsx`, `app.tsx` |
| `src/components/MainMenu.tsx:101` | Butang "Maklum balas" | — |
| `src/lib/idb.ts` | `DB_VERSION` 2, `FEEDBACK_STORE` | `backend.ts` |

Laluan pengguna: menu utama → **"Maklum balas"** → isi → **"Hantar"** → mesej sah → **"Muat turun .json"**.

## 6. Keselamatan

Tiada pelayan, jadi tiada CSRF/login/kadar. Yang dijaga: XSS (semua teks melalui JSX, `dangerouslySetInnerHTML` dilarang dan diuji dengan grep), tiada data peribadi dikumpul, tiada hantaran luar (diuji dengan grep dan dengan e2e yang mengosongkan senarai permintaan selepas borang sedia).

## 7. Bahagian B — kekeliruan yang boleh diukur tanpa pemain

Semua angka diukur pada `master` 85439a4 dengan skrip node.

| # | Dapatan | Angka |
|---|---|---|
| B-1 | Emoji dalam teks paparan | 14 aksara dalam 8 fail (`HUD.tsx`, `MainMenu.tsx`, `ManifestSummaryPanel.tsx`, `ProfilePanel.tsx`) |
| B-2 | Warna hardcode | 164 hex `#rrggbb` lwn 4 guna `var(--color-…)` |
| B-3 | Saiz fon berpecah | 58 deklarasi, 8 saiz berbeza (10–20px) |
| B-4 | Gaya inline | 113 blok `style={{}}` dalam `.tsx`, tiada CSS komponen |
| B-5 | Label tidak konsisten | "Mulakan Misi" (`MainMenu.tsx:87`) lwn "Mula Misi" (`MainMenu.tsx:88`, `LoadSavePanel.tsx:99`) |
| B-6 | Versi paparan palsu | "Versi 0.0.0-alpha (Phase 0)" — pemain tidak boleh melaporkan versi dengan tepat |
| B-7 | Tiada jalan keluar selepas gagal | Satu-satunya jalan ialah buang simpanan |

### Butiran setiap dapatan

**B-1. Emoji dalam teks paparan — 14 aksara dalam 8 fail.** Kaedah: regex `[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]` atas fail `.tsx` bukan ujian.

| Fail | Baris | Aksara |
|---|---|---|
| `src/components/HUD.tsx` | 208, 254, 297, 403, 405, 406, 424 | `★ 💾 👤 📦 🔍 ✅` |
| `src/components/MainMenu.tsx` | 88, 96, 99 | `🚀 📦 💾 ⚙️` |
| `src/delivery/ManifestSummaryPanel.tsx` | 68 | `★` |
| `src/delivery/ProfilePanel.tsx` | 149 | `★` |

Emoji tidak diterjemah antara fon, hilang pada sesetengah peranti Android lama, dan `📦`/`💾` membawa makna yang sudah ada dalam teks bersebelahan. `★` pada HUD 208 ialah reputasi — tanpa teks "Reputasi" bersebelahan, pemain tidak tahu itu apa.

**B-2. Warna hardcode — 164 hex `#rrggbb` lwn 4 guna `var(--color-…)`.** `src/index.css` sudah mendefinisi 12 token warna (baris 5–16) tetapi komponen hampir tidak menggunakannya. Akibat: satu perubahan palet tidak sampai ke UI; kontras sukar diagihkan.

**B-3. Saiz fon berpecah — 58 deklarasi, 8 saiz berbeza.** Taburan: `10px`×1, `11px`×5, `12px`×13, `13px`×5, `14px`×13, `15px`×2, `16px`×15, `18px`×1, `20px`×3. `11px` dan `10px` tidak dibaca pada telefon; tiada skala tipografi.

**B-4. 113 blok `style={{}}` inline dalam `.tsx`.** Tiada fail CSS komponen; semua gaya dalam JS. Akibat: sukar audit kontras secara berpusat; `:focus-visible` dan media query sukar ditambah.

**B-5. Label butang tidak konsisten.** `src/components/MainMenu.tsx:87` → `menuButtonStyle("Mulakan Misi")` tetapi baris 88 memaparkan `🚀 Mula Misi`. `src/components/LoadSavePanel.tsx:99` → `Mula Misi`. Ujian e2e mencari `"Mula Misi"`. Menu utama dan panel muat/simpan memanggil tindakan sama dengan dua nama.

**B-6. Versi paparan palsu — "Versi 0.0.0-alpha (Phase 0)".** Footer `MainMenu.tsx`. Pemain tidak boleh melaporkan versi apabila ada pepijat. Berkait terus dengan Bahagian A: `FeedbackEntry.appVersion` ada supaya setiap maklum balas bawa versi.

**B-7. Tiada jalan keluar selepas gagal.** Blok ralat `MainMenu.tsx": "Mulakan Permainan Baru untuk bermain semula." Satu-satunya jalan ialah buang simpanan; tiada butang "Kembali".

**Belum diukur (jujur):** kontras sebenar (perlu pelayar + alat kontras), kekeliruan sebenar pemain (hanya borang ini boleh jawab), prestasi pada Redmi 9.

## 8. Langkah

- [x] **1.** Kontrak. *Rencananya `src/__contract__/040-maklum-balas.test.ts`. **Tidak dapat dibuat** — hook melindungi `src/__contract__/` dan fail kontrak ditulis oleh perancang. Assertions dipindahkan ke `src/feedback/feedback.test.tsx` (kumpulan A).*
- [x] **2.** Ujian unit ditulis dahulu (`validate`, `summary`, had). *Merah: modul belum wujud.*
- [x] **3.** `types.ts` + `validate.ts` + `summary.ts`. *`Tests  773 passed (773)`.*
- [x] **4.** `DB_VERSION` 1→2 + stor `"feedback"`. *Ujian e2e "simpanan permainan v1 masih dibaca selepas DB_VERSION naik ke 2" lulus; `SAVE_VERSION` kekal 1.*
- [x] **5.** `backend.ts` + `store.ts`.
- [x] **6.** `FeedbackForm.tsx` — rating 1–5 (`aria-pressed`, label BM), tag checkbox, textarea `maxLength={300}` + kiraan aksara, "Hantar" `disabled` tanpa rating, "Muat turun .json", mesej sah `<output>`.
- [x] **7.** Sambung: `MainMenu.tsx:101` + `app.tsx:9,27` + `Scene.FEEDBACK`.
- [x] **8.** Gelung penuh: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run test:e2e`. Semak aksara asing = 0.
- [x] **9.** Tangkapan skrin 320×568 dan 1280×800 + `lihat-imej.mjs`. *Semakan visual pertama menunjukkan butang penilaian terlalu sempit pada 320px (2 lajur, sasaran sentuh ~140px). Dibetulkan: `flex: "1 1 50%"` dalam `ratingButtonStyle`, dengan ujian DOM dahulu (merah pada `88px`, hijau selepas pindaan). Semakan semula mengesahkan 5 baris penuh, teks tidak terpotong.*
- [x] **10.** Kemas kini `plans/HALA-TUJU.md` baris 040 + commit pada `master`.

## 9. Bukti

```
Test Files  71 passed (71)
     Tests  773 passed (773)
Checked 205 files in 125ms. No fixes applied.
  12 passed (17.7s)          <- tests/e2e/maklum-balas.spec.ts, dua projek
  48 passed (13.8m)          <- npm run test:e2e --workers=3, 12 skipped, exit 0
```

## 10. Percanggahan nombor

Pemilik menetapkan pelan bundle/wasm Rapier = **045**. Tetapi `plans/HALA-TUJU.md` baris 045 sudah diisi oleh "Dokumen seni bina online (tanpa kod)". Pelan Rapier dengan itu diberi **046** dan "Dokumen seni bina online" kekal 045. **Perlu pengesahan pemilik** — jika pemilik mahu Rapier = 045, baris 045 sedia ada perlu dinombor semula.

## 11. Yang belum dibuat

- Pelan bundle/wasm Rapier (046) — belum dimulakan.
- Ujian telefon Redmi 9 dan 3–5 pemain sebenar melalui pautan web.
- `npx knip` gagal dalam persekitaran ini (`Cannot find module './parser.wasi.cjs'` — cache npx rosak); knip tiada dalam `package.json`. Sambungan kod disahkan dengan `grep -rn`, bukan knip.
- `mini-characters.spec.ts` gagal **sebelum** pelan ini (dibuktikan pada commit bersih 85439a4 dalam worktree baca-sahaja: `page.waitForResponse` timeout pada baris 36). Bukan akibat pelan 040.