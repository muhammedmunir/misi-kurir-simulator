# Log masuk Google: langkah pemilik

Kodnya sudah siap dalam permainan dan pelayan. Butang "Log masuk dengan Google" tersembunyi sehingga ID klien didaftarkan. Firebase tidak diperlukan, dan pendaftaran ini percuma.

ID klien ialah maklumat awam. **Rahsia klien (client secret) tidak digunakan**: jangan salin, simpan atau hantar kepada sesiapa.

## Bahagian anda (kira-kira 10 minit)

1. Buka https://console.cloud.google.com/ dan log masuk dengan akaun Google anda.
2. Cipta projek baharu, contohnya `Misi Kurir Simulator`.
3. Buka **Google Auth Platform** dan isi maklumat aplikasi:
   - Nama aplikasi: `Misi Kurir Simulator`
   - E-mel sokongan: e-mel anda
   - Pengguna: **External**
   - Laman utama: `https://muhammedmunir.github.io/misi-kurir-simulator/`
   - Dasar privasi: `https://muhammedmunir.github.io/misi-kurir-simulator/privasi.html`
   - Terma: `https://muhammedmunir.github.io/misi-kurir-simulator/terma.html`
4. Jangan tambah sebarang skop. Permainan hanya memerlukan pengenalan asas.
5. Buka **Clients**, kemudian **Create client**, jenis **Web application**. Dalam **Authorized JavaScript origins** masukkan:
   - `https://muhammedmunir.github.io`
   - `http://localhost:5173`
   - `http://localhost`
6. Biarkan **Authorized redirect URIs** kosong, kemudian tekan **Create**.
7. Dalam **Audience**, tekan **Publish app** supaya semua orang boleh log masuk, bukan akaun ujian sahaja.
8. Salin **Client ID** (berakhir dengan `.apps.googleusercontent.com`) dan berikan kepada Claude.

## Bahagian Claude selepas itu

1. Tetapkan pemboleh ubah GitHub `VITE_GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_ID` dalam `server/wrangler.jsonc`.
2. Deploy pelayan dahulu, kemudian laman.
3. Uji: log masuk pada dua pelayar, kemajuan yang sama dibuka pada kedua-duanya, dan padam akaun.
