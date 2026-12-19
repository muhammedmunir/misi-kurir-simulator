# Pelan 054a — Pejalan kaki

**Status: SEDANG DILAKSANAKAN** · Keadaan semasa: `plans/SERAHAN.md` · Pelaksana: C9 atau maxgen, satu pada satu masa · Audit rupa: Codex (kemudian) · Semakan akhir dan merge: Claude
**Cabang:** `c9/054a-pejalan-kaki` (sudah wujud, mengandungi kontrak). Jangan push.

## Matlamat

Bandar sekarang tiada orang langsung. Selepas pelan ini, sehingga 24 orang berjalan di kaki lima, melintas jalan di simpang, berhenti seketika dan mengelak pemain. Kereta memberi laluan kepada mereka. Dua cacat serah terima turut dibaiki: kurier menutup penerima, dan tongkat lengan penerima yang kelihatan seperti senjata.

Perancang sudah membuktikan semua ini boleh dicapai dengan prototaip buangan: semua kontrak lulus, 73–81 draw call semasa mula.

## Baca dahulu

`plans/PANDUAN-GAYA.md`, `src/__contract__/054a-pejalan-kaki.test.ts`, `tests/contract/e2e/pejalan-kaki.spec.ts`, `src/lib/npc-traffic.ts`, `src/components/3d/{NPCTraffic,merged-model,road-tiles,courier-look-mesh,CameraFollow,CharacterGLB}.ts*`.

## Fail dan perubahan

| Fail | Perubahan |
|---|---|
| `src/world/pedestrians.ts` | baharu, logik tulen |
| `src/lib/npc-traffic.ts` | kereta berhenti untuk orang di atas jalan |
| `src/components/3d/pedestrian-bake.ts` | baharu, bakar animasi `idle` dan `walk` |
| `src/components/3d/Pedestrians.tsx` | baharu, paparan instans |
| `src/components/3d/NPCTraffic.tsx`, `GameScene3D.tsx`, `src/dev/test-api.ts` | sambungan |
| `src/components/3d/CameraFollow.tsx` | sudut kamera serah terima |
| `src/components/3d/CharacterGLB.tsx` | buang tongkat `receiverF` |

Di luar skop: kawasan kosong (054b), stesen (053), bunyi (056), model watak baharu, penyegerakan pejalan kaki antara pemain online. Setiap pemain online melihat pejalan kakinya sendiri.

## Langkah A — logik dan animasi dibakar

Komit: `feat: logik pejalan kaki, kereta memberi laluan dan animasi dibakar (054a-A)`

Langkah ini termasuk `bakePedestrian` (Langkah B nombor 1), kerana pagar komit memerlukan semua 15 ujian kontrak 054a lulus. Rujukan yang lulus ada dalam `.playwright-mcp/054a/rujukan/`.

**Geometri yang telah diukur.** Garis jalan = `[-WORLD_RING, ...ROAD_LINES, WORLD_RING]`. Turapan 0–4.8 m dari garis tengah, kaki lima 4.8–6.0 m. Bangunan bermula pada 5.8 m. Tiang lampu di 5.4 m. Garis jalan kaki: **5.2 m** dari garis tengah.

