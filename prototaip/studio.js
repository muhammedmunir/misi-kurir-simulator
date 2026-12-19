import * as T from "three";
import { buildCharacter, styles } from "./character.js";
const scene = new T.Scene();
const renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.setClearColor(0xe2e5e3);
const camera = new T.OrthographicCamera();
scene.add(new T.HemisphereLight(0xfffaff, 0xb3a394, 1.85));
for (const [x, y, z, i] of [
  [4, 5, 4, 2.15],
  [-4, 2, -3, 2.4],
]) {
  const light = new T.DirectionalLight(0xfff5e7, i);
  light.position.set(x, y, z);
  scene.add(light);
}
const v = (...p) => new T.Vector3(...p);
const q = new URLSearchParams(location.search);
const select = document.querySelector("select");
for (const [i, [name, build, haircut]] of styles.entries())
  select.add(new Option(`${name} · ${build} · ${haircut}`, i));
select.value = styles[Number(q.get("watak"))] ? String(Number(q.get("watak"))) : "0";
const id = select.selectedIndex;
const { actor, bike, objects, limbs, hip, chest, head, size, female, pose } = buildCharacter(id, true);
scene.add(actor, bike);
const count = (o) => o.geometry.index.count / 3;
const triangles = count(actor);

let mode = q.get("mode") || "rehat";
let angle = Number(q.get("angle") || 25);
select.onchange = () => {
  q.set("watak", select.value);
  q.set("angle", angle);
  q.set("mode", mode);
  location.search = q;
};
function layout() {
  const ratio = innerWidth / innerHeight;
  const riding = mode === "tunggang";
  const half = Math.max(innerHeight < 500 ? 1.48 : 1.15, (riding ? 1.04 : mode === "lari" ? 0.8 : 0.49) / ratio);
  Object.assign(camera, { left: -half * ratio, right: half * ratio, top: half, bottom: -half, near: 0.1, far: 30 });
  camera.position.set(0, 0.69, 8);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  actor.position.set(0, riding ? -0.84 : -0.91, 0);
  bike.position.copy(actor.position);
  bike.visible = riding;
  renderer.setSize(innerWidth, innerHeight);
}
layout();
window.onresize = () => {
  layout();
  restart();
};
for (const b of document.querySelectorAll("button")) {
  b.onclick = () => {
    if (b.dataset.angle) angle = Number(b.dataset.angle);
    else mode = b.textContent.toLowerCase();
    layout();
    restart();
  };
}
// Solve two links in actor space. The pole selects which way the joint bends.
function reach(root, middle, end, target, pole, orientation) {
  actor.updateMatrixWorld(true);
  const origin = actor.worldToLocal(root.getWorldPosition(v()));
  const delta = target.clone().sub(origin);
  const d = delta.length();
  const a = middle.position.length();
  const b = end.position.length();
  const along = (a * a - b * b + d * d) / (2 * d);
  const axis = delta.normalize();
  const pivot = axis
    .clone()
    .multiplyScalar(along)
    .addScaledVector(
      pole.addScaledVector(axis, -pole.dot(axis)).normalize(),
      Math.sqrt(Math.max(0, a * a - along * along)),
    );
  const parentQ = root.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(actor.quaternion);
  const first = new T.Quaternion().setFromUnitVectors(middle.position.clone().normalize(), pivot.clone().normalize());
  const second = new T.Quaternion().setFromUnitVectors(
    end.position.clone().normalize(),
    target.clone().sub(origin).sub(pivot).normalize(),
  );
  root.quaternion.copy(parentQ).multiply(first);
  middle.quaternion.copy(first.invert()).multiply(second);
  end.quaternion.copy(second.invert()).multiply(orientation);
}
function mount() {
  hip.position.set(0, 0.931 + size * 0.009 + (female ? 0 : 0.004), -0.22);
  hip.rotation.set(0, 0, 0);
  chest.rotation.set(0.196, 0, 0);
  head.rotation.set(-0.16, 0, 0);
  for (const { s, arm, elbow, wrist, thumb, fingers, tips, thigh, knee, ankle } of limbs) {
    reach(thigh, knee, ankle, v(s * 0.206, 0.403, -0.068), v(s * 0.32, 0, 1), new T.Quaternion());
    const grip = new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(v(0, s, 0), v(0, 0, -1), v(-s, 0, 0)),
    );
    reach(arm, elbow, wrist, v(s * 0.291, 1.041, 0.244), v(s * 0.35, -1, 0), grip);
    thumb.rotation.z = -s * 0.92;
    fingers.rotation.z = -s * 1.32;
    tips.rotation.z = -s * 0.79;
  }
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const output = document.querySelector("output");
let raf;
function frame(ms) {
  if (mode === "tunggang") {
    actor.rotation.y = bike.rotation.y = (angle * Math.PI) / 180;
    mount();
  } else {
    const time = q.has("t") ? Number(q.get("t")) : ms * 0.001;
    actor.rotation.y = bike.rotation.y = (angle * Math.PI) / 180;
    pose(mode, time);
  }
  renderer.render(scene, camera);
  const info = renderer.info.render;

  const label = `${triangles} △ · ${info.calls} draw call${bike.visible ? " termasuk kapcai" : ""}`;
  if (output.textContent !== label) output.textContent = label;
  if (!q.has("t") && mode !== "tunggang" && (!reduced || mode !== "rehat")) raf = requestAnimationFrame(frame);
}
function restart() {
  cancelAnimationFrame(raf);
  frame(performance.now());
}
restart();
window.addEventListener("pagehide", () => {
  cancelAnimationFrame(raf);
  actor.skeleton.dispose();
  for (const o of objects) {
    o.geometry.dispose();
    o.material.dispose();
  }
  renderer.dispose();
});
