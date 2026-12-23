// node sudut/alat/susun-ikon.mjs
// Ikon laman dan aplikasi: kotak penghantaran kuning Misi Kurir. Saiz kecil memakai huruf MK supaya masih terbaca.
import fs from "node:fs";
import sharp from "sharp";

const LATAR = "#0e1f1b";
/** Kotak 512 x 512 dilihat dari belakang: tudung, badan, jalur pemantul dan dua tali. */
const kotak = (tulisan) => `
  <path d="M112 196h288v196a24 24 0 0 1-24 24H136a24 24 0 0 1-24-24z" fill="#f5b81c"/>
  <path d="M112 196h288v22H112z" fill="#c98f0c"/>
  <path d="M120 112h272a24 24 0 0 1 24 24v44a18 18 0 0 1-18 18H114a18 18 0 0 1-18-18v-44a24 24 0 0 1 24-24z" fill="#ffcf3f"/>
  <path d="M228 176h56v38a8 8 0 0 1-8 8h-40a8 8 0 0 1-8-8z" fill="#1b1c1e"/>
  <path d="M112 356h288v24H112z" fill="#f4f6f5"/>
  ${tulisan}`;
const MK = `<path fill="#1b1c1e" transform="translate(-13 0)" d="M146 336l16-94h34l12 46 29-46h35l-16 94h-31l8-47-25 38h-20l-10-38-8 47zM278 336l16-94h33l-6 35 36-35h41l-48 44 32 50h-38l-22-37-6 5-5 32z"/>`;
const PENUH = `<g fill="#1b1c1e" font-family="Verdana, sans-serif" font-weight="900" font-style="italic" text-anchor="middle"><text x="254" y="282" font-size="58">MISI</text><text x="254" y="340" font-size="58">KURIR</text></g>`;
const svg = (isi, latar) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" ${latar} fill="${LATAR}"/>${isi}</svg>\n`;

const kecil = `<g transform="translate(256 256) scale(1.3) translate(-256 -264)">${kotak(MK)}</g>`;
fs.writeFileSync("public/favicon.svg", svg(kecil, 'rx="96"'));
for (const [nama, saiz] of [
  ["apple-touch-icon", 180],
  ["icon-192", 192],
  ["icon-512", 512],
])
  await sharp(Buffer.from(svg(`<g transform="translate(0 -8)">${kotak(PENUH)}</g>`, "")), { density: 144 })
    .resize(saiz, saiz)
    .png({ compressionLevel: 9 })
    .toFile(`public/${nama}.png`);
