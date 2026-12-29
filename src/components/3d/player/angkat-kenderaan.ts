import { useGameStateStore } from "@/store/gamestate";
/** Kurier rupa realistik membongkok dan memegang motor atau basikal yang terbaring sambil menegakkannya. */
import { isCarLike, modelOf } from "@/vehicles/catalog";
import { MathUtils, type Object3D, Vector3 } from "three";
import { rideFit } from "../ride-fit";
import { solveTwoBoneIK } from "../rider-ik";
import { findRiderRig } from "./rider-pose";
import { playerMutable } from "./state";
import { kemajuanAngkat } from "./transition";

let rig: { akar: Object3D; tulang: ReturnType<typeof findRiderRig> } | null = null;
let pegang = 0;
const sasar = new Vector3();
const siku = new Vector3();
const kini = new Vector3();

export function poseAngkat(akar: Object3D, motor: Object3D | null, dt: number): void {
  const orang = akar.userData.watak as { rendah: number } | undefined;
  if (!orang || !motor) return;
  const k = playerMutable.transition?.kind === "mounting" && playerMutable.transition.angkat ? kemajuanAngkat() : 0;
  const aktif = k > 0 && k < 1 && !isCarLike(modelOf(useGameStateStore.getState().activeVehicleId)?.kind);
  // Paling rendah pada permulaan, kemudian badan naik bersama kenderaan.
  orang.rendah = MathUtils.damp(orang.rendah, aktif ? 1 - MathUtils.smoothstep(k, 0.3, 0.95) : 0, 11, dt);
  pegang = MathUtils.damp(pegang, aktif ? 1 : 0, 12, dt);
  if (pegang < 0.01) return;
  if (rig?.akar !== akar) rig = { akar, tulang: findRiderRig(akar) };
  const { tulang } = rig;
  if (!tulang) return;
  motor.updateWorldMatrix(true, false);
  akar.updateWorldMatrix(true, true);
  const sisi = Math.sign(motor.worldToLocal(akar.getWorldPosition(kini)).x) || 1;
  const hendal = rideFit.current?.grip;
  for (const [i, l] of [tulang.leftArm, tulang.rightArm].entries()) {
    // Menghadap kenderaan dari kirinya, hendal berada di sebelah kiri kurier; dari kanan, sebaliknya.
    const depan = (i === 0) === sisi < 0;
    if (depan) sasar.set(sisi * 0.3, (hendal?.y ?? 1) + 0.02, hendal?.z ?? 0.3);
    else sasar.set(sisi * 0.13, 0.8, -0.42);
    motor.localToWorld(sasar);
    l[2].getWorldPosition(kini);
    sasar.lerpVectors(kini, sasar, pegang);
    siku.set(i ? -0.5 : 0.5, 0.7, -0.35);
    solveTwoBoneIK(l[0], l[1], l[2], sasar, akar.localToWorld(siku));
  }
}
