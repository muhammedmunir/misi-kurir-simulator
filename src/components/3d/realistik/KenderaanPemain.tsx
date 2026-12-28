import { tahapKini } from "@/bengkel/naik-taraf";
import { isPallet } from "@/delivery/pallet";
import { assetUrl } from "@/lib/asset-url";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { activeVehicleOf } from "@/vehicles/garage";
import { useMuat } from "@/warehouse/muat-gudang";
import { scooterLightingOn } from "@/world/daytime";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { steeringAngle } from "../driving";
import { boarding } from "../motor-transition";
import { readInput } from "../player/input";
import { muatan } from "../player/muatan";
import { playerMutable } from "../player/state";
import { rideFit } from "../ride-fit";
import { RIDER_STEER_ANGLE } from "../rider-ik";
import { buatBasikal } from "./basikal-moden";
import type { BadanDua } from "./bentuk";
import { CerminBaharu, cerminSisi } from "./cermin";
import { Gantungan } from "./gantungan";
import { bahanKabin, binaKabin } from "./kabin";
import { buatKapcai } from "./kapcai";
import {
  BUKAAN,
  DATA,
  MODEL,
  bahagian,
  bahanAsal,
  bahanKaca,
  bahanKenderaan,
  calarCat,
  darjahCalar,
  failBadan,
  failJalan,
  seragamKenderaan,
} from "./kenderaan";
import {
  buangGeometri,
  buatEkor,
  buatEngkol,
  buatKotak,
  buatLampuLori,
  buatPalet,
  buatPlat,
} from "./kenderaan-bahagian";
import { KABIN, ukuranTunggang } from "./kenderaan-ukuran";
import { lampuDepan } from "./lampu-depan";
import { buatMotoElektrik } from "./moto-elektrik";
import { buangKumpulan, buatPintuBelakang } from "./pintu-belakang";
import { buatRodaDua } from "./roda-dua";
import { useSediaShader } from "./sedia-shader";
import { buatTopi, sediaTopi } from "./topi";

const kapKelas = (g: THREE.BufferGeometry, m: THREE.Material, bayang = true) => {
  const x = new THREE.Mesh(g, m);
  if (!bayang) x.userData.noShadow = true;
  return x;
};

/** Cat yang ditukar daripada warna asal model. */
const WARNA: Partial<Record<string, string>> = { "gen-2-matic": "#126a66" };

/** Badan yang dilukis dengan kod, menggantikan model yang dimuat turun. */
const LUKIS: Partial<Record<string, () => BadanDua>> = {
  basikal: () => buatBasikal(),
  "kapcai-110": () => buatKapcai(),
  "e-moto-prestasi": () => buatMotoElektrik(),
};

/** Separuh lebar model papan pemuka (m) selepas hujungnya diratakan. */
const HUJUNG_PAPAN = 0.62;
/** Jalur bergerigi pada tepi jauhnya (m). */
const TEPI_PAPAN = 0.05;

/** Kereta yang bahagian dalamnya dilukis dengan kod; yang lain masih memakai papan pemuka imbasan. */
const KABIN_KOD: ReadonlySet<string> = new Set(["hatchback"]);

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
  const stereng = new THREE.Group();
  stereng.position.set(kabin.x, kabin.wheelY, kabin.wheelZ);
  stereng.rotation.x = 0.49;
  const roda = new THREE.Mesh(g.stereng, bahan.stereng);
  stereng.add(roda);
  if (KABIN_KOD.has(nama)) {
    const dalam = binaKabin(kabin, nama);
    const teduh = [kerusi, roda].map((m) => {
      const b = bahanKabin(kabin, nama, dalam.surya, (m.material as THREE.MeshStandardMaterial).clone());
      m.material = b;
      return b;
    });
    akar.add(kerusi, dalam.akar, stereng);
    return { akar, roda, dalam, buang: teduh };
  }
  // Plastik pudar: pantulan langit pada papan pemuka memutihkannya dari tempat duduk pemandu.
  const plastik = (bahan.papan as THREE.MeshStandardMaterial).clone();
  plastik.roughness = 1;
  plastik.roughnessMap = null;
  plastik.metalness = 0;
  plastik.metalnessMap = null;
  // Matahari menembusi bumbung kerana kabin tidak menerima bayang, jadi warnanya digelapkan.
  plastik.color.multiplyScalar(0.22);
  plastik.envMapIntensity = 0.35;
  // Hujung model papan pemuka bergerigi; bucunya ditarik ke satu satah supaya rata dilihat dari tempat duduk.
  const titik = g.papan.attributes.position;
  g.papan.computeBoundingBox();
  const depan = (g.papan.boundingBox as THREE.Box3).max.z;
  for (let i = 0; i < titik.count; i++) {
    titik.setX(i, THREE.MathUtils.clamp(titik.getX(i), -HUJUNG_PAPAN, HUJUNG_PAPAN));
    // Tepi jauh di bawah cermin depan turut diluruskan.
    if (titik.getZ(i) > depan - TEPI_PAPAN) titik.setZ(i, depan);
  }
  titik.needsUpdate = true;
  const papan = new THREE.Mesh(g.papan, plastik);
  // Bahagian atas papan pemuka separas bawah stereng; hujungnya berhenti di pangkal cermin depan.
  papan.position.set(0, kabin.wheelY - 0.38, kabin.wheelZ - 0.05);
  papan.scale.set((kabin.edge * 2 - 0.26) / (HUJUNG_PAPAN * 2), 0.92, (KABIN[nama].kaca - kabin.wheelZ) / 0.7);
  akar.add(kerusi, papan, stereng);
  return { akar, roda, dalam: null, buang: [plastik] };
}

