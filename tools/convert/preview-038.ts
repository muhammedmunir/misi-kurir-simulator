import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BICYCLE_CRANK, BICYCLE_FRONT, BICYCLE_GRIP, BICYCLE_RADIUS, BICYCLE_REAR, BICYCLE_SEAT, bicyclePedal } from '../../src/components/3d/bicycle-motion';
import { buildMiniCourierRig } from '../../src/components/3d/mini-courier-rig';
import { buildBicycle } from '../../src/components/3d/bicycle-geometry';
import { RIDER_STEER_ANGLE, RIDER_STEER_PIVOT_Z, solveTwoBoneIK } from '../../src/components/3d/rider-ik';

const params = new URLSearchParams(location.search);
const file = params.get('aset');
if (!file || !/^038-preview\.[A-Za-z0-9]+$/.test(file)) throw new Error('Nyatakan direktori ekstrak aset melalui ?aset=');
const {scene: worker, animations} = await new GLTFLoader().loadAsync(`/assets-src/${file}/character-worker.glb`);
const scene = new T.Scene();
scene.background = new T.Color('#dae4e2');
const mount = new T.Group();
mount.add(worker);
scene.add(mount);
const mixer = new T.AnimationMixer(worker);
const animate = (name: string, fraction: number) => {
  mixer.stopAllAction();
  const clip = animations.find((clip) => clip.name === name);
  if (!clip) throw new Error(`Klip tiada: ${name}`);
  mixer.clipAction(clip).reset().play();
  mixer.setTime(fraction * clip.duration);
  scene.updateMatrixWorld(true);
};
const { limbs, skins, skin } = buildMiniCourierRig(worker);
animate('idle', 0);
const standing = new T.Box3().setFromObject(worker, true);
const k = 1.75 / (standing.max.y - standing.min.y);
mount.scale.setScalar(k);
scene.updateMatrixWorld(true);
const idleHeight = new T.Box3().setFromObject(worker, true).getSize(new T.Vector3()).y;

