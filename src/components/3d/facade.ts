import { ALAMAT_TUTUP, BUKA } from "@/world/waktu-kerja";
import {
  Box3,
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  MeshStandardMaterial,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { bakeShade, grainNormals } from "./finishes";
import { commercialBuildingSize, suburbanBuildingSize } from "./kenney-building-size";
import type { MergedModel } from "./merged-model";
import { bersalji } from "./salji";
import { breeze, gust } from "./streetscape";

const plaster = "#efe0c4";
const timber = "#724431";
const iron = "#30414a";
const white = "#f9f3df";
const brick = "#b56547";
const tile = "#99452f";
const pane = "#456678";
const night = { value: 0 };
const hour = { value: 0 };
export function facadeNight(on: boolean, minutes = 0) {
  hour.value = minutes / 60;
  night.value = Number(on);
}

// Penanda permukaan 1 plaster, 2 bata, 3 genting, 4 kaca, 5 keluli beralun, 6 kaca kedai yang berpintu gulung.
function facadeShader(s: Parameters<MeshStandardMaterial["onBeforeCompile"]>[0]) {
  s.uniforms.facadeNight = night;
  s.uniforms.hour = hour;
  s.uniforms.breeze = breeze;
  s.uniforms.gust = gust;
  const vars = "varying vec3 localWall, room; varying float finishId, lotHue;\n";
  s.vertexShader =
    vars +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
 localWall=position;
 vNormalMapUv=vec2(dot(position.xz,abs(normal.x)>.5?vec2(0.,1.):vec2(1.,0.)),position.y+abs(normal.y)*position.z)*1.13;
 finishId=uv.x;
 float bay=floor(uv.y*.5);
 room=vec3((uv.x-4.)*4.,uv.y-2.*bay,bay);
 lotHue=fract(dot(instanceMatrix[3].xz,vec2(.2871,.4197)));`,
    );
  s.fragmentShader = s.fragmentShader
    .replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
  roughnessFactor=surfaceId==4.?.17:surfaceId==6.?mix(.17,.55,tutup):surfaceId==5.?.46:surfaceId==3.?.68:.87;`,
    )
    .replace(
      "#include <metalnessmap_fragment>",
      `#include <metalnessmap_fragment>
  metalnessFactor=surfaceId==5.?.61:0.;`,
    );
  s.fragmentShader = `${vars}uniform float facadeNight,hour,breeze,gust;\n${s.fragmentShader.replace(
    "#include <color_fragment>",
    `#include <color_fragment>
 // Bundarkan interpolasi perspektif sebelum membandingkan ID bahan.
 float surfaceId=floor(finishId+.5);
 vec2 p=vec2(localWall.x+localWall.z,localWall.y);
 vec2 pixel=fwidth(p);
 float wear=fract(52.982*fract(dot(floor(p*46.),vec2(.06711,.005837))));
 // Kedai menurunkan pintu gulung pada waktu alamat berhenti menerima parsel.
 float tutup=step(${ALAMAT_TUTUP / 60}.,hour)+step(hour,${BUKA / 60 - 0.01});
 if(surfaceId==1.){
 diffuseColor.rgb*=mix(vec3(.46,.79,.88),vec3(1.,.81,.66),lotHue);
 diffuseColor.rgb*=.98+.04*wear-.115*exp(-.92*p.y)*(1.+.36*sin(7.*p.x));
 }else if(surfaceId==2.){
 vec2 brick=fract(p*vec2(3.7,9.)+vec2(.5*floor(p.y*9.),0.));
 float seam=step(min(brick.x*2.,brick.y),.085)*(1.-smoothstep(.02,.10,pixel.y));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.47,.39),seam);
 }else if(surfaceId==3.){
 diffuseColor.rgb*=mix(vec3(.32,.65,.94),vec3(1.,.88,.74),smoothstep(.2,.43,lotHue));
 diffuseColor.rgb*=.84+.13*cos(32.*p.x)-.19*step(.87,fract(p.y*7.));
 }else if(surfaceId==4.){
 if(room.z>.5){
 float seed=fract(room.z*.618034+lotHue);
 float light=step(.55,fract(room.z*.371+lotHue+floor((hour+seed)*.5)*.13));
 float edge=abs(room.x-.5+.025*gust*sin(breeze+room.y*3.+seed*6.)*(1.-room.y));
 float blind=step(.33,seed)*step(seed,.69)*step(.17+.61*fract(seed*9.),room.y);
 float curtain=step(.69,seed)*step(.09+.28*fract(seed*7.),edge);
 float panel=step(seed,.17)*step(.5,room.x);
 float detail=1.-smoothstep(.02,.09,pixel.y);
 vec3 fabric=vec3(.54,.46,.34)*(.87+.13*detail*cos(room.x*78.));
 diffuseColor.rgb=mix(diffuseColor.rgb,fabric,curtain);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.37,.42,.42)*(.86+.14*detail*cos(room.y*67.)),blind);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.19,.21),panel);
 totalEmissiveRadiance+=mix(vec3(.69,.37,.13),vec3(.46,.49,.41),seed)*facadeNight*light*(1.-.82*max(panel,max(blind,curtain)));
 }else{
 float curtain=.5+.5*sin(localWall.x*15.+.46*gust*sin(breeze+p.y+lotHue*7.));
 diffuseColor.rgb*=.78+.28*fract(p.y*.67)+curtain*.16;
 totalEmissiveRadiance+=vec3(.58,.31,.115)*facadeNight*step(.51,fract(lotHue+floor(p.y/3.)*.34+floor((hour+lotHue)*.5)*.17));
 }
 }else if(surfaceId==5.) diffuseColor.rgb*=.87+.13*cos(32.*p.x);
 else if(surfaceId==6.){
 float bilah=mix(.9,.82+.18*cos(p.y*56.),1.-smoothstep(.02,.07,pixel.y));
 diffuseColor.rgb=mix(diffuseColor.rgb*(.9+.1*sin(localWall.x*15.)),vec3(.36,.4,.41)*bilah,tutup);
 totalEmissiveRadiance+=vec3(.58,.31,.115)*facadeNight*(1.-tutup);
 }
 `,
  )}`;
}