1. **Laluan.** Setiap orang berjalan pada satu sisi jalan dalam satu daripada empat arah. Simpan keadaan sebagai (arah, jarak sepanjang jalan, garis lorong, anjakan sisi), kemudian kira `x`, `z`. Jangan simpan titik bebas.
2. **Di bucu blok:** belok mengikut blok, atau (kebarangkalian ~0.4) melintas jalan terus ke hadapan. Jangan keluar dari ±`WORLD_RING`. Bundarkan nilai garis jalan sebelum membandingkannya dengan `car.roadValue`; ralat titik apung di situ menyebabkan orang dilanggar dalam prototaip.
3. **Melintas:** tunggu (`menunggu`) hingga tiada kereta pada jalan itu antara 3.6 m selepas dan 14 m sebelum lintasan. Kemudian `melintas` tanpa berhenti di tengah jalan.
4. **Berhenti seketika** (`berdiri`): 3–9 saat, setiap 25–95 saat, sekurang-kurangnya 9 m dari simpang, menganjak 0.45 m ke arah bangunan supaya orang lain boleh lalu.
5. **Memintas** pemain yang berdiri, kenderaan diparkir atau orang yang berhenti: anjak sisi ke arah jalan, kembali selepas lepas. Anjakan maksimum untuk orang yang berhenti 0.7 m.
6. **Kenderaan pemain ≥ 0.5 m/s menghala ke arahnya:** `mengelak` ke sisi pada 4 m/s, mula ~1.3 saat sebelum sampai. Jika pemain melintasi laluannya secara serenjang, undur atau maju menjauhi garis kenderaan.
7. **Beratur:** berhenti jika ada orang dalam 0.95 m di hadapan. Gunakan susunan tetap supaya dua orang tidak saling menunggu selamanya.
8. **Muncul dan hilang:** `fade` berubah dalam ~0.4 saat. Lebih 80 m dari pemain: hilang, muncul semula 35–72 m dari pemain. Dalam zon `avoid`: pudar keluar.
9. **Bilangan** ikut jam dunia; hujan separuh. Nilai ada dalam kontrak.
10. `heading` mengikut pergerakan sebenar bingkai itu; kekal apabila berhenti. Hadkan `dt` kepada 0.1.

Kelajuan 1.05–1.45 m/s. `rng` sentiasa daripada hujah; tiada `Math.random` dalam modul.

**Kereta** (`updateNPCTraffic`, pilihan `pedestrians`): orang dengan `fade > 0`, kurang 4.8 m dari garis tengah jalan kereta itu dan di hadapannya → kereta berhenti 3.6 m sebelum orang itu, melalui pengiraan `free` sedia ada. Tiada `pedestrians` → tingkah laku tidak berubah.

## Langkah B — paparan

Komit: `feat: pejalan kaki beranimasi dalam dunia (054a-B)`

**Bajet: ≤ 3 draw call untuk semua orang.** `SkinnedMesh` bagi setiap orang akan menggagalkan bajet (2 mesh × 24), jadi animasi dibakar:

1. `bakePedestrian(scene, animations)`: klon model, buang tongkat dengan `dressCourier` (perempuan sahaja), mainkan `idle` (8 bingkai) dan `walk` (12 bingkai) melalui `AnimationMixer`, baca `getVertexPosition` × `matrixWorld`, skala supaya tinggi ~1.45 m. Bingkai terakhir ialah satu langkah sebelum bingkai pertama, bukan salinannya. Hanya bucu yang masih dirujuk oleh indeks.
2. `Pedestrians.tsx`: satu `InstancedMesh` bagi `receiverF`, satu bagi `receiverM`, satu bulatan bayang lembut. Kumpulan bernama `pejalan-kaki`.
3. Kedudukan dan normal setiap bingkai disimpan dalam `DataTexture`. `onBeforeCompile` membaca dua bingkai dengan `texelFetch` dan mencampurkannya. Atribut instans: bingkai A, bingkai B, campuran, dan anjakan warna baju.
4. **Fasa langkah ikut jarak sebenar** (`walk` = 1.46 m/s, `courier-anim.ts`) supaya kaki tidak menggelongsor. Campur `idle`↔`walk` dalam ~0.2 saat.
5. **Rupa:** `look` memilih model dan warna baju, sekurang-kurangnya 3 warna bagi setiap model, melalui sel atlas seperti `dressCourier`. Hanya bucu baju berubah warna, bukan kulit atau rambut. Prototaip perancang belum ada bahagian ini.
6. Tiada bayang sebenar: `castShadow = false`, `userData.noShadow = true`, dan `userData.noCastShadow = true` pada kumpulan. `frustumCulled = false`.
7. Kaki berada di atas kaki lima (y 0.12) dan turun ke aras jalan semasa melintas, secara beransur.
8. Muat dengan `useGLTF(urls.map(assetUrl))` terus dalam panggilan: kontrak 037 menolak bentuk lain. Letak dalam `Suspense` sendiri di sebelah `<NPCTraffic />`.
9. Kurangkan kerja setiap bingkai: guna semula objek matriks, jangan cipta objek three baharu dalam `useFrame`.
10. `avoid` = kedudukan zon serah terima aktif (termasuk `handoverPreview`), jejari 8 m. `parked` = kenderaan pemain apabila pemain turun.
11. `__mks.pedestrians()` memulangkan senarai hidup.

