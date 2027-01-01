# Pelan 033: simpan kemajuan dan menu yang ringkas (diluluskan pemilik, 2027-01-02)

Permintaan pemilik (2027-01-02): cara log masuk Google sekarang menyusahkan. Solo dan online sudah digabungkan, jadi tetamu perlu diberitahu cara menyelamatkan kemajuannya. Menu terlalu banyak pilihan.

## Keadaan semasa

- Tetamu boleh terus bermain. Simpanannya hanya ada dalam pelayar itu, dan permainan tidak memberitahunya semasa bermain.
- Google ialah satu butang biasa di antara sehingga sepuluh butang menu, dan muncul lagi dalam skrin Main bersama. Kod pemulihan pula berada di tempat lain.
- Log masuk pada peranti yang sudah ada permainan membuka dialog yang menyebut pemadaman dan "tidak boleh dipulihkan".
- `navigator.storage.persist()` tidak diminta.

## Langkah

1. **Main dahulu.** Tiada log masuk sebelum bermain. Tiada tetingkap Google yang muncul sendiri.
2. **Beritahu pada masa yang sesuai.** Kad "Kemajuan anda hanya ada dalam pelayar ini" dengan "Simpan dengan Google" dan "Nanti". Muncul selepas kenderaan pertama dibeli atau hari pertama tamat, yang mana dahulu, kemudian pada tahap 5 dan 10. Tidak pernah semasa menunggang atau menghantar. Paling banyak tiga kali.
3. **Kad kurier di atas menu** menggantikan butang Google: nama, tahap, dan status "Tetamu, belum disimpan" atau "Disimpan 9:41 malam". Pelawat baharu melihat "Sudah pernah main? Log masuk".
4. **Satu skrin Profil**: Google, kod pemulihan, log keluar, Permainan Baru dan padam kemajuan.
5. **Menu lima pilihan**: Main (besar), Main bersama kawan, Cabaran pendek, Papan pendahulu, Tetapan. Cara bermain, Yang baharu, Maklum balas, bahasa dan pautan undang-undang masuk ke Tetapan.
6. **Dua permainan, satu akaun.** Permainan peranti yang baru bermula (kurang tiga serahan) mengalah kepada akaun tanpa soalan. Jika kedua-duanya ada kemajuan, satu soalan sahaja, dan yang tidak dipilih disimpan sebagai sandaran 30 hari.
7. **Ganjaran sekali** selepas menyambung Google: topi khas, bukan wang, supaya ekonomi tidak berubah.
8. Minta `navigator.storage.persist()` selepas permainan pertama disimpan.

## Turutan

Selepas langkah 0 Pelan 032 (stesen) dan sebelum langkah 6 (keadaan, minyak dan bateri dalam akaun), kerana kedua-duanya mengubah simpanan akaun.

Turutan penuh yang dipersetujui: terbitkan 0.40.0, stesen (Pelan 032 langkah 0), Pelan 033, baki Pelan 032, main berulang kali seperti pemain biasa dan baiki yang ditemui, kemudian treler baharu dan pos ke media sosial pemilik. Sasaran pemilik: sebelum 11 malam pada hari yang sama.
