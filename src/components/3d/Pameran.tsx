/** Kenderaan yang dijual di halaman gudang, dengan papan harganya, di sebelah Kak Lina. */
import { kenderaanPameran } from "@/career/sasaran";
import { useOnlineWorld } from "@/lib/online-world";
import { WATAK, watakBertugas } from "@/malam/watak";
import { useGameStateStore } from "@/store/gamestate";
import { carBody } from "@/vehicles/car-body";
import { type VehicleModel, modelOf } from "@/vehicles/catalog";
import { useFrame } from "@react-three/fiber";
import { Suspense, lazy, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { belakangGudang } from "./belakang-gudang";
import { useCharacterSet } from "./character-style";
import { useNearVisibility } from "./near-visibility";
import { buatPameranRingan } from "./pameran-ringan";
import { buangPelanggar, tambahPelanggar } from "./player/colliders";
import { playerMutable } from "./player/state";
import { RUPA_BAHARU } from "./rupa";
import type { Rect } from "./world-collision";

const PameranBaharu = lazy(() => import("./realistik/PameranBaharu"));

/** Hidung kenderaan sejajar pada garis ini, jadi motor dan lori sama dekat dengan Kak Lina. */
const HIDUNG = 25.9;
const Z = 9.3;
const PAPAN = { x: 25.7, z: 7.5, putar: Math.PI + 0.35 };
const TITIK = [{ x: 28, z: Z }];

export function tempatPameran(kind: VehicleModel["kind"]): { x: number; z: number; heading: number; kotak: Rect } {
  const kereta = kind === "kereta" || kind === "van" || kind === "lori";
  const { length, width } = kereta ? carBody(kind) : { length: 1.9, width: 1.1 };
  const x = HIDUNG + length / 2;
  return {
    x,
    z: Z,
    // Motor diserongkan supaya sisinya kelihatan dari pintu gudang.
    heading: kereta ? -Math.PI / 2 : -Math.PI / 2 - 0.45,
    kotak: { minX: x - length / 2, maxX: x + length / 2, minZ: Z - width / 2, maxZ: Z + width / 2 },
  };
}

const HURUF = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';
const [LEBAR, TINGGI] = [512, 384];

function buatPapan() {
  const kanvas = document.createElement("canvas");
  kanvas.width = LEBAR;
  kanvas.height = TINGGI;
  const peta = new THREE.CanvasTexture(kanvas);
  peta.colorSpace = THREE.SRGBColorSpace;
  peta.anisotropy = 4;
  const akar = new THREE.Group();
  akar.name = "papan-harga";
  // Papan lipat: dua muka bersandar pada engsel di atas, berdiri pada empat kaki.
  const condong = 0.17;
  const sebelah = (g: THREE.BufferGeometry, belakang: boolean) => {
    g.translate(0, -1.2, 0).rotateX(-condong).translate(0, 1.2, 0.02);
    return belakang ? g.rotateY(Math.PI) : g;
  };
  const cantum = (senarai: THREE.BufferGeometry[]) => {
    const g = mergeGeometries(senarai);
    for (const s of senarai) s.dispose();
    if (!g) throw new Error("Papan harga tidak dapat dicantum");
    return g;
  };
  const muka = new THREE.Mesh(
    cantum([false, true].map((b) => sebelah(new THREE.PlaneGeometry(1.16, 0.87).translate(0, 0.7, 0.021), b))),
    new THREE.MeshStandardMaterial({ map: peta, roughness: 0.7 }),
  );
  const rangka = new THREE.Mesh(
    cantum(
      [false, true].flatMap((b) => [
        sebelah(new THREE.BoxGeometry(1.24, 0.95, 0.03).translate(0, 0.7, 0), b),
        ...[-0.59, 0.59].map((x) => sebelah(new THREE.BoxGeometry(0.06, 1.2, 0.04).translate(x, 0.6, 0), b)),
      ]),
    ),
    new THREE.MeshStandardMaterial({ color: "#2b3033", roughness: 0.6 }),
  );
  rangka.castShadow = true;
  akar.add(muka, rangka);
  const tulis = (m: VehicleModel) => {
    const c = kanvas.getContext("2d");
    if (!c) return;
    c.fillStyle = "#f4efe2";
    c.fillRect(0, 0, LEBAR, TINGGI);
    c.fillStyle = "#e9a415";
    c.fillRect(0, 0, LEBAR, 74);
    c.fillStyle = "#17191c";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const baris = (teks: string, y: number, besar: number, tebal: number) => {
      let s = besar;
      do c.font = `${tebal} ${s--}px ${HURUF}`;
      while (s > 20 && c.measureText(teks).width > LEBAR - 40);
      c.fillText(teks, LEBAR / 2, y);
    };
    baris("UNTUK DIJUAL", 40, 48, 700);
    baris(m.name, 140, 78, 700);
    baris(`RM${m.price.toLocaleString("en-MY")}`, 240, 124, 800);
    baris(`Lv.${m.minLevel ?? 1}`, 336, 62, 700);
    peta.needsUpdate = true;
  };
  return {
    akar,
    tulis,
    buang() {
      peta.dispose();
      for (const m of [muka, rangka]) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}

const kotakOrang = ({ x, z }: { x: number; z: number }): Rect => ({
  minX: x - 0.22,
  maxX: x + 0.22,
  minZ: z - 0.22,
  maxZ: z + 0.22,
});
const JARAK_SELAMAT = 0.6;
const JARAK_MOTOR = 3.6;
const jauhDari = (k: Rect, p: { x: number; z: number }, r: number) =>
  p.x < k.minX - r || p.x > k.maxX + r || p.z < k.minZ - r || p.z > k.maxZ + r;

/** Pepejal hanya selepas pemain dan kenderaannya berada di luar kotak itu, supaya tiada siapa terperangkap. */
function Pejal({ kotak, syarat }: { kotak: Rect; syarat?: () => boolean }) {
  const pasang = useRef(false);
  useEffect(
    () => () => {
      if (pasang.current) buangPelanggar([kotak]);
      pasang.current = false;
    },
    [kotak],
  );
  useFrame(() => {
    const mahu = syarat?.() ?? true;
    if (pasang.current && !mahu) buangPelanggar([kotak]);
    else if (
      !pasang.current &&
      mahu &&
      jauhDari(kotak, playerMutable.pos, JARAK_SELAMAT) &&
      jauhDari(kotak, playerMutable.motor, JARAK_MOTOR)
    )
      tambahPelanggar([kotak]);
    else return;
    pasang.current = mahu;
  });
  return null;
}
const KOTAK_ORANG = [kotakOrang(WATAK.din), kotakOrang(WATAK.penjual)];

function Ringan({ id }: { id: string }) {
  const k = useMemo(buatPameranRingan, []);
  useEffect(() => k.buang, [k]);
  useEffect(() => k.tukar(id), [k, id]);
  return <primitive object={k.mesh} />;
}

export function Pameran() {
  const online = useOnlineWorld((s) => s.active);
  const player = useGameStateStore((s) => s.player);
  const vehicles = useGameStateStore((s) => s.vehicles);
  const cawangan = useGameStateStore((s) => s.career.pasukan?.cawangan ?? 0);
  const realistik = useCharacterSet((s) => s.id === "realistik");
  const id = online || !player ? "van-kargo" : kenderaanPameran({ player, vehicles, cawangan }).id;
  const model = modelOf(id);
  const kind = model?.kind ?? "van";
  const letak = useMemo(() => tempatPameran(kind), [kind]);
  const kumpulan = useRef<THREE.Group>(null);
  useNearVisibility(kumpulan, TITIK);
  const isi = useRef<THREE.Group>(null);
  const sempadan = useMemo(() => {
    const { minX, maxX, minZ, maxZ } = letak.kotak;
    return new THREE.Box3(
      new THREE.Vector3(Math.min(minX, PAPAN.x - 0.7), 0, Math.min(minZ, PAPAN.z - 0.3)),
      new THREE.Vector3(maxX, 2.8, maxZ),
    );
  }, [letak]);
  useFrame(({ camera }) => {
    if (isi.current) isi.current.visible = !belakangGudang(camera, sempadan);
  });
  const papan = useMemo(buatPapan, []);
  useEffect(() => papan.buang, [papan]);
  useEffect(() => {
    if (!model) return;
    papan.tulis(model);
    let ada = true;
    void document.fonts?.load(`800 100px ${HURUF}`).then(
      () => ada && papan.tulis(model),
      () => undefined,
    );
    return () => {
      ada = false;
    };
  }, [papan, model]);
  return (
    <>
      <Pejal kotak={letak.kotak} />
      {!online && KOTAK_ORANG.map((k) => <Pejal key={k.minX} kotak={k} syarat={watakBertugas} />)}
      <group ref={kumpulan} name="pameran">
        <group ref={isi}>
          <group position={[letak.x, 0.03, letak.z]} rotation-y={letak.heading}>
            {RUPA_BAHARU && realistik ? (
              <Suspense fallback={null}>
                <PameranBaharu key={id} id={id} />
              </Suspense>
            ) : (
              <Ringan id={id} />
            )}
          </group>
          {!online && <primitive object={papan.akar} position={[PAPAN.x, 0.03, PAPAN.z]} rotation-y={PAPAN.putar} />}
        </group>
      </group>
    </>
  );
}
