# Pelan 053 — Stesen minyak dan EV

**Status: SEDIA UNTUK DILAKSANAKAN** selepas Langkah F 054a · Pelaksana: C9 · Audit rupa: Codex · Semakan akhir: Claude
**Cabang:** `c9/053-stesen`, dibuat dari `c9/054a-pejalan-kaki` selepas Langkah F (`git switch -c c9/053-stesen`).

## Matlamat

Stesen sekarang hanyalah kotak polos. Pemilik menyebutnya "buruk gila". Selepas pelan ini, stesen minyak, dua stesen cas dan stesen tukar bateri kelihatan seperti tempat sebenar, dan pemain boleh mengisi RM10, RM20 atau penuh.

Kontrak: `src/__contract__/053-stesen.test.ts`, `tests/contract/e2e/stesen-rupa.spec.ts`. Kontrak E2E ini belum dibuktikan dengan prototaip; jika ia nampak mustahil dipenuhi, berhenti dan laporkan dengan bukti.
Gaya: `plans/PANDUAN-GAYA.md`. Jangan ubah harga, kadar cas, kedudukan stesen atau format simpanan.

## Langkah A — logik isi minyak

Komit: `feat: sebut harga dan isi minyak RM10, RM20 atau penuh (053-A)`

1. `fuelQuote(model, fuel, capacity, money, choice)` dalam `src/vehicles/energy.ts`, tulen, ikut kepala kontrak. "penuh" apabila wang kurang: `Math.floor(money * 100 + 1e-9) / 100`.
2. `refillActive(partial?, maxSpend?)` dalam `src/store/gamestate.ts`: belanja = paling kecil antara kos penuh, baki dan `maxSpend`. `maxSpend` 0, negatif atau bukan nombor → `false`. Tanpa `maxSpend`, tiada perubahan.
3. Kontrak unit 053 mesti benar-benar berjalan (4 ujian, tiada yang dilangkau).

## Langkah B — panel

Komit: `feat: panel stesen dengan meter dan pilihan jumlah (053-B)`

1. `FuelPanel.tsx`: nama kenderaan; meter tangki `role="meter"` bernama "Tangki" (`aria-valuemin` 0, `aria-valuemax` kapasiti, `aria-valuenow` liter satu perpuluhan, `aria-valuetext` seperti "12.5 daripada 40 liter"); harga seliter; baris butang "Isi RM10" dan "Isi RM20" dengan liter yang diperoleh; butang utama ambar "Isi minyak · RM…" kekal dengan nama itu.
2. Nama `region` "Isi minyak / Cas" dan teks "Stesen Minyak Bandar" kekal: ujian lama bergantung padanya. Wang dan minyak berubah serta-merta semasa klik; hanya bar meter beranimasi (CSS, ≤ 1.2 s, dimatikan oleh `prefers-reduced-motion`).
3. Butang yang tidak dibenarkan dinyahaktifkan, dengan sebab ringkas di bawahnya: "Wang tidak mencukupi" atau "Tangki hampir penuh".
4. `ChargePanel.tsx`: meter "Bateri" (peratus), anggaran masa dan kos hingga penuh. Aliran Mula cas, Berhenti dan Tutup tidak berubah.
5. Fokus berpindah ke butang Tutup apabila panel minyak dibuka dan kembali apabila ditutup, seperti `ChargePanel`.
6. Guna kelas `wh-*` dan token `src/index.css`. Tiada gelung `requestAnimationFrame`.

## Langkah C — stesen minyak

Komit: `feat: stesen minyak separa realistik (053-C)`

Pusat kumpulan = kedudukan stesen (−20, −132); +z menghadap jalan z = −120. Kenderaan parkir di pusat, antara dua pam (x ±2.05). Koordinat di bawah relatif kepada pusat.

| Bahagian | Ukuran dan perincian |
|---|---|
| Kanopi | 11 × 7.5 m, bahagian bawah 4.4 m, tebal 0.5 m; fasia hijau gudang dengan jalur ambar; siling cerah dengan 6 panel lampu |
| Tiang | 2, di x ±3.8, 0.35 m, logam, pelapik konkrit 0.9 m |
| Pulau pam | 2 pelapik konkrit 1.2 × 2.6 × 0.15 m di bawah pam, dengan palang pelindung kuning-hitam di hujung z |
| Pam | 1.6 m: badan, bingkai atas, skrin, 2 muncung dengan pemegang, hos melengkung (`TubeGeometry`, ≤ 8 segmen radial) |
| Papan harga | di (−6, +4.6), tinggi 5 m, "Stesen Minyak Bandar" dan `PETROL_PRICE_PER_L` sebenar, dibaca dari jalan |
| Kedai | 8 × 4 × 3.2 m di z ≈ −9, pintu dan tingkap kaca, papan nama "Kedai Stesen" |
| Lantai | konkrit 14 × 12 m dengan garisan laluan dan anak panah |

