// Simulasi IK kaki Mini terhadap pedal basikal Mini (Pelan 041d): replikasi
// poseRider + solveTwoBoneIK pada angka sebenar, untuk mengesahkan jarak
// hip→pedal ≤ jangkauan dan mengesan sebarang faktor lain (putaran berganda,
// urutan transform) sebelum e2e dijalankan semula.
//   node tools/measure-mini-pedal-ik.mjs
import { Euler, Matrix4, Quaternion, Vector3 } from "three";

const REACH = 0.3181; // pinggul→lutut 0.1551 + lutut→kasut 0.1631 (ukur GLB)
const U = 0.1551;
const L = 0.1631;
const SEAT_Y = 0.31;
const SEAT_Z = -0.16;
const CRANK = { y: 0.13, z: -0.16 };
const ARM = 0.07;
const HIP_Y = SEAT_Y + 0.065; // poseRider: seatYFor + 0.065
const POLE = new Vector3(0.24, 0.85, 0.75);

// bicyclePedal: kedudukan relatif ke asalan engkol (kumpulan tidak berputar).
const pedalRel = (side, c) => new Vector3(side * 0.15 * 0.7, side * ARM * Math.sin(c), CRANK.z + side * ARM * Math.cos(c));

// Replikasi solveTwoBoneIK: start=pinggul, joint=lutut (di antara, sebaris),
// end=tip. Pulangkan jarak tip→sasaran sebenar.
function ikGap(start, target) {
  const axis = target.clone().sub(start);
  const dist = axis.length();
  axis.normalize();
  const reach = Math.min(dist, U + L);
  const bend = POLE.clone().sub(start).addScaledVector(axis, -POLE.clone().sub(start).dot(axis)).normalize();
  const along = (U * U - L * L + reach * reach) / (2 * reach);
  const height = Math.sqrt(Math.max(0, U * U - along * along));
  const joint = start.clone().addScaledVector(axis, along).addScaledVector(bend, height);
  const tip = start.clone().addScaledVector(axis, reach);
  // aimBone kedua: lutut→tip diarahkan ke tip sasaran (tepat pada jarak penuh).
  return Math.max(0, dist - (U + L));
}

let worst = 0;
let worstInfo = null;
for (let i = 0; i < 720; i++) {
  const c = (i * Math.PI) / 360;
  for (const side of [1, -1]) {
    const start = new Vector3(0, HIP_Y, SEAT_Z);
    const target = pedalRel(side, c).add(new Vector3(side * 0.035, 0.027, 0));
    const gap = ikGap(start, target);
    if (gap > worst) {
      worst = gap;
      worstInfo = { crank: c.toFixed(3), side, target: target.toArray().map((v) => +v.toFixed(3)) };
    }
  }
}
console.log(`jangkauan ${REACH} m; gap IK terburuk ${worst.toFixed(4)} m`, JSON.stringify(worstInfo));
console.log(worst <= 0.06 ? "LULUS jangkaan e2e (≤ 0.06)" : "MASIH GAGAL");

// Semak juga: jika readPedalGap TIDAK menolak crank.y/z (dua kali putaran),
// apa yang diukur pada crank = π/3?
const c = Math.PI / 3;
const side = 1;
const trueRel = pedalRel(side, c);
const doubleRel = new Vector3(
  trueRel.x,
  trueRel.y * Math.cos(-c) - trueRel.z * Math.sin(-c),
  trueRel.y * Math.sin(-c) + trueRel.z * Math.cos(-c),
);
const target = trueRel.clone().add(new Vector3(side * 0.035, 0.027, 0));
console.log(`crank=π/3: pedal sebenar z=${trueRel.z.toFixed(3)} vs diukur (putaran dua kali) z=${doubleRel.z.toFixed(3)}; jarak tip→pedal-sebenar=${ikGap(new Vector3(0, HIP_Y, SEAT_Z), target).toFixed(4)}`);
