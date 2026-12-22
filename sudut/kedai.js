import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Pembina, kanvas, pbr, rawak, suntik } from "./bahan.js";

const LANTAI = 0.24;
const DEPAN = -4.45; // muka tingkat atas dan tiang
const DALAM = -7.3; // muka kedai di belakang kaki lima
const BELAKANG = -15.5;
const TINGKAT = 4.05;
const CUCUR = 7.75;

export function bahanBangunan() {
  const plaster = suntik(pbr("painted_plaster_wall", 2.3), {
    warna: `
      float hy = vW.y - 0.2; vec2 pp = abs(vNW.x) > 0.5 ? vW.zy : vW.xy;
      float tompok = fbm(pp * vec2(0.8, 0.55)); float halus = fbm(pp * 5.0);
      diffuseColor.rgb *= mix(0.8, 1.14, tompok);
      float alir = fbm(vec2(pp.x * 5.5, pp.y * 0.4));
      float bawah = smoothstep(1.3, 0.0, hy + (halus - 0.5) * 1.1);
      float atas = smoothstep(1.2, 0.0, abs(vW.y - 7.45) + (alir - 0.35) * 1.8) + smoothstep(0.8, 0.0, abs(vW.y - 4.0) + (alir - 0.35) * 1.6);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.4, 0.37, 0.3), clamp(bawah * 0.8 + atas * 0.5, 0.0, 0.85));
      float retak = fbm(pp * 0.9 + 21.0) * 0.62 + fbm(pp * 6.5 + 3.0) * 0.38 + bawah * 0.1;
      float kupas = smoothstep(0.622, 0.632, retak); float bibir = smoothstep(0.606, 0.622, retak) - kupas;
      diffuseColor.rgb *= 1.0 + bibir * 0.25;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.25, 0.2) * (0.6 + halus * 0.8), kupas * 0.9);`,
    kasar: "metalnessFactor = 0.0; roughnessFactor = clamp(roughnessFactor + 0.1, 0.72, 1.0);",
  });
  const kemas = suntik(pbr("white_plaster_02", 2), {
    warna: `vec2 pp = abs(vNW.x) > 0.5 ? vW.zy : vW.xy; float al = fbm(vec2(pp.x * 6.0, pp.y * 0.6));
      diffuseColor.rgb = mix(diffuseColor.rgb, vColor, 0.5) * mix(0.72, 1.12, fbm(pp * 1.7));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.115, 0.09), smoothstep(0.52, 0.8, al) * 0.6);`,
    kasar: "metalnessFactor = 0.0;",
  });
  const kayu = suntik(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), {
    warna: `vec2 k = abs(vNW.x) > 0.5 ? vW.zy : (abs(vNW.y) > 0.5 ? vW.xz : vW.xy);
      float urat = fbm(vec2(k.x * 26.0, k.y * 1.6)); float hs = fbm(k * 3.0 + 5.0);
      diffuseColor.rgb *= mix(0.68, 1.22, urat); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.23, 0.17, 0.115), smoothstep(0.58, 0.72, hs * 0.75 + urat * 0.3) * 0.7);`,
    kasar: "roughnessFactor = mix(0.5, 0.88, fbm(vW.zy * 7.0 + vW.x));",
  });
  const kaca = new THREE.MeshStandardMaterial({
    color: "#0d1518",
    roughness: 0.06,
    metalness: 0.0,
    envMapIntensity: 1.7,
    vertexColors: true,
  });
  const genting = suntik(pbr("clay_roof_tiles_02", 2.1, { side: THREE.DoubleSide }), {
    warna: `float g1 = fbm(vW.zx * 0.7); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.52, 0.55, 0.5), smoothstep(0.4, 0.72, g1));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.11, 0.045), smoothstep(0.6, 0.76, fbm(vW.zx * 1.9 + 3.0)) * 0.65);`,
    kasar: "metalnessFactor = 0.0;",
  });
  const zink = suntik(pbr("corrugated_iron", 1.5), {
    warna:
      "float kr = fbm(vW.xz * 1.8 + vW.y); diffuseColor.rgb *= mix(0.8, 1.2, kr); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.085, 0.035), smoothstep(0.56, 0.74, kr) * 0.8);",
    kasar: "metalnessFactor = 0.35; roughnessFactor = clamp(roughnessFactor + 0.12, 0.4, 0.95);",
  });
  const besi = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.48 });
  const cat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  const jubin = suntik(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }), {
    warna: `vec2 u = vW.xz / 0.2; vec2 id = floor(u); vec2 f = fract(u) - 0.5;
      float ganti = mod(id.x + id.y, 2.0); float bunga = smoothstep(0.02, -0.02, abs(length(f) - 0.31) - 0.045) + smoothstep(0.13, 0.1, length(f));
      vec3 a = mix(vec3(0.56, 0.46, 0.33), vec3(0.32, 0.105, 0.06), ganti); a = mix(a, mix(vec3(0.1, 0.19, 0.18), vec3(0.6, 0.5, 0.36), ganti), clamp(bunga, 0.0, 1.0));
      float jauhU = max(fwidth(u.x), fwidth(u.y)); a = mix(a, vec3(0.37, 0.25, 0.17), smoothstep(0.35, 1.1, jauhU));
      float nat = (1.0 - smoothstep(0.2, 0.6, jauhU)) * smoothstep(0.47, 0.49, max(abs(f.x), abs(f.y))); a = mix(a, vec3(0.13, 0.12, 0.1), nat);
      diffuseColor.rgb = a * mix(0.62, 1.1, fbm(vW.xz * 1.6)) * (0.9 + 0.2 * cincang(id));`,
    kasar: "roughnessFactor = mix(0.22, 0.75, fbm(vW.xz * 2.2));",
  });
  return { plaster, kemas, kayu, kaca, genting, zink, besi, cat, jubin };
}

