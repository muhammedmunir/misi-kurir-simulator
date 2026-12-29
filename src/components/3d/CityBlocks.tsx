import { useLayoutEffect, useMemo, useRef } from "react";
import { CanvasTexture, type InstancedMesh, Object3D, SRGBColorSpace } from "three";
import { PlacementModels, batchPlacements } from "./PlacementModels";
import { buildingObstacles } from "./camera-collision";
import { blockPlacements, streetProps } from "./city-blocks";
import { edgePlacements } from "./edge-placements";
import { motorParkir } from "./motor-parkir";
import { neighbourhoods } from "./neighbourhood";
import { daftarPramuat } from "./pramuat";
import { RUPA_BAHARU } from "./rupa";

const placements = blockPlacements();
// Objek tanpa indeks pelutsinaran di hujung senarai berkongsi instans pokok dan papan jalan.
export const cityBatches = batchPlacements(
  [...placements, ...streetProps(), ...edgePlacements(), ...motorParkir()],
  buildingObstacles().length,
);
/** Bangunan, pokok, laluan masuk dan tanah rupa baharu dilukis oleh modulnya sendiri; indeks pelutsinaran tidak berubah. */
function withoutGround(data: typeof cityBatches): typeof cityBatches {
  const keep = data.batches.map(([model]) => !/\/(tree-|driveway-|building-)/.test(model));
  return {
    batches: data.batches.filter((_, i) => keep[i]),
    urls: data.urls.filter((_, i) => keep[i]),
    obstacles: data.obstacles.filter((_, i) => keep[i]),
  };
}
const drawn = RUPA_BAHARU ? withoutGround(cityBatches) : cityBatches;
daftarPramuat(drawn.urls);
// Lot pinggir bandar dalam rupa baharu membawa papan namanya sendiri.
const storefronts = neighbourhoods.flatMap(([x, z, kind]) =>
  !RUPA_BAHARU && (kind === "gerai" || kind === "kedai")
    ? [{ x, z, d: 6.12, rotY: 0, sign: kind === "gerai" ? "Gerai Minuman" : "Kedai Runcit" }]
    : [],
);
const signs = {
  "Kedai Runcit": [...(RUPA_BAHARU ? [] : placements), ...storefronts].filter((p) => p.sign === "Kedai Runcit"),
  "Gerai Minuman": [...placements, ...storefronts].filter((p) => p.sign === "Gerai Minuman"),
};

function ShopSigns({ text }: { text: keyof typeof signs }) {
  const isStall = text === "Gerai Minuman";
  const shops = signs[text];
  const width = isStall ? 1.7 : 3.6;
  const mesh = useRef<InstancedMesh>(null);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#243c34";
      ctx.fillRect(0, 0, 512, 112);
      ctx.fillStyle = "#f6e6bc";
      ctx.fillRect(15, 12, 482, 3);
      ctx.fillRect(15, 97, 482, 3);
      ctx.font = "bold 62px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 256, 57, 466);
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [text]);
  useLayoutEffect(() => () => texture.dispose(), [texture]);
  useLayoutEffect(() => {
    const instance = mesh.current;
    if (!instance) return;
    const dummy = new Object3D();
    shops.forEach((p, i) => {
      const face = p.d / 2 + 0.02;
      dummy.position.set(p.x + Math.sin(p.rotY) * face, isStall ? 2.04 : 2.9, p.z + Math.cos(p.rotY) * face);
      dummy.rotation.y = p.rotY;
      dummy.updateMatrix();
      instance.setMatrixAt(i, dummy.matrix);
    });
    instance.instanceMatrix.needsUpdate = true;
    instance.computeBoundingSphere();
  }, [shops, isStall]);
  return (
    <instancedMesh ref={mesh} name={text} args={[undefined, undefined, shops.length]} userData={{ noShadow: true }}>
      <planeGeometry args={[width, (width * 112) / 512]} />
      <meshBasicMaterial map={texture} />
    </instancedMesh>
  );
}

export function CityBlocks() {
  return (
    <>
      <PlacementModels data={drawn} />
      {!RUPA_BAHARU && <ShopSigns text="Kedai Runcit" />}
      <ShopSigns text="Gerai Minuman" />
    </>
  );
}
