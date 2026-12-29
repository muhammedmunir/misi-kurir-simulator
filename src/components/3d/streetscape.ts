import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  IcosahedronGeometry,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { MergedModel } from "./merged-model";
import { PANDANGAN_GLSL, pandangan } from "./pandangan";
import { CABLE_ANCHORS } from "./power-lines";
import { bersalji } from "./salji";

type XYZ = [number, number, number];
export const gust = { value: 1 };
export const redEast = { value: 0 };
export const breeze = { value: 0 };
function vegetation(shader: Parameters<MeshStandardMaterial["onBeforeCompile"]>[0]) {
  shader.uniforms.windTime = breeze;
  shader.uniforms.gust = gust;
  shader.uniforms.pandangan = pandangan;
  shader.fragmentShader = `varying vec3 canopy,duniaDaun;\n${PANDANGAN_GLSL}\n${shader.fragmentShader.replace(
    "#include <color_fragment>",
    `#include <color_fragment>
 if(tutupPandangan(duniaDaun)>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
 if(diffuseColor.g>diffuseColor.r*1.14){
 vec3 cells=floor(canopy*vec3(7.,13.,9.));
 float shade=fract(52.982*fract(dot(cells,vec3(.06711,.005837,.04167))));
 diffuseColor.rgb*=1.05+.39*(shade-.5)*(1.-smoothstep(.06,.23,length(fwidth(canopy))));
 }`,
  )}`;
  shader.vertexShader = `varying vec3 canopy,duniaDaun; uniform float windTime,gust;
 ${shader.vertexShader.replace(
   "#include <begin_vertex>",
   `#include <begin_vertex>
 canopy=position;
 float phase=windTime+instanceMatrix[3].x*.68+instanceMatrix[3].z;
 float wave=sin(phase+position.y*.6)+.42*sin(phase*2.31+position.x*1.43);
 transformed.xz+=vec2(.048,.023)*wave*uv.x*gust;
 duniaDaun=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`,
 )}`;
}
// Setiap gugus dibalut jejaring jarang. Potong bucu luarnya mengikut
// jarak sinar kamera daripada pusat elipsoid dalam ruang sfera unit.
function roundCrown(shader: Parameters<MeshStandardMaterial["onBeforeCompile"]>[0]) {
  vegetation(shader);
  shader.vertexShader = `attribute vec3 clusterPoint,clusterScale;
 varying vec3 vCluster,vRay;
 ${shader.vertexShader.replace(
   "canopy=position;",
   `canopy=position;
 vCluster=clusterPoint;
 vRay=vec3(0.);
 if(clusterScale.x>0.){
   mat4 world=modelMatrix*instanceMatrix;
   vRay=(inverse(mat3(world)) * ((world*vec4(position,1.)).xyz-cameraPosition))/clusterScale;
 }`,
 )}`;
  shader.fragmentShader = `varying vec3 vCluster,vRay;
 ${shader.fragmentShader.replace(
   "#include <clipping_planes_fragment>",
   `#include <clipping_planes_fragment>
 if(dot(vRay,vRay)>0.){
   vec3 edge=cross(normalize(vRay),vCluster);
   if(dot(edge,edge)>.60)discard;
 }`,
 )}`;
}
export function streetscape(kind: string, distantPalm = false): MergedModel {
  const parts: BufferGeometry[] = [];
  const metal = "#49575c";
  const wood = "#91613b";
  const leaf = "#52823f";
  const isTree = kind.startsWith("tree-");
  function paint(g: BufferGeometry, hex: string, wind = 0) {
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    const p = g.attributes.position;
    if (kind === "tree-large" && !g.hasAttribute("clusterPoint")) {
      for (const key of ["clusterPoint", "clusterScale"])
        g.setAttribute(key, new Float32BufferAttribute(new Float32Array(3 * p.count), 3));
    }
    const rgb = new Float32Array(3 * p.count);
    const c = new Color(hex);
    for (let i = 0; i < p.count; i++) {
      const light = wind ? 0.78 + g.attributes.normal.getY(i) * 0.29 : 0.93;
      rgb.set([c.r * light, c.g * light, c.b * light], i * 3);
      if (hex === "#fff6d3") g.attributes.uv.setXY(i, 0.53, 0.625);
      else g.attributes.uv.setX(i, wind);
    }
    g.setAttribute("color", new Float32BufferAttribute(rgb, 3));
    parts.push(g);
  }
  function beam(a: XYZ, b: XYZ, r: number, t: number, c: string, n = 6) {
    const v = new Vector3(...a);
    const dist = new Vector3(...b).sub(v);
    const tube = new CylinderGeometry(t, r, dist.length(), n, 1, true);
    tube.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dist.clone().normalize()));
    paint(tube.translate(...v.addScaledVector(dist, 0.5).toArray()), c);
  }
  function box(a: XYZ, size: XYZ, c: string, angle = 0) {
    paint(new BoxGeometry(...size).rotateX(angle).translate(...a), c);
  }
  function bunch(a: XYZ, size: XYZ, hex: string, segments = 0) {
    const g = segments ? new SphereGeometry(1, segments, 4) : new IcosahedronGeometry(1, 0);
    g.rotateY(3 * a[0]).rotateX(0.5 * Math.cos(4 * a[2]));
    const p = g.attributes.position;
    g.setAttribute("normal", p.clone());
    for (let i = 0; i < p.count; i++) {
      const r = 1 + (segments ? 0.044 : 0.113) * Math.sin(p.getX(i) * 4 + p.getZ(i) * 3 + a[0]);
      p.setXYZ(i, p.getX(i) * r, p.getY(i) * r, p.getZ(i) * r);
    }
    if (segments) {
      const scale = new Float32Array(3 * p.count);
      for (let i = 0; i < p.count; i++) scale.set(size, 3 * i);
      g.setAttribute("clusterPoint", p.clone());
      g.setAttribute("clusterScale", new Float32BufferAttribute(scale, 3));
      g.scale(1.24, 1.24, 1.24);
    }
    g.scale(...size).translate(...a);
    if (segments) {
      // Campur normal elipsoid setempat dengan normal seluruh kanopi
      // supaya persilangan gugus tidak menghasilkan jalur gelap.
      const n = g.attributes.normal;
      const local = new Vector3();
      const crown = new Vector3();
      for (let i = 0; i < p.count; i++) {
        crown.set(p.getX(i), (p.getY(i) - 4.02) * 2, p.getZ(i)).normalize();
        local.fromBufferAttribute(n, i).lerp(crown, 0.61).normalize();
        n.setXYZ(i, local.x, local.y, local.z);
      }
    }
    paint(g, hex, 0.78);
  }
  if (isTree) {
    const palm = kind !== "tree-large";
    const bark = palm ? "#927454" : "#73553e";
    const top = palm ? 4.18 : 2.43;
    beam([0, 0, 0], [-0.18, 1.24, 0.09], 0.32, 0.195, bark, 6);
    beam([-0.18, 1.21, 0.09], [0.08, top - 0.37, 0], 0.204, 0.154, bark, 6);
    beam([0.08, top - 0.4, 0], [0.19, top, 0], 0.16, 0.151, bark, 6);
    if (palm) {
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4;
        const g = new BufferGeometry();
        const p: number[] = [];
        const index: number[] = [];
        const steps = distantPalm ? 3 : 5;
        for (let j = 0; j <= steps; j++) {
          const t = j / steps;
          const width = (0.035 + 0.291 * Math.sin(t * Math.PI)) * (j === steps ? 0.06 : 1);
          const y = top + t * (1.85 + (i % 4) * 0.54) - (kind === "tree-coconut" ? 3.14 : 2.41) * t * t;
          if (distantPalm) {
            p.push(t * 2.24, y, -width, t * 2.24, y, width);
            const k = j * 2;
            if (j) index.push(k - 2, k - 1, k, k, k - 1, k + 1);
            continue;
          }
          p.push(t * 2.24, y - width * 0.48, -width, t * 2.24, y, 0, t * 2.24, y - width * 0.48, width);
          if (j) for (let k = j * 3; k < j * 3 + 2; k++) index.push(k - 3, k - 2, k, k, k - 2, k + 1);
        }
        g.setIndex(index);
        g.setAttribute("position", new Float32BufferAttribute(p, 3));
        g.setAttribute("uv", new Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
        g.computeVertexNormals();
        paint(g.rotateY(a).translate(0.19, 0, 0), i % 3 === 0 ? "#88a043" : leaf, 1);
      }
      if (!distantPalm)
        for (const i of [-1, 0, 1]) bunch([0.16 + i * 0.14, top - 0.12, i * 0.12], [0.162, 0.213, 0.168], "#947038");
    } else {
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i + 0.23;
        const x = Math.sin(a) * (1.69 + (i % 2) * 0.29);
        const z = Math.cos(a) * 1.88;
        const h = 3.51 + (i % 3) * 0.31;
        if (i % 4 !== 3) beam([0.084, top - 0.28, 0], [x, h, z], 0.139, 0.056, bark, 3);
        bunch([x, h + 0.17, z], [1.54, 1.21 + (i % 2) * 0.19, 1.56], ["#477b3c", "#709747", "#588942"][i % 3], 6);
      }
      bunch([0.1, 4.61, 0], [2.18, 1.14, 2.12], "#70994b", 6);
    }
  } else if (kind === "electricity-pole") {
    beam([0, 0, 0], [-0.05, 7, 0], 0.18, 0.096, "#918979", 8);
    for (const h of [5.73, 6.058]) box([-0.03, h, 0], [1.6, 0.115, 0.132], metal);
    for (const { dx, y } of CABLE_ANCHORS) {
      beam([dx, y - 0.25, 0], [dx, y + 0.065, 0], 0.055, 0.054, "#e5d7c5");
      for (const h of [-0.14, -0.061])
        paint(new CylinderGeometry(0.084, 0.084, 0.044, 7).translate(dx, y + h, 0), metal);
    }
    // Tiga rumpun rumput tajam di pangkal tiang; setiap helai nipis, melengkung keluar dan berayun di hujungnya.
    for (let i = 0; i < 48; i++) {
      const rumpun = i % 3;
      const hala = i * 2.4;
      const x = [0.17, -0.2, 0.05][rumpun] + Math.cos(hala) * 0.05;
      const z = [0.1, 0.03, -0.18][rumpun] + Math.sin(hala) * 0.05;
      const tinggi = 0.15 + 0.17 * Math.abs(Math.sin(i * 5.3));
      const lentur = tinggi * (0.25 + 0.4 * Math.abs(Math.cos(i * 3.1)));
      const [cx, cz] = [Math.cos(hala), Math.sin(hala)];
      const t = 0.0065;
      const titik = (keluar: number, y: number, sisi: number) => [
        x + cx * keluar - cz * sisi,
        y,
        z + cz * keluar + cx * sisi,
      ];
      const g = new BufferGeometry();
      g.setAttribute(
        "position",
        new Float32BufferAttribute(
          [
            titik(0, 0, -t),
            titik(0, 0, t),
            titik(lentur * 0.3, tinggi * 0.6, -t * 0.8),
            titik(lentur * 0.3, tinggi * 0.6, t * 0.8),
            titik(lentur, tinggi, 0),
          ].flat(),
          3,
        ),
      );
      g.setAttribute(
        "normal",
        new Float32BufferAttribute(
          Array(5)
            .fill([cx * 0.5, 0.87, cz * 0.5])
            .flat(),
          3,
        ),
      );
      g.setAttribute("uv", new Float32BufferAttribute(new Float32Array(10), 2));
      g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
      paint(g, ["#4c6b2c", "#5f7a35", "#7d8440"][((i * 7) % 5) % 3], 0.21);
      for (const bawah of [0, 1]) g.attributes.uv.setX(bawah, 0);
    }
  } else if (kind === "delivery-scooter") {
    // Motosikal penduduk yang diparkir: satu geometri ringkas, condong pada tongkatnya.
    for (const z of [0.62, -0.6])
      paint(new CylinderGeometry(0.27, 0.27, 0.09, 12).rotateZ(Math.PI / 2).translate(0, 0.27, z), "#22272a");
    beam([0, 0.3, 0.62], [0, 1, 0.34], 0.04, 0.04, metal);
    beam([-0.32, 1.02, 0.3], [0.32, 1.02, 0.3], 0.025, 0.025, metal);
    box([0, 0.62, 0.4], [0.3, 0.55, 0.1], "#8f2a2c", -0.36);
    box([0, 0.34, 0.12], [0.26, 0.12, 0.5], "#8f2a2c");
    box([0, 0.55, -0.42], [0.28, 0.3, 0.72], "#8f2a2c");
    box([0, 0.76, -0.34], [0.27, 0.1, 0.72], "#22272a");
  } else if (kind === "light-square") {
    beam([0, 0, 0], [0, 5.82, 0], 0.109, 0.061, metal, 8);
    beam([0, 0, 0], [0, 0.67, 0], 0.23, 0.164, "#737b7d", 8);
    let last: XYZ = [0, 5.82, 0];
    for (let i = 1; i <= 6; i++) {
      const a = (i * Math.PI) / 12;
      const next: XYZ = [0, 5.82 + 1.02 * Math.sin(a), 1.02 * (Math.cos(a) - 1)];
      beam(last, next, 0.07, 0.071, metal);
      last = next;
    }
    beam(last, [0, 6.84, -2.27], 0.067, 0.054, metal);
    bunch([0, 6.863, -2.22], [0.274, 0.128, 0.611], metal);
    box([0, 6.774, -2.22], [0.379, 0.048, 0.748], "#fff6d3");
  } else if (kind === "traffic-light") {
    beam([0, 0, 0], [0, 4, 0], 0.105, 0.086, metal);
    beam([0, 0, 0], [0, 0.41, 0], 0.21, 0.153, "#78847f", 8);
    for (const y of [0.43, 2.72]) beam([0, y, 0], [0, y + 0.056, 0], 0.124, 0.124, "#9baca7", 8);
    box([0, 3.48, 0], [0.55, 1.44, 0.38], "#242e30");
    for (const face of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const y = 3.92 - i * 0.44;
        paint(
          new CylinderGeometry(0.17, 0.17, 0.08, 12).rotateX(Math.PI / 2).translate(0, y, face * 0.22),
          ["#e63629", "#eead42", "#18ba71"][i],
          i + 1,
        );
        box([0, y + 0.19, face * 0.27], [0.41, 0.043, 0.26], metal);
      }
  } else if (kind === "construction-cone") {
    box([0, 0.047, 0], [0.55, 0.094, 0.55], "#393b38");
    for (const [y, r, t, c] of [
      [0.09, 0.225, 0.16, "#c65b28"],
      [0.31, 0.16, 0.095, "#e7e4d6"],
      [0.53, 0.095, 0.03, "#c65b28"],
    ] as const)
      beam([0, y, 0], [0, y + 0.22, 0], r, t, c, 12);
    paint(new CylinderGeometry(0.036, 0.036, 0.022, 12).translate(0, 0.75, 0), metal);
  } else if (kind === "fence-low") {
    for (let i = -8; i <= 8; i++) {
      const x = i * 0.34;
      box([x, 0.47, 0], [0.17, 0.94, 0.077], wood);
      box([x, 0.978, 0], [0.18, 0.076, 0.093], "#a57e59");
    }
    for (const y of [0.24, 0.79]) box([0, y, -0.059], [5.8, 0.085, 0.067], metal);
  } else if (kind === "box") {
    for (const x of [-0.39, 0, 0.39]) box([x, 0.056, 0], [0.16, 0.11, 0.89], wood);
    box([0, 0.142, 0], [1, 0.07, 0.92], "#ae885e");
    box([0, 0.52, 0], [0.94, 0.68, 0.86], "#bd8c54");
    for (const x of [-0.29, 0.29]) box([x, 0.52, 0], [0.042, 0.687, 0.87], metal);
    box([0, 0.865, 0], [0.95, 0.018, 0.081], "#dec895");
    box([0, 0.61, 0.436], [0.28, 0.18, 0.011], "#ebe4d1");
    for (let j = 0; j < 5; j++) box([0, 0.56 + 0.021 * j, 0.444], [0.21, 0.008, 0.008], metal);
  } else if (kind === "detail-parasol-a") {
    beam([0, 0, 0], [0, 2.5, 0], 0.055, 0.032, metal);
    paint(new CylinderGeometry(0.095, 1.15, 0.53, 12).translate(0, 2.23, 0), "#86543a");
    paint(new CylinderGeometry(1.15, 1.15, 0.095, 12).translate(0, 1.952, 0), "#d5c8a1");
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      beam([0, 2.54, 0], [1.15 * Math.sin(a), 1.99, 1.15 * Math.cos(a)], 0.019, 0.012, metal);
    }
    box([0, 0.88, 0.31], [1.67, 0.095, 0.66], wood);
    for (const x of [-0.72, 0.72]) for (const z of [0.08, 0.55]) beam([x, 0, z], [x, 0.85, z], 0.044, 0.04, metal);
    for (const x of [-0.51, -0.21, 0.09]) {
      paint(new CylinderGeometry(0.112, 0.128, 0.33, 8).translate(x, 1.09, 0.41), "#e3d5ac");
      paint(new CylinderGeometry(0.128, 0.121, 0.052, 8).translate(x, 1.27, 0.41), metal);
    }
  } else if (kind === "dumpster") {
    box([0, 0.51, 0], [1.68, 0.78, 1.02], "#387567");
    for (const x of [-0.74, 0.74])
      for (const z of [-0.43, 0.43])
        paint(new CylinderGeometry(0.112, 0.112, 0.11, 8).rotateZ(Math.PI / 2).translate(x, 0.111, z), metal);
    for (const side of [-1, 1]) {
      box([0, 1.01, side * 0.283], [1.81, 0.093, 0.63], metal, side * 0.21);
      for (let j = -2; j <= 2; j++) box([j * 0.31, 0.55, side * 0.514], [0.052, 0.631, 0.054], "#468676");
    }
  } else {
    beam([0, 0, 0], [0, 2.64, 0], 0.061, 0.048, metal);
    box([0, 2.438, 0.22], [2.2, 0.439, 0.071], "#164865");
    for (const side of [-1, 1]) {
      box([side * 0.68, 0.228, 0], [0.081, 0.456, 0.45], metal);
      box([side * 0.68, 0.632, -0.21], [0.062, 0.67, 0.07], metal, -0.11);
    }
    for (let i = 0; i < 4; i++) {
      box([0, 0.473, i * 0.122 - 0.15], [1.84, 0.061, 0.106], wood);
      box([0, 0.606 + i * 0.112, -0.23 - i * 0.015], [1.84, 0.089, 0.058], wood, -0.11);
    }
    beam([-1.33, 0, 0], [-1.33, 1.013, 0], 0.052, 0.05, metal);
    box([-1.33, 1.056, 0], [0.482, 0.437, 0.316], "#a8362c");
    paint(new CylinderGeometry(0.159, 0.159, 0.492, 10).rotateZ(Math.PI / 2).translate(-1.33, 1.264, 0), "#be4639");
    box([-1.33, 1.17, 0.16], [0.337, 0.055, 0.021], "#24282d");
  }
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  geometry.computeBoundingBox();
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: isTree ? 0.81 : 0.58,
    metalness: kind === "light-square" ? 0.56 : 0.02,
  });
  if (kind !== "light-square") bersalji(material);
  if ((isTree && kind !== "tree-large") || kind === "electricity-pole") material.side = DoubleSide;
  if (isTree || kind === "electricity-pole") material.onBeforeCompile = vegetation;
  if (kind === "tree-large") material.onBeforeCompile = roundCrown;
  if (kind === "traffic-light")
    material.onBeforeCompile = (s) => {
      s.uniforms.redEast = redEast;
      s.vertexShader = `uniform float redEast; varying float lit;\n${s.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    float red=abs(instanceMatrix[0].x)<.1?redEast:1.-redEast;
    lit=(uv.x==1.?red:uv.x==3.?1.-red:0.);`,
      );
      s.fragmentShader = `varying float lit;\n${s.fragmentShader}`.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
   // Warna tepu pada keamatan sederhana: ACES memutihkan lampu yang terlalu terang.
   vec3 kanta=diffuseColor.rgb/max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
   totalEmissiveRadiance+=kanta*sqrt(kanta)*.6*lit;
   diffuseColor.rgb*=.32+.68*lit;`,
      );
    };
  const box3 = geometry.boundingBox ?? new Box3();
  return { geometry, material, box: box3 };
}
