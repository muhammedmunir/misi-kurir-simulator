/**
 * Tangkap dunia permainan sebenar pada GPU sebenar dengan rupa baharu.
 * node sudut/alat/dunia.mjs [--rupa=asas] [--ke=folder] [--fps] tempat@jam ...
 * Tempat: mula, rumah, kedai, kafe, industri, jalan, tunggang, tepi, utara, kilang, atau x,z,arah
 */
import { mkdirSync } from "node:fs";
import { buka } from "./penyemak.mjs";

const pilihan = Object.fromEntries(process.argv.filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")));
const senarai = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const ke = pilihan.ke ?? ".playwright-mcp/r2";
mkdirSync(ke, { recursive: true });
const TEMPAT = {
  mula: null,
  rumah: "zone-delivery-4",
  kedai: "zone-delivery-1",
  kafe: "zone-delivery-2",
  industri: "zone-delivery-3",
  jalan: [4.9, 30, Math.PI],
  tepi: [-161, -60, -1.9],
  utara: [-60, -163, Math.PI * 0.9],
  selatan: [40, 163, 0.2],
  kilang: [215, -112, 1.2],
  gudang: [26, 6, 0.4],
  taman: [-134, -54, -2.2],
  tunggang: "tunggang",
};
const { pelayar, page, log } = await buka(1920, 1080);
const t0 = Date.now();
await page.goto(`http://localhost:5173/?rupa=${pilihan.rupa ?? "baharu"}`);
await page.getByRole("button", { name: /Permainan Baru/ }).click();
await page.getByPlaceholder("Nama kurier...").fill("Audit");
await page.getByRole("button", { name: "Mula Misi" }).click();
await page.waitForFunction(() => (window.__mks?.renderInfo()?.calls ?? 0) > 0, null, { timeout: 40000 });
await page
  .waitForFunction(() => document.documentElement.dataset.dunia === "siap", null, { timeout: 60000 })
  .catch(() => log.push("TIRAI TIDAK DIBUKA"));
console.log("sedia", ((Date.now() - t0) / 1000).toFixed(1), "s");
if (pilihan.nilai) console.log(await page.evaluate(pilihan.nilai));
const panggil = (f, ...a) => page.evaluate(([f, a]) => window.__mks[f](...a), [f, a]);
for (const s of senarai) {
  const [nama, jam = "17:45", hujan] = s.split("@");
  const [h, m] = jam.split(":").map(Number);
  await panggil("setWorldMinutes", h * 60 + m);
  const t = nama.includes(",") ? nama.split(",").map(Number) : TEMPAT[nama];
  if (t === "tunggang") await panggil("prepareVehicleRoute", "jalan");
  else if (Array.isArray(t)) await panggil("standAt", ...t);
  else if (t) await panggil("goTo", t);
  void hujan;
  await page.waitForTimeout(1500);
  const f = await page.evaluate(
    () =>
      new Promise((r) => {
        const d = [];
        let a = performance.now();
        const k = (b) => {
          d.push(b - a);
          a = b;
          if (d.length < 90) requestAnimationFrame(k);
          else {
            d.shift();
            d.sort((x, y) => x - y);
            r(
              [1000 / (d.reduce((x, y) => x + y) / d.length), d[Math.floor(d.length * 0.95)], d.at(-1)].map(
                (v) => +v.toFixed(1),
              ),
            );
          }
        };
        requestAnimationFrame(k);
      }),
  );
  console.log(s, "FPS", f[0], "p95", f[1], "maks", f[2]);
  await page.screenshot({
    path: `${ke}/${nama.replaceAll(",", "_")}-${jam.replace(":", "")}.jpg`,
    type: "jpeg",
    quality: 84,
  });
}
if (log.length) console.log([...new Set(log)].slice(0, 12).join("\n").slice(0, 5000));
await pelayar.close();
