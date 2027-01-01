import * as THREE from "three";

let geometri: THREE.BufferGeometry | undefined;
/** Sepana ring: gelang di asalan, batang sepanjang +y dan rahang terbuka di hujung. */
export function geometriSepana(): THREE.BufferGeometry {
  if (geometri) return geometri;
  const s = new THREE.Shape();
  s.moveTo(-0.009, 0.015);
  s.lineTo(-0.007, 0.19);
  s.lineTo(-0.021, 0.208);
  s.lineTo(-0.019, 0.236);
  s.lineTo(-0.008, 0.238);
  s.lineTo(-0.007, 0.216);
  s.lineTo(0.007, 0.216);
  s.lineTo(0.008, 0.238);
  s.lineTo(0.019, 0.236);
  s.lineTo(0.021, 0.208);
  s.lineTo(0.007, 0.19);
  s.lineTo(0.009, 0.015);
  s.absarc(0, 0, 0.0185, 0.95, Math.PI - 0.95, true);
  const lubang = new THREE.Path();
  lubang.absarc(0, 0, 0.01, 0, Math.PI * 2, true);
  s.holes.push(lubang);
  geometri = new THREE.ExtrudeGeometry(s, {
    depth: 0.008,
    bevelEnabled: true,
    bevelSize: 0.0015,
    bevelThickness: 0.0015,
    bevelSegments: 1,
    curveSegments: 10,
  }).translate(0, 0, -0.004);
  return geometri;
}
