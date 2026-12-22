# Pelan 057b: realisme gerak, naik kenderaan dan model

**Status: GATE SELESAI DENGAN HAD** · Urutan: A → B → C → D → E → F · Pelaksana: Codex · Semakan: Claude · Cabang: `codex/057b-realisme` dari `master` (selepas merge 057)

Pemilik (2026-12-21) selepas 057:

- Makin okay, tetapi belum realistik.
- **Berjalan macam robot.**
- **Naik kenderaan nampak pelik** (basikal hingga lori).
- Model watak, kenderaan dan dunia masih banyak yang belum nampak sebenar.
- Codex mesti **semak dengan teliti** dahulu, kemudian baiki.

Syarat tetap: PANDUAN-GAYA (realistik ala The Sims, ~7 kepala, bukan chibi). Model, tekstur dan bunyi dijana oleh kod sahaja, tiada muat turun. Tiada ujian telefon fizikal. Bajet draw call dan masa bingkai 057 kekal (pixel-7 ≤ 80, desktop ≤ 110, masa bingkai ≤ +10% berbanding master).

## A: audit teliti (sebelum menyentuh kod)

1. Tangkap siri bingkai (sekurang-kurangnya 12 bingkai sekitaran) untuk setiap klip: rehat, jalan, jog, lari, mula/berhenti, pusing, angkat dan bawa kotak, serah; naik, tunggang/pandu, berhenti dan turun bagi **setiap kelas kenderaan** (basikal, kapcai/skuter, motor besar, e-moto, kereta, van, lori); NPC berjalan dan penerima.
2. Tangkap dari sisi, depan dan sudut kamera permainan. Simpan di `.playwright-mcp/codex/057b/audit/`.
3. Tulis `plans/AUDIT-057b.md`: senarai kecacatan dengan bukti gambar, punca dalam kod (fail:baris) dan keutamaan (P1 paling ketara kepada pemain). Bandingkan dengan ukuran rujukan di bawah.

Rujukan gerak manusia dewasa (gunakan sebagai sasaran yang diukur):

| Ukuran | Jalan | Jog/lari |
|---|---|---|
| Kelajuan | 1.3–1.5 m/s | 2.5–4 m/s |
| Langkah (satu kaki) | 0.65–0.8 m | 1.0–1.6 m |
| Kadens | 100–120 langkah/min | 150–180 langkah/min |
| Lantun pelvis menegak | 3–5 cm | 6–10 cm |
| Goyang pelvis sisi | 2–4 cm | kecil |
| Putaran pelvis / bahu berlawanan | ±4–8° / ±6–10° | lebih besar |
| Hayun lengan berlawanan kaki | ±20–30° bahu, siku sedikit bengkok | siku ~90° |
| Lutut fasa hayun | ~60° | 90–120° |
| Kaki | tumit cecah → rata → jari tolak; tiada gelincir semasa tapak di tanah | sama |

## B: kitaran jalan semula jadi

- Bina semula klip jalan/jog/lari dalam `scripts/jana-watak.mjs` mengikut jadual rujukan: lantun dan goyang pelvis, putaran pelvis dan bahu berlawanan, lengan berlawanan, gulungan tumit ke jari, kepala stabil.
- Kunci kaki (IK atau padanan kelajuan): kelajuan main klip ikut kelajuan sebenar supaya tiada gelincir. Ujian: anjakan kaki semasa fasa tapak ≤ 2 cm.
- Peralihan mula, berhenti dan pusing (berat badan beralih, langkah kecil), bukan potongan terus. Tiada pose T atau lompatan tulang semasa campuran.
- Variasi kecil per NPC (panjang langkah, hayun lengan, postur) tanpa klip baharu jika boleh.

## C: naik, tunggang, pandu dan turun

- Setiap kenderaan ada titik sauh: tempat duduk, pemegang kiri/kanan, pedal atau pijakan kaki, stereng, pintu.
- Urutan naik/turun 0.8–1.5 s: hampiri dari sisi, kaki dihayun melintas tempat duduk (basikal/motor), atau buka pintu, duduk dan tutup (kereta/van/lori). Pemain tidak boleh "teleport" ke tempat duduk.
- Semasa tunggang: tangan pada pemegang (IK), kaki pada pijakan; basikal kayuh selari dengan putaran roda; condong ke dalam selekoh; kaki turun ke tanah apabila berhenti.
- Semasa pandu: duduk betul, tangan pada stereng dan berpusing bersama stereng, kepala ikut arah; kelihatan melalui tingkap.
- Ujian: jarak tangan–pemegang dan kaki–pijakan ≤ 3 cm; tiada badan menembusi tempat duduk, tangki atau pintu; urutan naik/turun tidak melompat lebih 10 cm antara bingkai.

## D: model watak

