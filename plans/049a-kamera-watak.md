# Pelan 049a — Kamera kenderaan, pandangan telefon menegak, pemain tidak tertutup, tangan watak

**Status: SIAP (2026-12-14), disemak perancang dan di-merge ke `master` (87af86b).** Gate 1–8 lulus (C9). Kelulusan: 2026-12-13. Terbuka: ujian peranti fizikal (Redmi 9) bersama 049; butang tindakan potret menutup sisi kanan adegan (di luar skop).
Pelan 049 (sambung semula online) DITANGGUH selepas pelan ini; kontraknya disimpan di cawangan `plan/049-sambung-semula` dan BUKAN sebahagian pakej ini.

## Keputusan pemilik (2026-12-13)

- "Bila saya naik kenderaan dan memandu, kamera jadi zoom dan susah nak lihat" → baiki dahulu, sebelum 049.
- "Tangan dia terlampau panjang, dan jika ada yang pelik sila dicheck juga."
- C9 diberi pakej penuh dan kuasa menyelesaikan sendiri masalah biasa dengan teliti dan profesional tanpa bertanya (lihat "Kuasa C9").

## Kenapa — punca disahkan perancang (master 9985c10, tangkapan sendiri)

| # | Masalah | Punca | Bukti |
|---|---|---|---|
| 1 | Kamera "zoom" masuk bila dalam kenderaan | `src/components/3d/CameraFollow.tsx:140`: berjalan kaki → penghalang dilukis lutsinar (`setCameraOcclusion`), kenderaan → `clampCamera` menarik kamera ke hadapan bangunan | Kereta di `prepareVehicleRoute("alamat")` (2 m dari pintu zone-delivery-1, rumah di belakang): kamera **4.0 m** dari kereta (sepatutnya 10 m); E-Skuter **3.8 m** (sepatutnya 8 m) |
| 2 | Telefon menegak: pandangan sempit, rasa "zoom" | FOV menegak tetap 60° (`GameScene3D.tsx:115`); aspek ~0.45 → FOV mendatar ~29°, lebar tanah kelihatan ~4–5 m pada pemain | Tangkapan 393×786: kenderaan memenuhi tengah skrin |
| 3 | Permainan baharu: pemain tertutup | Pemain bermula di lorong jalan (`MOTOR_START` 2, 2); kereta NPC berhenti betul-betul di antara kamera dan pemain | Tangkapan desktop + telefon: hanya topi kelihatan di atas bumbung kereta NPC |
| 4 | Dalam gudang: pemain tertutup | Gudang dikecualikan daripada `cameraObstacles()` dan tiada pelutsinaran | `goTo("zone-pickup-1")`: skrin penuh dinding gudang, pemain tidak kelihatan |
| 5 | Tangan terlalu panjang | Lengan GLB Kenney Mini asal: dalam pose berdiri tangan turun di bawah paras pinggul; menunggang, lengan terdepang lebar ke hendal | Tangkapan dekat: tangan ~paras celah kangkang pada badan chibi |

## Skop

**Termasuk:** kamera kenderaan tanpa tarik-masuk (pelutsinaran seperti berjalan kaki); penyesuaian FOV/jarak untuk skrin menegak; titik mula permainan baharu tidak tertutup NPC; dinding gudang dilutsinarkan bila menghalang; lengan kurier dipendekkan (berdiri + menunggang, IK kekal tepat ke hendal/pedal); API dev pengukuran.

**Tidak termasuk:** sambung semula online / had harian (049); kawalan kamera manual (seret/zum jari); perubahan fizik kenderaan; model watak baharu; format simpanan (titik mula hanya untuk permainan BAHARU; simpanan lama dimuat di kedudukan tersimpan).

## Kontrak (C9 tidak boleh menyunting)

- `tests/contract/e2e/kamera-watak.spec.ts` — 8 ujian (kedua-dua profil konfigurasi utama; sesetengah `skip` ikut profil).
- Semua kontrak lama kekal lulus, terutamanya: `kereta-visual.spec.ts` (kamera ≤ 16 m dari kereta pada ≥ 15 m/s), `007b-kamera-lancar` (redaman eksponen), `render-budget*.spec.ts`, `bandar-online-bajet.spec.ts` (Pixel 7 ≤ 80, desktop ≤ 110), `pergerakan.spec.ts` (heading 0 pada mula, A/D ikut skrin, `pos.y` 0), `landscape-overlap.spec.ts`, 047a/047b/048 (`ONLINE_SPAWN` tidak berubah).

### Pindaan 1 (perancang, 2026-12-13) — selepas STOP C9

C9 berhenti dengan betul: `src/__contract__/005-langkah-12-kamera-landskap.test.tsx` mewajibkan `clampCamera(` dalam `useFrame` CameraFollow, bercanggah dengan §A. Semakan awal perancang terlepas kontrak ini (carian hanya `*.ts`, bukan `*.tsx`). Semua kontrak `.ts` + `.tsx` kini disemak semula untuk §A–§D.

