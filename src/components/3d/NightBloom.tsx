import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  FramebufferTexture,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
} from "three";

// Salin hanya pada waktu lampu menyala. Tekstur sRGB sudah melalui ACES.
// Empat penjuru dan empat jiran paksi menapis sorotan tanpa sasaran kedua.
export function NightBloom() {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const pass = useMemo(() => {
    const w = Math.floor(size.width * dpr);
    const h = Math.floor(size.height * dpr);
    // Salinan RGBA8 dan semua aras mip normal plaster 64 x 64.
    if (!w || !h || w * h * 4 + 21_844 > 8_000_000) return null;
    const screen = new FramebufferTexture(w, h);
    const material = new ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
      uniforms: { frameTex: { value: screen }, pixel: { value: new Vector2(1 / w, 1 / h) } },
      vertexShader: `varying vec2 coord;
 void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 coord;
 uniform sampler2D frameTex;
 uniform vec2 pixel;
 vec3 bright(vec2 d){
 vec3 c=texture2D(frameTex,coord+d*pixel).rgb;
 return c*smoothstep(.68,.965,max(c.r,max(c.g,c.b)));
 }
 void main(){
 vec3 glow=bright(vec2(2.,0.))+bright(vec2(-2.,0.))+bright(vec2(0.,2.))+bright(vec2(0.,-2.));
 glow+=.56*(bright(vec2(4.,4.))+bright(vec2(-4.,4.))+bright(vec2(4.,-4.))+bright(vec2(-4.,-4.)));
 gl_FragColor=vec4(glow*.037,1.);
 }`,
    });
    const scene = new Scene();
    const geometry = new PlaneGeometry(2, 2);
    const quad = new Mesh(geometry, material);
    quad.frustumCulled = false;
    scene.add(quad);
    return {
      scene,
      screen,
      camera: new OrthographicCamera(),
      dispose() {
        material.dispose();
        geometry.dispose();
        screen.dispose();
      },
    };
  }, [size.width, size.height, dpr]);
  useEffect(() => () => pass?.dispose(), [pass]);
  useFrame(({ scene, camera }) => {
    gl.render(scene, camera);
    if (!pass) return;
    gl.copyFramebufferToTexture(pass.screen);
    const clear = gl.autoClear;
    const reset = gl.info.autoReset;
    gl.autoClear = false;
    gl.info.autoReset = false;
    try {
      gl.render(pass.scene, pass.camera);
    } finally {
      gl.autoClear = clear;
      gl.info.autoReset = reset;
    }
  }, 1);
  return null;
}
