# Pelayan bilik online

Worker menerima permintaan cipta bilik dan naik taraf WebSocket. Setiap kod dipetakan kepada Durable Object `Bilik` sendiri. Bilik menggunakan SQLite dan WebSocket Hibernation. Identiti peranti disimpan pada pelayar, tanpa akaun. Lobi dan kemajuan solo kekal berasingan.

## Pembangunan tempatan

Pada sistem yang menyokong `workerd`, jalankan `npm ci`, kemudian `npm run dev:online`. Worker mendengar di `http://localhost:8787` secara lalai; semak `GET /sihat`. Lancarkan Vite dalam terminal lain dengan `VITE_ONLINE_URL` menunjuk ke Worker:

```sh
VITE_ONLINE_URL=http://localhost:8787 npm run dev
```

Jangan lancarkan `wrangler dev` atau `playwright.online.config.ts` pada Windows pemilik: Smart App Control menyekat `workerd.exe`. Sebaliknya, jalankan `npm run test:online-tempatan` untuk menguji lobi dan aliran 3D dua pemain dalam Chromium desktop. Playwright mengurus Vite (`127.0.0.1:5181`) dan pelayan bilik tiruan (`127.0.0.1:8787`) yang menggunakan `RoomCore` sebenar tanpa storan kekal. Pelayan tiruan hanya untuk pembangunan, bukan pengganti Worker.

Jalankan `npm run typecheck:server` dan `npm test` untuk semakan tempatan. Workflow **Bilik online** (`.github/workflows/online.yml`) menjalankan ujian lobi, `geganti-worker.spec.ts` dan `penghantaran-worker.spec.ts` terhadap Worker sebenar pada Ubuntu dan memuat naik laporan Playwright jika gagal.

## Kedudukan bandar bersama (047b)

Pelayan mengendalikan `pos`, menyiarkan `snap` kepada pemain berdekatan dan menghantar `fix` apabila kedudukan perlu dibetulkan. Kedudukan terakhir disimpan pada lampiran WebSocket untuk hibernasi, bukan dalam SQLite. Versi protokol dan bentuk `welcome` kekal. Ujian 3D dua pemain di bandar berjalan secara tempatan; Actions menguji geganti WebSocket tanpa memaparkan bandar.

Tiada langkah migrasi atau tetapan deploy tambahan. Ikut langkah deploy semula Worker dan bina semula Pages di bawah.

## Penghantaran bersama (048)

Worker mengesahkan `act` dan menyiarkan `result`, `pool` serta `board`. Snapshot bilik menyimpan kolam parsel, benih RNG, muatan dan baki pemain; lampiran WebSocket masih mengekalkan kedudukan terakhir untuk hibernasi. Pelayan tiruan menggunakan `RoomHost` yang sama. Ganjaran bilik tidak dikreditkan ke simpanan solo.

Selepas merge, pemilik perlu deploy semula Worker sebelum menerbitkan binaan Pages yang menggunakan penghantaran bersama.

## Jam bersama (O1)

`RoomHost` menambah `now` (masa pelayan) pada `welcome`. Klien mengira minit permainan dan hujan daripadanya. Medan ini pilihan: klien baharu dengan Worker lama kembali kepada jam tempatan, jadi jam hanya sama selepas Worker dideploy semula.

## Kemajuan kekal (O3) dan bandar awam (O4)

- `Pemain`: satu Durable Object bagi setiap pemain. Ia menyimpan wang, XP, kenderaan, watak, hash kunci peranti dan hash kod pemulihan. Tiada e-mel, kata laluan atau nama disimpan.
- `hello` dengan `kekal: true` membuka rekod itu; bilik kemudian menghantar `profil`. Klien lama tidak menghantar medan ini dan kekal sebagai tetamu dengan semua kenderaan terbuka.
- `POST /pemain/pulih` menukar kod pemulihan kepada identiti pemain dan menggantikan kunci peranti. Peranti lama tidak lagi boleh membuka rekod. Had: 10 cubaan sejam bagi setiap IP.
- `Senarai`: satu Durable Object yang mencatat bilangan pemain dalam bilik awam. `POST /awam` memulangkan bilik yang paling ramai tetapi masih ada tempat, atau mencipta bilik baharu.
- Migrasi `v2` dalam `wrangler.jsonc` mencipta kedua-dua kelas semasa deploy. Bilik sedia ada tidak terjejas.

