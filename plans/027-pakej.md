# Pelan 027 — Pakej: rupa watak, larian anak, simpanan wang, bajet tunggang

Pelaksana: **C9**, dari mula hingga akhir. Penyemak: Claude (sekali, pada akhir pakej). Cawangan `c9/027-pakej` (dicabang daripada master `2cca016`).

## Cara kerja pakej (BACA DAHULU)

- Laksanakan item **A → D** mengikut turutan, dengan **satu commit setiap item** (mesej tanpa awalan @). Jalankan gate ringkas selepas setiap item (tsc, biome, vitest) dan gate penuh sekali pada akhir.
- **Jangan berhenti** bila satu item tersekat. Catat dalam laporan (fail:baris, nilai dijangka/sebenar, apa yang dicuba), kemudian teruskan ke item seterusnya.
- **STOP hanya jika:**
  - perlu menyunting `src/__contract__/` atau `tests/contract/`;
  - risiko data atau simpanan pemain hilang;
  - perlu commit model Mixamo.
- Ujian unit biasa (di luar folder kontrak) boleh dikemas kini. Senaraikan setiap perubahan (fail:baris, lama → baharu).
- Perancang telah menjalankan semua kontrak pada titik permulaan. Hanya `027-pakej.test.ts` gagal (B dan C), atas sebab yang betul.

## A — Rupa watak: tiga varian, pemilik memilih

Pemilik masih merasakan watak "pelik" dari segi rupa. Dalam 022a pemilik memilih gaya `asal`. Kini skala (025) dan gerakan (026) sudah betul, jadi bandingkan semula dalam keadaan sebenar.

Sediakan **tiga rupa** untuk model Mixamo yang SAMA:
- **Ubah bahan pada masa jalan sahaja.** Tiada fail model baharu dan tiada model yang di-commit.
- **Kurier dan penerima** kedua-duanya menggunakan rupa yang dipilih.

| Id | Nama | Isi |
|---|---|---|
| `asal` | Asal | Seperti sekarang (rujukan). |
| `padan` | Padan dunia | Tekstur dikekalkan, tetapi rupanya diselaraskan dengan pencahayaan rata Kenney: `roughness 1`, `metalness 0`, `envMapIntensity` rendah, normal map dibuang, ketepuan dan kontras tekstur dikurangkan sedikit (contohnya melalui `onBeforeCompile` atau kanvas sekali semasa muat). |
| `rata` | Rata v2 | Tekstur diganti dengan **warna purata setiap kawasan** (kulit, rambut, baju, seluar, kasut), dengan bahan Lambert/Toon dan tanpa normal map. Pilihan: garis luar hull terbalik HANYA jika draw call kekal dalam bajet (laporkan kos). |

Cara bertukar (untuk pemilik dan untuk tangkapan):
- `__mks.setCharacterLook(id)`;
- parameter URL `?rupa=asal|padan|rata`;
- tetapan sementara dalam menu Tetapan, "Rupa watak (ujian)".

Lalai = `asal` sehingga pemilik memilih.

**Tangkapan wajib** — `.playwright-mcp/plan-027/rupa-<sudut>.png`: grid 3 lajur (asal | padan | rata) dengan label.
- Sudut: `pintu` (kurier + penerima ketika serah terima), `jalan` (kurier berlari anak, pandangan sisi), `dekat` (separuh badan, 12:00), `malam` (20:30, di bawah lampu jalan).

**Laporkan** `renderInfo()` bagi setiap rupa pada adegan `alamat` (desktop dan Pixel 7).

Item A siap bila ketiga-tiga rupa boleh ditukar dan grid sudah dirakam. Pemilik memilih SELEPAS pakej. Perancang kemudian akan membuang rupa yang tidak dipilih.

## B — Larian anak tidak nampak gerak perlahan

Kini papan kekunci = 3.5 m/s, iaitu klip `run` pada 0.73×. Kakinya nampak bergerak perlahan.

- Naikkan laju papan kekunci (`JOG_MAX` dalam `courier-anim.ts`) supaya timeScale ≥ 0.85, iaitu kira-kira 4.1 m/s.
- Kekalkan semua syarat kontrak 026 (3.0–4.5 m/s, gelinciran ±5%).
- Kontrak: `027-pakej.test.ts` › B.
- Laporkan masa motor → pintu `zone-delivery-1` sebelum dan selepas.

## C — Simpanan wang berlumba selepas serahan

**Punca (dijumpai perancang):** dalam `src/store/delivery.ts`, `interact()` memanggil `set({ session })` dahulu. Autosave (`src/save/autosave.ts`) melanggan stor dan memanggil `saveNow` → `buildSave` **secara serentak**, iaitu sebelum `addMoney()` di baris berikutnya. Simpanan menyimpan wang lama. `confirmHandover()` sudah betul (kreditkan dahulu).

- Kreditkan wang dan XP sebelum `set({ session })` dalam `interact()`. Kontrak: `027-pakej.test.ts` › C.
- Tambah ujian regresi biasa (bukan kontrak), contohnya `src/save/autosave.test.ts`:
  - `startAutosave` dengan backend palsu;
  - penghantaran melalui `interact` (tanpa serah terima);
  - semak bahawa `player.money` dalam simpanan TERAKHIR = wang dalam stor.
  - Ujian ini mesti gagal jika pembetulan diundur. Sahkan dengan mengundurkannya sekali, kemudian laporkan.
- Semak juga sama ada `saveNow` yang belum selesai boleh hilang bila halaman dimuat semula sejurus selepas itu. Jika ya, laporkan sahaja; jangan ubah format simpanan.

## D — Bajet draw call semasa menunggang

Satu adegan tunggang pernah mencatat 112 draw call (had desktop 110).

- Ukur `renderInfo()` semasa menunggang untuk lima keadaan, pada desktop dan Pixel 7:
  - siang 12:00;
  - malam 20:30 dengan lampu;
  - hujan;
  - di simpang `(0, 40)`;
  - menghadap blok menara.
- Jika ada yang melebihi bajet (desktop ≤ 110, Pixel 7 ≤ 80), cari punca melalui senarai objek yang dilukis dan kurangkan.
  - Contoh punca: mesh skuter yang tidak digabungkan, kon cahaya, atau bahan berlainan untuk kanta.
  - Jangan buang ciri yang kelihatan.
- Laporkan jadual sebelum dan selepas.

## Gate akhir

- tsc;
- biome src/ (kod keluar 0);
- vitest (SEMUA);
- knip@6.44.1 tanpa baris baharu berbanding `2cca016` (worktree sementara di luar repo, buang selepas itu);
- playwright (semua profil);
- bajet render.

Memori terhad: SATU pelayan dev pada satu masa; tutup selepas selesai. Pastikan fail kontrak kekal LF (`git ls-files --eol`).

## Laporan akhir

- Hash setiap commit (A–D) dan fail yang diubah.
- Keputusan gate.
- Item yang tersekat, jika ada.
- Laluan grid rupa + `renderInfo` setiap rupa.
- Laju dan timeScale larian anak.
- Bukti ujian regresi C gagal tanpa pembetulan.
- Jadual draw call tunggang.
- Semak sendiri setiap PNG sebelum melapor.
