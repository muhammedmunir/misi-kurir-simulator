/**
 * Penampilan kurier (Pelan 027): kepala, janggut dan cermin mata dipasang pada badan kurier.
 * Semua orang berkongsi satu rangka, jadi kepala lain hanya perlu diikat semula pada tulang badan ini.
 * Fail kepala dan topengnya dibina oleh `sudut/alat/susun-watak.mjs --kepala`.
 */
import { type CourierLook, type Gaya, JANGGUT, lookCode } from "@/data/courier-look";
import * as THREE from "three";
import { clone as klonKulit } from "three/examples/jsm/utils/SkeletonUtils.js";
import { GLSL_CORAK, letakRehat, nomborCorak } from "../corak-baju";
import { WARNA_KULIT, warnaBaju, warnaRambut } from "../warna-gaya";

export const failKepala = (nama: string) => `/aset/kepala/${nama}`;

export function kepalaUntuk({ model, gaya }: CourierLook): string | undefined {
  return gaya && `${model === "perempuan" ? "p" : "l"}-${gaya.rambut}.glb`;
}

/** Purata kulit pada tekstur badan, dicetak oleh alat pembina. */
const KULIT_BADAN = { l: [0.3542, 0.1544, 0.0768], p: [0.6186, 0.3399, 0.2234] } as const;

/** Nilai shader bagi satu bahan; `Watak` membina bahan sebenar daripadanya. */
export interface ResipiRupa {
  jenis: "badan" | "kepala" | "rambut";
  topeng?: THREE.Texture;
  janggut?: THREE.Texture;
  uniform: Record<string, THREE.IUniform>;
}
export const resipi = new WeakMap<THREE.Material, ResipiRupa>();

const LUM = "vec3(0.2126, 0.7152, 0.0722)";

/** Aras tepi bawah baju dalam pose rehat (m); di bawahnya seluar dan kasut. */
const BAWAH_BAJU = "0.92";

/** Pengisytiharan dan warna bagi setiap jenis; `PINCANG` diganti oleh pemanggil. */
export const SHADER_RUPA: Record<ResipiRupa["jenis"], { uniform: string; warna: string }> = {
  kepala: {
    uniform:
      "uniform sampler2D topengRupa, petaJanggut; uniform vec3 nisbahKulit, warnaRambut; uniform float terangRambut, hadHelai; uniform vec3 petakJanggut;",
    warna: `vec4 c0 = texture2D(map, vMapUv, PINCANG);
      vec3 bahagian = texture2D(topengRupa, vMapUv).rgb;
      float l0 = dot(c0.rgb, ${LUM});
      // Helaian terang di garis dahi dihadkan supaya tidak menjadi jalur kelabu pada kulit gelap.
      vec3 helai = warnaRambut * min(l0 / terangRambut, hadHelai);
      vec3 muka = mix(c0.rgb * nisbahKulit, helai, max(bahagian.r, bahagian.g));
      // Janggut: satu petak daripada atlas 2 × 2, dalam ruang UV muka yang sama bagi semua kepala.
      vec2 uvJ = clamp((vMapUv * 1024.0 - vec2(272.0, 292.0)) / vec2(480.0, 360.0), 0.004, 0.996);
      vec2 j0 = texture2D(petaJanggut, (uvJ + petakJanggut.xy) * 0.5).rg;
      muka = mix(muka, warnaRambut * (0.35 + 1.8 * j0.g), j0.r * 0.95 * petakJanggut.z);
      // Mata putih penuh kelihatan menyala pada kulit gelap.
      diffuseColor.rgb *= mix(muka, c0.rgb * clamp(0.5 + nisbahKulit.g, 0.6, 1.0), bahagian.b);`,
  },
  rambut: {
    uniform: "uniform vec3 warnaRambut; uniform float terangRambut;",
    warna: `vec4 c0 = texture2D(map, vMapUv, PINCANG);
      diffuseColor.a *= c0.a;
      diffuseColor.rgb *= warnaRambut * min(dot(c0.rgb, ${LUM}) / terangRambut, 3.0);`,
  },
  // Baju bercorak daripada butik menutupi seluruh baju; seragam polos kekal dengan panel kelabu dan jalur hitamnya.
  badan: {
    uniform: `uniform sampler2D topengRupa; uniform vec3 nisbahKulit, warnaKain, warnaLengan; uniform float terangKain, terangKulit, adaLengan, corakBaju; varying vec3 vLetakKain;
${GLSL_CORAK}`,
    warna: `vec4 kain = texture2D(map, vMapUv, PINCANG);
      vec2 bahagian = texture2D(topengRupa, vMapUv).rg;
      float topeng = clamp((1.0 - kain.a) / 0.749, 0.0, 1.0);
      float l0 = dot(kain.rgb, ${LUM});
      vec2 benang = vMapUv * vec2(620.0, 620.0);
      vec2 lebar = fwidth(benang);
      vec2 tenun = sin(benang * 6.2831853);
      float tenunan = 1.0 + 0.09 * (1.0 - smoothstep(0.25, 0.7, max(lebar.x, lebar.y))) * tenun.x * tenun.y;
      float lengan = adaLengan * bahagian.g * step(0.02, bahagian.r);
      vec3 kulit = mix(kain.rgb, kain.rgb * nisbahKulit, bahagian.r);
      kulit = mix(kulit, warnaLengan * tenunan * (0.6 + 0.4 * l0 / terangKulit), smoothstep(0.0, 0.3, lengan));
      float bercorak = step(0.5, corakBaju) * step(${BAWAH_BAJU}, vLetakKain.y) * (1.0 - smoothstep(0.02, 0.3, bahagian.r));
      float lorek = mix(clamp(l0 / 0.3, 0.72, 1.12), l0 / terangKain, topeng);
      diffuseColor.rgb *= mix(kulit, corakKain(vLetakKain, warnaKain, corakBaju) * tenunan * lorek, max(topeng, bercorak));`,
  },
};

