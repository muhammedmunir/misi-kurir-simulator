# Pelan 026 — Gerakan kurier berjalan kaki

Pelaksana: **C9**. Penyemak: Claude. SATU commit pada `c9/026-gerakan` (dicabang daripada master `5a8269d`).

Ini pelan kedua untuk aduan pemilik bahawa "watak dan dunia masih pelik":
- 025: skala dunia (selesai).
- **026: gerakan.** Pelan ini.
- 027: rupa watak.

Gerakan didahulukan kerana boleh diukur. Rupa pula bergantung pada pilihan mata pemilik.

## Masalah (diaudit oleh perancang pada master `5a8269d`)

| # | Masalah | Punca dalam kod | Akibat yang dilihat |
|---|---|---|---|
| 1 | Kaki tergelincir | `WALK_SPEED = 5` m/s, tetapi klip `walk` dimainkan pada ≤ 1.6× (`courier-anim.ts`, `WALK_REF 1.6`, `s / WALK_REF / 2`) | Badan bergerak kira-kira 2× lebih laju daripada langkah kaki |
| 2 | Lompat 2 m tanpa klip | `JUMP_FORCE 9`, `GRAVITY −20`; joystick `forward > 0.8` turut melompat | Di telefon, menolak joystick penuh ke hadapan membuat kurier melonjak-lonjak dalam pose berjalan |
| 3 | Tiada pecutan; brek bergantung frame | `vel = arah × laju` serta-merta; `vel *= 0.85` setiap frame | Bermula dan berhenti secara mengejut; berhenti lebih cepat pada 120 Hz |
| 4 | Berjalan di tempat | `footSpeed = hypot(vel)`, bukan anjakan selepas `resolveCircle` | Menolak dinding: kaki melangkah, badan tidak bergerak |

Laju manusia sebenar: berjalan ≈ 1.3–1.5 m/s, berlari anak ≈ 3–4 m/s, berlari ≈ 5–6 m/s.

## Kontrak

- **`src/__contract__/026-gerakan.test.ts`** (baharu; gagal pada master). JANGAN sunting.
- **Kontrak 008** diselaraskan oleh perancang:
  - 3 m/s tidak lagi wajib `walk` (kini berlari anak), dan berjalan diuji pada 1.2 m/s;
  - ujian timeScale ditukar kepada had 0.6–1.6.

Ringkasan kontrak 026 (semua dalam `src/components/3d/courier-anim.ts`):
- `CLIP_GROUND_SPEED = { walk, run, carryWalk }`: laju tanah setiap klip (m/s), **diukur** daripada klip (lihat spesifikasi 1).
- `footTargetSpeed(magnitud, pecut, memegang)`:
  - papan kekunci 3.0–4.5 m/s, Shift 4.5–6.5 m/s;
  - memegang paket ≤ 2.0 m/s (Shift tidak membantu);
  - joystick separuh → klip `walk`;
  - laju tidak menurun bila magnitud naik.
- Pada setiap laju sasaran, langkah klip (`CLIP_GROUND_SPEED[klip] × timeScale`) = laju badan ±5%, dengan timeScale 0.7–1.35.
  - Oleh itu laju sasaran **tidak boleh** jatuh dalam jurang antara walk dan run. Contoh: joystick < ~0.6 memberi laju walk, ≥ 0.6 terus memberi laju run. Pilih ambang ikut nilai yang diukur.
- `stepFootVelocity(semasa, sasaran, dt)`:
  - 90% daripada 3.5 m/s dalam 0.15–0.45 s;
  - berhenti (< 0.2 m/s) dalam 0.15–0.5 s;
  - tidak melepasi sasaran;
  - hasil sama pada 30, 60 dan 144 fps (±5%). Gunakan bentuk eksponen `1 − exp(−k·dt)` atau had pecutan × dt.
- `PlayerController.tsx`:
  - tiada `JUMP_FORCE`, `forward > 0.8`, `WALK_SPEED`, `RUN_SPEED` atau `vel.x *= 0.x`;
  - memakai `footTargetSpeed(` dan `stepFootVelocity(`;
  - `footSpeed` dikira daripada anjakan sebenar selepas perlanggaran, bukan daripada `vel.`.

## Spesifikasi

