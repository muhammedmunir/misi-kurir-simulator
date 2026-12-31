/** Meter pada hendal atau papan pemuka, hanya dilukis dalam pandangan penunggang (Pelan 017). */
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { speedKmh } from "@/vehicles/motor-physics";
import { scooterLightingOn } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  CanvasTexture,
  CircleGeometry,
  type Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  ShapeGeometry,
  Vector3,
} from "three";
import { PETAK, SAPU, meterDigital, skalaMeter } from "../Meter";
import { type PanelMeter, buatPelukis, garisMeterKapcai } from "./dail";
import type { Kelengkapan } from "./kelengkapan-ringan";
import { penunggang } from "./player/kamera-penunggang";
import { playerMutable } from "./player/state";
import { rideFit, steerPoint } from "./ride-fit";
import { RIDER_STEER_ANGLE } from "./rider-ik";
import { TELEFON } from "./rupa";

const SAIZ = 256;
const TENGAH = SAIZ / 2;
/** Selang lukisan semula (s): mata tidak melihat jarum lebih kerap daripada ini. */
const SELANG = 0.1;

function lukis(c: CanvasRenderingContext2D, laju: number, had: number) {
  const { penuh, angka } = skalaMeter(had);
  const sudut = (v: number) => (((v / penuh - 0.5) * SAPU - 90) * Math.PI) / 180;
  const garis = (v: number, dari: number, ke: number, lebar: number, warna: string) => {
    const [x, y] = [Math.cos(sudut(v)), Math.sin(sudut(v))];
    c.lineWidth = lebar;
    c.strokeStyle = warna;
    c.beginPath();
    c.moveTo(TENGAH + x * dari, TENGAH + y * dari);
    c.lineTo(TENGAH + x * ke, TENGAH + y * ke);
    c.stroke();
  };
  c.fillStyle = "#3b3f42";
  c.fillRect(0, 0, SAIZ, SAIZ);
  c.fillStyle = "#0c0e10";
  c.beginPath();
  c.arc(TENGAH, TENGAH, 117, 0, Math.PI * 2);
  c.fill();
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (let v = 0; v <= penuh; v += angka / 4) garis(v, 104, 112, 2, "#8f9599");
  c.fillStyle = "#fff";
  c.font = '600 25px "Barlow Semi Condensed", sans-serif';
  for (let v = 0; v <= penuh; v += angka) {
    garis(v, 96, 112, 5, "#fff");
    c.fillText(String(v), TENGAH + Math.cos(sudut(v)) * 76, TENGAH + Math.sin(sudut(v)) * 76);
  }
  c.font = '800 56px "Barlow Condensed", "Barlow Semi Condensed", sans-serif';
  c.fillText(String(laju), TENGAH, 190);
  c.fillStyle = "#b9bec1";
  c.font = '500 18px "Barlow Semi Condensed", sans-serif';
  c.fillText("km/j", TENGAH, 226);
  garis(Math.min(penuh, laju), -16, 100, 6, "#ffc21a");
  c.fillStyle = "#3b3f42";
  c.beginPath();
  c.arc(TENGAH, TENGAH, 11, 0, Math.PI * 2);
  c.fill();
}

/** Skrin bulat motosikal elektrik: jalur kelajuan melengkung di sekeliling angka besar. */
function lukisDigital(c: CanvasRenderingContext2D, laju: number, had: number) {
  c.fillStyle = "#07090b";
  c.fillRect(0, 0, SAIZ, SAIZ);
  const penuh = Math.round(Math.min(1, laju / Math.max(1, had)) * PETAK);
  c.lineWidth = 20;
  for (let i = 0; i < PETAK; i++) {
    const dari = (((i / PETAK - 0.5) * SAPU - 90 + 2) * Math.PI) / 180;
    c.strokeStyle = i < penuh ? "#ffc21a" : "#2b3034";
    c.beginPath();
    c.arc(TENGAH, TENGAH, 104, dari, dari + ((SAPU / PETAK - 4) * Math.PI) / 180);
    c.stroke();
  }
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#fff";
  c.font = '800 112px "Barlow Condensed", "Barlow Semi Condensed", sans-serif';
  c.fillText(String(laju), TENGAH, 126);
  c.fillStyle = "#c9ced1";
  c.font = '500 28px "Barlow Semi Condensed", sans-serif';
  c.fillText("km/j", TENGAH, 196);
}

