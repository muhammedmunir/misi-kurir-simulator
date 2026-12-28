import { expect, test } from "@playwright/test";

const base = "/misi-kurir-simulator/";

// Ujian ini hanya menyasarkan vite preview, bukan pelayan Vite dev pada port yang sama.
test("preview Pages: hantar parsel dan pulihkan baki melalui Teruskan", async ({ page, isMobile }) => {
  const response = await page.request.get(base);
  test.skip(
    !(await response.text()).includes(`${base}assets/`),
    "Jalankan vite preview dengan base Pages pada port 5180",
  );
  test.setTimeout(180_000);
  // Kekalkan input desktop dan laluan penuh, tetapi kurangkan kerja raster SwiftShader.
  if (!isMobile) await page.setViewportSize({ width: 640, height: 360 });

  // Destinasi dan jenis penerima stabil tanpa mengubah stor permainan atau simpanan.
  await page.addInitScript(() => {
    // Nilai hampir tetap: nilai yang sama tepat memberi setiap bahan three.js ID yang sama, lalu bahannya tertukar.
    let n = 0;
    Math.random = () => {
      n = (n + 1) % 1e6;
      return 0.05 + n * 1e-9;
    };
    // Rekod pusat penanda yang benar-benar dilukis, sebelum ditindih oleh anak panah pemain.
    const arc = CanvasRenderingContext2D.prototype.arc;
    CanvasRenderingContext2D.prototype.arc = function (...args: Parameters<typeof arc>) {
      arc.apply(this, args);
      if (this.canvas.classList.contains("minimap__canvas") && this.fillStyle === "#22c55e" && args[2] === 5) {
        this.canvas.dataset.warehouseX = String(args[0]);
        this.canvas.dataset.warehouseY = String(args[1]);
      }
    };
  });
  const assets: string[] = [];
  page.on("response", (r) => {
    if (r.ok() && new URL(r.url()).pathname.startsWith(`${base}models/`)) assets.push(r.url());
  });
  await page.goto(`${base}?fps=1`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  const minimap = page.locator(".minimap__canvas");
  const stick = page.locator(".touch-stick");
  const balance = page.locator(".hud-top__balance span").first();
  await expect(minimap).toBeVisible({ timeout: 30_000 });
  const before = await balance.innerText();
  await expect.poll(() => assets.some((url) => url.endsWith(".glb")), { timeout: 30_000 }).toBe(true);
  expect(await page.evaluate(() => "__mks" in window)).toBe(false);
  await expect(page.getByText(/^\d+ FPS$/)).toHaveCount(0);

  // Arah kamera kekal apabila bergerak sepanjang satu paksi. Kedudukan diukur daripada penanda gudang pada minimap.
  const position = () =>
    minimap.evaluate((canvas: HTMLCanvasElement) => {
      const x = Number(canvas.dataset.warehouseX);
      const y = Number(canvas.dataset.warehouseY);
      const n = canvas.clientWidth;
      if (!Number.isFinite(x) || !Number.isFinite(y) || n === 0 || getComputedStyle(canvas).visibility !== "visible") {
        return null;
      }
      return { x: 20 + (x - n / 2) * (180 / n), z: 20 + (y - n / 2) * (180 / n) };
    });
  const cdp = isMobile ? await page.context().newCDPSession(page) : null;
  const move = async (axis: "x" | "z", target: number) => {
    await expect.poll(async () => (await position()) !== null).toBe(true);
    const start = await position();
    if (!start) throw new Error("Penanda gudang tidak kelihatan");
    const sign = Math.sign(target - start[axis]);
    if (Math.abs(target - start[axis]) <= 1.2) return;
    const key = axis === "x" ? (sign > 0 ? "KeyA" : "KeyD") : sign > 0 ? "KeyW" : "KeyS";
    if (cdp) {
      const box = await stick.boundingBox();
      if (!box) throw new Error("Kayu bedik tidak kelihatan");
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x - (axis === "x" ? sign * 60 : 0), y: y - (axis === "z" ? sign * 60 : 0) }],
      });
    } else {
      await page.keyboard.down(key);
    }
    try {
      await expect
        .poll(
          async () => {
            const p = await position();
            return p === null ? Number.POSITIVE_INFINITY : sign * (target - p[axis]);
          },
          {
            message: `Laluan ${axis}=${target} dari ${JSON.stringify(start)}: baki jarak dalam meter`,
            timeout: 40_000,
            intervals: [80],
          },
        )
        .toBeLessThanOrEqual(1.2);
    } finally {
      if (cdp) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      else await page.keyboard.up(key);
    }
  };
  const act = async (label: string) => {
    if (isMobile) await page.getByRole("button", { name: label, exact: true }).tap();
    else await page.keyboard.press("KeyE");
  };

  await move("x", 20);
  await move("z", 20);
  await act("BUKA GUDANG");
  const row = page.locator(".wh-row").filter({ hasText: "Kedai Runcit Mak Minah" }).first();
  await row.getByRole("button", { name: "Imbas" }).click();
  await row.getByRole("button", { name: "Muat", exact: true }).click();
  await page.getByRole("button", { name: "Bertolak (1 parsel)" }).click();

  // Keluar melalui pintu hadapan, guna jalan x=40, kemudian dekati alamat dari jalan z=40.
  await move("z", 0);
  await move("x", 40);
  await move("z", 40);
  await move("x", 60);
  await move("z", 29);
  await act("SERAH PARSEL");
  const panel = page.getByRole("dialog", { name: "Panel Serah Terima" });
  await expect(panel).toContainText("Kedai Runcit Mak Minah");
  const cod = await panel.getByText(/^COD RM/).textContent();
  const note = await panel.getByText(/Pelanggan bayar/).textContent();
  const amount = (text: string | null) => Number(text?.match(/RM\s*(\d+(?:\.\d+)?)/)?.[1]);
  await panel.getByRole("button", { name: `Baki ${(amount(note) - amount(cod)).toFixed(2)}` }).click();
  await panel.getByRole("button", { name: "Ambil bukti" }).click();
  await panel.getByRole("button", { name: "Serahkan parsel" }).click();
  await expect(page.getByText(/Diserahkan kepada/)).toBeVisible();
  await expect(balance).not.toHaveText(before);
  const earned = await balance.innerText();

  await page.reload();
  await page.getByRole("button", { name: /Teruskan/ }).click();
  await expect(balance).toHaveText(earned);
  await expect(page.getByText(/Seterusnya: Kedai Runcit Mak Minah/)).toHaveCount(0);
});
