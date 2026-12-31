import { type Reaction, type Spot, useReceivers } from "@/delivery/Receiver";
import { isBulk } from "@/delivery/bulk";
import { carryKind, inHand } from "@/delivery/carry";
import { receiverOutfit } from "@/delivery/receiver-look";
import { assetUrl } from "@/lib/asset-url";
import { useDeliveryStore } from "@/store/delivery";
import { type PremiseKind, jantinaPenerima, premiseOf } from "@/world/premises";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  BULK_BOX_SIZE,
  GENGGAM_BEG,
  LUBANG_PUKAL,
  PEGANG,
  PEMEGANG_BAKUL,
  sackSize,
  tapakBeg,
  tapakTangan,
} from "../parcel-pose";
import { buatPintu, pintuDekat, sasaranPintu } from "../pintu-masuk";
import { jenisDiTangan, parselDiTangan, skalaParsel } from "../player/muatan";
import { playerMutable } from "../player/state";
import { Pertukaran, tanganBayar } from "../player/tangan-bayar";
import { surfaceLift } from "../surface-lift";
import { failOrang } from "./WatakKurier";
import { capai, capaiPose } from "./capai";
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
/** Satu alamat, satu orang: penerima yang sama tidak muncul di dua kedai. */
const ORANG: Readonly<Record<string, string>> = {
  "zone-delivery-1": "terima-p1",
  "zone-delivery-2": "chef-p",
  "zone-delivery-3": "kerja-l",
  "zone-delivery-4": "terima-l2",
  "zone-delivery-5": "doktor-p",
  "zone-delivery-6": "chef-l",
  "zone-delivery-7": "awam-l4",
  "zone-delivery-8": "awam-l2",
  "zone-delivery-9": "terima-p2",
};
const LAJU = 1.25;
/** Jarak berdiri bertentangan: dua lengan yang menghulur bertemu di kotak. */
const JARAK_SERAH = 0.8;
/** Penghuni berundur ke jarak ini selepas memegang kotak, memberi ruang kurier melambai. */
const JARAK_UNDUR = 1.2;

/** Di kedai yang terbuka tiada pintu untuk menyembunyikannya: penghuni kekal di dalam sehingga kurier sejauh ini. */
const JARAK_BEREDAR = 16;

const v = new THREE.Vector3();
const q = new THREE.Quaternion();
const qi = new THREE.Quaternion();
const tapak = new THREE.Quaternion();
const PUSING = new THREE.Quaternion(0, 1, 0, 0);
const putar = new THREE.Quaternion();
const arahJari = new THREE.Vector3();
const PAKSI_Y = new THREE.Vector3(0, 1, 0);
/** Genggaman beg makanan dalam ruang penghuni: ketika menyambut, dan selepas diturunkan ke sisi. */
const SAMBUT_BEG = new THREE.Vector3(-0.15, 1.06, 0.42);
const SISI_BEG = new THREE.Vector3(-0.27, 0.8, 0.06);

const KOSONG = new THREE.Object3D();

interface Prop {
  spot: Spot;
  jenis: PremiseKind;
  nama: string;
  active: boolean;
  receive: boolean;
  cash: boolean;
  reaction?: Reaction["kind"];
  /** Pekerja sudah menunggu di luar; ia kembali ke tempatnya jika serahan dibatalkan. */
  luar?: boolean;
  /** Dipanggil apabila penghuni mula menunggu di dalam kedai, dan apabila dia sudah tiada. */
  onTinggal?: (spot: Spot | undefined) => void;
}

/** `hampiri`: parsel sudah diserahkan sebelum penghuni sampai; kurier masih memegangnya. */
type Babak = "dalam" | "keluar" | "tunggu" | "hampiri" | "pegang" | "balik" | "kedai";

