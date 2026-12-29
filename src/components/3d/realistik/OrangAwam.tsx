import { assetUrl } from "@/lib/asset-url";
import { JATUH, klipJatuh } from "@/world/hentaman";
import type { Pedestrian } from "@/world/pedestrians";
import { MAX_PEDESTRIANS } from "@/world/pedestrians";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { sferaDalamCermin } from "../pandangan-belakang";
import { useCrowd } from "../pedestrian-crowd";
import { playerMutable } from "../player/state";
import { TELEFON } from "../rupa";
import { surfaceLift } from "../surface-lift";
import { failOrang } from "./WatakKurier";
import { seragam } from "./bahan";
import { capai } from "./capai";
import type { NamaKlip } from "./gerak";
import { Watak, langkauTersembunyi } from "./orang";
import { Payung } from "./payung";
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
// Pejalan kaki dipasang seorang demi seorang, tetapi fail mereka dimuat sebelum menu dibuka.
for (const nama of RUPA) useGLTF.preload(assetUrl(failOrang(nama)));
const JARAK_BAYANG = TELEFON ? 16 : 26;
/** Melukis orang ialah kos terbesar di jalan pada Adreno 810 (7 ms); lebih jauh daripada ini tingginya kira-kira 25 piksel. */
const JARAK_LUKIS = TELEFON ? 60 : 95;
/** Orang memudar sepanjang jarak ini sebelum had, supaya tidak hilang dengan tiba-tiba. */
const PUDAR_JAUH = 8;
/** Telefon: orang lebih jauh daripada ini setinggi kurang 100 piksel. */
const JARAK_RINGAN = 12;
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
  /** 0–1: payung terbuka. */
  payung: number;
}

const tanah = (x: number, z: number) => surfaceLift(x, z);
const kepala = new THREE.Vector3();
const tangan = new THREE.Vector3();
const puncak = new THREE.Vector3();

/** Angkat tangan kanan ke hadapan bahu, dan lukis payung dari genggaman ke atas kepala. */
function pegangPayung(t: Tempat, payung: Payung, i: number, pudar: number) {
  const { tulang, genggam } = t.w;
  const g = t.kumpulan;
  tangan.setFromMatrixPosition(tulang["shoulder-1"].matrixWorld);
  g.worldToLocal(tangan);
  tangan.x += 0.045;
  tangan.y -= 0.2;
  tangan.z += 0.25;
  capai(t.w, g, -1, g.localToWorld(tangan), -Math.PI / 2, 0);
  genggam[1] = 0.95;
  t.w.siapkanTangan(false, true);
  const pergelangan = tulang["wrist-1"];
  pergelangan.updateWorldMatrix(true, false);
  pergelangan.localToWorld(tangan.set(0.045, -0.085, 0.02));
  g.worldToLocal(puncak.setFromMatrixPosition(tulang.head.matrixWorld));
  puncak.set(puncak.x * 0.6, puncak.y + 0.5, puncak.z + 0.06);
  payung.tambah(tangan, g.localToWorld(puncak), t.payung * pudar, i);
}

function SatuOrang({ nama, daftar }: { nama: string; daftar: (t: Tempat) => () => void }) {
  const orang = useGLTF(assetUrl(failOrang(nama)));
  const gerak = useGLTF(assetUrl(failOrang(`gerak-${nama.split("-")[1][0]}`)));
  const kumpulan = useRef<THREE.Group>(null);
  const w = useMemo(() => new Watak(orang.scene, gerak, { lutsinar: true }), [orang, gerak]);
  useSediaShader(w.akar);
  useEffect(() => {
    if (!kumpulan.current) return;
    langkauTersembunyi(kumpulan.current);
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
      payung: 0,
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
  const payung = useMemo(() => new Payung(MAX_PEDESTRIANS), []);
  useSediaShader(payung.akar);
  useEffect(() => () => payung.buang(), [payung]);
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
    // Langkah menjadi lebih cepat apabila hujan; rentak kaki mengikut jarak sebenar yang dilalui.
    const senarai = crowd.step(delta, true, 1 + 0.3 * seragam.hujan.value);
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
    payung.mula();
    for (const [i, t] of tempat.current.entries()) {
      const p = t.id ? ada.get(t.id) : undefined;
      if (!p) continue;
      const y = surfaceLift(p.x, p.z);
      bola.center.set(p.x, y + 0.9, p.z);
      const jauh = camera.position.distanceTo(bola.center);
      const nampak =
        p.fade > 0.01 && jauh < JARAK_LUKIS && (pandangan.intersectsSphere(bola) || sferaDalamCermin(bola));
      t.kumpulan.visible = nampak;
      if (!nampak) {
        t.tersorok = true;
        continue;
      }
      t.baki += delta;
      // Orang jauh dikemas kini pada separuh atau satu pertiga kadar bingkai.
      const selang = jauh < 20 ? 1 : jauh < 42 ? 2 : 3;
      // Seorang daripada lima tiada payung. Yang lain membukanya pada masa yang berlainan.
      const basah = !p.jatuh && i % 5 !== 4 && seragam.hujan.value > 0.12 + (i % 4) * 0.14;
      // Di luar pandangan payung terus berada dalam keadaan akhir; membuka dan menutup hanya dilihat di hadapan kamera.
      const langkah = t.tersorok ? 1 : delta / 0.55;
      t.payung = THREE.MathUtils.clamp(t.payung + (basah ? langkah : -langkah), 0, 1);
      if (!t.tersorok && t.payung === 0 && (bingkai + i) % selang) continue;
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
      const marah = !!p.jatuh && p.jatuh.t >= JATUH.tamat;
      const dekatPemain = playerMutable.onFoot && Math.hypot(s.x - p.x, s.z - p.z) < 3.2;
      const pandang = kawan
        ? kepala.set(kawan.x, y + 1.6, kawan.z)
        : marah || (dekatPemain && i % 3)
          ? kepala.set(s.x, y + 1.6, s.z)
          : null;
      t.w.kemas(dt, {
        mod: p.seated ? "duduk" : "kaki",
        tegak: p.seated,
        aksi: marah ? "silang" : p.jatuh || (t.payung > 0 && !p.talking) ? null : pilihAksi(t, p, giliran),
        jatuh: p.jatuh && !marah ? klipJatuh(p.jatuh.t) : null,
        bercakap: giliran || marah || t.aksi === "telefon",
        senyum: marah ? -0.9 : kawan ? 0.5 : dekatPemain ? 0.35 : 0,
        pandang,
        tanah,
      });
      if (t.payung > 0) pegangPayung(t, payung, i, p.fade);
      else {
        t.w.genggam[1] = null;
        t.w.siapkanTangan(false);
      }
      t.w.kelegapan(p.fade * THREE.MathUtils.clamp((JARAK_LUKIS - jauh) / PUDAR_JAUH, 0, 1));
      t.w.bayang(jauh < JARAK_BAYANG);
      if (TELEFON) t.w.jauhkan(jauh > JARAK_RINGAN);
    }
    payung.siap();
  });
  return (
    <group name="pejalan-kaki">
      <primitive object={payung.akar} />
      {Array.from({ length: bilangan }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: tempat tetap, tidak disusun semula.
        <Suspense key={i} fallback={null}>
          <SatuOrang nama={RUPA[i % RUPA.length]} daftar={daftar} />
        </Suspense>
      ))}
    </group>
  );
}