- **Dipinda:** 005 Langkah 12 `describe("CameraFollow memakai pelutsinaran (Pindaan 049a)")` — `cameraObstacles()` di peringkat modul; `occluders(` dan `containing(` dalam `useFrame`; TIADA `clampCamera(` dalam `CameraFollow.tsx`. Ujian unit `clampCamera` dalam kontrak itu kekal, jadi `clampCamera` KEKAL dieksport dari `camera-collision.ts` (jangan buang). Dibuktikan: lakaran pelutsinaran 9/9 lulus; kod lama gagal ujian baharu.
- **Kekangan kontrak lama lain yang mesti dipatuhi (tiada percanggahan, disenaraikan supaya tiada kejutan):**
  - `021-tunggang-ik`: `riderTargets(0)` (laluan bukan Mini) tangan x 0.2–0.4, y 0.95–1.15, z 0.25–0.42, simetri, lebar hendal kekal semasa belok; `PlayerController` guna `riderTargets(motorSteer…)` + `solveTwoBoneIK(`. Laraskan sasaran genggaman Mini (`SCOOTER_GRIP`, `bicycleSetFor(true)`) — bukan julat bukan-Mini ini.
  - `watak-mini-kadar.spec.ts`: nisbah `hip/top` kurier dan penerima kekal 0.17–0.27 (memendekkan lengan tidak boleh mengubah pinggul/tinggi).
  - `pukal-kemas.spec.ts` (`bulkGrip`) dan genggaman parsel Mini: tangan yang dipendekkan masih mencapai kotak/parsel dalam had kontrak itu.
  - `007-asas-pergerakan`: titik (0, 0), (2, 2) dan zon tidak dalam halangan — titik mula baharu juga mesti bebas halangan.
  - `007b-kamera-lancar`: formula `1 - Math.exp(-CAMERA_LERP * dt)` kekal dalam `CameraFollow.tsx`.

## A — Kamera kenderaan (`CameraFollow.tsx`, `camera-collision.ts`, `camera-occlusion.ts`)

- Kenderaan menggunakan laluan yang sama dengan berjalan kaki: kamera kekal pada jarak/tinggi sasaran; bangunan/rumah/kilang di antara mata dan kamera → lutsinar (`occluders`), kotak yang mengandungi kamera → tersembunyi (`containing`). `CameraFollow.tsx` tidak lagi memanggil `clampCamera` (fungsi boleh dibuang jika tiada pengguna lain; knip mesti bersih).
- Tiada lompatan: perubahan jarak kamera kekal diredam (`CAMERA_LERP`, formula 007b tidak berubah).
- Kontrak: `hatchback-13` ≥ 8.5 m, `gen-2-matic` ≥ 6.8 m, `basikal` ≥ 6.8 m (jarak mendatar kamera–kenderaan) dengan rumah di belakang; `cameraView().clear`.

## B — Telefon menegak

- Bila `aspect < 1`, kamera menyesuaikan FOV menegak dan/atau jarak/tinggi supaya lebar tanah kelihatan pada sasaran `2·d·tan(FOVmendatar/2) ≥ 9 m`, dengan FOV menegak ≤ 80° dan jarak 3D ≤ 16 m; berlaku untuk berjalan kaki, semua kenderaan, dunia solo dan online. Peralihan potret↔landskap (putar telefon) lancar tanpa lompatan besar.
- Skrin mendatar (aspek ≥ 1) TIDAK berubah: FOV rehat 60° (±0.5), `speedFov` kekal.
- Bajet draw call kekal (Pixel 7 ≤ 80 dalam `bandar-online-bajet`, `render-budget` seperti sedia ada). Pilih gabungan FOV/jarak yang memenuhi lebar ≥ 9 m DAN bajet; laporkan nilai dipilih dan ukuran kedua-dua profil.

## C — Pemain tidak tertutup

- **Titik mula permainan baharu** dialih keluar dari lorong trafik (contoh: kawasan hadapan gudang/kaki lima) supaya kereta NPC tidak berhenti dalam 6 m atau di antara kamera dan pemain selama 3 s pertama; heading mula kekal 0 (kontrak `pergerakan`), basikal permulaan dekat pemain dan boleh dinaiki. Kedudukan dunia online (`ONLINE_SPAWN`) TIDAK berubah. Simpanan lama: kedudukan tersimpan digunakan seperti biasa.
- **Gudang:** dinding/bumbung gudang yang menghalang sinar mata → kamera dilutsinarkan (atau disembunyikan bila kamera di dalamnya), sama seperti bangunan lain, tanpa mengubah perlanggaran fizik gudang.
- **NPC:** jika kereta NPC berada di antara kamera dan pemain ketika pemain berdiri di jalan, `cameraView` mengira ia penghalang — penyelesaian utama ialah titik mula; tiada keperluan melutsinarkan kereta NPC.

## D — Tangan watak (kurier Mini)

