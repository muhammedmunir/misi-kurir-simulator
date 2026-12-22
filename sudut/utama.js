import * as THREE from "three";
import { tetapAnisotropi } from "./bahan.js";
import { buatBarang, buatWap } from "./barang.js";
import { pasangCahaya, pasangKabus } from "./cahaya.js";
import { buatHidup } from "./hidup.js";
import { buatJalan } from "./jalan.js";
import { buatKedai } from "./kedai.js";
import { buatMotor } from "./kenderaan.js";
import { buatBukit, buatTiang } from "./latar.js";
import { buatPasca } from "./pasca.js";
import { HALANGAN, buatPemain } from "./pemain.js";
import { angin, buatBunga, buatPokok, buatRumput } from "./tumbuhan.js";
import { Watak } from "./watak.js";

pasangKabus();
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.7;
document.body.append(renderer.domElement);
tetapAnisotropi(renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 1000);
camera.position.set(1.6, 2.1, 11);
camera.lookAt(-0.4, 1.9, -8);

await pasangCahaya(scene, renderer);
const jalan = buatJalan(scene);
const kedai = buatKedai(scene);
buatBukit(scene);
buatTiang(scene, kedai.B);
buatPokok(scene, renderer);
jalan.tanpaPantulan.push(buatRumput(scene));
buatBunga(scene);
const [, hidup, motor, kurir] = await Promise.all([
  buatBarang(scene, kedai),
  buatHidup(scene),
  buatMotor(scene),
  Watak.muat("Male_Adult_17", "male", scene),
]);
const wap = buatWap(scene);
const pemain = buatPemain({ scene, camera, kanvas: renderer.domElement, watak: kurir, motor });
const pasca = buatPasca(renderer, scene, camera);

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  pasca.ubahSaiz(innerWidth, innerHeight);
});

const petunjuk = document.querySelector("#petunjuk");
const jam = new THREE.Clock();
let masa = 0;
function langkah(dt) {
  masa += dt;
  angin.masa.value = masa;
  hidup.kemas(dt, masa, pemain.pos);
  pemain.kemas(dt, masa, [...HALANGAN, ...hidup.halangan], window.sudut.kameraBebas);
  wap(masa);
}
function bingkai() {
  if (!window.sudut.beku) langkah(Math.min(jam.getDelta(), 0.05));
  const teks = pemain.petunjuk();
  petunjuk.hidden = !teks;
  if (teks) petunjuk.lastElementChild.textContent = teks;
  jalan.kemas(renderer, camera, masa);
  pasca.lukis(masa);
}
window.sudut = { THREE, scene, camera, renderer, pasca, pemain, motor, kurir, langkah, bingkai };
// Susun semua shader secara selari supaya pelayar tidak tersekat pada bingkai pertama
// Sasaran render menentukan varian shader, jadi guna penimbal komposer dan bukan kanvas
renderer.setRenderTarget(pasca.komposer.renderTarget1);
await renderer.compileAsync(scene, camera);
renderer.setRenderTarget(null);
renderer.setAnimationLoop(bingkai);
document.body.classList.add("sedia");
window.sudut.sedia = true;
