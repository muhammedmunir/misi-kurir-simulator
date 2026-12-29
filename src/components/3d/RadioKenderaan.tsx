/** Radio yang kelihatan pada kenderaan: telefon dalam pemegang hendal, atau skrin pada papan pemuka kereta. */
import { LUKISAN } from "@/components/Ikon";
import { lukisKad } from "@/radio/kad-stesen";
import { useRadio } from "@/radio/radio";
import { type Stesen, cariStesen } from "@/radio/stesen";
import { useGameStateStore } from "@/store/gamestate";
import { isCarLike, modelOf } from "@/vehicles/catalog";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  CanvasTexture,
  type Group,
  type Mesh,
  MeshBasicMaterial,
  type Object3D,
  SRGBColorSpace,
  Vector3,
} from "three";
import { bicycleSetFor } from "./bicycle-motion";
import { cabin } from "./driving";
import { buatPemegang, pasangBagi } from "./pemegang-telefon";
import { playerCarFit } from "./player-car-fit";
import { penunggang } from "./player/kamera-penunggang";
import { playerMutable } from "./player/state";
import { type RideFit, rideFit } from "./ride-fit";
import { RIDER_STEER_ANGLE, RIDER_STEER_PIVOT_Z } from "./rider-ik";

const FON = '"Barlow Condensed", "Barlow Semi Condensed", sans-serif';
const KEADAAN = {
  tiada: "Tiada stesen",
  padam: "Radio",
  sambung: "Menyambung",
  main: "Siaran langsung",
  gagal: "Tiada siaran",
};
type Status = keyof typeof KEADAAN;

function ikonRadio(c: CanvasRenderingContext2D, x: number, y: number, skala: number) {
  c.save();
  c.translate(x, y);
  c.scale(skala, skala);
  c.fill(new Path2D(LUKISAN.radio), "evenodd");
  c.restore();
}

function lukisPapan(c: CanvasRenderingContext2D, stesen: Stesen | undefined, status: Status) {
  c.fillStyle = "#565e62";
  c.fillRect(0, 0, 256, 128);
  c.fillStyle = "#050607";
  c.fillRect(6, 6, 244, 116);
  c.textBaseline = "middle";
  c.textAlign = "left";
  if (stesen) lukisKad(c, stesen, 16, 16, 96, status !== "main");
  else {
    c.fillStyle = "#8f9599";
    ikonRadio(c, 26, 28, 3);
  }
  c.fillStyle = "#fff";
  c.font = `800 42px ${FON}`;
  c.fillText(stesen?.nama ?? "Radio", 124, 50, 118);
  c.fillStyle = status === "main" ? "#ffc21a" : "#a3a9ad";
  c.font = `600 24px ${FON}`;
  c.fillText(KEADAAN[status], 124, 86, 118);
}

