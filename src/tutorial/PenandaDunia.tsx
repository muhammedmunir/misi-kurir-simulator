import { playerState } from "@/components/3d/PlayerController";
import { surfaceLift } from "@/components/3d/surface-lift";
import type { Titik } from "@/navigation/laluan";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { GameSettings } from "@/types/game";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { jejak, titikSasaran, usePanduan } from "./panduan";

const KUNING = "#ffc21a";
const DAKWAT = "#151515";
/** Ketinggian penanda di atas sasarannya. */
const TINGGI = { meja: 2.5, kenderaan: 2.1, pintu: 3.1, jalan: 0 } as const;

function anakPanah(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  for (const [i, [x, y]] of [
    [0, 0],
    [0.34, 0.36],
    [0.14, 0.36],
    [0.14, 0.72],
    [-0.14, 0.72],
    [-0.14, 0.36],
    [-0.34, 0.36],
  ].entries())
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06);
}

const buang = (o: Record<string, { dispose(): void }>) => () => {
  for (const x of Object.values(o)) x.dispose();
};

/** Anak panah yang melantun di atas benda yang perlu disentuh, dengan gelang yang mengembang di tanah. */
export function Penunjuk() {
  const kumpulan = useRef<THREE.Group>(null);
  const panah = useRef<THREE.Group>(null);
  const gelang = useRef<THREE.Mesh>(null);
  const a = useMemo(
    () => ({
      panah: anakPanah(),
      gelang: new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2),
      kuning: new THREE.MeshBasicMaterial({ color: KUNING, side: THREE.DoubleSide, fog: false }),
      hitam: new THREE.MeshBasicMaterial({ color: DAKWAT, side: THREE.BackSide, fog: false }),
      cahaya: new THREE.MeshBasicMaterial({ color: KUNING, transparent: true, depthWrite: false }),
    }),
    [],
  );
  useEffect(() => buang(a), [a]);
  useFrame(({ clock, camera }) => {
    const g = kumpulan.current;
    if (!g || !panah.current || !gelang.current) return;
    const { langkah } = usePanduan.getState();
    const { session: s } = useDeliveryStore.getState();
    const ke = playerState.isOnFoot() && !s.panelOpen && !s.handover ? titikSasaran(langkah) : null;
    g.visible = !!ke;
    if (!ke || !langkah?.sasaran) return;
    const t = clock.elapsedTime;
    g.position.set(ke.x, surfaceLift(ke.x, ke.z), ke.z);
    // Jatuh pantas dan melantun naik, seperti bola.
    panah.current.position.y = TINGGI[langkah.sasaran] + 0.34 * Math.abs(Math.sin(t * 3.4));
    panah.current.rotation.y = Math.atan2(camera.position.x - ke.x, camera.position.z - ke.z);
    const f = (t * 0.7) % 1;
    gelang.current.scale.setScalar(0.5 + f * 1.3);
    a.cahaya.opacity = 0.85 * (1 - f) ** 1.5;
  });
  return (
    <group ref={kumpulan} visible={false} name="penunjuk" userData={{ noCastShadow: true }}>
      <group ref={panah}>
        <mesh geometry={a.panah} material={a.kuning} />
        <mesh geometry={a.panah} material={a.hitam} scale={[1.18, 1.12, 1.5]} position-y={-0.045} />
      </group>
      <mesh ref={gelang} geometry={a.gelang} material={a.cahaya} position-y={0.07} />
    </group>
  );
}

const MAKS = 18;
const JARAK = { kaki: 1.6, pandu: 3.4 };
/** Jejak bermula di hadapan kurier dan pudar sebelum sasaran, supaya ia tidak menutup kaki atau gelang. */
const MULA = { kaki: 0.7, pandu: 3 };
const HILANG_DEKAT = 1.4;
/** Selepas tutorial, pemain baharu masih ditunjukkan jalan sehingga penghantaran ini. */
export const JEJAK_SEHINGGA = 10;

/** Tutorial sentiasa menunjukkan jalan; selepas itu pilihan pemain dalam Tetapan menentukannya. */
export function tunjukJejak(ajar: boolean, pilihan: GameSettings["anakPanah"], serahan: number): boolean {
  return ajar || pilihan === "sentiasa" || (pilihan !== "tutup" && serahan < JEJAK_SEHINGGA);
}

