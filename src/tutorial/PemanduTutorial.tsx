import { orangBerbayang } from "@/components/3d/BayangSentuh";
import { CharacterGLB } from "@/components/3d/CharacterGLB";
import { playerState } from "@/components/3d/PlayerController";
import { useCharacterSet } from "@/components/3d/character-style";
import { lambaiRingan } from "@/components/3d/isyarat-ringan";
import { solveTwoBoneIK } from "@/components/3d/rider-ik";
import { RUPA_BAHARU } from "@/components/3d/rupa";
import { surfaceLift } from "@/components/3d/surface-lift";
import { useDeliveryStore } from "@/store/delivery";
import { useFrame } from "@react-three/fiber";
import { type RefObject, Suspense, lazy, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { JejakTanah, Penunjuk } from "./PenandaDunia";
import { belon, titikSasaran, usePanduan } from "./panduan";
import { type Pemandu, arahTunjuk, gerakkan, pemanduBaharu } from "./pemandu";
import { useTutorial } from "./simpanan";

const DinBaharu = lazy(() => import("@/components/3d/realistik/AbangDin"));

const sasaranKini = () => titikSasaran(usePanduan.getState().langkah);
const bercakap = () => usePanduan.getState().cakap;

/** Klip berjalan rupa ringan dirakam pada kelajuan ini (m/s). */
const LAJU_KLIP = 1.45;

function DinRingan({ din }: { din: RefObject<Pemandu> }) {
  const g = useRef<THREE.Group>(null);
  const pulih = useRef<(() => void)[]>([]);
  const lambai = useRef(0);
  const tunjuk = useRef(0);
  const masa = useRef(0);
  const v = useMemo(() => ({ titik: new THREE.Vector3(), kutub: new THREE.Vector3() }), []);
  useEffect(() => {
    const o = g.current;
    if (!o) return;
    orangBerbayang.add(o);
    return () => void orangBerbayang.delete(o);
  }, []);
  useFrame(() => {
    const o = g.current;
    const d = din.current;
    if (!o) return;
    o.visible = d.tampak;
    o.position.set(d.x, surfaceLift(d.x, d.z), d.z);
    o.rotation.y = d.arah;
  });
  const gaya = (akar: THREE.Object3D, dt: number) => {
    const d = din.current;
    if (!d.tampak) return;
    masa.current += dt;
    const k = 1 - Math.exp(-dt * 7);
    lambai.current += ((d.isyarat === "lambai" ? 1 : 0) - lambai.current) * k;
    const s = d.isyarat === "tunjuk" ? sasaranKini() : null;
    tunjuk.current += ((s ? 1 : 0) - tunjuk.current) * k;
    const tulang = (nama: string) => {
      const b = akar.getObjectByName(nama);
      if (b) {
        const q = b.quaternion.clone();
        pulih.current.push(() => b.quaternion.copy(q));
      }
      return b;
    };
    const kepala = tulang("head");
    if (kepala && bercakap()) kepala.rotation.x += 0.05 * Math.sin(masa.current * 9);
    lambaiRingan(tulang, lambai.current, masa.current);
    if (s && g.current) {
      const arah = arahTunjuk(g.current, s);
      const bahu = tulang(`shoulder${arah.sisi}`);
      const siku = tulang(`elbow${arah.sisi}`);
      const tangan = akar.getObjectByName(`wrist${arah.sisi}`);
      if (bahu && siku && tangan) {
        tangan.getWorldPosition(v.titik);
        const ke = g.current.localToWorld(v.kutub.set(arah.x, arah.y, arah.z));
        v.titik.lerp(ke, tunjuk.current);
        g.current.localToWorld(v.kutub.set(arah.sisi * 0.6, 0.6, -0.3));
        solveTwoBoneIK(bahu, siku, tangan, v.titik, v.kutub);
      }
    }
  };
  return (
    <group ref={g} name="abang-din" visible={false}>
      <CharacterGLB
        model="courier"
        characterSet="realistik"
        dockWorker
        pickClip={() =>
          din.current.laju > 0.3
            ? { clip: "walk", timeScale: Math.max(0.6, din.current.laju / LAJU_KLIP) }
            : { clip: "idle" }
        }
        beforeAnimate={() => {
          for (const undur of pulih.current) undur();
          pulih.current.length = 0;
        }}
        afterAnimate={gaya}
      />
    </group>
  );
}

const kepala = new THREE.Vector3();
/** Ruang yang tidak boleh ditutup oleh belon: bar atas dan peta kecil, serta butang di bawah. */
const TEPI = { atas: 62, kiri: 96, kanan: 12, bawah: 120 };

/** Belon kata mengikut kepala Abang Din; jika dia tidak kelihatan, ia kembali ke tepi skrin seperti panggilan telefon. */
function letakBelon(d: Pemandu, camera: THREE.Camera, lebar: number, tinggi: number) {
  const { el } = belon;
  if (!el) return;
  const { session: s } = useDeliveryStore.getState();
  const kamera = kepala.set(d.x, surfaceLift(d.x, d.z) + 1.98, d.z).distanceTo(camera.position);
  kepala.project(camera);
  const nampak =
    d.tampak &&
    kamera < 17 &&
    kepala.z < 1 &&
    Math.abs(kepala.x) < 0.96 &&
    kepala.y < 1.1 &&
    kepala.y > -0.6 &&
    !(s.panelOpen || s.handover || s.summary);
  if (!nampak) {
    if (el.dataset.lekat !== undefined) {
      delete el.dataset.lekat;
      el.style.transform = "";
    }
    return;
  }
  el.dataset.lekat = "";
  const [w, h] = [el.offsetWidth, el.offsetHeight];
  const x = ((kepala.x + 1) / 2) * lebar;
  const y = ((1 - kepala.y) / 2) * tinggi;
  const tepi = Math.min(Math.max(x - w * 0.5, TEPI.kiri), lebar - w - TEPI.kanan);
  // Pada skrin pendek peta kecil lebih lebar daripada jalur tepi; belon yang setinggi peta itu beralih ke kanannya.
  const peta = document.querySelector(".minimap")?.getBoundingClientRect();
  const atas = Math.min(Math.max(y - h - 12, TEPI.atas), tinggi - h - TEPI.bawah);
  const kiri = peta && atas < peta.bottom + 6 ? Math.max(tepi, peta.right + 8) : tepi;
  el.style.transform = `translate(${Math.round(kiri)}px, ${Math.round(atas)}px)`;
  el.style.setProperty("--ekor", `${Math.round(Math.min(Math.max(x - kiri, 22), w - 22))}px`);
}

function Hidup() {
  const din = useRef<Pemandu>(pemanduBaharu());
  const realistik = useCharacterSet((s) => s.id === "realistik");
  useFrame((state, delta) => {
    const { langkah } = usePanduan.getState();
    const p = playerState.getPosition();
    gerakkan(
      din.current,
      langkah,
      { x: p.x, z: p.z, kaki: playerState.isOnFoot() },
      titikSasaran(langkah),
      Math.min(delta, 0.1),
    );
    letakBelon(din.current, state.camera, state.size.width, state.size.height);
  });
  return (
    <Suspense fallback={null}>
      {RUPA_BAHARU && realistik ? (
        <DinBaharu din={din} sasaran={sasaranKini} cakap={bercakap} />
      ) : (
        <DinRingan din={din} />
      )}
    </Suspense>
  );
}

/** Tutorial dalam dunia: Abang Din, penanda di atas sasaran dan jejak di tanah. Solo sahaja. */
export function PemanduTutorial() {
  const selesai = useTutorial((s) => s.selesai);
  return (
    <>
      <JejakTanah />
      {!selesai && <Penunjuk />}
      {!selesai && <Hidup />}
    </>
  );
}
