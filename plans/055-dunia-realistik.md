# Pelan 055: dunia realistik

**Status: SEDIA** · Pelaksana: Codex · Semakan: Claude · Cabang: `codex/055-dunia-realistik` dari `master` 6d09ede

## Matlamat

Keputusan pemilik pada 2026-12-18 meminta permainan tanpa rupa chibi atau berkotak, realistik seperti The Sims. Watak sudah realistik melalui Pelan 054c. Pada 2026-12-19, pemilik menilai bahawa perkara berikut masih nampak berkotak dan pelik:

- dunia, bangunan dan pokok;
- kenderaan, daripada basikal hingga kereta;
- animasi menunggang dan memandu.

Pelan ini menaik taraf semuanya kepada sasaran **realistik ringan**:

- bentuk yang betul: lekuk, bevel, bingkai dan perincian seni bina Malaysia;
- tekstur yang dijana oleh kod;
- bahan dan cahaya yang tidak kelihatan seperti plastik.

Semuanya mesti kekal lancar pada Redmi 9. Rujukan gaya ialah `plans/PANDUAN-GAYA.md` (kemas kini f891018).

## Peraturan aset

- Semua model dan tekstur **dijana oleh kod**, sama ada skrip seperti `scripts/jana-watak.mjs` atau geometri prosedur.
- Jangan muat turun aset.
- Tekstur dilukis dengan canvas atau dijana skrip. Atlas berkongsi digunakan supaya draw call tidak bertambah.
- Setiap `.glb` baharu mestilah ≤ 600 KB.
- Skrip penjana mesti deterministik: menjana semula menghasilkan SHA-256 yang sama.

## Bajet (Redmi 9)

| Perkara | Had |
|---|---|
| Kenderaan pemain (basikal, motor, kereta) | ≤ 6,000 segi tiga dan ≤ 3 draw call setiap satu |
| Kereta trafik NPC | ≤ 2,500 segi tiga, dilukis berkelompok, draw call tidak lebih daripada sekarang |
| Bangunan | LOD dekat ≤ 4,000 segi tiga setiap lot; LOD jauh dikekalkan; draw call dunia tidak naik |
| Tekstur baharu | Setiap atlas ≤ 1024²; jumlah memori GPU baharu ≤ 8 MB (laporkan anggaran) |
| Draw call keseluruhan | pixel-7 ≤ 80, desktop ≤ 110; semua ujian bajet sedia ada mesti lulus |

Laporkan angka draw call zon 1–9 dan pam minyak, sebelum dan selepas, bagi setiap langkah.

## Kontrak yang perlu diberi perhatian (pelaksana TIDAK boleh menyunting)

- **Bajet:**
  - `tests/contract/e2e/render-budget*.spec.ts`
  - `stesen-*.spec.ts`
  - `pejalan-kaki.spec.ts`
- **Basikal:**
  - `basikal-gaya.spec.ts` (dipin pada `?watak=mini`): kotak penghantaran, bajet mesh dan kasut di luar rangka.
  - `src/__contract__/041d-skala-dunia.test.ts`: jejari roda dan engkol.
  - Ujian `bicycle-geometry`, `scooter-geometry` dan `rider-ik`.
- **Pelanggar:** 044/005/023/007 melarang stesen menambah `worldColliders()` atau `cameraObstacles()`. Bangunan baharu mesti mengekalkan kotak pelanggar sedia ada; bentuk rupa boleh berubah, saiz pelanggar tidak.

Jika kontrak menghalang, tulis `fail:baris`, ralat dan sebabnya dalam SERAHAN, kemudian berhenti di langkah itu. Perancang akan meminda kontrak.

## Langkah

Setiap langkah mempunyai satu atau beberapa komit. Pada akhir setiap langkah, **BERHENTI** untuk kelulusan gambar oleh pemilik.

Tangkapan sebelum dan selepas disimpan ke `.playwright-mcp/codex/055-<langkah>/` pada saiz 1280×720, 412×915 dan 823×309.

### A: kenderaan

Fail: `Bicycle.tsx`, `bicycle-geometry.ts`, `ScooterGLB.tsx`, `scooter-geometry.ts`, `PlayerCar.tsx`, `car-body.ts`, `car-models.ts`, `NPCTraffic.tsx`.

1. **Basikal:**
   - tiub rangka bulat dengan sambungan;
   - tayar dengan rim, jejari dan hab;
   - rantai, engkol, pedal dan tempat duduk berbentuk;
   - kotak penghantaran berbevel.
2. **Motor kapcai:**
   - badan berlekuk dan lampu depan dan belakang;
   - cermin sisi, plat nombor, ekzos dan tayar bergerigi;
   - kotak penghantaran belakang.
3. **Kereta pemain dan trafik:**
   - badan berlekuk dengan cermin bersudut;
   - roda dengan rim, lampu dan gril;
   - 3–4 bentuk (sedan, hatchback, MPV, lori kecil) dalam palet warna realistik.
4. Animasi kenderaan:
   - roda berputar mengikut laju;
   - stereng dan pemegang berpusing mengikut belokan;
   - lampu brek menyala semasa membrek.

### B: animasi menunggang dan memandu

Fail: `player/rider-pose.ts`, `rider-ik.ts`, `bicycle-motion.ts`, `scooter-ride.ts`, `motor-transition.ts`, `player/transition.ts`.

