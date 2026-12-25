# 019: Pelanggaran yang ada akibat, dan penunggang boleh jatuh

Status: **diluluskan** oleh pemilik pada 2026-12-25 ("buat semuanya ... dan buat dari pelan"). Dibina selepas 0.18.0 terbit, dengan tiga cadangan di bahagian akhir sebagai keputusan.

## Permintaan pemilik

1. NPC sekarang mengelak serta-merta, seolah-olah ada kuasa luar biasa. Pemain patut boleh melanggarnya, dengan akibat pada reputasi.
2. Begitu juga apabila melanggar kenderaan lain.
3. Terlampau laju lalu terlanggar tiang lampu, kereta dan sebagainya: penunggang jatuh dan kenderaan rosak.

## Keadaan sekarang

- Pejalan kaki (`src/world/pedestrians.ts`): sebaik kenderaan pemain menghala ke arahnya pada 0.5 m/s ke atas, pejalan terus mengelak pada bingkai itu juga. Tiada masa tindak balas dan tiada semakan sentuhan.
- Kenderaan dan benda tetap (`src/components/3d/player/vehicle.ts`): laju dipotong (50% bagi benda tetap, 20% berbaki bagi kenderaan), notis "Hati-hati!", dan matlamat harian "tanpa langgar" gagal. Keadaan kenderaan, wang dan reputasi tidak berubah.
- Keadaan kenderaan (`condition` 0 hingga 100) dan servis di bengkel sudah wujud, jadi kerosakan boleh menggunakannya.

## Reka bentuk

### Asas: kuasa hentaman
Satu nombor sahaja: komponen laju yang menghala tepat ke arah benda itu. Bergesel di sisi pada 50 km/j ialah hentaman kecil; terus ke tiang pada 50 km/j ialah hentaman penuh.

| Hentaman | Basikal dan motosikal | Kereta, van, lori |
|---|---|---|
| Bawah 12 km/j | Tersentuh, tiada akibat | Tersentuh, tiada akibat |
| 12 hingga 30 km/j | Terhuyung, keadaan −3 hingga −8 | Bergegar, keadaan −3 hingga −8 |
| Atas 30 km/j | **Jatuh**, keadaan −10 hingga −25 | Berhenti mengejut, keadaan −10 hingga −25 |

Angka ialah titik mula untuk ditala semasa mencuba, bukan muktamad.

### Pejalan kaki
- Tindak balas manusia: 0.35 hingga 0.7 saat selepas bahaya dilihat, lebih cepat jika hon dibunyikan, dan laju lompatan setakat orang biasa.
- Memandu dengan wajar: mereka masih sempat mengelak. Terlalu laju, atau naik kaki lima: tidak sempat.
- Terlanggar: terhuyung atau jatuh terduduk, bangun, menepuk baju, memarahi pemain, kemudian beredar. **Tiada darah, kecederaan atau kematian**, kerana permainan ini untuk semua umur.
- Akibat: reputasi −3 dan pampasan kecil. Kali kedua pada hari yang sama −5.

### Kenderaan lain
- Kenderaan itu berhenti dengan lampu kecemasan seketika, pemandunya membunyikan hon, kemudian trafik bergerak semula.
- Akibat: reputasi −1 hingga −2, bayaran baik pulih kecil mengikut hentaman.
- Jika kenderaan NPC yang melanggar pemain, atau pemain sedang berhenti: tiada hukuman.

### Penunggang jatuh
- Kira-kira 2.5 saat: tercampak rendah, tergelincir, bangun, menegakkan kenderaan, sambung menunggang. Topi keledar kekal di kepala (kaitan yang baik dengan kedai topi).
- Parsel "mudah pecah" boleh rosak dan upahnya berkurang. Parsel biasa selamat.
- Kamera pandangan penunggang beralih ke belakang semasa jatuh supaya pemain tidak pening; "kurangkan gerakan" melangkau goncangan.

### Kenderaan rosak
- Keadaan rendah: pecutan berkurang (sudah ada), kesan calar dan asap nipis bawah 25.
- Tidak pernah mati terus. Pemain sentiasa boleh sampai ke bengkel, dan basikal permulaan boleh dibaiki murah supaya pemain baharu tidak tersekat.

### Main bersama
- Pemain tidak boleh menjatuhkan pemain lain, supaya tiada orang mengganggu dengan sengaja.
- Hentaman dan reputasi dikira pada peranti sendiri; hanya keadaan "jatuh" dihantar supaya orang lain nampak.

## Langkah

1. Fungsi hentaman dan jadual akibat, dengan ujian unit (tiada perubahan rupa).
2. Kerosakan kenderaan, reputasi, wang dan notis; had supaya satu kemalangan dikira sekali.
3. Pejalan kaki: masa tindak balas, sentuhan, terhuyung/jatuh/bangun.
4. Kenderaan NPC: berhenti, lampu kecemasan, hon.
5. Penunggang jatuh dan bangun, bagi basikal, kapcai, skuter dan motor besar, dalam kedua-dua rupa.
6. Bunyi, kesan calar, tutorial ringkas, main bersama.
7. Talaan dengan bermain sebenar: hari kerja biasa yang cermat mesti boleh tamat tanpa sebarang hukuman.

## Risiko

- Hukuman terlalu kerap menjadikan permainan menjengkelkan, terutama pada telefon. Sebab itu hentaman bawah 12 km/j percuma.
- Trafik dan pejalan kaki tidak boleh muncul atau berhenti mengejut di hadapan pemain.
- Animasi jatuh ialah bahagian paling sukar; ia langkah berasingan supaya langkah 1 hingga 4 boleh diterbitkan dahulu.

## Keputusan pemilik sebelum dibina

1. Pejalan kaki yang terlanggar hanya jatuh dan bangun semula, tanpa kecederaan (cadangan: ya).
2. Pemain membayar wang serta hilang reputasi, atau reputasi sahaja (cadangan: kedua-duanya, kecil).
3. Parsel mudah pecah boleh rosak apabila jatuh (cadangan: ya).
