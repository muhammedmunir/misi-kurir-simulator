# Notis Pihak Ketiga

Misi Kurir Simulator menggunakan perisian sumber terbuka di bawah. Versi dan lesen dibaca daripada `node_modules/<pakej>/package.json` pada 2026-11-25. Versi boleh berubah apabila `package-lock.json` dikemas kini.

## Kebergantungan terus — produksi (`dependencies`)

| Pakej | Versi | Lesen | Repositori | Kegunaan |
|-------|-------|-------|------------|----------|
| `@react-three/drei` | 10.7.9 | MIT | https://github.com/pmndrs/drei | `useGLTF`, `useAnimations` untuk watak GLB (Pelan 012a) |
| `@react-three/fiber` | 9.8.2 | MIT | https://github.com/pmndrs/react-three-fiber | Pemapar React untuk Three.js |
| `@react-three/rapier` | 2.2.0 | Tidak dinyatakan dalam pakej npm (perlu disahkan dengan upstream sebelum rilis) | https://github.com/pmndrs/react-three-rapier | `<Physics>` sahaja; tiada `RigidBody` (TPD-017) |
| `idb` | 8.0.4 | ISC | https://github.com/jakearchibald/idb | Belum digunakan; simpanan guna API IndexedDB terus |
| `react` | 19.3.1 | MIT | https://github.com/react/react | UI |
| `react-dom` | 19.3.1 | MIT | https://github.com/react/react | UI |
| `react-router-dom` | 7.18.6 | MIT | https://github.com/remix-run/react-router | Belum digunakan (disenaraikan oleh knip) |
| `three` | 0.172.0 | MIT | https://github.com/mrdoob/three.js | Enjin 3D |
| `zustand` | 5.1.0 | MIT | https://github.com/pmndrs/zustand | Keadaan permainan |

## Kebergantungan terus — pembangunan (`devDependencies`)

| Pakej | Versi | Lesen | Repositori | Kegunaan |
|-------|-------|-------|------------|----------|
| `@cloudflare/workers-types` | 5.20261210.1 | MIT OR Apache-2.0 | https://github.com/cloudflare/workerd | Jenis TypeScript untuk Worker dan Durable Object |
| `wrangler` | 4.173.1 | MIT OR Apache-2.0 | https://github.com/cloudflare/workers-sdk | Pembangunan Worker dan deploy oleh pemilik |
| `@biomejs/biome` | 1.9.4 | MIT OR Apache-2.0 | https://github.com/biomejs/biome | Lint & format |
| `@playwright/test` | 1.65.1 | Apache-2.0 | https://github.com/microsoft/playwright | Ujian E2E |
| `@types/react` | 19.3.0 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped | Jenis TypeScript |
| `@types/react-dom` | 19.3.0 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped | Jenis TypeScript |
| `@types/three` | 0.172.0 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped | Jenis TypeScript |
| `@vitejs/plugin-react` | 4.7.0 | MIT | https://github.com/vitejs/vite-plugin-react | Pemalam Vite |
| `jsdom` | 27.4.0 | MIT | https://github.com/jsdom/jsdom | DOM untuk Vitest |
| `meshoptimizer` | 0.18.1 | MIT | https://github.com/zeux/meshoptimizer | Memudahkan geometri pejalan kaki untuk LOD |
| `typescript` | 5.7.3 | Apache-2.0 | https://github.com/microsoft/TypeScript | Pengkompil |
| `vite` | 6.4.6 | MIT | https://github.com/vitejs/vite | Pelayan dev & build |
| `vitest` | 4.1.12 | MIT | https://github.com/vitest-dev/vitest | Ujian unit |
| `vite-node` | 3.2.4 | MIT | https://github.com/vitest-dev/vitest | Menjalankan pelayan bilik tiruan tempatan |
| `ws` | 8.23.1 | MIT | https://github.com/websockets/ws | WebSocket untuk pelayan bilik tiruan tempatan |

## Kebergantungan transitif yang penting

| Pakej | Lesen | Nota |
|-------|-------|------|
| `@dimforge/rapier3d-compat` | Apache-2.0 | Enjin fizik WASM, dibawa oleh `@react-three/rapier` |

## Fon

| Fon | Lesen | Sumber |
|-----|-------|--------|
| Barlow, Barlow Semi Condensed | SIL Open Font License 1.1 (OFL) | Dimuat dari `https://fonts.googleapis.com` dalam `index.html` |

**Nota privasi:** pelayar pemain menghubungi pelayan Google Fonts untuk memuat Barlow.

## Siaran radio

Pemain boleh memainkan siaran langsung stesen radio Malaysia. Pelayar pemain bersambung terus ke pelayan stesen (`src/radio/stesen.ts`); projek ini tidak menyimpan, merakam atau menyiarkan semula audionya. Nama stesen dipaparkan sebagai teks sahaja, tanpa logo. Siaran, lagu dan nama stesen milik pemilik masing-masing. Tiada kebenaran rasmi stesen diperoleh setakat ini; stesen yang membantah dikeluarkan.

## Aset media

