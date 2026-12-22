import { assetUrl } from "@/lib/asset-url";
import type { Pedestrian } from "@/world/pedestrians";
import { MAX_PEDESTRIANS } from "@/world/pedestrians";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useCrowd } from "../pedestrian-crowd";
import { playerMutable } from "../player/state";
import { surfaceLift } from "../surface-lift";
import { failOrang } from "./WatakKurier";
import type { NamaKlip } from "./gerak";
import { Watak } from "./orang";
import { sasaranLukis, useSediaShader } from "./sedia-shader";

/** Berselang lelaki dan perempuan supaya kumpulan kecil pun kelihatan bercampur. */
const RUPA = [
  "awam-l1",
  "terima-p1",
  "awam-l2",
  "awam-p1",
  "terima-l1",
  "awam-p2",
  "awam-l3",
  "terima-p2",
  "awam-l4",
  "awam-p3",
  "terima-l2",
  "terima-p3",
  "awam-l5",
  "awam-p4",
  "terima-l3",
];
const JARAK_BAYANG = 26;
const JARAK_LUKIS = 95;
const REHAT: (NamaKlip | null)[] = ["mesej", null, "telefon", "silang", "minum", "mesej", null];

interface Tempat {
  w: Watak;
  kumpulan: THREE.Group;
  id: string | null;
  aksi: NamaKlip | null;
  keadaan: string;
  baki: number;
  tersorok: boolean;
  arah: number;
}

const tanah = (x: number, z: number) => surfaceLift(x, z);
const kepala = new THREE.Vector3();

function SatuOrang({ nama, daftar }: { nama: string; daftar: (t: Tempat) => () => void }) {
  const orang = useGLTF(assetUrl(failOrang(nama)));
  const gerak = useGLTF(assetUrl(failOrang(`gerak-${nama.split("-")[1][0]}`)));
  const kumpulan = useRef<THREE.Group>(null);
  const w = useMemo(() => new Watak(orang.scene, gerak, { lutsinar: true }), [orang, gerak]);
  useSediaShader(w.akar, { varian: [() => w.kelegapan(0.5), () => w.kelegapan(1)] });
  useEffect(() => {
    if (!kumpulan.current) return;
    w.hidupkan();
    const keluar = daftar({
      w,
      kumpulan: kumpulan.current,
      id: null,
      aksi: null,
      keadaan: "",
      baki: 0,
      tersorok: true,
      arah: 0,
    });
    return () => {
      keluar();
      w.buang();
    };
  }, [w, daftar]);
  return (
    <group ref={kumpulan} visible={false}>
      <primitive object={w.akar} />
    </group>
  );
}

/** Pilih apa yang dibuat oleh orang yang berhenti; kekal sehingga keadaannya berubah. */
function pilihAksi(t: Tempat, p: Pedestrian, bercakap: boolean) {
  const keadaan = p.talking ? "sembang" : p.seated ? "duduk" : p.state === "berdiri" ? "rehat" : "";
  if (keadaan !== t.keadaan) {
    t.keadaan = keadaan;
    const n = Math.floor(Math.random() * REHAT.length);
    t.aksi = keadaan === "rehat" ? REHAT[n] : keadaan === "duduk" && n < 4 ? "mesej" : null;
  }
  if (keadaan === "sembang") return bercakap ? "cakap" : "dengar";
  return t.aksi;
}

