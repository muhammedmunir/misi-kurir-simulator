import { Suspense, useEffect, useMemo } from "react";
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from "three";
import { AlatStesen } from "./AlatStesen";
import { Buildings } from "./Buildings";
import { ChargeStationMeshes } from "./ChargeStationMeshes";
import { CityRoads } from "./CityRoads";
import { FactoryWorkers } from "./FactoryWorkers";
import { FuelStationMeshes } from "./FuelStationMeshes";
import { HosStesen } from "./HosStesen";
import { OutdoorMotion } from "./OutdoorMotion";
import { PekerjaStesen } from "./PekerjaStesen";
import { WorldEdges } from "./WorldEdges";
import { RUPA_BAHARU } from "./rupa";
import { tandaSalji } from "./salji";

function lawnTexture() {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 593;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (2 * Math.PI * x) / size;
      const v = (2 * Math.PI * y) / size;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const shade =
        188 + 13 * Math.sin(u + 2 * v) + 9 * Math.sin(3 * u - v) + 6 * Math.cos(9 * u + 4 * v) + (seed >>> 27);
      const offset = (y * size + x) * 4;
      pixels[offset] = shade * (0.96 + 0.07 * Math.sin(u + v));
      pixels[offset + 1] = shade;
      pixels[offset + 2] = shade * (0.84 + 0.06 * Math.cos(4 * u - v));
      pixels[offset + 3] = 255;
    }
  const map = new DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(32, 32);
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function WorldEnvironment() {
  const lawn = useMemo(lawnTexture, []);
  useEffect(() => () => lawn.dispose(), [lawn]);
  return (
    <group>
      {/* Ground plane */}
      {!RUPA_BAHARU && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[500, 500]} />
          <meshStandardMaterial ref={tandaSalji} map={lawn} color="#7f8b56" roughness={0.95} />
        </mesh>
      )}

      {/* Jalan, simpang dan lampu jalan Kenney (Pelan 012b) */}
      <Suspense fallback={null}>
        <CityRoads />
      </Suspense>
      <Suspense fallback={null}>
        <WorldEdges />
      </Suspense>
      <Buildings />
      <OutdoorMotion />
      <FactoryWorkers />
      <HosStesen />
      <AlatStesen />
      <PekerjaStesen />
      {!RUPA_BAHARU && <FuelStationMeshes />}
      {!RUPA_BAHARU && <ChargeStationMeshes />}
    </group>
  );
}
