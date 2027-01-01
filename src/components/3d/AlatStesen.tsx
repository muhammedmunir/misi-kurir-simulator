/** Bahagian stesen dan kenderaan yang bergerak semasa kurier mengisi, mengecas atau menukar bateri. */
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { CHARGE_STATIONS, facingRotation } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { useIsian } from "@/vehicles/isian";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  type IsiSkrin,
  LEBAR_SKRIN,
  PINTU,
  SKRIN_CAS,
  SKRIN_TUKAR,
  TINGGI_SKRIN,
  daunPintu,
  lukisCas,
  lukisKabinet,
  lukisSkrin,
  mukaSkrin,
  mulutTangki,
  pembaca,
  penutupTangki,
  pintuTangki,
  ruangSlot,
} from "./alat-stesen";
import { PUNCA, aksi, bukaan, letakTangki, pembacaKad, skrinPam } from "./player/aksi-stesen";
import { playerMutable } from "./player/state";

const JAUH = 60;
const dekat = (p: { x: number; z: number }) => {
  const { x, z } = playerMutable.onFoot ? playerMutable.pos : playerMutable.motor;
  return Math.hypot(p.x - x, p.z - z) < JAUH;
};
const bahan = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });

function buatSkrin(lebar: number, tinggi = TINGGI_SKRIN) {
  const kanvas = document.createElement("canvas");
  kanvas.width = lebar;
  kanvas.height = tinggi;
  const c = kanvas.getContext("2d");
  const peta = new THREE.CanvasTexture(kanvas);
  peta.colorSpace = THREE.SRGBColorSpace;
  peta.anisotropy = 4;
  const skrin = new THREE.MeshStandardMaterial({
    color: "#000",
    emissive: "#fff",
    emissiveMap: peta,
    emissiveIntensity: 0.85,
    roughness: 0.35,
  });
  return {
    skrin,
    lukis(isi: (c: CanvasRenderingContext2D) => void) {
      if (!c) return;
      isi(c);
      peta.needsUpdate = true;
    },
    buang() {
      peta.dispose();
      skrin.dispose();
    },
  };
}

/** Skrin dan pembaca kad kedua-dua pam. Pam yang dipakai mempunyai teksturnya sendiri, dilukis semula 10 kali sesaat. */
function Pam({ stesen }: { stesen: (typeof FUEL_STATIONS)[number] }) {
  const akar = useRef<THREE.Group>(null);
  const rehat = useRef<(THREE.Mesh | null)[]>([]);
  const aktif = useRef<THREE.Mesh>(null);
  const tadi = useRef({ kunci: "", masa: 0 });
  const k = useMemo(() => {
    const senarai = PUNCA.find((s) => s.x === stesen.position.x && s.z === stesen.position.z)?.punca ?? [];
    const kad = bahan();
    const sedia = buatSkrin(LEBAR_SKRIN * 2);
    sedia.lukis((c) => {
      for (const i of [0, 1]) lukisSkrin(c, i * LEBAR_SKRIN, { nombor: i + 1, liter: 0, keadaan: "sedia" });
    });
    return {
      senarai,
      kad,
      sedia,
      hidup: buatSkrin(LEBAR_SKRIN),
      muka: [mukaSkrin(0, false), mukaSkrin(1, false)],
      penuh: [mukaSkrin(0, true), mukaSkrin(1, true)],
      pembaca: pembaca(),
    };
  }, [stesen]);
  useEffect(
    () => () => {
      for (const g of [...k.muka, ...k.penuh, k.pembaca]) g.dispose();
      k.kad.dispose();
      k.sedia.buang();
      k.hidup.buang();
    },
    [k],
  );
  useFrame(({ clock }) => {
    if (!akar.current || !aktif.current) return;
    akar.current.visible = dekat(stesen.position);
    if (!akar.current.visible) return;
    const guna = skrinPam.punca ? k.senarai.indexOf(skrinPam.punca) : -1;
    for (const i of [0, 1]) {
      const m = rehat.current[i];
      if (m) m.visible = i !== guna;
    }
    aktif.current.visible = guna >= 0;
    if (guna < 0) return;
    aktif.current.geometry = k.penuh[guna];
    const mengisi = useIsian.getState().belum > 0;
    const { liter, diterima } = skrinPam;
    const keadaan: IsiSkrin["keadaan"] = liter > 0 ? (mengisi ? "mengisi" : "siap") : diterima ? "diterima" : "sedia";
    const kunci = `${guna}${keadaan}${liter.toFixed(2)}`;
    if (kunci === tadi.current.kunci || clock.elapsedTime - tadi.current.masa < 0.1) return;
    tadi.current = { kunci, masa: clock.elapsedTime };
    k.hidup.lukis((c) => lukisSkrin(c, 0, { nombor: guna + 1, liter, keadaan }));
  });
  return (
    <group ref={akar}>
      <group position={[stesen.position.x, 0, stesen.position.z]}>
        {k.muka.map((g, i) => (
          <mesh
            key={g.uuid}
            ref={(m) => {
              rehat.current[i] = m;
            }}
            geometry={g}
            material={k.sedia.skrin}
          />
        ))}
        <mesh ref={aktif} geometry={k.penuh[0]} material={k.hidup.skrin} visible={false} />
      </group>
      {k.senarai.map((p) => {
        const { pos, putar } = pembacaKad(p);
        return <mesh key={pos.x} geometry={k.pembaca} material={k.kad} position={pos} quaternion={putar} />;
      })}
    </group>
  );
}

