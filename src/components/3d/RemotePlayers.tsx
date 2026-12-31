import { isLookCode } from "@/data/courier-look";
import { teksIsyarat } from "@/lib/isyarat";
import { useOnline } from "@/lib/online-client";
import { type VisibleRemote, remoteColor, remoteTracks, remoteView } from "@/lib/online-remotes";
import { kataSembang } from "@/lib/sembang";
import { isKodTopi } from "@/online/gaya-topi";
import { REMOTE_KINDS, type RemoteKind } from "@/online/presence";
import { MAX_FULL, MAX_LABELS, pickLod } from "@/online/remote-lod";
import { sampleTrack } from "@/online/remote-track";
import { useFrame } from "@react-three/fiber";
import { type RefObject, Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { CharacterGLB, type Clip } from "./CharacterGLB";
import { buildBicycle } from "./bicycle-geometry";
import { bicyclePedal, bicycleSetFor } from "./bicycle-motion";
import { trafficModel } from "./car-geometry";
import { RIDER_STEER_PIVOT_Z } from "./rider-ik";
import { RUPA_BAHARU } from "./rupa";
import { buildScooter } from "./scooter-geometry";
import { surfaceLift } from "./surface-lift";
import { type Point, glass, loft, merge, oval, trim, tube, tyre } from "./vehicle-parts";

import { playerState } from "./player/world-state";

function model(kind: RemoteKind) {
  if (kind === "kaki") return new THREE.BufferGeometry();
  if (kind !== "basikal" && kind !== "motor") {
    const car = trafficModel(
      kind === "lori" ? "car-kit/delivery-flat" : kind === "van" ? "car-kit/delivery" : "car-kit/sedan",
      1,
    );
    car.material.dispose();
    car.geometry.deleteAttribute("motion");
    return car.geometry;
  }
  // Pose jauh berhelmet dan kenderaan berkongsi kelompok. Rangkaian hanya memberi jenis, arah dan laju.
  const cycle = kind === "basikal";
  const set = bicycleSetFor(false);
  const parts: THREE.BufferGeometry[] = [];
  if (cycle) {
    const bike = buildBicycle(set);
    parts.push(
      bike.frame,
      bike.fork.translate(0, 0, set.front),
      bike.pedals.translate(0, set.crank.y, set.crank.z),
      bike.wheel.clone().translate(0, set.radius, set.front),
      bike.wheel.translate(0, set.radius, set.rear),
    );
  } else {
    const bike = buildScooter("#2d706a", false, 0.05, false, "gen-2-matic");
    for (const g of [bike.chassis, bike.steering]) g.deleteAttribute("coating");
    parts.push(bike.chassis, bike.steering.translate(0, 0, RIDER_STEER_PIVOT_Z));
  }
  const shirt = "#255788";
  const z = cycle ? -0.23 : -0.13;
  const lean = cycle ? 0.25 : 0.12;
  parts.push(
    loft(shirt, [
      [0.86, 0.14, z - 0.11, z + 0.1],
      [1.05, 0.15, z - 0.09, z + 0.16],
      [1.31, 0.204, z + lean - 0.13, z + lean + 0.13],
      [1.4, 0.11, z + lean - 0.09, z + lean + 0.09],
    ]),
    oval(trim, 0.16, 0.103, 0.136).translate(0, 0.91, z),
    tube([0, 1.36, z + lean], [0, 1.54, z + lean + 0.04], 0.067, "#ab7052"),
    oval(tyre, 0.124, 0.148, 0.139).translate(0, 1.56, z + lean + 0.06),
    oval(glass, 0.121, 0.064, 0.078).translate(0, 1.58, z + lean + 0.143),
  );
  for (const side of [-1, 1]) {
    const pedal = cycle ? bicyclePedal(side, 0, set) : { x: 0.222 * side, y: 0.29, z: 0.065 };
    const knee: Point = [side * 0.218, 0.69, z + 0.338];
    const ankle: Point = [pedal.x, pedal.y + 0.083, pedal.z - 0.055];
    const elbow: Point = [side * 0.257, 1.1, z + lean + 0.066];
    const hand: Point = [side * 0.28, 1.04, cycle ? 0.36 : 0.2];
    parts.push(
      tube([side * 0.16, 1.34, z + lean], elbow, 0.064, shirt),
      tube(elbow, hand, 0.045, shirt),
      oval(trim, 0.05, 0.055, 0.064).translate(...hand),
      tube([side * 0.093, 0.92, z], knee, 0.087, trim),
      tube(knee, ankle, 0.059, trim),
      oval(tyre, 0.062, 0.062, 0.138).translate(pedal.x, pedal.y + 0.061, pedal.z),
    );
  }
  return merge(parts);
}

const KenderaanJauh = lazy(() => import("./realistik/KenderaanJauh"));
type Courier = Pick<VisibleRemote, "id" | "look" | "vk"> & { topi?: string };

const slots = Array.from({ length: MAX_FULL }, (_, i) => i);
const labelSlots = Array.from({ length: MAX_LABELS }, (_, i) => i);
const markerCapacity = 8;

type LabelBox = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

function placeLabels(
  candidates: ({ x: number; y: number; opacity: number } | undefined)[],
  elements: (HTMLSpanElement | null)[],
  width: number,
  height: number,
) {
  const occupied: LabelBox[] = [];
  if (candidates.some(Boolean)) {
    for (const hud of document.querySelectorAll(
      ".online-room-bar, .online-room-board:not([hidden]), .hud-top__status, .hud-top__actions, .nav-hud, .minimap, .sembang",
    )) {
      occupied.push(hud.getBoundingClientRect());
    }
  }
  const origin = elements.find(Boolean)?.offsetParent?.getBoundingClientRect();
  const left = origin?.left ?? 0;
  const top = origin?.top ?? 0;
  const spots = candidates.map((pose, slot) => {
    const el = elements[slot];
    if (!el || !pose) return null;
    const belon = el.querySelector<HTMLElement>(".online-player-kata");
    const naik = belon ? belon.offsetHeight + 8 : 0;
    const halfW = Math.max(el.offsetWidth, belon?.offsetWidth ?? 0) / 2;
    const halfH = el.offsetHeight / 2;
    const xs = THREE.MathUtils.clamp(pose.x, halfW + 4, width - halfW - 4);
    const ys = THREE.MathUtils.clamp(pose.y, halfH + naik + 4, height - halfH - 4);
    for (const [x, y] of [
      [xs, ys],
      [xs, ys + halfH * 2 + 4],
      [xs, ys - halfH * 2 - 4],
      [xs, height / 2],
      [xs, height - halfH - 4],
    ]) {
      if (y - halfH - naik < 0 || y + halfH > height) continue;
      const box = {
        left: left + x - halfW,
        right: left + x + halfW,
        top: top + y - halfH - naik,
        bottom: top + y + halfH,
      };
      if (
        occupied.some(
          (b) => box.left < b.right + 2 && box.right > b.left - 2 && box.top < b.bottom + 2 && box.bottom > b.top - 2,
        )
      )
        continue;
      occupied.push(box);
      return { x, y, opacity: pose.opacity };
    }
    return null;
  });
  for (const [slot, el] of elements.entries()) {
    if (!el) continue;
    const spot = spots[slot];
    el.style.visibility = spot ? "inherit" : "hidden";
    if (spot) {
      el.style.transform = `translate(${spot.x}px, ${spot.y}px) translate(-50%, -50%)`;
      el.style.opacity = String(spot.opacity);
    }
  }
}

export type RemoteLabel = { name: string; grade: string; kata?: string } | undefined;
export function RemotePlayers({
  labels,
  onNames,
}: {
  labels: RefObject<(HTMLSpanElement | null)[]>;
  onNames: (names: RemoteLabel[]) => void;
}) {
  const [couriers, setCouriers] = useState<(Courier | undefined)[]>([]);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const motions = useRef<{ s: number; opacity: number }[]>([]);
  const slotOf = useRef(new Map<string, number>());
  // Fungsi prop yang stabil: identiti sama antara render supaya useMemo dalam
  // CharacterGLB tidak membina semula model apabila induk render semula.
  const slotFns = useRef(
    slots.map((slot) => ({
      getOpacity: () => motions.current[slot]?.opacity ?? 1,
      getSpeed: () => motions.current[slot]?.s ?? 0,
      pickClip: (): { clip: Clip } => {
        const speed = motions.current[slot]?.s ?? 0;
        return { clip: speed < 0.2 ? "idle" : speed < 4 ? "walk" : "run" };
      },
    })),
  );
  const bodies = useRef<(THREE.Mesh | null)[]>([]);
  const markers = useRef<THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>(null);
  const lastNames = useRef<RemoteLabel[]>([]);
  const assets = useMemo(() => {
    const models = new Map(REMOTE_KINDS.map((kind) => [kind, model(kind)]));
    const marker = new THREE.OctahedronGeometry(0.62);
    const alpha = new THREE.InstancedBufferAttribute(new Float32Array(markerCapacity), 1);
    marker.setAttribute("markerAlpha", alpha);
    return { models, marker, alpha, dummy: new THREE.Object3D(), point: new THREE.Vector3(), color: new THREE.Color() };
  }, []);
  useEffect(
    () => () => {
      for (const geometry of assets.models.values()) geometry.dispose();
      assets.marker.dispose();
    },
    [assets],
  );

  useFrame(({ camera, size }) => {
    const now = performance.now();
    const sampled = Array.from(remoteTracks, ([id, track]) => ({ id, pose: sampleTrack(track, now) }));
    const poses = sampled.flatMap(({ id, pose }) => (pose ? [{ id, ...pose }] : []));
    const lod = pickLod(playerState.getPosition(), poses);
    // Slot melekat pada id selagi pemain masih "penuh", dalam dua fasa: pemain
    // yang kekal dahulu menerima semula slot mereka, kemudian barulah pemain baharu
    // menerima slot kosong. Pemain lebih dekat tidak merampas slot watak yang
    // sudah dibina, jadi model GLB tidak dibina semula apabila pemain saling
    // mendahului.
    const assigned = new Map<string, number>();
    const taken = new Set<number>();
    for (const id of lod.full) {
      const prev = slotOf.current.get(id);
      if (prev !== undefined && !taken.has(prev)) {
        taken.add(prev);
        assigned.set(id, prev);
      }
    }
    for (const id of lod.full) {
      if (assigned.has(id)) continue;
      const slot = slots.find((s) => !taken.has(s));
      if (slot === undefined) break;
      taken.add(slot);
      assigned.set(id, slot);
    }
    slotOf.current = assigned;
    const { players, grades } = useOnline.getState();
    const view: VisibleRemote[] = [];
    const names: RemoteLabel[] = labelSlots.map(() => undefined);
    const nextCouriers = slots.map<Courier | undefined>(() => undefined);
    for (const group of groups.current) if (group) group.visible = false;
    const candidates: Parameters<typeof placeLabels>[0] = Array(MAX_LABELS).fill(undefined);
    for (const body of bodies.current) if (body) body.visible = false;
    const mesh = markers.current;
    let markerCount = 0;
    let fading = false;

    for (const pose of poses) {
      const full = lod.full.indexOf(pose.id);
      if (full < 0 && !lod.markers.includes(pose.id)) continue;
      const player = players.find(({ id }) => id === pose.id);
      if (!player?.name) continue;
      const { name, lv } = player;
      const look = isLookCode(player.look) ? player.look : undefined;
      const topi = isKodTopi(player.topi) ? player.topi : undefined;
      const label = lod.labels.indexOf(pose.id);
      const { id, x, z, h, vk, opacity } = pose;
      const color = remoteColor(id);
      view.push({ id, name, x, z, h, vk, opacity, look, lod: full >= 0 ? "penuh" : "penanda", label: label >= 0 });
      const slot = assigned.get(pose.id);

      if (slot !== undefined && (vk === "kaki" || RUPA_BAHARU)) {
        nextCouriers[slot] = { id, look, vk, topi };
        motions.current[slot] = { s: Math.abs(pose.s), opacity };
        const group = groups.current[slot];
        const shown = couriers[slot];
        if (group && shown?.id === id && shown.look === look && shown.vk === vk) {
          group.position.set(x, surfaceLift(x, z), z);
          group.rotation.y = h;
          group.visible = true;
        }
      }
      const body = slot !== undefined ? bodies.current[slot] : null;
      if (body && body.material instanceof THREE.MeshStandardMaterial) {
        body.visible = vk !== "kaki" && !RUPA_BAHARU;
        body.geometry = assets.models.get(vk) ?? body.geometry;
        body.position.set(x, surfaceLift(x, z), z);
        body.rotation.y = h;

        body.material.opacity = opacity;
        body.material.transparent = opacity < 1;
      } else if (mesh && markerCount < markerCapacity) {
        assets.dummy.position.set(x, 1.5, z);
        assets.dummy.updateMatrix();
        mesh.setMatrixAt(markerCount, assets.dummy.matrix);
        mesh.setColorAt(markerCount, assets.color.set(color));
        assets.alpha.setX(markerCount++, opacity);
        fading ||= opacity < 1;
      }
      if (label >= 0) {
        names[label] = {
          name,
          grade: lv ? `Lv.${lv}` : (grades?.[id] ?? "Kurier Pelatih"),
          kata: kataSembang(id) ?? teksIsyarat(id),
        };
        const p = assets.point.set(x, vk === "lori" || vk === "van" ? 2.65 : 1.9, z).project(camera);
        // Titik di belakang kamera diunjurkan terbalik ke hadapan.
        if (p.z <= 1)
          candidates[label] = { x: (p.x * 0.5 + 0.5) * size.width, y: (0.5 - p.y * 0.5) * size.height, opacity };
      }
    }
    // Pemain yang hilang seketika (jeda rangkaian, halaman tersekat, melepasi jejari) menyimpan wataknya yang tersembunyi
    // selagi slotnya tidak diperlukan, jadi model tidak dibina semula apabila mereka muncul lagi.
    for (const slot of slots) {
      const old = couriers[slot];
      if (nextCouriers[slot] || !old || assigned.has(old.id) || !players.some(({ id }) => id === old.id)) continue;
      nextCouriers[slot] = old;
      assigned.set(old.id, slot);
    }
    if (
      nextCouriers.some((next, i) => {
        const old = couriers[i];
        return next?.id !== old?.id || next?.look !== old?.look || next?.vk !== old?.vk || next?.topi !== old?.topi;
      })
    ) {
      setCouriers(nextCouriers);
    }
    placeLabels(candidates, labels.current, size.width, size.height);
    if (mesh) {
      mesh.count = markerCount;
      mesh.material.transparent = fading;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      assets.alpha.needsUpdate = true;
    }
    remoteView.current = view;
    if (
      names.some((item, i) => {
        const lalu = lastNames.current[i];
        return item?.name !== lalu?.name || item?.grade !== lalu?.grade || item?.kata !== lalu?.kata;
      })
    ) {
      lastNames.current = names;
      onNames(names);
    }
  });

  return (
    <>
      {slots.map((slot) => (
        <mesh
          key={slot}
          ref={(mesh) => {
            bodies.current[slot] = mesh;
          }}
          visible={false}
          userData={{ noShadow: true }}
        >
          <meshStandardMaterial vertexColors roughness={0.57} />
        </mesh>
      ))}
      {couriers.map(
        (courier, slot) =>
          courier && (
            <group
              key={`${courier.id}-${courier.vk}`}
              name={`pemain-${courier.id}`}
              ref={(group) => {
                groups.current[slot] = group;
              }}
              userData={{ noShadow: true }}
              visible={false}
            >
              <Suspense fallback={null}>
                {courier.vk !== "kaki" ? (
                  <KenderaanJauh
                    kind={courier.vk}
                    look={courier.look}
                    topi={courier.topi}
                    getOpacity={slotFns.current[slot].getOpacity}
                    getSpeed={slotFns.current[slot].getSpeed}
                  />
                ) : (
                  <CharacterGLB
                    model="courier"
                    look={courier.look}
                    noShadow
                    getOpacity={slotFns.current[slot].getOpacity}
                    pickClip={slotFns.current[slot].pickClip}
                  />
                )}
              </Suspense>
            </group>
          ),
      )}
      <instancedMesh
        ref={markers}
        args={[assets.marker, undefined, markerCapacity]}
        count={0}
        frustumCulled={false}
        userData={{ noShadow: true }}
      >
        <meshBasicMaterial
          onBeforeCompile={(shader) => {
            shader.vertexShader =
              `attribute float markerAlpha; varying float vMarkerAlpha;\n${shader.vertexShader}`.replace(
                "#include <begin_vertex>",
                "#include <begin_vertex>\nvMarkerAlpha = markerAlpha;",
              );
            shader.fragmentShader = `varying float vMarkerAlpha;\n${shader.fragmentShader}`.replace(
              "#include <alphatest_fragment>",
              "diffuseColor.a *= vMarkerAlpha;\n#include <alphatest_fragment>",
            );
          }}
        />
      </instancedMesh>
    </>
  );
}
