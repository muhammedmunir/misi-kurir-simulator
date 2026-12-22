import * as THREE from "three";
import { letak } from "./kenderaan.js";
import { lantai } from "./pemain.js";
import { Watak } from "./watak.js";

const tua = (warna) => (m) => {
  m.material = m.material.clone();
  m.material.color.set(warna);
  m.material.envMapIntensity = 0.7;
};

/** Orang pekan, kenderaan lain dan burung. */
export async function buatHidup(scene) {
  const orang = [];
  const tambah = async (nama, jantina, x, z, arah, klip, mula = 0) => {
    const w = await Watak.muat(nama, jantina, scene);
    w.akar.position.set(x, lantai(x, z), z);
    w.akar.rotation.y = arah;
    w.main(klip, 0).time = mula;
    orang.push(w);
    return w;
  };
  const [, , , , jalan] = await Promise.all([
    tambah("Chef_Female_01", "female", 8.05, -4.35, -Math.PI / 2, "work_table", 1),
    tambah("Male_Adult_08", "male", -5.13, 7.87, -1.75, "sit_chair_idle", 2),
    tambah("Male_Adult_15", "male", -6.35, 7.65, 1.4, "sit_chair_idle", 5),
    tambah("Male_Adult_10", "male", -5.15, -6.2, 1.2, "phone_text", 0),
    tambah("Female_Adult_06", "female", -6.1, -11, 0, "walk", 0),
    tambah("Female_Adult_12", "female", 5.9, -4.6, Math.PI / 2, "talk", 3),
  ]);

  const kereta = await letak(scene, "beige-hatchback-car", 2.12, [1.85, 0, -60], 0);
  await Promise.all([
    letak(scene, "compact-cargo-van", 2.35, [2.6, 0, -13.5], 0),
    letak(scene, "city-commuter-bicycle", 0.93, [-6.35, 0.24, -12.0], 0.15, (m) => {
      m.rotation.z = 0.1;
    }),
    letak(scene, "modern-commuter-scooter", 0.96, [-5.05, 0.24, -9.5], 0.9, (m) => {
      m.rotation.z = 0.12;
    }),
    letak(scene, "asian-shophouse-row", 6.9, [-9.6, 0, -33], Math.PI / 2, tua("#c9a877")),
    letak(scene, "asian-shophouse-row", 6.9, [-9.6, 0, -46.4], Math.PI / 2, tua("#b8b49c")),
    letak(scene, "asian-shophouse-row", 6.9, [11.2, 0, -47], -Math.PI / 2, tua("#c69a80")),
    letak(scene, "asian-shophouse-row", 6.9, [11.8, 0, 36], -Math.PI / 2, tua("#a9b5a0")),
  ]);

  // Kawanan burung
  const sayap = new THREE.BufferGeometry();
  sayap.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [
        0, 0, 0.09, 0.34, 0, -0.05, 0, 0, -0.07, 0, 0, 0.09, 0, 0, -0.07, -0.34, 0, -0.05, 0, 0, 0.16, 0.03, 0, 0,
        -0.03, 0, 0, 0.03, 0, 0, 0, 0, -0.2, -0.03, 0, 0,
      ],
      3,
    ),
  );
  sayap.computeVertexNormals();
  const N = 22;
  const burung = new THREE.InstancedMesh(
    sayap,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { masa: { value: 0 } },
      vertexShader:
        "uniform float masa; void main(){ vec3 p = position; float f = instanceMatrix[3][0] * 3.0; p.y += abs(p.x) * sin(masa * 11.0 + f) * 0.85; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }",
      fragmentShader: "void main(){ gl_FragColor = vec4(0.05, 0.055, 0.07, 1.0); }",
    }),
    N,
  );
  burung.frustumCulled = false;
  scene.add(burung);
  const o = new THREE.Object3D();

  let zKereta = -60;
  let lajuKereta = 7;
  let arahJalan = 1;
  let henti = 0;
  const kotakKereta = [0, 0, 0, 0, 1.5];
  return {
    halangan: [kotakKereta, [1.55, 3.55, -15.8, -11.2, 2.2], [-5.6, -4.5, -10.1, -8.9, 1.1]],
    kemas(dt, masa, pos) {
      for (const w of orang) w.kemas(dt);
      // Wanita berjalan ulang-alik di kaki lima
      const p = jalan.akar.position;
      if (henti > 0) {
        henti -= dt;
        if (henti <= 0) {
          arahJalan *= -1;
          jalan.main("walk", 0.35);
        }
      } else {
        const sasar = arahJalan > 0 ? 0 : Math.PI;
        const d = Math.atan2(Math.sin(sasar - jalan.akar.rotation.y), Math.cos(sasar - jalan.akar.rotation.y));
        jalan.akar.rotation.y += d * (1 - Math.exp(-4 * dt));
        const halang = Math.abs(pos.x - p.x) < 0.7 && (pos.z - p.z) * arahJalan > 0 && Math.abs(pos.z - p.z) < 1.1;
        p.z += Math.cos(jalan.akar.rotation.y) * (halang ? 0 : 1.214) * dt;
        jalan.main(halang ? "idle" : "walk", 0.3);
        if ((arahJalan > 0 && p.z > 3.0) || (arahJalan < 0 && p.z < -12.4)) {
          henti = 4;
          jalan.main("idle_look_around", 0.35);
        }
      }
      // Kereta di lorong bertentangan memberi laluan kepada pemain
      const depan = Math.abs(pos.x - 1.85) < 1.5 && pos.z > zKereta && pos.z - zKereta < 11;
      lajuKereta = THREE.MathUtils.damp(lajuKereta, depan ? 0 : 7, depan ? 3.2 : 0.8, dt);
      zKereta += lajuKereta * dt;
      if (zKereta > 95) zKereta = -110;
      // Elak van yang diletak di bahu jalan
      const elak = Math.exp(-(((zKereta + 14) / 9) ** 2)) * 2.1;
      const elakLama = Math.exp(-(((zKereta + 13.4) / 9) ** 2)) * 2.1;
      kereta.position.set(1.85 - elak, 0, zKereta);
      kereta.rotation.y = Math.atan2(elak - elakLama, 0.6);
      kotakKereta.splice(0, 4, 1.85 - elak - 0.9, 1.85 - elak + 0.9, zKereta - 2, zKereta + 2);
      burung.material.uniforms.masa.value = masa;
      for (let i = 0; i < N; i++) {
        const u = masa * 0.055 + i * 0.021 + Math.sin(i * 7.1) * 0.03;
        const R = 46 + Math.sin(i * 3.3) * 6;
        o.position.set(
          Math.cos(u) * R - 6,
          25 + Math.sin(i * 5.7) * 3 + Math.sin(masa * 0.4 + i) * 0.8,
          Math.sin(u) * R - 50,
        );
        o.rotation.y = -u;
        o.scale.setScalar(1.15);
        o.updateMatrix();
        burung.setMatrixAt(i, o.matrix);
      }
      burung.instanceMatrix.needsUpdate = true;
    },
  };
}
