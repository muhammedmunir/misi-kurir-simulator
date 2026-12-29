import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import * as THREE from "three";
import { cameraObstacles } from "../camera-collision";
import { seragam } from "./bahan";
import { buatHujan } from "./hujan-turun";
import { tinggiPermukaan } from "./peta-tanah";
import type { Tapak } from "./pokok";

const PERCIK = 420;
const TITIS = 5;
const JEJARI = 13;
const HAYAT = 0.3;

/** Setiap percikan: lima titis melambung dari satu titik hentaman. */
function buatPercik() {
  const g = new THREE.InstancedBufferGeometry();
  const sudut: number[] = [];
  const indeks: number[] = [];
  for (let i = 0; i < TITIS; i++) {
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      sudut.push(u, v, i);
    const o = i * 4;
    indeks.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(sudut, 3));
  g.setIndex(indeks);
  const lahir = new THREE.InstancedBufferAttribute(new Float32Array(PERCIK * 4), 4);
  lahir.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("lahir", lahir);
  g.instanceCount = PERCIK;
  const bahan = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { masa: seragam.masa, lampu: seragam.lampu, hujan: seragam.hujan },
    vertexShader: `attribute vec4 lahir; uniform float masa; varying float pudar; varying vec2 titik;
      void main() {
        float u = masa - lahir.w; float t = u / ${HAYAT.toFixed(2)};
        float a = position.z * 1.2566 + lahir.x * 37.0;
        float laju = 0.35 + 0.3 * fract(sin(position.z * 12.9 + lahir.z * 7.3) * 437.5);
        vec3 p = lahir.xyz + vec3(cos(a) * laju * 0.5, 0.0, sin(a) * laju * 0.5) * u;
        p.y += max(0.0, laju * 2.6 * u - 4.9 * u * u) + 0.004;
        pudar = t < 0.0 || t > 1.0 ? 0.0 : 1.0 - t * t;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        // Titis tidak pernah lebih kecil daripada satu piksel, supaya ia tidak berkelip.
        float saiz = max(0.0085, -mv.z * 0.0014);
        pudar *= 0.0085 / saiz * smoothstep(${JEJARI.toFixed(1)}, ${(JEJARI - 4).toFixed(1)}, -mv.z);
        titik = position.xy;
        mv.xy += position.xy * saiz * vec2(0.8, 1.25);
        gl_Position = pudar > 0.0 ? projectionMatrix * mv : vec4(0.0, 0.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform float lampu, hujan; varying float pudar; varying vec2 titik;
      void main() {
        float k = 1.0 - dot(titik, titik);
        gl_FragColor = vec4(mix(vec3(0.8, 0.86, 0.9), vec3(0.3, 0.29, 0.27), lampu), max(k, 0.0) * pudar * hujan * 0.85);
      }`,
  });
  const mesh = new THREE.Mesh(g, bahan);
  mesh.name = "percik-hujan";
  mesh.frustumCulled = false;
  mesh.userData.noCastShadow = true;
  mesh.renderOrder = 5;
  return { mesh, lahir };
}

const DAUN = 64;
const WARNA_DAUN = ["#a8842f", "#8c5a24", "#6f7d2c", "#b8963e", "#7a4a22"];
interface Helai {
  x: number;
  y: number;
  z: number;
  tanah: number;
  rehat: number;
  fasa: number;
  laju: number;
}

/** `bilangan` helai daun kering melengkung; letaknya ditulis oleh pemanggil. */
export function buatDaun(bilangan = DAUN) {
  const g = new THREE.CircleGeometry(0.5, 8).scale(0.036, 0.075, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.5 - p.getY(i) ** 2 * 5);
  g.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(
    g,
    new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }),
    bilangan,
  );
  const c = new THREE.Color();
  for (let i = 0; i < bilangan; i++) mesh.setColorAt(i, c.set(WARNA_DAUN[i % WARNA_DAUN.length]));
  mesh.name = "daun-gugur";
  mesh.frustumCulled = false;
  mesh.userData.noCastShadow = true;
  return mesh;
}

const m = new THREE.Matrix4();
const kedudukan = new THREE.Vector3();
const q = new THREE.Quaternion();
const euler = new THREE.Euler();
const skala = new THREE.Vector3();

