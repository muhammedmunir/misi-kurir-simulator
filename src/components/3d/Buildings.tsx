import { useFrame } from "@react-three/fiber";
import { Suspense, lazy, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useOccludedInstances } from "./camera-occlusion";
import { type BuildingLot, buildingLayout } from "./city-layout";
import { commercialBuildingModel } from "./kenney-building-model";
import { type MergedModel, fitMatrix, useMergedModels, windowMaterial } from "./merged-model";
import { daftarPramuat } from "./pramuat";
import { RUPA_BAHARU } from "./rupa";
import { Segera } from "./segera";
import { useStaticVisibility } from "./static-visibility";

const lotsByModel = new Map<string, (BuildingLot & { obstacle: number })[]>();
buildingLayout().forEach((lot, i) => {
  const name = commercialBuildingModel(lot.height, i);
  const lots = lotsByModel.get(name);
  const instance = { ...lot, obstacle: i };
  if (lots) lots.push(instance);
  else lotsByModel.set(name, [instance]);
});
const batches = Array.from(lotsByModel);
const obstacles = batches.map(([, lots]) => lots.map(({ obstacle }) => obstacle));
const urls = batches.map(([name]) => `/models/city-kit-commercial/${name}.glb`);
const skylineUrls = ["/models/city-kit-commercial/low-detail-building-j.glb"];
daftarPramuat(urls);
daftarPramuat(skylineUrls);

const NEAR = 78;
const FAR = 85;

// Corak piksel pelengkap membahagikan liputan antara dua LOD legap.
// Kedua-dua model mengukur jarak dari pusat lot, walaupun asalan GLB berbeza.
function useBuildingSurfaces(models: MergedModel[], mobile: boolean, distant = false) {
  const surfaces = useMemo(
    () =>
      models.map((model) => {
        const source = windowMaterial(model.material);
        if (!mobile) return source;
        const surface = source.clone();
        const center = model.box.getCenter(new THREE.Vector3());
        surface.onBeforeCompile = (shader, renderer) => {
          source.onBeforeCompile(shader, renderer);
          shader.uniforms.lotCenter = { value: center };
          shader.uniforms.distant = { value: distant };
          shader.vertexShader = `uniform vec3 lotCenter;
      varying float vDetail;
      ${shader.vertexShader}`.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
        vec2 lotXZ = (instanceMatrix * vec4(lotCenter, 1.0)).xz;
        vDetail = 1.0 - smoothstep(${NEAR}.0, ${FAR}.0, distance(cameraPosition.xz,lotXZ));`,
          );
          shader.fragmentShader = `uniform bool distant;
      varying float vDetail;
      ${shader.fragmentShader}`.replace(
            "#include <clipping_planes_fragment>",
            `#include <clipping_planes_fragment>
        float threshold = fract(52.982 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711, 0.005837))));
        if ((threshold < vDetail) == distant) discard;`,
          );
        };
        return surface;
      }),
    [models, mobile, distant],
  );
  useLayoutEffect(
    () => () => {
      if (mobile) for (const surface of surfaces) surface.dispose();
    },
    [surfaces, mobile],
  );
  return surfaces;
}

// Kekalkan indeks halangan kumpulan dekat. Kumpulan jauh hanya mengandungi
// lot yang sudah memasuki jalur peralihan.
function Skyline({ meshes }: { meshes: { current: (THREE.InstancedMesh | null)[] } }) {
  const models = useMergedModels(skylineUrls);
  const [model] = models;
  const [surface] = useBuildingSurfaces(models, true, true);
  const far = useRef<THREE.InstancedMesh>(null);
  const transforms = useMemo(
    () =>
      batches.map(([, lots]) =>
        lots.map(({ x, z, width: w, height: h, depth: d }) => fitMatrix(model.box, { x, z, w, h, d })),
      ),
    [model],
  );
  const active = useMemo(() => transforms.map((group) => group.map(() => false)), [transforms]);
  useFrame(({ camera }) => {
    const skyline = far.current;
    if (!skyline) return;
    const { x, z } = camera.position;
    let count = 0;
    let dirty = false;
    batches.forEach(([, lots], i) => {
      let near = false;
      lots.forEach((lot, j) => {
        const distanceSq = (lot.x - x) ** 2 + (lot.z - z) ** 2;
        if (distanceSq < FAR * FAR) near = true;
        const show = distanceSq > NEAR * NEAR;
        if (show !== active[i][j]) dirty = true;
        active[i][j] = show;
        if (show) {
          if (dirty) skyline.setMatrixAt(count, transforms[i][j]);
          count++;
        }
      });
      const mesh = meshes.current[i];
      if (mesh) mesh.visible = near;
    });
    if (!dirty && count === skyline.count) return;
    skyline.count = count;
    skyline.visible = count > 0;
    skyline.instanceMatrix.needsUpdate = true;
    skyline.computeBoundingSphere();
  });
  return <instancedMesh ref={far} args={[model.geometry, surface, transforms.flat().length]} />;
}

function CommercialBuildings() {
  const models = useMergedModels(urls);
  const mobile = window.matchMedia("(pointer: coarse)").matches;
  const surfaces = useBuildingSurfaces(models, mobile);
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);

  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4();
    batches.forEach(([, lots], i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      lots.forEach(({ x, z, width: w, height: h, depth: d }, j) => {
        mesh.setMatrixAt(j, fitMatrix(models[i].box, { x, z, w, h, d }, matrix));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [models]);
  useStaticVisibility(meshes, models, !mobile);
  useOccludedInstances(meshes, obstacles, models);

  return (
    <>
      {mobile && <Skyline meshes={meshes} />}
      {batches.map(([name, lots], i) => (
        <instancedMesh
          key={name}
          ref={(mesh) => {
            meshes.current[i] = mesh;
          }}
          args={[models[i].geometry, surfaces[i], lots.length]}
        />
      ))}
    </>
  );
}

const BangunanBaharu = lazy(() => import("./realistik/BangunanBaharu"));

export function Buildings() {
  if (RUPA_BAHARU)
    return (
      <Segera>
        <BangunanBaharu />
      </Segera>
    );
  return (
    <Suspense fallback={null}>
      <CommercialBuildings />
    </Suspense>
  );
}
