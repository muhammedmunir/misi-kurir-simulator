import { carryKind, inHand } from "@/delivery/carry";
import { useDeliveryStore } from "@/store/delivery";
/**
 * Pose parsel di tangan kurier (Pelan 039).
 *
 * Rigu parsel diikat sekali setiap kali akar model bertukar, kemudian setiap
 * bingkai pose itu disapu pada matriks genggaman. Modul ini memiliki rujukan
 * rig supaya `PlayerController` tidak perlu menyimpan keadaan itu sendiri.
 */
import type { Object3D } from "three";
import { useCharacterSet } from "../character-style";
import { bindParcelRig } from "../parcel-pose";
import { playerMutable } from "./state";

/** Rigu parsel yang terikat pada akar model semasa. */
type ParcelRig = { root: Object3D; update: NonNullable<ReturnType<typeof bindParcelRig>> };

let rig: ParcelRig | null = null;
let footRoot: Object3D | null = null;

/** Ikat rig parsel pada akar model; dipanggil sebelum pose setiap bingkai. */
export function resetParcel(root: Object3D): void {
  footRoot = root;
  rig?.update.reset();
}

/**
 * Sapu pose parsel pada genggaman. Tiada apa-apa dilakukan semasa peralihan
 * naik/turun, apabila genggaman disorok.
 */
export function poseParcel(parcel: Object3D | null, visible: boolean): void {
  if (playerMutable.transition || !parcel?.parent || !visible) return;
  const kind = carryKind(inHand(useDeliveryStore.getState().session).length);
  if (kind === "none") return;
  const root = footRoot;
  if (!root) return;
  const bound = rig?.root === root ? rig.update : bindParcelRig(root, useCharacterSet.getState().id);
  if (!bound) return;
  rig = { root, update: bound };
  parcel.visible = bound.update(parcel.parent, parcel.matrix, kind) ?? false;
  parcel.matrixWorldNeedsUpdate = true;
}