/** Penghuni: di dalam sehingga dipanggil, keluar, bercakap, mengambil kotak, kemudian masuk semula. */
function Penghuni({ spot, jenis, nama, active, receive, cash, reaction, luar, onTinggal }: Prop) {
  const orang = useGLTF(assetUrl(failOrang(nama)));
  const gerak = useGLTF(assetUrl(failOrang(`gerak-${nama.split("-")[1][0]}`)));
  const scene = useThree((s) => s.scene);
  const kumpulan = useRef<THREE.Group>(null);
  const kotak = useRef<THREE.Group>(null);
  const depan = useMemo(() => pintu(jenis, spot.x, spot.z), [spot, jenis]);
  const w = useMemo(() => new Watak(orang.scene, gerak, { lutsinar: true }), [orang, gerak]);
  useSediaShader(w.akar);
  const daun = useMemo(() => {
    const d = depan.laluan.daun && buatPintu(depan.laluan.daun);
    d?.akar.position.add(new THREE.Vector3(spot.x, surfaceLift(spot.x, spot.z), spot.z));
    return d;
  }, [depan, spot]);
  useEffect(() => () => daun?.buang(), [daun]);
  useSediaShader(daun?.akar ?? KOSONG);
  const tukarWang = useMemo(() => new Pertukaran(), []);
  useEffect(() => () => tukarWang.buang(), [tukarWang]);
  const tunggu = luar ? { x: spot.x, y: depan.aras(spot.x, spot.z), z: spot.z } : depan;
  const s = useRef({
    babak: "dalam" as Babak,
    t: 0,
    tampak: 0,
    arah: 0,
    mula: new THREE.Matrix4(),
    asal: new THREE.Vector3(),
    menahan: false,
    punya: false,
    bil: 0,
    skala: 1,
    pukal: false,
    beg: false,
    pintu: 0,
    pegang: { jenis: "kotak" as keyof typeof PEGANG, x: 0.21, y: -0.13 },
    terbalik: false,
  });
  useEffect(() => {
    w.hidupkan();
    if (import.meta.env.DEV) Object.assign(window, { __watak_penerima: w });
    return () => {
      if (s.current.menahan) serah.menunggu = false;
      w.buang();
    };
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
    if (active && (k.babak === "dalam" || k.babak === "balik" || k.babak === "kedai") && !reaction) {
      if (k.babak === "dalam") {
        if (k.t < SERAH.salam || !g.visible) g.position.set(tunggu.x, tunggu.y, tunggu.z);
        k.arah = 0;
      }
      if (serah.mula > 0 && performance.now() - serah.mula < SERAH.buka * 1000) k.t = 0;
      else tukar("keluar");
    }
    const selesai = k.babak === "pegang" || k.babak === "balik" || k.babak === "kedai";
    if (reaction && !k.punya && k.babak !== "hampiri" && !selesai) {
      k.asal.copy(pemain);
      const sumber = scene.getObjectByName("parcel-grip");
      if (sumber && kotak.current) {
        k.mula.copy(sumber.matrixWorld);
        // Semua parsel lawatan ini bertukar tangan sekali; parsel alamat lain kekal pada kurier.
        const bil = Math.max(1, k.bil - parselDiTangan());
        const beg = k.beg ? sumber.getObjectByName("beg-makanan") : undefined;
        const guni = carryKind(bil) === "sack" ? sumber.getObjectByName("parcel-sack") : undefined;
        const pukal = k.pukal ? sumber.getObjectByName("bulk-carry") : undefined;
        const isi = beg ? [beg] : pukal ? [pukal] : guni ? [guni] : sumber.children.slice(0, bil);
        kotak.current.clear();
        for (const o of isi) {
          const salinan = o.clone();
          salinan.visible = true;
          salinan.traverse((x) => {
            x.castShadow = true;
          });
          kotak.current.add(salinan);
        }
        k.skala = pukal || beg ? 1 : skalaParsel();
        const bakul = guni && sackSize(bil);
        if (bakul && k.skala < 1) k.skala *= 0.58 / bakul.width;
        k.pegang = pukal
          ? { jenis: "pukal", x: BULK_BOX_SIZE[0] / 2, y: LUBANG_PUKAL }
          : bakul
            ? { jenis: "bakul", x: bakul.width * PEMEGANG_BAKUL.x, y: bakul.height * PEMEGANG_BAKUL.y }
            : { jenis: "kotak", x: 0.21, y: -0.13 };
        k.punya = true;
        g.getWorldQuaternion(qi);
        if (beg) qi.multiply(putar.setFromAxisAngle(PAKSI_Y, Math.PI / 2));
        k.terbalik = Math.abs(q.setFromRotationMatrix(k.mula).dot(qi)) < 0.7;
      }
      if (k.babak === "dalam" && !luar) {
        g.position.set(pemain.x, surfaceLift(pemain.x, pemain.z - JARAK_SERAH), pemain.z - JARAK_SERAH);
        w.letak();
      }
      tukar("hampiri");
    }
    if (active && !reaction) {
      k.bil = parselDiTangan();
      k.beg = jenisDiTangan() === "beg";
      const { session } = useDeliveryStore.getState();
      const dipegang = inHand(session);
      k.pukal = session.cargo.some((p) => isBulk(p) && dipegang.includes(p.id));
    }
    if (!active && !reaction && (k.babak === "keluar" || k.babak === "tunggu")) tukar("balik");
    if (k.babak === "pegang" && k.t > SERAH.simpan) tukar("balik");

    const terbuka = !luar && !depan.laluan.daun && Math.hypot(pemain.x - spot.x, pemain.z - spot.z) < JARAK_BEREDAR;
    const pulang = k.babak === "balik";
    const masuk = pulang && (k.punya || !luar);
    const akhir = pulang ? (masuk ? depan : tunggu) : { x: pemain.x, z: pemain.z - JARAK_SERAH };
    const sasar = pulang && !masuk ? tunggu : sasaranPintu(g.position, spot, depan.laluan, masuk, akhir);
    const dx = sasar.x - g.position.x;
    const dz = sasar.z - g.position.z;
    const baki = Math.hypot(dx, dz);
    // Mulut pintu hanya dilalui; langkah tidak diperlahankan di situ.
    const jauh = Math.max(baki, Math.hypot(akhir.x - g.position.x, akhir.z - g.position.z));
    let hadap = 0;
    // Kurier yang sudah beredar tidak lagi menunggu dengan kotak di tangan.
    const beredar = Math.hypot(pemain.x - k.asal.x, pemain.z - k.asal.z) > 0.12;
    if (k.babak === "hampiri" && (beredar || k.t > 3)) tukar("pegang");
    if (k.babak === "keluar" || k.babak === "hampiri" || pulang) {
      // Di dalam kedai dia berhenti sebelum berpaling; kotak diletak semasa dia masih membelakangi jalan.
      if (baki > (pulang && terbuka && jauh < 0.36 ? 0.36 : 0.03)) {
        // Perlahan pada langkah terakhir, bukan berhenti mengejut.
        const langkah = Math.min(baki, dt * Math.min(LAJU, 0.35 + jauh * 1.9, pulang ? 0.4 + k.t * 1.6 : LAJU));
        if (!pulang || Math.abs(Math.sin((k.arah - Math.atan2(dx, dz)) / 2)) < 0.5) {
          g.position.x += (dx / baki) * langkah;
          g.position.z += (dz / baki) * langkah;
        }
        hadap = jauh > 0.35 ? Math.atan2(dx, dz) : 0;
      } else if (pulang && terbuka) {
        k.punya = false;
        tukar("kedai");
        onTinggal?.(spot);
      } else if (pulang) {
        k.babak = "dalam";
        k.punya = false;
        g.position.set(tunggu.x, tunggu.y, tunggu.z);
      } else tukar(k.babak === "hampiri" ? "pegang" : "tunggu");
    }
    if (k.babak === "pegang" && !beredar && k.t > 0.95 && pemain.z - g.position.z < JARAK_UNDUR)
      g.position.z -= dt * 0.7;
    const beza = Math.atan2(Math.sin(hadap - k.arah), Math.cos(hadap - k.arah));
    k.arah += THREE.MathUtils.clamp(beza * (1 - Math.exp(-dt * 7)), -4.5 * dt, 4.5 * dt);
    g.rotation.y = k.arah;
    g.position.y = depan.aras(g.position.x, g.position.z);
    if (active || reaction) {
      serah.mata.set(g.position.x, g.position.y + 1.6, g.position.z);
      serah.masaMata = performance.now();
    }

    if (daun && depan.laluan.daun) {
      const buka = (k.babak === "keluar" || pulang) && pintuDekat(g.position, spot, depan.laluan.daun, pulang);
      k.pintu = THREE.MathUtils.clamp(k.pintu + (buka ? dt : -dt) / 0.5, 0, 1);
      daun.buka(k.pintu);
    }
    const dekatPintu = Math.hypot(g.position.x - depan.x, g.position.z - depan.z);
    const hilang = luar
      ? pulang && k.punya && dekatPintu < 0.6
      : k.babak === "dalam" || (!terbuka && (k.babak === "kedai" || (pulang && dekatPintu < 0.6)));
    k.tampak = THREE.MathUtils.clamp(k.tampak + (hilang ? -dt : dt) / 0.3, 0, 1);
    const tadi = g.visible;
    g.visible = k.tampak > 0.01;
    if (!g.visible) {
      if (kotak.current) kotak.current.visible = false;
      if (k.babak === "kedai") {
        k.babak = "dalam";
        onTinggal?.(undefined);
      }
      return;
    }
    if (!tadi) w.letak();

    const serahkan = k.babak === "pegang";
    const memegang = k.punya && k.babak !== "hampiri";
    // Beberapa penghuni boleh wujud serentak: hanya yang menahan kurier boleh melepaskannya.
    const menahan = k.babak === "hampiri" || (serahkan && k.t < 0.4 && !beredar);
    if (menahan || k.menahan) serah.menunggu = menahan;
    k.menahan = menahan;
    const jumpa = k.babak === "tunggu" || serahkan;
    const giliran = k.babak === "tunggu" && k.t % 6.4 < 2.9;
    const terima = serahkan && k.t > 0.7 && k.t < 2;
    const bayaran = tukarWang.kemas(dt, g, cash && jumpa, active && !reaction && k.babak === "tunggu");
    const aksi: NamaKlip | null = k.babak === "tunggu" ? (giliran ? "cakap" : "dengar") : null;
    w.kemas(delta, {
      mod: "kaki",
      aksi: bayaran ? null : aksi,
      bercakap: giliran || terima,
      senyum: reaction === "lewat" ? -0.7 : !receive && active ? -0.4 : reaction || jumpa ? 0.75 : 0.3,
      bawa: memegang,
      pandang: pulang ? null : v.set(pemain.x, pemain.y + 1.6, pemain.z),
      tanah: depan.aras,
    });
    w.genggam.fill(null);
    let kanan = false;
    if (k.punya && kotak.current) {
      // Kotak bergerak dari tangan kurier ke dada; tangan penghuni mengikutinya sepanjang jalan.
      const f = THREE.MathUtils.smootherstep(k.t, 0.32, 0.95);
      const kk = kotak.current;
      // Beg disambut dengan satu tangan, kemudian dibiarkan tergantung di sisi.
      const turun = serahkan ? THREE.MathUtils.smootherstep(k.t, 1.15, 1.95) : 1;
      const dada = g.localToWorld(
        k.beg ? v.lerpVectors(SAMBUT_BEG, SISI_BEG, turun) : v.set(0, 0.93 + 0.13 * k.skala, 0.19 + 0.16 * k.skala),
      );
      kk.scale.setScalar(k.skala);
      kk.position.setFromMatrixPosition(k.mula).lerp(dada, memegang ? (serahkan ? f : 1) : 0);
      q.setFromRotationMatrix(k.mula);
      // Kotak simetri: pilih arah terdekat supaya ia tidak berpusing di tangan.
      g.getWorldQuaternion(qi);
      if (k.beg) qi.multiply(putar.setFromAxisAngle(PAKSI_Y, ((memegang ? 1 - turun : 1) * Math.PI) / 2));
      if (k.terbalik) qi.multiply(PUSING);
      kk.quaternion.copy(q).slerp(qi, memegang ? (serahkan ? f : 1) : 0);
      kk.visible = !memegang || k.tampak > 0.5;
      kk.updateMatrixWorld(true);
      const arahKotak = g.worldToLocal(kk.position.clone());
      if (k.beg && memegang) {
        g.localToWorld(v.copy(arahKotak));
        tapakBeg(-1, turun, tapak);
        g.getWorldQuaternion(qi).multiply(tapak);
        v.sub(arahJari.set(GENGGAM_BEG.dalam, -GENGGAM_BEG.jauh, 0).applyQuaternion(qi));
        capai(w, g, -1, v, undefined, undefined, tapak);
        w.genggam[1] = GENGGAM_BEG.lengkung * f;
      }
      const p = PEGANG[k.pegang.jenis];
      for (const sisi of memegang && !k.beg ? ([1, -1] as const) : []) {
        const titik = g.localToWorld(
          v.set(
            arahKotak.x + sisi * (k.pegang.x * k.skala + p.luar),
            arahKotak.y + k.pegang.y * k.skala - p.bawah,
            arahKotak.z - p.belakang,
          ),
        );
        capai(w, g, sisi, titik, undefined, undefined, tapakTangan(sisi, p.naik, p.masuk, tapak));
        w.genggam[sisi === 1 ? 0 : 1] = p.genggam;
      }
      kanan = memegang;
    } else if (bayaran) {
      capaiPose(w, g, -1, tanganBayar.pelanggan.titik, tanganBayar.pelanggan.putar);
      w.genggam[1] = tanganBayar.pelanggan.genggam;
      kanan = true;
    }
    w.siapkanTangan(memegang && !k.beg, kanan);
    w.kelegapan(k.tampak);
    if (kotak.current && !k.punya) kotak.current.visible = false;
  });
  return (
    <>
      <group ref={kumpulan} name={`penerima-${spot.id}`} position={[tunggu.x, tunggu.y, tunggu.z]} visible={false}>
        <primitive object={w.akar} />
      </group>
      <group ref={kotak} visible={false} />
      <primitive object={tukarWang.akar} />
      {daun && <primitive object={daun.akar} />}
    </>
  );
}

