# Pelan 057c: naik kenderaan, kilang dan sisa chibi

**Status: GATE SELESAI DENGAN HAD** · Urutan: A → B → C → D → gate · Pelaksana: Codex · Semakan: Claude · Cabang: `codex/057c-kemasan` dari `codex/057b-realisme`

Pemilik (2026-12-21) selepas 057b: cara naik kenderaan masih pelik, kilang di hujung masih kotak, dan masih ada watak chibi.

Syarat 057b kekal: PANDUAN-GAYA, aset dijana kod tanpa muat turun, bajet draw call (pixel-7 ≤ 80, desktop ≤ 110), masa bingkai ≤ +10% berbanding `df42a3c`, tiada ujian telefon fizikal.

## A: naik dan turun kenderaan

Punca yang ditemui perancang:

- `src/components/3d/player/transition.ts` (`stepTransition`) menggerakkan seluruh badan dengan `lerpVectors` dari sisi ke tempat duduk. Badan meluncur, bukan dibawa oleh langkah kaki. Dalam `pasangan/gen-2-matic-naik-*.jpg`, pandangan depan menunjukkan watak mencangkung di udara di sebelah motor.
- Kontrak 031 mengehadkan tempoh kepada 0.9 s. Perancang sudah menaikkan had kepada 2.2 s.

Kerja: ganti lerp dengan koreografi berfasa. Setiap fasa menetapkan kaki yang menapak, sasaran tangan dan laluan pelvis. Pelvis bergerak kerana kaki tumpuan menolak badan.

Dua roda, 1.4–1.8 s:

1. Berjalan ke sisi dengan klip jalan sebenar, kemudian berhenti dan menghadap motor.
2. Tangan memegang hendal. Berat beralih ke kaki tumpuan yang rata di tanah.
3. Kaki sebelah lagi dihayun melepasi pelana; badan condong ke hadapan sebagai imbangan. Skuter dengan lantai rata: kaki melangkah melalui ruang depan.
4. Pelvis turun ke pelana, kaki kedua menapak di tanah, kemudian naik ke pemijak apabila bergerak.

Kabin, 1.8–2.2 s:

1. Tangan mencapai pemegang pintu sebelum pintu mula terbuka.
2. Kaki dalam masuk dahulu, punggung duduk, kepala tunduk di bawah bumbung, kaki kedua ditarik masuk.
3. Tangan menarik pintu tertutup, kemudian ke stereng. Lori: naik melalui anak tangga dengan tangan pada pemegang.

Turun ialah koreografi tersendiri, bukan rakaman songsang yang nampak terbalik.

Ujian (30 Hz dan 60 Hz):

- Kaki tumpuan bergelincir ≤ 2 cm. Sekurang-kurangnya satu kaki menapak, atau pelvis disokong tempat duduk, pada setiap sampel.
- Tapak kaki tidak terapung semasa fasa tumpuan (≤ 2 cm dari tanah, pemijak atau lantai kabin).
- Pintu tidak bergerak sebelum tangan berada ≤ 5 cm dari pemegangnya.
- Tiada bucu badan menembusi badan kenderaan.
- Had 10 cm antara bingkai pada pelvis kekal; buku lali diukur sebagai kelajuan (≤ 6 m/s), bukan jarak antara bingkai.

## B: kilang

`src/components/3d/WorldEdges.tsx` melukis tiga kilang sebagai satu `box(20, 7, 12)` dengan bumbung leper dan pintu. Pelan 055 dan 057b tidak menyebut kilang, jadi ia tertinggal.

- Tiga kilang berlainan bentuk: papan (bumbung gigi gergaji, susunan kayu), gudang sejuk (panel berpenebat, unit penyejuk, dok berpelindung), tekstil (bumbung berjongkong, tingkap jalur, menara tangki).
- Dinding zink beralun, bumbung cerun dengan cucur dan talang air, tingkap, pintu pejabat, papan nama, lampu, paip, pengudara bumbung, dok berperingkat dengan bampar getah.
- Halaman: tanda jalan, palet, tong, pondok pengawal, pagar yang munasabah.
- Sama kualiti dari semua sisi yang boleh dilihat. Jejak pelanggar `FACTORY_BODY`, petak parkir dan titik punggah tidak berubah.

## C: sisa chibi

- `src/components/3d/FactoryWorkers.tsx:18` menetapkan `characterSet="mini"`. Tukar kepada set realistik dengan pakaian pekerja (vest, topi keselamatan) dan klip rehat hidup. Kemas kini `FactoryWorkers.test.tsx`.
- Periksa semua `CharacterGLB`, instans pejalan kaki, pemain online, penerima, skrin pilih watak dan pekerja gudang. Set mini hanya boleh muncul melalui `?watak=mini`.
- Ujian regresi: pada tetapan lalai, tiada permintaan rangkaian ke `mini-characters` atau `quaternius` selepas mengunjungi semua zon dan ketiga-tiga kilang dengan lori dan palet.
- Jika realistik gagal dimuat, sandaran tidak boleh chibi secara senyap; laporkan apa yang berlaku sekarang.

