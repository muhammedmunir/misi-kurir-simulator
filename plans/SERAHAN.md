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

Buat langkah pertama yang bertanda BELUM, **satu langkah bagi setiap sesi**. Selepas komit, tukar BELUM kepada SIAP dengan hash langkah sebelumnya jika ada, kemudian berhenti.

| Giliran | Langkah | Status |
|---|---|---|
| 1 | 054a A–E (cabang `c9/054a-pejalan-kaki`) | SIAP: a51ee40, 2232524, 2ffc137, 2095ffa, cb7e062 |
| 2 | 054a F: bajet serah terima (di bawah) | SIAP: zon 6 103–106 draw call |
| 3 | Buat cabang: `git switch -c c9/053-stesen`, kemudian 053 A | SIAP: cabang `c9/053-stesen` dibuat |
| 4 | 053 B | SIAP: panel minyak dan cas dengan meter |
| 5 | 053 C | SIAP: stesen minyak 3 mesh, zon 6 99–106 draw call |
| 6 | 053 D | SIAP: stesen cas 2 mesh 2110 tris, tukar 2 mesh 1976 tris, zon 6 105–108 draw call |
| 7 | 053 E | SIAP: ujian unit geometri (4) dan panel (9); dokumen dikemas kini |
| 8 | 053 F: gate penuh, tanpa mengubah kod | BELUM |

Selepas giliran 8, berhenti. Jangan mulakan pelan lain. Perancang akan menyemak 054a dan 053 bersama-sama. Jangan merge atau push.

### 054a Langkah F: bajet serah terima

Komit: `perf: serah terima dengan muatan penuh dalam bajet (054a-F)`

Semua gate 054a lulus kecuali satu: serah terima desktop di `zone-delivery-6` (Kedai Kopi Ah Seng) dengan 3 parsel membuat **112–113 draw call; had 110**. Ini tetap, bukan goyah: alamat rawak dahulu menyembunyikannya. `render-budget-serah.spec.ts` kini sentiasa menguji zon 6, 9 dan 5.

1. **Ukur dahulu.** Dalam spec sementara, senaraikan objek yang benar-benar dilukis di zon 6 dan laluan bayangnya. Laluan bayang melukis objek sekali lagi.
2. Sudah dicuba dan **tiada kesan**: mematikan bayang rak, kotak dan meja dalam gudang.
3. Calon: basikal pemain dilukis sebagai beberapa mesh berasingan dan setiap satu membuang bayang (`bicycle`, `bicycle-crate`, `bicycle-steering`, `bicycle-crank`), begitu juga setiap parsel di atasnya. Matikan bayang bahagian kecil yang tidak kelihatan bezanya (engkol, pedal, parsel di dalam bakul), atau gabungkan mesh statik berbahan sama.
4. Kekalkan bayang badan basikal, roda, kurier dan penerima. Jangan ubah kamera atau kualiti bayang.
5. Sasaran: zon 6 ≤ 108 pada desktop, tiga larian berturut-turut. Buang spec sementara.
6. Uji: `npx playwright test --project=desktop-chrome --workers=1 --retries=0 --repeat-each=3 tests/contract/e2e/render-budget-serah.spec.ts`, kemudian ujian basikal dan `pejalan-kaki.spec.ts` pada kedua-dua profil. Laporkan draw call sebelum dan selepas.
