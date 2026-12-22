import { type Mesh, type Object3D, PlaneGeometry, RingGeometry } from "three";

/** Kereta NPC dan penanda tidak membuang bayang (jimat satu pas render setiap satu). */
function noCastAncestor(o: Object3D): boolean {
  for (let p: Object3D | null = o; p; p = p.parent) if (p.userData.noCastShadow) return true;
  return false;
}

/**
 * Tandakan pembuang bayang bagi setiap mesh yang belum ditanda. Dipanggil berulang kali, kerana model GLB
 * dimuat selepas adegan dipasang. Satah rata hanya menerima; objek berjilid membuang dan menerima.
 */
export function markShadows(root: Object3D, shadows: boolean, seen: WeakSet<Object3D>): number {
  let marked = 0;
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || seen.has(m)) return;
    seen.add(m);
    if (m.userData.noShadow) return;
    const flat = m.geometry instanceof PlaneGeometry || m.geometry instanceof RingGeometry;
    m.receiveShadow = shadows;
    m.castShadow = shadows && !flat && !noCastAncestor(m);
    marked++;
  });
  return marked;
}
