import { isBulk } from "@/delivery/bulk";
import { carryKind, inHand } from "@/delivery/carry";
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
import { miniPickupPhase } from "./clip";
import { laluanMuatan, muatan, parselDiTangan, skalaParsel } from "./muatan";
import { playerMutable } from "./state";

/** Rigu parsel yang terikat pada akar model semasa. */
type ParcelRig = { root: Object3D; update: NonNullable<ReturnType<typeof bindParcelRig>> };

let rig: ParcelRig | null = null;
const titik = new Vector3();
let extension = 0;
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
  const kind = session.cargo.some((p) => p.id === held[0] && isBulk(p)) ? "bulk" : carryKind(shown);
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
      peti: muatan.aktif && muatan.peti,
      ...laluanMuatan(),
    }) ?? false;
  parcel.matrixWorldNeedsUpdate = true;
  if (muatan.aktif && muatan.peti && kind !== "bulk") {
    // Tindanan lebih tinggi daripada peti: parsel di bawah dasar peti tidak dilukis.
    const dasar = muatan.peti.getWorldPosition(titik).y + 0.1;
    parcel.updateWorldMatrix(true, true);
    for (const box of parcel.children.slice(0, 3)) if (box.getWorldPosition(titik).y < dasar) box.visible = false;
  }
}
