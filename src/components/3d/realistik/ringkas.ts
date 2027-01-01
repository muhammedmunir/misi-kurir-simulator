import * as THREE from "three";

/** Geometri yang berkongsi semua penimbal bucu dengan asalnya; hanya senarai segi tiganya sendiri. */
function kongsi(g: THREE.BufferGeometry, urutan: number[]) {
  const h = new THREE.BufferGeometry();
  for (const [nama, a] of Object.entries(g.attributes)) h.setAttribute(nama, a);
  // Ekspresi muka turut dikongsi; tanpanya watak jauh memerlukan shader lain.
  Object.assign(h.morphAttributes, g.morphAttributes);
  h.morphTargetsRelative = g.morphTargetsRelative;
  h.setIndex(urutan);
  return h;
}

const bacaIndeks = (g: THREE.BufferGeometry): ArrayLike<number> =>
  g.index?.array ?? Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i);

/**
 * Versi jauh: bucu dalam petak `sel` meter yang sama, menghadap arah yang sama, dicantum menjadi satu.
 * Bucu asal terdekat dengan pusat petak dipilih, jadi warna dan UV kekal sah tanpa tekstur baharu.
 * `petakUv` membahagi tekstur kepada n x n petak yang tidak dicantum: cat tidak bercampur dengan cermin kereta.
 */
export function ringkas(g: THREE.BufferGeometry, sel: number, petakUv = 0): THREE.BufferGeometry {
  const { position: p, normal: n, uv } = g.attributes;
  /** Bucu terdekat dengan pusat petaknya, bagi setiap kunci. */
  const wakil = new Map<number, number>();
  const jauh = new Float64Array(p.count);
  // Kunci nombor, bukan teks: fungsi ini berjalan semasa skrin muat pada telefon.
  const kunci = new Float64Array(p.count);
  const LEBAR = 8192;
  const petak = (x: number) => Math.min(petakUv - 1, Math.max(0, Math.floor(x * petakUv)));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / sel;
    const y = p.getY(i) / sel;
    const z = p.getZ(i) / sel;
    const kx = Math.floor(x);
    const ky = Math.floor(y);
    const kz = Math.floor(z);
    const nx = n ? n.getX(i) : 0;
    const ny = n ? n.getY(i) : 1;
    const nz = n ? n.getZ(i) : 0;
    let besar = 0;
    let arah = nx;
    if (Math.abs(ny) > Math.abs(arah)) [besar, arah] = [1, ny];
    if (Math.abs(nz) > Math.abs(arah)) [besar, arah] = [2, nz];
    let k = ((kx + LEBAR / 2) * LEBAR + ky + LEBAR / 2) * LEBAR + kz + LEBAR / 2;
    k = k * 6 + besar * 2 + (arah < 0 ? 1 : 0);
    if (petakUv && uv) k = k * petakUv * petakUv + petak(uv.getX(i)) * petakUv + petak(uv.getY(i));
    kunci[i] = k;
    jauh[i] = (x - kx - 0.5) ** 2 + (y - ky - 0.5) ** 2 + (z - kz - 0.5) ** 2;
    const ada = wakil.get(k);
    if (ada === undefined || jauh[i] < jauh[ada]) wakil.set(k, i);
  }
  const baru = Uint32Array.from(kunci, (k) => wakil.get(k) ?? 0);
  const asal = bacaIndeks(g);
  const urutan: number[] = [];
  const sudah = new Set<number>();
  for (let t = 0; t < asal.length; t += 3) {
    const [a, b, c] = [baru[asal[t]], baru[asal[t + 1]], baru[asal[t + 2]]];
    if (a === b || b === c || a === c) continue;
    const [kecil, besar] = [Math.min(a, b, c), Math.max(a, b, c)];
    const tanda = (kecil * p.count + (a + b + c - kecil - besar)) * p.count + besar;
    if (sudah.has(tanda)) continue;
    sudah.add(tanda);
    urutan.push(a, b, c);
  }
  const h = kongsi(g, urutan);
  h.boundingBox = g.boundingBox?.clone() ?? null;
  h.boundingSphere = g.boundingSphere?.clone() ?? null;
  return h;
}

