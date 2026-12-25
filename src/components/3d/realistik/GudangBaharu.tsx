import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { containing, occluders } from "../camera-collision";
import { tambahPelanggar } from "../player/colliders";
import { playerState } from "../player/world-state";
import { type Tahap, bahanBangunan, meshBangunan } from "./bangunan/bahan-bangunan";
import { NAIK_BUMBUNG, TINGGI_DINDING, binaGudang } from "./bangunan/gudang";
import { buatPapan } from "./bangunan/papan-nama";
import { useSediaShader } from "./sedia-shader";

const { center, width, depth } = WAREHOUSE;
const JAUH_ISI = 70;
const RUANG = 1.3;
type Kotak = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };
const lapang = (k: Kotak): Kotak => ({
  minX: k.minX - RUANG,
  maxX: k.maxX + RUANG,
  minY: k.minY,
  maxY: k.maxY + RUANG,
  minZ: k.minZ - RUANG,
  maxZ: k.maxZ + RUANG,
});

/** Palet penuh di dinding sisi, seperti yang dilukis oleh `binaGudang()`. */
const PALET = [-1, 1].flatMap((s) =>
  [-4.9, -2.6].map((z) => ({
    minX: center.x + s * 9.05 - 0.45,
    maxX: center.x + s * 9.05 + 0.45,
    minZ: center.z + z - 0.55,
    maxZ: center.z + z + 0.55,
  })),
);

/** Gudang rupa baharu: dinding di antara kamera dan pemain memudar satu demi satu, seperti rupa asas. */
export default function GudangBaharu() {
  const a = useMemo(() => {
    tambahPelanggar(PALET);
    const { bahan, pudar, isi, sedia, buang } = bahanBangunan();
    const akar = new THREE.Group();
    akar.name = "gudang";
    akar.position.set(center.x, 0, center.z);
    const bahagian = Object.entries(binaGudang()).map(([nama, geometri]) => {
      const t: Tahap = meshBangunan(geometri, nama === "isi" ? isi : bahan, 1);
      t.mesh.name = `gudang-${nama}`;
      t.mesh.count = 1;
      t.mesh.setMatrixAt(0, new THREE.Matrix4());
      t.mesh.computeBoundingSphere();
      new THREE.Color("#8ea3a6").toArray(geometri.attributes.catDinding.array as Float32Array);
      new THREE.Color("#a5542a").toArray(geometri.attributes.catAksen.array as Float32Array);
      akar.add(t.mesh);
      const kotak = (geometri.boundingBox ?? new THREE.Box3()).clone();
      return {
        nama,
        ...t,
        kotak: {
          minX: kotak.min.x,
          maxX: kotak.max.x,
          minY: kotak.min.y,
          maxY: kotak.max.y,
          minZ: kotak.min.z,
          maxZ: kotak.max.z,
        },
      };
    });
    const papan = buatPapan("PUSAT POS KURIER", 8, 0.95, ["#f59e0b", "#1d2326"]);
    papan.mesh.position.set(0, TINGGI_DINDING + 0.62, -depth / 2 - 0.3);
    papan.mesh.rotation.y = Math.PI;
    akar.add(papan.mesh);
    return {
      akar,
      bahagian,
      bahan,
      pudar,
      sedia,
      buang() {
        papan.buang();
        for (const b of bahagian) b.mesh.geometry.dispose();
        buang();
      },
    };
  }, []);
  useEffect(() => () => a.buang(), [a]);
  useSediaShader(a.akar);
  const alat = useMemo(() => ({ cam: new THREE.Vector3(), mata: new THREE.Vector3() }), []);
  useFrame(({ camera }) => {
    const p = playerState.getCameraPosition();
    const cam = alat.cam.copy(camera.position).sub(a.akar.position);
    const mata = alat.mata.set(p.x - center.x, p.y + 1, p.z - center.z);
    const diDalam = Math.abs(cam.x) < width / 2 && Math.abs(cam.z) < depth / 2 && cam.y < TINGGI_DINDING + NAIK_BUMBUNG;
    // Kamera di dalam sedangkan pemain di belakang gudang: seluruh gudang disorok, seperti bangunan lain.
    const terkurung = diDalam && (Math.abs(mata.x) > width / 2 || Math.abs(mata.z) > depth / 2);
    const jauh = Math.hypot(cam.x, cam.z) > JAUH_ISI;
    // Kamera pemandu: gelendong pintu dan paip yang hampir menyentuh kanta disorok, bukan dilukis sebesar skrin.
    const tinggi = cam.y > 3.2;
    const dekatBumbung = tinggi && cam.y < 8 && Math.abs(cam.x) < width / 2 + 2 && Math.abs(cam.z) < depth / 2 + 4;
    for (const { nama, mesh, keadaan, kotak } of a.bahagian) {
      if (nama === "isi") {
        mesh.visible = !jauh && !terkurung;
        continue;
      }
      if (nama === "kekuda" || (nama === "pintu" && dekatBumbung)) {
        mesh.visible = !jauh && !terkurung && !dekatBumbung;
        continue;
      }
      const bumbung = nama === "bumbung";
      mesh.visible =
        !terkurung &&
        (bumbung
          ? !diDalam || cam.y < TINGGI_DINDING - 0.3
          : containing(cam, [tinggi ? lapang(kotak) : kotak]).length === 0);
      // Pintu sentiasa terbuka, jadi tiang dan bingkainya tidak pernah menghalang; bumbung hanya dari atas.
      const menghalang =
        nama !== "pintu" && !(bumbung && cam.y < TINGGI_DINDING) && occluders(mata, cam, [kotak]).length;
      const pudar = a.sedia.pudar && menghalang ? 1 : 0;
      if (keadaan.getX(0) === pudar) continue;
      keadaan.setX(0, pudar);
      mesh.material = pudar ? a.pudar : a.bahan;
      keadaan.needsUpdate = true;
    }
  });
  return <primitive object={a.akar} />;
}
