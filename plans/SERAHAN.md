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
- **Langkah siap (sudah di-commit):** A, B, C
- **Langkah sekarang:** D (ujian unit sendiri dan kemas kini dokumen)
- **Ujian kontrak 054a (unit):** 15 lulus, 0 gagal
- **E2E pejalan-kaki:** 8 lulus, 0 gagal (`tests/contract/e2e/pejalan-kaki.spec.ts`, kedua-dua profil)
- **E2E serah-kamera:** larian penuh 3 lulus (pixel-7 potret, pixel-7 landskap, desktop 5.0m timeout klik "Batal" semasa mesin sibuk); desktop diulang bersendirian: lulus (39.7s)
- **Draw call (E2E):** desktop 79, pixel-7 74; online desktop 89, pixel-7 77; 3 objek dilukis

| Fail belum di-commit | Tindakan |
|---|---|
| — | Tiada. |

**Langkah C dibina:**

- Kamera serah terima: titik pandang = tengah kurier–penerima, kamera 7.4 m dari situ, tinggi 3.6 m, diputar 0.6 rad dari garis penerima→kurier ke arah +x (kecuali garis > 0.35 rad ke +x); sudut, titik pandang dikunci semasa serah terima bermula (`handoverLock`), dilepas bila tiada serah terima. `handoverAim` dan anjakan panel kekal.
- `removeCrutches` dieksport daripada `courier-look-mesh.ts`; `dressCourier` memanggilnya untuk perempuan. `receiverF` set Mini dalam `CharacterGLB.tsx` memanggil `removeCrutches` pada klon jadi warna baju ungu asal kekal; hanya geometri `body-mesh` diklon dan dilupuskan semasa nyahpasang (`head-mesh` berkongsi geometri GLB asal).

**Langkah D seterusnya:** ujian unit sendiri untuk tempat mudah rosak, kemas kini dokumen sedia ada sahaja (jangan tukar status pelan), kemudian semua 9 gate.

**Rujukan perancang** dalam `.playwright-mcp/054a/rujukan/` (jangan commit):

- `pedestrians.ts.txt`: logik yang lulus semua 15 ujian kontrak bersama `npc-traffic.ts` sekarang
- `pedestrian-bake.ts.txt`: animasi dibakar, lulus kontrak
- `Pedestrians.tsx.txt`: paparan 3 draw call, berfungsi (rujukan tidak ada warna baju, campuran idle/walk, atau ketinggian kaki melintas)
- `sunting.diff.txt`: sambungan ke fail lain, kamera dan tongkat. Abaikan bahagian `npc-traffic.ts`.
- `kerja-c9/`: salinan kerja lama

Rujukan betul tingkah lakunya tetapi kasar kodnya. Kekalkan algoritma dan nombornya; tulis semula dengan nama jelas, fungsi kecil, jenis penuh (tiada `any`) dan lulus biome.

**Belum ada dalam rujukan, sudah dibina dalam Langkah B:**

- 3 warna baju bagi setiap model melalui anjakan UV setiap instans (`aShirtShift` pada bucu sel hijau 9:2); kulit dan rambut tidak berubah
- Campuran `idle`↔`walk` dalam 0.2 saat (`BLEND_SECONDS`)
- Kaki turun dari kaki lima (y 0.12) ke aras jalan semasa melintas (`groundHeight`)
- Kenderaan pemain yang diparkir dihantar sebagai `parked`
- `useGLTF(urls.map(assetUrl))` ditulis terus dalam panggilan (kontrak 037)
- Tiada objek three baharu dicipta dalam `useFrame`

**Jika tersekat:** selepas tiga percubaan pada ujian yang sama, bandingkan dengan rujukan baris demi baris. Jika masih gagal, berhenti dan laporkan. Jangan longgarkan ujian.
