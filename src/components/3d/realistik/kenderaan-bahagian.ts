/** Bahagian yang dilukis dengan kod: kotak penghantaran, engkol, jejari basikal, plat dan lampu lori. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type DataKenderaan, teksturPlat } from "./kenderaan";

export const gabung = (g: THREE.BufferGeometry[]) => {
  const h = mergeGeometries(g.map((x) => (x.index ? x.toNonIndexed() : x)));
  for (const x of g) x.dispose();
  return h;
};
export const kotak = (w: number, h: number, d: number, r = 0.01) =>
  new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
export const tiub = (dari: THREE.Vector3, ke: THREE.Vector3, r: number, sisi = 10) => {
  const arah = ke.clone().sub(dari);
  const g = new THREE.CylinderGeometry(r, r, arah.length(), sisi);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arah.normalize()));
  return g.translate((dari.x + ke.x) / 2, (dari.y + ke.y) / 2, (dari.z + ke.z) / 2);
};

const logam = new THREE.MeshStandardMaterial({ color: "#b9bdc0", metalness: 1, roughness: 0.32 });
const hitam = new THREE.MeshStandardMaterial({ color: "#1a1b1c", roughness: 0.62 });

function kanvas(w: number, h: number, lukis: (c: CanvasRenderingContext2D) => void) {
  const k = document.createElement("canvas");
  k.width = w;
  k.height = h;
  const c = k.getContext("2d");
  if (c) lukis(c);
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

let tandaKotak: THREE.Texture | undefined;
/** Nama pada tiga sisi kotak kurier, dikongsi semua kotak. */
const teksturTanda = () => {
  tandaKotak ??= kanvas(256, 224, (c) => {
    c.fillStyle = "#1b1c1e";
    c.textAlign = "center";
    c.font = "italic 900 35px Verdana, sans-serif";
    c.fillText("MISI KURIR", 128, 90);
    c.font = "700 21px Verdana, sans-serif";
    c.fillText("SAMPAI SELAMAT", 128, 126);
  });
  return tandaKotak;
};

/** Lepaskan geometri bahagian yang dibina bagi satu kenderaan. Bahan dan tekstur dikongsi, jadi kekal. */
export function buangGeometri(...bahagian: (THREE.Object3D | null | undefined)[]) {
  for (const b of bahagian) b?.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
}

const lapik = new THREE.MeshStandardMaterial({ color: "#26282a", roughness: 0.9, side: THREE.BackSide });

/** Buang muka atas supaya peti berongga apabila tudungnya dibuka. */
function tanpaAtas(asal: THREE.BufferGeometry) {
  const g = asal.index ? asal.toNonIndexed() : asal;
  const p = g.getAttribute("position");
  const tinggi = Math.max(...Array.from({ length: p.count }, (_, i) => p.getY(i))) - 0.004;
  const simpan = Array.from({ length: p.count }, (_, i) => i).filter((i) => {
    const s = i - (i % 3);
    return [s, s + 1, s + 2].some((j) => p.getY(j) < tinggi);
  });
  g.setIndex(simpan);
  return g;
}

/** Tempat kotak pada basikal dan setiap motor: tinggi tapak dan pusat z. */
const TEMPAT_KOTAK: Record<string, [y: number, z: number]> = {
  basikal: [0.745, -0.625],
  "e-skuter": [0.9, -0.71],
  "e-moto-pantas": [0.9, -0.72],
  "e-moto-prestasi": [0.95, -0.7],
  "kapcai-110": [0.87, -0.72],
  "kapcai-150": [0.93, -0.72],
  "sport-250": [0.98, -0.68],
};

