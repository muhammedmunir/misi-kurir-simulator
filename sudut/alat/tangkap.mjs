// node sudut/alat/tangkap.mjs <folder> <awalan> [nama=x,y,z>x,y,z | nama=@kod js ...]
// Kod "@" dijalankan dengan s = window.sudut; kamera permainan dikekalkan.
import { mkdirSync } from "node:fs";
import { buka } from "./penyemak.mjs";
const [, , folder, awalan, ...arg] = process.argv;
mkdirSync(folder, { recursive: true });
const { pelayar, page } = await buka();
await page.goto("http://localhost:5190/");
await page.waitForFunction(() => window.sudut?.sedia, null, { timeout: 45000 });
await page.waitForTimeout(1500);
for (const a of arg) {
  const [nama, v] = [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)];
  await page.evaluate((v) => {
    const s = window.sudut;
    if (v[0] === "@") return new Function("s", v.slice(1))(s);
    const [p, l] = v.split(">").map((q) => q.split(",").map(Number));
    s.kameraBebas = true;
    s.camera.position.set(...p);
    s.camera.lookAt(...l);
  }, v);
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${folder}/${awalan}-${nama}.jpg`, type: "jpeg", quality: 90 });
}
const ukuran = await page.evaluate(async () => {
  const { renderer } = window.sudut;
  let n = 0;
  const t0 = performance.now();
  await new Promise((r) => {
    const f = () => {
      n++;
      if (performance.now() - t0 < 2500) requestAnimationFrame(f);
      else r();
    };
    f();
  });
  return { fps: +((n * 1000) / (performance.now() - t0)).toFixed(1), tekstur: renderer.info.memory.textures };
});
console.log(JSON.stringify(ukuran));
await pelayar.close();