Ujian tempatan: `npm run test:online-kekal` (pelayan tiruan dengan `BILIK_KEKAL=1`). `kekal-worker.spec.ts` juga berjalan terhadap Worker sebenar di Actions.

## Maklum balas dan pemadaman rekod

- `POST /maklum-balas` menyimpan borang maklum balas dalam Durable Object `Maklum` selama 12 bulan, sehingga 5,000 entri dan kira-kira 200 entri baharu sehari (kiraan harian berada dalam memori dan bermula semula apabila objek dimuat semula). Nombor pemain dan alamat IP tidak disimpan. Had: 10 sejam bagi setiap IP.
- `POST /kiraan` menerima denyut tanpa nama setiap lima minit semasa seseorang bermain, solo atau bersama. Durable Object `Kiraan` (migrasi `v4`) menyimpan jumlah harian sahaja, dan petak lima minit selama 30 hari. Peranti sendiri yang tahu sama ada ini kali pertama ia bermain hari ini, jadi seseorang dengan dua peranti dikira dua kali. Mod penguji tidak dikira. Had: 240 sejam bagi setiap IP.
- `GET /pemilik` ialah papan pemuka peribadi: kiraan pemain, maklum balas (tapis, tanda selesai, muat turun, padam) dan papan pendahulu. Ia memerlukan rahsia Worker `KUNCI_PEMILIK` (sekurang-kurangnya 12 aksara; ayat panjang lebih baik). Tanpa rahsia itu, maklum balas tetap diterima tetapi tidak boleh dibaca. Had kunci salah: 10 sejam bagi setiap IP.
- Pemilik menetapkan rahsia itu sendiri dalam terminal, dan tidak menulisnya di mana-mana fail repo:

  ```sh
  npx wrangler secret put KUNCI_PEMILIK --config server/wrangler.jsonc
  ```

- `POST /pemain/selaras` turut menerima `simpanan` (permainan penuh, had 120,000 aksara) dan `asas` (nombor `rev` terakhir yang dilihat oleh peranti). Ia disimpan hanya jika rekod dipautkan dengan Google. Jika `asas` bukan yang terkini, pelayan memberi 409 `konflik` dan tidak mengubah apa-apa, termasuk wang.
- `POST /pemain/simpanan` membaca permainan itu dengan kunci peranti dan `rev`; isi penuh ditinggalkan jika `rev` sama. Ia dipadam bersama rekod pemain.
- `POST /pemain/padam` memadam rekod pemain dan membatalkan kod pemulihannya. Ia memerlukan kunci peranti pemain itu. Had: 10 sejam bagi setiap IP. Nombor pemain yang rekodnya dipadam tidak boleh dicipta semula: `POST /pemain/selaras` memberi 403 `dipadam`, dan peranti lain yang berkongsi akaun itu melupakan identitinya.
- `POST /papan` memberi papan pendahulu merentas bilik (minggu ini dan sepanjang masa) daripada Durable Object `PapanPendahulu`. Hanya serahan yang dibayar oleh pelayan dikira. Papan mingguan bermula semula pada Isnin 00:00 waktu Malaysia. Pemilik boleh membuang nama melalui `/pemilik`.
- Janji kepada pemain ditulis dalam `public/privasi.html`. Kemas kini halaman itu sebelum menukar data yang disimpan, tempohnya, atau `observability` dalam `wrangler.jsonc`.

