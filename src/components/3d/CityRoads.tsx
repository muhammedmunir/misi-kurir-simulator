import { assetUrl } from "@/lib/asset-url";
import { useGameStateStore } from "@/store/gamestate";
import { dayPhase, hujanAir } from "@/world/daytime";
import { industrialRoadTiles } from "@/world/industrial";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { StreetLightPools } from "./StreetLightPools";
import { fitMatrix, useMergedModels } from "./merged-model";
import { daftarPramuat } from "./pramuat";
import { type RoadTile, roadTiles } from "./road-tiles";
import { RUPA_BAHARU, pelukisPerisian } from "./rupa";
import { bersalji } from "./salji";
import { useStaticVisibility } from "./static-visibility";
import { streetscape } from "./streetscape";
import { worldLamps } from "./world-lamps";

const BASE = "/models/city-kit-roads";
const URLS = [`${BASE}/road-straight.glb`, `${BASE}/road-crossroad.glb`];
daftarPramuat(URLS);

/**
 * Orientasi jubin Kenney: jubin lurus menghala paksi x setempat (disahkan secara
 * visual, Pelan 012b), jadi jalan utara-selatan diputar 90°.
 */
const STRAIGHT_ALONG_Z = false;
/** Ketebalan jubin: skala menegak lebih kecil daripada mendatar supaya bebendul ~12 cm. */
const THICKNESS_SCALE = 6;
const LAMP_HEIGHT = 7;

// Hanya kanta pada atlas Kenney memancar; tiang dan perumah kekal gelap.
const MASK_SIZE = 32;
const mask = new Uint8Array(MASK_SIZE * MASK_SIZE * 4);
for (const y of [19, 20]) {
  for (const x of [16, 17]) mask.fill(255, (y * MASK_SIZE + x) * 4, (y * MASK_SIZE + x + 1) * 4);
}
const LAMP_LENS = new THREE.DataTexture(mask, MASK_SIZE, MASK_SIZE);
LAMP_LENS.needsUpdate = true;

function tileMatrix(box: THREE.Box3, t: RoadTile): THREE.Matrix4 {
  const alongZ = t.axis === "z";
  const rot = alongZ === STRAIGHT_ALONG_Z ? 0 : Math.PI / 2;
  // Dalam paksi setempat jubin: arah jalan = z jika STRAIGHT_ALONG_Z, selain itu x.
  const [w, d] = STRAIGHT_ALONG_Z ? [t.w, t.len] : [t.len, t.w];
  const h = Math.max(0.02, (box.max.y - box.min.y) * THICKNESS_SCALE);
  return fitMatrix(box, { x: t.x, z: t.z, w, h, d, rotY: rot });
}

// Saluran UV kedua mengekalkan atlas warna asal. Peta kelabu berulang mengikut
// jubin, termasuk apabila jalan diputarkan dari timur-barat ke utara-selatan.
function roadGrain() {
  const size = 256;
  const pixels = new Uint8Array(size * size);
  let seed = 472;
  for (let y = 0; y < size; y++) {
    const edge = Math.min(y, size - 1 - y);
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed >>> 27;
      const seam = edge < 26 && x % 32 === 0;
      const track = Math.abs((y % 96) - 48);
      pixels[y * size + x] = seam ? 134 : edge < 26 ? 221 + noise : 184 + noise - (track < 9 ? 14 : 0);
    }
  }
  const map = new THREE.DataTexture(pixels, size, size, THREE.RedFormat);
  map.channel = 1;
  map.generateMipmaps = true;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

/**
 * Butir aspal (R) dan turapan kaki lima (G) dalam satu gambar 91 KB, dibaca mengikut kedudukan dunia supaya
 * ulangannya merentas jubin. Kelabu 1x1 sehingga gambar dimuat, dan kekal begitu jika rangkaian gagal.
 */
const KELABU = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
KELABU.needsUpdate = true;
const petaJalan = { value: KELABU as THREE.Texture };

