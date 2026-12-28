/**
 * Sandaran harian berkunci. Pelayan memegang kunci awam sahaja, jadi ia boleh mengunci salinan tetapi tidak boleh
 * membukanya; kunci peribadi berada pada pemilik. Fail ini juga dimuat terus oleh skrip Node, jadi ia tidak mengimport
 * nilai melalui alias `@/`.
 */

export type IsiSandaran = {
  /** `rekod` ialah JSON `RekodPemain`. */
  pemain: { id: string; rekod: string }[];
  skor: BarisSandaran[];
  maklum: BarisSandaran[];
  hari: BarisSandaran[];
  /** Tiada dalam salinan sebelum 0.25.0. */
  penyokong?: BarisSandaran[];
};
export type BarisSandaran = Record<string, string | number | null>;
/** Satu baris dalam jadual sandaran. */
export type BahagianSandaran = { set: string; bahagian: number; jumlah: number; muatan: string };
type Dalaman = { cap: string; masa: number; isi: IsiSandaran };

export type TetapanSandaran = {
  /** Alamat asas Supabase, kunci terbitnya dan skema ruang pemilik. */
  url: string;
  kunciTerbit: string;
  ruang: string;
  /** Kod yang membenarkan pelayan menulis melalui fungsi `sandaran_api`. */
  kod: string;
  /** Hanya pelayan dan pemilik mengetahuinya; ia berada di dalam bahagian berkunci dan membuktikan asal salinan. */
  cap: string;
  kunciAwam: JsonWebKey;
};
/** `bahagian`: bilangan permintaan yang dipakai oleh sandaran terakhir. */
export type StatusSandaran = { berjaya: number | null; ralat: string | null; bahagian?: number };
/** Pelan percuma Cloudflare membenarkan 50 permintaan luar bagi setiap panggilan. */
export const BAHAGIAN_MAKS = 50;

export const HARI_SIMPAN_SANDARAN = 30;
/** Server sandaran menolak permintaan melebihi 64 KB; base64 menambah satu pertiga. */
const BAIT_SEBAHAGIAN = 44_000;
const RSA = { name: "RSA-OAEP", hash: "SHA-256" };
export const RSA_JANA = { ...RSA, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) };

function keTeks(data: Uint8Array): string {
  let s = "";
  for (let i = 0; i < data.length; i += 0x8000) s += String.fromCharCode(...data.subarray(i, i + 0x8000));
  return btoa(s);
}
function keBait(teks: string): Uint8Array<ArrayBuffer> {
  const s = atob(teks);
  const data = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) data[i] = s.charCodeAt(i);
  return data;
}

export function bacaTetapan(mentah: string | undefined): TetapanSandaran | null {
  if (!mentah) return null;
  try {
    const t = JSON.parse(mentah) as Partial<TetapanSandaran>;
    const teks = [t.url, t.kunciTerbit, t.ruang, t.kod, t.cap].every((n) => typeof n === "string" && n.length > 0);
    return teks && new URL(t.url ?? "").protocol === "https:" && t.kunciAwam?.kty === "RSA"
      ? (t as TetapanSandaran)
      : null;
  } catch {
    return null;
  }
}

const salur = async (data: Uint8Array<ArrayBuffer>, laluan: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Response(data).body?.pipeThrough(laluan)).arrayBuffer());
/** Mengikat setiap bahagian kepada set dan tempatnya, supaya bahagian daripada set lain tidak boleh diselitkan. */
const ikatan = (set: string, bahagian: number, jumlah: number) =>
  new TextEncoder().encode(`${set}:${bahagian}:${jumlah}`);

export async function kunciSandaran(
  t: Pick<TetapanSandaran, "kunciAwam" | "cap">,
  set: string,
  masa: number,
  isi: IsiSandaran,
): Promise<BahagianSandaran[]> {
  const dalaman: Dalaman = { cap: t.cap, masa, isi };
  const mampat = await salur(new TextEncoder().encode(JSON.stringify(dalaman)), new CompressionStream("gzip"));
  const awam = await crypto.subtle.importKey("jwk", t.kunciAwam, RSA, false, ["encrypt"]);
  const rahsia = crypto.getRandomValues(new Uint8Array(32));
  const aes = await crypto.subtle.importKey("raw", rahsia, "AES-GCM", false, ["encrypt"]);
  const bungkus = keTeks(new Uint8Array(await crypto.subtle.encrypt(RSA, awam, rahsia)));
  const jumlah = Math.ceil(mampat.length / BAIT_SEBAHAGIAN);
  return Promise.all(
    Array.from({ length: jumlah }, async (_, bahagian) => {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: ikatan(set, bahagian, jumlah) },
        aes,
        mampat.slice(bahagian * BAIT_SEBAHAGIAN, (bahagian + 1) * BAIT_SEBAHAGIAN),
      );
      return { set, bahagian, jumlah, muatan: ["1", bungkus, keTeks(iv), keTeks(new Uint8Array(data))].join(".") };
    }),
  );
}

/** Melontar ralat jika salinan diubah, bercampur dengan set lain, atau bukan daripada pelayan kita. */
export async function bukaSandaran(
  kunciPeribadi: JsonWebKey,
  cap: string,
  semua: BahagianSandaran[],
): Promise<{ masa: number; isi: IsiSandaran }> {
  const peribadi = await crypto.subtle.importKey("jwk", kunciPeribadi, RSA, false, ["decrypt"]);
  const cebisan = await Promise.all(
    semua.map(async ({ set, muatan }, bahagian) => {
      const [versi, bungkus, iv, data] = muatan.split(".");
      if (versi !== "1" || !bungkus || !iv || !data) throw new Error("Format sandaran tidak dikenali");
      const rahsia = await crypto.subtle.decrypt(RSA, peribadi, keBait(bungkus));
      const aes = await crypto.subtle.importKey("raw", rahsia, "AES-GCM", false, ["decrypt"]);
      const algoritma = { name: "AES-GCM", iv: keBait(iv), additionalData: ikatan(set, bahagian, semua.length) };
      return crypto.subtle.decrypt(algoritma, aes, keBait(data));
    }),
  );
  const mampat = new Uint8Array(cebisan.reduce((n, c) => n + c.byteLength, 0));
  let mula = 0;
  for (const c of cebisan) {
    mampat.set(new Uint8Array(c), mula);
    mula += c.byteLength;
  }
  const terang = await salur(mampat, new DecompressionStream("gzip"));
  const d = JSON.parse(new TextDecoder().decode(terang)) as Dalaman;
  if (d.cap !== cap) throw new Error("Sandaran ini bukan daripada pelayan permainan");
  return { masa: d.masa, isi: d.isi };
}

export async function panggilSandaran<T>(
  t: Pick<TetapanSandaran, "url" | "kunciTerbit" | "ruang" | "kod">,
  isi: { hantar?: object; minta?: object },
  ambil: typeof fetch,
): Promise<T> {
  const jawapan = await ambil(`${t.url.replace(/\/$/, "")}/rest/v1/rpc/sandaran_api`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: t.kunciTerbit, "Content-Profile": t.ruang },
    body: JSON.stringify({ kod: t.kod, ...isi }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!jawapan.ok) throw new Error(`Server sandaran menjawab ${jawapan.status}`);
  return (await jawapan.json()) as T;
}