- Pendekkan lengan kurier (skala/kedudukan tulang lengan dan tulang IK tambahan `siku-*`/`tangan-*`, atau ubah bind dalam `mini-courier-rig.ts`) supaya dalam pose berdiri `hand ≥ hip` (`rigProportions`) dan rupa tangan seimbang dengan badan chibi. Jangan ubah fail GLB sumber; ubah dalam masa larian.
- IK menunggang kekal tepat: `handGap()` ≤ 0.05 m pada basikal dan E-Skuter; kontrak `pedalGap` dan genggaman parsel (`miniParcelGrip`, `bulkGrip`) kekal lulus. Sasaran genggaman (`riderTargets`, `bicycleTargets`, `SCOOTER_GRIP`) boleh dilaraskan supaya lengan pendek tidak terdepang/teregang.
- Penerima (Quaternius) dan watak online jauh guna rig yang sama dengan kurier → semak rupa sama; jangan pecahkan pose serah terima.

## E — API ujian dev (`src/dev/test-api.ts`, `src/dev/render-info.tsx`, DEV sahaja)

- `cameraInfo()` + `fov` (darjah, menegak) + `aspect`.
- `cameraView()` → `{ clear, blocker, distance } | null` — Raycaster dari kamera ke mata sasaran (berjalan: kedudukan + 1.0 m; kenderaan: kenderaan + 1.0 m); abaikan kumpulan pemain/penunggang/kenderaan pemain, objek tidak kelihatan dan bahan lutsinar opacity < 0.5; InstancedMesh disokong; kereta NPC dikira. `blocker` = nama objek/induk bernama terdekat.
- `rigProportions()` + `hand` (purata ketinggian `tangan-1`/`tangan--1` dari tapak kaki).
- `handGap()` → `{ left, right } | null` (jarak `tangan-*` ke sasaran genggaman semasa menunggang Mini).

## F — Ujian sendiri C9 dan dokumen

- Kemas kini `camera-collision.test.ts` dan ujian unit lain milik C9 yang berubah; tambah ujian unit untuk fungsi penyesuaian FOV/jarak potret (tulen, tanpa React) dan titik mula.
- `DEVELOPMENT_STATUS.md`, `CHANGELOG.md`, `TECHNICAL_DECISIONS.md` (kenapa kenderaan guna pelutsinaran, bukan tarik masuk; formula potret; titik mula).

## Kuasa C9 (arahan pemilik)

C9 melaksanakan seluruh pakej hingga gate lulus tanpa bertanya. Bila ujian gagal, binaan rosak, ujian lama tidak stabil, atau ada isu yang ditemui sepanjang jalan dalam skop pakej ini: cari punca sebenar (baca kod, ukur, tangkap skrin), baiki dalam kod produksi atau ujian MILIK C9, jalankan semula, dan catat punca + pembaikan dalam laporan. C9 boleh: menyunting mana-mana kod produksi dan ujian bukan kontrak; menambah/membuang fail dalam skop; melaraskan nilai (FOV, jarak, kedudukan mula, skala lengan) secara empirik; mengulang gate seberapa kali perlu. Isu "pelik" lain yang ditemui semasa bermain dalam skop kamera/watak boleh dibaiki jika kecil dan selamat, dan disenaraikan dalam laporan; isu besar di luar skop disenaraikan sahaja.

Kekal tidak boleh: menyunting `src/__contract__/` atau `tests/contract/`; mengubah konfigurasi gate untuk melangkau/melonggarkan ujian; menukar versi Playwright (kekal 1.65.1) atau `npx playwright install`; menulis `.env*`; push/merge/deploy; mula Pelan 049.

## Gate

1. `npx tsc --noEmit` dan `npm run typecheck:server`.
2. `npx biome check src/ server/`.
3. `npm test` — 0 gagal.
4. Knip@6.44.1 berbanding asas — tiada dapatan baharu.
5. Playwright konfigurasi utama `--project=desktop-chrome --workers=1 --retries=0` suite penuh, kemudian `--project=pixel-7` — 0 failed (termasuk `kamera-watak.spec.ts`). Laporkan `[bandar-online …]` dan `[render-budget …]` kedua-dua profil dan nilai FOV/jarak/lebar potret.
6. Binaan Pages tanpa `VITE_ONLINE_URL` + `produksi.spec.ts`.
7. `npm run test:online-tempatan` — 0 failed.
8. Tangkapan `.playwright-mcp/plan-049a/` (sebelum/selepas jika boleh): kereta dan skuter di `alamat` (desktop), skuter memandu di Pixel 7 potret, permainan baharu (desktop + Pixel 7), dalam gudang, kurier berdiri dekat (tangan) dan menunggang basikal/skuter dari sisi.
9. Akhiri laporan dengan "sedia untuk semakan perancang".

**STOP dan lapor verbatim hanya jika:** kontrak bercanggah atau mustahil dipenuhi bersama (contoh: lebar ≥ 9 m mustahil dalam bajet draw call Pixel 7 walaupun selepas mencuba gabungan FOV/jarak — sertakan ukuran setiap cubaan); kontrak lama gagal kerana keperluan pelan ini sendiri. Masalah lain diselesaikan oleh C9.