1. **Ukur laju tanah klip.**
   - Fail: `public/models/mixamo/courier.glb` (tempatan, diabaikan git; dimuat dalam pelayar).
   - Klip: `walk`, `run` dan `carryWalk` (`carryWalk` = kaki `walk` + tangan `carry`, jadi lajunya sepatutnya sama dengan `walk`).
   - Cara mengukur: semasa fasa sentuhan (kaki kiri/kanan paling rendah), kira purata laju mendatar tulang kaki (`mixamorigLeftFoot`/`RightFoot`, atau `LeftToeBase`) relatif kepada `Hips`. Itulah laju badan yang membuat kaki kekal tertanam.
   - Semak juga sama ada klip "in place". Jika `Hips` mempunyai anjakan ke hadapan yang terkumpul, laporkan, kerana watak akan tersentak ke belakang setiap kitaran. Dalam kes itu, buang komponen mendatar trek `Hips.position` sahaja (kekalkan Y).
   - Simpan skrip pengukuran dalam `tools/` (bukan dalam bundle). Catat nilai dan tarikh dalam komen di sebelah `CLIP_GROUND_SPEED`.
2. **`courierClip`:**
   - timeScale = laju / `CLIP_GROUND_SPEED[klip]`;
   - `SPRINT_FROM` menjadi ambang walk→run yang konsisten dengan `footTargetSpeed`;
   - memegang paket sentiasa `carryWalk` atau `carry`.
3. **Pergerakan (`PlayerController.tsx`):**
   - laju sasaran = `footTargetSpeed(mag, Shift, memegang)`;
   - `vel = stepFootVelocity(vel, sasaran, dt)`;
   - buang lompat sepenuhnya (`Space`, joystick, `JUMP_FORCE`, `GRAVITY`), dengan kurier sentiasa di tanah (kontrak 007 dan e2e `pos.y = 0`);
   - `footSpeed = jarak(pos sebelum, pos selepas resolveCircle) / dt`, dilicinkan sedikit (contohnya purata eksponen 0.1 s) supaya klip tidak berkelip pada frame pertama.
4. **Pusingan badan:** kekalkan `12 * dt` tetapi jadikannya bebas frame: `1 − exp(−12·dt)`. Ketika berpusing di tempat (laju < 0.3), badan berpusing tanpa melangkah. Itu memadai buat masa ini; jangan tambah klip baharu.
5. **Luar kurier:** penerima, motor dan postur tunggang tidak diubah.

## Ukuran wajib — laporkan dalam jadual sebelum (master) dan selepas

**Gelinciran kaki:** dalam pelayar, kurier bergerak lurus selama 3 s pada setiap mod (joystick separuh, papan kekunci, Shift, memegang paket). Pada setiap fasa sentuhan, ukur anjakan mendatar dunia kaki yang menyentuh tanah.
- Laporkan purata dan maksimum (cm) setiap mod.
- Sasaran: purata ≤ 5 cm setiap sentuhan dan maksimum ≤ 10 cm. Sebagai perbandingan, master dijangka berpuluh cm.

**Pecutan dan brek:** masa 0 → 90% dan 90% → berhenti, pada 60 dan 120 Hz.

**Perasaan permainan:** masa berjalan dari motor yang diparkir di zon alamat ke pintu (`zone-delivery-1`), untuk kosong dan memegang paket.

## Tangkapan wajib — `.playwright-mcp/plan-026/`

- `jalur-<mod>.png`: jalur 6 bingkai, sebelum (atas) dan selepas (bawah), pandangan sisi pada 12:00.
  - Bingkai pada selang 1/6 kitaran langkah.
  - Kamera tetap di dunia, bukan mengikut kurier, supaya gelinciran kelihatan berbanding garisan jalan.
  - Mod: `walk`, `jog`, `pecut` dan `pegang`.
- `dinding.png`: kurier menolak dinding rumah alamat selama 1 s (selepas: klip idle atau hampir diam).

Semak sendiri setiap imej sebelum melapor.

## Gate

tsc, biome src/ (kod keluar 0), vitest (SEMUA kontrak), knip@6.44.1 tanpa baris baharu berbanding `5a8269d`, playwright (semua profil, terutama `pergerakan.spec.ts`), bajet render.

## STOP

- Laju tanah yang diukur berada di luar julat kontrak (contohnya walk < 0.9 atau run > 6.5): lapor nilai dan cara mengukur. Jangan ubah nilai supaya muat.
- Kontrak lain bercanggah: lapor fail, baris, nilai dijangka dan nilai sebenar.
- Ujian unit biasa (di luar `src/__contract__/` dan `tests/contract/`) yang mengunci laju lama boleh dikemas kini. Senaraikan setiap perubahan (fail:baris, lama → baharu).
