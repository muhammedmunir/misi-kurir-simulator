import * as THREE from "three";
import { suntik } from "./bahan.js";
import { buatTopi, topiDipakai } from "./kenderaan.js";
import { hadap, ik, paksi, putarDunia } from "./watak.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, lerp, smoothstep, damp } = THREE.MathUtils;
const sudutDekat = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const TEMPOH_NAIK = 2.3;

/** Ketinggian permukaan boleh dipijak. */
export function lantai(x, z) {
  if (x < -4.2 && x > -7.2 && z < 26.3 && z > -13.6) return 0.24;
  if (Math.abs(x) < 3.6) return 0;
  if (x > 3.6 && x < 5.3) return 0.14;
  if (x >= 5.3 && x < 12.7 && z > -7.3 && z < 2.1) return 0.14;
  if (x < -3.6 && x > -4.25) return 0.15;
  return 0.05;
}

// [xMin, xMax, zMin, zMax, tinggi]
export const HALANGAN = [
  [-16, -7.2, -13.7, 26.4, 11],
  ...[26.3, 20.6, 14.9, 9.2, 3.5, -2.2, -7.9, -13.6].map((z) => [-4.78, -4.18, z - 0.3, z + 0.3, 4]),
  [-6.4, -5.1, 7.1, 8.4, 1.2],
  [-6.4, -5.1, 4.35, 5.65, 1.2],
  [-5.4, -4.75, -1.8, 3.35, 1.1],
  [-7.2, -6.6, 1.5, 3.1, 1.2],
  [6.5, 7.7, -6.5, -3.1, 1.2],
  [7.1, 8.5, -0.4, 1.0, 1],
  [10.2, 11.5, -0.1, 1.3, 1],
  [3.8, 4.2, -9.6, -9.2, 9],
  [3.8, 4.2, 11.4, 11.8, 9],
  [3.8, 4.2, -31.2, -30.8, 9],
  [12.9, 14.3, -11.2, -9.8, 6],
  [5.4, 6.0, -9.3, -8.7, 1.1],
];

function tolak(pos, r, senarai) {
  for (const [x0, x1, z0, z1] of senarai) {
    const cx = clamp(pos.x, x0, x1);
    const cz = clamp(pos.z, z0, z1);
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const d = Math.hypot(dx, dz);
    if (d === 0) {
      const j = [pos.x - x0, x1 - pos.x, pos.z - z0, z1 - pos.z];
      const m = j.indexOf(Math.min(...j));
      if (m === 0) pos.x = x0 - r;
      else if (m === 1) pos.x = x1 + r;
      else if (m === 2) pos.z = z0 - r;
      else pos.z = z1 + r;
    } else if (d < r) {
      pos.x = cx + (dx / d) * r;
      pos.z = cz + (dz / d) * r;
    }
  }
}