/** Skrin digital basikal: laju besar, jam dan jalur kelajuan. Kanvas segi empat sama diregang pada muka skrin. */
function lukisSkrin(c: CanvasRenderingContext2D, laju: number, had: number, jam: string) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = "#07090b";
  c.fillRect(0, 0, SAIZ, SAIZ);
  // Nisbah skrin 62:92, jadi lukisan dibuat dalam 256 x 380 kemudian dimampatkan.
  c.setTransform(1, 0, 0, SAIZ / 380, 0, 0);
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  c.fillStyle = "#c9ced1";
  c.font = '600 44px "Barlow Semi Condensed", sans-serif';
  c.fillText(jam, 22, 58);
  c.textAlign = "center";
  c.fillStyle = "#fff";
  c.font = '800 190px "Barlow Condensed", "Barlow Semi Condensed", sans-serif';
  c.fillText(String(laju), TENGAH, 232);
  c.fillStyle = "#c9ced1";
  c.font = '500 42px "Barlow Semi Condensed", sans-serif';
  c.fillText("km/j", TENGAH, 284);
  const penuh = Math.round(Math.min(1, laju / Math.max(1, had)) * PETAK);
  for (let i = 0; i < PETAK; i++) {
    c.fillStyle = i < penuh ? "#ffc21a" : "#2b3034";
    c.fillRect(22 + i * 21.4, 318, 17, 36);
  }
}

const titik = new Vector3();
const KERETA = { gaya: "kereta", tetap: true } as const;