## D: inventori seluruh dunia

Supaya tiada lagi benda yang tertinggal, senaraikan **setiap** objek yang boleh dilihat dalam `plans/AUDIT-057c.md`: nama, fail:baris, asal geometri (kod, Kenney, kotak), gambar pada jarak 5–10 m dari kamera permainan, dan penilaian (baik / perlu dibaiki). Liputi setiap zon, gudang, pam, cas, kawasan industri, tepi dunia, latar kaki langit, gerai dan perabot jalan. Baiki semua yang masih kotak atau bergaya mainan. Nyatakan yang tidak dibaiki dan sebabnya.

## Gate dan bukti

- Gate penuh seperti 057b.
- Video atau GIF **dari permainan sebenar dan kamera permainan** pada kelajuan biasa bagi naik dan turun: basikal, skuter, kapcai, motor sport, kereta, van, lori. Tambah helaian besar (watak sekurang-kurangnya 400 px tinggi) untuk menyemak kaki dan tangan.
- Lulus angka tidak mencukupi. Tonton setiap rakaman dan tulis apa yang masih nampak pelik.
- Bukti dalam `.playwright-mcp/codex/057c/`, laporan `plans/LAPORAN-057c.md`.

## Keadaan semasa

- codex/057c-kemasan - 057c Gate selesai dengan had pada kod 2abdf09. 1308 unit lulus dua kali, desktop 110, Pixel 95, Pages 2 dan online tempatan 11 lulus. Median desktop -0.31%, Pixel +3.79% berbanding df42a3c. Knip kod 1 kekal. [Laporan](LAPORAN-057c.md) dan [audit](AUDIT-057c.md) merangkumi batas ukuran serta semakan 14 GIF. Menunggu semakan pemilik.

- codex/057c-kemasan - 057c Gate 2 hadkan bukaan pintu pada bawah bumbung - Rakaman pertukaran model mengesahkan panel van dan lori tidak lagi menutup pintu. Had ketinggian shader kini mengikut setiap bumbung. Pages 2/2, online tempatan 11/11. Ralat pelayar awal dalam SERAHAN. Ulang gate tanpa perubahan sumber.

- codex/057c-kemasan - 057c Gate 1 ikat bahan pintu kepada model aktif dan lengkapkan bukti online - Rakaman tukar kereta ke van dan lori menunjukkan panel lama menutupi ambang. Pasang semula PlayerCar mengikut ID. Masa bingkai sebelum pembetulan ini 381.93 dan 171.11 ms. Unit 1308 lulus dua kali selepas timeout RPC awal. Semakan pelayar sedang berjalan, ulang unit dan rakaman kabin selepasnya.

- codex/057c-kemasan - 057c D audit dunia dan kemaskan bangunan, kenderaan serta muatan - AUDIT-057c.md menyenaraikan 1535 penempatan dan objek komponen. 308 ujian terpilih lulus sebelum sentuhan akhir. Semakan visual mendedahkan lengan terlindung dan langkah skuter tinggi. Baiki arah siku dan ruang lantai, ulang ukuran 30 dan 60 Hz. Gate penuh menyusul.

- codex/057c-kemasan - 057c C asingkan Mini dan jana pekerja dok realistik - 31 unit, tsc, regresi rangkaian semua zon dan tiga kilang dengan 2 palet, online desktop dan Pixel serta simulasi HEAD 404 lulus. Aset gagal kini cuba GET Realistik, ralat GLB dipaparkan. Penunggang online jauh berpose tetap. D seterusnya.

- codex/057c-kemasan - 057c B bina kilang papan, gudang sejuk dan kilang tekstil - 203 ujian, tsc dan Biome lulus. Satu mesh setiap kilang, atlas 512 x 256. 24 gambar asal dan 24 selepas, semakan awal menemukan lampu malap. Tambah cahaya pada lampu dan papan nama serta pintu servis. C seterusnya.

- codex/057c-kemasan - 057c A koreografi kaki, pelvis, genggaman dan pintu - Dari 3413411. 1302 ujian asal, 36 ujian khusus dan tsc lulus. 11 model, 30/60 Hz, maksimum 9.82 cm pelvis, 5.17 m/s buku lali, gelincir 1.78 cm. Ruang dalaman terpilih sahaja. Lihat metrics.txt. B seterusnya.