- Perkemas berkas, bahu, siku, lutut dan pergelangan supaya tidak penyok atau berkotak semasa bergerak (pemberat kulit yang lebih lembut).
- Tangan dengan ibu jari dan jari yang dikumpulkan; wajah dengan mata, kening, hidung dan mulut yang jelas pada jarak kamera; rambut berlapis.
- Pakaian: lipatan dan jahitan dari peta normal yang dijana kod; warna kulit dan kain dengan bahan yang berbeza (kekasaran, kilauan).
- Kekalkan bajet segi tiga 054c (penerima ≤ 8000, saiz GLB ≤ 600 KB setiap satu).

## E: model kenderaan dan dunia

- Kenderaan: tepi berbevel, lengkung roda, profil tayar dan rim, cermin dan kaca yang jelas, lampu, plat, cermin sisi; kurangkan rupa "berkotak" yang dilapor sejak 055.
- Dunia: semak semula rumah, kedai, surau, pokok dan perabot jalan pada jarak dekat; baiki yang paling nampak palsu menurut audit A.
- Ikut bajet draw call; guna instans dan atlas sedia ada.

## F: gate

- Gate penuh seperti 057 (tsc, pelayan, Biome, unit ×2, knip garis dasar, Playwright desktop kemudian pixel-7 `--workers=1 --retries=0`, Pages, online tempatan).
- Siri bingkai atau GIF **sebelum/selepas bersebelahan** bagi setiap item B, C, D dan E di `.playwright-mcp/codex/057b/`.
- Laporan `plans/LAPORAN-057b.md`: apa yang dibaiki, angka ukuran (langkah, kadens, gelincir kaki, jarak IK), masa bingkai dan draw call, serta had yang masih ada dan cadangan seterusnya.
- Jujur tentang had model yang dijana kod: nyatakan perkara yang hanya boleh dicapai dengan aset luar, supaya pemilik boleh memilih.

## Keadaan semasa

- codex/057b-realisme · 057b F laporan akhir dan bukti gerak — Gate 7d25790 selesai dengan had. Unit 1302 dua kali, desktop 109, Pixel 94, Pages 2, online 11 lulus. Knip kod 1 pada garis dasar. Masa bingkai −0.99% dan −9.97%. Lihat LAPORAN-057b.md dan 590 pasangan setempat. src/__contract__/031-motor-peralihan.test.ts:18–22 mengehadkan fasa naik/turun kepada 0.9 s. Anjakan buku lali 9.393 cm pada 60 Hz tetapi 18.742 cm melebihi had 10 cm pada 30 Hz. Memanjangkan fasa melanggar kontrak. Jumlah termasuk hampiri boleh melebihi 1.5 s. src/__contract__/026-gerakan.test.ts:45 menetapkan Shift ≥4.5 m/s, menghasilkan 202.25 langkah/min. Kontrak dikekalkan. Tiada merge atau push.

- codex/057b-realisme · 057b F hadkan lukisan lot terlindung dan saiz peta bayang — Pages desktop tests/e2e/produksi.spec.ts:91,113 berbaki 4.08 dan 3.49 m selepas 40 s. Peta bayang sahaja 2.31 m. Selepas penapisan kabus, kedua-dua profil lulus tanpa melonggarkan ujian. Ulang gate akhir.

- codex/057b-realisme · 057b F betulkan ruang pintu dan pelana hasil ukuran bucu — Ujian awal 1302 dua kali dan 44 ujian khusus lulus. Hentikan desktop awal selepas ujian 14 untuk membetulkan pertindihan. Ulang gate lengkap dan tangkapan pada kod ini.

- codex/057b-realisme · 057b E bentuk tayar, perincian kenderaan dan lot kejiranan — 44 ujian lulus. Maksimum 5884 segi tiga kereta, 5596 motor sport, 3976 basikal. Seterusnya F.

- codex/057b-realisme · 057b D perhalus sendi, wajah, genggaman dan tekstur pakaian — 14 ujian watak, tsc dan Biome lulus. Peta normal dan kekasaran 256 px dikongsi. GLB terbesar 513860 bait. Seterusnya E.

- codex/057b-realisme · 057b C sejajarkan pintu kabin, stereng, pedal dan langkah naik — 52 ujian lulus. Fasa 0.9 s, pelvis ≤6.27 cm, buku lali ≤9.53 cm pada 60 Hz, tapak kiri 0.03 cm di atas tanah. Had kadar bingkai rendah dan semakan penembusan dalam laporan F. Seterusnya D.

- codex/057b-realisme · 057b B kunci tumit dan jari serta pindah berat badan — 51 ujian lulus. Jalan 1.46 m/s, 115.26/min, lutut 59.51°, lari 3.8 m/s 170.79/min 111.87°. Gelincir maksimum dua kurier 0.64 cm. src/__contract__/026-gerakan.test.ts:45 mewajibkan Shift ≥4.5 m/s, di luar julat lari biasa. Seterusnya C.

- codex/057b-realisme · 057b A audit gerak dan model — 559 bingkai tiga sudut dan 12 imej dunia, lihat AUDIT-057b.md. Seterusnya B.
