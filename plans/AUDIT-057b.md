# Audit 057b sebelum perubahan

Master df42a3c, Chromium SwiftShader. [Siri tempatan](../.playwright-mcp/codex/057b/audit/) mengandungi 43 siri × 13 JPEG dengan sisi, depan dan sudut susulan belakang. Studio R3F memanggil pengawal pemain, pencampur dan IK sebenar pada grid tetap. Kamera belakang menggunakan jarak dan tinggi asas CameraFollow tanpa halangan atau redaman. Input, fasa pedal, arah dan muatan dikawal. Mula merangkumi berhenti, pusing 180°. NPC ped-3 dan penerima F menggunakan klip sumber. Urutan kenderaan bermula di titik sisi. Siri dunia menggunakan kamera DEV dalam permainan pada 13:00 dan 23:00. Log cap.log, asal.txt, master.log dan skrip berada satu aras di atas audit.

## P1 Gerak

- [Jalan](../.playwright-mcp/codex/057b/audit/jalan-3.jpg), jog, lari, mula, pusing, rehat, angkat, bawa, serah. scripts/jana-watak.mjs:20–27 dan prototaip/character.js:647–681 menaikkan seluruh pelvis untuk meratakan titik terendah tanpa mengawal jarak mendatar. src/components/3d/courier-anim.ts:20–43 memberi 1.91 dan 5.50 m/s pada input penuh, 147.6 dan 226.2 langkah/min. Sasaran 100–120 dan 150–180. Pada jog 3.36 kadens cuma 138.2.
- Ukuran 501 sampel GLB Amir pada laju asal selepas normalisasi 1.75 m. Jalan 1.46 m/s, 0.777 m, 112.8/min, lantun 3.96 cm, sisi 0 cm, pelvis ±5.27°, bahu mutlak anggaran ±5.61°, lengan ±24.07°, siku 12.61–35.52°, lutut 56.63°. Lari 4.26 m/s, 1.459 m, 175.2/min, lantun 11.46 cm, sisi 0, putaran sama, lengan ±38.97°, siku 68.18–91.10°, lutut 106°. Lantun lari melebihi 10 cm, bahu kurang 6°, sisi jalan kurang 2 cm.
- Anjakan mendatar maksimum tumit/jari 10.55/19.55 cm jalan dan 25.04/8.31 cm lari berbanding 2 cm. Anggaran sokongan dari puncak hayun depan, 56% dan 32% kitaran, tumit 0–65% dan jari 22–100% fasa itu. Termasuk bahagian yang tidak mendarat tepat dalam klip lama. src/components/3d/Pedestrians.tsx:427 mengubah kadar ±15% tanpa mengubah jangkauan. Lihat npc-4.jpg dan penerima-6.jpg.

## P1 Kenderaan

- [Lori](../.playwright-mcp/codex/057b/audit/lori-kargo-naik-6.jpg). src/components/3d/player/transition.ts:159–173 menggerakkan akar ke pusat dan rider-pose.ts:190–198 menambah anjakan kabin melalui campuran berasingan dalam 29% fasa. src/vehicles/car.ts:96–108 mengabaikan jarak kabin ke depan. Anjakan maksimum pelvis pada 60 Hz dalam kedua-dua arah, hatchback 11.90 cm, van 12.21 cm, lori 23.92 cm. Had 10 cm. Pintu berayun tetapi panel hilang serta-merta dalam PlayerCar.tsx:44–47.
- [Basikal](../.playwright-mcp/codex/057b/audit/basikal-berhenti-12.jpg). rider-pose.ts:172,201–208 mengecualikan basikal daripada sokongan kaki. Tapak kiri 34.03 cm dari tanah, motor −1.27 cm. rider-ik.ts:46 menolak 3 cm lagi daripada genggaman. Jarak tapak tangan maksimum 4.48 cm bagi basikal, 1.54 cm lain, buku lali ke sasaran kurang 0.01 cm. Genggaman diukur 5.6 cm dari pergelangan. Sasaran buku lali belum membuktikan sentuhan geometri.
- Siri naik/gerak/berhenti/turun untuk basikal, kapcai-110, gen-2-matic, sport-250, e-moto-prestasi, hatchback-13, van-kargo, lori-kargo. Basikal 6.08 cm dan empat motor 6.41 cm setiap bingkai. rider-pose.ts:269–275 mengangkat lutut ke depan tanpa laluan sisi khusus.

## P2 Bentuk dan bahan

- rehat-0.jpg, serah-8.jpg, bawa-4.jpg. prototaip/character.js:35–52 membuang UV dan menggunakan pemberat linear. Jari, ibu jari dan wajah sudah ada pada baris 207–411. Pada pandangan depan kemeja rata dan bahu seperti penutup berasingan.
- hatchback-13-gerak-3.jpg dan sport-250-gerak-3.jpg. src/components/3d/car-geometry.ts:42–76 menggunakan silinder tayar dan lima jejari rata. Lengkung tayar sedia ada pada baris 81–151.
- [Enam sudut dunia](../.playwright-mcp/codex/057b/audit.jpg). Rumah ada jeriji, anjung dan pagar. Palma berdaun jarang dan lampu isyarat rata. Surau dan kedai berkongsi muka bumbung dan tiang, pintu dan kaunter rata, gelongsor tergantung. src/components/3d/neighbourhood.ts:84–143. Utamakan tiga lot ini.
- Master 363.875/178.325 ms desktop/Pixel simulasi, maksimum 69/57 panggilan antara sembilan zon dan pam. Had +10%, 110/80.