export function facade(model: string): MergedModel {
  const house = model.startsWith("building-type");
  const { w: lotWidth, h, d } = house ? suburbanBuildingSize(model) : commercialBuildingSize(model);
  const variant = model === "building-type-r" ? 1 : model.charCodeAt(model.length - 1) % 3;
  const w = lotWidth - variant * 0.24;
  const bungalow = model === "building-type-m";
  const floors = house ? (bungalow ? 1 : 2) : Math.max(2, Math.min(8, Math.round(h / (variant === 2 ? 3.95 : 3.35))));
  const eaves = house ? h - 1.72 : h - 0.55;
  const level = eaves / floors;
  const front = d / 2;
  const face = front - 1.66;
  const wall = w / 2 - 0.36;
  const parts: BufferGeometry[] = [];
  let bay = 0;
  function add(geo: BufferGeometry, x: number, y: number, z: number, hex: string, id = 0) {
    const c = new Color(hex);
    const room = id === 4 && !house && floors >= 3;
    if (room) {
      bay++;
      c.set(["#486b78", "#385362", "#658085", "#476078", "#3b6166"][bay % 5]);
    }
    const n = geo.attributes.position.count;
    const rgb = new BufferAttribute(new Float32Array(n * 3), 3);
    for (let i = 0; i < n; i++) {
      rgb.setXYZ(i, c.r, c.g, c.b);
      const uv = geo.attributes.uv;
      // Pecahan ID kaca menyimpan U. Setiap bilik menggunakan dua unit V
      // supaya nombor bilik tetap sama sepanjang permukaan.
      if (room) uv.setXY(i, id + uv.getX(i) * 0.25, 2 * bay + uv.getY(i));
      else uv.setX(i, id);
    }
    geo.setAttribute("color", rgb);
    parts.push(geo.translate(x, y, z));
  }
  function box(x: number, y: number, z: number, a: number, b: number, c: number, tint: string, id = 0, angle = 0) {
    add(new BoxGeometry(a, b, c).rotateX(angle), x, y, z, tint, id);
  }
  function column(x: number, z: number, height: number, r: number) {
    add(new CylinderGeometry(r * 0.85, r, height, 8), x, height / 2, z, white);
    box(x, 0.33, z, r * 2.45, 0.66, r * 2.45, brick, 2);
    box(x, height - 0.14, z, r * 2.51, 0.28, r * 2.51, white);
  }
  function roof(y: number, depth: number, width: number, rise: number, z: number) {
    if (y === eaves) {
      for (const side of [-1, 1]) {
        const end = new CylinderGeometry(1, 1, 0.14, 3, 1, false, 0).rotateZ(Math.PI / 2);
        // Prisma segi tiga menutup dinding hujung bumbung.
        end.rotateX(-Math.PI / 2).scale(1, rise / 1.5, (depth - 0.63) / 1.732);
        add(end, side * (wall - 0.08), y + rise / 3, z, plaster, 1);
      }
    }
    const pitch = Math.atan2(rise, depth / 2);
    for (const side of [-1, 1]) {
      box(
        0,
        y + rise / 2,
        z + (side * depth) / 4,
        width,
        0.135,
        Math.hypot(depth / 2, rise) + 0.08,
        tile,
        3,
        side * pitch,
      );
      box(0, y - 0.09, z + (side * depth) / 2, width, 0.19, 0.16, iron);
    }
    add(new CylinderGeometry(0.125, 0.125, width, 8).rotateZ(Math.PI / 2), 0, y + rise, z, tile, 3);
  }
  function windowBay(x: number, y: number, z: number, width: number, grill: boolean) {
    box(x, y, z, width + 0.18, 1.64, 0.15, white);
    box(x, y, z + 0.074, width, 1.48, 0.08, pane, 4);
    box(x, y - 0.81, z + 0.06, width + 0.33, 0.105, 0.37, white);
    box(x, y + 0.82, z + 0.1, width + 0.31, 0.105, 0.44, iron);
    box(x, y + 0.32, z + 0.128, width, 0.05, 0.04, iron);
    for (let i = -1; i <= 1; i++) box(x + width * 0.47 * i, y, z + 0.138, 0.055, 1.5, 0.05, iron);
    if (grill) for (const i of [-3, -1, 1, 3]) box(x + i * width * 0.112, y - 0.21, z + 0.15, 0.025, 1.05, 0.02, iron);
  }
  const back = -front + 0.4;
  box(0, eaves / 2, (face + back) / 2, 2 * wall, eaves, face - back, plaster, 1);
  box(0, 0.32, (face + back) / 2, 2 * wall + 0.09, 0.64, face - back + 0.1, brick, 2);
  for (let i = 0; i < floors; i++) {
    const base = i * level;
    for (const sign of [-1, 1]) {
      box(sign * wall, base + level * 0.53, (face + back) * 0.5, 0.15, 1.42, (face - back) * 0.68, pane, 4);
      box(sign * wall, base + level * 0.53 + 0.79, (face + back) * 0.5, 0.48, 0.155, (face - back) * 0.73, white);
      for (let j = -1; j <= 1; j++)
        box(
          sign * (wall + 0.073),
          base + level * 0.53,
          (face + back) * 0.5 + j * (face - back) * 0.21,
          0.047,
          1.44,
          0.069,
          iron,
        );
    }
    if (i > 0) {
      const z = house ? face : front - 0.36;
      if (!house) box(0, base + level / 2, (face + z) / 2, 2 * wall, level, z - face + 0.01, plaster, 1);
      for (const side of [-1, 1]) windowBay(side * wall * 0.487, base + level * 0.5, z, wall * 0.71, false);
      box(0, base, z, w - 0.32, 0.19, 0.48, white);
      box(0, base + level * 0.52, back, wall * 1.51, 1.5, 0.08, pane, 4);
      box(0, base + level * 0.52, back - 0.056, 0.15, 1.5, 0.06, white);
    }
  }
  if (house) {
    // Tebar layar anjung menghadap jalan, bersilang dengan rabung utama.
    const gableWidth = wall * (bungalow ? 0.95 : variant === 0 ? 1.04 : 0.71);
    const center = bungalow ? 0 : wall * (variant === 0 ? 0.38 : -0.45);
    const rise = gableWidth * 0.41;
    const base = eaves + 0.06;
    const slope = Math.atan2(rise, gableWidth / 2);
    const end = new CylinderGeometry(1, 1, 0.16, 3).rotateX(-Math.PI / 2);
    end.scale(gableWidth / 1.732, rise / 1.5, 1);
    add(end, center, base + rise / 3, front - 0.44, white);
    for (const side of [-1, 1]) {
      const panel = new BoxGeometry(Math.hypot(rise, gableWidth / 2) + 0.19, 0.155, 2.67).rotateZ(-side * slope);
      add(panel, center + side * gableWidth * 0.25, base + rise / 2, front - 1.55, tile, 3);
    }
    for (let i = -3; i <= 3; i++)
      box(
        center + i * gableWidth * 0.088,
        base + rise * 0.24,
        front - 0.345,
        0.067,
        rise * (0.4 - 0.076 * Math.abs(i)),
        0.054,
        timber,
      );
    if (!bungalow && variant !== 1) {
      const y = level + 0.19;
      box(center, y, face + 0.56, gableWidth, 0.17, 1.38, white);
      for (const h of [0.25, 0.99]) box(center, y + h, face + 1.19, gableWidth, 0.086, 0.092, timber);
      for (let i = -5; i <= 5; i++)
        box(center + i * gableWidth * 0.097, y + 0.555, face + 1.19, 0.061, 0.885, 0.066, iron);
    }
    roof(eaves, d - 0.74, w, 1.59, 0);
    const porch = variant === 0 ? w * 0.67 : w - 0.4;
    if (variant === 1) {
      box(0, 2.69, front - 1.14, porch, 0.18, 2.06, white);
      box(0, 2.83, front - 0.16, porch, 0.15, 0.12, iron);
    } else roof(2.67, 2.15, porch, bungalow ? 0.72 : 0.44, front - 1.21);
    for (const side of [-1, 1]) {
      windowBay(side * wall * 0.592, 1.54, face, wall * 0.52, true);
      column(side * (porch / 2 - 0.36), front - 0.63, 2.65, 0.13);
      box(side * (wall + 0.08), eaves * 0.5, back + 0.18, 0.112, eaves, 0.112, iron);
      box(side * wall * 0.67, 0.34, front - 0.098, wall * 0.615, 0.68, 0.17, plaster, 1);
      box(side * wall * 0.67, 1.03, front - 0.098, wall * 0.615, 0.084, 0.17, iron);
      // Pintu pagar gelongsor sentiasa terbuka di belakang tembok, supaya penghuni boleh keluar masuk.
      for (let i = 0; i < 7; i++)
        box(side * wall * (0.392 + i * 0.047), 0.7, front - 0.232, wall * 0.028, 1.06, 0.07, timber);
      for (const y of [0.32, 1.02]) box(side * wall * 0.53, y, front - 0.29, wall * 0.36, 0.084, 0.064, iron);
      box(side * wall * 0.35, 0.67, front - 0.135, 0.22, 1.34, 0.25, white);
    }
    box(0, 1.16, face, 1.36, 2.32, 0.16, iron);
    box(0, 1.11, face + 0.086, 1.17, 2.21, 0.11, timber);
    for (const x of [-0.26, 0.26])
      for (const y of [0.68, 1.67]) box(x, y, face + 0.153, 0.422, 0.868, 0.055, "#9d6241");
    box(0.423, 1.03, face + 0.19, 0.054, 0.29, 0.093, white);
    box(0, 0.09, front - 0.87, w - 0.7, 0.18, 1.56, white);
  } else {
    for (const side of [-1, 1]) {
      column(side * (wall - 0.1), front - 0.26, level, 0.175);
      box(side * wall * 0.486, 1.217, face, wall * 0.944, 2.434, 0.12, "#78878a", 5);
      for (let j = -3; j <= 3; j++)
        box(side * wall * 0.486 + j * wall * 0.119, 1.217, face + 0.09, 0.047, 2.434, 0.07, iron);
    }
    // Pilaster, parapet bertingkat dan birai kaki lima.
    for (const side of [-1, 1]) {
      box(side * (wall - 0.104), level + (eaves - level) / 2, front - 0.155, 0.26, eaves - level, 0.285, white);
      box(side * wall * 0.52, eaves + 0.4, front - 0.19, wall * 0.91, 0.34, 0.33, white);
    }
    if (floors <= 3 && variant !== 0) {
      const crest = new CylinderGeometry(1, 1, 0.28, 14).rotateX(Math.PI / 2).scale(w * 0.238, 0.73, 1);
      add(crest, 0, eaves + 0.32, front - 0.156, "#36706b");
      box(0, eaves + 0.55, front - 0.01, w * 0.31, 0.105, 0.058, white);
      for (const side of [-1, 1]) {
        const x = side * wall * 0.5;
        for (let i = -3; i <= 3; i++) box(x + i * wall * 0.109, level + 0.52, front - 0.044, 0.039, 0.82, 0.046, iron);
        box(x, level + 0.934, front - 0.05, wall * 0.8, 0.075, 0.07, iron);
      }
    } else {
      box(-w * 0.15, eaves + 0.81, 0, w * 0.48, 1.11, d * 0.62, iron);
      box(-w * 0.15, eaves + 1.44, 0, w * 0.51, 0.17, d * 0.65, white);
      for (const side of [-1, 1]) box(side * (wall - 0.25), eaves * 0.61, back, 0.49, eaves * 0.81, 0.46, white);
    }
    box(0, 2.88, front - 0.129, w - 0.23, 0.79, 0.216, "#316568");
    box(0, 2.46, front - 0.15, w, 0.106, 0.3, white);
    box(0, eaves + 0.14, 0, w - 0.36, 0.61, d - 0.32, plaster, 1);
    box(0, eaves + 0.48, 0, w, 0.14, d, iron);
    box(0, 0.081, front - 0.86, w, 0.162, 1.72, white);
  }
  // Pintu dan tingkap servis menghadap lorong belakang pada aras tanah.
  box(-wall * 0.48, 1.12, back, 1.18, 2.24, 0.15, iron);
  box(-wall * 0.48, 1.08, back - 0.084, 1.02, 2.12, 0.054, timber);
  box(-wall * 0.48 + 0.39, 1.04, back - 0.13, 0.052, 0.23, 0.05, white);
  box(wall * 0.38, 1.59, back, wall * 0.74, 1.08, 0.13, pane, 4);
  box(wall * 0.38, 1.59, back - 0.077, 0.054, 1.12, 0.064, white);
  box(wall * 0.38, 2.21, back - 0.073, wall * 0.81, 0.088, 0.35, white);
  if (!house) {
    // Bangunan tinggi ialah flat dan pejabat; lobinya kekal terbuka dan berlampu.
    const kaca = floors <= 3 ? 6 : 4;
    box(0, 1.15, face + 0.15, 1.62, 2.31, 0.12, iron);
    for (const side of [-1, 1]) {
      box(side * 0.39, 1.2, face + 0.22, 0.718, 2.03, 0.034, pane, kaca);
      box(side * 0.09, 1.11, face + 0.27, 0.037, 0.41, 0.062, white);
      box(side * wall * 0.59, 1.04, face + 0.136, wall * 0.72, 0.09, 0.05, white);
      box(side * wall * 0.59, 1.58, face + 0.14, wall * 0.72, 0.98, 0.046, pane, kaca);
    }
  }
  const acX = wall * 0.69;
  const acY = house ? eaves - 0.52 : level + 0.43;
  const acZ = house ? face + 0.19 : front - 0.2;
  box(acX, acY, acZ, 0.876, 0.546, 0.3, "#dcded8");
  add(new CylinderGeometry(0.218, 0.218, 0.045, 12).rotateX(Math.PI / 2), acX - 0.099, acY, acZ + 0.16, iron);
  for (let i = -2; i <= 2; i++) box(acX - 0.101, acY + i * 0.068, acZ + 0.19, 0.401, 0.023, 0.018, white);
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  bakeShade(geometry);
  geometry.computeBoundingBox();
  const material = bersalji(new MeshStandardMaterial({ vertexColors: true, normalMap: grainNormals, roughness: 0.87 }));
  material.onBeforeCompile = facadeShader;
  if (!geometry.boundingBox) throw new Error(model);
  // Hanya isipadu plaster legap, tanpa anjung atau cucur atap.
  const solidCore = new Box3(new Vector3(-wall, 0, back), new Vector3(wall, eaves, face));
  return { material, geometry, box: geometry.boundingBox, solidCore };
}
