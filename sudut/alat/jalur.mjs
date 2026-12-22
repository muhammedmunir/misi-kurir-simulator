// node sudut/alat/jalur.mjs <keluar.jpg> <lajur> <bil> <selang s> "<sedia js>" "<setiap bingkai js>" "<kamera js>"
// Jalur bingkai untuk menilai animasi. s = window.sudut, i = nombor bingkai, V = Vector3.
import { writeFileSync } from "node:fs";
import { buka } from "./penyemak.mjs";
const [, , keluar, lajur, bil, selang, sedia, setiap, kamera] = process.argv;
const { pelayar, page } = await buka(560, 460);
await page.goto("http://localhost:5190/");
await page.waitForFunction(() => window.sudut?.sedia, null, { timeout: 45000 });
await page.waitForTimeout(800);
const data = await page.evaluate(
  ([lajur, bil, selang, sedia, setiap, kamera]) => {
    const s = window.sudut;
    s.renderer.setAnimationLoop(null);
    s.beku = 1;
    s.kameraBebas = true;
    const V = (x, y, z) => new s.THREE.Vector3(x, y, z);
    const F = (k) => new Function("s", "i", "V", k);
    const c = document.createElement("canvas");
    const [w, h] = [560, 460];
    c.width = w * lajur;
    c.height = h * Math.ceil(bil / lajur);
    const x = c.getContext("2d");
    F(sedia)(s, 0, V);
    for (let i = 0; i < bil; i++) {
      F(setiap)(s, i, V);
      for (let k = 0; k < 6; k++) s.langkah(selang / 6);
      F(kamera)(s, i, V);
      s.bingkai();
      x.drawImage(s.renderer.domElement, (i % lajur) * w, Math.floor(i / lajur) * h, w, h);
    }
    return c.toDataURL("image/jpeg", 0.88);
  },
  [+lajur, +bil, +selang, sedia, setiap, kamera],
);
writeFileSync(keluar, Buffer.from(data.split(",")[1], "base64"));
await pelayar.close();
