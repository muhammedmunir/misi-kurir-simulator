/**
 * Dijalankan oleh pemilik: mencipta kunci sandaran, menyimpannya di komputer pemilik dan menetapkan rahsia Worker.
 *   node scripts/kunci-sandaran.ts <alamat-supabase> <kunci-terbit> <ruang>
 * Tiada rahsia dicetak. Jika fail kunci sudah ada, ia dipakai semula supaya sandaran lama masih boleh dibuka.
 */
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { RSA_JANA, type TetapanSandaran, bacaTetapan } from "../src/bersama/sandaran.ts";

const FAIL = process.env.FAIL_KUNCI_SANDARAN ?? join(homedir(), "misi-kurir-kunci-sandaran.json");
const [url, kunciTerbit, ruang] = process.argv.slice(2);
if (!existsSync(FAIL)) {
  if (!url || !kunciTerbit || !ruang) throw new Error("Beri alamat Supabase, kunci terbit dan ruang.");
  const { publicKey, privateKey } = await crypto.subtle.generateKey(RSA_JANA, true, ["encrypt", "decrypt"]);
  const rawak = () => randomBytes(32).toString("base64url");
  const tetapan: TetapanSandaran = {
    url,
    kunciTerbit,
    ruang,
    kod: rawak(),
    cap: rawak(),
    kunciAwam: await crypto.subtle.exportKey("jwk", publicKey),
  };
  const kunciPeribadi = await crypto.subtle.exportKey("jwk", privateKey);
  writeFileSync(FAIL, JSON.stringify({ tetapan, kunciPeribadi }, null, 2), { flag: "wx", mode: 0o600 });
}
const { tetapan } = JSON.parse(readFileSync(FAIL, "utf8")) as { tetapan: TetapanSandaran };
if (!bacaTetapan(JSON.stringify(tetapan))) throw new Error(`Fail kunci rosak: ${FAIL}`);
console.log(`Fail kunci: ${FAIL}`);
console.log(`Cap jari kod: ${createHash("sha256").update(tetapan.kod).digest("hex")}`);
if (!process.env.TANPA_WORKER) {
  const hasil = spawnSync(
    process.execPath,
    ["node_modules/wrangler/bin/wrangler.js", "secret", "put", "TETAPAN_SANDARAN", "--config", "server/wrangler.jsonc"],
    { cwd: join(import.meta.dirname, ".."), input: JSON.stringify(tetapan), stdio: ["pipe", "inherit", "inherit"] },
  );
  if (hasil.status !== 0) throw new Error("Rahsia Worker belum ditetapkan. Jalankan arahan ini sekali lagi.");
}
console.log("Siap. Salin fail kunci itu ke USB atau tempat selamat lain. Tanpanya, sandaran tidak boleh dibuka.");
