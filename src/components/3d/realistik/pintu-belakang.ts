/** Pintu belakang yang terbuka semasa memuat. Model kenderaan satu cengkerang, jadi bukaannya dilapik di belakang. */
import * as THREE from "three";
import { DATA } from "./kenderaan";

interface Bukaan {
  /** Tepi atas dan bawah bukaan (y, z) pada permukaan belakang. */
  atas: [number, number];
  bawah: [number, number];
  lebar: number;
  /** `daun`: dua pintu ke sisi. `angkat`: satu pintu berengsel di atas. */
  jenis: "daun" | "angkat";
}

const BUKAAN: Record<string, Bukaan> = {
  van: { atas: [1.78, -2.36], bawah: [0.62, -2.42], lebar: 1.36, jenis: "daun" },
  hatchback: { atas: [1.32, -1.62], bawah: [0.72, -2.0], lebar: 1.04, jenis: "angkat" },
  sedan: { atas: [0.98, -1.62], bawah: [0.8, -2.24], lebar: 1.1, jenis: "angkat" },
};

export function buatPintuBelakang(nama: string): THREE.Group | null {
  const b = BUKAAN[nama];
  if (!b) return null;
  const g = new THREE.Group();
  g.name = "pintu-belakang";
  const [ya, za] = b.atas;
  const [yb, zb] = b.bawah;
  const tinggi = Math.hypot(ya - yb, za - zb);
  const condong = Math.atan2(za - zb, ya - yb);
  const cat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(...(DATA[nama as keyof typeof DATA].cat as [number, number, number])),
    roughness: 0.35,
    metalness: 0.1,
  });
  const gelap = new THREE.MeshStandardMaterial({ color: "#101315", roughness: 0.95 });
  const kaca = new THREE.MeshStandardMaterial({ color: "#1a2226", roughness: 0.15 });
  const bukaan = new THREE.Group();
  bukaan.position.set(0, (ya + yb) / 2, (za + zb) / 2 - 0.015);
  bukaan.rotation.x = condong;
  bukaan.add(new THREE.Mesh(new THREE.BoxGeometry(b.lebar, tinggi, 0.02), gelap));
  const daun = (lebar: number, t: number) => {
    const d = new THREE.Group();
    const panel = new THREE.Mesh(new THREE.BoxGeometry(lebar, t, 0.045), cat);
    const tingkap = new THREE.Mesh(new THREE.BoxGeometry(lebar * 0.72, t * 0.34, 0.052), kaca);
    tingkap.position.y = t * 0.24;
    d.add(panel, tingkap);
    return d;
  };
  if (b.jenis === "daun")
    for (const s of [-1, 1]) {
      const engsel = new THREE.Group();
      engsel.position.x = (s * b.lebar) / 2;
      engsel.rotation.y = s * 1.75;
      const d = daun(b.lebar / 2, tinggi);
      d.position.x = (-s * b.lebar) / 4;
      engsel.add(d);
      bukaan.add(engsel);
    }
  else {
    const engsel = new THREE.Group();
    engsel.position.y = tinggi / 2;
    engsel.rotation.x = 1.45 - condong;
    const d = daun(b.lebar, tinggi);
    d.position.y = -tinggi / 2;
    engsel.add(d);
    bukaan.add(engsel);
  }
  g.add(bukaan);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
  });
  return g;
}

export function buangKumpulan(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    (m.material as THREE.Material | undefined)?.dispose();
  });
}