const BUCU_DUNIA =
  "\n vDunia=(modelMatrix*instanceMatrix*vec4(position,1.)).xz;vNaik=normal.y>.5?step(.015,position.y):-1.;";
const PENGISYTIHARAN = "varying vec2 vDunia;varying float vNaik;\n";
/** Dipasang terakhir supaya berada sebelum cat putih, longkang dan lurang. vNaik: 1 turapan, 0 aspal, -1 sisi bebendul. */
const permukaanJalan = (garisTengah: boolean) => `
 {
  float turapan=max(vNaik,0.);
  vec2 dekat=texture2D(petaJalan,vDunia*.31).rg;
  vec2 jauh=texture2D(petaJalan,vDunia*.043).rg;
  float butir=mix(dekat.r,dekat.g,turapan)-.5;
  float tompok=jauh.r-.5;
  float terang=dot(diffuseColor.rgb,vec3(.33));
  float cat=step(.24,terang)*${garisTengah ? "(1.-turapan)" : "step(vNaik,-.5)"};
  vec3 asas=mix(vec3(.118,.118,.12),vec3(.36,.345,.32),turapan);
  asas*=1.+butir*mix(1.15,.8,turapan)+tompok*.5;
  diffuseColor.rgb=mix(asas*diffuse,vec3(1.,.97,.9)*terang*(1.5+butir),cat);
 }`;

