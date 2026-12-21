import { isLookCode } from "@/data/courier-look";
import { useOnline } from "@/lib/online-client";
import { type VisibleRemote, remoteColor, remoteTracks, remoteView } from "@/lib/online-remotes";
import { REMOTE_KINDS, type RemoteKind } from "@/online/presence";
import { MAX_FULL, MAX_LABELS, pickLod } from "@/online/remote-lod";
import { sampleTrack } from "@/online/remote-track";
import { useFrame } from "@react-three/fiber";
import { type RefObject, Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CharacterGLB, type Clip } from "./CharacterGLB";
import { useCharacterSet } from "./character-style";
import { playerState } from "./player/world-state";

function model(kind: RemoteKind) {
  const parts: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    parts.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  };
  if (kind === "kaki") {
    box(0.46, 0.64, 0.28, 0, 1.05, 0);
    box(0.29, 0.3, 0.29, 0, 1.55, 0);
    for (const side of [-1, 1]) {
      box(0.16, 0.68, 0.19, side * 0.13, 0.34, 0);
      box(0.13, 0.55, 0.16, side * 0.29, 1, 0);
    }
  } else if (kind === "basikal" || kind === "motor") {
    for (const z of [-0.65, 0.65]) {
      parts.push(new THREE.CylinderGeometry(0.31, 0.31, 0.12, 8).rotateZ(Math.PI / 2).translate(0, 0.31, z));
    }
    box(kind === "motor" ? 0.48 : 0.16, 0.29, 1.28, 0, 0.58, 0);
    box(0.39, 0.53, 0.3, 0, 0.99, 0.07);
    box(0.28, 0.29, 0.28, 0, 1.4, 0.07);
    box(0.61, 0.1, 0.13, 0, 0.95, -0.5);
  } else {
    const w = kind === "lori" ? 2.3 : 1.8;
    const d = kind === "kereta" ? 3.6 : kind === "van" ? 4.3 : 5.4;
    box(w, 0.63, d, 0, 0.63, 0);
    box(w * 0.86, kind === "kereta" ? 0.51 : 1.1, d * 0.46, 0, kind === "kereta" ? 1.13 : 1.48, -d * 0.15);
    if (kind !== "kereta") box(w * 0.96, 1.3, d * 0.49, 0, 1.6, d * 0.24);
    for (const x of [-w * 0.42, w * 0.42])
      for (const z of [-d * 0.32, d * 0.32]) {
        parts.push(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 8).rotateZ(Math.PI / 2).translate(x, 0.34, z));
      }
  }
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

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
    for (const hud of document.querySelectorAll(".online-room-bar, .online-room-board:not([hidden]), .nav-hud")) {
      occupied.push(hud.getBoundingClientRect());
    }
  }
  const origin = elements.find(Boolean)?.offsetParent?.getBoundingClientRect();
  const left = origin?.left ?? 0;
  const top = origin?.top ?? 0;
  const spots = candidates.map((pose, slot) => {
    const el = elements[slot];
    if (!el || !pose) return null;
    const halfW = el.offsetWidth / 2;
    const halfH = el.offsetHeight / 2;
    const xs = THREE.MathUtils.clamp(pose.x, halfW + 4, width - halfW - 4);
    const ys = THREE.MathUtils.clamp(pose.y, halfH + 4, height - halfH - 4);
    for (const [x, y] of [
      [xs, ys],
      [xs, ys + halfH * 2 + 4],
      [xs, ys - halfH * 2 - 4],
      [xs, height / 2],
      [xs, height - halfH - 4],
    ]) {
      if (y - halfH < 0 || y + halfH > height) continue;
      const box = { left: left + x - halfW, right: left + x + halfW, top: top + y - halfH, bottom: top + y + halfH };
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
    el.style.visibility = spot ? "visible" : "hidden";
    if (spot) {
      el.style.transform = `translate(${spot.x}px, ${spot.y}px) translate(-50%, -50%)`;
      el.style.opacity = String(spot.opacity);
    }
  }
}

export type RemoteLabel = { name: string; grade: string } | undefined;
export function RemotePlayers({
  labels,
  onNames,
}: {
  labels: RefObject<(HTMLSpanElement | null)[]>;
  onNames: (names: RemoteLabel[]) => void;
}) {
  const supportsLook = useCharacterSet((s) => s.id === "mini" || s.id === "realistik");
  const [couriers, setCouriers] = useState<(Pick<VisibleRemote, "id" | "look"> | undefined)[]>([]);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const motions = useRef<{ s: number; opacity: number }[]>([]);
  const slotOf = useRef(new Map<string, number>());
  // Fungsi prop yang stabil: identiti sama antara render supaya useMemo dalam
  // CharacterGLB tidak membina semula model apabila induk render semula.
  const slotFns = useRef(
    slots.map((slot) => ({
      getOpacity: () => motions.current[slot]?.opacity ?? 1,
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
    const players = useOnline.getState().players;
    const view: VisibleRemote[] = [];
    const names: RemoteLabel[] = labelSlots.map(() => undefined);
    const nextCouriers = slots.map<Pick<VisibleRemote, "id" | "look"> | undefined>(() => undefined);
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
      const { name } = player;
      const look = isLookCode(player.look) ? player.look : undefined;
      const label = lod.labels.indexOf(pose.id);
      const { id, x, z, h, vk, opacity } = pose;
      const color = remoteColor(id);
      view.push({ id, name, x, z, vk, opacity, look, lod: full >= 0 ? "penuh" : "penanda", label: label >= 0 });
      const slot = assigned.get(pose.id);
      let hasCourier = false;
      if (supportsLook && slot !== undefined && vk === "kaki") {
        nextCouriers[slot] = { id, look };
        motions.current[slot] = { s: Math.abs(pose.s), opacity };
        const group = groups.current[slot];
        if (group && couriers[slot]?.id === id && couriers[slot]?.look === look) {
          group.position.set(x, 0, z);
          group.rotation.y = h;
          group.visible = true;
          hasCourier = group.children.some((child) => child.visible);
        }
      }
      const body = slot !== undefined ? bodies.current[slot] : null;
      if (body && body.material instanceof THREE.MeshStandardMaterial) {
        body.visible = !hasCourier;
        body.geometry = assets.models.get(vk) ?? body.geometry;
        body.position.set(x, 0, z);
        body.rotation.y = h;
        body.material.color.set(color);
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
        names[label] = { name, grade: useOnline.getState().grades?.[id] ?? "Kurier Pelatih" };
        const p = assets.point.set(x, vk === "lori" || vk === "van" ? 2.65 : 1.9, z).project(camera);
        candidates[label] = { x: (p.x * 0.5 + 0.5) * size.width, y: (0.5 - p.y * 0.5) * size.height, opacity };
      }
    }
    if (nextCouriers.some((next, i) => next?.id !== couriers[i]?.id || next?.look !== couriers[i]?.look)) {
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
      names.some((item, i) => item?.name !== lastNames.current[i]?.name || item?.grade !== lastNames.current[i]?.grade)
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
          <meshStandardMaterial roughness={0.88} />
        </mesh>
      ))}
      {couriers.map(
        (courier, slot) =>
          courier && (
            <group
              key={courier.id}
              name={`pemain-${courier.id}`}
              ref={(group) => {
                groups.current[slot] = group;
              }}
              userData={{ noShadow: true }}
              visible={false}
            >
              <Suspense fallback={null}>
                <CharacterGLB
                  model="courier"
                  look={courier.look}
                  noShadow
                  getOpacity={slotFns.current[slot].getOpacity}
                  pickClip={slotFns.current[slot].pickClip}
                />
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
