import { useGameStateStore } from "@/store/gamestate";
/**
 * Pantulan sebenar dalam cermin sisi, dalam pandangan penunggang sahaja. Jalan di belakang dilukis kecil di penjuru
 * skrin sebelum gambar utama, disalin ke satu tekstur, kemudian dikongsi oleh kedua-dua cermin. Melukis terus pada
 * skrin menggunakan semula shader sedia ada; sasaran berasingan memaksa setiap shader disusun sekali lagi.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  FramebufferTexture,
  type Group,
  LinearFilter,
  MeshBasicMaterial,
  PerspectiveCamera,
  Shape,
  ShapeGeometry,
  Vector4,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CAT_MOTOR } from "./ScooterGLB";
import { cabin } from "./driving";
import type { CerminRingan, Kelengkapan } from "./kelengkapan-ringan";
import { buatKokpitRingan, buatPapanRingan } from "./kokpit-ringan";
import { aturPandanganBelakang, letakKameraBelakang, pandanganBelakang } from "./pandangan-belakang";
import { playerCarFit } from "./player-car-fit";
import { penunggang } from "./player/kamera-penunggang";
import { playerMutable } from "./player/state";
import { RIDER_STEER_ANGLE } from "./rider-ik";

const LEBAR = 256;
const TINGGI = 98;
/** Bahagian gambar belakang yang dilihat dalam setiap cermin; tengahnya kelihatan dalam kedua-duanya. */
const HIRIS = 0.6;
/** Jauh pandangan cermin (m); lebih jauh daripada ini benda terlalu kecil untuk dilihat di dalamnya. */
const JAUH = 90;

/** Dua kaca dalam satu geometri. Kaca kiri memaparkan belah kiri jalan, terbalik seperti cermin sebenar. */
export function kacaCermin({ titik: [x, y, z], lebar, tinggi, paling }: CerminRingan) {
  const bentuk = new Shape().absellipse(0, 0, lebar, tinggi, 0, Math.PI * 2);
  const kaca = [1, -1].map((sisi) => {
    const g = new ShapeGeometry(bentuk, 14);
    const { position, uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) {
      const u = position.getX(i) / lebar / 2 + 0.5;
      uv.setXY(i, (sisi > 0 ? 1 : HIRIS) - HIRIS * u, position.getY(i) / tinggi / 2 + 0.5);
    }
    return g
      .translate(0, 0, 0.0245)
      .rotateY(Math.PI + sisi * paling)
      .translate(sisi * x, y, z);
  });
  const satu = mergeGeometries(kaca);
  for (const g of kaca) g.dispose();
  return satu;
}

export function CerminKenderaan({ alat: { cermin, papan, paksiZ = 0, belakang, aras } }: { alat: Kelengkapan }) {
  const kumpulan = useRef<Group>(null);
  const bingkai = useRef(0);
  const saiz = useMemo(() => new Vector4(), []);
  const { peta, bahan, kamera } = useMemo(() => {
    const peta = new FramebufferTexture(LEBAR, TINGGI);
    peta.minFilter = peta.magFilter = LinearFilter;
    const bahan = new MeshBasicMaterial({ map: peta, color: "#e6edf0", toneMapped: false, fog: false });
    // Salinan skrin sudah berwarna sRGB, jadi ia tidak ditukar sekali lagi.
    bahan.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <colorspace_fragment>", "");
    };
    return { peta, bahan, kamera: new PerspectiveCamera(34, LEBAR / TINGGI, 0.2, JAUH) };
  }, []);
  const geometri = useMemo(() => kacaCermin(cermin).translate(0, 0, -paksiZ), [cermin, paksiZ]);
  useEffect(
    () => () => {
      peta.dispose();
      bahan.dispose();
    },
    [peta, bahan],
  );
  useEffect(() => () => geometri.dispose(), [geometri]);
  const id = useGameStateStore((s) => s.activeVehicleId);
  const kelas = papan?.kelas;
  const kokpit = useMemo(
    () =>
      kelas ? buatPapanRingan(kelas, cabin(playerCarFit(id).model)) : buatKokpitRingan(id, CAT_MOTOR[id] ?? "#17816d"),
    [id, kelas],
  );
  useEffect(() => () => kokpit?.dispose(), [kokpit]);
  useEffect(
    () => () => {
      pandanganBelakang.aktif = false;
    },
    [],
  );

  useFrame(({ gl, scene }) => {
    const g = kumpulan.current;
    if (!g) return;
    g.visible = penunggang.aktif;
    if (!g.visible) {
      bingkai.current = 0;
      pandanganBelakang.aktif = false;
      return;
    }
    if (paksiZ) g.rotation.y = -playerMutable.motorSteer * RIDER_STEER_ANGLE;
    letakKameraBelakang(kamera, playerMutable.motor, belakang, aras);
    // Bingkai pertama hanya menandakan kawasan belakang; bendanya sedia untuk dilukis mulai bingkai berikutnya.
    aturPandanganBelakang(kamera);
    if (bingkai.current++ % pandanganBelakang.setiap !== 1) return;
    const nisbah = gl.getPixelRatio();
    gl.getViewport(saiz);
    gl.setViewport(0, 0, LEBAR / nisbah, TINGGI / nisbah);
    gl.render(scene, kamera);
    gl.copyFramebufferToTexture(peta);
    gl.setViewport(saiz);
  });

  return (
    <group ref={kumpulan} name="cermin-sisi" position-z={paksiZ} visible={false}>
      <mesh geometry={geometri} material={bahan} userData={{ noShadow: true }} />
      {kokpit && (
        <mesh geometry={kokpit} userData={{ noShadow: true }}>
          {/* Sama dengan bahan pemegang telefon, jadi tiada shader baharu perlu disusun. */}
          <meshStandardMaterial vertexColors roughness={0.55} metalness={0.15} />
        </mesh>
      )}
    </group>
  );
}