export default function OrangAwam() {
  const [bilangan, setBilangan] = useState(4);
  const crowd = useCrowd();
  const tempat = useRef<Tempat[]>([]);
  const masa = useRef({ jumlah: 0, bingkai: 0 });
  const daftar = useMemo(
    () => (t: Tempat) => {
      tempat.current.push(t);
      return () => {
        tempat.current = tempat.current.filter((o) => o !== t);
      };
    },
    [],
  );
  // Seorang demi seorang, supaya pemasangan model tidak menyentakkan satu bingkai. Yang lain menunggu tirai
  // dibuka: selagi ada yang baru menggantung, React menangguhkan pemasangan kurier dan kenderaan.
  useEffect(() => {
    if (bilangan >= MAX_PEDESTRIANS) return;
    const id = window.setInterval(() => {
      if (sasaranLukis.current) setBilangan((n) => Math.min(n + 1, MAX_PEDESTRIANS));
    }, 160);
    return () => window.clearInterval(id);
  }, [bilangan]);

  const alat = useMemo(
    () => ({
      pandangan: new THREE.Frustum(),
      m: new THREE.Matrix4(),
      bola: new THREE.Sphere(new THREE.Vector3(), 2.2),
    }),
    [],
  );
  useFrame(({ camera }, delta) => {
    const senarai = crowd.step(delta, true);
    const { pandangan, m, bola } = alat;
    camera.updateMatrixWorld();
    pandangan.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    masa.current.jumlah += delta;
    masa.current.bingkai++;
    const { jumlah, bingkai } = masa.current;
    const ada = new Map(senarai.map((p) => [p.id, p]));
    for (const t of tempat.current)
      if (t.id && !ada.has(t.id)) {
        t.id = null;
        t.kumpulan.visible = false;
      }
    const diambil = new Set(tempat.current.map((t) => t.id));
    for (const p of senarai) {
      if (diambil.has(p.id)) continue;
      const kosong = tempat.current.find((t) => !t.id);
      if (!kosong) break;
      Object.assign(kosong, { id: p.id, tersorok: true, keadaan: "", baki: 0 });
    }
    for (const [i, t] of tempat.current.entries()) {
      const p = t.id ? ada.get(t.id) : undefined;
      if (!p) continue;
      const y = surfaceLift(p.x, p.z);
      bola.center.set(p.x, y + 0.9, p.z);
      const jauh = camera.position.distanceTo(bola.center);
      const nampak = p.fade > 0.01 && jauh < JARAK_LUKIS && pandangan.intersectsSphere(bola);
      t.kumpulan.visible = nampak;
      if (!nampak) {
        t.tersorok = true;
        continue;
      }
      t.baki += delta;
      // Orang jauh dikemas kini pada separuh atau satu pertiga kadar bingkai.
      const selang = jauh < 20 ? 1 : jauh < 42 ? 2 : 3;
      if (!t.tersorok && (bingkai + i) % selang) continue;
      const dt = t.baki;
      t.baki = 0;
      const g = t.kumpulan;
      const hadap = p.talking ? (p.face ?? p.heading) : p.heading;
      if (t.tersorok || Math.hypot(g.position.x - p.x, g.position.z - p.z) > 1) {
        g.position.set(p.x, y, p.z);
        t.arah = hadap;
        t.w.letak(p.speed);
        t.tersorok = false;
      }
      // Simulasi membelok pada bucu tajam; penapis menjadikannya lengkung.
      const k = 1 - Math.exp(-dt * 8);
      g.position.x += (p.x - g.position.x) * k;
      g.position.z += (p.z - g.position.z) * k;
      g.position.y = surfaceLift(g.position.x, g.position.z);
      const beza = Math.atan2(Math.sin(hadap - t.arah), Math.cos(hadap - t.arah));
      t.arah += THREE.MathUtils.clamp(beza * (1 - Math.exp(-dt * 6)), -4 * dt, 4 * dt);
      g.rotation.y = t.arah;

      let kawan: Pedestrian | undefined;
      if (p.talking)
        for (const o of senarai) if (o !== p && o.talking && Math.hypot(o.x - p.x, o.z - p.z) < 2.5) kawan = o;
      const giliran = !!kawan && Math.floor(jumlah / 3.1) % 2 === (p.id < kawan.id ? 0 : 1);
      const s = playerMutable.pos;
      const dekatPemain = playerMutable.onFoot && Math.hypot(s.x - p.x, s.z - p.z) < 3.2;
      const pandang = kawan
        ? kepala.set(kawan.x, y + 1.6, kawan.z)
        : dekatPemain && i % 3
          ? kepala.set(s.x, y + 1.6, s.z)
          : null;
      t.w.kemas(dt, {
        mod: p.seated ? "duduk" : "kaki",
        aksi: pilihAksi(t, p, giliran),
        bercakap: giliran || t.aksi === "telefon",
        senyum: kawan ? 0.5 : dekatPemain ? 0.35 : 0,
        pandang,
        tanah,
      });
      t.w.siapkanTangan(false);
      t.w.kelegapan(p.fade);
      t.w.bayang(jauh < JARAK_BAYANG);
    }
  });
  return (
    <group name="pejalan-kaki">
      {Array.from({ length: bilangan }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: tempat tetap, tidak disusun semula.
        <Suspense key={i} fallback={null}>
          <SatuOrang nama={RUPA[i % RUPA.length]} daftar={daftar} />
        </Suspense>
      ))}
    </group>
  );
}