/** Percikan hujan di tanah dan daun gugur di bawah pokok, sekitar pemain sahaja. */
export class CuacaDekat {
  readonly kumpulan = new THREE.Group();
  private readonly percik = buatPercik();
  private readonly hujan = buatHujan();
  private readonly daun = buatDaun();
  private readonly helai: Helai[] = [];
  private readonly bumbung = [
    ...cameraObstacles().filter((o) => o.maxY > 2.4),
    {
      minX: WAREHOUSE.center.x - WAREHOUSE.width / 2,
      maxX: WAREHOUSE.center.x + WAREHOUSE.width / 2,
      minZ: WAREHOUSE.center.z - WAREHOUSE.depth / 2,
      maxZ: WAREHOUSE.center.z + WAREHOUSE.depth / 2,
    },
  ];
  private dekat: Tapak[] = [];
  private tunggu = 0;
  private giliran = 0;

  constructor(private readonly pokok: readonly Tapak[]) {
    this.kumpulan.add(this.hujan, this.percik.mesh, this.daun);
    const { lahir } = this.percik;
    for (let i = 0; i < PERCIK; i++) lahir.setW(i, -10);
  }

  kemas(p: { x: number; z: number }, dt: number, tenang: boolean) {
    this.hujan.visible = !tenang && seragam.hujan.value > 0.01;
    this.kemasPercik(p, dt);
    this.kemasDaun(p, dt);
  }

  private kemasPercik(p: { x: number; z: number }, dt: number) {
    const { mesh, lahir } = this.percik;
    mesh.visible = seragam.hujan.value > 0.03;
    if (!mesh.visible) return;
    const atap = this.bumbung.filter(
      (b) => b.maxX > p.x - JEJARI && b.minX < p.x + JEJARI && b.maxZ > p.z - JEJARI && b.minZ < p.z + JEJARI,
    );
    const bil = Math.min(PERCIK, Math.ceil((PERCIK / HAYAT) * dt));
    for (let i = 0; i < bil; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * JEJARI;
      const [x, z] = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d];
      this.giliran = (this.giliran + 1) % PERCIK;
      if (atap.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ)) continue;
      lahir.setXYZW(this.giliran, x, tinggiPermukaan(x, z), z, seragam.masa.value + Math.random() * dt);
    }
    lahir.needsUpdate = true;
  }

  private kemasDaun(p: { x: number; z: number }, dt: number) {
    this.tunggu -= dt;
    if (this.tunggu <= 0) {
      this.tunggu = 1.5;
      this.dekat = this.pokok.filter((t) => Math.hypot(t.x - p.x, t.z - p.z) < 26);
      const mahu = Math.min(DAUN, this.dekat.length * 7);
      while (this.helai.length < mahu) this.helai.push(this.jatuhkan({} as Helai, true));
      this.helai.length = mahu;
    }
    this.daun.visible = this.helai.length > 0;
    this.daun.count = this.helai.length;
    const angin = seragam.angin.value;
    for (const [i, h] of this.helai.entries()) {
      if (h.y > h.tanah + 0.012) {
        h.fasa += dt * h.laju * 2.6;
        h.y = Math.max(h.tanah + 0.012, h.y - dt * h.laju * (0.7 + 0.5 * Math.sin(h.fasa) ** 2));
        h.x += dt * (0.28 * angin + Math.cos(h.fasa) * 0.55);
        h.z += dt * Math.sin(h.fasa * 0.7) * 0.3;
        if (h.y <= h.tanah + 0.012) h.tanah = tinggiPermukaan(h.x, h.z);
        euler.set(1.57 + Math.sin(h.fasa) * 0.9, h.fasa * 0.4, Math.cos(h.fasa * 1.3) * 0.7);
      } else {
        h.rehat -= dt;
        if (h.rehat < 0 && this.dekat.length) this.jatuhkan(h, false);
        euler.set(1.5, h.fasa * 0.4, 0.08);
      }
      kedudukan.set(h.x, h.y, h.z);
      this.daun.setMatrixAt(i, m.compose(kedudukan, q.setFromEuler(euler), skala.setScalar(Math.min(1, h.rehat * 2))));
    }
    this.daun.instanceMatrix.needsUpdate = true;
  }

  private jatuhkan(h: Helai, awal: boolean): Helai {
    const t = this.dekat[Math.floor(Math.random() * this.dekat.length)];
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * t.tinggi * 0.36;
    h.x = t.x + Math.sin(a) * r;
    h.z = t.z + Math.cos(a) * r;
    h.tanah = tinggiPermukaan(h.x, h.z);
    h.y = h.tanah + t.tinggi * (0.45 + Math.random() * 0.25) * (awal ? Math.random() : 1);
    h.rehat = 4 + Math.random() * 14;
    h.fasa = Math.random() * 6;
    h.laju = 0.7 + Math.random() * 0.5;
    return h;
  }

  buang() {
    for (const x of [this.hujan, this.percik.mesh, this.daun]) {
      x.geometry.dispose();
      (x.material as THREE.Material).dispose();
    }
    this.daun.dispose();
  }
}
