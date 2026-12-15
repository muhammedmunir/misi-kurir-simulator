# Audit UI/UX menyeluruh (selepas 049) — dapatan + cadangan pelan 050–055

**Status: DIPERSETUJUI (2026-12-14): pemilik ikut urutan perancang; urutan dipinda selepas pembetulan kamera.** Dokumen ini menyenaraikan dapatan dan cadangan pecahan pelan sahaja. Kontrak ditulis setelah pemilik memilih urutan.

## Cara audit

- Perancang memainkan sendiri `master` 0574806 (Vite dev, port 5191) dengan skrip Playwright. Profil: desktop 1280×720, telefon potret 393×851 sentuh, dan landskap 823×309 sentuh (saiz Redmi 9).
- Laluan dimainkan: menu → cipta kurier → mula → gudang (isihan, pengedar) → basikal (naik + kayuh) → E-Skuter → kereta → stesen minyak → stesen cas → serah terima di kedai → perumahan siang/malam → pandangan udara → menu jeda.
- Tangkapan skrin: `.playwright-mcp/audit-uiux/` (tidak di-commit). Tiada ralat halaman pada mana-mana profil.

## Aduan pemilik (2026-12-14) dan pengesahan

| Aduan pemilik | Disahkan? | Punca sebenar |
|---|---|---|
| "Banyak area yang kosong" | Ya | Setiap blok bandar ialah petak rumput besar dengan 2–4 bangunan, dan susunan blok berulang. Tiada taman, tempat letak kereta, kedai tepi jalan, pokok berkelompok atau orang lalu-lalang di kaki lima. Kawasan pinggir (stesen cas Barat Laut) ialah tanah lapang dan bukit kosong. |
| "Stesen petrol buruk gila" | Ya, paling teruk | `FuelStationMeshes.tsx` / `ChargeStationMeshes.tsx` (99 baris kesemuanya): kanopi ialah satu kepingan oren atas dua tiang, pam ialah kotak coklat/hijau polos. Tiada kedai, papan harga, logo, garisan lantai atau lampu. Bila kereta diparkir di pam, kamera masuk ke dalam kanopi dan **seluruh skrin jadi oren**. |
| "Kenderaan dan watak, player hanya 1, tiada jantina" | Ya | Pemain sentiasa `character-worker` mini Kenney. Skrin "Permainan Baru" hanya ada kotak nama. Aset `character-female-a` dan `character-male-a` sudah ada dalam repo tetapi tidak boleh dipilih. |
| "Model basikal buruk gila, kayuh pelik" | Ya | Basikal dilukis dengan kod (`bicycle-geometry.ts`) dalam gaya rangka nipis yang realistik, sedangkan watak mini berkepala besar dan gemuk. Hasilnya, basikal kelihatan seperti lidi di bawah badan dan hampir hilang semasa dikayuh. Kaki tidak kelihatan mengikut pedal dari kamera belakang. |

## Dapatan lain (perancang)

**Kamera — PEMBETULAN perancang (2026-12-14):** dinding, lampu isyarat dan kanopi oren dalam tangkapan audit desktop ialah artifak ujian. Skrip memindahkan pemain serta-merta (`goTo`, `parkAtPump`), dan pada SwiftShader (~4 FPS) kamera desktop mengejar dengan `dt` dihadkan 0.05 s, lalu melalui bangunan. Probe `scratchpad/probe-050.cjs` mengukur liputan skrin oleh objek legap dalam 3 m dari kamera selepas kamera stabil, dengan grid sinar 16×9, menghormati `camera.near`, dan mengecualikan pemain/kenderaan. Hasil potret: **0%** di 9 alamat, pam, stesen cas dan 9 serah terima. Masalah kamera sebenar hanya pada serah terima desktop:
- zon 6: 84% kotak penerima di bawah panel;
- zon 8: SUV parkir menutup 16% skrin;
- zon 3: 10% penerima di bawah panel.

**Serah terima:**
- Panel menutup penerima dan pintu. Kamera sinematik tidak membingkai penerima di sebelah kiri panel, jadi detik "serah parsel" tidak dapat dilihat.

**Menu dan permulaan:**
- Menu utama dan menu jeda kosong dan generik: tiada latar dunia, tiada watak, ikon emoji, dan teks versi lama "0.0.0-alpha (Phase 0)".
- Menu jeda ada "Mula Misi" yang mengelirukan di sebelah "Teruskan".
- Skrin "Permainan Baru" tajuknya "Muat / Simpan". Kotak nama terbentang penuh lebar desktop, dan tiada pilihan watak.