- **Ruang parkir mesti kosong:** tiada apa-apa dalam |x| < 1.2, |z| < 1.2 antara 0.12 m dan 2.6 m.
- Sebelum meletak kedai, semak `worldColliders()` dan penempatan sedia ada supaya tidak bertindih. Jika bertindih, kecilkan atau anjak, dan catat. Tambah kotak kedai ke collider dunia supaya pemain tidak menembusinya. Pam dan tiang kekal tanpa collider.
- Papan harga tidak boleh berada di garis jalan kaki z = −125.2 (± 0.8 m).
- Kumpulan bernama `stesen-minyak`, **≤ 3 mesh** (kontrak membenarkan 5, tetapi stesen ini kelihatan semasa serah terima di zon 6, yang kini 103–106 daripada had 110): gabung geometri mengikut bahan (cat dan konkrit dengan warna bucu; logam; kaca; lampu `emissive`; tekstur papan tanda). Ikut corak `stationGeometry` dalam `ChargeStationMeshes.tsx`.
- 1,200–6,000 segi tiga. Tiada `pointLight`. Lampu menyala lebih terang waktu malam melalui `dayPhase(...).lampsOn`; baca jam dalam `useFrame` atau pelanggan stor, jangan render semula React setiap bingkai.
- Lupuskan geometri dan tekstur semasa nyahpasang.
- Sebelum komit Langkah C dan sekali lagi sebelum komit Langkah D: `npx playwright test --project=desktop-chrome --workers=1 --retries=0 --repeat-each=3 tests/contract/e2e/render-budget-serah.spec.ts`. Zon 6 mesti ≤ 109 dalam setiap larian. Catat nombornya. Jika melebihi, gabungkan mesh; jangan ubah had.

## Langkah D — stesen cas dan tukar bateri

Komit: `feat: stesen cas dan tukar bateri separa realistik (053-D)`

1. Bahasa rupa yang sama, tetapi aksen hijau kebiruan `#228d79`, bukan ambar, supaya pemain membezakannya dari jauh.
2. Stesen cas: kanopi nipis ≥ 4.2 m dengan panel suria condong, 2 pengecas 1.7 m (skrin, jalur status `emissive`, kabel tergantung dengan pemegang), petak parkir bertanda simbol kilat, penghadang tayar.
3. Stesen tukar: kabinet 8 slot dengan pintu, pemegang dan lampu status setiap slot, skrin, papan nama.
4. Papan nama setiap stesen dalam Bahasa Melayu. Nama kumpulan = `station.id`. Had mesh, segi tiga dan ruang parkir sama seperti Langkah C. Lot 10 × 8 m; jangan melebihi `halfX` dan `halfZ`.
5. Kongsi pembantu geometri dengan Langkah C. Jangan salin kod.

## Langkah E — ujian dan dokumen

Komit: `test: ujian unit stesen; kemas kini dokumen (053-E)`

Ujian unit: geometri dalam had, ruang parkir kosong, panel (butang nyahaktif dan sebabnya). Kemas kini `CHANGELOG.md`, `DEVELOPMENT_STATUS.md`, `TECHNICAL_DECISIONS.md`.

## Langkah F — gate (jangan ubah kod)

1. `npx tsc --noEmit`, `npm run typecheck:server`, `npx biome check src/ server/`, `npm test`, `npx knip@6.44.1` (garis dasar dalam `plans/SERAHAN.md`)
2. Playwright penuh `--project=desktop-chrome`, kemudian `--project=pixel-7`, kedua-duanya `--workers=1 --retries=0`
3. PowerShell: `$env:VITE_BASE_PATH='/misi-kurir-simulator/'`; `npm run build`; `npx playwright test --config=.playwright-mcp/produksi-051.config.ts`; buang pemboleh ubah
4. `npm run test:online-tempatan`
5. Tangkapan ke `.playwright-mcp/053/`: setiap stesen siang (13:00) dan malam (21:00), dan kedua-dua panel, pada 1280×720, 412×915 dan 823×309
6. Laporan: keputusan setiap gate, setiap ujian gagal dengan ralat, laluan gambar, "visual belum disemak". Ujian yang gagal kerana bajet draw call **tidak** dikira lulus melalui ulangan.