function bina(id: string, adegan: THREE.Object3D, kabinAdegan: THREE.Object3D) {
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
  const badan = bahanKenderaan(asal, "badan", s, { catAsal: d.cat, cat, buka: BUKAAN[nama] });
  const kod = LUKIS[nama]?.() ?? null;
  akar.add(kod ? kod.tetap : kapKelas(g.badan, badan));
  const plat = buatPlat(d, "MKS 2057", !kereta);
  akar.add(plat);
  const buang: THREE.Material[] = [badan];

  let pintu: THREE.Group | null = null;
  let kabin: ReturnType<typeof buatKabin> | null = null;
  if (ukur.cabin) {
    kabin = buatKabin(kabinAdegan, ukur.cabin, nama);
    const kaca = bahanKaca(asal, s, false);
    const kacaPintu = bahanKaca(asal, s, true);
    const panel = bahanKenderaan(asal, "pintu", s, { catAsal: d.cat, buka: BUKAAN[nama] });
    pintu = new THREE.Group();
    pintu.add(kapKelas(g.badan, panel), kapKelas(g.badan, kacaPintu, false));
    pintu.visible = false;
    buang.push(...kabin.buang);
    akar.add(kabin.akar, kapKelas(g.badan, kaca, false), pintu);
    buang.push(kaca, kacaPintu, panel);
  }

  // Hendal, garpu dan roda hadapan motor membelok pada paksi kemudi yang condong.
  const hendal = new THREE.Group();
  if (kod) {
    hendal.add(kod.hendal);
    buang.push(...kod.bahan);
    for (const b of kod.bahan) if (b instanceof THREE.MeshPhysicalMaterial) calarCat(b, s);
  } else if (g.stereng) hendal.add(kapKelas(g.stereng, badan));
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
  akar.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.userData.noShadow !== true) o.castShadow = o.receiveShadow = true;
  });
  const cermin = new CerminBaharu(
    nama,
    LUKIS[nama] ? {} : g,
    d.kotak[2] - 0.2,
    kereta ? Math.max(1.2, d.kotak[4] * 0.7) : 1.25,
  );
  (kereta || cermin.padaBadan ? akar : hendal).add(cermin.kaca, ...(cermin.badan ? [cermin.badan] : []));
  return { akar, d, ukur, s, cermin, hendal, roda, engkol, pintu, kabin, ekor, kod, buang, plat, peti: kotak };
}

const paksi = new THREE.Vector3();
const belok = new THREE.Matrix4();
const songsang = new THREE.Matrix4();
const m1 = new THREE.Matrix4();
const m2 = new THREE.Matrix4();
const e1 = new THREE.Euler(0, 0, 0, "YXZ");

const ENGKOL_SEDIA = 2.35;
function keSedia(sudut: number, dt: number) {
  const beza = THREE.MathUtils.euclideanModulo(ENGKOL_SEDIA - sudut + Math.PI, Math.PI * 2) - Math.PI;
  return sudut + beza * (1 - Math.exp(-5 * dt));
}

