import { CORAK_TOPI } from "@/online/gaya-topi";
import { MeshStandardMaterial, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from "three";
import { expect, it } from "vitest";
import { pasangCat } from "./cat-topi";

function shader(kod: string) {
  const bahan = new MeshStandardMaterial();
  pasangCat(bahan, kod, "#ffffff");
  const s = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: "#include <begin_vertex>",
    fragmentShader: "#include <common>\n#include <color_fragment>",
  };
  bahan.onBeforeCompile(s as unknown as WebGLProgramParametersWithUniforms, {} as WebGLRenderer);
  return s;
}

it("setiap gambar topi dipanggil sekali: salinan dalam shader melambatkan skrin pemuatan beberapa saat", () => {
  const { fragmentShader } = shader("putih-polos-asal");
  for (const nama of ["bunga", "keping", "bulan", "plum", "cop"])
    expect(fragmentShader.match(new RegExp(`${nama}Topi\\(`, "g")), nama).toHaveLength(2);
});

it("semua corak memakai shader yang sama dengan tujuh tempat gambar yang sah", () => {
  const asas = shader("putih-polos-asal").fragmentShader;
  for (const corak of CORAK_TOPI) {
    const { fragmentShader, uniforms } = shader(`putih-${corak}-asal`);
    expect(fragmentShader).toBe(asas);
    const tempat = uniforms.tampalTopi.value as { x: number; y: number; z: number; w: number }[];
    expect(tempat).toHaveLength(7);
    for (const { x, y, z, w } of tempat) {
      expect(Math.hypot(x, y, z)).toBeCloseTo(1);
      expect(w).toBeGreaterThan(0);
    }
  }
});
