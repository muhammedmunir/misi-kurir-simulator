import { useGameStateStore } from "@/store/gamestate";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { isRaining } from "@/world/daytime";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

const KEPING = 4200;
const KOTAK = new THREE.Vector3(34, 18, 34);
const { center, width, depth } = WAREHOUSE;

/** Kepingan salji di sekeliling kamera. Kedudukannya dikira dalam shader, jadi tiada penimbal yang dimuat naik. */
export function SaljiTurun() {
  const titik = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from({ length: KEPING * 3 }, Math.random), 3));
    g.setAttribute("acak", new THREE.BufferAttribute(Float32Array.from({ length: KEPING }, Math.random), 1));
    const bahan = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        masa: { value: 0 },
        kotak: { value: KOTAK },
        skala: { value: 600 },
        terang: { value: 1 },
        gudang: { value: new THREE.Vector4(center.x, center.z, width / 2, depth / 2) },
      },
      vertexShader: `attribute float acak; uniform float masa, skala; uniform vec3 kotak; uniform vec4 gudang; varying float pudar;
        void main() {
          vec3 p = position * kotak;
          p.y -= masa * (0.9 + acak * 0.8);
          p.x += masa * 0.45 + sin(masa * (0.6 + acak) + acak * 40.0) * 0.45;
          p.z += cos(masa * (0.5 + acak * 0.7) + acak * 70.0) * 0.45;
          vec3 dunia = cameraPosition + mod(p - cameraPosition, kotak) - kotak * 0.5;
          vec4 mv = viewMatrix * vec4(dunia, 1.0);
          float jarak = -mv.z;
          pudar = smoothstep(17.0, 12.0, jarak) * smoothstep(0.5, 1.6, jarak);
          vec2 g = abs(dunia.xz - gudang.xy);
          if (g.x < gudang.z && g.y < gudang.w && dunia.y < 4.6) pudar = 0.0;
          gl_Position = pudar > 0.0 ? projectionMatrix * mv : vec4(0.0, 0.0, 2.0, 1.0);
          gl_PointSize = clamp(skala * (0.034 + acak * 0.044) / max(jarak, 0.1), 2.2, 16.0);
        }`,
      fragmentShader: `uniform float terang; varying float pudar;
        void main() {
          float k = smoothstep(0.5, 0.12, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(vec3(0.93, 0.96, 1.0) * terang, k * pudar * 0.95);
        }`,
    });
    const p = new THREE.Points(g, bahan);
    p.name = "salji-turun";
    p.frustumCulled = false;
    p.renderOrder = 5;
    p.userData.noCastShadow = true;
    return p;
  }, []);
  useEffect(
    () => () => {
      titik.geometry.dispose();
      (titik.material as THREE.Material).dispose();
    },
    [titik],
  );
  useFrame(({ gl, camera }, delta) => {
    const { settings, worldMinutes } = useGameStateStore.getState();
    titik.visible = !settings.reducedMotion;
    const { uniforms } = titik.material as THREE.ShaderMaterial;
    uniforms.masa.value += Math.min(delta, 0.05);
    uniforms.skala.value = (gl.domElement.height * camera.projectionMatrix.elements[5]) / 2;
    const jam = worldMinutes / 60;
    uniforms.terang.value = jam >= 19.5 || jam < 6.5 ? 0.45 : 1;
    // Waktu hujan petang menjadi salji lebat.
    titik.geometry.setDrawRange(0, isRaining(settings.rainMode, worldMinutes) ? KEPING : KEPING * 0.55);
  });
  return <primitive object={titik} />;
}