function permukaan(shader: Parameters<THREE.Material["onBeforeCompile"]>[0], garisTengah: boolean) {
  shader.uniforms.petaJalan = petaJalan;
  shader.vertexShader =
    PENGISYTIHARAN + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>${BUCU_DUNIA}`);
  shader.fragmentShader = `uniform sampler2D petaJalan;${PENGISYTIHARAN}${shader.fragmentShader.replace(
    "#include <map_fragment>",
    `#include <map_fragment>${permukaanJalan(garisTengah)}`,
  )}`;
}

// Koordinat setempat jubin Kenney (-0.5 hingga 0.5). Cat berkongsi
// permukaan basah dan bayang asfalt, tanpa satah bertindan di atas jalan.
function paintJunction(shader: Parameters<THREE.Material["onBeforeCompile"]>[0]) {
  shader.vertexShader = `varying vec2 vRoad;\n${shader.vertexShader}`.replace(
    "#include <begin_vertex>",
    `#include <begin_vertex>
    vRoad = position.xz * 12.0;`,
  );
  shader.fragmentShader = `varying vec2 vRoad;\n${shader.fragmentShader}`.replace(
    "#include <map_fragment>",
    `#include <map_fragment>
    vec2 road = abs(vRoad);
    float aa = max(0.01, fwidth(vRoad.x) + fwidth(vRoad.y));
    float across = abs(mod(road.x, 0.8) - 0.4) - 0.225;
    float zebra = max(max(across, road.x - 4.0), abs(road.y - 4.45) - 0.77);
    // Garisan berhenti di lorong kiri bagi keempat-empat arah masuk.
    float north = max(abs(road.y - 5.63) - 0.15, abs(vRoad.x + sign(vRoad.y)*2.1) - 1.85);
    float east = max(abs(road.x - 4.97) - 0.15, abs(vRoad.y - sign(vRoad.x)*1.85) - 1.6);
    float paint = 1.0 - smoothstep(-aa*0.5, aa*0.5, min(zebra, min(north,east)));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(0.92,0.90,0.81), paint*(1.0-smoothstep(0.25,0.8,aa)));`,
  );
  // Garis tengah berhenti sebelum lintasan pejalan kaki.
  permukaan(shader, false);
}

/** Jubin, kepala lampu dan kolam cahaya dikumpulkan mengikut geometri. */
// Pemotongan kecil pada bibir bebendul. Alur dan lurang mengikut koordinat jubin.
function paintRoad(shader: Parameters<THREE.Material["onBeforeCompile"]>[0]) {
  shader.vertexShader = `varying vec2 lane;\n${shader.vertexShader.replace(
    "#include <begin_vertex>",
    `#include <begin_vertex>
 lane=position.xz*12.;
 if(abs(abs(position.z)-.4)<.0001&&position.y>.0199)transformed.z+=sign(position.z)*.004;
 `,
  )}`;
  shader.fragmentShader = `varying vec2 lane;\n${shader.fragmentShader.replace(
    "#include <map_fragment>",
    `#include <map_fragment>
 float curb=abs(lane.y);
 float fw=max(fwidth(lane.x),fwidth(lane.y));
 float drain=1.-smoothstep(.105,.135+fw,abs(curb-4.61));
 float grate=smoothstep(.39,.41,abs(fract(lane.x*7.)-.5));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.029+.137*grate),drain);
 float ring=length(lane-vec2(2.2,-3.31));
 float cover=1.-smoothstep(.32,.35+fw,ring);
 float grooves=step(.82,fract(lane.x*17.))*step(.18,fract(lane.y*11.));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.048+.044*grooves+.063*step(.276,ring)),cover);
 if(curb>4.8)diffuseColor.rgb*=mix(.52,1.,smoothstep(4.8,4.89,curb));
 `,
  )}`;
  permukaan(shader, true);
}
export function CityRoads() {
  const [straight, cross] = useMergedModels(URLS);
  const lamp = useMemo(() => streetscape("light-square"), []);
  useEffect(
    () => () => {
      lamp.geometry.dispose();
      lamp.material.dispose();
    },
    [lamp],
  );
  const tiles = useMemo(() => [...roadTiles(), ...industrialRoadTiles()], []);
  const straightTiles = useMemo(() => tiles.filter((t) => t.kind === "straight"), [tiles]);
  const crossTiles = useMemo(() => tiles.filter((t) => t.kind === "cross"), [tiles]);
  const lamps = useMemo(worldLamps, []);
  const sRef = useRef<THREE.InstancedMesh>(null);
  const cRef = useRef<THREE.InstancedMesh>(null);
  const lRef = useRef<THREE.InstancedMesh>(null);
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const models = useMemo(() => [straight, cross, lamp], [straight, cross, lamp]);
  const wetness = useRef(0);
  const lampFade = useRef(0);
  const lampsOn = useGameStateStore((s) => dayPhase(s.worldMinutes).lampsOn);
  const wet = useGameStateStore((s) => hujanAir(s.settings.rainMode, s.worldMinutes));
  const surfaces = useMemo(
    () => [straight.material, cross.material, lamp.material].map((m) => (m as THREE.MeshStandardMaterial).clone()),
    [straight.material, cross.material, lamp.material],
  );
  const [straightSurface, crossSurface, lampSurface] = surfaces;
  const grain = useMemo(roadGrain, []);
  const asphalt = useMemo(() => {
    const g = straight.geometry.clone();
    const p = g.getAttribute("position");
    const uv = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
    const { min, max } = straight.box;
    for (let i = 0; i < p.count; i++)
      uv.setXY(i, (p.getX(i) - min.x) / (max.x - min.x), (p.getZ(i) - min.z) / (max.z - min.z));
    g.setAttribute("uv1", uv);
    return g;
  }, [straight]);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    if (RUPA_BAHARU) return;
    let dibuang = false;
    new THREE.TextureLoader().load(assetUrl("aset/tex/jalan_ringan.webp"), (t) => {
      if (dibuang) return t.dispose();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      // Diukur pada SwiftShader: 4 memperlahankan seluruh bingkai 10%, 1 hampir percuma.
      t.anisotropy = pelukisPerisian(gl.getContext()) ? 1 : 4;
      petaJalan.value = t;
    });
    return () => {
      dibuang = true;
      if (petaJalan.value !== KELABU) petaJalan.value.dispose();
      petaJalan.value = KELABU;
    };
  }, [gl]);
  useLayoutEffect(() => {
    straightSurface.onBeforeCompile = paintRoad;
    crossSurface.onBeforeCompile = paintJunction;
    bersalji(straightSurface);
    bersalji(crossSurface);
    crossSurface.needsUpdate = true;
    straightSurface.aoMap = grain;
    straightSurface.needsUpdate = true;
    return () => {
      grain.dispose();
      asphalt.dispose();
    };
  }, [straightSurface, crossSurface, grain, asphalt]);

  useEffect(
    () => () => {
      for (const surface of surfaces) surface.dispose();
    },
    [surfaces],
  );

  useLayoutEffect(() => {
    lampSurface.emissive.set("#ffd9a0");
    lampSurface.emissiveMap = LAMP_LENS;
    lampSurface.emissiveIntensity = 0;
    lampSurface.needsUpdate = true;
  }, [lampSurface]);

  useFrame((_, delta) => {
    const wetTarget = wet ? 1 : 0;
    const lampTarget = lampsOn ? 1 : 0;
    wetness.current +=
      Math.sign(wetTarget - wetness.current) * Math.min(delta / 3, Math.abs(wetTarget - wetness.current));
    lampFade.current +=
      Math.sign(lampTarget - lampFade.current) * Math.min(delta, Math.abs(lampTarget - lampFade.current));
    const blend = wetness.current;
    const dryStraight = straight.material as THREE.MeshStandardMaterial;
    const dryCross = cross.material as THREE.MeshStandardMaterial;
    straightSurface.color.copy(dryStraight.color).multiplyScalar(1 - blend * 0.15);
    crossSurface.color.copy(dryCross.color).multiplyScalar(0.78 - blend * 0.12);
    straightSurface.roughness = THREE.MathUtils.lerp(dryStraight.roughness, 0.25, blend);
    crossSurface.roughness = THREE.MathUtils.lerp(dryCross.roughness, 0.25, blend);
    lampSurface.emissiveIntensity = 2.2 * lampFade.current;
  });

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    straightTiles.forEach((t, i) => sRef.current?.setMatrixAt(i, tileMatrix(straight.box, t)));
    crossTiles.forEach((t, i) => cRef.current?.setMatrixAt(i, tileMatrix(cross.box, t)));
    const lb = lamp.box;
    const size = lb.getSize(new THREE.Vector3());
    const k = LAMP_HEIGHT / Math.max(size.y, 1e-6);
    // Pangkal tiang di koordinat kaki lima. Kepala melengkung ke arah kolam cahaya.
    lamps.forEach((l, i) => {
      const angle = l.rotY === 0 ? Math.PI : l.rotY;
      m.makeRotationY(angle)
        .scale(new THREE.Vector3(k, k, k))
        .setPosition(l.x, 0, l.z);
      lRef.current?.setMatrixAt(i, m);
    });
    meshes.current = [sRef.current, cRef.current, lRef.current];
    for (const mesh of meshes.current) {
      if (!mesh) continue;
      mesh.count = mesh.instanceMatrix.count;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [straight, cross, lamp, straightTiles, crossTiles, lamps]);
  useStaticVisibility(meshes, models);

  return (
    <group>
      {!RUPA_BAHARU && (
        <>
          <instancedMesh
            ref={sRef}
            userData={{ noCastShadow: true }}
            args={[asphalt, straightSurface, straightTiles.length]}
            receiveShadow
          />
          <instancedMesh
            ref={cRef}
            userData={{ noCastShadow: true }}
            args={[cross.geometry, crossSurface, crossTiles.length]}
            receiveShadow
          />
        </>
      )}
      <instancedMesh ref={lRef} args={[lamp.geometry, lampSurface, lamps.length]} castShadow />
      {!RUPA_BAHARU && <StreetLightPools lamps={lamps} lampFade={lampFade} wetness={wetness} />}
    </group>
  );
}
