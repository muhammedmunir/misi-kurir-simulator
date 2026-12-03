# Sumber watak Quaternius

Semua pek Standard di bawah dicipta oleh Quaternius dan dilesenkan di bawah [CC0 1.0 Universal — Public Domain Dedication](https://creativecommons.org/publicdomain/zero/1.0/).

| GLB | [Universal Base Characters Standard](https://quaternius.com/packs/universalbasecharacters.html) | Pek animasi CC0 |
| --- | --- | --- |
| `courier.glb` | `Superhero_Male_FullBody` + `Hair_Buzzed` | UAL1, UAL2 |
| `receiver-f.glb` | `Superhero_Female_FullBody` + `Hair_Buns` | UAL1, UAL2 |
| `receiver-m.glb` | `Superhero_Male_FullBody` + `Hair_SimpleParted` | UAL1, UAL2 |

- **UAL1**: [Universal Animation Library Standard](https://quaternius.com/packs/universalanimationlibrary.html), `Unreal-Godot/UAL1_Standard.glb`.
- **UAL2**: [Universal Animation Library 2 Standard](https://quaternius.com/packs/universalanimationlibrary2.html), `Unreal-Godot/UAL2_Standard.glb`.

| Pek | Klip asal | Klip dalam GLB → nama permainan | Catatan |
| --- | --- | --- | --- |
| UAL1 | `Idle_Loop` | `Idle_Loop` → `idle` | Asli |
| UAL1 | `Walk_Loop` | `Walk_Loop` → `walk` | Tempoh ×0.58 |
| UAL1 | `Jog_Fwd_Loop` | `Jog_Fwd_Loop` → `run` | Tempoh ×1.4 |
| UAL1 + UAL2 | `Idle_Loop` + `Walk_Carry_Loop` | `Carry_Stand` → `carry` | Pengganti `IDLE_CARRY`, yang tiada dalam eksport UAL2 ini; pose bahagian atas badan pada bingkai pertama digabungkan dengan gerakan pegun kaki |
| UAL2 | `Walk_Carry_Loop` | `Walk_Carry_Loop` → `carryWalk` | Tempoh ×0.4 |
| UAL1 | `PickUp_Table` | `PickUp_Table` → `pickup` | Klip mengambil barang dari meja |
| UAL1 | `Interact` | `Interact` → `take` | Pengganti klip serah terima khusus |
| UAL1 | `Driving_Loop` | `Driving_Loop` → `drive` | Pose asas sebelum IK skuter |

Penjana: `python -I tools/convert/quaternius.py assets-src/quaternius <folder-output>`. Pakaian diwarnakan pada verteks, tanpa tekstur. Penjana mengekalkan rangka badan, memadankan indeks tulang rambut dan menggunakan putaran klip serta translasi pelvis relatif kepada pose rehat model.