const nisbah = (sasar: number, asal: readonly number[]) => {
  const c = new THREE.Color(sasar);
  return new THREE.Color(c.r / asal[0], c.g / asal[1], c.b / asal[2]);
};
const kecerahan = ([r, g, b]: readonly number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

const bajuBertudung = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** Matriks setiap tulang dari ruang ikatan ke pose berdiri tanpa putaran. */
function matriksRehat(m: THREE.SkinnedMesh): THREE.Matrix4[] {
  const { bones, boneInverses } = m.skeleton;
  return bones.map((b, i) => {
    let y = 0;
    for (let o: THREE.Object3D | null = b; o; o = o.parent) y += o.position.y;
    return new THREE.Matrix4().makeTranslation(0, y, 0).multiply(boneInverses[i]).multiply(m.bindMatrix);
  });
}

const bajuBerletak = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** Penimbal asal dikongsi; hanya kedudukan kain ditambah. */
function geometriBerletak(m: THREE.SkinnedMesh): THREE.BufferGeometry {
  const asal = m.geometry;
  let g = bajuBerletak.get(asal);
  if (!g) {
    g = new THREE.BufferGeometry().copy(asal);
    for (const [nama, a] of Object.entries(asal.attributes)) g.setAttribute(nama, a);
    g.setAttribute("letakKain", letakRehat(asal, matriksRehat(m)));
    bajuBerletak.set(asal, g);
  }
  return g;
}

/** Di bawah tudung baju dikecilkan supaya tidak menembusi kain; lengan dalam ditebalkan daripada kulit. */
function geometriBertudung(m: THREE.SkinnedMesh): THREE.BufferGeometry {
  const asal = m.geometry;
  const sudah = bajuBertudung.get(asal);
  if (sudah) return sudah;
  const g = asal.clone();
  const { position, normal, skinIndex, skinWeight } = g.attributes;
  const tulang = m.skeleton.bones;
  const keRehat = matriksRehat(m);
  const keBucu = keRehat.map((k) => k.clone().invert());
  let paksi = 0;
  for (let o: THREE.Object3D | null = tulang.find((b) => b.name === "neck") ?? null; o; o = o.parent)
    paksi += o.position.z;
  const letak = new Float32Array(position.count * 3);
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    let k = 0;
    for (let j = 1; j < 4; j++) if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, k)) k = j;
    const t = skinIndex.getComponent(i, k);
    const nama = tulang[t].name;
    const rehat = v.fromBufferAttribute(position, i).applyMatrix4(keRehat[t]);
    n.fromBufferAttribute(normal, i).transformDirection(keRehat[t]);
    if (/^elbow/.test(nama)) rehat.addScaledVector(n, 0.004);
    else if (/^(spine|neck|head|clavicle|shoulder)/.test(nama)) {
      // Kain tudung berakhir di atas manset lengan pendek, jadi manset kekal pada saiz asalnya.
      const leher = THREE.MathUtils.smoothstep(rehat.y, 1.3, 1.38);
      rehat.addScaledVector(n, -0.016 * THREE.MathUtils.smoothstep(rehat.y, 1.16, 1.27) * (1 - leher));
      // Lipatan kolar menghadap ke luar dan ke dalam, jadi ia ditarik ke paksi leher dan bukan sepanjang normalnya.
      rehat.x *= 1 - 0.28 * leher;
      rehat.z += (paksi - rehat.z) * 0.28 * leher;
      rehat.y -= 0.02 * leher;
    }
    rehat.applyMatrix4(keBucu[t]).toArray(letak, i * 3);
  }
  g.setAttribute("position", new THREE.BufferAttribute(letak, 3));
  bajuBertudung.set(asal, g);
  return g;
}