## Langkah C — kamera serah terima dan tongkat

Komit: `fix: kurier tidak lagi menutup penerima semasa serah terima (054a-C)`

1. Punca: kamera di (+1.9, +8.5) dari pintu, hanya 11° dari garis kurier–penerima. Nilai yang telah diuji pada 9 alamat dan tiga saiz skrin: titik pandang = tengah antara kurier dan penerima; kamera 7.4 m dari situ, tinggi 3.6 m, **diputar 0.6 rad** dari garis penerima→kurier. Putar ke arah +x, kecuali garis itu sendiri sudah melebihi 0.35 rad ke +x. `handoverAim` dan anjakan panel kekal.
2. Kunci sudut semasa serah terima bermula, supaya kamera tidak berpusing jika kurier bergerak.
3. `receiverF` set Mini: buang tongkat dengan `dressCourier` pada klon. Kekalkan warna baju ungu asal jika boleh; jika `dressCourier` perlu dipecah kepada fungsi `removeCrutches`, buat begitu. Geometri GLB asal tidak boleh diubah, dan geometri klon dilupuskan semasa nyahpasang.

## Langkah D — ujian dan dokumen

Komit: `test: ujian unit pejalan kaki; kemas kini dokumen (054a-D)`

Ujian unit sendiri untuk tempat yang anda dapati mudah rosak. Kemas kini bahagian berkaitan dalam dokumen sedia ada sahaja. Jangan tukar status pelan ini.

## Gate

1. `npx tsc --noEmit` dan `npm run typecheck:server`
2. `npx biome check src/ server/` (nota `console` dalam kontrak E2E diabaikan)
3. `npm test`
4. `npx knip@6.44.1`: tidak lebih daripada `master`
5. Playwright penuh, satu profil pada satu masa, `--workers=1 --retries=0`. Ujian masa yang gagal semasa mesin sibuk: ulang bersendirian dan laporkan kedua-dua keputusan.
6. Binaan Pages melalui PowerShell dengan `VITE_BASE_PATH=/misi-kurir-simulator/`, kemudian `produksi.spec.ts`
7. `npm run test:online-tempatan`
8. Tangkapan ke `.playwright-mcp/054a/c9/` (jangan commit), pada 1280×720, 412×915 dan 823×309:
   - dua atau lebih pejalan kaki dekat (4–6 m) pada 13:00, 19:30 dan 23:00
   - seorang sedang melintas dengan kereta berhenti
   - serah terima di `zone-delivery-1`, `5` dan `9`
   Jika anda tidak boleh melihat gambar, tulis "visual belum disemak" dan senaraikan laluannya.
9. Laporan: hash setiap komit, keputusan setiap gate dengan nombor, draw call dan segi tiga, perkara yang belum selesai. Akhiri dengan `sedia untuk semakan perancang`.

## Peraturan

- Jangan sunting `src/__contract__/` atau `tests/contract/`. Jika kontrak kelihatan salah, berhenti dan laporkan.
- Satu komit bagi setiap langkah. Jangan push, jangan merge, jangan tukar cabang lain.
- Tiada pakej baharu dan tiada muat turun. Playwright kekal 1.65.1.
- Semua teks dan komen dalam Bahasa Melayu, komen hanya untuk sebab yang tidak jelas daripada kod.
- Jangan hentikan proses yang bukan anda mulakan.
