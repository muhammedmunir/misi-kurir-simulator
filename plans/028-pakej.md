# Pelan 028 — Pakej: bajet serah terima dan simpanan yang tahan muat semula

Pelaksana: **C9**, dari mula hingga akhir. Penyemak: Claude (sekali, pada akhir pakej). Cawangan `c9/028-pakej` (dicabang daripada master `a03b994`).

## Cara kerja pakej (sama seperti 027)

- Laksanakan item **A → B** mengikut turutan, dengan **satu commit setiap item** (mesej tanpa awalan @). Gate ringkas (tsc, biome, vitest) selepas setiap item; gate penuh sekali pada akhir.
- **Jangan berhenti** bila satu item tersekat. Catat dalam laporan (fail:baris, nilai dijangka/sebenar, apa yang dicuba), kemudian teruskan.
- **STOP hanya jika:**
  - perlu menyunting `src/__contract__/` atau `tests/contract/`;
  - risiko data atau simpanan pemain hilang;
  - perlu commit model Mixamo.
- Ujian unit biasa (di luar folder kontrak) boleh dikemas kini. Senaraikan setiap perubahan (fail:baris, lama → baharu).
- Pada titik permulaan, perancang telah menjalankan `render-budget-serah.spec.ts`:
  - ujian 1 (aliran sebenar, 3 paket rawak) lulus: desktop 57–65, Pixel 7 63–67;
  - ujian 2 gagal kerana `__mks.previewHandover` belum wujud. Itu dijangka.

## A — Bajet draw call semasa serah terima

Pakej 027 mencatat **120 draw call pada desktop** semasa panel serah terima terbuka di `zone-delivery-9` (had 110). `render-budget.spec.ts` tidak mengukur kamera serah terima.

1. **API dev** `__mks.previewHandover(zoneId)` dalam `src/dev/test-api.ts`:
   - membuka serah terima SEBENAR (panel, kamera sinematik, penerima) di alamat itu dengan paket sementara;
   - tidak mengubah wang, XP, manifest atau simpanan;
   - ditutup melalui butang **Batal** yang sedia ada, dan selepas itu keadaan kembali seperti sebelumnya;
   - hanya wujud dalam binaan dev/ujian, sama seperti API `__mks` lain.
2. **Ukur** kesemua 9 alamat pada desktop dan Pixel 7 (kontrak `tests/contract/e2e/render-budget-serah.spec.ts`, ujian 2). Senaraikan alamat yang melebihi bajet.
3. **Cari punca** bagi yang melebihi bajet melalui senarai objek yang dilukis (`renderer.info`, atau kira mesh yang kelihatan ikut nama/jenis). Contoh punca yang mungkin:
   - kamera sinematik memandang ke arah bandar/menara (lebih banyak blok dalam frustum);
   - penerima dan kurier sebagai mesh berkulit berasingan;
   - kotak/guni di tangan;
   - bayang-bayang.
4. **Kurangkan** tanpa membuang ciri yang kelihatan dan tanpa mengubah susun atur dunia. Contoh:
   - sudut kamera serah terima yang tidak memandang terus ke menara;
   - `frustumCulled` yang betul pada objek besar;
   - menggabungkan bahan kecil.
5. **Laporkan** jadual 9 alamat × 2 profil, sebelum dan selepas, serta punca yang dijumpai.

Kontrak: kedua-dua ujian dalam `render-budget-serah.spec.ts` (desktop ≤ 110, Pixel 7 ≤ 80).

## B — Simpanan tahan muat semula

**Punca (dijumpai perancang dalam `src/save/backend.ts`):** setiap `write()` memanggil `openDB()` baharu secara async sebelum membuka transaksi. Akibatnya:
1. Halaman dimuat semula semasa `openDB()` → transaksi belum bermula → simpanan hilang.
2. Dua autosave berdekatan boleh selesai tidak mengikut turutan. Simpanan LAMA boleh menimpa yang BAHARU.

Kerja:
- **Bersirikan tulisan:**
  - satu sambungan DB disimpan semula (jangan buka/tutup setiap kali);
  - tulisan dibariskan supaya yang terkini sentiasa menang;
  - tulisan yang menunggu boleh digabungkan (hanya snapshot terakhir perlu ditulis).
- **Simpan segera bila halaman disembunyikan:** pada `visibilitychange` → `hidden` dan `pagehide`, panggil `saveNow` jika permainan sedang berjalan (bukan di menu). Jangan simpan dua kali tanpa perubahan jika mudah dielakkan.
- **Format simpanan TIDAK berubah.** Tiada migrasi dan tiada medan baharu.
- **Ujian regresi biasa** (bukan kontrak). Setiap satu mesti gagal jika pembetulan diundur. Sahkan dengan mengundurkannya sekali, kemudian laporkan.
  - `src/save/backend.test.ts` (atau sedia ada): dua `write()` berturut-turut dengan pembukaan DB yang dilambatkan secara buatan → bacaan akhir = data KEDUA. Gunakan `fake-indexeddb` hanya jika sudah ada dalam `devDependencies`; jika tidak, uji lapisan baris gilir dengan backend palsu yang lambat.
  - E2E biasa (contohnya `tests/e2e/muat-semula-segera.spec.ts`, bukan dalam `tests/contract/`): selesaikan serahan, kemudian **muat semula serta-merta tanpa menunggu** → Teruskan → wang dan status paket sepadan. Ulang 5 kali dalam satu ujian (`for`), dan lulus 5/5 pada kedua-dua profil.
    - `playwright.config.ts` kini hanya mempunyai `testDir: "tests/contract/e2e"`. Luaskan supaya `tests/e2e/` turut dijalankan, contohnya `testDir: "tests"` + `testMatch: /e2e\/.*\.spec\.ts$/`. Pastikan bilangan ujian kontrak yang dijalankan tidak berkurang (laporkan bilangan sebelum/selepas).

## Gate akhir

- tsc;
- biome src/ (kod keluar 0);
- vitest (SEMUA);
- knip@6.44.1 tanpa baris baharu berbanding `a03b994` (worktree sementara di luar repo, buang selepas itu);
- playwright (semua profil, termasuk `render-budget-serah.spec.ts` dan E2E baharu B);
- bajet render.

Memori terhad: SATU pelayan dev pada satu masa; tutup selepas selesai. Pastikan fail kontrak kekal LF (`git ls-files --eol`).

## Laporan akhir

- Hash setiap commit (A, B) dan fail yang diubah.
- Keputusan gate.
- Item yang tersekat, jika ada.
- **A:** jadual 9 alamat × 2 profil (sebelum/selepas) dan punca.
- **B:** bukti setiap ujian regresi gagal tanpa pembetulan, dan keputusan E2E 5/5.
- Tangkapan serah terima di alamat yang paling teruk, sebelum/selepas: `.playwright-mcp/plan-028/serah-<zon>.png`, yang sudah anda semak sendiri.
