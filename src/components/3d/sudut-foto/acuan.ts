/** Pengumpul geometri berwarna bucu. `Acuan` ialah kaedah yang turut ada pada `Pembina` kit bangunan realistik. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type LapisAcuan = "plaster" | "kemas" | "genting" | "konkrit" | "besi" | "jubin" | "kayu";
type Tiga = readonly [number, number, number];
type Putar = { putarX?: number; putarY?: number; putarZ?: number };

export interface Acuan {
  kotak(lapis: LapisAcuan, saiz: Tiga, tempat: Tiga, warna: string, putar?: Putar): unknown;
  tiang(lapis: LapisAcuan, r: number, h: number, tempat: Tiga, warna: string, sisi?: number): unknown;
  tambah(lapis: LapisAcuan, g: THREE.BufferGeometry, warna: string): unknown;
}

const c = new THREE.Color();
const c2 = new THREE.Color();

export class AcuanRingan implements Acuan {
  private readonly bahagian: THREE.BufferGeometry[] = [];

  /** `nyala`: bercahaya pada waktu malam. `atas`: warna di puncak, untuk langit dan bukit yang beransur. */
  cat(asal: THREE.BufferGeometry, warna: string, { nyala = 0, atas }: { nyala?: number; atas?: string } = {}) {
    const g = asal.index ? asal.toNonIndexed() : asal;
    g.deleteAttribute("uv");
    const { position } = g.attributes;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox as THREE.Box3;
    const rona = new Float32Array(position.count * 3);
    c.set(warna);
    if (atas) c2.set(atas);
    for (let i = 0; i < position.count; i++) {
      const k = atas ? (position.getY(i) - min.y) / (max.y - min.y || 1) : 0;
      rona.set([c.r + (c2.r - c.r) * k, c.g + (c2.g - c.g) * k, c.b + (c2.b - c.b) * k], i * 3);
      if (!atas) rona.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(rona, 3));
    g.setAttribute("nyala", new THREE.BufferAttribute(new Float32Array(position.count).fill(nyala), 1));
    this.bahagian.push(g);
    return this;
  }

  tambah(_lapis: LapisAcuan, g: THREE.BufferGeometry, warna: string) {
    return this.cat(g, warna);
  }

  kotak(_lapis: LapisAcuan, saiz: Tiga, [x, y, z]: Tiga, warna: string, { putarX, putarY, putarZ }: Putar = {}) {
    const g = new THREE.BoxGeometry(...saiz);
    if (putarX) g.rotateX(putarX);
    if (putarZ) g.rotateZ(putarZ);
    if (putarY) g.rotateY(putarY);
    return this.cat(g.translate(x, y + saiz[1] / 2, z), warna);
  }

  tiang(_lapis: LapisAcuan, r: number, h: number, [x, y, z]: Tiga, warna: string, sisi = 10) {
    return this.cat(new THREE.CylinderGeometry(r, r, h, sisi).translate(x, y + h / 2, z), warna);
  }

  siap(): THREE.BufferGeometry {
    const g = mergeGeometries(this.bahagian);
    for (const b of this.bahagian) b.dispose();
    return g;
  }
}