**Gudang:**
- Bahagian dalam gelap dan kosong, dengan cincin hijau yang terlalu besar.
- Papan tanda "PUSAT POS KURIER" menutup bahagian atas skrin bila menghampiri pintu.

**Panel stesen minyak/cas:**
- Hanya satu butang. Tiada meter tangki, liter dan harga per liter, serta tiada animasi mengisi.
- Di telefon potret, panel bertindih dengan butang tindakan ("Tunggu...").

**HUD telefon potret:**
- Kad status, kad tugas dan butang tindakan bersama menutup kira-kira 40% skrin bawah.
- Teks bantuan ("Ketik butang tindakan untuk…") panjang dan berulang.

**HUD telefon landskap (823×309, keterukan tinggi, kerana pemilik bermain di telefon):**
- Kad status (kiri bawah), kad tugas (kanan bawah), minimap, butang tindakan dan bar atas bersama menutup kira-kira **60% skrin**. Dunia hanya kelihatan sebagai jalur di tengah.
- Panel gudang memaparkan hanya **satu** baris parsel sebelum perlu skrol.
- Panel minyak/cas terbuka di atas kad HUD tanpa malapkan latar, jadi teks kad terpotong di belakang panel ("…udang", "…ketik butang").
- Butang tindakan kekal "Tunggu..." di belakang panel.

**Dari semakan 049:**
- Papan bilik dalam landskap menutup butang tindakan.
- Bar bilik mengambil kira-kira 50 px daripada 309 px tinggi landskap.

## Cadangan pelan (keutamaan perancang)

| Pelan | Isi | Kenapa urutan ini |
|---|---|---|
| **050 — HUD & panel telefon + kamera serah terima** | Landskap: kad status dan tugas dikecilkan menjadi satu jalur nipis, teks bantuan hanya pada kali pertama, dan dunia kelihatan ≥ 65% skrin. Panel (gudang, minyak, cas, serah terima) dibuka sebagai lembaran dengan latar dimalapkan; gudang landskap memaparkan ≥ 3 parsel. Potret: kad bawah bergabung. Papan bilik tidak menutup butang tindakan. Kamera serah terima: penerima tidak di bawah panel, dan tiada kereta parkir menutup syot. | Pemilik bermain di telefon. Sekarang dunia hampir tidak kelihatan dalam landskap. |
| **051 — Basikal baharu + kayuhan** | Basikal bergaya "mainan" yang padan dengan watak mini: tiub tebal, roda besar bertayar, bakul dan kotak penghantaran. Kaki mengikut pedal (IK), dengan ujian jarak kaki–pedal dari kamera belakang dan sisi. | Kenderaan permulaan: tanggapan pertama pemain. |
| **052 — Pilih watak** | Skrin "Permainan Baru": nama + pilih watak (lelaki/perempuan, aset sedia ada), warna pakaian kurier (2–3 pilihan) dan pratonton 3D berpusing. Pilihan disimpan dalam simpanan dan dipaparkan kepada pemain online. | Aset sudah ada. |
| **053 — Stesen minyak & EV sebenar** | Meliputi stesen minyak, kedua-dua stesen cas EV (Barat Laut, Tenggara) dan Stesen Tukar Bateri. Kanopi berbumbung tebal dengan lampu, pam berskrin, kedai kecil, papan harga dan garisan lantai. Panel dengan meter tangki, liter dan harga, butang isi penuh / RM10 / RM20, dan animasi isi. | Aduan pemilik "buruk gila". |
| **054 — Bandar hidup** | Isi blok kosong: taman, tempat letak kereta, gerai tepi jalan, kelompok pokok, bangku, pejalan kaki NPC dan variasi susunan blok. Kawasan pinggir diberi kampung, ladang atau kilang. Bajet draw call Pixel 7 ≤ 80. | Paling besar dan berisiko bajet. |
| **055 — Menu & gudang kemas** | Menu utama dengan latar dunia 3D dan watak, versi sebenar, dan menu jeda yang jelas (tiada "Mula Misi" mengelirukan). Gudang lebih terang dan berisi. | Kemasan selepas dunia dan watak siap. |

**Urutan dipinda (dipersetujui pemilik 2026-12-15):** 051 → 052 → 054a pejalan kaki → 054b isi kawasan kosong → 053 → 055, supaya bandar terasa hidup lebih awal.

**Aset:** 050, 051, 053 dan 055 boleh dibuat dengan kod dan kit Kenney sedia ada. 052 menggunakan aset watak sedia ada. 054 mungkin memerlukan kit Kenney tambahan (contoh "City Kit (Industrial)", "Nature Kit"), yang dimuat turun oleh **pemilik** jika dipersetujui.