export default function Penerima() {
  const { residents, penyambut } = useReceivers(SERAH.reaksi * 1000);
  const [tinggal, setTinggal] = useState<Spot>();
  const semua: Omit<Prop, "jenis" | "nama">[] = residents.map(({ preview: _, ...r }) => r);
  if (tinggal && !residents.some((r) => r.spot.id === tinggal.id))
    semua.push({ spot: tinggal, active: false, receive: false, cash: false });
  return (
    <group>
      {semua.map((r) => {
        const jenis = premiseOf(r.spot.id);
        const jantina = `-${jantinaPenerima(r.spot.id)}`;
        const pilihan = PAKAIAN[receiverOutfit(jenis)].filter((nama) => nama.includes(jantina));
        const nombor = Number(r.spot.id.replace(/\D/g, "")) || 0;
        return (
          <Suspense key={r.spot.id} fallback={null}>
            <Penghuni
              {...r}
              jenis={jenis}
              nama={ORANG[r.spot.id] ?? pilihan[nombor % pilihan.length]}
              onTinggal={setTinggal}
            />
          </Suspense>
        );
      })}
      {penyambut.map((r) => (
        <Suspense key={r.spot.id} fallback={null}>
          <Penghuni {...r} luar jenis={premiseOf(r.spot.id)} nama={PAKAIAN["baju-kerja"][0]} />
        </Suspense>
      ))}
    </group>
  );
}
