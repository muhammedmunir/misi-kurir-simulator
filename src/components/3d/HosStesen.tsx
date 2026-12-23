/** Muncung, kabel dan bateri stesen: tergantung di pam, atau di tangan kurier semasa mengisi. */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type JenisAlat, PUNCA, type Punca, aksi } from "./player/aksi-stesen";
import { playerMutable } from "./player/state";

const RUAS = 22;
const SISI = 7;
const JEJARI = 0.017;
/** Panjang hos (m); lebihannya melendut ke lantai. */
const PANJANG = 4.6;
const LANTAI = 0.11;
const JARAK_LUKIS = 60;

function cat(g: THREE.BufferGeometry, hex: string) {
  const warna = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const isi = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) warna.toArray(isi, i * 3);
  return g.setAttribute("color", new THREE.BufferAttribute(isi, 3));
}
const kotak = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, putar = 0) =>
  cat(new THREE.BoxGeometry(w, h, d).rotateX(putar).translate(x, y, z), hex);
function paip(titik: [number, number, number][], r: number, hex: string) {
  const lengkung = new THREE.CatmullRomCurve3(titik.map((p) => new THREE.Vector3(...p)));
  return cat(new THREE.TubeGeometry(lengkung, 12, r, 10), hex);
}
const silinder = (r1: number, r2: number, h: number, z: number, hex: string, y = 0) =>
  cat(new THREE.CylinderGeometry(r1, r2, h, 14).rotateX(Math.PI / 2).translate(0, y, z), hex);

/** Asalan pada genggaman tangan, hujung menghala +z. */
const BENTUK: Record<JenisAlat, () => THREE.BufferGeometry[]> = {
  muncung: () => [
    kotak(0.032, 0.042, 0.13, 0, 0, -0.01, "#1b1e20", 0.12),
    kotak(0.04, 0.066, 0.075, 0, 0.012, 0.075, "#1f7a4a"),
    silinder(0.017, 0.022, 0.05, 0.125, "#2a2e30", 0.01),
    paip(
      [
        [0, 0.01, 0.14],
        [0, 0.006, 0.19],
        [0, -0.014, 0.25],
        [0, -0.04, 0.3],
      ],
      0.0105,
      "#b9c0c2",
    ),
    paip(
      [
        [0, -0.012, 0.06],
        [0, -0.052, 0.04],
        [0, -0.056, -0.03],
        [0, -0.02, -0.07],
      ],
      0.005,
      "#2a2e30",
    ),
    kotak(0.012, 0.008, 0.085, 0, -0.034, 0.005, "#8d9698", -0.16),
    silinder(0.016, 0.019, 0.05, -0.09, "#8d9698", -0.004),
  ],
  palam: () => [
    kotak(0.034, 0.044, 0.12, 0, 0, -0.01, "#1b1e20", 0.12),
    kotak(0.05, 0.062, 0.06, 0, 0.008, 0.07, "#e4e6e1"),
    silinder(0.031, 0.034, 0.05, 0.115, "#1f7a69", 0.008),
    silinder(0.024, 0.024, 0.03, 0.145, "#14181a", 0.008),
    silinder(0.015, 0.018, 0.05, -0.085, "#1b1e20", -0.004),
  ],
  bateri: () => [
    kotak(0.18, 0.24, 0.13, 0, 0, 0, "#23282b"),
    kotak(0.184, 0.05, 0.134, 0, 0.05, 0, "#1f7a69"),
    kotak(0.05, 0.012, 0.006, 0.045, 0.092, -0.066, "#8ff2c8"),
    kotak(0.1, 0.016, 0.022, 0, 0.158, 0, "#14181a"),
    kotak(0.016, 0.044, 0.022, 0.048, 0.138, 0, "#14181a"),
    kotak(0.016, 0.044, 0.022, -0.048, 0.138, 0, "#14181a"),
  ],
};
const siap: Partial<Record<JenisAlat, THREE.BufferGeometry>> = {};
/** Bentuk dikongsi semua stesen sepanjang permainan. */
function bentuk(jenis: JenisAlat): THREE.BufferGeometry {
  siap[jenis] ??= mergeGeometries(BENTUK[jenis]().map((g) => g.toNonIndexed()));
  return siap[jenis];
}

const lengkung = new THREE.CatmullRomCurve3(
  Array.from({ length: 6 }, () => new THREE.Vector3()),
  false,
  "centripetal",
);
const titik = new THREE.Vector3();
const depan = new THREE.Vector3();
const u = new THREE.Vector3();
const w = new THREE.Vector3();
const ekor = new THREE.Vector3();