/** Papan meter penuh pada kokpit motor, dengan minyak, gear, jam dan lampu isyarat. */
export function PanelKokpit({ ringan }: { ringan?: Pick<Kelengkapan, "panel" | "papan" | "paksiZ"> }) {
  const id = useGameStateStore((s) => s.activeVehicleId);
  const mesh = useRef<Mesh>(null);
  const alat = useRef<{
    gaya: PanelMeter["gaya"];
    pelukis: ReturnType<typeof buatPelukis>;
    peta: CanvasTexture;
  } | null>(null);
  const bentuk = useMemo(() => {
    const kapcai = new ShapeGeometry(garisMeterKapcai(), 8);
    const { position, uv } = kapcai.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) + 0.5, position.getY(i) + 0.5);
    return { segi: new PlaneGeometry(1, 1), bulat: new CircleGeometry(0.5, 56), kapcai };
  }, []);
  // Skrin menyala sendiri, jadi ia terbaca pada waktu malam tanpa lampu tambahan.
  const bahan = useMemo(() => new MeshBasicMaterial({ color: "#dcdcdc" }), []);
  const lalu = useRef({ kunci: "", masa: 0, jarak: 0 });
  // biome-ignore lint/correctness/useExhaustiveDependencies: kenderaan lain bermula dengan panel dan jarak baharu.
  useEffect(() => {
    lalu.current = { kunci: "", masa: 0, jarak: 0 };
  }, [id]);
  useEffect(
    () => () => {
      alat.current?.peta.dispose();
      bentuk.segi.dispose();
      bentuk.bulat.dispose();
      bentuk.kapcai.dispose();
      bahan.dispose();
    },
    [bentuk, bahan],
  );

  useFrame((state, dt) => {
    const m = mesh.current;
    if (!m) return;
    const z = ringan?.paksiZ ?? 0;
    const ukur = ringan ? { panel: ringan.panel, axis: { y: 0, z, ya: 1, za: z } } : rideFit.current;
    const { motor, motorSteer } = playerMutable;
    const l = lalu.current;
    l.jarak += Math.abs(motor.speed) * Math.min(dt, 0.25);
    const dail = ringan ? ringan.papan?.dail : rideFit.current?.cabin?.dail;
    const p: PanelMeter | undefined = dail ? { ...KERETA, ...dail } : ukur?.panel;
    m.visible = !!p && (!!dail || !!ukur?.axis) && penunggang.aktif;
    if (!m.visible || !p) return;
    // Panel motor sport melekat pada badan; yang lain membelok bersama hendal.
    const steer = p.tetap ? 0 : motorSteer;
    if (dail) {
      m.position.set(dail.x, dail.y, dail.z);
      m.rotation.set(-dail.condong, Math.PI, 0, "YXZ");
    } else if (ukur?.axis) {
      m.position.copy(steerPoint(ukur.axis, steer, titik.set(0, p.y, p.z)));
      m.rotation.set(p.condong - Math.PI / 2, Math.PI - steer * RIDER_STEER_ANGLE, 0, "YXZ");
    }
    m.scale.set(p.lebar, p.tinggi, 1);
    m.geometry = p.bulat ? bentuk.bulat : p.gaya === "analog" ? bentuk.kapcai : bentuk.segi;
    if (alat.current?.gaya !== p.gaya) {
      alat.current?.peta.dispose();
      const pelukis = buatPelukis(p.gaya, TELEFON);
      const peta = new CanvasTexture(pelukis.kanvas);
      peta.colorSpace = SRGBColorSpace;
      peta.anisotropy = 4;
      const pertama = !bahan.map;
      bahan.map = peta;
      if (pertama) bahan.needsUpdate = true;
      alat.current = { gaya: p.gaya, pelukis, peta };
      l.kunci = "";
    }
    const kini = state.clock.elapsedTime;
    if (Math.abs(kini - l.masa) < SELANG) return;
    const { activeVehicleId, vehicles, worldMinutes, settings } = useGameStateStore.getState();
    const model = modelOf(activeVehicleId);
    const minit = Math.floor(worldMinutes);
    const kelip = kini % 0.7 < 0.42;
    const isyarat = kelip && Math.abs(motorSteer) > 0.35 && Math.abs(motor.speed) > 0.5 ? Math.sign(motorSteer) : 0;
    const bacaan = {
      laju: speedKmh(motor.speed),
      had: speedKmh(model?.topSpeed || 14),
      baki: Math.max(
        0,
        Math.min(1, (vehicles.find((v) => v.id === activeVehicleId)?.fuel ?? 0) / Math.max(0.01, model?.capacity ?? 1)),
      ),
      elektrik: model?.energy !== "petrol",
      jam: `${String(Math.floor(minit / 60) % 24).padStart(2, "0")}:${String(minit % 60).padStart(2, "0")}`,
      jarak: (l.jarak / 1000).toFixed(1),
      malam: scooterLightingOn(settings.rainMode, worldMinutes),
      isyarat,
    };
    const kunci = `${bacaan.laju}|${bacaan.jam}|${bacaan.jarak}|${Math.round(bacaan.baki * 100)}|${bacaan.malam}|${isyarat}|${document.fonts?.status}`;
    if (kunci === l.kunci) return;
    l.kunci = kunci;
    l.masa = kini;
    alat.current.pelukis.lukis(bacaan);
    alat.current.peta.needsUpdate = true;
  });

  return (
    <mesh
      ref={mesh}
      name="panel-kokpit"
      visible={false}
      geometry={bentuk.segi}
      material={bahan}
      userData={{ noShadow: true }}
    />
  );
}

