# R7: dunia hidup, malam dan cuaca

Status: siap, menunggu semakan pemilik ([laporan](LAPORAN-R7.md)) · Pelaksana: Claude · Cabang: `r7-dunia-hidup` dari `r6-industri` · Semakan: pemilik

Asal: `R2-dunia-sebenar.md` bahagian R7, dan kata pemilik "watak, dunia, npc masih kaku".

## Sudah ada sebelum R7

Lampu jalan, papan bercahaya, bilik di sebalik tingkap, lampu kenderaan pada jalan basah, lopak, jalan basah selepas hujan, asap gerai, bendera dan pokok mengikut angin, burung, orang yang berbual, duduk dan melihat telefon.

## Yang dibina

| # | Perkara | Cara |
|---|---|---|
| 1 | Orang berpayung semasa hujan | Payung digenggam pada tulang tangan. Lengan dinaikkan dengan IK sedia ada. Payung dibuka dan ditutup, bukan muncul tiba-tiba. Sebahagian orang berlari anak ke destinasi |
| 2 | Titisan pada lopak dan jalan | Riak dalam shader jalan sedia ada, hanya di tempat basah. Percikan kecil di sekitar pemain |
| 3 | Pelanggan di gerai, kafe dan kedai | Orang duduk di kerusi yang sudah dilukis dan berdiri di kaunter. Penjual di belakang kaunter |
| 4 | Kucing dan ayam | Beberapa ekor di kaki lima dan laman, lari apabila pemain dekat |
| 5 | Daun gugur | Daun jatuh dari pokok berhampiran mengikut angin |
| 6 | Penanda alamat dan panah navigasi | Semak semula supaya sepadan dengan UI baharu |
| 7 | Bunyi mengikut permukaan | Tapak kaki di jalan, rumput, simen dan air. Hujan pada bumbung |

## Had

- Hanya lukisan. Kedudukan orang dalam permainan, pelanggar, ekonomi, simpanan dan online tidak berubah. Rupa lama tidak berubah.
- Tiada shader baharu dipautkan semasa bermain. Semua disediakan di belakang tirai.
- Tiada muat turun aset baharu. Jika perlu, minta izin pemilik dahulu dengan nama fail, sumber dan saiz.

## Kriteria siap

1. Kontrak `src/__contract__/R7-dunia-hidup.test.ts` lulus. Ujian lama lulus tanpa diubah dalam rupa lama.
2. Hujan siang, hujan malam, senja dan pagi dirakam dan dibaiki sekurang-kurangnya tiga pusingan.
3. FPS tidak lebih rendah daripada R6 pada kedua-dua GPU, diukur berselang-seli. Hujan mula tidak menyentak.
4. Tiada shader lewat (`pautan.mjs` = 0).
5. Gate penuh.
