import { buka } from "./penyemak.mjs";
const { pelayar, page } = await buka(1920, 1200);
await page.goto("http://localhost:5190/alat/lihat.html");
await page.waitForFunction(() => window.sedia);
const [, , keluar, json] = process.argv;
console.log(JSON.stringify(await page.evaluate((s) => window.gambar(s.senarai, s.W, s.H, s.kol), JSON.parse(json))));
await page.locator("canvas").screenshot({ path: keluar });
await pelayar.close();