| Aset | Pencipta | Lesen | Sumber | Fail dalam repo | Kegunaan |
|------|----------|-------|--------|-----------------|----------|
| City Kit (Roads) | Kenney (www.kenney.nl) | CC0 1.0 (domain awam) | https://kenney.nl/assets/city-kit-roads | `public/models/city-kit-roads/` (`LICENSE.txt`) | Jalan, kaki lima, lampu jalan; lampu isyarat, papan tanda, tiang berwayar, tong sampah dan kon gudang (Pelan 023) |
| City Kit (Commercial), City Kit (Suburban), Car Kit | Kenney (www.kenney.nl) | CC0 1.0 (domain awam) | https://kenney.nl/assets/city-kit-commercial, …/city-kit-suburban, …/car-kit | `public/models/city-kit-commercial/`, `city-kit-suburban/`, `car-kit/` (`LICENSE.txt` setiap pek) | Bangunan, rumah dan pokok (Pelan 016); kereta trafik (Pelan 015); kedai berkanopi, rumah jiran, laluan kereta, kenderaan parkir, van dan kotak gudang (Pelan 023); lori dek rata `car-kit/delivery-flat.glb` (Pelan 043) |
| Universal Base Characters, Universal Animation Library dan Universal Animation Library 2 (Standard) | Quaternius | CC0 1.0 Universal | [Model](https://quaternius.com/packs/universalbasecharacters.html), [Animasi 1](https://quaternius.com/packs/universalanimationlibrary.html), [Animasi 2](https://quaternius.com/packs/universalanimationlibrary2.html) | `public/models/quaternius/` ([SOURCES.md](public/models/quaternius/SOURCES.md)); arkib dan lesen di `assets-src/quaternius/` (diabaikan git) | Pilihan watak `?watak=quaternius`; fallback bila aset Mini tiada (Pakej 032, Pelan 038b) |
| Mini Characters 2.0 | Kenney (www.kenney.nl) | CC0 1.0 | https://kenney.nl/assets/mini-characters | `public/models/mini-characters/` (`LICENSE.txt`), worker dan dua penerima serta atlas asal | **Watak lalai** (Pelan 038b): kurier `character-worker.glb`, penerima `character-female-a.glb` dan `character-male-a.glb`; kod permainan mengubah perkadaran pekerja dan menambah pemberat siku serta lutut semasa pemuatan (Pakej 038) |
| Watak dan animasi Mixamo (Remy, Megan, James; Idle, Walking, Running, Carrying, Picking Up, Taking Item, Driving) | Adobe Mixamo | Lesen Mixamo (Adobe): boleh digunakan dalam projek, termasuk komersial; fail mentah tidak boleh diedarkan secara berasingan | https://www.mixamo.com | **Tidak di-commit** (repo awam). `public/models/mixamo/*.glb` dijana tempatan daripada `assets-src/*.fbx` oleh `tools/convert/run.mjs` | Pilihan watak `?watak=asal` jika aset tersedia |
| Low Poly Delivery Electric Scooter | ramdom_sp (https://sketchfab.com/spartanmelon), berdasarkan "Delivery Electric Scooter" oleh Neakster | CC-BY-4.0 (atribusi wajib; komersial dibenarkan) | https://sketchfab.com/3d-models/low-poly-delivery-electric-scooter-16a3330edde14cb7b56626ede007067f | `public/models/scooter/delivery-scooter.glb` (`LICENSE.txt`) | **Tidak dipaparkan lagi** — motor prosedur `scooter-geometry.ts` menggantikannya (Pakej 038). Fail dan notis CC-BY-4.0 kekal kerana kontrak 008 masih menuntutnya |
| Microsoft Rocketbox Avatar Library | Microsoft | MIT (Copyright (c) 2020 Microsoft) | https://github.com/microsoft/Microsoft-Rocketbox | `public/aset/orang/`, `public/aset/kepala/`; lesen penuh di `sudut/aset/watak/LICENSE-ROCKETBOX.md` dan `public/kredit.html` | Watak dan gerakan rupa realistik; rangka dinormalkan dan tekstur dikecilkan |
| Tekstur dan langit | Poly Haven | CC0 1.0 | https://polyhaven.com | `public/aset/tex/`, `public/aset/langit/` | Permukaan dan langit; saiz dan format diubah |
| Model kenderaan Mint (dijana AI) | Mint | CC0 1.0 | Lihat `public/aset/LICENSE.txt` | `public/aset/jalan/` | Kenderaan rupa realistik; dipecah dan dilaraskan |
| EZ-Tree 1.1.0 | Daniel Greenheck | MIT (Copyright (c) 2024 Daniel Greenheck) | https://github.com/dgreenheck/ez-tree | `src/components/3d/realistik/vendor/ez-tree.js` (`LICENSE-ez-tree`), `public/aset/pokok/` | Pokok, kulit kayu dan daun |
| N8AO 2.1.2 | N8python | CC0 1.0 | https://github.com/N8python/n8ao | `src/components/3d/realistik/vendor/n8ao.js` (`LICENSE-n8ao`) | Bayang sentuhan |

CC0 tidak mewajibkan atribusi. Salinan notis Kenney disertakan bersama setiap pek; sumber dan lesen Quaternius disenaraikan dalam [`public/models/quaternius/SOURCES.md`](public/models/quaternius/SOURCES.md).

**Kredit skuter (aset tidak dipaparkan, notis kekal):** [Low Poly Delivery Electric Scooter](https://sketchfab.com/3d-models/low-poly-delivery-electric-scooter-16a3330edde14cb7b56626ede007067f) oleh [ramdom_sp (spartanmelon)](https://sketchfab.com/spartanmelon), berdasarkan karya Neakster, di bawah [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Permainan menggunakan model GLB dengan skala dan kedudukan pemasangan yang dilaraskan dalam babak. Kredit turut dipaparkan dalam Tetapan.

Arkib asal disimpan secara tempatan dalam `assets-src/`, yang diabaikan Git. Audio enjin dijana dalam kod (Web Audio), tanpa fail audio pihak ketiga.
