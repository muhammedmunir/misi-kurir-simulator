import { type Reaction, type Spot, useReceivers } from "@/delivery/Receiver";
import { carryKind } from "@/delivery/carry";
import { receiverOutfit } from "@/delivery/receiver-look";
import { assetUrl } from "@/lib/asset-url";
import { type PremiseKind, premiseOf } from "@/world/premises";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { parselDiTangan, skalaParsel } from "../player/muatan";
import { playerMutable } from "../player/state";
import { solveTwoBoneIK } from "../rider-ik";
import { surfaceLift } from "../surface-lift";
import { failOrang } from "./WatakKurier";
import type { NamaKlip } from "./gerak";
import { Watak } from "./orang";
import { useSediaShader } from "./sedia-shader";
import { SERAH, pintu, serah } from "./serah";

const PAKAIAN = {
  biasa: ["terima-p1", "terima-l1", "terima-p2", "terima-l2", "terima-p3", "terima-l3"],
  apron: ["chef-p", "chef-l"],
  "kot-putih": ["doktor-p", "doktor-l"],
  "baju-kerja": ["kerja-l", "kerja-p"],
} as const;
const LAJU = 1.25;
/** Jarak berdiri bertentangan: dua lengan yang menghulur bertemu di kotak. */
const JARAK_SERAH = 1.08;

const v = new THREE.Vector3();
const kutub = new THREE.Vector3();
const q = new THREE.Quaternion();
const qi = new THREE.Quaternion();
const tapak = new THREE.Quaternion();
const sudut = new THREE.Euler();
const PUSING = new THREE.Quaternion(0, 1, 0, 0);
const wang = new THREE.BoxGeometry(0.155, 0.003, 0.069).translate(0, -0.105, 0.03);
const bahanWang = new THREE.MeshStandardMaterial({ color: 0x5b8f6a, roughness: 0.8 });

/** Tangan ke titik dalam ruang badan; `rx` dan `rz` ialah arah tapak seperti pegangan bungkusan kurier. */
function capai(w: Watak, akar: THREE.Object3D, sisi: 1 | -1, titik: THREE.Vector3, rx = -1.45, rz = sisi * 0.32) {
  const t = w.tulang;
  const siku = t[`elbow${sisi}`];
  const tangan = t[`wrist${sisi}`];
  akar.localToWorld(kutub.set(sisi * 0.62, 0.55, -0.35));
  solveTwoBoneIK(t[`shoulder${sisi}`], siku, tangan, titik, kutub);
  akar.getWorldQuaternion(q).multiply(tapak.setFromEuler(sudut.set(rx, 0, rz)));
  tangan.quaternion.copy(siku.getWorldQuaternion(qi).invert().multiply(q));
}

interface Prop {
  spot: Spot;
  jenis: PremiseKind;
  nama: string;
  active: boolean;
  receive: boolean;
  cash: boolean;
  reaction?: Reaction["kind"];
}

type Babak = "dalam" | "keluar" | "tunggu" | "pegang" | "balik";