/** Kotak kurier dengan tudung, selak, tali dan jalur pemantul. */
export function buatKotak(nama: string): THREE.Object3D | null {
  const tempat = TEMPAT_KOTAK[nama];
  if (!tempat) return null;
  const g = new THREE.Group();
  g.name = "kotak-kurier";
  const kuning = new THREE.MeshStandardMaterial({ color: "#d99a12", roughness: 0.55 });
  const badan = new THREE.Mesh(
    tanpaAtas(new RoundedBoxGeometry(0.42, 0.38, 0.4, 4, 0.03).translate(0, 0.21, 0)),
    kuning,
  );
  const dalam = new THREE.Mesh(tanpaAtas(new THREE.BoxGeometry(0.4, 0.36, 0.38).translate(0, 0.215, 0)), lapik);
  dalam.userData.noShadow = true;
  // Engsel di tepi hadapan: tudung terbuka ke arah tempat duduk.
  const tudung = new THREE.Group();
  tudung.name = "tudung-peti";
  tudung.position.set(0, 0.385, 0.205);
  tudung.add(new THREE.Mesh(new RoundedBoxGeometry(0.445, 0.07, 0.425, 3, 0.026).translate(0, 0.025, -0.205), hitam));
  const gelap = new THREE.Mesh(
    gabung([
      kotak(0.3, 0.022, 0.38).translate(0, 0.009, 0),
      kotak(0.07, 0.075, 0.018, 0.006).translate(0, 0.37, -0.208),
      // Rak keluli di bawah kotak
      ...[-0.11, 0.11].map((x) =>
        tiub(new THREE.Vector3(x, -0.008, -0.2), new THREE.Vector3(x * 0.8, -0.03, 0.24), 0.009),
      ),
      ...[-0.12, 0.1].map((z) => tiub(new THREE.Vector3(-0.12, -0.012, z), new THREE.Vector3(0.12, -0.012, z), 0.008)),
      ...[-0.09, 0.09].map((x) =>
        tiub(new THREE.Vector3(x, -0.012, -0.1), new THREE.Vector3(x * 0.9, -0.14, 0.02), 0.008),
      ),
      // Dua tali pengikat ke rak
      ...[-0.178, 0.178].flatMap((x) => [
        kotak(0.024, 0.4, 0.006, 0.002).translate(x, 0.2, -0.202),
        kotak(0.024, 0.4, 0.006, 0.002).translate(x, 0.2, 0.202),
      ]),
    ]),
    hitam,
  );
  const muka = new THREE.MeshStandardMaterial({
    map: teksturTanda(),
    transparent: true,
    roughness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const pemantul = new THREE.MeshStandardMaterial({ color: "#dfe3e6", metalness: 0.55, roughness: 0.28 });
  const sisi = [
    [0, -0.2012, Math.PI],
    [0.2112, 0, Math.PI / 2],
    [-0.2112, 0, -Math.PI / 2],
  ];
  for (const [x, z, ry] of sisi) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3).rotateY(ry).translate(x, 0.24, z), muka);
    m.userData.noShadow = true;
    g.add(m);
  }
  const jalur = new THREE.Mesh(
    gabung(sisi.map(([x, z, ry]) => new THREE.PlaneGeometry(0.33, 0.022).rotateY(ry).translate(x, 0.085, z))),
    pemantul,
  );
  jalur.userData.noShadow = true;
  g.add(badan, dalam, tudung, gelap, jalur);
  g.position.set(0, tempat[0], tempat[1]);
  return g;
}

/** Engkol dan pedal basikal; pedal kekal mendatar semasa engkol berpusing. */
export function buatEngkol(e: NonNullable<DataKenderaan["engkol"]>) {
  const akar = new THREE.Group();
  akar.name = "bicycle-crank";
  akar.position.set(0, e.y, e.z);
  const V = THREE.Vector3;
  akar.add(
    new THREE.Mesh(
      gabung([
        tiub(new V(-0.1, 0, 0), new V(0.1, 0, 0), 0.013),
        ...[-1, 1].flatMap((s) => [
          tiub(new V(s * 0.088, 0, 0), new V(s * 0.1, 0, s * e.lengan), 0.0085),
          tiub(new V(s * 0.095, 0, s * e.lengan), new V(s * 0.2, 0, s * e.lengan), 0.006),
        ]),
      ]),
      logam,
    ),
  );
  const pedal = [-1, 1].map((s) => {
    const p = new THREE.Mesh(
      gabung([
        kotak(0.088, 0.02, 0.018, 0.004).translate(0, 0, 0.032),
        kotak(0.088, 0.02, 0.018, 0.004).translate(0, 0, -0.032),
        kotak(0.014, 0.018, 0.075, 0.004).translate(-0.038, 0, 0),
        kotak(0.014, 0.018, 0.075, 0.004).translate(0.038, 0, 0),
        kotak(0.02, 0.016, 0.06, 0.004),
      ]),
      hitam,
    );
    p.position.set(s * 0.15, 0, s * e.lengan);
    akar.add(p);
    return p;
  });
  return {
    akar,
    putar: (sudut: number) => {
      akar.rotation.x = sudut;
      for (const p of pedal) p.rotation.x = -sudut;
    },
  };
}

export function buatPlat(d: DataKenderaan, tulisan: string, dua: boolean): THREE.Object3D {
  const g = new THREE.Group();
  g.userData.noShadow = true;
  const bahan = new THREE.MeshStandardMaterial({ map: teksturPlat(tulisan, dua), roughness: 0.45 });
  const [w, h] = dua ? [0.2, 0.138] : [0.5, 0.11];
  d.plat.forEach((p, i) => {
    if (!p) return;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bahan);
    m.position.set(p.x ?? 0, p.y, p.z);
    if (i) m.rotation.y = Math.PI;
    g.add(m);
    if (!dua) return;
    const papan = new THREE.Mesh(kotak(w + 0.012, h + 0.012, 0.006, 0.003), hitam);
    papan.position.set(0, p.y, p.z + (i ? 0.004 : -0.004));
    g.add(papan);
  });
  return g;
}

