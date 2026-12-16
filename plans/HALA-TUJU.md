# Hala tuju Misi Kurir Simulator

Dikemas kini: 2026-12-15, dipersetujui pemilik. Dokumen ini menetapkan **urutan** pakej. Butiran setiap pakej ada dalam `plans/NNN-pakej.md` masing-masing.

## Prinsip

1. **Hidupkan permainan dulu, kemudian kemas kini sedikit demi sedikit.** Ciri baharu menunggu sehingga orang sebenar sudah bermain.
2. **Satu pakej pada satu masa.** maxgen CLI melaksanakan semua logik; Codex (6.3 Astra medium) melaksanakan semua rupa (UI/UX, model 3D, dunia) selepas kuotanya kembali, tanpa mengubah logik. Claude merancang dan menyemak paling akhir. Pakej seterusnya tidak ditambah ke tengah pakej yang sedang berjalan.
3. **Satu gaya seni untuk semua:** separa realistik (dipersetujui 2026-12-15, menggantikan low-poly Kenney): bentuk lebih terperinci, bahan logam/kaca/cat, cahaya dan bayang lebih baik, dan tetap lancar di Redmi 9. Codex bermula dengan satu sudut contoh untuk kelulusan pemilik. Sehingga itu, kerja baharu mengguna semula aset dan komponen sedia ada.
4. **Bahasa Melayu Malaysia** dalam semua teks paparan. Istilah tetap ada dalam glosari Pelan 037.
5. **Simpanan pemain tidak pernah hilang.** Medan baharu sentiasa pilihan, dan `SAVE_VERSION` kekal 1 selagi boleh.

## Fasa 1 — Hidup (sekarang)

| Pakej | Isi | Status |
|---|---|---|
| 036 | Kenderaan: basikal permulaan, motor petrol/elektrik tahap 1–3, stesen minyak, Pengedar, tukar kenderaan | Siap (master d0765de) |
| 037 | Sedia dimainkan: jalan lingkar + sempadan dunia, bumbung gudang, bahasa BM, terbit di web, README | Siap (`master` 8733db5) |
| 038 | Satu gaya seni: watak dan kenderaan mengikut gaya dunia | Siap (`master` 098959d); Quaternius kekal lalai |
| 038b | Mini Characters menjadi watak lalai | Siap (`master` d83ce31) |
| 039 | Pecah `PlayerController.tsx` (901 baris) kepada modul kecil, tanpa ciri baharu | Siap (`master` 098959d) |
| — | Ujian telefon Redmi 9 (Claude, USB) dan 3–5 pemain sebenar melalui pautan web | Selepas 037 diterbitkan |
| 040 | Borang maklum balas dalam permainan (menu utama → muat turun `.json`) + senarai kekeliruan boleh ukur | Siap (`plans/040-maklum-balas.md`) |
| 040b | Baiki berdasarkan maklum balas pemain: kekeliruan, kebosanan, keseimbangan ekonomi | Bergantung pada maklum balas |

## Fasa 2 — Kemajuan kenderaan

| Pakej | Isi |
|---|---|
| 041 | Kereta (tahap 1–2), menggunakan garaj Pelan 036 | Siap (`master` c8f2394) |
| 041b | Kemasan maklum balas pemilik: watak Mini berkadar asal + basikal kecil, tiang tidak berhimpit, motor bulat, trafik tidak mengundur, binaan Pages dibaiki | Siap (`master` 436f534) |
| 041c | Kereta pemain bertekstur + roda, kamera tidak tertinggal semasa laju, ujian kereta stabil | Siap (`master` 0ceb707) |
| 041d | Skala dunia: watak Mini 1.40–1.55 m, basikal Mini roda besar dengan kaki di pedal, kereta pemain sama saiz dengan trafik | Siap (`master` 131740d); 042 selepas ini |
| 042 | Van + **kerja pukal** (kotak besar ke kedai, klinik dan kawasan industri). Tanpa jenis kerja sendiri, van tiada makna | Siap (`master` b227fbb) |
| 042b | Kemasan pukal: kotak dipegang betul di bawah kepala, nama premis tidak berganda, tiada "Penerima tiada" untuk pukal | Siap (`master` 8e7c892); 042c selepas ini |
| 042c | Kestabilan suite e2e: renderer ujian tetap (SwiftShader), kesediaan `renderInfo()`, ujian desktop dan imbasan Vite | Siap (`master` 30d94ce); 043 selepas ini |
| 043 | Lori + kawasan industri timur (jalan 18 m), kerja palet ke kilang, lori bersyarat tahap | Siap (`master` 1d7f807) |
| 044 | Stesen cas elektrik dan **stesen tukar bateri** (swap pantas, kos lebih tinggi) | Siap (`master` 23b4803); 045 seterusnya |

## Fasa 3 — Online