/** Satu anak panah: tepi dakwat di bawah, kuning di atasnya, supaya ia jelas di jalan, rumput dan salji. */
export function bentukJejak(): THREE.BufferGeometry {
  const lapis = (titik: [number, number][], warna: string, y: number) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(titik.map(([x, z]) => new THREE.Vector2(x, z))));
    g.rotateX(Math.PI / 2).translate(0, y, 0);
    const c = new THREE.Color(warna);
    const n = g.getAttribute("position").count;
    g.setAttribute("color", new THREE.Float32BufferAttribute(Array(n).fill([c.r, c.g, c.b]).flat(), 3));
    return g;
  };
  const semua = [
    lapis(
      [
        [0, 0.6],
        [0.61, -0.01],
        [0.61, -0.57],
        [0, 0.02],
        [-0.61, -0.57],
        [-0.61, -0.01],
      ],
      DAKWAT,
      0,
    ),
    lapis(
      [
        [0, 0.48],
        [0.52, -0.05],
        [0.52, -0.37],
        [0, 0.15],
        [-0.52, -0.37],
        [-0.52, -0.05],
      ],
      KUNING,
      0.012,
    ),
  ];
  const satu = mergeGeometries(semua);
  for (const g of semua) g.dispose();
  return satu;
}

/** Titik dan arah pada jarak `d` sepanjang garis; null jika garis sudah habis. */
export function sepanjang(t: readonly Titik[], d: number): (Titik & { arah: number }) | null {
  let baki = d;
  for (let i = 1; i < t.length; i++) {
    const [a, b] = [t[i - 1], t[i]];
    const p = Math.hypot(b.x - a.x, b.z - a.z);
    if (p > 0.01 && baki <= p) {
      const f = baki / p;
      return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, arah: Math.atan2(b.x - a.x, b.z - a.z) };
    }
    baki -= p;
  }
  return null;
}

/** Anak panah kuning yang mengalir di tanah dari kurier ke tempat seterusnya. Satu panggilan lukis. */
export function JejakTanah() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const garis = useRef<{ titik: Titik[]; pada: number }>({ titik: [], pada: 0 });
  const a = useMemo(
    () => ({
      bentuk: bentukJejak(),
      bahan: new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }),
    }),
    [],
  );
  const objek = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => buang(a), [a]);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const { langkah } = usePanduan.getState();
    const { session: s } = useDeliveryStore.getState();
    const kaki = playerState.isOnFoot();
    const { player, settings } = useGameStateStore.getState();
    const tunjuk = tunjukJejak(!!langkah, settings.anakPanah, player?.successfulDeliveries ?? 0);
    m.count = 0;
    if (s.panelOpen || s.handover || !tunjuk || (langkah && !langkah.sasaran)) return;
    const t = clock.elapsedTime;
    if (Math.abs(t - garis.current.pada) > 0.2) garis.current = { titik: jejak(langkah), pada: t };
    const { titik } = garis.current;
    if (titik.length < 2) return;
    // Hujung garis kekal di kaki kurier walaupun laluan hanya dikira beberapa kali sesaat.
    const p = playerState.getPosition();
    titik[0] = { x: p.x, z: p.z };
    const ruang = kaki ? JARAK.kaki : JARAK.pandu;
    const mula = kaki ? MULA.kaki : MULA.pandu;
    const besar = kaki ? 1.05 : 1.6;
    const alir = (t * (kaki ? 1.5 : 1.1)) % 1;
    for (let i = 0; i < MAKS; i++) {
      const d = mula + (i + alir) * ruang;
      const q = sepanjang(titik, d);
      if (!q || !sepanjang(titik, d + HILANG_DEKAT)) break;
      const f = (i + alir) / MAKS;
      objek.position.set(q.x, surfaceLift(q.x, q.z) + 0.06, q.z);
      objek.rotation.y = q.arah;
      objek.scale.setScalar(besar * Math.min(1, (i + alir) * 1.6) * Math.min(1, (1 - f) * 3));
      objek.updateMatrix();
      m.setMatrixAt(m.count++, objek.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={ref}
      name="jejak-tanah"
      args={[a.bentuk, a.bahan, MAKS]}
      count={0}
      frustumCulled={false}
      renderOrder={2}
      userData={{ noCastShadow: true }}
    />
  );
}
