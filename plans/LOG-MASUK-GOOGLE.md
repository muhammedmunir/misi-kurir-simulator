# Log masuk Google: rekod persediaan

Dibuat oleh Claude pada 2026-12-23 dalam akaun Google pemilik, dengan persetujuan pemilik terhadap Google API Services User Data Policy. Percuma, tanpa Firebase dan tanpa akaun bil.

| Perkara | Nilai |
| --- | --- |
| Projek Google Cloud | `misi-kurir-simulator` |
| Nama aplikasi | Misi Kurir Simulator |
| Pengguna | External, status **In production** (terbuka kepada semua) |
| Skop tambahan | tiada |
| Laman utama, privasi, terma | laman permainan, `privasi.html`, `terma.html` |
| Domain dibenarkan | `muhammedmunir.github.io` |
| Klien | `Misi Kurir Simulator (web)`, jenis Web application |
| JavaScript origins | `https://muhammedmunir.github.io`, `http://localhost:5173`, `http://localhost` |
| Redirect URIs | tiada |

ID klien ialah maklumat awam dan disimpan di dua tempat: pemboleh ubah GitHub `VITE_GOOGLE_CLIENT_ID` (laman) dan `GOOGLE_CLIENT_ID` dalam `server/wrangler.jsonc` (pelayan). **Rahsia klien tidak digunakan**: jangan salin, simpan atau hantar kepada sesiapa.

## Jika sesuatu berubah

- Laman berpindah ke domain lain: tambah domain itu dalam **Branding** dan **Clients**, dan kemas kini `ALLOWED_ORIGINS`.
- Jangan muat naik logo dalam **Branding** tanpa bersedia untuk proses pengesahan Google.
- Jangan tambah skop. Permainan hanya memerlukan pengenalan asas.
- Dasar Privasi mesti dikemas kini sebelum data lain daripada Google digunakan.

## Ujian sebelum terbit

1. Deploy pelayan dahulu, kemudian laman.
2. Log masuk pada dua pelayar dan pastikan kemajuan yang sama dibuka.
3. Padam kemajuan online dan pastikan pautan Google turut hilang.
