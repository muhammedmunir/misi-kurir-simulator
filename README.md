# MISI KURIR SIMULATOR

> Game simulator kehidupan kurir ekspedisi — 3D, mobile-first, PWA.

## 🎮 Tentang

Misi Kurir Simulator ialah permainan 3D open-world di mana pemain bermain sebagai kurir ekspedisi yang mengendalikan penghantaran paket, mengemudai kenderaan, dan akhirnya membina syarikat ekspedisi sendiri.

**Platform:** Web (Android/iOS/Desktop) · PWA · 3D WebGL

## ✨ Ciri Utama

### Gameplay (Sudah Direka)
- Sistem pengurusan paket dengan status lengkap (13 status)
- Sistem manifest gudang
- Fisika kenderaan (motor → van → truk)
- Progression: XP, level, reputasi, mata wang (Rupiah)
- Multi-wilayah: bandar, perumahan, pasar, industri, kampung
- Cuaca & siklus siang/malam
- NPC: penerima, traffic, pejalan kaki
- Ekonomi & bisnes: rekrut, gaji, cabang, P&L
- PWA: save tempatan (IndexedDB), installable

### Teknikal (Sudah Direka)
- React 19 + TypeScript + Vite
- Three.js / React Three Fiber / Rapier 3D
- Zustand state management
- IndexedDB save system
- Biome linter + formatter
- Vitest unit testing
- Responsive mobile-first UI

## 🚀 Permulaan Pantas

### Pra-ciri

- **Node.js 20+** dan **pnpm** (atau npm/yarn)

### Pasang & Jalankan

```bash
pnpm install
pnpm dev
```

Buka `http://localhost:3000`.

### Build & Test

```bash
pnpm build          # production build
pnpm test           # unit tests
pnpm lint           # biome lint + format
pnpm typecheck      # TypeScript strict check
```

### Deploy

```bash
pnpm build
# Upload folder dist ke Cloudflare Pages
```

## 📂 Struktur Projek

```
src/
├── app.tsx                 # Root component
├── main.tsx                # Entry point
├── index.css               # Global styles
├── types/
│   ├── game.ts             # Types & interfaces
│   └── scene.ts            # Scene enum
├── store/
│   ├── gamestate.ts        # Zustand game state
│   └── game.ts             # Zustand scene store
├── lib/
│   ├── idb.ts              # IndexedDB helper
│   └── utils.ts            # Formatters & math helpers
├── components/
│   ├── MainMenu.tsx        # Menu utama
│   ├── HUD.tsx             # Heads-up display (in-game)
│   ├── SettingsPanel.tsx   # Tetapan
│   ├── LoadSavePanel.tsx   # Muat & simpan
│   ├── WarehouseUI.tsx     # UI gudang & paket
│   ├── GameScene3D.tsx     # Canvas 3D utama
│   └── 3d/
│       ├── PlayerController.tsx  # Karakter pemain
│       ├── WorldEnvironment.tsx  # Dunia 3D
│       ├── Terrain.tsx           # Tanah tinggi
│       ├── Buildings.tsx         # Bangunan
│       ├── Roads.tsx             # Jalan raya
│       └── HUD3D.tsx             # 3D overlay
public/
├── manifest.json           # PWA manifest
└── favicon.svg
```

## 📋 Roadmap

Permainan kini pada peringkat alpha yang boleh dimainkan. Gelung ambil paket di gudang → hantar → terima ganjaran → simpan dan sambung sudah diuji. Pakej terkini ialah [Pakej 036](plans/036-pakej.md): pemain bermula dengan basikal dan boleh membeli motosikal elektrik atau petrol di Pengedar gudang.

| Fasa | Kemajuan | Baki kerja |
|------|----------|------------|
| 0 · Asas projek | Typecheck, binaan, lint, Vitest dan Playwright sudah diuji. Manifes PWA tersedia. | `Service worker` belum tersedia. |
| 1 · Asas permainan | Dunia 3D, watak, skuter, kamera, kawalan papan kekunci dan sentuh, HUD serta simpan/muat sudah diuji. | — |
| 2 · Dunia | Bandar kecil, bangunan, rumah, pokok dan minimap sudah diuji. | Kawasan bersambung, `chunk streaming` dan LOD belum bermula. |
| 3 · Gudang | Gudang 3D, Meja Sortir, imbasan simulasi, kapasiti muatan dan manifest sudah diuji. | — |
| 4 · Penghantaran | Penghantaran berbilang paket, serah terima dengan NPC, COD dan pemulangan paket sudah diuji. | — |
| 5 · Realisme | Trafik NPC, kitaran siang/malam dan hujan sudah diuji. | Kerosakan dan kerja audio lanjutan masih dalam roadmap. |
| 6 · Ekonomi dan kerjaya | Ganjaran dalam RM dan XP, reputasi, bateri, pengecasan dan naik taraf skuter. Pakej 034 menambah paket ekspres, bonus reputasi dan misi harian. Pakej 036 menambah Pengedar, pemilikan dan pertukaran kenderaan di gudang, serta stesen isi minyak dan cas. | Logik naik tahap sudah dilaksanakan tetapi belum ditanda `Tested` secara berasingan. |
| 7–9 · Perniagaan, kemasan dan keluaran | Fasa ini belum bermula sebagai pakej keluaran, walaupun model, animasi dan sebahagian audio sudah digunakan dalam permainan. | Pengurusan perniagaan, kemasan akhir, pengesahan keluaran pada telefon sebenar, `service worker` dan deploy. |

Lihat [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) untuk status setiap ciri dan bukti ujian. Status `Tested` tidak bermaksud `Accepted` oleh pemilik.

## 📄 Lisensi

MIT — lihat `LICENSE`.

## 🙏 Terima Kasih

- [React Three Fiber](https://github.com/pmndrs/react-three-fiber)
- [Rapier](https://github.com/dimforge/rapier)
- [Vite](https://vite.dev)
- [Zustand](https://github.com/pmndrs/zustand)
- [Biome](https://github.com/biomejs/biome)
