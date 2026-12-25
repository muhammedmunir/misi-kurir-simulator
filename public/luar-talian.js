/**
 * Main luar talian (Pelan 058). Halaman sentiasa diminta daripada rangkaian dahulu, jadi versi baharu terus diterima.
 * Setiap versi mempunyai simpanan sendiri, dikenali melalui nama skrip utamanya, supaya kod dan model tidak bercampur.
 * Simpanan dipakai tanpa internet hanya selepas halaman melaporkan bahawa semua fail versi itu sudah dimuat.
 */
const UTAMA = self.registration.scope;
const LALUAN = new URL(UTAMA).pathname;
const KEADAAN = "mks-keadaan";
const TUNGGU_MS = 4000;
const SERENTAK = 6;

const simpanan = (kunci) => caches.open(`mks-${kunci}`);
const kunciHalaman = (html) => /assets\/(index-[\w-]+)\.js/.exec(html)?.[1];

let kini;
async function baca(nama) {
  const r = await (await caches.open(KEADAAN)).match(`${UTAMA}__${nama}`);
  return r ? r.text() : null;
}
async function tulis(nama, nilai) {
  if (nama === "kini") kini = nilai;
  await (await caches.open(KEADAAN)).put(`${UTAMA}__${nama}`, new Response(nilai));
}
async function kunciKini() {
  kini ??= await baca("kini");
  return kini;
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

async function bukaHalaman(req) {
  const siap = await baca("siap");
  const sandaran = siap ? await (await simpanan(siap)).match(UTAMA) : undefined;
  let sudahDijawab = false;
  const rangkaian = fetch(req).then(async (r) => {
    if (!r.ok) return r;
    const kunci = kunciHalaman(await r.clone().text());
    if (kunci && !sudahDijawab) {
      await (await simpanan(kunci)).put(UTAMA, r.clone());
      await tulis("kini", kunci);
    }
    return r;
  });
  if (!sandaran) return rangkaian;
  const r = await Promise.race([rangkaian.catch(() => null), new Promise((s) => setTimeout(s, TUNGGU_MS, null))]);
  if (r && r.status < 500) return r;
  sudahDijawab = true;
  await tulis("kini", siap);
  return sandaran;
}

/** Nama fail dalam `assets/` mengandungi cincangan. Fail lain disahkan semula supaya salinan versi lama tidak tersimpan. */
const minta = (req) =>
  fetch(req, new URL(req.url).pathname.startsWith(`${LALUAN}assets/`) ? {} : { cache: "no-cache" });

async function ambilFail(e) {
  const kunci = await kunciKini();
  if (!kunci) return fetch(e.request);
  const simpan = await simpanan(kunci);
  const ada = await simpan.match(e.request, { ignoreVary: true });
  if (ada) return ada;
  const r = await minta(e.request);
  // Storan penuh tidak boleh menghalang permainan daripada dimuat.
  if (r.status === 200) e.waitUntil(simpan.put(e.request, r.clone()).catch(() => {}));
  return r;
}

async function bukaHalamanLain(e) {
  const kunci = await kunciKini();
  const simpan = kunci && (await simpanan(kunci));
  try {
    const r = await fetch(e.request);
    if (r.ok && simpan) e.waitUntil(simpan.put(e.request, r.clone()).catch(() => {}));
    return r;
  } catch (ralat) {
    const ada = simpan && (await simpan.match(e.request, { ignoreSearch: true, ignoreVary: true }));
    if (ada) return ada;
    throw ralat;
  }
}

self.addEventListener("fetch", (e) => {
  const { method, url, mode, headers } = e.request;
  const { origin, pathname } = new URL(url);
  if (method !== "GET" || origin !== self.location.origin || !pathname.startsWith(LALUAN) || headers.has("range"))
    return;
  if (mode !== "navigate") e.respondWith(ambilFail(e));
  else if (pathname === LALUAN || pathname === `${LALUAN}index.html`) e.respondWith(bukaHalaman(e.request));
  else e.respondWith(bukaHalamanLain(e));
});

/** Halaman sudah bermain: lengkapkan fail yang dimuat sebelum pekerja ini aktif, kemudian buang versi lama. */
async function lengkapkan(kunci, alamat) {
  const simpan = await simpanan(kunci);
  if (!(await simpan.match(UTAMA))) {
    const r = await fetch(UTAMA, { cache: "no-cache" });
    // Versi baharu mungkin terbit selepas halaman ini dibuka.
    if (!r.ok || kunciHalaman(await r.clone().text()) !== kunci) return caches.delete(`mks-${kunci}`);
    await simpan.put(UTAMA, r);
  }
  const baki = [...new Set(alamat)].filter((a) => {
    const u = new URL(a);
    return u.origin === self.location.origin && u.pathname.startsWith(LALUAN) && u.pathname !== LALUAN;
  });
  const kerja = async () => {
    for (let a = baki.pop(); a; a = baki.pop()) {
      if (await simpan.match(a, { ignoreVary: true })) continue;
      const r = await minta(new Request(a));
      if (r.status === 200) await simpan.put(a, r);
    }
  };
  await Promise.all(Array.from({ length: SERENTAK }, kerja));
  await tulis("kini", kunci);
  await tulis("siap", kunci);
  for (const nama of await caches.keys())
    if (nama.startsWith("mks-") && nama !== KEADAAN && nama !== `mks-${kunci}`) await caches.delete(nama);
}

self.addEventListener("message", (e) => {
  const { jenis, kunci, alamat } = e.data ?? {};
  // Gagal di tengah jalan (internet putus, storan penuh): versi lengkap yang lama kekal, dan lawatan seterusnya mencuba lagi.
  if (jenis === "lengkap" && typeof kunci === "string" && Array.isArray(alamat))
    e.waitUntil(lengkapkan(kunci, alamat).catch(() => {}));
});
