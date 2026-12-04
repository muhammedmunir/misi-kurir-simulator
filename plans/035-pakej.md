# Pelan 035 — Berjalan, lari dengan stamina dan pose tunggang

**Status: DONE (2026-12-04) — Langkah A–D selesai dan gate akhir lulus.**

Pengesahan: pose Quaternius dan Mixamo disemak semasa lurus, membelok dan transisi, bukan pada setiap bingkai. Audit NVDA dan fokus pada latar cerah serta gelap disemak dalam skop kawalan dan HUD yang berubah. Vitest: `Tests  684 passed (684)`; build: `✓ built in 6.98s`; Knip: `Knip baseline comparison: identical` (kod keluar `1`, sama seperti garis dasar). Desktop Chrome: `7 skipped`, `18 passed (8.2m)`; emulasi Pixel 7: `3 skipped`, `22 passed (9.8m)`. Kedua-dua suite menggunakan Vite pada `[::1]:5180`, PID `20056`. Telefon fizikal tidak diuji untuk pelan ini.

Asas pelaksanaan: Kontrak 026 dan 027 B sudah dipinda oleh perancang untuk berjalan secara lalai (lihat ulasan "Pelan 035" dalam fail itu). Asas rujukan: Pakej 034 dengan tampalan COD `09ef2a0`. Semak cawangan dan asas yang diluluskan sebelum melaksanakan; jangan ubah kerja sedia ada dalam `README.md`.

## Matlamat dan sempadan

WASD dan joystick mesti membuatkan watak berjalan secara lalai. Lari memerlukan arahan jelas dan menggunakan stamina. Langkah perlu sepadan dengan anjakan watak, dan penunggang perlu kelihatan menyentuh hendal, pelantar kaki dan tempat duduk ketika menunggang skuter.

Tiada perubahan pada bateri, pengecasan, ekonomi, misi, aset bandar atau format simpanan. Petrol dan multiplayer ialah pelan susulan berasingan.

## A — Rakam keadaan asal

**Kebergantungan:** Tiada. **Rujukan:** `src/components/3d/PlayerController.tsx`, `src/components/3d/courier-anim.ts`, `src/components/3d/rider-ik.ts`, `plans/021-postur-tunggang.md`.

- [ ] Rakam watak lalai Quaternius berjalan dengan input rendah dan penuh tanpa `Shift`, kemudian dengan `Shift`. Bezakan kelajuan pergerakan, pemilihan klip dan kaki yang menggelongsor.
- [ ] Rakam pose tunggang dari sisi dan sudut tiga suku ketika berhenti, bergerak lurus, membelok kiri/kanan, naik dan turun. Catat anggota yang tersasar atau menembusi model, keadaan pencetus dan sama ada masalah berulang. Semak sasaran IK berbanding geometri skuter sebenar; ukuran Pelan 021 ialah rujukan, bukan bukti untuk model aktif.
- [ ] Simpan sudut, input dan urutan yang boleh diulang untuk perbandingan selepas pembaikan. Jika pose tidak dapat dihasilkan semula, catat percubaan dan teruskan B–C; jangan ubah pose berdasarkan tekaan atau tanda D lulus.

## B — Berjalan sebagai lalai dan lari pada desktop

**Kebergantungan:** A (bukti langkah). **Sasaran:** `src/components/3d/courier-anim.ts`, `src/components/3d/PlayerController.tsx` dan ujian unit biasa yang mengimport kod produksi.

- [ ] Input penuh, termasuk diagonal, kekal dalam julat berjalan tanpa arahan lari. Tahan `ShiftLeft` atau `ShiftRight` sambil memberi input gerakan untuk berlari; lepas kedua-duanya untuk kembali berjalan. Kekalkan berjalan apabila membawa paket, walaupun `Shift` ditekan. `Shift` tidak mengubah kawalan skuter.
- [ ] Kekalkan peralihan kelajuan yang lancar. Pilih klip mengikut pergerakan sebenar dan laraskan kadar main berdasarkan kelajuan klip supaya kaki tidak menggelongsor. Watak yang berhenti atau tersekat tidak memainkan larian berterusan.
- [ ] Ujian produksi mengesahkan input sifar, input penuh dan diagonal tanpa `Shift`, kenaikan kelajuan dengan `Shift`, dan had berjalan ketika membawa paket. Semak kadar langkah dalam pelayar dengan gerakan lurus dan perubahan arah.