## Kod penyokong

- `POST /sumbangan/<rahsia>` menerima webhook SociaBuzz. Bahagian rahsia diterbitkan daripada `KUNCI_PEMILIK` dengan HMAC (`src/bersama/penyokong.ts`), jadi menukar kunci itu menukar alamatnya; salin alamat baharu dari `/pemilik`, bahagian Penyokong.
- Bentuk makluman tidak diandaikan. Pelayan mencari kod `SK-XXXX-XXXX` dalam badan permintaan dan menyimpan kod serta masanya sahaja dalam Durable Object `Penyokong` (migrasi `v6`). Badan itu tidak disimpan atau dicatat dalam log.
- `POST /penyokong` dengan badan `{ kod }` memberi `{ penyokong }`. Had: 60 sejam bagi setiap IP.
- Pemilik boleh menambah atau memadam kod di `/pemilik` apabila penyokong terlupa menampalnya.

## Sandaran harian

- Objek `Pemain` tidak boleh disenaraikan, jadi setiap satu menghantar salinan rekodnya ke Durable Object `Sandaran` (migrasi `v5`) paling kerap sejam sekali. Pemain lama diambil melalui papan pendahulu.
- Cron berjalan setiap jam pada minit ke-17, tetapi hanya menghantar jika 23 jam sudah berlalu sejak sandaran terakhir yang berjaya. Kegagalan dicuba semula sejam kemudian dan sebabnya dipaparkan di `/pemilik`.
- Salinan dikunci dengan kunci awam RSA dan AES-GCM (`src/bersama/sandaran.ts`). Worker tidak boleh membukanya. Rahsia `TETAPAN_SANDARAN` memegang alamat, kod tulis dan kunci awam; tanpanya tiada apa-apa dihantar.
- `server/sandaran.sql` mencipta jadual dan fungsi dalam ruang MaxGen DB pemilik. Jadual itu tidak boleh dibaca atau ditulis terus oleh sesiapa dengan kunci terbit; hanya fungsi yang menyemak kod.
- Pemilik mencipta kunci dengan `node scripts/kunci-sandaran.ts <alamat-supabase> <kunci-terbit> <ruang>`. Fail kunci disimpan dalam folder rumahnya, bukan dalam repo.
- Semak sandaran dengan `node scripts/pulih-sandaran.ts`. Pulihkan dengan `--hantar <alamat Worker>`; rekod yang masih ada pada Worker tidak ditindih.

## Deploy oleh pemilik

1. Pastikan `ALLOWED_ORIGINS` dalam `server/wrangler.jsonc` sepadan dengan origin laman Pages (tanpa sublaluan).
2. Log masuk dan deploy Worker produksi, tanpa `--env dev`:

   ```sh
   npx wrangler login
   npx wrangler deploy --config server/wrangler.jsonc
   ```

3. Semak `GET /sihat` pada URL Worker HTTPS yang diterbitkan. Di GitHub, tetapkan pemboleh ubah repositori Actions `VITE_ONLINE_URL` kepada URL tersebut. Langkah binaan Pages meneruskan nilai `vars.VITE_ONLINE_URL`; jika kosong, butang **Main bersama** tidak muncul.
4. Bina semula Pages dan semak cipta serta sertai bilik daripada dua peranti. Workflow Pages tidak deploy Worker.

## Had pelan percuma

Rujuk [Pelan 045 §8](../plans/045-seni-bina-online.md#8-bajet-pelan-percuma): bajet Durable Objects ialah 100,000 permintaan dan 13,000 GB-s sehari, ditetapkan semula pada 00:00 UTC. Sambungan WebSocket dikira satu permintaan, mesej masuk dikira 20:1 dan mesej keluar tidak dikira. Operasi gagal selepas melebihi had pelan percuma; semak [harga Cloudflare semasa](https://developers.cloudflare.com/durable-objects/platform/pricing/) sebelum deploy.
