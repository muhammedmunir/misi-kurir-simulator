import { isPallet } from "@/delivery/pallet";
import { assetUrl } from "@/lib/asset-url";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { scooterLightingOn } from "@/world/daytime";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { steeringAngle } from "../driving";
import { boarding } from "../motor-transition";
import { readInput } from "../player/input";
import { playerMutable } from "../player/state";
import { rideFit } from "../ride-fit";
import { RIDER_STEER_ANGLE } from "../rider-ik";
import { Gantungan } from "./gantungan";
import { buatKapcai } from "./kapcai";
import { DATA, MODEL, bahagian, bahanAsal, bahanKaca, bahanKenderaan, failJalan, seragamKenderaan } from "./kenderaan";
import { buatEkor, buatEngkol, buatKotak, buatLampuLori, buatPalet, buatPlat } from "./kenderaan-bahagian";
import { KABIN, ukuranTunggang } from "./kenderaan-ukuran";
import { buatRodaDua } from "./roda-dua";
import { useSediaShader } from "./sedia-shader";

const kapKelas = (g: THREE.BufferGeometry, m: THREE.Material, bayang = true) => {
  const x = new THREE.Mesh(g, m);
  if (!bayang) x.userData.noShadow = true;
  return x;
};

/** Cat yang ditukar daripada warna asal model. */
const WARNA: Partial<Record<string, string>> = { "gen-2-matic": "#126a66" };

/** Kabin: tempat duduk, papan pemuka dan stereng yang berpusing. */
function buatKabin(
  adegan: THREE.Object3D,
  kabin: NonNullable<ReturnType<typeof ukuranTunggang>["cabin"]>,
  nama: string,
) {
  const g = bahagian(adegan);
  const bahan: Record<string, THREE.Material> = {};
  adegan.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) bahan[m.name] = m.material as THREE.Material;
  });
  const akar = new THREE.Group();
  akar.userData.noShadow = true;
  // Kusyen berada 9 cm di bawah sendi pinggul.
  const y = kabin.hip + 0.165;
  const baris = nama === "hatchback" || nama === "sedan" ? [0, -0.86] : [0];
  const tempat = baris.flatMap((dz) => [kabin.x, -kabin.x].map((x) => [x, kabin.seatZ - 0.06 + dz]));
  const kerusi = new THREE.InstancedMesh(g.kerusi, bahan.kerusi, tempat.length);
  tempat.forEach(([x, z], i) => kerusi.setMatrixAt(i, new THREE.Matrix4().setPosition(x, y, z)));
  const papan = new THREE.Mesh(g.papan, bahan.papan);
  // Bahagian atas papan pemuka separas bawah stereng; hujungnya berhenti di pangkal cermin depan.
  papan.position.set(0, kabin.wheelY - 0.38, kabin.wheelZ - 0.05);
  papan.scale.set((kabin.edge * 2 - 0.26) / 1.344, 0.92, (KABIN[nama].kaca - kabin.wheelZ) / 0.7);
  const stereng = new THREE.Group();
  stereng.position.set(kabin.x, kabin.wheelY, kabin.wheelZ);
  stereng.rotation.x = 0.49;
  const roda = new THREE.Mesh(g.stereng, bahan.stereng);
  stereng.add(roda);
  akar.add(kerusi, papan, stereng);
  return { akar, roda };
}