/**
 * Seperti `ringkas`, tetapi semua bucu dalam satu petak ruang bertemu pada titik yang sama walaupun warnanya berlainan:
 * tiada retak di antara cat, kaca dan lampu kereta jauh. Hasilnya memegang penimbal kecilnya sendiri.
 */
export function ringkasRapat(g: THREE.BufferGeometry, sel: number, petakUv: number): THREE.BufferGeometry {
  const kasar = ringkas(g, sel, petakUv);
  const { position: p, normal: n, uv } = g.attributes;
  const LEBAR = 8192;
  const petak = (i: number) =>
    [p.getX(i), p.getY(i), p.getZ(i)].reduce((k, v) => k * LEBAR + Math.floor(v / sel) + LEBAR / 2, 0);
  // Purata bucu asal, bukan satu wakil: permukaan melengkung kekal licin.
  const pusat = new Map<number, [number, number, number, number]>();
  for (let i = 0; i < p.count; i++) {
    const k = petak(i);
    const a = pusat.get(k) ?? [0, 0, 0, 0];
    a[0] += p.getX(i);
    a[1] += p.getY(i);
    a[2] += p.getZ(i);
    a[3]++;
    pusat.set(k, a);
  }
  const nombor = new Map<number, number>();
  const [titik, normal, peta, urutan]: number[][] = [[], [], [], []];
  const asal = kasar.index?.array ?? [];
  for (let t = 0; t < asal.length; t += 3) {
    const tiga = [asal[t], asal[t + 1], asal[t + 2]];
    const [a, b, c] = tiga.map(petak);
    if (a === b || b === c || a === c) continue;
    for (const i of tiga) {
      let j = nombor.get(i);
      if (j === undefined) {
        j = nombor.size;
        nombor.set(i, j);
        const [x, y, z, bil] = pusat.get(petak(i)) as [number, number, number, number];
        titik.push(x / bil, y / bil, z / bil);
        normal.push(n.getX(i), n.getY(i), n.getZ(i));
        peta.push(uv.getX(i), uv.getY(i));
      }
      urutan.push(j);
    }
  }
  const h = new THREE.BufferGeometry();
  h.setAttribute("position", new THREE.Float32BufferAttribute(titik, 3));
  h.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  h.setAttribute("uv", new THREE.Float32BufferAttribute(peta, 2));
  h.setIndex(urutan);
  h.boundingBox = kasar.boundingBox;
  h.boundingSphere = kasar.boundingSphere;
  return h;
}

/** Pecahkan permukaan luas kepada petak mendatar `saiz` meter, supaya bahagian di belakang kamera tidak dilukis. */
export function pecah(g: THREE.BufferGeometry, saiz: number): THREE.BufferGeometry[] {
  const p = g.attributes.position;
  const petak = new Map<string, number[]>();
  const asal = bacaIndeks(g);
  for (let t = 0; t < asal.length; t += 3) {
    const tiga = [asal[t], asal[t + 1], asal[t + 2]];
    const pusat = (baca: (i: number) => number) => Math.floor(tiga.reduce((a, i) => a + baca(i), 0) / 3 / saiz);
    const k = `${pusat((i) => p.getX(i))},${pusat((i) => p.getZ(i))}`;
    const senarai = petak.get(k) ?? [];
    senarai.push(...tiga);
    petak.set(k, senarai);
  }
  const v = new THREE.Vector3();
  return [...petak.values()].map((urutan) => {
    const h = kongsi(g, urutan);
    // Sempadan daripada segi tiga petak ini sahaja; penimbal bucunya memegang seluruh permukaan.
    const kotak = new THREE.Box3();
    for (const i of urutan) kotak.expandByPoint(v.fromBufferAttribute(p, i));
    h.boundingBox = kotak;
    h.boundingSphere = kotak.getBoundingSphere(new THREE.Sphere());
    return h;
  });
}
