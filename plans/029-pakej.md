# Pelan 029 — Pakej: kerjaya kurier (reputasi, statistik, naik level, profil)

Pelaksana: **C9**, dari mula hingga akhir. Penyemak: Claude (sekali, pada akhir pakej). Cawangan `c9/029-pakej` (dicabang daripada master `c3eb3c3`).

## Kenapa

Gelung gudang → hantar → ganjaran sudah lengkap, tetapi kemajuan pemain hampir tidak kelihatan:
- `Player.reputation`, `totalDeliveries`, `successfulDeliveries` dan `failedDeliveries` disimpan sejak simpanan v1 tetapi **tidak pernah dikemas kini**.
- `session.lastParking` dicatat "untuk reputasi nanti", tetapi tiada kesan.
- `addXP` menaikkan level secara senyap; HUD hanya memaparkan `Lv.N`.

Pakej ini menjadikan kemajuan itu nyata **tanpa mengubah format simpanan** (semua medan sudah wujud).

## Cara kerja pakej (sama seperti 027/028)

- Laksanakan item **A → C** mengikut turutan, dengan **satu commit setiap item** (mesej tanpa awalan @). Gate ringkas (tsc, biome, vitest) selepas setiap item; gate penuh sekali pada akhir.
- **Jangan berhenti** bila satu item tersekat. Catat dalam laporan (fail:baris, nilai dijangka/sebenar, apa yang dicuba), kemudian teruskan.
- **STOP hanya jika:**
  - perlu menyunting `src/__contract__/` atau `tests/contract/`;
  - risiko data atau simpanan pemain hilang;
  - perlu commit model Mixamo.
- Ujian unit biasa (di luar folder kontrak) boleh dikemas kini. Senaraikan setiap perubahan (fail:baris, lama → baharu).
- Pada titik permulaan, hanya `src/__contract__/029-kerjaya.test.ts` gagal (modul `@/career/reputation` belum wujud). Kontrak lain lulus.
- UI: ikut doktrin antislop dalam `CLAUDE.md` (tipografi jelas, satu aksen, kontras cukup, tiada kecerunan ungu generik). Gunakan gaya HUD/panel sedia ada (`.wh-panel`, `.hud-top`), jangan cipta sistem gaya baharu.

## A — Reputasi dan statistik penghantaran

Kontrak: `src/__contract__/029-kerjaya.test.ts`.

1. **Modul tulen baharu `src/career/reputation.ts`:**
   - `REPUTATION_MAX = 100`.
   - `reputationDelta({ outcome, zoneId, parking })`, dengan `outcome: "home" | "neighbour" | "titip" | "absent" | "refuse"` dan `parking: ParkingCheck | null`:
     - `home`/`neighbour` +2, `titip` +1, `absent`/`refuse` 0;
     - jika `parking.zoneId === zoneId`: dalam kotak +1, luar kotak −2. Parkir di alamat lain atau jauh tidak dikira.
   - `applyDeliveryOutcome(player, { success, reputation })` → `Player` baharu (tidak mengubah asal): `totalDeliveries` +1, `successfulDeliveries` atau `failedDeliveries` +1, reputasi diklamp `0..REPUTATION_MAX`. Tidak menyentuh wang/XP.
   - `reputationStars(rep)` → `floor(rep / 20)`, maksimum 5.
2. **Stor:**
   - Tambah `recordDeliveryOutcome(...)` dalam `useGameStateStore` (atau fungsi pembantu yang memanggil `updatePlayer`).
   - Panggil dalam `interact` (cabang `deliver`), `confirmHandover` (bila `result.action === "deliver"`) dan `reportAbsent` (paket gagal), **sebelum** `set({ session` dalam fungsi yang sama (sebab sama dengan 027 C: autosave mengambil snapshot serentak).
   - `outcome` diambil daripada `handover.mood` dan `neighbourAvailable` (titip = `absent` + jiran ada). `parking` = `session.lastParking`.
   - **Pratonton serah terima (`handoverPreview`, Pelan 028) TIDAK boleh mencatat apa-apa.**
   - Tiada catatan dua kali untuk paket yang sama (contohnya `reportAbsent` kemudian `return_packets`).
