import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { susunShader } from "./susun-shader";

const rupa = vi.hoisted(() => ({ RUPA_BAHARU: false }));
vi.mock("./rupa", () => rupa);
afterEach(() => {
  rupa.RUPA_BAHARU = false;
});

function program(siap: () => boolean) {
  return { isReady: siap, getUniforms: () => {}, getAttributes: () => {} };
}

function gl(
  programs: unknown[],
  compile: (o: THREE.Object3D) => void = () => {},
  bayang = false,
  hilang = () => false,
) {
  return {
    getContext: () => ({ isContextLost: hilang }),
    getRenderTarget: () => null,
    setRenderTarget: () => {},
    compile,
    shadowMap: { enabled: bayang },
    info: { programs },
    extensions: { has: () => true },
  } as unknown as THREE.WebGLRenderer;
}

describe("susunShader", () => {
  it("selesai walaupun satu program dibuang semasa menunggu", async () => {
    let siap = false;
    const dibuang = program(() => false);
    const programs = [program(() => siap), dibuang];
    const janji = susunShader(gl(programs), new THREE.Object3D(), new THREE.Camera(), null, null);
    programs.splice(1, 1);
    setTimeout(() => {
      siap = true;
    }, 30);
    await expect(janji).resolves.toBeUndefined();
    expect(siap).toBe(true);
  });

  it("tidak membaca program apabila kanvas dibuang semasa menunggu", async () => {
    let hilang = false;
    const dibaca = { ...program(() => hilang), getUniforms: () => expect.unreachable("konteks sudah hilang") };
    const janji = susunShader(
      gl([dibaca], undefined, false, () => hilang),
      new THREE.Object3D(),
      new THREE.Camera(),
      null,
      null,
    );
    setTimeout(() => {
      hilang = true;
    }, 30);
    await expect(janji).resolves.toBeUndefined();
  });

  it("tanpa sambungan susunan selari, menunggu pagar GPU terakhir sebelum membaca program", async () => {
    rupa.RUPA_BAHARU = true;
    const lepas = new Set<number>();
    let bil = 0;
    let awal = 0;
    const baca = () => {
      if (!lepas.has(2)) awal++;
    };
    const konteks = {
      isContextLost: () => false,
      fenceSync: () => ({ id: ++bil }),
      flush: () => {},
      getSyncParameter: ({ id }: { id: number }) => (lepas.has(id) ? 1 : 0),
      SIGNALED: 1,
    };
    const tiruan = {
      ...gl([{ ...program(() => true), getUniforms: baca }]),
      extensions: { has: () => false },
      getContext: () => konteks,
    } as unknown as THREE.WebGLRenderer;
    const susun = () => susunShader(tiruan, new THREE.Object3D(), new THREE.Camera(), null, null);
    const janji = [susun(), susun()];
    lepas.add(1);
    setTimeout(() => lepas.add(2), 40);
    await Promise.all(janji);
    expect(lepas.has(2)).toBe(true);
    expect(awal).toBe(0);
  });

  it("rupa ringan tidak menunggu pagar GPU, kerana ia terus melukis semasa memuat", async () => {
    const tiruan = {
      ...gl([program(() => true)]),
      extensions: { has: () => false },
      getContext: () => ({
        isContextLost: () => false,
        fenceSync: () => expect.unreachable("pagar tidak diperlukan"),
      }),
    } as unknown as THREE.WebGLRenderer;
    await expect(susunShader(tiruan, new THREE.Object3D(), new THREE.Camera(), null, null)).resolves.toBeUndefined();
  });

  it("menyusun shader bayang tanpa mengubah model atau kabus", async () => {
    const adegan = new THREE.Scene();
    adegan.fog = new THREE.Fog("#fff");
    const daun = new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      alphaTest: 0.5,
      map: new THREE.Texture(),
    });
    const [a, b, tanpa] = [new THREE.MeshStandardMaterial(), daun, new THREE.MeshStandardMaterial()].map(
      (m) => new THREE.Mesh(new THREE.BoxGeometry(), m),
    );
    a.castShadow = true;
    b.castShadow = true;
    adegan.add(a, b, tanpa);
    const nampak: [THREE.Material, unknown][][] = [];
    const compile = (o: THREE.Object3D) => {
      const s: [THREE.Material, unknown][] = [];
      o.traverse((m) => {
        if ((m as THREE.Mesh).isMesh) s.push([(m as THREE.Mesh).material as THREE.Material, adegan.fog]);
      });
      nampak.push(s);
    };
    await susunShader(gl([], compile, true), adegan, new THREE.Camera(), null, null);
    expect(nampak[0]).toHaveLength(3);
    const bayang = nampak[1];
    expect(bayang.map(([m]) => m.type)).toEqual(["MeshDepthMaterial", "MeshDepthMaterial"]);
    expect(bayang.map(([m]) => m.side)).toEqual([THREE.BackSide, THREE.DoubleSide]);
    expect(bayang[1][0].alphaTest).toBe(0.5);
    expect(bayang.every(([, kabus]) => kabus === null)).toBe(true);
    expect(adegan.fog).not.toBeNull();
    expect(b.material).toBe(daun);
  });
});