/** Skrin telefon menegak: jam, kad stesen, nama dan kawalan. */
function lukisTelefon(c: CanvasRenderingContext2D, stesen: Stesen | undefined, status: Status, jam: string) {
  const main = status === "main";
  c.fillStyle = "#0c0f11";
  c.fillRect(0, 0, 256, 512);
  c.textBaseline = "middle";
  c.textAlign = "left";
  c.fillStyle = "#e8ebec";
  c.font = `600 34px ${FON}`;
  c.fillText(jam, 24, 34);
  c.fillRect(196, 24, 32, 18);
  c.fillRect(230, 29, 4, 8);
  if (stesen) lukisKad(c, stesen, 20, 66, 216, !main);
  else {
    c.fillStyle = "#2b3135";
    c.beginPath();
    c.roundRect(20, 66, 216, 216, 26);
    c.fill();
    c.fillStyle = "#8f9599";
    ikonRadio(c, 56, 102, 6);
  }
  c.textAlign = "center";
  c.fillStyle = "#fff";
  c.font = `800 56px ${FON}`;
  c.fillText(stesen?.nama ?? "Radio", 128, 326, 232);
  c.fillStyle = main ? "#ffc21a" : "#c9ced1";
  c.font = `600 34px ${FON}`;
  c.fillText(KEADAAN[status], 128, 376, 232);
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(128, 456, 32, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#0c0f11";
  if (main) {
    c.fillRect(116, 442, 8, 28);
    c.fillRect(132, 442, 8, 28);
  } else {
    c.beginPath();
    c.moveTo(118, 440);
    c.lineTo(144, 456);
    c.lineTo(118, 472);
    c.fill();
  }
}

function useSkrin(kereta: boolean) {
  const stesen = useRadio((s) => cariStesen(s.stesen));
  const status = useRadio((s): Status => (s.stesen ? s.keadaan : "tiada"));
  // Jam telefon dilukis semula sekali setiap sepuluh minit permainan, bukan setiap minit.
  const minit = useGameStateStore((s) => (kereta ? 0 : Math.floor((s.worldMinutes % 1440) / 10) * 10));
  const alat = useMemo(() => {
    const kanvas = document.createElement("canvas");
    kanvas.width = 256;
    kanvas.height = kereta ? 128 : 512;
    const peta = new CanvasTexture(kanvas);
    peta.colorSpace = SRGBColorSpace;
    peta.anisotropy = 4;
    // Skrin menyala sendiri, jadi ia terbaca pada waktu malam tanpa lampu tambahan.
    return { c: kanvas.getContext("2d"), peta, bahan: new MeshBasicMaterial({ map: peta, color: "#dcdcdc" }) };
  }, [kereta]);
  useEffect(
    () => () => {
      alat.peta.dispose();
      alat.bahan.dispose();
    },
    [alat],
  );
  useEffect(() => {
    if (!alat.c) return;
    const jam = `${String(Math.floor(minit / 60)).padStart(2, "0")}:${String(minit % 60).padStart(2, "0")}`;
    if (kereta) lukisPapan(alat.c, stesen, status);
    else lukisTelefon(alat.c, stesen, status, jam);
    alat.peta.needsUpdate = true;
  }, [alat, kereta, stesen, status, minit]);
  return alat.bahan;
}

const paksi = new Vector3();
const paksiRingan = (id: string) => {
  const z = id === "basikal" ? bicycleSetFor(false).front : RIDER_STEER_PIVOT_Z;
  return { y: 0, z, ya: 1, za: z };
};

/** Putar kumpulan dalam koordinat kenderaan mengelilingi paksi kemudi, seperti hendalnya. */
function ikutHendal(o: Object3D, p: NonNullable<RideFit["axis"]>, steer: number) {
  paksi.set(0, p.ya - p.y, p.za - p.z).normalize();
  o.quaternion.setFromAxisAngle(paksi, -Math.max(-1, Math.min(1, steer)) * RIDER_STEER_ANGLE);
  o.position.set(0, -p.y, -p.z).applyQuaternion(o.quaternion);
  o.position.y += p.y;
  o.position.z += p.z;
}

function TelefonHendal({ id, realistik }: { id: string; realistik: boolean }) {
  const kumpulan = useRef<Group>(null);
  const skrin = useRef<Mesh>(null);
  const bahan = useSkrin(false);
  const asas = useMemo(() => paksiRingan(id), [id]);
  const model = useMemo(() => buatPemegang(pasangBagi(id, realistik)), [id, realistik]);
  useEffect(
    () => () => {
      model.badan.dispose();
      model.skrin.dispose();
    },
    [model],
  );
  useFrame(() => {
    if (!kumpulan.current || !skrin.current) return;
    const kaki = playerMutable.onFoot;
    ikutHendal(kumpulan.current, rideFit.current?.axis ?? asas, kaki ? 0 : playerMutable.motorSteer);
    // Kurier membawa telefonnya apabila turun; pemegangnya tinggal pada hendal.
    skrin.current.visible = !kaki;
    model.badan.setDrawRange(0, kaki ? model.pemegang : Number.POSITIVE_INFINITY);
  });
  return (
    <group ref={kumpulan} name="telefon-hendal">
      <mesh geometry={model.badan} userData={{ noShadow: true }}>
        <meshStandardMaterial vertexColors roughness={0.55} metalness={0.15} />
      </mesh>
      <mesh ref={skrin} geometry={model.skrin} material={bahan} userData={{ noShadow: true }} />
    </group>
  );
}

function SkrinPapan({ id }: { id: string }) {
  const mesh = useRef<Mesh>(null);
  const bahan = useSkrin(true);
  const kabinRingan = useMemo(() => cabin(playerCarFit(id).model), [id]);
  const kotak = useMemo(() => {
    const g = new BoxGeometry(0.17, 0.085, 0.02);
    const { uv } = g.attributes;
    // Hanya muka kelima BoxGeometry (+z) memaparkan skrin; yang lain memakai warna bingkai.
    for (let i = 0; i < uv.count; i++) if (i < 16 || i > 19) uv.setXY(i, 0.005, 0.01);
    return g;
  }, []);
  useEffect(() => () => kotak.dispose(), [kotak]);
  useFrame(() => {
    if (!mesh.current) return;
    mesh.current.visible = !playerMutable.onFoot && penunggang.aktif;
    const k = rideFit.current?.cabin ?? kabinRingan;
    // Rapat dengan stereng: pada telefon, penjuru kiri bawah ditutup kayu kawalan.
    // Rupa ringan: unit berdiri di atas papan pemuka, di hadapan cerun cermin.
    if (rideFit.current?.cabin) mesh.current.position.set(k.x + 0.25, k.wheelY + 0.1, k.wheelZ + 0.2);
    else mesh.current.position.set(k.x + 0.25, k.wheelY + 0.092, k.wheelZ + 0.095);
  });
  return (
    <mesh
      ref={mesh}
      name="radio-papan-pemuka"
      visible={false}
      geometry={kotak}
      material={bahan}
      rotation={[-0.3, Math.PI + 0.3, 0, "YXZ"]}
      userData={{ noShadow: true }}
    />
  );
}

export function RadioKenderaan({ realistik }: { realistik: boolean }) {
  const id = useGameStateStore((s) => s.activeVehicleId);
  return isCarLike(modelOf(id)?.kind) ? <SkrinPapan id={id} /> : <TelefonHendal id={id} realistik={realistik} />;
}