## C — Stamina dan kawalan sentuh

**Kebergantungan:** B. **Titik sambungan:** `src/components/3d/PlayerController.tsx`, `src/components/TouchJoystick.tsx` dan `src/components/HUD.tsx`. Fungsi pengiraan stamina mesti dipanggil oleh pengawal produksi dan diuji dengan `dt` terkawal.

| Peraturan | Nilai dan tingkah laku |
|---|---|
| Julat dan permulaan | 0–100; mula permainan atau muat simpanan pada 100. Stamina ialah keadaan sesi, bukan medan simpanan. |
| Susut | 20 mata sesaat hanya apabila larian dibenarkan dan watak benar-benar bergerak dalam mod lari. Menahan butang tanpa bergerak, tersekat atau membawa paket tidak menghabiskan stamina. |
| Pulih | 15 mata sesaat ketika berjalan atau berhenti di darat, termasuk apabila membawa paket atau keletihan. Bekukan nilai semasa menunggang, transisi naik/turun atau jeda; tiada susut atau pulih mengikut masa luar permainan. |
| Habis | Pada 0, kembali berjalan tanpa melepaskan arah. Benarkan larian semula pada ≥30 jika arahan lari dan input gerakan masih aktif. Melepaskan dan menekan semula arahan tidak memintas ambang ini. |

- [ ] Butang `Lari` berfungsi serentak dengan joystick melalui penuding berasingan. Lepas, batal, kehilangan tangkapan penuding, pertukaran fokus/keadaan permainan dan naik skuter membersihkan arahan yang tidak lagi aktif; halang larian tersekat selepas kembali ke permainan. Jangan ganggu tindakan atau brek.
- [ ] Paparkan meter `Stamina` dalam HUD ketika berjalan kaki. Bezakan keadaan biasa dan keletihan melalui label atau teks, bukan warna sahaja. Nilai boleh dibaca tanpa pengumuman pada setiap bingkai; jika ada pengumuman, hadkan kepada peralihan habis dan pulih.
- [ ] Ujian deterministik menyemak kadar dan sempadan di atas, pembahagian `dt` yang berbeza, keadaan tersekat, serta pemulihan ketika arahan masih ditahan. Di pelayar, sahkan tahan joystick dan `Lari`, lepas hanya `Lari`, batal sentuhan, dan masih boleh menggunakan tindakan/brek. Semak potret dan landskap.

### Kebolehcapaian

- **Sasaran:** WCAG 2.2 AA untuk kawalan dan HUD yang berubah, bukan dakwaan pematuhan seluruh permainan.
- **Komponen:** `Lari` menggunakan butang natif bernama jelas, sasaran sekurang-kurangnya 44 × 44 CSS px dan fokus yang kelihatan. Jika butang kelihatan semasa navigasi papan kekunci, `Space`/`Enter` menyokong tekan/lepas apabila difokus; `Shift` kekal laluan terus ketika bermain. Meter menggunakan nama dan nilai yang boleh dibaca dalam DOM dan tidak memasuki turutan Tab.
- **Keputusan reka bentuk:** Jangan jadikan kawalan sentuh sahaja atau baca nilai dalam WebGL sahaja. Kekalkan struktur HUD dan susunan fokus sedia ada; letakkan `Lari` bersama kawalan sentuh tanpa mengalihkan fokus dari kawalan lain. Apabila butang tersembunyi semasa naik skuter, fokus tidak boleh terperangkap pada kawalan yang hilang.
- **Warna:** Guna token HUD sedia ada pada permukaan legap; kenal pasti pasangan sebenar sebelum mengubah UI. Sahkan melalui `a11y-loop contrast <fg> <bg> --fix` pada tema tersedia: teks biasa ≥4.5:1, sempadan meter dan penanda fokus ≥3:1. Jangan gunakan kelipan untuk keadaan keletihan. Pasangan warna belum diukur dalam fasa penulisan pelan.
- **Pengesahan:** Audit di akhir C dan semak semula sebelum gate akhir; sediakan keadaan `--interact` untuk HUD biasa, lari, keletihan dan menunggang. Semak manual fokus, nama/nilai meter dengan NVDA atau VoiceOver, susun atur sempit, dan kontras pada latar dunia cerah serta gelap.