export function buatPemain({ scene, camera, kanvas, watak, motor }) {
  const kekunci = new Set();
  addEventListener("keydown", (e) => {
    if (["Space", "ArrowUp", "ArrowDown"].includes(e.code)) e.preventDefault();
    if (e.code === "KeyE" && !e.repeat) tukar();
    kekunci.add(e.code);
  });
  addEventListener("keyup", (e) => kekunci.delete(e.code));
  addEventListener("blur", () => kekunci.clear());

  const pos = V(-1.35, 0, 5.6);
  let arah = Math.PI;
  let laju = 0;
  let mod = "jalan"; // jalan | naik | tunggang | turun
  let t = 0;
  let gayaLari = 0;
  let giliran = 0;
  let turunKaki = 1;
  let brekKuat = 0;

  motor.akar.position.set(-2.55, 0, 2.4);
  motor.arah = Math.PI;
  motor.akar.rotation.y = motor.arah;

  const topi = buatTopi();
  motor.condong.add(topi);
  watak.akar.traverse((o) => {
    if (!o.isMesh) return;
    // Kira anjakan dalam ruang asal bucu; kedudukan model dimampatkan (quantized).
    const g = o.geometry;
    const n = g.attributes.position.count;
    const alih = new Float32Array(n * 3);
    if (o.isSkinnedMesh) {
      o.updateWorldMatrix(true, false);
      o.skeleton.update();
      const dunia = (i, d) => o.applyBoneTransform(i, d.fromBufferAttribute(g.attributes.position, i));
      let [r0, r1, w0, w1] = [
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
      ];
      const v = V();
      const semua = [];
      for (let i = 0; i < n; i++) {
        const y = g.attributes.position.getY(i);
        dunia(i, v);
        semua.push(v.clone());
        r0 = Math.min(r0, y);
        r1 = Math.max(r1, y);
        w0 = Math.min(w0, v.y);
        w1 = Math.max(w1, v.y);
      }
      const nisbah = (r1 - r0) / (w1 - w0);
      const pusat = V(0, 1.695, 0.012);
      semua.forEach((w, i) => {
        if (w.y < 1.685) return;
        const d = w.clone().sub(pusat);
        const k = Math.min(1, 0.1 / Math.max(Math.hypot(d.x / 0.88, d.y, d.z / 1.12), 0.001));
        d.multiplyScalar((k - 1) * nisbah).toArray(alih, i * 3);
      });
    }
    g.setAttribute("alihTopi", new THREE.BufferAttribute(alih, 3));
    suntik(o.material, {
      seragam: { topiDipakai },
      bucuAtas: "uniform float topiDipakai; attribute vec3 alihTopi;",
      bucu: "transformed += alihTopi * topiDipakai;",
    });
  });
  const letakTopi = (diKepala) => {
    topiDipakai.value = diKepala ? 1 : 0;
    if (diKepala) {
      watak.tulang.Head.add(topi);
      // Paksi kepala: X ke atas, Y ke hadapan, Z ke kiri
      topi.quaternion
        .setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)))
        .multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.03));
      topi.position.set(0.112, 0.008, 0);
      topi.scale.setScalar(1.0);
    } else {
      motor.condong.add(topi);
      topi.position.set(0, 1.375, -0.74);
      topi.rotation.set(0, 0.5, 0);
    }
  };
  letakTopi(false);

  // Kamera orbit: seret untuk pusing, roda tetikus untuk zum
  const kam = { yaw: 0.16, pitch: 0.2, jarak: 3.7, sasaranJarak: 3.7, fokus: V(), rehat: 9, jauhSebenar: 3.7 };
  const jari = new Map();
  let cubit = 0;
  kanvas.addEventListener("pointerdown", (e) => {
    kanvas.setPointerCapture(e.pointerId);
    jari.set(e.pointerId, [e.clientX, e.clientY]);
    cubit = 0;
  });
  kanvas.addEventListener("pointermove", (e) => {
    const l = jari.get(e.pointerId);
    if (!l) return;
    if (jari.size === 1) {
      kam.yaw -= (e.clientX - l[0]) * 0.0052;
      kam.pitch = clamp(kam.pitch + (e.clientY - l[1]) * 0.0042, -0.22, 1.25);
      kam.rehat = 0;
    }
    jari.set(e.pointerId, [e.clientX, e.clientY]);
    if (jari.size === 2) {
      const [a, b] = [...jari.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (cubit) kam.sasaranJarak = clamp(kam.sasaranJarak * (cubit / d), 1.5, 11);
      cubit = d;
    }
  });
  for (const n of ["pointerup", "pointercancel"]) kanvas.addEventListener(n, (e) => jari.delete(e.pointerId));
  kanvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      kam.sasaranJarak = clamp(kam.sasaranJarak * Math.exp(e.deltaY * 0.0011), 1.5, 11);
    },
    { passive: false },
  );

  const dekatMotor = () => mod === "jalan" && pos.distanceTo(motor.akar.position) < 2.1;
  function tukar() {
    if (dekatMotor()) {
      mod = "naik";
      t = 0;
    } else if (mod === "tunggang" && Math.abs(motor.laju) < 0.6) {
      mod = "turun";
      t = 1;
      motor.laju = 0;
    }
  }

  const rujuk = {};
  watak.main("idle", 0);
  watak.kemas(0);
  for (const n of ["L_Thigh", "R_Thigh", "L_UpperArm", "R_UpperArm", "L_Calf", "R_Calf"])
    rujuk[n] = watak.tulang[n].quaternion.clone();
  const I = new THREE.Quaternion();

  function besarkan(nama, k) {
    const b = watak.tulang[nama];
    const d = rujuk[nama].clone().invert().multiply(b.quaternion);
    if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    const s = 2 * Math.acos(clamp(d.w, -1, 1));
    const n = Math.sin(s / 2);
    if (n < 1e-4) return;
    d.setFromAxisAngle(V(d.x / n, d.y / n, d.z / n), s * k);
    b.quaternion.copy(rujuk[nama]).multiply(d);
  }
  const condongBadan = (nama, paksiDunia, sudut) =>
    putarDunia(watak.tulang[nama], new THREE.Quaternion().setFromAxisAngle(paksiDunia, sudut));

  /** Pose menunggang; w = 0 berdiri di sisi motor, 1 duduk sepenuhnya. */
  function poseMotor(w, dt) {
    const T = watak.tulang;
    const m = motor.condong.matrixWorld;
    motor.akar.updateMatrixWorld(true);
    const q = motor.condong.getWorldQuaternion(new THREE.Quaternion());
    const L = (x, y, z) => V(x, y, z).applyMatrix4(m);
    const seat = motor.condong.worldToLocal(motor.tempat.getWorldPosition(V()));

    // Laluan pinggul: berdiri → condong ke motor → melangkah → duduk
    const s = smoothstep;
    const hip = new THREE.CatmullRomCurve3([
      V(0.6, 0.895, -0.1),
      V(0.5, 0.92, -0.12),
      V(0.2, 1.0, -0.17),
      V(0.02, seat.y + 0.07, seat.z - 0.01),
      seat.clone(),
    ]).getPoint(w);
    watak.akar.position.copy(L(hip.x, hip.y - 0.895, hip.z));
    watak.akar.quaternion.copy(q);
    if (w < 1) {
      // Kekalkan tegak semasa berdiri, ikut condong motor apabila duduk
      const tegak = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), motor.arah + Math.sin(w * Math.PI) * 0.22);
      watak.akar.quaternion.copy(tegak).slerp(q, s(w, 0.6, 1));
    }
    watak.akar.updateMatrixWorld(true);

    const kanan = V(1, 0, 0).applyQuaternion(q);
    const depan = V(0, 0, 1).applyQuaternion(q);
    const atas = V(0, 1, 0).applyQuaternion(q);
    const naikKaki = Math.sin(clamp((w - 0.2) / 0.55, 0, 1) * Math.PI);
    const tunduk = 0.3 * s(w, 0.1, 0.9) + naikKaki * 0.2;
    condongBadan("Spine1", kanan, tunduk * 0.55);
    condongBadan("Spine2", kanan, tunduk * 0.5);
    condongBadan("Spine1", depan, naikKaki * 0.16 - motor.lean * 0.28 * w);
    condongBadan("Neck", kanan, -tunduk * 0.5 - 0.06 * w);
    condongBadan("Head", kanan, -tunduk * 0.5 - 0.08 * w);
    condongBadan("Head", V(0, 1, 0), clamp(motor.belok * 0.5, -0.35, 0.35) * w);

    // Kaki kanan melangkah di hadapan kotak; kaki kiri menahan berat
    const pijakL = motor.condong.worldToLocal(motor.pijak.L.getWorldPosition(V()));
    const pijakR = motor.condong.worldToLocal(motor.pijak.R.getWorldPosition(V()));
    const tapakL = V(0.33, 0.115, -0.1);
    const tapakR = V(-0.29, 0.115, -0.1);
    const langkah = new THREE.CatmullRomCurve3([
      V(0.5, 0.1, -0.12),
      V(0.47, 0.42, -0.42),
      V(0.26, 0.98, -0.36),
      V(-0.12, 1.1, -0.2),
      V(-0.38, 0.62, -0.06),
      tapakR,
    ]);
    const duduk = s(w, 0.86, 1);
    const kakiR = langkah.getPoint(clamp((w - 0.16) / 0.68, 0, 1));
    const kakiL = V(0.69, 0.1, -0.1).lerp(tapakL, s(w, 0.45, 0.8));
    const kiR = kakiR.clone().lerp(pijakR.clone().add(V(-0.03, 0.115, -0.09)), duduk * s(turunKaki, 1, 0.3));
    const kiL = kakiL.clone().lerp(pijakL.clone().add(V(0.03, 0.115, -0.09)), duduk * (1 - turunKaki));
    const lututR = depan
      .clone()
      .addScaledVector(kanan, -0.26 - naikKaki * 0.7)
      .addScaledVector(atas, 0.4 + naikKaki * 0.6)
      .normalize();
    const lututL = depan.clone().addScaledVector(kanan, 0.26).addScaledVector(atas, 0.3).normalize();
    ik(T.L_Thigh, T.L_Calf, T.L_Foot, L(kiL.x, kiL.y, kiL.z), lututL);
    ik(T.R_Thigh, T.R_Calf, T.R_Foot, L(kiR.x, kiR.y, kiR.z), lututR);
    // Tapak kaki: X tulang kaki ke bawah, Z ke sisi
    const tapak = (sisi) => {
      const luar = 0.16 * sisi;
      const x = atas.clone().negate().addScaledVector(depan, 0.02);
      const hadapan = depan.clone().addScaledVector(kanan, luar);
      return paksi(x, hadapan.clone().cross(x));
    };
    const luruh = s(w, 0.9, 1);
    hadap(T.L_Foot, tapak(1), Math.max(luruh, 0.6));
    hadap(T.R_Foot, tapak(-1), Math.max(luruh, 1 - naikKaki * 0.7));

    // Tangan
    for (const [n, sisi, mula] of [
      ["L", 1, 0.02],
      ["R", -1, 0.1],
    ]) {
      const g = motor.pegang[n].getWorldPosition(V());
      const hendal = motor.pegang[n].getWorldQuaternion(new THREE.Quaternion());
      const wt = s(w, mula, mula + 0.24);
      const hx = V(-sisi * 0.1, -0.42, 0.9)
        .applyQuaternion(hendal)
        .normalize();
      const pergelangan = g
        .clone()
        .addScaledVector(hx, -0.085)
        .addScaledVector(atas, 0.018)
        .addScaledVector(kanan, sisi * 0.015);
      const siku = kanan
        .clone()
        .multiplyScalar(sisi * 0.9)
        .addScaledVector(atas, -0.75)
        .addScaledVector(depan, -0.3)
        .normalize();
      ik(T[`${n}_UpperArm`], T[`${n}_Forearm`], T[`${n}_Hand`], pergelangan, siku, wt);
      // Rangka Rocketbox: Y tangan keluar dari tapak tangan
      const bawah = V(0, -0.9, -0.42).applyQuaternion(hendal).normalize();
      const y = bawah;
      const z = hx.clone().cross(y);
      hadap(T[`${n}_Hand`], paksi(hx, z), wt);
      genggam(n, wt);
    }
    void dt;
  }

  const jariTulang = {};
  for (const n of ["L", "R"])
    jariTulang[n] = Object.entries(watak.tulang)
      .filter(([k]) => new RegExp(`^${n}_Finger[1-4]\\d*$`).test(k))
      .map(([, b]) => [b, b.quaternion.clone()]);
  const lenturJari = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.92);
  function genggam(n, w) {
    for (const [b, q] of jariTulang[n]) b.quaternion.slerp(q.clone().multiply(lenturJari), w);
  }

  function kemasJalan(dt, halangan) {
    const z =
      (kekunci.has("KeyW") || kekunci.has("ArrowUp") ? 1 : 0) -
      (kekunci.has("KeyS") || kekunci.has("ArrowDown") ? 1 : 0);
    const x =
      (kekunci.has("KeyD") || kekunci.has("ArrowRight") ? 1 : 0) -
      (kekunci.has("KeyA") || kekunci.has("ArrowLeft") ? 1 : 0);
    const gerak = x || z;
    const lari = kekunci.has("ShiftLeft") || kekunci.has("ShiftRight");
    laju = damp(laju, gerak ? (lari ? 2.75 : 1.42) : 0, gerak ? 5.5 : 8, dt);
    gayaLari = damp(gayaLari, gerak && lari ? 1 : 0, 5, dt);
    if (gerak) {
      const sasar = kam.yaw + Math.PI + Math.atan2(-x, z);
      const beza = sudutDekat(arah, sasar);
      const pusing = clamp(beza, -6.5 * dt, 6.5 * dt) * Math.min(1, Math.abs(beza) * 2 + 0.25);
      arah += pusing;
      giliran = damp(giliran, clamp(beza, -1, 1), 6, dt);
    } else giliran = damp(giliran, 0, 6, dt);
    pos.x += Math.sin(arah) * laju * dt;
    pos.z += Math.cos(arah) * laju * dt;
    const m = motor.akar.position;
    tolak(pos, 0.27, [
      ...halangan,
      ...[-0.6, 0, 0.6].map((d) => [
        m.x + Math.sin(motor.arah) * d - 0.12,
        m.x + Math.sin(motor.arah) * d + 0.12,
        m.z + Math.cos(motor.arah) * d - 0.12,
        m.z + Math.cos(motor.arah) * d + 0.12,
      ]),
    ]);
    pos.y = damp(pos.y, lantai(pos.x, pos.z), 14, dt);

    if (laju > 0.12) watak.main("walk", 0.22, lerp(laju / 1.012, laju / 1.62, gayaLari));
    else watak.main("idle", 0.35);
    watak.kemas(dt);
    watak.akar.position.copy(pos);
    watak.akar.rotation.set(0, arah, 0);
    if (gayaLari > 0.02 || Math.abs(giliran) > 0.02) {
      const g = gayaLari;
      besarkan("L_Thigh", 1 + g * 0.55);
      besarkan("R_Thigh", 1 + g * 0.55);
      besarkan("L_Calf", 1 + g * 0.4);
      besarkan("R_Calf", 1 + g * 0.4);
      besarkan("L_UpperArm", 1 + g * 0.8);
      besarkan("R_UpperArm", 1 + g * 0.8);
      watak.akar.updateMatrixWorld(true);
      const kanan = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), arah);
      const depan = V(0, 0, 1).applyAxisAngle(V(0, 1, 0), arah);
      condongBadan("Spine1", kanan, g * 0.15);
      condongBadan("Spine1", depan, -giliran * 0.07 * Math.min(1, laju));
      condongBadan("L_Forearm", kanan, -g * 1.15);
      condongBadan("R_Forearm", kanan, -g * 1.15);
      const fasa = watak.semasa.time / watak.semasa.getClip().duration;
      watak.akar.position.y += g * Math.abs(Math.sin(fasa * Math.PI * 2 + 0.6)) * 0.045;
    }
  }

  function kemasMotor(dt, halangan) {
    const gas = kekunci.has("KeyW") || kekunci.has("ArrowUp") ? 1 : 0;
    const undur = kekunci.has("KeyS") || kekunci.has("ArrowDown") ? 1 : 0;
    const x =
      (kekunci.has("KeyA") || kekunci.has("ArrowLeft") ? 1 : 0) -
      (kekunci.has("KeyD") || kekunci.has("ArrowRight") ? 1 : 0);
    const cepat = kekunci.has("ShiftLeft") || kekunci.has("ShiftRight");
    const v = motor.laju;
    const maks = cepat ? 15 : 9.5;
    let pecut = gas ? 4.4 * Math.max(0, 1 - v / maks) : 0;
    if (undur) pecut -= v > 0.1 ? 8.5 : 1.6 * (v > -1.3 ? 1 : 0);
    if (kekunci.has("Space")) pecut -= Math.sign(v) * 11;
    pecut -= v * 0.12 + (gas || undur ? 0 : Math.sign(v) * Math.min(1.1, Math.abs(v) * 3));
    motor.laju = Math.abs(v + pecut * dt) < 0.02 && !gas && !undur ? 0 : v + pecut * dt;
    brekKuat = damp(brekKuat, (undur && v > 0.1) || kekunci.has("Space") ? 1 : 0, 9, dt);
    const had = lerp(0.62, 0.13, clamp(Math.abs(v) / 12, 0, 1));
    motor.belok = damp(motor.belok, x * had, 4.2, dt);
    const kadar = (motor.laju * Math.tan(motor.belok)) / 1.19;
    motor.arah += kadar * dt;
    motor.lean = damp(motor.lean, clamp(Math.atan((motor.laju * kadar) / 9.8), -0.52, 0.52), 6, dt);
    const p = motor.akar.position;
    const lama = p.clone();
    p.x += Math.sin(motor.arah) * motor.laju * dt;
    p.z += Math.cos(motor.arah) * motor.laju * dt;
    const bebas = p.clone();
    tolak(p, 0.5, halangan);
    p.x = clamp(p.x, -40, 40);
    p.z = clamp(p.z, -88, 42);
    if (p.distanceTo(bebas) > 0.002) motor.laju *= 1 - Math.min(1, 5 * dt);
    if (p.distanceTo(lama) > 0.4) p.copy(lama);
    turunKaki = damp(turunKaki, Math.abs(motor.laju) < 0.75 ? 1 : 0, Math.abs(motor.laju) < 0.75 ? 6 : 4.5, dt);
    pos.copy(p);
  }

  function kemasBadanMotor(dt, masa) {
    const p = motor.akar.position;
    const d = V(Math.sin(motor.arah), 0, Math.cos(motor.arah));
    const yd = lantai(p.x + d.x * 0.6, p.z + d.z * 0.6);
    const yb = lantai(p.x - d.x * 0.6, p.z - d.z * 0.6);
    p.y = damp(p.y, (yd + yb) / 2, 13, dt);
    const anggul = damp(motor.condong.rotation.x, -Math.atan((yd - yb) / 1.2) + brekKuat * 0.028, 11, dt);
    const v = Math.abs(motor.laju);
    const gegar = v > 0.3 ? (Math.sin(masa * 23) * 0.6 + Math.sin(masa * 37)) * 0.0011 * Math.min(1, v / 6) : 0;
    const diam = mod === "jalan" ? 0.17 : mod === "tunggang" ? 0.055 * turunKaki : lerp(0.17, 0.055, clamp(t, 0, 1));
    // Tongkat di kiri: motor condong ke kiri apabila diletak
    motor.condong.rotation.set(
      anggul + gegar,
      0,
      damp(motor.condong.rotation.z, -diam * (1 - Math.min(1, v)) + -motor.lean * -1 * -1, 9, dt),
    );
    motor.akar.rotation.y = motor.arah;
    motor.pusing.rotation.y = mod === "jalan" ? damp(motor.pusing.rotation.y, 0.42, 5, dt) : motor.belok;
    for (const r of motor.roda) r.rotation.x += (motor.laju * dt) / motor.jejariRoda;
    motor.brek.material.color.setRGB(1 + brekKuat * 5, 0.05 + brekKuat * 0.2, 0.02);
    motor.lampu.visible = mod !== "jalan";
  }

  function kemasKamera(dt) {
    kam.rehat += dt;
    const naik = mod !== "jalan";
    if (mod === "tunggang" && kam.rehat > 1.4 && motor.laju > 1) {
      const sasar = motor.arah + Math.PI;
      kam.yaw += sudutDekat(kam.yaw, sasar) * (1 - Math.exp(-1.9 * dt));
      kam.pitch = damp(kam.pitch, 0.2, 1, dt);
    }
    const asas = naik ? 1.25 : 1;
    kam.jarak = damp(kam.jarak, kam.sasaranJarak * asas + (naik ? Math.abs(motor.laju) * 0.09 : 0), 4, dt);
    const f = pos.clone();
    f.y += naik ? 1.22 : 1.42;
    // Watak sedikit ke kiri bingkai supaya jalan di hadapan kelihatan
    const sisi = V(Math.cos(kam.yaw), 0, -Math.sin(kam.yaw)).multiplyScalar(naik ? 0.2 : 0.42);
    f.add(sisi);
    if (kam.fokus.lengthSq() === 0) kam.fokus.copy(f);
    kam.fokus.x = damp(kam.fokus.x, f.x, 13, dt);
    kam.fokus.y = damp(kam.fokus.y, f.y, 9, dt);
    kam.fokus.z = damp(kam.fokus.z, f.z, 13, dt);
    const a = V(Math.sin(kam.yaw) * Math.cos(kam.pitch), Math.sin(kam.pitch), Math.cos(kam.yaw) * Math.cos(kam.pitch));
    // Kamera tidak menembusi dinding, tiang atau tanah
    let j = kam.jarak;
    for (let s = 0.4; s < kam.jarak; s += 0.12) {
      const q = kam.fokus.clone().addScaledVector(a, s);
      const kena =
        q.y < lantai(q.x, q.z) + 0.2 ||
        HALANGAN.some(
          ([x0, x1, z0, z1, h]) =>
            h > 1.5 && q.y < h && q.x > x0 - 0.18 && q.x < x1 + 0.18 && q.z > z0 - 0.18 && q.z < z1 + 0.18,
        );
      if (kena) {
        j = Math.max(0.7, s - 0.14);
        break;
      }
    }
    kam.jauhSebenar = j < kam.jauhSebenar ? damp(kam.jauhSebenar, j, 24, dt) : damp(kam.jauhSebenar, j, 4, dt);
    camera.position.copy(kam.fokus).addScaledVector(a, kam.jauhSebenar);
    camera.lookAt(kam.fokus);
    const fov = 50 + (naik ? clamp(Math.abs(motor.laju) - 3, 0, 12) * 0.95 : 0);
    if (Math.abs(fov - camera.fov) > 0.02) {
      camera.fov = damp(camera.fov, fov, 3, dt);
      camera.updateProjectionMatrix();
    }
  }

  // Titik berdiri di sisi kiri motor sebelum naik
  const berdiri = () =>
    V(0.6, 0, -0.1)
      .applyAxisAngle(V(0, 1, 0), motor.arah)
      .add(motor.akar.position);
  let hampir = 0;

  return {
    pos,
    kam,
    motor,
    kekunci,
    tukar,
    get mod() {
      return mod;
    },
    set masaNaik(v) {
      mod = "naik";
      t = v;
      hampir = 1;
    },
    dekatMotor,
    petunjuk() {
      if (dekatMotor()) return "Naik motor";
      if (mod === "tunggang" && Math.abs(motor.laju) < 0.6) return "Turun";
      return "";
    },
    kemas(dt, masa, halangan, kameraBebas) {
      if (mod === "jalan") {
        hampir = 0;
        kemasJalan(dt, halangan);
        kemasBadanMotor(dt, masa);
      } else if (mod === "naik" && hampir < 1) {
        // Berjalan beberapa langkah ke sisi motor dahulu
        const sasar = berdiri();
        const jauh = Math.hypot(sasar.x - pos.x, sasar.z - pos.z);
        const beza = jauh > 0.12 ? Math.atan2(sasar.x - pos.x, sasar.z - pos.z) : motor.arah;
        arah += sudutDekat(arah, beza) * (1 - Math.exp(-9 * dt));
        const l = jauh > 0.05 ? Math.min(1.2, jauh * 4 + 0.15) : 0;
        pos.x += ((sasar.x - pos.x) / (jauh || 1)) * Math.min(jauh, l * dt);
        pos.z += ((sasar.z - pos.z) / (jauh || 1)) * Math.min(jauh, l * dt);
        pos.y = damp(pos.y, lantai(pos.x, pos.z), 14, dt);
        if (jauh > 0.1) watak.main("walk", 0.2, Math.max(0.6, l / 1.012));
        else watak.main("idle", 0.25);
        watak.kemas(dt);
        watak.akar.position.copy(pos);
        watak.akar.rotation.set(0, arah, 0);
        kemasBadanMotor(dt, masa);
        if (jauh < 0.06 && Math.abs(sudutDekat(arah, motor.arah)) < 0.06) hampir = 1;
      } else {
        if (mod === "naik") {
          t += dt / TEMPOH_NAIK;
          if (t > 0.55) letakTopi(true);
          if (t >= 1) {
            mod = "tunggang";
            t = 1;
          }
        } else if (mod === "turun") {
          t -= dt / (TEMPOH_NAIK * 0.9);
          if (t < 0.45) letakTopi(false);
          if (t <= 0) {
            mod = "jalan";
            pos.copy(berdiri());
            pos.y = lantai(pos.x, pos.z);
            arah = motor.arah;
            laju = 0;
          }
        }
        if (mod === "tunggang") kemasMotor(dt, halangan);
        kemasBadanMotor(dt, masa);
        watak.main("idle", 0.25);
        watak.kemas(dt);
        if (mod === "jalan") {
          watak.akar.position.copy(pos);
          watak.akar.rotation.set(0, arah, 0);
        } else {
          const w = mod === "tunggang" ? 1 : t * t * (3 - 2 * t);
          poseMotor(w, dt);
          const h = watak.akar.position;
          pos.set(h.x, motor.akar.position.y, h.z);
        }
      }
      if (!kameraBebas) kemasKamera(dt);
      void I;
      void scene;
    },
  };
}