/** Penghuni: di dalam sehingga dipanggil, keluar, bercakap, mengambil kotak, kemudian masuk semula. */
function Penghuni({ spot, jenis, nama, active, receive, cash, reaction }: Prop) {
  const orang = useGLTF(assetUrl(failOrang(nama)));
  const gerak = useGLTF(assetUrl(failOrang(`gerak-${nama.split("-")[1][0]}`)));
  const scene = useThree((s) => s.scene);
  const kumpulan = useRef<THREE.Group>(null);
  const kotak = useRef<THREE.Group>(null);
  const w = useMemo(() => new Watak(orang.scene, gerak, { lutsinar: true }), [orang, gerak]);
  useSediaShader(w.akar, { varian: [() => w.kelegapan(0.5), () => w.kelegapan(1)] });
  const wangRef = useMemo(() => {
    const m = new THREE.Mesh(wang, bahanWang);
    m.visible = false;
    w.tulang["wrist-1"].add(m);
    return m;
  }, [w]);
  const depan = useMemo(() => pintu(spot.id, jenis, spot.x, spot.z), [spot, jenis]);
  const s = useRef({
    babak: "dalam" as Babak,
    t: 0,
    tampak: 0,
    arah: 0,
    mula: new THREE.Matrix4(),
    punya: false,
    bil: 0,
    skala: 1,
    terbalik: false,
  });
  useEffect(() => {
    w.hidupkan();
    if (import.meta.env.DEV) Object.assign(window, { __watak_penerima: w });
    return () => w.buang();
  }, [w]);

  useFrame((_, delta) => {
    const g = kumpulan.current;
    if (!g) return;
    const dt = Math.min(delta, 0.1);
    const k = s.current;
    const pemain = playerMutable.pos;
    k.t += dt;
    const tukar = (b: Babak) => {
      k.babak = b;
      k.t = 0;
    };
    if (active && (k.babak === "dalam" || k.babak === "balik") && !reaction) {
      if (k.babak === "dalam") {
        if (k.t < SERAH.ketuk || !g.visible) g.position.set(depan.x, depan.y, depan.z);
        k.arah = 0;
      }
      if (serah.mula > 0 && performance.now() - serah.mula < SERAH.buka * 1000) k.t = 0;
      else tukar("keluar");
    }
    if (reaction && !k.punya && k.babak !== "pegang" && k.babak !== "balik") {
      const sumber = scene.getObjectByName("parcel-grip");
      if (sumber && kotak.current) {
        k.mula.copy(sumber.matrixWorld);
        // Semua parsel lawatan ini bertukar tangan sekali; parsel alamat lain kekal pada kurier.
        const bil = Math.max(1, k.bil - parselDiTangan());
        const guni = carryKind(bil) === "sack" ? sumber.getObjectByName("parcel-sack") : undefined;
        const isi = guni ? [guni] : sumber.children.slice(0, bil);
        kotak.current.clear();
        for (const o of isi) {
          const salinan = o.clone();
          salinan.visible = true;
          salinan.traverse((x) => {
            x.castShadow = true;
          });
          kotak.current.add(salinan);
        }
        k.skala = skalaParsel();
        k.punya = true;
        k.terbalik = Math.abs(q.setFromRotationMatrix(k.mula).dot(g.getWorldQuaternion(qi))) < 0.7;
      }
      if (k.babak === "dalam") {
        g.position.set(pemain.x, surfaceLift(pemain.x, pemain.z - JARAK_SERAH), pemain.z - JARAK_SERAH);
        w.letak();
      }
      tukar("pegang");
    }
    if (active && !reaction) k.bil = parselDiTangan();
    if (!active && !reaction && (k.babak === "keluar" || k.babak === "tunggu")) tukar("balik");
    if (k.babak === "pegang" && k.t > SERAH.simpan) tukar("balik");

    const pulang = k.babak === "balik";
    const sasarX = pulang ? depan.x : pemain.x;
    const sasarZ = pulang ? depan.z : pemain.z - JARAK_SERAH;
    const dx = sasarX - g.position.x;
    const dz = sasarZ - g.position.z;
    const baki = Math.hypot(dx, dz);
    let hadap = 0;
    if (k.babak === "keluar" || pulang) {
      if (baki > 0.03) {
        // Perlahan pada langkah terakhir, bukan berhenti mengejut.
        const langkah = Math.min(baki, dt * Math.min(LAJU, 0.35 + baki * 1.9, pulang ? 0.4 + k.t * 1.6 : LAJU));
        if (!pulang || Math.abs(Math.sin((k.arah - Math.atan2(dx, dz)) / 2)) < 0.5) {
          g.position.x += (dx / baki) * langkah;
          g.position.z += (dz / baki) * langkah;
        }
        hadap = baki > 0.35 ? Math.atan2(dx, dz) : 0;
      } else if (pulang) {
        k.babak = "dalam";
        k.punya = false;
      } else tukar("tunggu");
    }
    const beza = Math.atan2(Math.sin(hadap - k.arah), Math.cos(hadap - k.arah));
    k.arah += THREE.MathUtils.clamp(beza * (1 - Math.exp(-dt * 7)), -4.5 * dt, 4.5 * dt);
    g.rotation.y = k.arah;
    g.position.y = depan.aras(g.position.x, g.position.z);

    const dekatPintu = Math.hypot(g.position.x - depan.x, g.position.z - depan.z);
    const hilang = k.babak === "dalam" || (pulang && dekatPintu < 0.6);
    k.tampak = THREE.MathUtils.clamp(k.tampak + (hilang ? -dt : dt) / 0.3, 0, 1);
    const tadi = g.visible;
    g.visible = k.tampak > 0.01;
    if (!g.visible) {
      if (kotak.current) kotak.current.visible = false;
      return;
    }
    if (!tadi) w.letak();

    const serahkan = k.babak === "pegang";
    const jumpa = k.babak === "tunggu" || serahkan;
    const giliran = k.babak === "tunggu" && k.t % 6.4 < 2.9;
    const terima = serahkan && k.t > 0.7 && k.t < 2;
    const aksi: NamaKlip | null = k.babak === "tunggu" ? (giliran ? "cakap" : "dengar") : null;
    w.kemas(delta, {
      mod: "kaki",
      aksi: cash ? null : aksi,
      bercakap: giliran || terima,
      senyum: reaction === "lewat" ? -0.7 : !receive && active ? -0.4 : reaction || jumpa ? 0.75 : 0.3,
      bawa: k.punya,
      pandang: pulang ? null : v.set(pemain.x, pemain.y + 1.6, pemain.z),
      tanah: depan.aras,
    });
    w.genggam.fill(null);
    let kanan = false;
    if (k.punya && kotak.current) {
      // Kotak bergerak dari tangan kurier ke dada; tangan penghuni mengikutinya sepanjang jalan.
      const f = THREE.MathUtils.smootherstep(k.t, 0.32, 0.95);
      const kk = kotak.current;
      const dada = g.localToWorld(v.set(0, 0.93 + 0.13 * k.skala, 0.19 + 0.16 * k.skala));
      kk.scale.setScalar(k.skala);
      kk.position.setFromMatrixPosition(k.mula).lerp(dada, serahkan ? f : 1);
      q.setFromRotationMatrix(k.mula);
      // Kotak simetri: pilih arah terdekat supaya ia tidak berpusing di tangan.
      g.getWorldQuaternion(qi);
      if (k.terbalik) qi.multiply(PUSING);
      kk.quaternion.copy(q).slerp(qi, serahkan ? f : 1);
      kk.visible = k.tampak > 0.5;
      kk.updateMatrixWorld(true);
      const arahKotak = g.worldToLocal(kk.position.clone());
      for (const sisi of [1, -1] as const) {
        const titik = g.localToWorld(
          v.set(arahKotak.x + sisi * (0.21 * k.skala + 0.028), arahKotak.y - 0.055 * k.skala, arahKotak.z - 0.05),
        );
        capai(w, g, sisi, titik);
        w.genggam[sisi === 1 ? 0 : 1] = 0.3;
      }
      kanan = true;
    } else if (cash && jumpa) {
      capai(w, g, -1, g.localToWorld(v.set(-0.31, 1.2, 0.42)), -1.75, 0);
      w.genggam[1] = 0.55;
      kanan = true;
    }
    wangRef.visible = cash && jumpa;
    w.siapkanTangan(k.punya, kanan);
    w.kelegapan(k.tampak);
    if (kotak.current && !k.punya) kotak.current.visible = false;
  });
  return (
    <>
      <group ref={kumpulan} name={`penerima-${spot.id}`} position={[depan.x, depan.y, depan.z]} visible={false}>
        <primitive object={w.akar} />
      </group>
      <group ref={kotak} visible={false} />
    </>
  );
}