/** Hos dari pam ke ekor alat; lendut mengikut panjang yang berbaki. */
function tulisHos(g: THREE.BufferGeometry, p: Punca, pos: THREE.Vector3, putar: THREE.Quaternion) {
  ekor.set(0, 0, -0.11).applyQuaternion(putar).add(pos);
  const [a, b, c, d, e, f] = lengkung.points;
  const jarak = p.saluran.distanceTo(ekor);
  const tergantung = jarak < 0.6;
  const lendut = tergantung ? 0.75 : Math.sqrt(Math.max(0, PANJANG ** 2 - jarak ** 2)) * 0.42;
  const rendah = (x: number) => Math.max(LANTAI + JEJARI, x);
  a.copy(p.saluran);
  b.copy(a).addScaledVector(p.luar, tergantung ? 0.16 : 0.2);
  b.y = rendah(a.y - (tergantung ? 0.32 : 0.45));
  f.copy(ekor);
  u.set(0, 0, -0.2).applyQuaternion(putar);
  e.copy(ekor).add(u);
  e.y = rendah(e.y - 0.16);
  const dasar = rendah(Math.min(a.y, ekor.y) - lendut);
  c.lerpVectors(b, e, 0.3);
  d.lerpVectors(b, e, 0.72);
  c.y = d.y = dasar;
  if (tergantung) {
    c.addScaledVector(p.luar, 0.1);
    d.addScaledVector(p.luar, 0.12);
  }
  const tempat = g.attributes.position as THREE.BufferAttribute;
  const biasa = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i <= RUAS; i++) {
    lengkung.getPoint(i / RUAS, titik);
    lengkung.getPoint(Math.min(1, i / RUAS + 0.01), depan);
    if (i === RUAS) depan.copy(titik).multiplyScalar(2).sub(lengkung.getPoint(0.99, u));
    depan.sub(titik).normalize();
    u.set(-depan.z, 0, depan.x);
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
    u.normalize();
    w.crossVectors(depan, u);
    for (let k = 0; k < SISI; k++) {
      const sudut = (k / SISI) * Math.PI * 2;
      const [cu, su] = [Math.cos(sudut), Math.sin(sudut)];
      const n = i * SISI + k;
      biasa.setXYZ(n, u.x * cu + w.x * su, u.y * cu + w.y * su, u.z * cu + w.z * su);
      tempat.setXYZ(
        n,
        titik.x + biasa.getX(n) * JEJARI,
        titik.y + biasa.getY(n) * JEJARI,
        titik.z + biasa.getZ(n) * JEJARI,
      );
    }
  }
  tempat.needsUpdate = biasa.needsUpdate = true;
}

function geometriHos() {
  const g = new THREE.BufferGeometry();
  const n = (RUAS + 1) * SISI;
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  cat(g, "#17191a");
  const indeks: number[] = [];
  for (let i = 0; i < RUAS; i++)
    for (let k = 0; k < SISI; k++) {
      const a = i * SISI + k;
      const b = i * SISI + ((k + 1) % SISI);
      indeks.push(a, b, a + SISI, b, b + SISI, a + SISI);
    }
  g.setIndex(indeks);
  return g;
}

/** Semua alat yang tergantung di satu stesen, dalam satu mesh. */
function geometriRehat(senarai: readonly Punca[]) {
  const matriks = new THREE.Matrix4();
  const satu = new THREE.Vector3(1, 1, 1);
  const bahagian = senarai.flatMap((p) => {
    const hos = geometriHos();
    tulisHos(hos, p, p.pos, p.putar);
    return [
      bentuk(p.jenis)
        .clone()
        .applyMatrix4(matriks.compose(p.pos, p.putar, satu))
        .deleteAttribute("uv"),
      hos.toNonIndexed(),
    ];
  });
  return bahagian.length ? mergeGeometries(bahagian) : new THREE.BufferGeometry();
}

export function HosStesen() {
  const rehat = useRef<THREE.Mesh>(null);
  const alat = useRef<THREE.Mesh>(null);
  const hos = useRef<THREE.Mesh>(null);
  const bahan = useMemo(
    () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 }),
    [],
  );
  const geoHos = useMemo(geometriHos, []);
  const kunci = useRef("");
  useEffect(
    () => () => {
      geoHos.dispose();
      bahan.dispose();
    },
    [geoHos, bahan],
  );
  useFrame(() => {
    if (!rehat.current || !alat.current || !hos.current) return;
    const { x, z } = playerMutable.onFoot ? playerMutable.pos : playerMutable.motor;
    const stesen = PUNCA.findIndex((s) => Math.hypot(s.x - x, s.z - z) < JARAK_LUKIS);
    const dipakai = aksi.alat ? aksi.punca : null;
    // Alat yang sedang dipegang dilukis berasingan; yang lain kekal dalam satu mesh.
    const senarai = (PUNCA[stesen]?.punca ?? []).filter((p) => p !== dipakai && p.jenis !== "bateri");
    const baharu = `${stesen}:${senarai.map((p) => p.pos.x.toFixed(1)).join()}`;
    if (baharu !== kunci.current) {
      kunci.current = baharu;
      rehat.current.geometry.dispose();
      rehat.current.geometry = geometriRehat(senarai);
    }
    rehat.current.visible = senarai.length > 0;
    alat.current.visible = !!aksi.alat;
    hos.current.visible = !!aksi.alat && aksi.alat.jenis !== "bateri";
    if (!aksi.alat || !aksi.punca) return;
    alat.current.geometry = bentuk(aksi.alat.jenis);
    alat.current.position.copy(aksi.alat.pos);
    alat.current.quaternion.copy(aksi.alat.putar);
    if (hos.current.visible) tulisHos(geoHos, aksi.punca, aksi.alat.pos, aksi.alat.putar);
  });
  return (
    <group name="hos-stesen">
      <mesh ref={rehat} material={bahan} visible={false} castShadow />
      <mesh ref={alat} material={bahan} visible={false} castShadow frustumCulled={false} />
      <mesh ref={hos} geometry={geoHos} material={bahan} visible={false} castShadow frustumCulled={false} />
    </group>
  );
}