function papan(teks, kecil, latar, tinta, w = 1024, h = 200) {
  return kanvas(w, h, (c) => {
    c.fillStyle = latar;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = tinta;
    c.lineWidth = 7;
    c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = tinta;
    c.textAlign = "center";
    c.textBaseline = "middle";
    let s = 104;
    do c.font = `800 ${s--}px Georgia, serif`;
    while (c.measureText(teks).width > w - 110);
    c.fillText(teks, w / 2, h * 0.43);
    c.font = "600 34px Verdana, sans-serif";
    c.fillText(kecil, w / 2, h * 0.79);
    // Pudar dan calar
    const r = rawak(teks.length * 97);
    for (let i = 0; i < 420; i++) {
      c.globalAlpha = r() * 0.16;
      c.fillStyle = r() > 0.5 ? "#2c241a" : "#d8c9a8";
      c.fillRect(r() * w, r() * h, r() * 26, 1 + r() * 3);
    }
  });
}

/** Bumbung genting dengan lengkung sebenar supaya siluet cucur atap tidak rata. */
function bumbung(z0, z1, xBawah, yBawah, xAtas, yAtas) {
  const lebar = z1 - z0;
  const panjang = Math.hypot(xAtas - xBawah, yAtas - yBawah);
  const nz = Math.round(lebar / 0.045);
  const baris = Math.round(panjang / 0.32);
  const pos = [];
  const uv = [];
  const nx = (yAtas - yBawah) / panjang;
  const ny = Math.abs(xAtas - xBawah) / panjang;
  const arah = Math.sign(xAtas - xBawah);
  const titik = (i, s, naik) => {
    const z = z0 + (lebar * i) / nz;
    const t = s / panjang;
    const l = Math.abs(Math.sin((z * Math.PI) / 0.24)) ** 0.7 * 0.055 + naik;
    return [xBawah + (xAtas - xBawah) * t - arah * nx * l, yBawah + (yAtas - yBawah) * t + ny * l, z, z, s];
  };
  for (let b = 0; b < baris; b++) {
    const s0 = (panjang * b) / baris - 0.03;
    const s1 = (panjang * (b + 1)) / baris;
    for (let i = 0; i < nz; i++) {
      const a = titik(i, s0, 0.045);
      const q = titik(i + 1, s0, 0.045);
      const c = titik(i + 1, s1, 0);
      const d = titik(i, s1, 0);
      const bawah0 = titik(i, s0, -0.01);
      const bawah1 = titik(i + 1, s0, -0.01);
      const muka =
        arah < 0
          ? [a, c, q, a, d, c, bawah0, q, bawah1, bawah0, a, q]
          : [a, q, c, a, c, d, bawah0, bawah1, q, bawah0, q, a];
      for (const v of muka) {
        pos.push(v[0], v[1], v[2]);
        uv.push(v[3], v[4]);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Tingkap bercermin dengan bingkai, bidai kayu berbilah dan ambang. */
function tingkap(b, B, z, y, w, h, warna, r, gaya) {
  const x = DEPAN;
  b.kotak(B.kaca, 0.04, h, w, x - 0.16, y + h / 2, z);
  // Langsir di belakang kaca
  b.kotak(B.cat, 0.02, h * 0.92, w * 0.42, x - 0.21, y + h / 2, z - w * 0.27, "#b9a784");
  const bingkai = "#e6dcc4";
  for (const s of [-1, 1]) b.kotak(B.kayu, 0.12, h + 0.1, 0.07, x - 0.09, y + h / 2, z + (s * w) / 2, bingkai);
  for (const yy of [0, h * 0.68, h]) b.kotak(B.kayu, 0.12, 0.07, w, x - 0.09, y + yy, z, bingkai);
  b.kotak(B.kayu, 0.08, h, 0.05, x - 0.1, y + h / 2, z, bingkai);
  b.kotak(B.kemas, 0.34, 0.09, w + 0.32, x + 0.06, y - 0.08, z, "#d9d0bd");
  b.kotak(B.kemas, 0.24, 0.05, w + 0.24, x + 0.03, y - 0.15, z, "#d9d0bd");
  if (gaya === "gerbang") {
    // Kekipas kayu di atas tingkap, dibingkai lengkung plaster
    const R = w / 2;
    const cakera = new THREE.CircleGeometry(R, 28, 0, Math.PI)
      .rotateY(Math.PI / 2)
      .translate(x + 0.012, y + h + 0.06, z);
    b.tambah(B.kaca, cakera, "#ffffff");
    for (let i = 1; i < 6; i++)
      b.tambah(
        B.kayu,
        new THREE.BoxGeometry(0.03, R, 0.035)
          .translate(x + 0.03, R / 2, 0)
          .rotateX((i / 6) * Math.PI - Math.PI / 2)
          .translate(0, y + h + 0.06, z),
        bingkai,
      );
    b.tambah(
      B.kayu,
      new THREE.TorusGeometry(R * 0.36, 0.022, 6, 18, Math.PI)
        .rotateY(Math.PI / 2)
        .translate(x + 0.035, y + h + 0.06, z),
      bingkai,
    );
    b.tambah(
      B.kemas,
      new THREE.TorusGeometry(R + 0.07, 0.075, 8, 26, Math.PI)
        .scale(1, 1, 0.8)
        .rotateY(Math.PI / 2)
        .translate(x + 0.03, y + h + 0.05, z),
      "#e3dac6",
    );
    b.kotak(B.kemas, 0.16, 0.09, w + 0.3, x + 0.02, y + h + 0.03, z, "#e3dac6");
    b.kotak(B.kemas, 0.18, 0.24, 0.15, x + 0.06, y + h + 0.05 + R + 0.09, z, "#e3dac6");
  } else {
    b.kotak(B.kemas, 0.22, 0.13, w + 0.3, x + 0.05, y + h + 0.13, z, "#e3dac6");
    b.kotak(B.kemas, 0.32, 0.06, w + 0.42, x + 0.08, y + h + 0.22, z, "#e3dac6");
  }
  // Bidai
  for (const s of [-1, 1]) {
    const buka = 0.35 + r() * 1.7;
    const lb = w / 2 - 0.02;
    const f = (g) => {
      g.translate(0, 0, (s * lb) / 2);
      g.rotateY(-s * (Math.PI - buka) * 1);
      g.translate(x + 0.05, y, z + (s * w) / 2);
      return g;
    };
    const tint = new THREE.Color(warna).multiplyScalar(0.85 + r() * 0.3);
    for (const e of [-1, 1])
      b.tambah(B.kayu, f(new THREE.BoxGeometry(0.045, h, 0.055).translate(0, h / 2, -e * (lb / 2 - 0.03))), tint);
    for (const e of [0.03, 0.5, 0.97])
      b.tambah(B.kayu, f(new THREE.BoxGeometry(0.045, 0.07, lb).translate(0, h * e, 0)), tint);
    for (let yy = 0.09; yy < h - 0.06; yy += 0.062) {
      if (Math.abs(yy - h / 2) < 0.05) continue;
      b.tambah(B.kayu, f(new THREE.BoxGeometry(0.012, 0.058, lb - 0.1).rotateZ(0.62).translate(0, yy, 0)), tint);
    }
  }
}

const UNIT = [
  {
    jenis: "lipat",
    dinding: "#d9c7a0",
    bidai: "#5b3a2a",
    papan: ["FARMASI SENTOSA", "UBAT · VITAMIN · BAYI", "#1f5a4a", "#f3ead2"],
    gaya: "rata",
  },
  {
    jenis: "gulung",
    dinding: "#a9b8a0",
    bidai: "#8a3b2c",
    papan: ["KEDAI BUKU ILMU", "ALAT TULIS · FOTOKOPI", "#e7d9b5", "#23415c"],
    gaya: "gerbang",
  },
  {
    jenis: "lipat",
    dinding: "#d99a7c",
    bidai: "#2d5c66",
    papan: ["KEDAI GUNTING HARMONI", "LELAKI · KANAK-KANAK", "#26364a", "#f0e4c6"],
    gaya: "rata",
  },
  {
    jenis: "kopi",
    dinding: "#e8c98f",
    bidai: "#2f6d62",
    papan: ["KOPITIAM SERI PAGI", "KOPI · ROTI BAKAR · NASI LEMAK", "#17473f", "#f3dfae"],
    gaya: "gerbang",
  },
  {
    jenis: "runcit",
    dinding: "#9cc4bd",
    bidai: "#7a3b2a",
    papan: ["KEDAI RUNCIT MAJU JAYA", "BERAS · REMPAH · BARANG HARIAN", "#8f2a1c", "#f7e7bd"],
    gaya: "rata",
  },
  {
    jenis: "lipat",
    dinding: "#e3a58d",
    bidai: "#3d5f7d",
    papan: ["TUKANG JAHIT MELUR", "BAJU KURUNG · UBAH SUAI", "#f0e2c0", "#7b2f3c"],
    gaya: "gerbang",
  },
  {
    jenis: "gulung",
    dinding: "#dcd3bd",
    bidai: "#4d6b3f",
    papan: ["BENGKEL BASIKAL AMAN", "TAYAR · RANTAI · SERVIS", "#24425e", "#f1ead6"],
    gaya: "rata",
  },
];

export function buatKedai(scene) {
  const B = bahanBangunan();
  const b = new Pembina();
  const r = rawak(5);
  const kumpulan = new THREE.Group();
  const w = 5.7;
  let z1 = 26.3;
  const akhir = z1 - w * UNIT.length;

  // Lantai kaki lima, tangga dan siling
  const tengah = (z1 + akhir) / 2;
  const jumlah = z1 - akhir;
  b.kotak(B.jubin, 3.1, 0.22, jumlah, -5.78, LANTAI - 0.11, tengah);
  b.kotak(B.kemas, 0.12, 0.26, jumlah + 0.1, -4.25, LANTAI - 0.13, tengah, "#a89f8d");
  b.kotak(B.kemas, 3.2, 0.1, jumlah, -5.9, TINGKAT - 0.12, tengah, "#cfc6b2");
  for (let z = z1 - 0.7; z > akhir; z -= 1.15) b.kotak(B.kayu, 3.0, 0.14, 0.09, -5.9, TINGKAT - 0.22, z, "#5b4330");

  UNIT.forEach((u, n) => {
    const z0 = z1 - w;
    const c = (z0 + z1) / 2;
    const dinding = new THREE.Color(u.dinding);
    const lis = new THREE.Color("#eee5d2");

    // Tiang dengan tapak dan kepala
    for (const z of n === 0 ? [z1, z0] : [z0]) {
      b.tambah(
        B.plaster,
        new RoundedBoxGeometry(0.46, TINGKAT - LANTAI, 0.46, 2, 0.035).translate(
          DEPAN - 0.02,
          (TINGKAT + LANTAI) / 2,
          z,
        ),
        dinding,
      );
      for (const [y, s, h] of [
        [LANTAI + 0.16, 0.6, 0.32],
        [LANTAI + 0.36, 0.53, 0.07],
        [TINGKAT - 0.72, 0.54, 0.06],
        [TINGKAT - 0.5, 0.56, 0.08],
        [TINGKAT - 0.4, 0.64, 0.1],
      ])
        b.tambah(B.kemas, new RoundedBoxGeometry(s, h, s, 2, 0.015).translate(DEPAN - 0.02, y, z), lis);
      // Tiang separuh di tingkat atas
      b.kotak(
        B.plaster,
        0.16,
        CUCUR - TINGKAT,
        0.42,
        DEPAN + 0.06,
        (CUCUR + TINGKAT) / 2,
        z,
        dinding.clone().multiplyScalar(1.05),
      );
      b.kotak(B.kemas, 0.26, 0.12, 0.54, DEPAN + 0.08, CUCUR - 0.55, z, lis);
      b.kotak(B.kemas, 0.24, 0.2, 0.52, DEPAN + 0.08, TINGKAT + 0.62, z, lis);
    }
    // Rasuk dan birai
    b.kotak(B.plaster, 0.3, 0.62, w - 0.4, DEPAN - 0.08, TINGKAT - 0.02, c, dinding);
    for (const [y, d, h] of [
      [TINGKAT + 0.33, 0.2, 0.08],
      [TINGKAT + 0.41, 0.3, 0.07],
      [TINGKAT + 0.47, 0.38, 0.05],
    ])
      b.kotak(B.kemas, d, h, w, DEPAN + d / 2 - 0.04, y, c, lis);

    // Dinding tingkat atas dengan bukaan tingkap sebenar
    const bawah = TINGKAT + 0.3;
    const yT = 5.02;
    const hT = u.gaya === "gerbang" ? 1.45 : 1.62;
    const wT = 1.02;
    const pusat = [-1.62, 0, 1.62].map((q) => c + q);
    b.kotak(B.plaster, 0.26, yT - bawah, w, DEPAN - 0.13, (yT + bawah) / 2, c, dinding);
    b.kotak(B.plaster, 0.26, CUCUR - yT - hT, w, DEPAN - 0.13, (CUCUR + yT + hT) / 2, c, dinding);
    const tepi = [z0, ...pusat.flatMap((q) => [q - wT / 2, q + wT / 2]), z1];
    for (let i = 0; i < tepi.length; i += 2)
      b.kotak(
        B.plaster,
        0.26,
        hT,
        tepi[i + 1] - tepi[i],
        DEPAN - 0.13,
        yT + hT / 2,
        (tepi[i] + tepi[i + 1]) / 2,
        dinding,
      );
    for (const q of pusat) tingkap(b, B, q, yT, wT, hT, u.bidai, r, u.gaya);
    // Panel hiasan di bawah tingkap
    for (const q of pusat) {
      b.kotak(B.kemas, 0.04, 0.03, 1.1, DEPAN + 0.02, 4.86, q, lis);
      b.kotak(B.kemas, 0.04, 0.03, 1.1, DEPAN + 0.02, 4.66, q, lis);
    }
    // Birai cucur
    for (const [y, d, h] of [
      [CUCUR - 0.3, 0.16, 0.1],
      [CUCUR - 0.19, 0.28, 0.1],
      [CUCUR - 0.08, 0.42, 0.12],
    ])
      b.kotak(B.kemas, d, h, w, DEPAN + d / 2 - 0.04, y, c, lis);
    if (u.gaya === "rata") {
      // Parapet berhias
      b.kotak(B.plaster, 0.3, 1.05, w, DEPAN - 0.1, CUCUR + 0.5, c, dinding);
      b.kotak(B.kemas, 0.44, 0.12, w + 0.04, DEPAN - 0.1, CUCUR + 1.06, c, lis);
      const bulat = new THREE.CylinderGeometry(1.15, 1.15, 0.3, 32, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2)
        .rotateX(Math.PI / 2)
        .rotateX(-Math.PI / 2);
      b.tambah(B.plaster, bulat.translate(DEPAN - 0.1, CUCUR + 1.1, c), dinding);
      b.tambah(
        B.kemas,
        new THREE.TorusGeometry(1.16, 0.08, 8, 30, Math.PI)
          .rotateY(Math.PI / 2)
          .translate(DEPAN + 0.02, CUCUR + 1.1, c),
        lis,
      );
      b.tambah(
        B.kemas,
        new THREE.TorusGeometry(0.44, 0.05, 8, 26).rotateY(Math.PI / 2).translate(DEPAN + 0.06, CUCUR + 1.52, c),
        lis,
      );
      for (const z of [z0 + 0.1, z1 - 0.1]) {
        b.kotak(B.kemas, 0.42, 1.3, 0.42, DEPAN - 0.1, CUCUR + 0.65, z, lis);
        b.tambah(B.kemas, new THREE.SphereGeometry(0.2, 14, 10).translate(DEPAN - 0.1, CUCUR + 1.5, z), lis);
      }
    }
    // Bumbung dua cerun
    b.tambah(
      B.genting,
      bumbung(
        z0,
        z1,
        DEPAN + (u.gaya === "rata" ? -0.35 : 0.45),
        CUCUR + (u.gaya === "rata" ? 0.15 : 0.02),
        -9.9,
        10.7,
      ),
      "#ffffff",
      { uv: false },
    );
    b.tambah(B.genting, bumbung(z0, z1, BELAKANG, CUCUR, -9.9, 10.7), "#ffffff", { uv: false });
    b.kotak(B.kemas, 0.32, 0.2, w, -9.9, 10.78, c, "#8d6a55");
    // Dinding pemisah menjulang di atas bumbung
    for (const z of n === 0 ? [z1 + 0.02, z0] : [z0]) {
      const s = new THREE.Shape(
        [
          [DEPAN + 0.1, 0.1],
          [DEPAN + 0.1, CUCUR + 0.28],
          [-9.9, 11.08],
          [BELAKANG, CUCUR + 0.28],
          [BELAKANG, 0.1],
        ].map(([a, q]) => new THREE.Vector2(a, q)),
      );
      const lubang = new THREE.Path(
        [
          [DEPAN + 0.12, 0.05],
          [DEPAN + 0.12, TINGKAT - 0.35],
          [DALAM + 0.3, TINGKAT - 0.35],
          [DALAM + 0.3, 0.05],
        ].map(([a, q]) => new THREE.Vector2(a, q)),
      );
      s.holes.push(lubang);
      b.tambah(
        B.plaster,
        new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false }).translate(0, 0, z - 0.12),
        n === 0 && z > z1 ? "#cfc5ae" : dinding,
      );
    }

    // Aras bawah
    b.kotak(B.plaster, 0.2, 0.62, w, DALAM, TINGKAT - 0.42, c, dinding);
    if (u.jenis === "lipat") {
      for (let i = 0; i < 8; i++) {
        const z = z0 + 0.42 + (i + 0.5) * ((w - 0.84) / 8);
        const buka = i === 3 || i === 4;
        if (buka) continue;
        const wd = (w - 0.84) / 8;
        b.kotak(B.kayu, 0.05, 3.05, wd - 0.02, DALAM + 0.05, LANTAI + 1.55, z, "#5d7f8f");
        for (const [y, h] of [
          [0.6, 0.8],
          [1.75, 1.1],
          [2.66, 0.42],
        ])
          b.kotak(B.kayu, 0.03, h, wd - 0.16, DALAM + 0.085, LANTAI + y, z, "#77a0ae");
      }
    } else if (u.jenis === "gulung") {
      b.kotak(B.zink, 0.06, 3.0, w - 0.7, DALAM + 0.03, LANTAI + 1.5, c, "#c9ced0");
      for (let y = 0.1; y < 3; y += 0.1)
        b.kotak(B.besi, 0.035, 0.028, w - 0.74, DALAM + 0.07, LANTAI + y, c, "#9ba2a4");
      b.kotak(B.cat, 0.34, 0.36, w - 0.5, DALAM + 0.1, LANTAI + 3.12, c, "#5f7381");
    }
    for (const z of [z0 + 0.2, z1 - 0.2])
      b.kotak(B.plaster, 0.24, TINGKAT - LANTAI, 0.42, DALAM, (TINGKAT + LANTAI) / 2, z, dinding);
    // Ruang dalam
    if (u.jenis !== "gulung") {
      b.kotak(B.jubin, 6, 0.1, w - 0.2, DALAM - 3, LANTAI - 0.05, c);
      b.kotak(B.plaster, 0.1, 3.6, w, DALAM - 5, 2, c, u.jenis === "kopi" ? "#7fa79a" : "#d8c7a2");
      b.kotak(B.plaster, 5.2, 0.1, w, DALAM - 2.5, TINGKAT - 0.4, c, "#e4dcc8");
    }

    // Papan nama pada rasuk
    const [t1, t2, latar, tinta] = u.papan;
    const tanda = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.66, 3.6),
      new THREE.MeshStandardMaterial({ map: papan(t1, t2, latar, tinta), roughness: 0.5 }),
    );
    tanda.position.set(DEPAN + 0.14, TINGKAT - 0.03, c);
    tanda.castShadow = true;
    tanda.receiveShadow = true;
    // Muka +x sahaja memegang tulisan
    const kosong = new THREE.MeshStandardMaterial({ color: latar, roughness: 0.6 });
    tanda.material = [tanda.material, kosong, kosong, kosong, kosong, kosong];
    kumpulan.add(tanda);
    b.kotak(B.kayu, 0.06, 0.05, 3.72, DEPAN + 0.17, TINGKAT + 0.31, c, "#3c2a1c");
    b.kotak(B.kayu, 0.06, 0.05, 3.72, DEPAN + 0.17, TINGKAT - 0.37, c, "#3c2a1c");

    // Paip air hujan
    b.tambah(
      B.besi,
      new THREE.CylinderGeometry(0.05, 0.05, CUCUR - 0.5, 10).translate(DEPAN + 0.2, (CUCUR + 0.3) / 2, z0 + 0.33),
      "#77756c",
    );
    if (u.gaya !== "rata") b.kotak(B.besi, 0.14, 0.1, w, DEPAN + 0.5, CUCUR - 0.02, c, "#6d6a60");
    z1 = z0;
  });

  // Kanopi kain berjalur di hadapan kedai kopi
  const jalur = kanvas(512, 64, (k) => {
    for (let i = 0; i < 32; i++) {
      k.fillStyle = i % 2 ? "#d9cdb0" : "#7c2a1f";
      k.fillRect(i * 16, 0, 16, 64);
    }
  });
  jalur.wrapS = THREE.RepeatWrapping;
  const kain = suntik(new THREE.MeshStandardMaterial({ map: jalur, roughness: 0.85, side: THREE.DoubleSide }), {
    warna:
      "diffuseColor.rgb *= mix(0.6, 1.08, fbm(vW.zx * 2.4)) * mix(1.0, 0.75, smoothstep(0.5, 0.75, fbm(vec2(vW.z * 9.0, vW.x * 1.2))));",
  });
  const kanopi = (z, lebar) => {
    const g = new THREE.PlaneGeometry(lebar, 1, 60, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = 0.5 - p.getY(i);
      const zz = p.getX(i);
      const juntai = Math.max(0, t - 0.86) / 0.14;
      const x = Math.min(t / 0.86, 1) * 1.25;
      const lekuk = Math.sin(((zz / lebar) * 6 + 0.5) * Math.PI) ** 2;
      p.setXYZ(
        i,
        DEPAN + 0.12 + x,
        3.45 - x * 0.42 - lekuk * 0.05 * Math.min(t * 2, 1) - juntai * (0.22 + 0.05 * Math.sin(zz * 9)),
        z + zz,
      );
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, kain);
    m.castShadow = m.receiveShadow = true;
    kumpulan.add(m);
    for (const s of [-1, 1]) {
      const batang = new THREE.CylinderGeometry(0.018, 0.018, 1.45, 8)
        .rotateZ(Math.PI / 2 - 0.42)
        .translate(DEPAN + 0.72, 3.02, z + s * (lebar / 2 - 0.1));
      b.tambah(B.besi, batang, "#3a3a38");
    }
  };
  kanopi(6.35, 4.9);
  kanopi(0.65, 4.9);

  b.siap(kumpulan);
  scene.add(kumpulan);

  // Lampu hangat dalam kedai dan kaki lima
  const mentol = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffc878").multiplyScalar(5) });
  for (const [x, y, z] of [
    [-5.9, 3.45, 6.3],
    [-9.2, 3.2, 6.3],
    [-5.9, 3.45, 0.6],
    [-9.2, 3.2, 0.6],
    [-9, 3.2, -5],
    [-5.9, 3.45, -5],
  ]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), mentol);
    m.position.set(x, y, z);
    kumpulan.add(m);
  }
  for (const [x, z, k] of [
    [-9, 6.3, 26],
    [-9, 0.6, 24],
    [-9, -5, 14],
    [-5.9, 3.5, 9],
  ]) {
    const l = new THREE.PointLight("#ffb463", k, 9, 1.7);
    l.position.set(x, 3, z);
    kumpulan.add(l);
  }
  return { B, LANTAI };
}