/** Kenderaan pemain dalam rupa baharu; fizik, bateri dan muatan kekal milik modul permainan. */
export default function KenderaanPemain({ id }: { id: string }) {
  const model = useGLTF(assetUrl(failBadan(MODEL[id])));
  const kabin = useGLTF(assetUrl(failJalan("kabin")));
  const belumMasuk = useMuat((s) => s.palet);
  const palet =
    useDeliveryStore((s) => s.session.cargo.filter((p) => isPallet(p) && p.status !== "delivered").length) - belumMasuk;
  const memuat = useMuat((s) => s.memuat);
  const muatanNaik = useGameStateStore((s) => {
    const v = activeVehicleOf(s.vehicles, s.activeVehicleId);
    return v?.id === id ? tahapKini(v, "kapasiti") : 0;
  });
  const keadaan = useGameStateStore((s) => Math.round(s.vehicles.find((v) => v.id === id)?.condition ?? 100));
  const malam = useGameStateStore((s) => scooterLightingOn(s.settings.rainMode, s.worldMinutes));
  const k = useMemo(() => bina(id, model.scene, kabin.scene), [id, model, kabin]);
  // Palet dibina berasingan: seluruh lori yang dibina semula hilang sementara shadernya disediakan.
  const muatanPalet = useMemo(() => {
    const g = (k.d.lantai && buatPalet(Math.max(0, palet), k.d.lantai)) || new THREE.Group();
    for (const o of g.children) o.castShadow = o.receiveShadow = true;
    return g;
  }, [k, palet]);
  useLayoutEffect(() => {
    k.akar.add(muatanPalet);
    return () => {
      k.akar.remove(muatanPalet);
    };
  }, [k, muatanPalet]);
  useEffect(() => () => buangKumpulan(muatanPalet), [muatanPalet]);
  // Pintu belakang terbuka selagi pekerja memuat.
  useEffect(() => {
    if (!memuat) return;
    const buka = buatPintuBelakang(MODEL[id]);
    if (!buka) return;
    k.akar.add(buka);
    return () => {
      k.akar.remove(buka);
      buangKumpulan(buka);
    };
  }, [memuat, id, k]);
  const topi = useGLTF(assetUrl(failJalan("topi")));
  useSediaShader(k.akar, {
    tambahan: () => {
      sediaTopi(topi.scene);
      return buatTopi(k.ukur.topi ?? "penuh", useGameStateStore.getState().player?.topi?.gaya);
    },
  });
  useSediaShader(muatanPalet);
  const gantungan = useMemo(() => new Gantungan(!!k.ukur.cabin), [k]);
  useLayoutEffect(() => {
    rideFit.current = k.ukur;
    muatan.peti = k.peti;
    cerminSisi.semasa = k.cermin;
    // Kapasiti yang dinaik taraf kelihatan: peti lebih lebar setiap tahap.
    k.peti?.scale.set(1 + 0.08 * muatanNaik, 1 + 0.03 * muatanNaik, 1);
    // Alat ukur sentuhan tangan dan kaki (dev).
    if (import.meta.env.DEV) Object.assign(window, { __tunggang: rideFit });
    return () => {
      if (rideFit.current === k.ukur) rideFit.current = null;
      if (muatan.peti === k.peti) muatan.peti = null;
      if (cerminSisi.semasa === k.cermin) cerminSisi.semasa = null;
    };
  }, [k, muatanNaik]);
  useEffect(
    () => () => {
      lampuDepan.intensity = 0;
      for (const b of k.buang) b.dispose();
      k.cermin.buang();
      k.kabin?.dalam?.buang();
      buangGeometri(k.plat, k.ekor?.akar, k.engkol?.akar, k.peti, k.kod?.tetap, k.kod?.hendal);
    },
    [k],
  );

  useFrame((_, dt) => {
    const p = playerMutable;
    const { motor, transition: t } = p;
    const { ukur, s, d } = k;
    const memandu = !p.onFoot;
    const tudung = k.peti?.getObjectByName("tudung-peti");
    if (tudung) tudung.rotation.x = muatan.tudung * 1.8;
    const masuk = memandu ? readInput() : null;
    s.brek.value = Number(
      masuk !== null && !t && (masuk.brake || (Math.abs(masuk.forward) > 0.15 && masuk.forward * motor.speed < 0)),
    );
    s.malam.value = Number(memandu && malam);
    s.calar.value = darjahCalar(keadaan);
    if (k.ekor) k.ekor.bahan.emissiveIntensity = s.malam.value * 0.7 + s.brek.value * 2.6;
    if (k.kod) {
      k.kod.depan.emissiveIntensity = s.malam.value * 3;
      k.kod.ekor.emissiveIntensity = s.malam.value * 0.7 + s.brek.value * 2.6;
    }
    lampuDepan.intensity = s.malam.value * (ukur.cabin ? 620 : 380);
    // Punca diangkat melebihi kanta: dari aras kanta, cahaya mengiringi jalan dan hampir tidak menerangi aspal.
    if (s.malam.value) {
      const { z } = d.lampu.depan;
      lampuDepan.angle = ukur.cabin ? 0.5 : 0.36;
      k.akar.updateWorldMatrix(true, false);
      k.akar.localToWorld(lampuDepan.position.set(0, 1.7, z + 0.12));
      k.akar.localToWorld(lampuDepan.target.position.set(0, 0, z + 13));
    }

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
    // Berhenti: pedal kanan dikayuh balik ke depan atas, sedia ditekan, sementara kaki kiri di tanah.
    if (k.engkol && Math.abs(motor.speed) < 0.05) p.bicycleCrank = keSedia(p.bicycleCrank, dt);
    k.engkol?.putar(p.bicycleCrank);
    if (k.kabin) k.kabin.roda.rotation.z = steeringAngle(steer);
    k.kabin?.dalam?.kemas();

    if (k.pintu && d.pintu && ukur.cabin) {
      const titik = t?.kind === "mounting" ? t.side : t?.end;
      const buka = t ? boarding(t, true).angle : 0;
      const sisi =
        titik && buka > 0
          ? Math.sign((titik.x - motor.x) * Math.cos(motor.heading) - (titik.z - motor.z) * Math.sin(motor.heading))
          : 0;
      s.sisi.value = sisi;
      for (const [n, panel] of k.kabin?.dalam?.pintu ?? []) panel.visible = n !== sisi;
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

  return <primitive object={k.akar} />;
}

useGLTF.preload(assetUrl(failJalan("kabin")));
