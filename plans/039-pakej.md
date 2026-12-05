# Pelan 039 — Pakej: pecah `PlayerController.tsx` kepada modul kecil

**Status: DONE (2026-12-06).** Diluluskan (perancang, 2026-12-05). Mula **selepas Pakej 037 di-commit** pada cawangan `c9/037-pakej`. Buat cawangan `c9/039-pakej` daripada commit 037 itu. Jangan tunggu semakan perancang.

Pelaksana: **C9, dari mula hingga akhir.** Penyemak: Claude, sekali di hujung (bersama 037).

## Kenapa

`src/components/3d/PlayerController.tsx` ≈ 900 baris. Input, gerakan kaki, stamina, fizik kenderaan, tenaga, peralihan naik/turun, IK penunggang, interaksi, pam dan lampu semuanya dalam satu fail. Setiap pakej menambah lagi. Pakej kenderaan seterusnya (kereta 041, van 042) memerlukan sempadan modul yang jelas.

**Tiada ciri baharu dan tiada perubahan tingkah laku.** Buktinya: semua kontrak dan ujian sedia ada lulus tanpa pindaan.

## Cara kerja (BACA)

- **Satu commit** untuk seluruh pakej selepas gate penuh lulus.
- **STOP hanya jika** perlu menyunting `src/__contract__/` atau `tests/contract/`, atau ada risiko simpanan hilang.
- Ujian biasa C9 (`src/**/*.test.ts`, `tests/e2e/*`) boleh dikemas kini **hanya untuk laluan import**. Jangan ubah jangkaan ujian.
- Kemas kini `DEVELOPMENT_STATUS.md` dan `CHANGELOG.md` dalam commit yang sama.

## Struktur sasaran

Modul baharu dalam `src/components/3d/player/`:

| Modul | Isi |
|---|---|
| `input.ts` | `keysDown`, pendengar papan kekunci, gabungan joystick sentuh, `clearSprintInput` |
| `foot.ts` | gerakan kaki: `footTargetSpeed`/`stepFootVelocity`, stamina, `resolveCircle` dengan `PLAYER_RADIUS` |
| `vehicle.ts` | keadaan `motor`, `stepMotor`, stereng/condong, tenaga (`drainActive`), `vehicleMetres`/`flushVehicleDistance`, perlanggaran motor dan notis rempuh |
| `transition.ts` | `toggleMotor`, peralihan naik/turun, `seatBlend`, `finishMotorTransition`, pembetulan pinggul basikal |
| `interact.ts` | `performInteract`, `interactPaused`, `availablePump`/`pumpFor`, `readActionButton`, `vehicleLabel` |
| `rider-pose.tsx` | `findRiderRig`, `pickRiderClip`/`pickCourierClip`, `afterAnimate` IK (`riderTargets`, `solveTwoBoneIK`) |
| `lights.tsx` | `ScooterLights` |
| `world-state.ts` | `getWorldState`, `restoreWorld`, `parkActiveAtWarehouse`, `playerState` |

`PlayerController.tsx` hanya:
- mengandungi komponen `PlayerController`, iaitu `useFrame` dengan `PLAYER_FRAME_PRIORITY` yang memanggil modul mengikut turutan, dan JSX;
- **mengeksport semula** semua yang dieksport sekarang: `PLAYER_FRAME_PRIORITY`, `flushVehicleDistance`, `finishMotorTransition`, `parkActiveAtWarehouse`, `getWorldState`, `restoreWorld`, `playerState`, `performInteract`, `readActionButton`, `PlayerController`.

Sasaran saiz: `PlayerController.tsx` ≤ 250 baris, dan setiap modul ≤ 250 baris.

Keadaan boleh ubah (`pos`, `vel`, `onFoot`, `motor`, `transition`...) dikongsi melalui **satu objek keadaan** dalam `player/state.ts`, bukan `let` yang dieksport. Jangan tukar kepada stor React/zustand, kerana itu akan menambah render.

Kitaran import (`gamestate` ↔ `PlayerController`/`delivery`) dari semakan 036: putuskan kitaran ini jika boleh dengan menggerakkan fungsi berkongsi ke modul daun. Catat dalam laporan sama ada ia berjaya.

## Kontrak

**Tiada kontrak baharu.** Pindaan perancang yang sudah dibuat:
- `src/__contract__/player-source.ts` menggabungkan `PlayerController.tsx` dengan semua fail dalam `src/components/3d/player/` (bukan ujian).
- Kontrak 007, 007b, 008, 021, 026 dan 037 membaca gabungan ini.

Semakan kod yang sama (`resolveCircle(` ≥ 3, `stepMotor(`, `<CharacterGLB model="courier"` × 2, `riderTargets(motorSteer`, `}, PLAYER_FRAME_PRIORITY)`, `pumpFor(`, ...) terus berlaku.

## Gate akhir

Semua perkara berikut mesti lulus:
- `tsc`
- `biome check src/`
- vitest SEMUA
- `knip@6.44.1` tanpa baris baharu
- Playwright penuh, dua profil berturutan
- bajet render: draw call tidak berubah berbanding 037 (± 2)
- **FPS:** ukur `?fps=1` desktop semasa menunggang 30 s, sebelum dan selepas. Penurunan tidak boleh lebih daripada 5%.

## Laporan akhir

Laporan akhir mesti mengandungi:
- hash commit;
- output gate;
- jadual baris setiap fail (sebelum/selepas);
- graf import ringkas `player/*`;
- status kitaran import;
- FPS sebelum/selepas.

**Jangan push atau merge.**