function bina(id: string, adegan: THREE.Object3D, kabinAdegan: THREE.Object3D, palet: number) {
  const nama = MODEL[id];
  const d = DATA[nama];
  const ukur = ukuranTunggang(id);
  const g = bahagian(adegan);
  const asal = bahanAsal(adegan);
  const s = seragamKenderaan();
  const kereta = !!ukur.cabin;
  const cat = WARNA[nama] ? new THREE.Color(WARNA[nama]) : undefined;
  const akar = new THREE.Group();
  akar.name = "player-vehicle";
  const badan = bahanKenderaan(asal, "badan", s, { catAsal: d.cat, cat });
  akar.add(kapKelas(g.badan, badan));
  akar.add(buatPlat(d, "MKS 2057", !kereta));
  const buang: THREE.Material[] = [badan];

  let pintu: THREE.Group | null = null;
  let kabin: ReturnType<typeof buatKabin> | null = null;
  if (ukur.cabin) {
    kabin = buatKabin(kabinAdegan, ukur.cabin, nama);
    const kaca = bahanKaca(asal, s, false);
    const kacaPintu = bahanKaca(asal, s, true);
    const panel = bahanKenderaan(asal, "pintu", s, { catAsal: d.cat });
    pintu = new THREE.Group();
    pintu.add(kapKelas(g.badan, panel), kapKelas(g.badan, kacaPintu, false));
    pintu.visible = false;
    akar.add(kabin.akar, kapKelas(g.badan, kaca, false), pintu);
    buang.push(kaca, kacaPintu, panel);
  }

  // Hendal, garpu dan roda hadapan motor membelok pada paksi kemudi yang condong.
  const hendal = new THREE.Group();
  if (g.stereng) hendal.add(kapKelas(g.stereng, badan));
  if (nama === "kapcai-110") {
    const kapcai = buatKapcai();
    akar.add(kapcai.tetap);
    hendal.add(kapcai.hendal);
    buang.push(...kapcai.bahan);
  }
  hendal.matrixAutoUpdate = false;
  akar.add(hendal);
  const roda = (
    kereta
      ? (["depan-kiri", "depan-kanan", "belakang-kiri", "belakang-kanan"] as const)
      : (["depan", "belakang"] as const)
  ).map((n) => {
    const w = d.roda[n.startsWith("depan") ? 0 : 1];
    const k = new THREE.Group();
    k.matrixAutoUpdate = false;
    k.add(kereta ? kapKelas(g[`roda-${n}`], badan) : buatRodaDua(nama, w, n === "depan"));
    akar.add(k);
    const sisi = n.endsWith("kiri") ? 1 : n.endsWith("kanan") ? -1 : 0;
    return { k, w, depan: n.startsWith("depan"), x: sisi * w.x, sudut: 0 };
  });
  const engkol = d.engkol ? buatEngkol(d.engkol) : null;
  if (engkol) akar.add(engkol.akar);
  const ekor = d.ekor ? buatEkor(d.ekor, d.plat[1]) : nama === "lori" ? buatLampuLori(d.kotak) : null;
  if (ekor) akar.add(ekor.akar);
  const kotak = buatKotak(nama);
  if (kotak) akar.add(kotak);
  const muatan = d.lantai ? buatPalet(palet, d.lantai) : null;
  if (muatan) akar.add(muatan);
  akar.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.userData.noShadow !== true) o.castShadow = o.receiveShadow = true;
  });
  return { akar, d, ukur, s, hendal, roda, engkol, pintu, kabin, ekor, buang };
}

const paksi = new THREE.Vector3();
const belok = new THREE.Matrix4();
const songsang = new THREE.Matrix4();
const m1 = new THREE.Matrix4();
const m2 = new THREE.Matrix4();
const e1 = new THREE.Euler(0, 0, 0, "YXZ");