/** Skrin pengecas dengan peratus bateri, atau skrin arahan di atas kabinet bateri. */
function SkrinBateri({ stesen }: { stesen: (typeof CHARGE_STATIONS)[number] }) {
  const akar = useRef<THREE.Group>(null);
  const muka = useRef<(THREE.Mesh | null)[]>([]);
  const tadi = useRef("");
  const tukar = stesen.kind === "tukar";
  const letak = tukar ? SKRIN_TUKAR : SKRIN_CAS;
  const k = useMemo(() => {
    const sedia = tukar ? buatSkrin(768, 230) : buatSkrin(LEBAR_SKRIN);
    sedia.lukis((c) => (tukar ? lukisKabinet(c, "sedia") : lukisCas(c, null, "sambung")));
    return {
      punca: PUNCA.find((s) => s.x === stesen.position.x && s.z === stesen.position.z)?.punca ?? [],
      bentuk: new THREE.PlaneGeometry(letak.w, letak.h),
      sedia,
      hidup: tukar ? sedia : buatSkrin(LEBAR_SKRIN),
    };
  }, [stesen, tukar, letak]);
  useEffect(
    () => () => {
      k.bentuk.dispose();
      k.sedia.buang();
      k.hidup.buang();
    },
    [k],
  );
  useFrame(() => {
    if (!akar.current) return;
    akar.current.visible = dekat(stesen.position);
    if (!akar.current.visible) return;
    const guna = aksi.punca ? k.punca.indexOf(aksi.punca) : -1;
    if (tukar) {
      const arahan = guna < 0 ? "sedia" : bukaan.arahan;
      if (tadi.current === arahan) return;
      tadi.current = arahan;
      k.hidup.lukis((c) => lukisKabinet(c, arahan));
      return;
    }
    muka.current.forEach((m, i) => {
      if (m) m.material = i === guna ? k.hidup.skrin : k.sedia.skrin;
    });
    if (guna < 0) return;
    const { vehicles, activeVehicleId } = useGameStateStore.getState();
    const v = vehicles.find((x) => x.id === activeVehicleId);
    if (!v) return;
    const peratus = Math.min(100, Math.floor((100 * v.fuel) / v.specs.fuelCapacity));
    const keadaan = peratus >= 100 ? "penuh" : useIsian.getState().menyambung ? "sambung" : "cas";
    if (tadi.current === `${peratus}${keadaan}`) return;
    tadi.current = `${peratus}${keadaan}`;
    k.hidup.lukis((c) => lukisCas(c, peratus, keadaan));
  });
  return (
    <group ref={akar} position={[stesen.position.x, 0, stesen.position.z]} rotation-y={facingRotation(stesen)}>
      {letak.x.map((x, i) => (
        <mesh
          key={x}
          ref={(m) => {
            muka.current[i] = m;
          }}
          geometry={k.bentuk}
          material={k.sedia.skrin}
          position={[x, letak.y, letak.z]}
        />
      ))}
    </group>
  );
}

