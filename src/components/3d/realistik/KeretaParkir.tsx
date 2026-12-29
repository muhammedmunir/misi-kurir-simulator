import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { sunlightView } from "../Atmosphere";
import type { Placement } from "../city-blocks";
import { kotakDalamCermin } from "../pandangan-belakang";
import { TELEFON } from "../rupa";
import { PENGGANTI, gabungKereta, instansKereta, instansPlat, useModelJalan, warnaKereta } from "./armada";
import { type NamaModel, seragamKenderaan } from "./kenderaan";
import { useSediaShader } from "./sedia-shader";

/** Kereta parkir yang lebih dekat daripada jarak ini memakai geometri penuh. */
const DEKAT = TELEFON ? 11 : 24;
/** Lebih jauh daripada ini geometri ringkas digunakan. */
const SEDERHANA = TELEFON ? 24 : 42;
const JAUH = 260;

/** Kereta parkir di lot, kawasan letak kereta dan halaman gudang. */
export default function KeretaParkir({ cars }: { cars: readonly Placement[] }) {
  const sedan = useModelJalan("sedan");
  const hatchback = useModelJalan("hatchback");
  const suv = useModelJalan("suv");
  const vanKecil = useModelJalan("van-kecil");
  const van = useModelJalan("van");
  const a = useMemo(() => {
    const model: Partial<Record<NamaModel, THREE.Object3D>> = { sedan, hatchback, suv, van, "van-kecil": vanKecil };
    const s = seragamKenderaan();
    const senarai = cars.map((p) => {
      const benih = Math.abs(Math.round(p.x * 13 + p.z * 7));
      const nama = model[PENGGANTI[p.model]] ? PENGGANTI[p.model] : "van";
      return {
        nama,
        benih,
        warna: warnaKereta(nama, benih),
        // Tiada pemandu meletak kereta tepat selari dengan garisan.
        matriks: new THREE.Matrix4()
          .makeRotationY(p.rotY + (((benih % 11) - 5) / 5) * 0.022)
          .setPosition(p.x + (((benih % 7) - 3) / 3) * 0.06, 0, p.z),
        kotak: new THREE.Box3(),
        pusat: new THREE.Vector3(p.x, 0.7, p.z),
      };
    });
    const kelompok = [...new Set(senarai.map((k) => k.nama))].map((nama) => {
      const adegan = model[nama] as THREE.Object3D;
      const kereta = senarai.filter((k) => k.nama === nama);
      const tahap = ([0, 1, 2] as const).map((lod) => {
        const g = gabungKereta(nama, adegan, lod);
        const h = instansKereta(g, nama, adegan, s, kereta.length);
        if (g.boundingBox) for (const k of kereta) k.kotak.copy(g.boundingBox).applyMatrix4(k.matriks);
        if (lod < 2) g.dispose();
        return h;
      });
      return { kereta, tahap };
    });
    const plat = instansPlat(senarai.length);
    const akar = new THREE.Group();
    akar.name = "kereta-parkir";
    akar.add(plat.mesh, ...kelompok.flatMap((k) => k.tahap.map((t) => t.mesh)));
    return { akar, kelompok, plat, tanda: "" };
  }, [cars, sedan, hatchback, suv, vanKecil, van]);
  useEffect(
    () => () => {
      a.plat.buang();
      for (const { mesh } of a.kelompok.flatMap((k) => k.tahap)) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
    },
    [a],
  );
  useSediaShader(a.akar);
  const alat = useMemo(() => ({ pandang: new THREE.Frustum(), m: new THREE.Matrix4() }), []);
  useFrame(({ camera }) => {
    camera.updateMatrixWorld();
    alat.pandang.setFromProjectionMatrix(alat.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // 0 tidak dilukis, 1 dekat, 2 sederhana, 3 jauh. Penimbal hanya ditulis semula apabila pilihan berubah.
    let tanda = "";
    for (const { kereta } of a.kelompok)
      for (const k of kereta) {
        const jarak = k.pusat.distanceTo(camera.position);
        const nampak =
          jarak < JAUH &&
          (alat.pandang.intersectsBox(k.kotak) ||
            kotakDalamCermin(k.kotak) ||
            (jarak < 90 && sunlightView.intersectsBox(k.kotak)));
        tanda += nampak ? (jarak < DEKAT ? "1" : jarak < SEDERHANA ? "2" : "3") : "0";
      }
    if (tanda === a.tanda) return;
    a.tanda = tanda;
    let i = 0;
    a.plat.mesh.count = 0;
    for (const { kereta, tahap } of a.kelompok) {
      for (const t of tahap) t.mesh.count = 0;
      for (const k of kereta) {
        const pilih = tanda[i++];
        if (pilih === "0") continue;
        const { mesh, cat } = tahap[Number(pilih) - 1];
        cat.setXYZ(mesh.count, k.warna.r, k.warna.g, k.warna.b);
        mesh.setMatrixAt(mesh.count++, k.matriks);
        a.plat.tambah(k.nama, k.matriks, k.benih);
      }
      for (const { mesh, cat } of tahap) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = cat.needsUpdate = true;
      }
    }
    a.plat.kemas();
  });
  return <primitive object={a.akar} />;
}
