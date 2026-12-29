import { assetUrl } from "@/lib/asset-url";
import * as THREE from "three";
import { RAK_GLSL, pandangan } from "../../pandangan";
import { TELEFON_JIMAT } from "../../rupa";
import { muatGambar, suntik } from "../bahan";
import { DINDING_LAMPU_GLSL } from "../glsl";
import { WAKTU_KEDAI } from "../tempat-orang";
import { BIDAI_PENUH, BIT_BIDAI } from "./pembina";

/** Fail FOTO disimpan pada 512 juga; yang lebih besar hanya melambatkan muat turun. */
const SISI = TELEFON_JIMAT ? 256 : 512;
/** Turutan mengikut LAPIS 0 hingga 4; lapisan lain dilukis oleh shader. */
const FOTO = ["painted_plaster_wall", "white_plaster_02", "clay_roof_tiles_02", "corrugated_iron", "concrete_pavement"];

/** Pemuat gambar memakai <img>, jadi cuba semula pada `fetch` tidak melindunginya. */
/** Satu tekstur bertingkat bagi semua permukaan, supaya sebuah bangunan hanya memerlukan satu lukisan. */
function tekstur(akhiran: string, warna: boolean) {
  const data = new Uint8Array(SISI * SISI * 4 * FOTO.length).fill(128);
  const t = new THREE.DataArrayTexture(data, SISI, SISI, FOTO.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  if (warna) t.colorSpace = THREE.SRGBColorSpace;
  let belum = FOTO.length;
  const selesai = () => {
    if (--belum === 0) t.needsUpdate = true;
  };
  FOTO.forEach((nama, i) => {
    const url = assetUrl(`aset/tex/${nama}_${akhiran}.webp`);
    const mula = i * SISI * SISI * 4;
    muatGambar(
      url,
      (gambar) => {
        const kanvas = document.createElement("canvas");
        kanvas.width = kanvas.height = SISI;
        const c = kanvas.getContext("2d", { willReadFrequently: true });
        if (!c) return;
        c.drawImage(gambar, 0, 0, SISI, SISI);
        data.set(c.getImageData(0, 0, SISI, SISI).data, mula);
        selesai();
      },
      () => {
        // Lapisan lain tetap dimuat naik. Warna kekal kelabu; normal yang rata menghala tegak keluar.
        if (!warna) for (let p = mula; p < mula + SISI * SISI * 4; p += 4) data[p + 2] = 255;
        selesai();
      },
    );
  });
  return t;
}

const vek = ([a, b]: readonly [number, number]) => `vec2(${a.toFixed(1)}, ${b.toFixed(1)})`;
const PEMALAR = `
  #define BIT_BIDAI ${BIT_BIDAI}
  #define BIDAI_PENUH ${BIDAI_PENUH.toFixed(1)}
  #define WAKTU_BIASA ${vek(WAKTU_KEDAI.biasa)}
  #define WAKTU_LEWAT ${vek(WAKTU_KEDAI.lewat)}`;

const ATAS = `${PEMALAR}
  ${DINDING_LAMPU_GLSL}
  uniform highp sampler2DArray fotoWarna, fotoNormal;
  varying vec4 vCat; varying vec3 vDinding, vAksen; varying float vPudar, vBenih;
  varying vec3 vTempat; varying vec3 vArah;
  int lapis; vec2 uvB; float halusB; float nyala; float kacaB; float dalamB;
  vec3 arahT, arahB; vec2 dxB, dyB; float arasB;
  /** Hingar dengan aras mip yang diberi; s ialah log2 skala koordinat. */
  float hingar(vec2 p, float s) { return textureLod(petaBunyi, p / 64.0, max(arasB + s, 0.0)).r; }

  // Bilik di belakang kaca: sinar pandangan diikut ke dinding, lantai atau siling yang pertama ditemui.
  vec3 bilik(vec2 p, vec3 d, out float cahaya) {
    vec2 saiz = vec2(2.9, 3.1);
    vec2 sel = floor(p / saiz); vec2 f = p - sel * saiz;
    float h = cincang(sel + vBenih * 17.0); float h2 = cincang(sel.yx + vBenih * 31.0 + 4.0);
    vec2 t2 = (step(0.0, d.xy) * saiz - f) / (abs(d.xy) + 1e-4) * sign(d.xy + 1e-6);
    float tz = 3.4 / max(d.z, 1e-3);
    float t = min(tz, min(t2.x, t2.y));
    vec3 k = vec3(f + d.xy * t, d.z * t);
    vec3 cat = mix(vec3(0.62, 0.55, 0.42), mix(vec3(0.42, 0.52, 0.5), vec3(0.6, 0.45, 0.38), h2), step(0.45, h));
    vec3 c = cat;
    if (t == t2.y) c = d.y < 0.0 ? vec3(0.2, 0.13, 0.08) : vec3(0.7);
    if (t == tz) { // perabot dan gambar pada dinding belakang
      c *= mix(1.0, 0.35, step(k.y, 0.55 + h * 0.5) * step(0.3, k.x) * step(k.x, 1.4 + h2));
      c = mix(c, vec3(0.25, 0.2, 0.3), step(abs(k.x - 2.1), 0.3) * step(abs(k.y - 1.7), 0.24));
    }
    c *= 1.0 - 0.16 * k.z;
    // Langsir separuh ditarik di kedua-dua sisi.
    float tarik = 0.3 + h * 0.75; float tepi = min(f.x, saiz.x - f.x);
    float langsir = step(tepi, tarik) * step(0.25, h2);
    float lipat = 0.72 + 0.28 * sin(f.x * 34.0);
    c = mix(c, mix(vec3(0.6, 0.53, 0.42), vec3(0.35, 0.42, 0.45), step(0.6, h2)) * lipat, langsir);
    cahaya = step(h, 0.52) * mix(0.6, 1.25, h2);
    return c;
  }`;

/**
 * Jangan guna `flat`: ANGLE menyusun semula bucu setiap segi tiga untuknya, dan FPS jatuh separuh pada D3D11.
 * Nilai ini sama pada ketiga-tiga bucu, jadi interpolasi biasa memberi hasil yang sama.
 */
const BUCU_ATAS = `${PEMALAR}
  attribute vec4 cat; attribute vec3 catDinding, catAksen; attribute vec2 keadaan;
  varying vec4 vCat; varying vec3 vDinding, vAksen; varying float vPudar, vBenih;
  varying vec3 vTempat; varying vec3 vArah;`;

const WARNA = `
  // Bangunan di antara kamera dan pemain menjadi kaca nipis. Corak piksel kelihatan seperti jaring pada telefon.
  #ifdef PUDAR
  if (vPudar > 0.5) diffuseColor.a = 0.16;
  #endif
  int kod = int(vCat.a + 0.5); lapis = kod & 15; int topeng = (kod >> 4) & 3; dalamB = (kod & 64) != 0 ? 1.0 : 0.0;
  vec3 asas = pow(vCat.rgb / 255.0, vec3(2.2));
  if (kod >= BIT_BIDAI) asas = mix(vec3(0.2, 0.225, 0.225), vAksen, 0.45) * (0.72 + 0.28 * sin(vTempat.y * 52.0));
  if (topeng == 1) asas = vDinding; else if (topeng == 2) asas = vAksen;
  vec3 an = abs(vArah);
  bool rata = an.y > 0.72;
  uvB = lapis == 2 ? (an.x > an.z ? vTempat.zx : vTempat.xz) : rata ? vTempat.xz : an.x > an.z ? vTempat.zy : vTempat.xy;
  arahT = (rata || an.x <= an.z) ? vec3(1, 0, 0) : vec3(0, 0, 1);
  if (lapis == 2 && an.x > an.z) arahT = vec3(0, 0, 1);
  arahB = normalize(cross(vArah, arahT)) ; if (arahB.y < 0.0) arahB = -arahB;
  vec2 geser = uvB + vBenih * 37.0;
  // Kecerunan dikira sekali di luar cawangan supaya GPU benar-benar melangkau lapisan yang tidak dipakai.
  dxB = dFdx(geser); dyB = dFdy(geser);
  arasB = 0.5 * log2(max(max(dot(dxB, dxB), dot(dyB, dyB)), 1e-12)) + 4.0;
  float besar = hingar(geser * vec2(0.8, 0.55), -0.3); halusB = hingar(geser * 5.0, 2.3); nyala = 0.0; kacaB = 0.0;
  float tinggi = vTempat.y;
  // Ada bangunan yang baru dicat dan ada yang lama.
  float usang = fract(vBenih * 7.31 + 0.17); usang *= usang;
  if (lapis <= 4) {
    float skala = lapis == 0 ? 2.3 : lapis == 1 ? 2.0 : lapis == 2 ? 2.1 : lapis == 3 ? 1.5 : 2.4;
    vec3 foto = textureGrad(fotoWarna, vec3(geser / skala, float(lapis)), dxB / skala, dyB / skala).rgb;
    float terang = dot(foto, vec3(0.3, 0.59, 0.11));
    if (lapis == 2) {
      diffuseColor.rgb = foto * mix(vec3(1.0), asas * 1.7, 0.55) * mix(0.72, 1.1, besar);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.1, 0.05), smoothstep(0.58, 0.76, hingar(geser * 1.9, 0.9)) * 0.55);
    } else if (lapis == 3) {
      diffuseColor.rgb = asas * (0.45 + terang * 1.1) * mix(0.82, 1.15, besar);
      float karat = smoothstep(0.56, 0.72, hingar(vec2(geser.x * 1.8, geser.y * 0.5), 0.8)) + smoothstep(0.5, 0.0, tinggi) * halusB;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.08, 0.035) * (0.6 + halusB), clamp(karat, 0.0, 1.0) * 0.75);
    } else {
      diffuseColor.rgb = asas * (lapis == 4 ? 0.35 + terang * 1.25 : 0.72 + terang * 0.42) * mix(0.84, 1.1, besar);
      float alir = rata ? 0.0 : hingar(vec2(geser.x * 5.5, geser.y * 0.4), 2.4);
      float bawah = rata ? 0.0 : smoothstep(1.1, 0.0, tinggi + (halusB - 0.5) * 1.1);
      // Air hujan menarik habuk ke bawah; jalurnya pudar dari cucur dan pekat semula di pangkal.
      float jalur = rata ? 0.0 : smoothstep(0.48, 0.74, hingar(vec2(geser.x * 1.7, geser.y * 0.11), 0.9));
      float sentuh = rata ? 0.0 : smoothstep(0.38, 0.0, tinggi);
      float kotor = bawah * 0.6 + sentuh * 0.35 + smoothstep(0.5, 0.78, alir) * mix(0.16, 0.46, usang) + jalur * mix(0.1, 0.34, usang);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.39, 0.33), clamp(kotor, 0.0, 0.88));
      if (lapis == 0) {
        float retak = hingar(geser * 0.9 + 21.0, -0.1) * 0.62 + hingar(geser * 6.5 + 3.0, 2.7) * 0.38 + bawah * 0.09;
        float had = mix(0.79, 0.665, usang);
        float kupas = smoothstep(had, had + 0.01, retak);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.25, 0.2) * (0.6 + halusB * 0.8), kupas * 0.85);
      }
    }
  } else if (lapis == 5) {
    vec2 k = rata ? geser : geser.yx;
    diffuseColor.rgb = asas * mix(0.7, 1.2, hingar(vec2(k.x * 1.6, k.y * 26.0), 4.7));
  } else if (lapis == 6) {
    vec3 d = normalize(vTempatPandang());
    vec3 n = vArah;
    vec3 dalamB = vec3(dot(d, arahT), d.y, max(dot(d, -n), 0.02));
    float cahayaB; vec3 isi = bilik(uvB, dalamB, cahayaB);
    diffuseColor.rgb = isi * asas * 0.2; kacaB = 1.0; nyala = cahayaB;
    arahB = isi;
  } else if (lapis == 9) {
    vec2 u = geser / 0.2; vec2 id = floor(u); vec2 g = fract(u) - 0.5; float ganti = mod(id.x + id.y, 2.0);
    float jauhU = max((abs(dxB.x) + abs(dyB.x)) / 0.2, (abs(dxB.y) + abs(dyB.y)) / 0.2);
    vec3 j = mix(vec3(0.5, 0.42, 0.31), vec3(0.3, 0.11, 0.07), ganti);
    j = mix(j, vec3(0.37, 0.25, 0.17), smoothstep(0.35, 1.1, jauhU));
    diffuseColor.rgb = j * (1.0 - 0.6 * (1.0 - smoothstep(0.2, 0.6, jauhU)) * smoothstep(0.46, 0.49, max(abs(g.x), abs(g.y)))) * mix(0.7, 1.1, besar);
  } else diffuseColor.rgb = asas * mix(0.82, 1.08, besar);
`;

const KASAR = `
  metalnessFactor = lapis == 3 ? 0.3 : lapis == 7 ? 0.65 : 0.0;
  roughnessFactor = lapis == 6 ? 0.07 : lapis == 7 ? 0.46 : lapis == 8 ? 0.5 : lapis == 9 ? mix(0.22, 0.7, halusB) : lapis == 3 ? 0.55 : clamp(0.78 + halusB * 0.25, 0.7, 1.0);
`;

const NORMAL = `
  if (lapis <= 4) {
    float skala = lapis == 0 ? 2.3 : lapis == 1 ? 2.0 : lapis == 2 ? 2.1 : lapis == 3 ? 1.5 : 2.4;
    vec3 pn = textureGrad(fotoNormal, vec3((uvB + vBenih * 37.0) / skala, float(lapis)), dxB / skala, dyB / skala).xyz * 2.0 - 1.0;
    pn.xy *= lapis == 2 || lapis == 3 ? 1.3 : 0.8;
    vec3 nw = normalize(arahT * pn.x + arahB * pn.y + vArah * max(pn.z, 0.2));
    normal = normalize((viewMatrix * vec4(putarDunia(nw), 0.0)).xyz);
  }
`;

const PANCAR = `
  if (dalamB < 0.5) totalEmissiveRadiance += diffuseColor.rgb * cahayaDinding(vW, normalize(vNW));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.87, 0.68) * dalamB * (0.14 + 0.42 * lampu);
  if (lapis == 10) totalEmissiveRadiance += diffuseColor.rgb * 2.2;
  if (lapis == 6) totalEmissiveRadiance += arahB * vec3(1.0, 0.72, 0.42) * nyala * lampu * 1.5;
`;

const RAK = `
  #ifdef RAK
    if (rakTutup(vW, gl_FragCoord.xy)) discard;
  #endif
`;

function buatBahan() {
  const fotoWarna = tekstur("Diffuse", true);
  const fotoNormal = tekstur("nor_gl", false);
  const suntikan = {
    seragam: { fotoWarna: { value: fotoWarna }, fotoNormal: { value: fotoNormal }, pandangan },
    bucuAtas: `${BUCU_ATAS}\n varying vec4 vPutar;`,
    bucu: `vCat = cat; vDinding = catDinding; vAksen = catAksen; vPudar = keadaan.x; vBenih = keadaan.y;
      if (cat.a >= float(BIT_BIDAI)) {
        // Unit jiran tidak ditutup serentak; beza sehingga lapan minit.
        vec2 w = (cat.g > 0.5 ? WAKTU_LEWAT : WAKTU_BIASA) + vec2(-8.0, 8.0) * keadaan.y;
        transformed.y -= cat.r / 255.0 * BIDAI_PENUH * (1.0 - smoothstep(w.x - 5.0, w.x, minit) * (1.0 - smoothstep(w.y, w.y + 5.0, minit)));
      }
      vTempat = transformed; vArah = normal; vPutar = vec4(instanceMatrix[0].xz, instanceMatrix[3].xz);`,
    atas: `varying vec4 vPutar;
      // Putaran instans hanya pada paksi y.
      vec3 putarDunia(vec3 v) { return vec3(vPutar.x * v.x - vPutar.y * v.z, v.y, vPutar.y * v.x + vPutar.x * v.z); }
      vec3 vTempatPandang() { vec3 d = vW - cameraPosition; return vec3(vPutar.x * d.x + vPutar.y * d.z, d.y, -vPutar.y * d.x + vPutar.x * d.z); }
      ${ATAS}
      #ifdef RAK
        ${RAK_GLSL}
      #endif`,
    warna: `${RAK}${WARNA}`,
    kasar: KASAR,
    normal: NORMAL,
    pancar: PANCAR,
    salji: { tutup: "dalamB" },
  };
  const bahan = suntik(new THREE.MeshStandardMaterial({ envMapIntensity: 1 }), suntikan);
  const pudar = suntik(
    // Kedalaman tetap ditulis: instans lain dalam mesh yang sama masih legap.
    new THREE.MeshStandardMaterial({ envMapIntensity: 1, transparent: true, defines: { STANDARD: "", PUDAR: "" } }),
    suntikan,
  );
  const isi = suntik(
    new THREE.MeshStandardMaterial({ envMapIntensity: 1, defines: { STANDARD: "", RAK: "" } }),
    suntikan,
  );
  return {
    bahan,
    pudar,
    isi,
    /** Benar selepas shader pudar siap disusun; sebelum itu bahan biasa dipakai supaya tiada sentakan. */
    sedia: { pudar: false },
    buang() {
      fotoWarna.dispose();
      fotoNormal.dispose();
      bahan.dispose();
      pudar.dispose();
      isi.dispose();
    },
  };
}

let kongsi: (ReturnType<typeof buatBahan> & { pengguna: number }) | null = null;

/** Bahan tunggal bagi bangunan dan gudang. Warna dinding dan aksen datang daripada setiap instans. */
export function bahanBangunan() {
  kongsi ??= { ...buatBahan(), pengguna: 0 };
  const milik = kongsi;
  milik.pengguna++;
  return {
    bahan: milik.bahan,
    /** Untuk mesh yang sedang memudar sahaja. */
    pudar: milik.pudar,
    /** Isi gudang: raknya menipis apabila menutup kurier. Bangunan lain tidak membayar kos `discard`. */
    isi: milik.isi,
    sedia: milik.sedia,
    buang() {
      if (--milik.pengguna > 0) return;
      milik.buang();
      if (kongsi === milik) kongsi = null;
    },
  };
}

export type Tahap = { mesh: THREE.InstancedMesh; keadaan: THREE.InstancedBufferAttribute };

/** Mesh instans dengan warna dinding, warna aksen dan keadaan (pudar, benih) bagi setiap instans. */
export function meshBangunan(geometri: THREE.BufferGeometry, bahan: THREE.Material, n: number): Tahap {
  const mesh = new THREE.InstancedMesh(geometri, bahan, n);
  mesh.castShadow = mesh.receiveShadow = true;
  for (const nama of ["catDinding", "catAksen"])
    geometri.setAttribute(nama, new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3));
  const keadaan = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
  geometri.setAttribute("keadaan", keadaan);
  return { mesh, keadaan };
}