1. IK untuk watak realistik:
   - tangan pada pemegang dan stereng;
   - kaki pada pedal (basikal) atau pemijak kaki (motor);
   - tiada bahagian badan menembusi kenderaan.
2. Kayuhan basikal mengikut laju, dengan lutut tidak terkunci.
3. Condong ketika membelok:
   - badan dan kenderaan condong bersama, berkadar dengan laju dan sudut belok;
   - kembali tegak dengan lancar.
4. Naik dan turun kenderaan beranimasi (0.4–0.8 s), bukan lompat serta-merta.
5. Kaki menahan tanah ketika berhenti di atas motor.
6. Pose duduk dalam kereta:
   - tangan pada stereng;
   - kepala tidak menembusi bumbung.
7. Semua pose diuji bagi watak realistik lelaki dan wanita. Mini masih berfungsi.

### C: bangunan

Fail: `Buildings.tsx`, `CityBlocks.tsx`, `PremiseBuildings.tsx`, `city-blocks.ts`, `kenney-building-model.ts`, `src/warehouse/WarehouseBuilding.tsx`.

1. **Rumah teres dan banglo gaya Malaysia:**
   - bumbung genting dengan cucur atap dan talang;
   - tingkap berbingkai dengan gril;
   - pintu berpanel dan anjung;
   - pagar dan pintu pagar;
   - unit penghawa dingin luar.
2. **Kedai deret:**
   - kaki lima bertiang;
   - papan tanda, pintu lipat besi dan tingkat atas berjendela.
3. **Gudang dan pejabat pos:**
   - dinding beralur dan pintu gulung;
   - platform muat turun.
4. Tekstur dinding dijana kod: plaster, bata dan kesan cuaca halus.
5. Variasi warna setiap lot tanpa menambah draw call, menggunakan atlas atau warna bucu.
6. Peralihan LOD 78–85 m (be74ff2) dikekalkan tanpa pop-in.

### D: tumbuhan, jalan dan perabot jalan

Fail: `StreetProps.tsx`, `CityRoads.tsx`, `road-tiles.ts`, `WorldEnvironment.tsx`, `power-lines.ts`.

1. **Pokok:**
   - pokok hujan atau angsana berkanopi lebat, kelapa dan palma;
   - batang berbentuk, bukan silinder lurus;
   - daun bergugus dengan goyangan angin di vertex shader.
2. **Rumput:**
   - variasi warna, rumput tinggi di tepi jalan dan semak.
3. **Jalan:**
   - tekstur asfalt dan kerb berbevel;
   - longkang dan penutup lurang;
   - garisan jalan dan lintasan zebra (19db5c2) dikekalkan.
4. **Perabot jalan:**
   - tiang lampu dan tiang elektrik berbentuk;
   - tong sampah, peti surat, bangku dan papan tanda jalan.

### E: cahaya, bahan dan kesan akhir

Fail: `Atmosphere.tsx`, `WorldEnvironment.tsx`, `StreetLightPools.tsx`, `src/world/atmosphere-mix.ts`.

1. Bahan PBR:
   - nilai roughness dan metalness yang betul bagi setiap jenis bahan (cat kereta, kaca, logam, plaster, daun);
   - peta normal prosedur ringan.
2. AO dibakar ke warna bucu untuk bangunan dan kenderaan.
3. Langit, kabus jarak dan pemetaan nada ACES, dengan pendedahan seimbang siang dan malam.
4. Bayang lebih lembut dan stabil, tanpa berkelip.
5. Kesan pasca-proses (SSAO atau bloom ringan) **untuk desktop sahaja**, mesti boleh dimatikan dalam Tetapan. Pixel-7 tiada kos tambahan.

### F: gate penuh

Jalankan semua arahan berikut tanpa `--max-failures`:

- `npx tsc --noEmit`
- `npm run typecheck:server`
- `npx biome check src/ server/`
- `npm test` dua kali
- `npx --yes knip@6.44.1` (baseline 2/1/11/5/12)
- Playwright:
  - `--project=desktop-chrome --workers=1 --retries=0`
  - `--project=pixel-7 --workers=1 --retries=0`
- Binaan Pages dalam PowerShell, kemudian `npx playwright test --config=.playwright-mcp/produksi-051.config.ts`
- `npm run test:online-tempatan`

Sasaran: 0 gagal.

## Syarat tetap

- Jangan sunting `src/__contract__/` atau `tests/contract/`.
- Jangan longgarkan had atau timeout. Jangan merge atau push.
- Gunakan satu pelayan dev sahaja.
- Jalankan Playwright satu profil pada satu masa, dengan `--workers=1`, dalam Chromium sahaja.
- Ujian yang gagal sekali tetapi lulus selepas diulang tetap dilaporkan bersama `fail:baris`.
- Kemas kini jadual Keadaan semasa dalam `plans/SERAHAN.md` pada setiap komit.
- Pastikan working tree bersih di hujung setiap langkah.
- Laporan setiap langkah mengandungi:
  - komit dan perubahan;
  - segi tiga dan draw call setiap model;
  - angka zon 1–9 sebelum dan selepas;
  - senarai gambar;
  - perkara yang belum puas hati.