/** `ringan` ialah kedudukan meter bagi rupa ringan, yang tidak menerbitkan ukuran tunggangan. */
export function MeterKenderaan({ ringan }: { ringan?: Pick<Kelengkapan, "meter" | "panel" | "papan" | "paksiZ"> }) {
  const had = useGameStateStore((s) => speedKmh(modelOf(s.activeVehicleId)?.topSpeed || 14));
  const digital = useGameStateStore((s) => meterDigital(modelOf(s.activeVehicleId)));
  const mesh = useRef<Mesh>(null);
  const alat = useMemo(() => {
    const kanvas = document.createElement("canvas");
    kanvas.width = kanvas.height = SAIZ;
    const peta = new CanvasTexture(kanvas);
    peta.colorSpace = SRGBColorSpace;
    peta.anisotropy = 4;
    return {
      c: kanvas.getContext("2d"),
      peta,
      geometri: new CircleGeometry(1, 40),
      skrin: new PlaneGeometry(1, 1),
      // Muka bercahaya sendiri, jadi angka terbaca pada waktu malam tanpa lampu tambahan.
      bahan: new MeshBasicMaterial({ map: peta, color: "#d6d6d6" }),
    };
  }, []);
  useEffect(
    () => () => {
      alat.peta.dispose();
      alat.geometri.dispose();
      alat.skrin.dispose();
      alat.bahan.dispose();
    },
    [alat],
  );
  const lalu = useRef({ laju: -1, had: 0, masa: 0, jam: "", digital });

  useFrame((state) => {
    const m = mesh.current;
    const ukur = ringan ? null : rideFit.current;
    if (!m) return;
    // Skrin basikal sentiasa menyala; meter bulat hanya untuk mata penunggang kerana motor sudah ada meternya sendiri.
    m.visible =
      (!!ukur || !!ringan) &&
      (penunggang.aktif ? !(ukur ?? ringan)?.panel && !ukur?.cabin?.dail && !ringan?.papan : !!ukur?.skrin);
    if (!m.visible) return;
    const skrin = ukur?.skrin ?? ringan?.meter.skrin;
    m.geometry = skrin ? alat.skrin : alat.geometri;
    if (ringan) {
      const { titik: t, condong, jejari } = ringan.meter;
      const steer = ringan.paksiZ ? playerMutable.motorSteer : 0;
      const z = ringan.paksiZ ?? 0;
      m.position.copy(steerPoint({ y: 0, z, ya: 1, za: z }, steer, titik.set(...t)));
      m.rotation.set(-condong, Math.PI - steer * RIDER_STEER_ANGLE, 0, "YXZ");
      if (skrin) m.scale.set(skrin.lebar, skrin.tinggi, 1);
      else m.scale.setScalar(jejari);
    } else if (!ukur) return;
    else if (ukur.skrin && ukur.axis) {
      const { skrin } = ukur;
      const steer = playerMutable.onFoot ? 0 : playerMutable.motorSteer;
      m.position.copy(steerPoint(ukur.axis, steer, titik.set(0, skrin.y, skrin.z)));
      m.rotation.set(skrin.condong - Math.PI / 2, Math.PI - steer * RIDER_STEER_ANGLE, 0, "YXZ");
      m.scale.set(skrin.lebar, skrin.tinggi, 1);
    } else if (ukur.cabin) {
      m.position.set(ukur.cabin.x, ukur.cabin.wheelY + 0.05, ukur.cabin.wheelZ + 0.12);
      m.rotation.set(-0.42, Math.PI, 0, "YXZ");
      m.scale.setScalar(0.074);
    } else if (ukur.grip && ukur.axis) {
      m.position.copy(
        steerPoint(
          ukur.axis,
          playerMutable.motorSteer,
          titik.set(
            0,
            ukur.grip.y + (ukur.meter?.y ?? (ukur.stepThrough ? 0.1 : 0.07)),
            ukur.grip.z + (ukur.meter?.z ?? 0.08),
          ),
        ),
      );
      m.rotation.set(-0.85, Math.PI, 0, "YXZ");
      m.scale.setScalar(0.058);
    }
    const kini = state.clock.elapsedTime;
    const laju = speedKmh(playerMutable.motor.speed);
    const l = lalu.current;
    const minit = Math.floor(useGameStateStore.getState().worldMinutes);
    const jam = skrin
      ? `${String(Math.floor(minit / 60) % 24).padStart(2, "0")}:${String(minit % 60).padStart(2, "0")}`
      : "";
    if (
      (laju === l.laju && had === l.had && jam === l.jam && digital === l.digital) ||
      Math.abs(kini - l.masa) < SELANG ||
      !alat.c
    )
      return;
    lalu.current = { laju, had, masa: kini, jam, digital };
    if (skrin) lukisSkrin(alat.c, laju, had, jam);
    else {
      alat.c.setTransform(1, 0, 0, 1, 0, 0);
      (digital ? lukisDigital : lukis)(alat.c, laju, had);
    }
    alat.peta.needsUpdate = true;
  });

  return (
    <mesh
      ref={mesh}
      name="meter-kenderaan"
      visible={false}
      geometry={alat.geometri}
      material={alat.bahan}
      userData={{ noShadow: true }}
    />
  );
}