/** Pekerja di alamat industri menunggu kotak pukal di hadapan pintu. */
function Pekerja({ id, x, z, nama }: { id: string; x: number; z: number; nama: string }) {
  const orang = useGLTF(assetUrl(failOrang(nama)));
  const gerak = useGLTF(assetUrl(failOrang(`gerak-${nama.split("-")[1][0]}`)));
  const w = useMemo(() => new Watak(orang.scene, gerak), [orang, gerak]);
  useEffect(() => {
    w.hidupkan();
    return () => w.buang();
  }, [w]);
  useFrame((_, dt) => {
    const p = playerMutable.pos;
    const jarak = Math.hypot(p.x - x, p.z - z);
    if (jarak > 60) return;
    w.kemas(dt, { mod: "kaki", senyum: 0.3, pandang: jarak < 7 ? v.set(p.x, p.y + 1.6, p.z) : null });
    w.siapkanTangan(false);
  });
  return (
    <group name={`penerima-${id}`} position={[x, surfaceLift(x, z), z]}>
      <primitive object={w.akar} />
    </group>
  );
}

export default function Penerima() {
  const { residents, workers } = useReceivers(SERAH.reaksi * 1000);
  return (
    <group>
      {residents.map(({ preview: _, ...r }) => {
        const jenis = premiseOf(r.spot.id);
        const pilihan = PAKAIAN[receiverOutfit(jenis)];
        const nombor = Number(r.spot.id.replace(/\D/g, "")) || 0;
        return (
          <Suspense key={r.spot.id} fallback={null}>
            <Penghuni {...r} jenis={jenis} nama={pilihan[nombor % pilihan.length]} />
          </Suspense>
        );
      })}
      {workers.map((s, i) => (
        <Suspense key={s.id} fallback={null}>
          <Pekerja {...s} nama={PAKAIAN["baju-kerja"][i % 2]} />
        </Suspense>
      ))}
    </group>
  );
}
