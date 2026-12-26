/** Pasar Malam: empat gerai berpayung jalur menghadap keluar, dengan tali mentol dari tiang tengah. */
import * as THREE from "three";
import { JENIS, LANTAI, type RupaDataran, SENTIASA, type Tambah, batang } from "./pembina";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PUNCAK = 5.4;
const LEBAR = 1.9;
/** Jarak muka kaunter dari pusat (m). */
const MUKA = 1.62;
const KAUNTER = LANTAI + 0.82;
const BUMBUNG = 2.62;

type Letak = (g: THREE.BufferGeometry) => THREE.BufferGeometry;
type Juadah = (tambah: Tambah, letak: Letak, r: () => number) => void;

const dulang = (x: number, w: number) => new THREE.BoxGeometry(w, 0.03, 0.46).translate(x, KAUNTER + 0.05, MUKA - 0.32);

/** Pemanggang arang dengan cucuk satay. */
const satay: Juadah = (tambah, letak) => {
  tambah(letak(new THREE.BoxGeometry(1.25, 0.16, 0.34).translate(-0.18, KAUNTER + 0.11, MUKA - 0.3)), "#33363a");
  for (let k = 0; k < 9; k++)
    tambah(
      letak(
        new THREE.DodecahedronGeometry(0.045).translate(-0.7 + k * 0.13, KAUNTER + 0.17, MUKA - 0.3 + (k % 2) * 0.09),
      ),
      "#ff5a1e",
      JENIS.lampu,
      SENTIASA,
    );
  for (let k = 0; k < 12; k++) {
    const x = -0.72 + k * 0.1;
    tambah(
      letak(batang(v(x, KAUNTER + 0.23, MUKA - 0.56), v(x, KAUNTER + 0.23, MUKA - 0.02), 0.007, 0.007, 4)),
      "#d9b77a",
    );
    tambah(
      letak(batang(v(x, KAUNTER + 0.235, MUKA - 0.46), v(x, KAUNTER + 0.235, MUKA - 0.18), 0.026, 0.026, 6)),
      k % 3 ? "#8c4a1c" : "#a65c22",
    );
  }
  tambah(letak(new THREE.CylinderGeometry(0.13, 0.1, 0.12, 12).translate(0.68, KAUNTER + 0.1, MUKA - 0.3)), "#b5652a");
};

/** Bekas air balang berwarna. */
const minuman: Juadah = (tambah, letak) => {
  const AIR = ["#e2574c", "#f2b63c", "#58b368", "#b06ad0", "#e88a3a"];
  for (let k = 0; k < 5; k++) {
    const x = -0.72 + k * 0.36;
    tambah(letak(new THREE.CylinderGeometry(0.135, 0.12, 0.34, 14).translate(x, KAUNTER + 0.21, MUKA - 0.32)), AIR[k]);
    tambah(
      letak(new THREE.CylinderGeometry(0.145, 0.145, 0.05, 14).translate(x, KAUNTER + 0.4, MUKA - 0.32)),
      "#eef0ee",
    );
    tambah(letak(new THREE.BoxGeometry(0.04, 0.05, 0.07).translate(x, KAUNTER + 0.11, MUKA - 0.17)), "#c8ccd0");
  }
};

/** Dulang kuih berbaris. */
const kuih: Juadah = (tambah, letak) => {
  const WARNA = ["#5f9e4a", "#e7a6b4", "#f0dfb2", "#7a4a2a"];
  for (let d = 0; d < 4; d++) {
    const x = -0.69 + d * 0.46;
    tambah(letak(dulang(x, 0.42)), "#c9ced2");
    for (let k = 0; k < 9; k++)
      tambah(
        letak(
          new THREE.BoxGeometry(0.095, 0.07, 0.11).translate(
            x + ((k % 3) - 1) * 0.125,
            KAUNTER + 0.1,
            MUKA - 0.32 + (Math.floor(k / 3) - 1) * 0.14,
          ),
        ),
        WARNA[d],
      );
  }
};

/** Kuali apam balik dan timbunan buah. */
const buah: Juadah = (tambah, letak, r) => {
  for (const x of [-0.62, -0.2]) {
    tambah(
      letak(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 18).translate(x, KAUNTER + 0.07, MUKA - 0.32)),
      "#3a3d40",
    );
    tambah(
      letak(new THREE.CylinderGeometry(0.155, 0.155, 0.03, 18).translate(x, KAUNTER + 0.1, MUKA - 0.32)),
      "#e2ab4e",
    );
  }
  tambah(letak(dulang(0.46, 0.8)), "#9a6a3a");
  for (let k = 0; k < 20; k++) {
    const aras = k < 14 ? 0 : 1;
    tambah(
      letak(
        new THREE.IcosahedronGeometry(0.068, 1).translate(
          0.46 + (r() - 0.5) * (aras ? 0.4 : 0.66),
          KAUNTER + 0.12 + aras * 0.09,
          MUKA - 0.32 + (r() - 0.5) * (aras ? 0.18 : 0.32),
        ),
      ),
      ["#e8862a", "#c23a34", "#e8b83a"][k % 3],
    );
  }
};

