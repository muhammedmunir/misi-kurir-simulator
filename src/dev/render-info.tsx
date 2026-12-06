/**
 * Dev-only: mendedahkan kiraan draw call renderer (`window.__mks.renderInfo()`)
 * dan sampel kamera per frame (`window.__mks.cameraSamples()`) kepada ujian.
 */
import { playerState } from "@/components/3d/PlayerController";
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { type Scene, Vector3 } from "three";

let activeScene: Scene | null = null;

export function readMiniParcelGrip() {
  const player = activeScene?.getObjectByName("player");
  const parcel = player?.getObjectByName("parcel-grip");
  if (!player?.parent?.visible || !parcel?.visible || !parcel.children[0]?.visible) return null;
  const gaps = [1, -1].map((side) => {
    const tip = player.getObjectByName(`tangan-${side}`);
    return (
      tip?.getWorldPosition(new Vector3()).distanceTo(parcel.localToWorld(new Vector3(side * 0.23, -0.11, -0.155))) ??
      Number.POSITIVE_INFINITY
    );
  });
  return { maxGap: Math.max(...gaps) };
}

type InfoSource = { info: { render: { calls: number; triangles: number } } };

let current: InfoSource | null = null;

export function registerRenderer(r: InfoSource | null): void {
  current = r;
}

export function readRenderInfo(): { calls: number; triangles: number } | null {
  if (!current) return null;
  return {
    calls: current.info.render.calls,
    triangles: current.info.render.triangles,
  };
}

/** Satu sampel selepas setiap render: kedudukan kamera dan sasaran (pemain/motor). */
export type CameraSample = { cx: number; cy: number; cz: number; px: number; pz: number; t: number };

const SAMPLE_MAX = 240;
const samples: CameraSample[] = [];

/** Sampel terkini (paling lama dahulu), sehingga 240 frame. */
export function readCameraSamples(): CameraSample[] {
  return samples.slice();
}

export function RenderInfoProbe(): null {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    registerRenderer(gl);
    return () => registerRenderer(null);
  }, [gl]);
  useEffect(() => {
    activeScene = scene;
    // onAfterRender: dipanggil selepas SEMUA useFrame dan render, jadi ini ialah apa yang pemain lihat.
    scene.onAfterRender = () => {
      const p = playerState.getPosition();
      samples.push({
        cx: camera.position.x,
        cy: camera.position.y,
        cz: camera.position.z,
        px: p.x,
        pz: p.z,
        t: performance.now(),
      });
      if (samples.length > SAMPLE_MAX) samples.shift();
    };
    return () => {
      scene.onAfterRender = () => {};
      activeScene = null;
    };
  }, [scene, camera]);
  return null;
}