const rubber = '#242827', steel = '#606b69', green = '#28786b', cream = '#cbbd96';
const group = new T.Group();
scene.add(group);
function mesh(parent: T.Object3D, geo: T.BufferGeometry, colour: string, position: number[]) {
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({color:colour, roughness:0.85, flatShading:true}));
  m.position.set(position[0],position[1],position[2]);
  parent.add(m);
  return m;
}
function block(parent:T.Object3D, p:number[], size:number[], c:string) {
  return mesh(parent,new T.BoxGeometry(size[0],size[1],size[2]),c,p);
}
function tube(parent:T.Group, a:number[], b:number[], r:number,c:string) {
  const from = new T.Vector3().fromArray(a), to = new T.Vector3().fromArray(b);
  const delta = to.clone().sub(from);
  const m = mesh(parent,new T.CylinderGeometry(r,r,delta.length(),8),c,from.lerp(to,0.5).toArray());
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
}
function wheel(parent:T.Group, y:number,z:number,r:number,width:number) {
  mesh(parent,new T.CylinderGeometry(r,r,width,16),rubber,[0,y,z]).rotation.z=Math.PI/2;
  mesh(parent,new T.CylinderGeometry(r*0.62,r*0.62,width+0.012,12),steel,[0,y,z]).rotation.z=Math.PI/2;
}
const mode = params.get('pose') ?? 'motor';
const steer = T.MathUtils.clamp(Number(params.get('belok') ?? 0),-1,1);
const phase = Number(params.get('fasa') ?? 0);
const isBike = mode === 'basikal';
const targets: T.Vector3[] = [];
const wheels: { parent:T.Object3D; center:T.Vector3; radius:number; halfWidth:number }[] = [];
let parcelCenter: T.Vector3 | undefined;
if (isBike || mode === 'motor') {
  const pivot = isBike ? BICYCLE_FRONT : RIDER_STEER_PIVOT_Z;
  const front = new T.Group();
  front.position.z = pivot;
  front.rotation.y = -steer * RIDER_STEER_ANGLE;
  group.add(front);
  const seat = isBike ? BICYCLE_SEAT : {y:0.86,z:-0.11};
  const grip = isBike ? BICYCLE_GRIP : {x:0.33,y:1.09,z:0.32};
  const r = isBike ? BICYCLE_RADIUS : 0.30;
  const rear = isBike ? BICYCLE_REAR : -0.59;
  const frontZ = isBike ? 0 : 0.22;
  wheels.push(
    {parent:group,center:new T.Vector3(0,r,rear),radius:r,halfWidth:isBike ? 0.026 : 0.065},
    {parent:front,center:new T.Vector3(0,r,frontZ),radius:r,halfWidth:isBike ? 0.026 : 0.065},
  );
  if (isBike) {
    const parts = buildBicycle();
    const material = new T.MeshStandardMaterial({vertexColors:true, roughness:0.65});
    function part(parent:T.Object3D, geometry:T.BufferGeometry,x:number,y:number,z:number) {
      const object = new T.Mesh(geometry,material);
      parent.add(object);
      object.position.set(x,y,z);
      return object;
    }
    part(group,parts.frame,0,0,0);
    part(front,parts.fork,0,0,0);
    part(group,parts.wheel,0,r,rear);
    part(front,parts.wheel,0,r,0);
    part(group,parts.pedals,0,BICYCLE_CRANK.y,BICYCLE_CRANK.z).rotation.x=-phase*Math.PI*2;
  } else {
    wheel(group,r,rear,r,0.13);
    wheel(front,r,frontZ,r,0.13);
    block(group,[0,seat.y-0.044,seat.z],[0.29,0.088,0.32],rubber);
    tube(front,[0,r,frontZ],[0,grip.y,grip.z-pivot],0.044,steel);
    tube(front,[-grip.x,grip.y,grip.z-pivot],[grip.x,grip.y,grip.z-pivot],0.025,rubber);
    block(group,[0,0.46,-0.32],[0.25,0.34,0.55],green);
    block(group,[0,0.695,-0.24],[0.19,0.23,0.33],steel);
    block(group,[0,0.55,0.10],[0.38,0.06,0.34],steel);
    block(front,[0,0.78,0.05],[0.26,0.31,0.16],green);
    block(front,[0,0.89,0.14],[0.17,0.07,0.025],cream);
    block(group,[0,0.98,-0.61],[0.43,0.30,0.36],cream);
  }
  animate('drive',0);
  const torso = worker.getObjectByName('torso');
  if (isBike && torso) torso.rotateX(0.48);
  const hips = limbs.filter(({arm}) => !arm).map(({upper}) => upper.getWorldPosition(new T.Vector3()));
  const hip = hips[0].clone().lerp(hips[1],0.5);
  mount.position.set(-hip.x,seat.y+0.065-hip.y,seat.z-hip.z);
  scene.updateMatrixWorld(true);
  for(const {arm,side} of limbs) {
    if(arm) targets.push(front.localToWorld(new T.Vector3(side*grip.x,grip.y,grip.z-pivot)));
    else {
      const p=isBike ? bicyclePedal(side,phase*Math.PI*2) : {x:side*0.18,y:0.58,z:0.06};
      if (!isBike) block(group,[p.x,p.y-0.015,p.z],[0.11,0.03,0.10],rubber);
      targets.push(new T.Vector3(p.x+(isBike ? side*0.035 : 0),p.y+0.027,p.z));
    }
  }
} else {
  const clips: Record<string,string>={angkat:'pick-up',bawa:'holding-both',serah:'interact-right'};
  animate(clips[mode] ?? 'idle', phase);
  mount.position.y = -standing.min.y*k;
  scene.updateMatrixWorld(true);
  const lift = mode === 'angkat' ? Math.sin(Math.PI * phase)**2 : 0;
  const height = mode === 'angkat' ? 0.87 - 0.23 * lift + 0.04 * Math.sin(2 * Math.PI * phase)**2 : mode === 'serah' ? 0.93 : 0.88;
  const depth = mode === 'angkat' ? 0.49 + 0.13 * lift : mode === 'serah' ? 0.50 : 0.42;
  parcelCenter = new T.Vector3(0,height,depth);
  block(group,[0,height,depth],[0.42,0.26,0.32],'#b88b56');
  block(group,[0,height+0.131,depth],[0.43,0.004,0.07],cream);
  for (const {arm, side} of limbs) targets.push(arm ? new T.Vector3(side*0.23,height-0.11,depth-0.155) : new T.Vector3());
}
const chains = limbs.map(({upper, lower, tip},i) => {
  const start = upper.getWorldPosition(new T.Vector3());
  const joint = lower.getWorldPosition(new T.Vector3());
  const end = tip.getWorldPosition(new T.Vector3());
  return {start: start.toArray(), maxReach:start.distanceTo(joint)+joint.distanceTo(end), target:targets[i].toArray()};
});
const gaps = limbs.map(({upper, lower, tip, side, arm},i) => {
  if (!arm && mode !== 'motor' && !isBike) return null;
  const pole = arm ? new T.Vector3(side*0.70,0.8,-0.40) : new T.Vector3(side*0.24,0.85,0.75);
  solveTwoBoneIK(upper,lower,tip,targets[i],pole);
  return Number((tip.getWorldPosition(new T.Vector3()).distanceTo(targets[i])*100).toFixed(2));
});
scene.add(new T.HemisphereLight('#fffdf5','#526663',2.1));
const sun = new T.DirectionalLight('#fff3d8',2.4);
sun.position.set(3,5,4);
scene.add(sun);
block(scene,[0,-0.055,0],[12,0.10,12],'#a9b5ad');
const renderer = new T.WebGLRenderer({antialias:true});
renderer.setSize(innerWidth,innerHeight);
document.body.append(renderer.domElement);
const camera = new T.PerspectiveCamera(innerWidth < innerHeight ? 49 : 37,innerWidth/innerHeight,0.1,30);
const sideView = params.get('sisi') === '1';
camera.position.set(sideView ? 4.5 : 3.3,1.85,sideView ? 0 : 3.4);
camera.lookAt(0,1.05,0);
renderer.render(scene,camera);
const penetration = {wheelVertices:0, parcelCoreVertices:0};
for (const s of skins) {
  const count = s.geometry.attributes.position.count;
  const world = new T.Vector3();
  for (let i=0; i<count; i++) {
    s.localToWorld(s.getVertexPosition(i,world));
    if (parcelCenter && Math.abs(world.x)<0.168 && Math.abs(world.y-parcelCenter.y)<0.11 && Math.abs(world.z-parcelCenter.z)<0.14) penetration.parcelCoreVertices++;
    for (const wheel of wheels) {
      const p = wheel.parent.worldToLocal(world.clone()).sub(wheel.center);
      if (Math.abs(p.x)<wheel.halfWidth && Math.hypot(p.y,p.z)<wheel.radius) penetration.wheelVertices++;
    }
  }
}
const evidence = {mode,steer,phase,skin,chains,gaps,penetration,height: idleHeight,drawCalls:renderer.info.render.calls};
console.log(JSON.stringify(evidence));
Object.assign(window,{pose038:evidence});
