import { kelipKecemasan } from "@/lib/npc-traffic";
import { useGameStateStore } from "@/store/gamestate";
import { scooterLightingOn } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { sunlightView } from "../Atmosphere";
import { useTrafficStep } from "../NPCTraffic";
import { CAR_MODELS, carModelFor, carModelPath } from "../car-models";
import { kotakDalamCermin } from "../pandangan-belakang";
import { PENGGANTI, gabungKereta, instansKereta, instansPlat, useModelJalan, warnaKereta } from "./armada";
import { DATA, type NamaModel, TOPENG_KOTOR, bahagian, bahanAsal, bahanKenderaan, seragamKenderaan } from "./kenderaan";
import { useSediaShader } from "./sedia-shader";

const { clamp, damp } = THREE.MathUtils;
const NAMA = CAR_MODELS.map((url) => PENGGANTI[carModelPath(url)]);
/** Ruang tambahan bagi kereta ujian yang ditambah melalui alat pembangun. */
const LEBIH = 2;
/** Lebih jauh daripada ini kereta dilukis dengan geometri ringkas; putaran rodanya tidak lagi kelihatan. */
const JAUH = 45;

/** Cahaya lampu hadapan di atas jalan: dua tompok lembut yang bertindih. */
function suluhan(muat: number) {
  const k = document.createElement("canvas");
  k.width = 128;
  k.height = 256;
  const c = k.getContext("2d");
  if (c) {
    c.globalCompositeOperation = "lighter";
    for (const x of [44, 84]) {
      c.save();
      c.translate(x, 170);
      c.scale(1, 3.2);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 44);
      g.addColorStop(0, "rgba(255,236,205,0.6)");
      g.addColorStop(0.45, "rgba(255,226,186,0.2)");
      g.addColorStop(1, "rgba(255,220,180,0)");
      c.fillStyle = g;
      c.fillRect(-64, -54, 128, 81);
      c.restore();
    }
    // Pudar juga di pangkal supaya cahaya tidak bermula dengan garis lurus di bampar.
    const pangkal = c.createLinearGradient(0, 256, 0, 196);
    pangkal.addColorStop(0, "rgba(0,0,0,0)");
    pangkal.addColorStop(1, "rgba(0,0,0,1)");
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = pangkal;
    c.fillRect(0, 0, 128, 256);
  }
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  const bahan = new THREE.MeshBasicMaterial({
    map: t,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  // Bahagian bawah kanvas berada di bampar.
  const g = new THREE.PlaneGeometry(4.6, 11)
    .rotateX(-Math.PI / 2)
    .rotateY(Math.PI)
    .translate(0, 0.045, 5.2);
  const mesh = new THREE.InstancedMesh(g, bahan, muat);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.userData.noShadow = true;
  mesh.renderOrder = 2;
  return mesh;
}

/** Trafik rupa baharu: simulasi asal, dengan roda berpusing dan membelok serta badan menunduk ketika brek. */
export default function TrafikBaharu({ count }: { count: number }) {
  const { initial, step } = useTrafficStep(count);
  const malam = useGameStateStore((s) => scooterLightingOn(s.settings.rainMode, s.worldMinutes));
  const sedan = useModelJalan("sedan");
  const teksi = useModelJalan("teksi");
  const vanKecil = useModelJalan("van-kecil");
  const suv = useModelJalan("suv");
  const hatchback = useModelJalan("hatchback");
  const van = useModelJalan("van");
  const t = useMemo(() => {
    const model: Partial<Record<NamaModel, THREE.Object3D>> = {
      sedan,
      teksi,
      suv,
      hatchback,
      van,
      "van-kecil": vanKecil,
    };
    const s = seragamKenderaan();
    const muat = NAMA.map((_, j) => initial.filter((_, i) => carModelFor(i) === j).length + LEBIH);
    const kumpulan = NAMA.map((nama, j) => {
      const adegan = model[nama] as THREE.Object3D;
      const g = bahagian(adegan);
      const badan = instansKereta(g.badan, nama, adegan, s, muat[j]);
      const ringan = gabungKereta(nama, adegan, 2);
      const jauh = instansKereta(ringan, nama, adegan, s, muat[j]);
      ringan.dispose();
      const bahan = bahanKenderaan(bahanAsal(adegan), "pejal", s, {
        catAsal: DATA[nama].cat,
        ketat: TOPENG_KOTOR.has(nama),
      });
      const roda = new THREE.InstancedMesh(g["roda-depan-kiri"], bahan, muat[j] * 4);
      roda.count = 0;
      roda.frustumCulled = false;
      roda.castShadow = roda.receiveShadow = true;
      return { nama, badan, jauh, roda, kotak: g.badan.boundingBox as THREE.Box3 };
    });
    const jumlah = muat.reduce((a, b) => a + b, 0);
    const plat = instansPlat(jumlah);
    const suluh = suluhan(jumlah);
    const akar = new THREE.Group();
    akar.name = "trafik";
    akar.add(plat.mesh, suluh, ...kumpulan.flatMap((k) => [k.badan.mesh, k.jauh.mesh, k.roda]));
    return { akar, kumpulan, plat, suluh };
  }, [initial, sedan, teksi, vanKecil, suv, hatchback, van]);
  useEffect(
    () => () => {
      t.plat.buang();
      t.suluh.geometry.dispose();
      const cahaya = t.suluh.material as THREE.MeshBasicMaterial;
      cahaya.map?.dispose();
      cahaya.dispose();
      for (const { badan, jauh, roda } of t.kumpulan) {
        for (const { mesh } of [badan, jauh]) {
          mesh.geometry.dispose();
          (mesh.material as THREE.Material).dispose();
        }
        (roda.material as THREE.Material).dispose();
      }
    },
    [t],
  );
  useSediaShader(t.akar);
  const alat = useMemo(
    () => ({
      pandang: new THREE.Frustum(),
      asas: new THREE.Matrix4(),
      m: new THREE.Matrix4(),
      n: new THREE.Matrix4(),
      kotak: new THREE.Box3(),
      e: new THREE.Euler(0, 0, 0, "YXZ"),
      kereta: [] as { sudut: number; kemudi: number; angguk: number }[],
    }),
    [],
  );

  useFrame(({ camera, clock }, delta) => {
    const { before, now } = step(clock.elapsedTime, delta);
    const { pandang, asas, m, n, kotak, e, kereta } = alat;
    const dt = clamp(delta, 1e-3, 0.05);
    camera.updateMatrixWorld();
    pandang.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    t.plat.mesh.count = t.suluh.count = 0;
    for (const k of t.kumpulan) k.badan.mesh.count = k.jauh.mesh.count = k.roda.count = 0;
    now.forEach((npc, i) => {
      const k = t.kumpulan[carModelFor(i)];
      const dahulu = before[i];
      const { x, z } = npc.position;
      const jarak = Math.hypot(x - dahulu.position.x, z - dahulu.position.z);
      kereta[i] ??= { sudut: 0, kemudi: 0, angguk: 0 };
      const g = kereta[i];
      const [depan, belakang] = DATA[k.nama].roda;
      g.sudut = (g.sudut + jarak / depan.r) % (Math.PI * 2);
      // Sudut roda hadapan dikira daripada lengkung laluan sebenar kereta.
      const pusing = Math.atan2(Math.sin(npc.heading - dahulu.heading), Math.cos(npc.heading - dahulu.heading));
      const kemudi = jarak > 1e-3 ? clamp(Math.atan(((depan.z - belakang.z) * pusing) / jarak), -0.55, 0.55) : g.kemudi;
      g.kemudi = damp(g.kemudi, kemudi, 9, dt);
      g.angguk = damp(g.angguk, clamp(((dahulu.speed - npc.speed) / dt) * 0.006, -0.016, 0.028), 6, dt);

      asas.makeRotationY(npc.heading).setPosition(x, 0, z);
      kotak.copy(k.kotak).applyMatrix4(asas);
      if (!pandang.intersectsBox(kotak) && !kotakDalamCermin(kotak) && !sunlightView.intersectsBox(kotak)) return;
      const dekat = Math.hypot(x - camera.position.x, z - camera.position.z) < JAUH;
      const { mesh, cat, isyarat } = dekat ? k.badan : k.jauh;
      const w = warnaKereta(k.nama, i * 5 + 1);
      cat.setXYZ(mesh.count, w.r, w.g, w.b);
      isyarat.setXY(
        mesh.count,
        Number(npc.speed < dahulu.speed || npc.speed < 0.08) + 2 * Number(kelipKecemasan(npc)),
        Number(malam),
      );
      n.copy(asas).multiply(m.makeRotationFromEuler(e.set(g.angguk, 0, 0)));
      t.plat.tambah(k.nama, n, i);
      mesh.setMatrixAt(mesh.count++, n);
      for (const [r, hadapan] of dekat
        ? ([
            [depan, true],
            [belakang, false],
          ] as const)
        : [])
        for (const sisi of [1, -1]) {
          n.copy(asas).multiply(
            m.makeRotationFromEuler(e.set(g.sudut, hadapan ? g.kemudi : 0, 0)).setPosition(sisi * r.x, r.y, r.z),
          );
          if (sisi < 0) n.multiply(m.makeRotationY(Math.PI));
          k.roda.setMatrixAt(k.roda.count++, n);
        }
      if (malam) t.suluh.setMatrixAt(t.suluh.count++, asas.multiply(m.makeTranslation(0, 0, k.kotak.max.z)));
    });
    for (const { badan, jauh, roda } of t.kumpulan) {
      for (const { mesh, cat, isyarat } of [badan, jauh]) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = cat.needsUpdate = isyarat.needsUpdate = mesh.visible;
      }
      roda.visible = roda.count > 0;
      roda.instanceMatrix.needsUpdate = roda.visible;
    }
    t.suluh.visible = t.suluh.count > 0;
    t.suluh.instanceMatrix.needsUpdate = true;
    t.plat.kemas();
  });
  return <primitive object={t.akar} />;
}
