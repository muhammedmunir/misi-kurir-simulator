# Serahan pelaksana

Fail ini membolehkan C9 dan maxgen bertukar giliran tanpa merosakkan kerja. Sesiapa yang mengambil alih membaca fail ini dahulu. **Satu pelaksana sahaja pada satu masa.**

## Apabila mengambil alih

1. Jalankan `git status` dan `git log --oneline -8`. Pastikan cabang sama seperti "Keadaan semasa". Jika berbeza, berhenti dan laporkan.
2. Simpan salinan kerja yang belum di-commit sebelum mengubah apa-apa (Git Bash):
   ```bash
   D=.playwright-mcp/serahan/$(date +%Y%m%d-%H%M); mkdir -p "$D"
   git diff HEAD --binary > "$D/kerja.diff"
   git ls-files -o --exclude-standard | while IFS= read -r f; do cp --parents "$f" "$D/"; done
   ```
3. Baca pelan yang dinyatakan sepenuhnya, kemudian semua fail yang belum di-commit.
4. Jalankan ujian pelan itu dahulu. Percaya keputusan ujian dan git, bukan laporan lama.
5. Sambung dari langkah pertama yang belum di-commit. Jangan ulang langkah yang sudah di-commit.
6. Kekalkan kerja separuh siap yang betul. Ganti sesuatu fail hanya jika ujian membuktikan ia rosak atau "Keadaan semasa" menyuruh, dan nyatakan sebabnya dalam laporan.

## Semasa bekerja

- Satu komit bagi setiap langkah, sebaik sahaja langkah itu lulus. Komit ialah titik selamat untuk pelaksana seterusnya.
- Kemas kini "Keadaan semasa" dalam komit yang sama.
- Jangan sekali-kali `git stash`, `git reset`, `git checkout -- <fail>`, `git clean`, `--amend` atau `--no-verify`.

## Apabila diminta berhenti

1. Jangan mula perkara baharu. Siapkan suntingan semasa supaya fail tidak terpotong.
2. Jangan buang atau pulihkan fail. Biarkan kerja dalam working tree.
3. Jangan paksa komit yang gagal ujian.
4. Kemas kini "Keadaan semasa": langkah, ujian lulus dan gagal, fail belum siap, punca yang sudah ditemui, dan perkara seterusnya.
5. Hentikan pelayan dan proses yang anda sendiri mulakan.

## Larangan `node_modules`

- **Jangan buat junction atau symlink `node_modules` ke worktree.** `git worktree remove` mengikut pautan itu dan mengosongkan `node_modules` utama. Ini sudah berlaku dua kali.
- Jika worktree benar-benar perlu, jalankan `npm ci` di dalam worktree itu.
- Pelaksana tidak perlu worktree untuk membandingkan knip: garis dasar ialah 2 pakej tidak digunakan, 1 tidak disenaraikan, 11 import tidak dijumpai, 5 eksport dan 12 jenis tidak digunakan.

## Keadaan semasa

- **Pelan:** `plans/054a-pejalan-kaki.md` · **Cabang:** `c9/054a-pejalan-kaki`
- **Siap dan disemak perancang:** Langkah A, B, C, D (a51ee40, 2232524, 2ffc137, 2095ffa). Rupa lulus.
- **Langkah sekarang:** E sudah di-commit (tampalan `.playwright-mcp/054a/baiki.patch` digunakan tanpa ditulis semula). Seterusnya: gate di bawah. Belum boleh merge.
- **Ujian selepas E:** `npx tsc --noEmit` lulus; `npx biome check src/ server/` keluar 0 dengan 3 amaran sedia ada `noNonNullAssertion` dalam `src/lib/npc-traffic.test.ts` (fail tidak disentuh, komit fde1278); `npm test` 1156 lulus / 1156 (116 fail ujian). Ujian perancang: 8 ujian E2E yang gagal kini lulus; serah terima desktop paling tinggi 104 draw call; `pejalan-kaki` dan `serah-kamera` lulus pada kedua-dua profil.

### Langkah E: pembetulan selepas semakan (siap)

Komit: `fix: kemunculan pejalan kaki terhad, set watak lain dan bajet serah terima (054a-E)`

Tampalan yang sudah diuji perancang: `.playwright-mcp/054a/baiki.patch`. Jalankan `git apply .playwright-mcp/054a/baiki.patch`, baca perubahannya, kemudian uji. Jangan tulis semula.

| Masalah | Pembetulan dalam tampalan |
|---|---|
| `spawnPedestrian` bergelung tanpa had apabila `rng` tetap atau tiada ruang; halaman membeku. Punca 7 daripada 8 kegagalan E2E tetap. | 200 cubaan rawak, kemudian imbasan tetap, kemudian `null` |
| Model Mini dimuat walaupun set watak lain dipilih (`pilihan-watak.spec.ts`) | `<Pedestrians />` hanya untuk set `mini` |
| Serah terima Flat Sri Mawar mencapai 111 draw call (had 110) | Pejalan kaki pudar dan tidak dilukis semasa serah terima |
| Halaju pemain salah pada FPS rendah; `livePeds` tidak dikosongkan semasa nyahpasang | `delta` sebenar; dikosongkan |
| Tiga `export` tidak digunakan (knip) | dibuang |

Keputusan perancang dengan tampalan: 1156 ujian unit lulus; 8 ujian E2E yang gagal kini lulus; serah terima desktop paling tinggi 104 draw call; `pejalan-kaki` dan `serah-kamera` lulus pada kedua-dua profil.

### Gate yang tinggal selepas komit E (belum dijalankan)

1. Playwright penuh, satu profil pada satu masa (desktop ~24 minit, telefon ~16 minit)
2. Binaan Pages dan `produksi.spec.ts` (Gate 6 pelan)
3. `npm run test:online-tempatan`
