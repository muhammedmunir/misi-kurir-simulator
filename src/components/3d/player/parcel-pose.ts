import { isBulk } from "@/delivery/bulk";
import { inHand } from "@/delivery/carry";
import { useDeliveryStore } from "@/store/delivery";
/**
 * Pose parsel di tangan kurier (Pelan 039).
 *
 * Rigu parsel diikat sekali setiap kali akar model bertukar, kemudian setiap
 * bingkai pose itu disapu pada matriks genggaman. Modul ini memiliki rujukan
 * rig supaya `PlayerController` tidak perlu menyimpan keadaan itu sendiri.
 */
import { type Object3D, Vector3 } from "three";
import { useCharacterSet } from "../character-style";
import { bindParcelRig } from "../parcel-pose";
import { RUPA_BAHARU } from "../rupa";
import { miniPickupPhase } from "./clip";
import { jenisDiTangan, laluanMuatan, muatan, parselDiTangan, skalaParsel, tujuanMuatan } from "./muatan";
import { playerMutable } from "./state";

/** Rigu parsel yang terikat pada akar model semasa. */
type ParcelRig = { root: Object3D; update: NonNullable<ReturnType<typeof bindParcelRig>> };

let rig: ParcelRig | null = null;
const titik = new Vector3();
let extension = 0;
let tadiBeg = false;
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
export function poseParcel(parcel: Object3D | null, visible: boolean, dt: number): void {
  if (playerMutable.transition || !parcel?.parent || !visible) return;
  const { session } = useDeliveryStore.getState();
  const held = inHand(session);
  const shown = parselDiTangan();
  const dipegang = session.cargo.some((p) => p.id === held[0] && isBulk(p)) ? "bulk" : jenisDiTangan();
  // Rupa ringan tidak mengadun lengan sendiri: tangan yang baru melepaskan beg diturunkan dahulu.
  const lepas = dipegang === "none" && !RUPA_BAHARU && tadiBeg && extension > 0;
  tadiBeg = dipegang === "beg" || lepas;
  const kind = lepas ? "beg" : dipegang;
  if (kind === "none") {
    extension = 0;
    return;
  }
  const root = footRoot;
  if (!root) return;
  const bound = rig?.root === root ? rig.update : bindParcelRig(root, useCharacterSet.getState().id);
  if (!bound) return;
  rig = { root, update: bound };
  const pose = ["mini", "realistik"].includes(useCharacterSet.getState().id) && session.handover ? "take" : "carry";
  extension += Math.max(-dt / 0.2, Math.min(dt / 0.2, (pose === "take" ? 1 : 0) - extension));
  parcel.visible =
    bound.update(parcel.parent, parcel.matrix, kind, pose, miniPickupPhase(), shown, extension, dt, {
      skala: skalaParsel(),
      peti: tujuanMuatan(),
      rata: !!muatan.aktif?.meja,
      ...laluanMuatan(),
    }) ?? false;
  if (lepas) parcel.visible = false;
  parcel.matrixWorldNeedsUpdate = true;
  if (muatan.aktif && !muatan.aktif.meja && muatan.peti && kind !== "bulk" && kind !== "beg") {
    // Tindanan lebih tinggi daripada peti: parsel di bawah dasar peti tidak dilukis.
    const dasar = muatan.peti.getWorldPosition(titik).y + 0.1;
    parcel.updateWorldMatrix(true, true);
    for (const box of parcel.children.slice(0, 3)) if (box.getWorldPosition(titik).y < dasar) box.visible = false;
  }
}