/** Dua pintu kabinet yang dipakai; slotnya sentiasa ada di belakang daun pintu. */
function Kabinet({ stesen }: { stesen: (typeof CHARGE_STATIONS)[number] }) {
  const akar = useRef<THREE.Group>(null);
  const daun = useRef<(THREE.Mesh | null)[]>([]);
  const k = useMemo(() => ({ bahan: bahan(), daun: daunPintu(), ruang: ruangSlot() }), []);
  useEffect(
    () => () => {
      k.bahan.dispose();
      k.daun.dispose();
      k.ruang.dispose();
    },
    [k],
  );
  useFrame(() => {
    if (!akar.current) return;
    akar.current.visible = dekat(stesen.position);
    for (const i of [0, 1]) {
      const d = daun.current[i];
      if (d) d.rotation.y = -THREE.MathUtils.smoothstep(bukaan.kabinet[i], 0, 1) * 1.95;
    }
  });
  return (
    <group
      ref={akar}
      position={[stesen.position.x, 0, stesen.position.z]}
      rotation-y={facingRotation(stesen)}
      name="kabinet-bateri"
    >
      {[-PINTU.x, PINTU.x].map((x, i) => (
        <group key={x} position={[x, PINTU.y, PINTU.z]}>
          <mesh geometry={k.ruang} material={k.bahan} />
          <mesh
            ref={(m) => {
              daun.current[i] = m;
            }}
            geometry={k.daun}
            material={k.bahan}
            position={[-PINTU.w / 2, 0, 0]}
          />
        </group>
      ))}
    </group>
  );
}

/** Mulut tangki atau port cas pada kenderaan; hanya kelihatan semasa dibuka. */
function Tangki() {
  const akar = useRef<THREE.Group>(null);
  const daun = useRef<THREE.Mesh>(null);
  const tutup = useRef<THREE.Mesh>(null);
  const k = useMemo(
    () => ({ bahan: bahan(), daun: pintuTangki("#c9cdca"), mulut: mulutTangki(), tutup: penutupTangki() }),
    [],
  );
  useEffect(
    () => () => {
      k.bahan.dispose();
      for (const g of [k.daun, k.mulut, k.tutup]) g.dispose();
    },
    [k],
  );
  useFrame(() => {
    if (!akar.current || !daun.current || !tutup.current) return;
    const buka = bukaan.penutup;
    akar.current.visible = buka > 0;
    if (!buka) return;
    const l = letakTangki(bukaan.jenis ?? "muncung", bukaan.sisi);
    akar.current.position.copy(l.pos);
    akar.current.quaternion.copy(l.putar);
    const kereta = ["kereta", "van", "lori"].includes(
      modelOf(useGameStateStore.getState().activeVehicleId)?.kind ?? "",
    );
    daun.current.visible = kereta;
    const k1 = THREE.MathUtils.smoothstep(buka, 0, kereta ? 0.5 : 0.01);
    const k2 = THREE.MathUtils.smoothstep(buka, kereta ? 0.45 : 0.1, 1);
    daun.current.rotation.y = k1 * 2;
    // Penutup dipulas, ditarik keluar dan tergantung di bawah mulut tangki.
    tutup.current.rotation.x = k2 * 2.6;
    tutup.current.position.set(0.02 + Math.sin(k2 * Math.PI) * 0.05, -k2 * 0.085, 0);
  });
  return (
    <group ref={akar} visible={false} name="mulut-tangki">
      <mesh geometry={k.mulut} material={k.bahan} />
      <mesh ref={tutup} geometry={k.tutup} material={k.bahan} />
      <mesh ref={daun} geometry={k.daun} material={k.bahan} position={[0.006, 0, 0.085]} />
    </group>
  );
}

export function AlatStesen() {
  return (
    <>
      {FUEL_STATIONS.map((s) => (
        <Pam key={s.name} stesen={s} />
      ))}
      {CHARGE_STATIONS.filter((s) => s.kind === "tukar").map((s) => (
        <Kabinet key={s.id} stesen={s} />
      ))}
      {CHARGE_STATIONS.map((s) => (
        <SkrinBateri key={s.id} stesen={s} />
      ))}
      <Tangki />
    </>
  );
}