/** Lampu belakang LED dan pendakap plat bagi motor yang ekornya kosong. */
export function buatEkor(e: { y: number; z: number }, plat: { y: number; z: number } | null) {
  const bahan = new THREE.MeshStandardMaterial({ color: "#7a0d0a", roughness: 0.2, emissive: "#ff1a0c" });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(kotak(0.115, 0.026, 0.03, 0.01).translate(0, e.y, e.z - 0.004), bahan));
  if (plat) {
    const atas = new THREE.Vector3(0, e.y - 0.03, e.z + 0.07);
    const bawah = new THREE.Vector3(0, plat.y + 0.05, plat.z + 0.012);
    g.add(
      new THREE.Mesh(gabung([-0.03, 0.03].map((x) => tiub(atas.clone().setX(x), bawah.clone().setX(x), 0.007))), hitam),
    );
  }
  return { akar: g, bahan };
}

/** Lori asal tiada lampu belakang: dua kelompok tiga kanta di bawah katil. */
export function buatLampuLori(kotakLori: number[]) {
  const bahan = new THREE.MeshStandardMaterial({ color: "#7a0d0a", roughness: 0.2, emissive: "#ff1a0c" });
  const kuning = new THREE.MeshStandardMaterial({ color: "#b8640e", roughness: 0.2 });
  const g = new THREE.Group();
  const z = kotakLori[2] - 0.006;
  g.add(
    new THREE.Mesh(
      gabung([
        ...[-1, 1].map((s) => kotak(0.34, 0.12, 0.05, 0.012).translate(s * 0.74, 0.66, z + 0.02)),
        // Palang pelindung merentangi casis memegang kedua-dua lampu; dua pendakap menyambungnya ke lantai.
        kotak(1.84, 0.07, 0.045, 0.012).translate(0, 0.66, z + 0.055),
        ...[-1, 1].map((s) => kotak(0.05, 0.26, 0.05, 0.008).translate(s * 0.42, 0.76, z + 0.085)),
        ...[-1, 1].map((s) => kotak(0.04, 0.2, 0.05, 0.008).translate(s * 0.74, 0.76, z + 0.07)),
      ]),
      hitam,
    ),
    new THREE.Mesh(
      gabung(
        [-1, 1].flatMap((s) =>
          [0.65, 0.76].map((x) => kotak(0.095, 0.09, 0.02, 0.008).translate(s * x, 0.66, z - 0.01)),
        ),
      ),
      bahan,
    ),
    new THREE.Mesh(
      gabung([-1, 1].map((s) => kotak(0.08, 0.09, 0.02, 0.008).translate(s * 0.86, 0.66, z - 0.01))),
      kuning,
    ),
  );
  return { akar: g, bahan };
}

/** Palet kayu dengan muatan dibalut plastik, dua sebaris di atas katil lori. */
export function buatPalet(bilangan: number, lantai: number): THREE.Object3D | null {
  if (!bilangan) return null;
  const kayu: THREE.BufferGeometry[] = [];
  const kadbod: THREE.BufferGeometry[] = [];
  const tali: THREE.BufferGeometry[] = [];
  for (let i = 0; i < bilangan; i++) {
    const x = i % 2 === 0 ? -0.5 : 0.5;
    const z = -2.55 + (Math.floor(i / 2) % 3) * 1.18;
    const y = lantai + Math.floor(i / 6) * 0.86;
    for (const dz of [-0.45, -0.225, 0, 0.225, 0.45])
      kayu.push(kotak(0.94, 0.022, 0.12, 0.004).translate(x, y + 0.135, z + dz));
    for (const dx of [-0.42, 0, 0.42]) kayu.push(kotak(0.1, 0.1, 1.02, 0.006).translate(x + dx, y + 0.07, z));
    for (const dx of [-0.42, 0, 0.42]) kayu.push(kotak(0.1, 0.018, 1.02, 0.004).translate(x + dx, y + 0.01, z));
    for (let a = 0; a < 2; a++)
      for (let b = 0; b < 2; b++)
        for (let t = 0; t < 2; t++)
          kadbod.push(
            kotak(0.44, 0.33, 0.48, 0.012).translate(
              x + (a - 0.5) * 0.448,
              y + 0.315 + t * 0.334,
              z + (b - 0.5) * 0.488,
            ),
          );
    for (const dz of [-0.24, 0.24]) {
      tali.push(kotak(0.905, 0.006, 0.02, 0.002).translate(x, y + 0.818, z + dz));
      for (const s of [-1, 1]) tali.push(kotak(0.006, 0.67, 0.02, 0.002).translate(x + s * 0.4505, y + 0.483, z + dz));
    }
  }
  const g = new THREE.Group();
  g.name = "palet";
  g.add(
    new THREE.Mesh(gabung(kayu), new THREE.MeshStandardMaterial({ color: "#a47a4a", roughness: 0.88 })),
    new THREE.Mesh(gabung(kadbod), new THREE.MeshStandardMaterial({ color: "#b98b55", roughness: 0.86 })),
    new THREE.Mesh(gabung(tali), new THREE.MeshStandardMaterial({ color: "#1f5f46", roughness: 0.4 })),
  );
  return g;
}
