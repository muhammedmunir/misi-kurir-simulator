import { Box3, type Camera, Vector3 } from "three";
import { playerMutable } from "./player/state";
import { behindWall } from "./wall-visibility";

const BELAKANG = 27;
const TINGGI = 4.5;
const GUDANG = new Box3(new Vector3(10, -1, 13), new Vector3(30, TINGGI, BELAKANG));

/**
 * Benar apabila gudang melindungi `sasaran` daripada kamera di belakangnya. Dinding hanya lutsinar apabila berada
 * antara kamera dengan pemain, jadi pemain juga mesti berada di belakang gudang. Tanpa `sasaran`: isi dalam gudang.
 */
export function belakangGudang({ position }: Pick<Camera, "position">, sasaran?: Box3): boolean {
  if (position.z <= BELAKANG || playerMutable.pos.z <= BELAKANG) return false;
  return sasaran ? behindWall(position, sasaran, GUDANG) : position.y < TINGGI;
}
