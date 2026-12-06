# Misi Kurir Simulator

Permainan pelayar 3D tentang kerja kurier di sebuah bandar Malaysia. Isih parsel di gudang, susun muatan, pilih laluan dan serahkan parsel kepada penerima.

## Boleh dimainkan sekarang

- **Gudang dan penghantaran:** imbas parsel di meja isihan, muat kenderaan dan selesaikan serahan. Sesetengah penerima memerlukan kutipan tunai (COD) atau tidak berada di rumah.
- **Kenderaan dan kerjaya:** mula dengan basikal. Peroleh ringgit (RM), XP dan reputasi; beli kenderaan di Pengedar gudang, kemudian isi minyak atau cas mengikut jenis kenderaan.
- **Bandar 3D:** trafik NPC, kitaran siang dan malam, hujan dan peta mini. Gunakan papan kekunci pada desktop atau kawalan sentuh pada telefon.
- **Simpanan tempatan:** kemajuan disimpan dalam IndexedDB. Pilih **Teruskan** dalam pelayar dan profil yang sama. Memadam data tapak turut memadam simpanan.

## Jalankan secara tempatan

Gunakan Node.js 24 dan npm.

```bash
npm ci
npm run dev
```

Buka `http://localhost:3000`.

```bash
npm run typecheck
npm exec -- biome check src/
npm test
npm run test:e2e -- --project=desktop-chrome --workers=1
npm run test:e2e -- --project=pixel-7 --workers=1
npm run build
```

Jalankan kedua-dua profil Playwright berturutan. Playwright mengurus pelayannya sendiri pada port `5180`.

## GitHub Pages

Sasaran penerbitan: [Misi Kurir Simulator](https://muhammedmunir.github.io/misi-kurir-simulator/). Pautan ini hanya berfungsi selepas binaan diterbitkan. Pemilik perlu memilih **Settings → Pages → Source → GitHub Actions**; aliran kerja membina daripada `master` dengan `VITE_BASE_PATH=/misi-kurir-simulator/`.

Untuk menyemak binaan itu setempat, jalankan arahan berikut dalam PowerShell:

```powershell
$env:VITE_BASE_PATH = '/misi-kurir-simulator/'
npm run build
npm run preview
```

Buka `http://localhost:3000/misi-kurir-simulator/` dan gunakan URL itu sehingga pratonton dihentikan.

## Masih dirancang

Zon bandar tambahan, pengurusan syarikat penghantaran dan sokongan luar talian melalui `service worker` belum tersedia. Lihat [hala tuju](plans/HALA-TUJU.md) dan [status pembangunan](DEVELOPMENT_STATUS.md) untuk membezakan kerja yang dirancang, diuji dan diterima.

## Lesen

Kod projek menggunakan [lesen MIT](LICENSE). Lesen aset berasingan: model Kenney dan Quaternius menggunakan CC0 1.0; skuter penghantaran oleh ramdom_sp menggunakan CC BY 4.0. Lihat [Notis Pihak Ketiga](THIRD_PARTY_NOTICES.md) untuk sumber dan kredit lengkap.