/** Ikat mesh daripada fail lain pada tulang badan yang bernama sama. */
function pindahkan(m: THREE.SkinnedMesh, akar: THREE.Object3D, tulang: Map<string, THREE.Bone>) {
  const n = m.clone();
  const kepala = tulang.get("head") as THREE.Bone;
  n.bind(
    new THREE.Skeleton(
      m.skeleton.bones.map((b) => tulang.get(b.name) ?? kepala),
      m.skeleton.boneInverses,
    ),
    m.bindMatrix,
  );
  akar.add(n);
  return n;
}

const mesh = (o: THREE.Object3D) => {
  const s: THREE.SkinnedMesh[] = [];
  o.traverse((m) => {
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) s.push(m as THREE.SkinnedMesh);
  });
  return s;
};

interface Bahagian {
  badan: THREE.Object3D;
  kepala: THREE.Object3D;
  kaca: THREE.Object3D | null;
  topengBadan: THREE.Texture;
  janggut: THREE.Texture;
}

const siap = new WeakMap<THREE.Object3D, Map<string, THREE.Object3D>>();

/** Kurier lengkap untuk diklon oleh `Watak`. Rupa yang sama dibina sekali sahaja. */
export function rakitKurier(look: CourierLook & { gaya: Gaya }, b: Bahagian): THREE.Object3D {
  const semua = siap.get(b.badan) ?? new Map<string, THREE.Object3D>();
  siap.set(b.badan, semua);
  const kod = lookCode(look);
  const sudah = semua.get(kod);
  if (sudah) return sudah;

  const { gaya } = look;
  const tudung = gaya.rambut === "tudung";
  const rambut = new THREE.Color(warnaRambut(gaya));
  const kulit = WARNA_KULIT[gaya.kulit];
  const akar = klonKulit(b.badan);
  const tulang = new Map<string, THREE.Bone>();
  akar.traverse((o) => {
    if ((o as THREE.Bone).isBone) tulang.set(o.name, o as THREE.Bone);
  });
  const pakai = (m: THREE.SkinnedMesh, r: ResipiRupa) => {
    const asal = m.material as THREE.MeshStandardMaterial;
    const bahan = asal.clone();
    bahan.aoMap = null;
    resipi.set(bahan, r);
    m.material = bahan;
  };

  for (const m of mesh(akar)) {
    const asal = m.material as THREE.MeshStandardMaterial;
    if (asal.name !== "badan") {
      m.removeFromParent();
      continue;
    }
    m.geometry = geometriBerletak(m);
    if (tudung) m.geometry = geometriBertudung(m);
    const purata = KULIT_BADAN[look.model === "perempuan" ? "p" : "l"];
    pakai(m, {
      jenis: "badan",
      topeng: b.topengBadan,
      uniform: {
        topengRupa: { value: b.topengBadan },
        nisbahKulit: { value: nisbah(kulit, purata) },
        // Sedikit kelabu supaya kain kelihatan seperti dicelup, bukan plastik.
        warnaKain: { value: new THREE.Color(warnaBaju(look)).lerp(new THREE.Color(0x39414a), 0.22) },
        corakBaju: { value: nomborCorak(gaya.corak) },
        terangKain: { value: asal.userData.kain },
        warnaLengan: { value: rambut },
        terangKulit: { value: kecerahan(purata) },
        adaLengan: { value: tudung ? 1 : 0 },
      },
    });
  }

  const sumberKepala = mesh(b.kepala);
  const muka = sumberKepala.map((m) => m.material as THREE.MeshStandardMaterial).find((m) => m.name === "kepala");
  const info = muka?.userData as { kulit: number[]; rambut: number };
  const petak = JANGGUT.indexOf(gaya.janggut) - 1;
  for (const m of sumberKepala) {
    const n = pindahkan(m, akar, tulang);
    const asal = m.material as THREE.MeshStandardMaterial;
    const bersama = { warnaRambut: { value: rambut }, terangRambut: { value: info.rambut } };
    if (asal.name === "rambut") pakai(n, { jenis: "rambut", uniform: bersama });
    else
      pakai(n, {
        jenis: "kepala",
        topeng: asal.aoMap as THREE.Texture,
        janggut: b.janggut,
        uniform: {
          ...bersama,
          topengRupa: { value: asal.aoMap },
          petaJanggut: { value: b.janggut },
          nisbahKulit: { value: nisbah(kulit, info.kulit) },
          hadHelai: { value: gaya.warna === "kelabu" ? 1.35 : 2.4 },
          petakJanggut: {
            value: new THREE.Vector3(Math.max(0, petak) % 2, Math.max(0, petak) >> 1, petak < 0 ? 0 : 1),
          },
        },
      });
  }
  if (b.kaca && gaya.kaca) for (const m of mesh(b.kaca)) pindahkan(m, akar, tulang);
  semua.set(kod, akar);
  return akar;
}
