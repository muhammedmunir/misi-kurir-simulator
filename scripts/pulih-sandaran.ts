/**
 * Dijalankan oleh pemilik: menyemak sandaran, atau memulihkannya ke Worker.
 *   node scripts/pulih-sandaran.ts                      senaraikan dan semak sandaran terbaharu
 *   node scripts/pulih-sandaran.ts --set <id>           pilih sandaran lain
 *   node scripts/pulih-sandaran.ts --hantar <alamat>    pulihkan ke Worker (KUNCI_PEMILIK ditanya)
 * Rekod yang masih ada pada Worker tidak ditindih.
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";
import {
  type BahagianSandaran,
  type IsiSandaran,
  type TetapanSandaran,
  bukaSandaran,
  panggilSandaran,
} from "../src/bersama/sandaran.ts";

const FAIL = process.env.FAIL_KUNCI_SANDARAN ?? join(homedir(), "misi-kurir-kunci-sandaran.json");
type Set = { set: string; jumlah: number; masa: string; saiz: number };

async function utama() {
  const { values } = parseArgs({ options: { set: { type: "string" }, hantar: { type: "string" } } });
  const { tetapan, kunciPeribadi } = JSON.parse(readFileSync(FAIL, "utf8")) as {
    tetapan: TetapanSandaran;
    kunciPeribadi: JsonWebKey;
  };
  const senarai = await panggilSandaran<Set[]>(tetapan, {}, fetch);
  for (const s of senarai) console.log(`${s.set}  ${new Date(s.masa).toLocaleString("ms-MY")}  ${s.saiz} aksara`);
  const pilihan = values.set ? senarai.find((s) => s.set === values.set) : senarai[0];
  if (!pilihan) {
    console.log(
      values.set
        ? "Sandaran dengan nombor itu tidak dijumpai."
        : "Kunci diterima, tetapi belum ada sandaran. Yang pertama dihantar selepas pelayan baharu dihidupkan.",
    );
    return;
  }

  const bahagian: BahagianSandaran[] = [];
  for (let i = 0; i < pilihan.jumlah; i++) {
    const minta = { set: pilihan.set, bahagian: i };
    const { muatan } = await panggilSandaran<{ muatan: string }>(tetapan, { minta }, fetch);
    bahagian.push({ ...minta, jumlah: pilihan.jumlah, muatan });
  }
  const { isi: semua } = await bukaSandaran(kunciPeribadi, tetapan.cap, bahagian);
  console.log(
    `Sandaran ${pilihan.set} boleh dibuka: ${semua.pemain.length} pemain, ${semua.skor.length} baris papan, ${semua.maklum.length} maklum balas, ${semua.hari.length} hari kiraan.`,
  );

  if (values.hantar) {
    const senyap = new Writable({ write: (_c, _e, siap) => siap() });
    const tanya = createInterface({ input: process.stdin, output: senyap, terminal: true });
    process.stdout.write("Kunci pemilik (tidak dipaparkan): ");
    const kunci = await tanya.question("");
    tanya.close();
    let pulih = 0;
    // Kumpulan kecil supaya satu permintaan tidak melepasi had Worker percuma.
    const kumpulan: IsiSandaran[] = [];
    for (const jenis of ["skor", "maklum", "hari", "penyokong", "pemain"] as const)
      for (let i = 0; i < semua[jenis].length; i += 40)
        kumpulan.push({ pemain: [], skor: [], maklum: [], hari: [], [jenis]: semua[jenis]?.slice(i, i + 40) });
    for (const isi of kumpulan) {
      const jawapan = await fetch(`${values.hantar.replace(/\/$/, "")}/pemilik/pulih`, {
        method: "POST",
        headers: { Authorization: `Bearer ${encodeURIComponent(kunci)}`, "Content-Type": "application/json" },
        body: JSON.stringify(isi),
      });
      if (!jawapan.ok) throw new Error(`Worker menjawab ${jawapan.status}. Selamat untuk dijalankan semula.`);
      pulih += ((await jawapan.json()) as { pemain: number }).pemain;
    }
    console.log(`\nSiap. ${pulih} rekod pemain dipulihkan; rekod yang masih ada dikekalkan.`);
  }
}

utama().catch((ralat: Error) => {
  console.error(`Gagal: ${ralat.message}`);
  process.exitCode = 1;
});
