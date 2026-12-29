import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Placement } from "../city-blocks";
import { TELEFON } from "../rupa";
import { instansKereta, useModelJalan } from "./armada";
import { DATA, type NamaModel, bahagian, seragamKenderaan } from "./kenderaan";
import { ringkas } from "./ringkas";
import { useSediaShader } from "./sedia-shader";

const DEKAT = TELEFON ? 13 : 26;
const JAUH = 110;
/** Motosikal condong pada tongkat sisi. */
const CONDONG = 0.13;
const WARNA = ["#1b1d1f", "#8c1c1f", "#24407a", "#c9cbc8", "#3c4347", "#7d1f2b", "#1f5a52"].map(
  (w) => new THREE.Color(w),
);
/** Petak gelap dan petak rim dalam tekstur asal, supaya roda tidak memerlukan bahan atau shader sendiri. */
const PETAK: Record<string, { getah: [number, number]; rim: [number, number] }> = {
  "gen-2-matic": { getah: [0.9238, 0.7441], rim: [0.9238, 0.7441] },
  "motor-150": { getah: [0.2519, 0.5449], rim: [0.5683, 0.8378] },
};

/** Salin geometri dengan jenis atribut yang sama dengan contohnya, kerana cantuman menuntut jenis yang seragam. */
function samakan(g: THREE.BufferGeometry, contoh: THREE.BufferGeometry, [u, v]: [number, number]) {
  const h = new THREE.BufferGeometry();
  const n = g.attributes.position.count;
  for (const [nama, a] of Object.entries(contoh.attributes)) {
    const J = a.array.constructor as new (n: number) => THREE.TypedArray;
    const baru = new THREE.BufferAttribute(new J(n * a.itemSize), a.itemSize, a.normalized);
    const asal = g.attributes[nama];
    for (let i = 0; i < n; i++)
      if (nama === "uv") baru.setXY(i, u, v);
      else baru.setXYZ(i, asal.getX(i), asal.getY(i), asal.getZ(i));
    h.setAttribute(nama, baru);
  }
  h.setIndex(Array.from(g.index?.array ?? Array.from({ length: n }, (_, i) => i)));
  return h;
}

/** Roda ringkas: tayar bulat, bibir rim dan enam jejari. */
function roda(nama: string, badan: THREE.BufferGeometry, w: { r: number; y: number; z: number; l?: number }) {
  const { getah, rim } = PETAK[nama];
  const tebal = Math.max(0.045, w.l ?? 0.05);
  const pada = (g: THREE.BufferGeometry, uv: [number, number]) => {
    const h = samakan(g.rotateY(Math.PI / 2).translate(0, w.y, w.z), badan, uv);
    g.dispose();
    return h;
  };
  const jejari = Array.from({ length: 3 }, (_, i) =>
    pada(new THREE.BoxGeometry((w.r - tebal) * 1.9, 0.03, 0.03).rotateZ((i / 3) * Math.PI), rim),
  );
  return [
    pada(new THREE.TorusGeometry(w.r - tebal, tebal, 8, 24), getah),
    pada(new THREE.TorusGeometry(w.r - tebal * 2, tebal * 0.35, 5, 20), rim),
    pada(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10).rotateX(Math.PI / 2), rim),
    ...jejari,
  ];
}

function gabungMotor(nama: NamaModel, adegan: THREE.Object3D) {
  const g = bahagian(adegan, nama);
  const badan = g["badan~1"];
  const tambahan = DATA[nama].roda.flatMap((w) => roda(nama, badan, w));
  const satu = mergeGeometries([badan, g["stereng~1"], ...tambahan]);
  if (!satu) throw new Error(`Geometri ${nama} tidak dapat digabungkan`);
  for (const x of tambahan) x.dispose();
  satu.computeBoundingBox();
  return satu;
}

/** Deretan motosikal di hadapan kedai: dua model, dua tahap butiran. */
export default function MotorParkir({ motor }: { motor: readonly Placement[] }) {
  const matic = useModelJalan("gen-2-matic");
  const kasar = useModelJalan("motor-150");
  const a = useMemo(() => {
    const s = seragamKenderaan();
    const senarai = motor.map((p) => {
      const benih = Math.abs(Math.round(p.x * 13 + p.z * 29));
      return {
        nama: (benih % 3 ? "gen-2-matic" : "motor-150") as NamaModel,
        warna: WARNA[benih % WARNA.length],
        matriks: new THREE.Matrix4()
          .makeRotationY(p.rotY + (((benih % 9) - 4) / 4) * 0.07)
          .multiply(new THREE.Matrix4().makeRotationZ(CONDONG))
          .setPosition(p.x, 0.02, p.z),
        pusat: new THREE.Vector3(p.x, 0.6, p.z),
      };
    });
    const kelompok = (["gen-2-matic", "motor-150"] as const).map((nama) => {
      const adegan = nama === "motor-150" ? kasar : matic;
      const milik = senarai.filter((m) => m.nama === nama);
      const dekat = gabungMotor(nama, adegan);
      const tahap = [TELEFON ? ringkas(dekat, 0.022, 16) : dekat, ringkas(dekat, 0.055, 16)].map((g) =>
        instansKereta(g, nama, adegan, s, milik.length),
      );
      dekat.dispose();
      return { milik, tahap };
    });
    const akar = new THREE.Group();
    akar.name = "motor-parkir";
    akar.add(...kelompok.flatMap((k) => k.tahap.map((t) => t.mesh)));
    return { akar, kelompok, tanda: "" };
  }, [motor, matic, kasar]);
  useEffect(
    () => () => {
      for (const { mesh } of a.kelompok.flatMap((k) => k.tahap)) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
    },
    [a],
  );
  useSediaShader(a.akar);
  const alat = useMemo(
    () => ({ pandang: new THREE.Frustum(), m: new THREE.Matrix4(), bola: new THREE.Sphere(new THREE.Vector3(), 3) }),
    [],
  );
  useFrame(({ camera }) => {
    camera.updateMatrixWorld();
    alat.pandang.setFromProjectionMatrix(alat.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let tanda = "";
    for (const { milik } of a.kelompok)
      for (const m of milik) {
        const jarak = m.pusat.distanceTo(camera.position);
        alat.bola.center.copy(m.pusat);
        tanda += jarak < JAUH && alat.pandang.intersectsSphere(alat.bola) ? (jarak < DEKAT ? "1" : "2") : "0";
      }
    if (tanda === a.tanda) return;
    a.tanda = tanda;
    let i = 0;
    for (const { milik, tahap } of a.kelompok) {
      for (const t of tahap) t.mesh.count = 0;
      for (const m of milik) {
        const pilih = tanda[i++];
        if (pilih === "0") continue;
        const { mesh, cat } = tahap[Number(pilih) - 1];
        cat.setXYZ(mesh.count, m.warna.r, m.warna.g, m.warna.b);
        mesh.setMatrixAt(mesh.count++, m.matriks);
      }
      for (const { mesh, cat } of tahap) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = cat.needsUpdate = true;
      }
    }
  });
  return <primitive object={a.akar} />;
}
