import { assetUrl } from "@/lib/asset-url";
import { muat } from "@/warehouse/muat-gudang";
import { type Angkut, TEMPAT, gayaPekerja, naikPalet } from "@/warehouse/pekerja";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { HENDAL, setBarang } from "../barang-gudang";
import { BULK_BOX_SIZE, LUBANG_PUKAL, PEGANG, tapakTangan } from "../parcel-pose";
import { playerMutable } from "../player/state";
import { surfaceLift } from "../surface-lift";
import { failOrang } from "./WatakKurier";
import { capai } from "./capai";
import { Watak } from "./orang";
import { useSediaShader } from "./sedia-shader";
import { terangGudang } from "./terang-gudang";

const ORANG = ["kerja-l", "kerja-p"];
const JAUH = 75;
/** Pusat barang di hadapan dada; `turun` ialah gerakan memasukkannya ke dalam kenderaan. */
const DADA: Record<Exclude<Angkut, "palet">, { y: number; z: number; x: number; pegangY: number }> = {
  kotak: { y: 1.02, z: 0.35, x: 0.21, pegangY: -0.13 },
  pukal: { y: 1.0, z: 0.4, x: BULK_BOX_SIZE[0] / 2, pegangY: LUBANG_PUKAL },
};

const titik = new THREE.Vector3();
const pandang = new THREE.Vector3();
const tapak = new THREE.Quaternion();
const lembut = THREE.MathUtils.smootherstep;

function Seorang({ nombor }: { nombor: number }) {
  const nama = ORANG[nombor];
  const orang = useGLTF(assetUrl(failOrang(nama)));
  const gerak = useGLTF(assetUrl(failOrang(`gerak-${nama.split("-")[1]}`)));
  const w = useMemo(() => new Watak(orang.scene, gerak, { dalaman: true }), [orang, gerak]);
  useSediaShader(w.akar);
  const barang = useMemo(setBarang, []);
  const kumpulan = useRef<THREE.Group>(null);
  const arah = useRef(Math.PI);
  useEffect(() => {
    w.hidupkan();
    return () => {
      w.buang();
      barang.buang();
    };
  }, [w, barang]);

  useFrame((_, delta) => {
    const g = kumpulan.current;
    if (!g) return;
    const pemain = playerMutable.pos;
    g.visible = Math.hypot(pemain.x - TEMPAT[0].x, pemain.z - TEMPAT[0].z) < JAUH;
    if (!g.visible) return;
    const dt = Math.min(delta, 0.1);
    const k = gayaPekerja(muat.rancangan, nombor, muat.t);
    const beza = Math.atan2(Math.sin(k.arah - arah.current), Math.cos(k.arah - arah.current));
    arah.current += beza * (1 - Math.exp(-dt * 8));
    g.position.set(k.x, surfaceLift(k.x, k.z), k.z);
    g.rotation.y = arah.current;
    g.updateMatrixWorld(true);

    terangGudang(w.cahayaDalam, g);

    const jenis = k.bawa?.jenis ?? null;
    barang.tunjuk(jenis, k.troli, naikPalet(k));
    const memegang = !!jenis || k.troli;
    const dekat = Math.hypot(pemain.x - k.x, pemain.z - k.z) < 5;
    // Barang dihulur ke dalam but sebelum tangan melepaskannya.
    const masuk = k.babak === "letak" && jenis !== "palet" ? lembut(k.t, 0.1, 0.7) * (1 - lembut(k.t, 0.85, 1.1)) : 0;
    w.tunduk =
      k.babak === "letak" ? masuk * 0.6 : k.babak === "ambil" ? Math.sin(Math.min(1, k.t / 0.9) * Math.PI) * 0.7 : 0;
    w.kemas(delta, {
      mod: "kaki",
      aksi: k.babak === "siap" && !k.troli ? "lambai" : null,
      senyum: k.babak === "siap" ? 0.8 : 0.25,
      bawa: memegang,
      pandang: dekat && !memegang ? pandang.set(pemain.x, pemain.y + 1.6, pemain.z) : null,
      tanah: surfaceLift,
    });
    w.genggam.fill(null);
    if (k.troli) {
      for (const sisi of [1, -1] as const) {
        g.localToWorld(titik.set(sisi * HENDAL.x, HENDAL.y + 0.03, HENDAL.z - 0.06));
        capai(w, g, sisi, titik, -1.35, 0);
        w.genggam[sisi === 1 ? 0 : 1] = 0.9;
      }
    } else if (jenis && jenis !== "palet") {
      const d = DADA[jenis];
      const o = barang.isi[jenis];
      o.position.set(0, d.y + masuk * 0.02, d.z + masuk * 0.3);
      const p = PEGANG[jenis];
      for (const sisi of [1, -1] as const) {
        g.localToWorld(titik.set(sisi * (d.x + p.luar), o.position.y + d.pegangY - p.bawah, o.position.z - p.belakang));
        capai(w, g, sisi, titik, undefined, undefined, tapakTangan(sisi, p.naik, p.masuk, tapak));
        w.genggam[sisi === 1 ? 0 : 1] = p.genggam;
      }
    }
    w.siapkanTangan(memegang, memegang);
  });
  return (
    <group ref={kumpulan} name={`pekerja-${nombor}`} position={[TEMPAT[nombor].x, 0, TEMPAT[nombor].z]}>
      <primitive object={w.akar} />
      <primitive object={barang.kumpulan} />
    </group>
  );
}

/** Pekerja gudang dalam rupa realistik. */
export default function PekerjaGudang({ orang }: { orang: number }) {
  return ORANG.slice(0, orang).map((nama, i) => (
    <Suspense key={nama} fallback={null}>
      <Seorang nombor={i} />
    </Suspense>
  ));
}
