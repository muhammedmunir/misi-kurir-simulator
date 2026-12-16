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

## Keadaan semasa

- **Pelan:** `plans/054a-pejalan-kaki.md`
- **Cabang:** `c9/054a-pejalan-kaki`
- **Langkah siap (sudah di-commit):** tiada
- **Langkah sekarang:** A
- **Ujian kontrak 054a:** 7 lulus, 8 gagal

| Fail belum di-commit | Tindakan |
|---|---|
| `src/lib/npc-traffic.ts` | KEKALKAN. Berfungsi dengan rujukan (15/15). |
| `src/world/pedestrians.ts` | GANTI. Orang yang muncul semula kekal `fade` 0 selamanya (cabang `p.fade === 0`), ada orang tersekat, dan tiada yang melepasi pemain. Jangan simpan keadaan dalam `Map` peringkat modul; simpan dalam objek `Pedestrian`. |
| `src/components/3d/pedestrian-bake.ts` | GANTI. Stub kosong. |

**Rujukan perancang** dalam `.playwright-mcp/054a/rujukan/` (jangan commit):

- `pedestrians.ts.txt`: logik yang lulus semua 15 ujian kontrak bersama `npc-traffic.ts` sekarang
- `pedestrian-bake.ts.txt`: animasi dibakar, lulus kontrak
- `Pedestrians.tsx.txt`: paparan 3 draw call, berfungsi
- `sunting.diff.txt`: sambungan ke fail lain, kamera dan tongkat. Abaikan bahagian `npc-traffic.ts`.
- `kerja-c9/`: salinan kerja lama

Rujukan betul tingkah lakunya tetapi kasar kodnya. Kekalkan algoritma dan nombornya; tulis semula dengan nama jelas, fungsi kecil, jenis penuh (tiada `any`) dan lulus biome.

**Belum ada dalam rujukan, mesti dibina:**

- Sekurang-kurangnya 3 warna baju bagi setiap model melalui anjakan UV setiap instans; kulit dan rambut tidak berubah
- Campuran `idle` dan `walk` dalam ~0.2 saat
- Kaki turun dari kaki lima (y 0.12) ke aras jalan semasa melintas, secara beransur
- Kenderaan pemain yang diparkir dihantar sebagai `parked`
- Sudut kamera serah terima dikunci semasa serah terima bermula
- Baju ungu asal penerima perempuan kekal; hanya tongkat dibuang
- `useGLTF(urls.map(assetUrl))` ditulis terus dalam panggilan (kontrak 037)
- Tiada objek three baharu dicipta dalam `useFrame`

**Jika tersekat:** selepas tiga percubaan pada ujian yang sama, bandingkan dengan rujukan baris demi baris. Jika masih gagal, berhenti dan laporkan. Jangan longgarkan ujian.
