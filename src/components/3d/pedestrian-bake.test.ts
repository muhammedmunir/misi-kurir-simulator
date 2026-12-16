import {
  AnimationClip,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  KeyframeTrack,
  Mesh,
  MeshBasicMaterial,
} from "three";
import { describe, expect, it } from "vitest";
import { bakePedestrian } from "./pedestrian-bake";

/** Adikod geometri: satu segi tiga pada y = 0..1, digerakkan oleh klip. */
function fixture() {
  const scene = new Group();
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 2, 0], 3));
  geometry.setIndex([0, 1, 2]);
  scene.add(new Mesh(geometry, new MeshBasicMaterial()));
  const clip = (name: string, duration: number) =>
    new AnimationClip(name, duration, [new KeyframeTrack(".children[0].position[x]", [0, duration], [0, duration])]);
  return { scene, animations: [clip("idle", 1), clip("walk", 2)] };
}

describe("bakePedestrian", () => {
  it("membakar idle 8 bingkai dan walk 12 bingkai yang berturutan", () => {
    const { scene, animations } = fixture();
    const bake = bakePedestrian(scene, animations);
    expect(bake.vertexCount).toBe(3);
    expect(bake.clips.idle).toEqual({ start: 0, frames: 8, duration: 1 });
    expect(bake.clips.walk).toEqual({ start: 8, frames: 12, duration: 2 });
    expect(bake.positions.length).toBe(3 * 3 * 20);
  });

  it("kaki di y = 0 dan bingkai terakhir satu langkah sebelum bingkai pertama (kitaran)", () => {
    const { scene, animations } = fixture();
    const bake = bakePedestrian(scene, animations);
    const frame = (f: number, v: number, axis: number) => bake.positions[(f * 3 + v) * 3 + axis];
    for (const clip of [bake.clips.idle, bake.clips.walk]) {
      // Tinggi asal 2 → 1.45; kaki y = 0.
      for (let f = clip.start; f < clip.start + clip.frames; f++) {
        expect(frame(f, 0, 1)).toBeCloseTo(0, 6);
        expect(Math.max(frame(f, 1, 1), frame(f, 2, 1))).toBeCloseTo(1.45, 5);
      }
    }
    // Kedudukan dt = duration/frames: bingkai terakhir = tempoh * (frames-1)/frames, bukan tempoh penuh.
    const { start, frames, duration } = bake.clips.walk;
    const scale = 1.45 / 2;
    const period = Math.max(...Array.from({ length: frames }, (_, f) => frame(start + f, 0, 0)));
    expect(period).toBeGreaterThan(0);
    expect(period).toBeCloseTo(((duration * (frames - 1)) / frames) * scale, 5);
  });

  it("melempar ralat dengan nama klip jika klip tiada", () => {
    const { scene, animations } = fixture();
    expect(() =>
      bakePedestrian(
        scene,
        animations.filter((a) => a.name !== "walk"),
      ),
    ).toThrow("Klip walk tiada");
  });

  it("geometri input tidak diubah", () => {
    const { scene, animations } = fixture();
    const mesh = scene.children[0] as Mesh;
    const before = Array.from(mesh.geometry.attributes.position.array);
    bakePedestrian(scene, animations);
    expect(Array.from(mesh.geometry.attributes.position.array)).toEqual(before);
    expect(scene.children[0]).toBe(mesh);
  });
});