const GERAI: readonly { kain: string; juadah: Juadah }[] = [
  { kain: "#c5322c", juadah: satay },
  { kain: "#1f7a63", juadah: minuman },
  { kain: "#e0a02a", juadah: kuih },
  { kain: "#2a5f9e", juadah: buah },
];

function bina(tambah: Tambah, r: () => number) {
  tambah(batang(v(0, LANTAI, 0), v(0, PUNCAK, 0), 0.07, 0.05, 8), "#4a4f55");
  GERAI.forEach(({ kain, juadah }, sisi) => {
    const pusing: Letak = (g) => g.rotateY((sisi * Math.PI) / 2);
    // Kaunter bertaplak, dengan rak di belakangnya.
    tambah(pusing(new THREE.BoxGeometry(LEBAR, 0.78, 0.6).translate(0, LANTAI + 0.39, MUKA - 0.32)), kain);
    tambah(pusing(new THREE.BoxGeometry(LEBAR + 0.06, 0.05, 0.68).translate(0, KAUNTER, MUKA - 0.32)), "#c79a62");
    for (let k = 0; k < 7; k++)
      tambah(
        pusing(new THREE.BoxGeometry(0.13, 0.76, 0.012).translate(-0.82 + k * 0.273, LANTAI + 0.39, MUKA - 0.012)),
        "#f3ead6",
      );
    juadah(tambah, pusing, r);
    // Empat tiang dan bumbung kain berjalur yang melandai ke hadapan.
    for (const x of [-1, 1])
      for (const [z, y] of [
        [MUKA - 0.02, BUMBUNG - 0.16],
        [0.72, BUMBUNG + 0.3],
      ])
        tambah(
          pusing(batang(v(x * (LEBAR / 2 - 0.04), LANTAI, z), v(x * (LEBAR / 2 - 0.04), y, z), 0.025, 0.025, 6)),
          "#d5d8da",
        );
    const jalur = 8;
    const w = (LEBAR + 0.16) / jalur;
    for (let k = 0; k < jalur; k++) {
      const x = -(LEBAR + 0.16) / 2 + w * (k + 0.5);
      const warna = k % 2 ? "#f3ead6" : kain;
      tambah(
        pusing(new THREE.BoxGeometry(w, 0.025, 1.72).rotateX(0.32).translate(x, BUMBUNG + 0.03, 1.28)),
        warna,
        JENIS.dahan,
        sisi * 2,
      );
      tambah(
        pusing(
          new THREE.CylinderGeometry(w / 2, w / 2, 0.02, 10, 1, false, -Math.PI / 2, Math.PI)
            .rotateX(Math.PI / 2)
            .translate(x, BUMBUNG - 0.25, 2.1),
        ),
        warna,
        JENIS.dahan,
        sisi * 2,
      );
    }
    // Lampu gantung di atas juadah.
    for (const x of [-0.48, 0.48]) {
      tambah(
        pusing(batang(v(x, BUMBUNG - 0.42, MUKA - 0.25), v(x, BUMBUNG + 0.08, MUKA - 0.25), 0.008, 0.008, 4)),
        "#33363a",
      );
      tambah(
        pusing(new THREE.SphereGeometry(0.085, 10, 8).translate(x, BUMBUNG - 0.46, MUKA - 0.25)),
        "#ffd08a",
        JENIS.lampu,
        sisi * 2 + (x > 0 ? 1 : 0),
      );
    }
    // Tali mentol dari puncak tiang ke bucu bumbung.
    const hujung = v(LEBAR / 2 + 0.05, BUMBUNG - 0.12, 2.02);
    const titik = (t: number) =>
      v(hujung.x * t, PUNCAK - 0.25 + (hujung.y - PUNCAK + 0.25) * t - Math.sin(Math.PI * t) * 0.32, hujung.z * t);
    for (let k = 0; k < 8; k++) {
      tambah(pusing(batang(titik(k / 8), titik((k + 1) / 8), 0.01, 0.01, 4)), "#33363a");
      const p = titik((k + 0.5) / 8);
      tambah(
        pusing(new THREE.SphereGeometry(0.052, 7, 6).translate(p.x, p.y - 0.07, p.z)),
        ["#ffcf6a", "#ff7a5a", "#7fd6a0", "#8ac4ff"][k % 4],
        JENIS.lampu,
        8,
      );
    }
  });
  // Tanglung bulat di puncak supaya gerai mudah dicari dari gudang.
  tambah(new THREE.SphereGeometry(0.3, 16, 12).scale(1, 0.86, 1).translate(0, PUNCAK, 0), "#ff8a3a", JENIS.bintang);
  for (const y of [-0.26, 0.26])
    tambah(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 12).translate(0, PUNCAK + y, 0), "#c9992f");
}

export const PASAR_MALAM: RupaDataran = { puncak: PUNCAK, bina };
