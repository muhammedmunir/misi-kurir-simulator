import { MeshStandardMaterial, ShaderLib } from "three";
import { afterEach, describe, expect, it } from "vitest";
import { type Aabb, viewBlockers } from "./camera-collision";
import { JALUR_RAK, pandangan, tembusRak, tetapkanPandangan } from "./pandangan";

const kotak = (minX: number, maxX: number, minZ: number, maxZ: number): Aabb => ({
  minX,
  maxX,
  minY: 0,
  maxY: 6,
  minZ,
  maxZ,
});
const eye = { x: 0, y: 1, z: 0 };
const cam = { x: 0, y: 2.3, z: -4.7 };

describe("viewBlockers: tiada titik buta di sebelah kamera", () => {
  it("dinding di antara pemain dan kamera", () => {
    expect(viewBlockers(eye, cam, [kotak(-5, 5, -3, -2)])).toEqual([0]);
  });

  it("dinding rapat di kiri atau kanan kamera turut dikira", () => {
    expect(viewBlockers(eye, cam, [kotak(0.4, 6, -4, -1.5), kotak(-6, -0.4, -4, -1.5)])).toEqual([0, 1]);
  });

  it("dinding di tepi pemain, di hadapannya atau jauh ke sisi kekal pejal", () => {
    expect(viewBlockers(eye, cam, [kotak(0.9, 6, -1, 5), kotak(-5, 5, 1, 4), kotak(2, 8, -6, 6)])).toEqual([]);
  });
});

describe("pandangan pokok", () => {
  afterEach(() => tetapkanPandangan());

  it("hidup hanya semasa kamera mengikuti pemain", () => {
    tetapkanPandangan({ x: 3, y: 1, z: -2 });
    expect(pandangan.value.toArray()).toEqual([3, 1, -2, 1]);
    tetapkanPandangan();
    expect(pandangan.value.w).toBe(0);
  });
});

describe("rak gudang yang menutup kurier", () => {
  it("jalurnya merangkumi rak belakang dan rak sisi, tetapi bukan meja isihan atau troli", () => {
    // Setempat gudang: rak di z 5.5 hingga 6.5, rak naik taraf di x -9.75, meja sehingga z 3.1, troli sehingga x 3.6.
    expect(JALUR_RAK.z - 20).toBeLessThan(5.47);
    expect(JALUR_RAK.z - 20).toBeGreaterThan(3.2);
    expect(JALUR_RAK.x).toBeLessThan(8.6);
    expect(JALUR_RAK.x).toBeGreaterThan(8);
  });

  it("disuntik ke dalam shader sebenar three", () => {
    const bahan = new MeshStandardMaterial();
    tembusRak(bahan);
    const p = {
      uniforms: {} as Record<string, unknown>,
      vertexShader: ShaderLib.standard.vertexShader,
      fragmentShader: ShaderLib.standard.fragmentShader,
    };
    bahan.onBeforeCompile(p as never, null as never);
    expect(p.uniforms.pandangan).toBe(pandangan);
    expect(p.vertexShader).toContain("titikRak = (modelMatrix * w).xyz;");
    expect(p.fragmentShader).toContain("if (rakTutup(titikRak, gl_FragCoord.xy)) discard;");
  });
});
