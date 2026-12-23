# Pelan Online: satu bandar yang sama untuk semua pemain

Status: O1 hingga O4 siap dan diuji pada cabang `r7-dunia-hidup` ([laporan](LAPORAN-ONLINE.md)); pelayan sebenar dideploy pada 2026-12-23. O5 menunggu keputusan pemilik kerana ia berbayar.

## Masalah sekarang

Lima perkara dalam [laporan R4](LAPORAN-R4.md): jam dan cuaca berbeza bagi setiap pemain, trafik berbeza, kemajuan
hilang 24 jam selepas bilik kosong, tiada cara memulihkan identiti, dan semua kenderaan percuma.

## Pecahan

Setiap langkah berdiri sendiri, dengan kontrak dan gate sendiri.

### O1: jam dan cuaca yang sama (tanpa akaun, tanpa kos)

- `welcome` membawa `now`, iaitu masa pelayan. Klien menyimpan beza jam dan mengira
  `worldMinutes = (saat pelayan) mod 1440`. Satu saat sebenar kekal satu minit permainan.
- Hujan sudah menjadi fungsi `worldMinutes` dalam mod `auto`, jadi ia sama tanpa mesej tambahan. Mod online sentiasa `auto`.
- Medan `now` ialah pilihan: klien baharu masih berfungsi dengan pelayan lama, dan sebaliknya.
- Jam dalam simpanan solo tidak disentuh oleh sesi online.
- Ujian: dua klien dengan jam peranti berbeza 10 minit menunjukkan minit permainan yang sama (beza paling banyak 1).

### O2: trafik dan orang yang sama

- Laluan setiap kereta dibina daripada jadual tetap, dan kedudukannya daripada masa pelayan. Lampu isyarat memakai masa yang sama.
- Pejalan kaki kekal tempatan buat masa ini: mereka dicipta di sekeliling setiap pemain, bukan pada laluan tetap.
- Kereta masih berhenti untuk pemain di hadapannya. Selepas laluan lapang, ia mengejar jadualnya perlahan-lahan, jadi
  perbezaan antara skrin kecil dan sementara.
- Pelayan tidak menghantar kedudukan trafik. Menghantarnya akan menghabiskan kuota 100,000 permintaan sehari.
- Ujian: dua klien, 60 saat, tanpa pemain di jalan: kedudukan setiap kereta berbeza kurang daripada 1 m.

### O3: kemajuan yang kekal

- Satu Durable Object bagi setiap pemain menyimpan watak, seragam, wang, XP, tahap dan kenderaan.
- Pemulihan melalui **kod pemulihan** yang ditunjukkan sekali dan boleh disalin. Tiada e-mel, tiada kata laluan,
  tiada data peribadi disimpan. Kod disimpan sebagai hash.
- Kenderaan online perlu dibeli. Pelayan menyemak harga dan tahap. Semua pemain bermula dengan basikal.
- Wang online dan solo kekal berasingan, kerana simpanan solo boleh diubah oleh pemain sendiri.
- Ujian: beli, keluar, padam data pelayar, pulihkan dengan kod: watak, wang dan kenderaan kembali.

### O4: bandar awam

- Butang Masuk Bandar terus memasukkan pemain ke bilik awam yang masih ada tempat. Bilik berkod untuk kawan kekal.
- Nama ditapis seperti sekarang. Tiada sembang teks, jadi tiada kandungan yang perlu dipantau.

### O5: 20 hingga 30 orang sebilik

- Memerlukan pelan Cloudflare berbayar dan ujian beban. Tidak dimulakan tanpa keputusan pemilik.

## Keputusan

Pemilik (2026-12-22) meminta semua pelan disiapkan. Claude memakai cadangan bagi perkara 1 dan 2; perkara 3 masih menunggu pemilik.

1. Kod pemulihan (cadangan), atau log masuk Google. Log masuk Google lebih mudah bagi pemain, tetapi menyimpan data
   peribadi dan memerlukan akaun pembangun Google serta notis privasi.
2. Sama ada kenderaan online perlu dibeli. Cadangan: ya.
3. Had 20 hingga 30 orang, kerana ia memerlukan bayaran bulanan.

Deploy pelayan (`wrangler deploy`) dibuat oleh Claude dengan izin pemilik (2026-12-23). O1 dan O2 boleh dibina dan diuji di komputer ini tanpa deploy.
