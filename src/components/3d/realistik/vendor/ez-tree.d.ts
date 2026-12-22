import type { BufferGeometry, Group, Mesh, MeshPhongMaterial } from "three";

export interface TreeOptions {
  seed: number;
  branch: {
    levels: number;
    angle: Record<number, number>;
    children: Record<number, number>;
    length: Record<number, number>;
    radius: Record<number, number>;
    sections: Record<number, number>;
    segments: Record<number, number>;
  };
  leaves: { type: string; size: number; count: number; sizeVariance: number; start: number; angle: number };
}
/** Selesai apabila tekstur kulit dan daun dimuat (atau gagal). */
export const sedia: Promise<unknown>;
export class Tree extends Group {
  options: TreeOptions;
  branchesMesh: Mesh<BufferGeometry, MeshPhongMaterial>;
  leavesMesh: Mesh<BufferGeometry, MeshPhongMaterial>;
  loadPreset(name: string): void;
  generate(): void;
}