**Checkpoint A–C:** Jalankan ujian terfokus dan semak input desktop dan sentuh sebelum meneruskan. Sahkan simpanan v1 lama masih boleh dimuat, dan ambil serta serah paket masih berfungsi.

## D — Baiki pose tunggang berdasarkan rakaman

**Kebergantungan:** Rakaman A; laksanakan selepas checkpoint C. **Sasaran awal:** `src/components/3d/PlayerController.tsx` dan `src/components/3d/rider-ik.ts`. Ubah bahagian yang menerangkan masalah sahaja; jangan ganti model atau aset.

- [ ] Semasa tunggangan stabil, tangan mengikuti genggaman ketika stereng dipusing, kaki kekal pada pelantar, dan pinggul kekal pada tempat duduk tanpa penembusan yang jelas. Semak hubungan ini pada kedua-dua arah belok, bukan hanya ketika pegun.
- [ ] Semak transisi naik dan turun tanpa lenturan anggota yang mengejut, lompatan pinggul atau pose tunggang tertinggal selepas turun. Sahkan laluan model watak lain yang masih boleh dipilih tidak rosak. Jika logik IK berubah, tambah ujian biasa untuk kes yang dibaiki dan kekalkan kontrak sedia ada tanpa suntingan.
- [ ] Ulang rakaman A dengan sudut dan urutan input yang sama. Gunakan klip atau turutan bingkai bagi gerakan; satu tangkapan pegun tidak membuktikan pose dinamik.

## Gate akhir pelaksanaan

- [ ] `npm run typecheck`, `npx --no-install biome check src`, `npm test`, `npm run build` dan Knip menggunakan versi serta skop yang sama pada asas dan perubahan; tiada dapatan baharu. Jangan sunting `src/__contract__/` atau `tests/contract/` untuk meluluskan gate.
- [ ] Suite Playwright penuh berturutan pada satu pelayan dev: `npx --no-install playwright test --project=desktop-chrome --workers=1`, kemudian `npx --no-install playwright test --project=pixel-7 --workers=1`. Gunakan input papan kekunci atau sentuh yang sesuai, bukan suntikan keadaan sebagai bukti kawalan. Pixel 7 ialah emulasi; laporkan berasingan jika telefon fizikal tidak diuji.
- [ ] Bukti sesi pelaksanaan: rakaman/tangkapan dan output ujian di `.playwright-mcp/plan-035/` tanpa dimasukkan ke commit. Laporkan hasil sebenar dan apa yang belum diuji. Jangan tanda DONE jika pose belum disahkan, gate gagal atau perubahan memerlukan pindaan kontrak/aset baharu. Kemas kini `DEVELOPMENT_STATUS.md` dan `CHANGELOG.md` hanya semasa pelaksanaan, selepas gate lulus.

## Pelan susulan

- **Kemajuan kenderaan dan petrol:** Cadangan permulaan ialah basikal; sahkan melalui ujian gelung penghantaran awal sebelum menjadikannya wajib. Pemain kemudian boleh membeli dua kategori motosikal: petrol dan elektrik. Setiap kategori mempunyai pilihan daripada model asas hingga model berprestasi tinggi; skuter elektrik sedia ada kekal sebagai sebahagian daripada laluan elektrik. Tentukan harga dan syarat buka kunci, kelebihan setiap model (kelajuan, kapasiti muatan, jarak atau kos operasi), cara isi petrol dan cas bateri, bantuan apabila kehabisan tenaga, dan pemetaan pemilikan daripada simpanan v1. Semua ini di luar skop 035.
- **Kereta untuk penghantaran:** Dalam pelan kenderaan susulan, benarkan pemain memilih dan menukar antara basikal, motosikal dan kereta yang dimiliki, contohnya di gudang ketika tidak membawa tugasan aktif. Tentukan kelebihan kapasiti kereta, kos operasi, parkir dan peraturan muatan semasa pertukaran. Uji tanpa menghilangkan paket atau menggandakan pemilikan. Jangan anggap model kereta trafik sebagai kenderaan pemain yang sudah boleh dipandu.
- **Multiplayer:** Mulakan dengan bilik persendirian berkod, pemain saling kelihatan dan satu penghantaran bersama yang status paket serta ganjarannya disahkan pelayan. Tangguhkan ekonomi bersama dan pelayan awam.
- **Kemasan visual menyeluruh:** Asingkan daripada pembaikan langkah dan pose; tentukan keutamaan bandar, pencahayaan dan aset selepas semakan 035.