/** Kenderaan pemain dalam rupa baharu; fizik, bateri dan muatan kekal milik modul permainan. */
export default function KenderaanPemain({ id }: { id: string }) {
  const model = useGLTF(assetUrl(failJalan(MODEL[id])));
  const kabin = useGLTF(assetUrl(failJalan("kabin")));
  const palet = useDeliveryStore((s) => s.session.cargo.filter((p) => isPallet(p) && p.status !== "delivered").length);
  const malam = useGameStateStore((s) => scooterLightingOn(s.settings.rainMode, s.worldMinutes));
  const k = useMemo(() => bina(id, model.scene, kabin.scene, palet), [id, model, kabin, palet]);
  const topi = useGLTF(assetUrl(failJalan("topi")));
  useSediaShader(k.akar, { tambahan: () => topi.scene });
  const gantungan = useMemo(() => new Gantungan(!!k.ukur.cabin), [k]);
  const sorot = useRef<THREE.SpotLight>(null);
  const sasar = useMemo(() => new THREE.Object3D(), []);
  useLayoutEffect(() => {
    rideFit.current = k.ukur;
    // Alat ukur sentuhan tangan dan kaki (dev).
    if (import.meta.env.DEV) Object.assign(window, { __tunggang: rideFit });
    return () => {
      if (rideFit.current === k.ukur) rideFit.current = null;
    };
  }, [k]);
  useEffect(
    () => () => {
      for (const b of k.buang) b.dispose();
    },
    [k],
  );

  useFrame((_, dt) => {
    const p = playerMutable;
    const { motor, transition: t } = p;
    const { ukur, s, d } = k;
    const memandu = !p.onFoot;
    const masuk = memandu ? readInput() : null;
    s.brek.value = Number(
      masuk !== null && !t && (masuk.brake || (Math.abs(masuk.forward) > 0.15 && masuk.forward * motor.speed < 0)),
    );
    s.malam.value = Number(memandu && malam);
    if (k.ekor) k.ekor.bahan.emissiveIntensity = s.malam.value * 0.7 + s.brek.value * 2.6;
    if (sorot.current) sorot.current.intensity = s.malam.value * (ukur.cabin ? 150 : 90);

    gantungan.kemas(Math.min(dt, 0.05), motor.speed, memandu ? p.motorSteer : 0);
    ukur.pitch = gantungan.angguk;
    ukur.roll = gantungan.golek;
    ukur.heave = gantungan.naik;
    // Roda membatalkan gerakan badan supaya kekal berpijak di jalan.
    songsang
      .makeRotationFromEuler(e1.set(ukur.pitch, 0, ukur.roll, "YXZ"))
      .setPosition(0, ukur.heave, 0)
      .invert();

    const steer = memandu ? p.motorSteer : 0;
    if (ukur.axis) {
      const a = ukur.axis;
      paksi.set(0, a.ya - a.y, a.za - a.z).normalize();
      belok
        .makeTranslation(0, a.y, a.z)
        .multiply(m1.makeRotationAxis(paksi, -steer * RIDER_STEER_ANGLE))
        .multiply(m2.makeTranslation(0, -a.y, -a.z));
      k.hendal.matrix.copy(belok);
    }
    for (const r of k.roda) {
      if (k.engkol) r.sudut = p.bicycleWheel;
      else r.sudut = (r.sudut + (motor.speed * Math.min(dt, 0.25)) / r.w.r) % (Math.PI * 2);
      const kemudi = ukur.cabin && r.depan ? -steer * 0.45 : 0;
      m1.makeRotationFromEuler(e1.set(r.sudut, kemudi, 0, "YXZ")).setPosition(r.x, r.w.y, r.w.z);
      if (r.depan && ukur.axis) m1.premultiply(belok);
      r.k.matrix.copy(songsang).multiply(m1);
    }
    k.engkol?.putar(p.bicycleCrank);
    if (k.kabin) k.kabin.roda.rotation.z = steeringAngle(steer);

    if (k.pintu && d.pintu && ukur.cabin) {
      const titik = t?.kind === "mounting" ? t.side : t?.end;
      const buka = t ? boarding(t, true).angle : 0;
      const sisi =
        titik && buka > 0
          ? Math.sign((titik.x - motor.x) * Math.cos(motor.heading) - (titik.z - motor.z) * Math.sin(motor.heading))
          : 0;
      s.sisi.value = sisi;
      k.pintu.visible = sisi !== 0;
      if (sisi) {
        const x = sisi * ukur.cabin.edge;
        const a = -sisi * buka * ukur.cabin.swing;
        k.pintu.rotation.y = a;
        k.pintu.position.set(
          x - (x * Math.cos(a) + d.pintu.z * Math.sin(a)),
          0,
          d.pintu.z - (-x * Math.sin(a) + d.pintu.z * Math.cos(a)),
        );
      }
    }
  });

  const { depan } = k.d.lampu;
  return (
    <>
      <primitive object={k.akar} />
      <primitive object={sasar} position={[0, 0, depan.z + 9]} />
      {malam && (
        <spotLight
          ref={sorot}
          name="vehicle-headlight"
          position={[0, depan.y, depan.z + 0.12]}
          target={sasar}
          color="#ffe9c9"
          intensity={0}
          distance={42}
          angle={k.ukur.cabin ? 0.5 : 0.36}
          penumbra={0.8}
          decay={1.7}
          castShadow={false}
        />
      )}
    </>
  );
}

useGLTF.preload(assetUrl(failJalan("kabin")));
