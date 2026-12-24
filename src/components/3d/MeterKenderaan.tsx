/** Meter pada hendal atau papan pemuka, hanya dilukis dalam pandangan penunggang (Pelan 017). */
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { speedKmh } from "@/vehicles/motor-physics";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, CircleGeometry, type Mesh, MeshBasicMaterial, SRGBColorSpace, Vector3 } from "three";
import { SAPU, skalaMeter } from "../Meter";
import { penunggang } from "./player/kamera-penunggang";
import { playerMutable } from "./player/state";
import { rideFit, steerPoint } from "./ride-fit";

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

const titik = new Vector3();

export function MeterKenderaan() {
  const had = useGameStateStore((s) => speedKmh(modelOf(s.activeVehicleId)?.topSpeed || 14));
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
      // Muka bercahaya sendiri, jadi angka terbaca pada waktu malam tanpa lampu tambahan.
      bahan: new MeshBasicMaterial({ map: peta, color: "#d6d6d6" }),
    };
  }, []);
  useEffect(
    () => () => {
      alat.peta.dispose();
      alat.geometri.dispose();
      alat.bahan.dispose();
    },
    [alat],
  );
  const lalu = useRef({ laju: -1, had: 0, masa: 0 });

  useFrame((state) => {
    const m = mesh.current;
    const ukur = rideFit.current;
    if (!m) return;
    // Hendal basikal berada di luar pandangan; meter HUD kekal untuknya.
    m.visible = penunggang.aktif && !!ukur && !ukur.bicycle;
    if (!m.visible || !ukur) return;
    if (ukur.cabin) {
      m.position.set(ukur.cabin.x, ukur.cabin.wheelY + 0.05, ukur.cabin.wheelZ + 0.12);
      m.rotation.set(-0.42, Math.PI, 0, "YXZ");
      m.scale.setScalar(0.074);
    } else if (ukur.grip && ukur.axis) {
      m.position.copy(
        steerPoint(
          ukur.axis,
          playerMutable.motorSteer,
          titik.set(0, ukur.grip.y + (ukur.stepThrough ? 0.1 : 0.07), ukur.grip.z + 0.08),
        ),
      );
      m.rotation.set(-0.85, Math.PI, 0, "YXZ");
      m.scale.setScalar(0.058);
    }
    const kini = state.clock.elapsedTime;
    const laju = speedKmh(playerMutable.motor.speed);
    const l = lalu.current;
    if ((laju === l.laju && had === l.had) || Math.abs(kini - l.masa) < SELANG || !alat.c) return;
    lalu.current = { laju, had, masa: kini };
    lukis(alat.c, laju, had);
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