3. **Maklum balas:** mesej interaksi sedia ada selepas serahan ditambah reputasi, contohnya `"Paket diserahkan · +2 reputasi"`, `"Motor di luar kotak parkir · −2 reputasi"`. Pendek, dalam BM.
4. **Ujian regresi biasa:** serahan melalui stor (rumah, titip, tiada, parkir luar kotak) → statistik dan reputasi dalam stor DAN dalam simpanan terakhir (`startAutosave` + backend palsu, seperti `src/save/autosave.test.ts`) betul. Pratonton + Batal tidak mengubah statistik.

**Jangan** tambah medan pada `ManifestSummary` (kontrak `005-langkah-6-tutup-manifest.test.tsx:73` mengunci bentuknya dengan `toEqual`).

## B — Naik level kelihatan

1. **Bar XP** dalam HUD atas, di sebelah `Lv.N`: nipis, `xp / xpToNext`, dengan `aria-label` seperti `"XP 40 daripada 130"`. Tidak menambah tinggi HUD pada potret 360×640 (semak dengan `landscape-overlap.spec.ts` dan tangkapan potret).
2. **Notis naik level:** bila `player.level` naik semasa bermain (bukan semasa muat simpanan atau permainan baharu), paparkan notis `"Naik ke Lv.N"` selama ~3 s, `role="status"`. Jika naik beberapa level sekali gus, paparkan level akhir sahaja. Hormati `reducedMotion` (tiada animasi skala/lantunan).
3. **Bintang reputasi** dalam HUD: `reputationStars` sebagai ★/☆ (5 slot), dengan `aria-label="Reputasi N daripada 100"`.
4. **Ringkasan manifest** (`ManifestSummaryPanel.tsx`): tambah baris "Reputasi" yang memaparkan bintang dan nilai semasa pemain (dibaca daripada `useGameStateStore`, bukan medan baharu dalam `summary`).
5. **E2E biasa** `tests/e2e/kerjaya.spec.ts` (bukan `tests/contract/`), kedua-dua profil:
   - serahan sebenar → bar XP berubah dan bintang/nilai reputasi bertambah;
   - naikkan XP hampir ke had melalui stor (`__mks` atau `page.evaluate` pada stor yang terdedah, jika ada; jika tiada, tambah kaedah dev `__mks.addXP(n)` dalam `src/dev/test-api.ts`) → serahan → notis `"Naik ke Lv.2"` kelihatan dan hilang;
   - muat semula → Teruskan → level, XP dan reputasi kekal, dan **tiada** notis naik level dipaparkan.

## C — Panel profil kurier

1. Butang kecil pada HUD (ikon/nama kurier, sasaran sentuh ≥ 44 px) membuka panel **Profil** (gunakan `.wh-panel`):
   - nama, level, XP, reputasi (bintang + nilai);
   - jumlah penghantaran, berjaya, gagal, kadar kejayaan (%; "—" jika 0 penghantaran);
   - jumlah pendapatan (`totalEarnings`, format RM sedia ada).
2. Panel tidak boleh dibuka semasa serah terima atau panel gudang terbuka; tutup dengan butang "Tutup" dan Escape. Pergerakan pemain dihentikan semasa panel terbuka (ikut corak panel sedia ada).
3. Pada potret dan landskap telefon, panel boleh ditatal dan butang Tutup sentiasa kelihatan (ingat B18).
4. Ujian komponen biasa (`*.test.tsx`) untuk kadar kejayaan dan keadaan 0 penghantaran.

## Gate akhir

- tsc;
- biome src/ (kod keluar 0);
- vitest (SEMUA);
- knip@6.44.1 tanpa baris baharu berbanding `c3eb3c3` (worktree sementara di luar repo, buang selepas itu);
- playwright (semua profil, termasuk `tests/e2e/kerjaya.spec.ts`);
- bajet render (HUD baharu tidak menambah draw call; laporkan `renderInfo` adegan `alamat` sebelum/selepas).

Memori terhad: SATU pelayan dev pada satu masa; tutup selepas selesai. Pastikan fail kontrak kekal LF (`git ls-files --eol`).

## Laporan akhir

- Hash setiap commit (A, B, C) dan fail yang diubah.
- Keputusan gate.
- Item yang tersekat, jika ada.
- Jadual reputasi yang diperhatikan dalam E2E (keadaan → perubahan).
- Tangkapan yang sudah anda semak sendiri, dalam `.playwright-mcp/plan-029/`:
  - `hud-potret.png`, `hud-landskap.png` (bar XP + bintang);
  - `naik-level.png` (notis);
  - `profil-potret.png`, `profil-landskap.png`, `profil-desktop.png`;
  - `ringkasan.png` (baris Reputasi).