| Pakej | Isi |
|---|---|
| 045 | Dokumen seni bina online (tanpa kod) — Siap: `plans/045-seni-bina-online.md` (Cloudflare Durable Objects, tanpa akaun, kemajuan online berasingan, percuma: bilik 8 pemain) |
| 047a | Pelayan bilik (Worker + DO) + lobi "Main bersama": cipta/sertai kod, senarai pemain — Siap (`master` 70595cd); 047b seterusnya |
| 047b | Pemain saling kelihatan: `pos`/`snap`/`fix`, interpolasi, LOD ≤ 3 penuh + penanda, nama ≤ 3 + minimap, pilih kenderaan di lobi, jalan bebas — Siap (`master` c1161d9); 3D dua pemain diuji tempatan dengan pelayan tiruan (`npm run test:online-tempatan`). Terbuka: audit aksesibiliti lobi (kontras/fokus/pengumuman), label Demo bertindih di landskap, kedudukan lama di pelayan selepas masuk semula (049) |
| 048 | Penghantaran bersama: kolam parsel bilik (siapa cepat), biasa + COD disahkan pelayan, wang/XP online di pelayan, papan bilik + kiraan di lobi, tiada kos tenaga online — SIAP (d19ea9f, Actions 49115490667): `plans/048-penghantaran-bersama.md`; Worker perlu deploy semula oleh pemilik |
| 049a | Kamera & watak (keutamaan pemilik sebelum 049): kamera kenderaan tidak zoom masuk, pandangan telefon menegak ≥ 9 m, titik mula tidak tertutup NPC, dinding gudang lutsinar, tangan kurier dipendekkan — SIAP (`master` 87af86b), gate 1–8 lulus: `plans/049a-kamera-watak.md` |
| 049b | Kamera laju tidak naik ke atas kepala, guni ikut bilangan parsel + dipeluk, teks/butang lari jujur semasa membawa barang, premis ikut jenis (kedai/kafe/klinik/bengkel/industri/flat) + papan tanda + pakaian penerima — SIAP (`master` 1f073d2), kontrak 049b lulus kedua-dua profil; produksi lulus bila mesin lapang: `plans/049b-laju-guni-premis.md` |
| 049 | Sambung semula online (tahan muatan 60 s, `lobi`, `held`), mesej had harian, landskap/aksesibiliti — SIAP (`master` 1e34f81), gate 1–9 lulus: `plans/049-sambung-semula.md`. Seterusnya: pemilik deploy Worker (048+049) → ujian Redmi 9 → audit UI/UX penuh → pelan 050+ |
| 050 | Audit UI/UX menyeluruh (2026-12-14) — Dipersetujui: urutan 050 HUD/panel telefon + kamera serah terima → 051 basikal → 052 pilih watak → 054 bandar hidup (054a pejalan kaki, 054b isi kawasan kosong) → 053 stesen minyak & EV → 055 menu & gudang (054 didahulukan, dipersetujui 2026-12-15): `plans/050-audit-uiux.md` |
| 050a | HUD & panel telefon + kamera serah terima — SIAP (`master` df95da0), Gate 1–8 lulus: `plans/050-hud-panel-telefon.md`. Seterusnya: 051 basikal |
| 051 | Basikal kurier: model gaya dunia, kotak penghantaran, kayuhan munasabah dan arah dibetulkan — SIAP (`master` 6e23763): `plans/051-basikal.md`. Seterusnya: 052 |
| 052 | Pilih watak (lelaki/perempuan), warna seragam, pratonton, simpanan dan online — SIAP (`master` 20cffbc): `plans/052-pilih-watak.md` |
| 046 | Bundle/wasm Rapier: asingkan wasm sebagai aset + pecah chunk three/react/rapier (diukur sebelum/selepas) — Siap (`master` ea719ad) |
| 047+ | Bilik persendirian berkod → pemain saling kelihatan → penghantaran bersama → ekonomi bersama |

## Urutan semasa (dipersetujui pemilik 2026-12-15)

Menggantikan urutan 054 → 053 → 055 dalam baris 050.

| Giliran | Pelan maxgen (logik) | Isi |
|---|---|---|
| 1 | 052b | Simpanan: sahkan sebelum ditindih, butang menu yang betul, slot watak online: `plans/052b-simpanan.md` (diluluskan, menunggu maxgen) |
| 2 | 054a | Pejalan kaki |
| 3 | 053a | Logik stesen minyak dan EV (RM10, RM20, penuh) |
| 4 | 056 | Bunyi |
| 5 | 057 | Kerjaya kurier |
| 6 | 059 | Kerosakan dan servis |
| 7 | 060 | Imbangan ekonomi |
| 8 | 061 | Jenis kerja baharu |
| 9 | 062 | Online lebih lengkap |
| 10 | 063 | Perniagaan sendiri |
| 11 | 058 | Main luar talian |
| 12 | 064 | Prestasi dan kestabilan |

**Codex (rupa, selepas kuota kembali):** satu sudut contoh → stesen minyak dan EV → bangunan, jalan dan kawasan kosong → kenderaan dan watak → menu, gudang dan panel.

## Senarai idea (belum dijadualkan)

Kawasan bersambung (kampung, industri, pasar), kerosakan kenderaan, cuaca lebih kaya, PWA luar talian, bisnes sendiri (rekrut, gaji, cawangan).

---

## Garis kasar 038 — Satu gaya seni

- **Watak kurier dan penerima:** gaya blok/low-poly yang sepadan dengan Kenney. Kenney "Blocky Characters" atau "Mini Characters" (CC0) perlu dimuat turun, jadi **pemilik meluluskan aset sebelum C9 mula**.
- **Rangka (rig) dan animasi:** idle, jalan, lari, bawa, ambil, tunggang, naik/turun.
- **Skuter dan motor:** model warna rata yang sepadan dengan kereta Kenney (`car-kit`). Basikal prosedur Pelan 036 ikut palet yang sama.
- **Bandar:** zon yang jelas (menara di pusat, kedai deret di jalan utama, rumah di pinggir), variasi warna bumbung, dan identiti Malaysia (kedai deret, papan tanda BM, gerai). Ini berdasarkan audit perancang 2026-12-04.
- **Bukti:** tangkapan sebelah-menyebelah dengan dunia (siang/malam, desktop/telefon).

## Garis kasar 039 — Pecah PlayerController

Asingkan modul berikut: input (papan kekunci/sentuh), gerakan kaki + stamina, kenderaan + fizik + tenaga, peralihan naik/turun, pose penunggang (IK), kamera. Fail utama hanya menyambungkan modul-modul ini. Semua kontrak sedia ada mesti lulus **tanpa pindaan**. Ini bukti tingkah laku tidak berubah.
