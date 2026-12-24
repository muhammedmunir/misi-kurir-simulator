import { hashSecret } from "@/online/protocol";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { type StorGoogle, sambungGoogle } from "./akaun-google";
import { type KunciGoogle, akaunDaripadaToken, kunciGoogle } from "./google";
import { PemainKekal } from "./pemain-kekal";

const KLIEN = "123.apps.googleusercontent.com";
const NOW = 1_800_000_000_000;
const b64 = (v: ArrayBuffer | string) => Buffer.from(v as string).toString("base64url");
let kunci: CryptoKeyPair;
let penyerang: CryptoKeyPair;
let jwk: KunciGoogle;

beforeAll(async () => {
  const buat = () =>
    crypto.subtle.generateKey(
      { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
      true,
      ["sign", "verify"],
    ) as Promise<CryptoKeyPair>;
  [kunci, penyerang] = await Promise.all([buat(), buat()]);
  jwk = { ...((await crypto.subtle.exportKey("jwk", kunci.publicKey)) as JsonWebKey), kid: "k1" };
});

const asas = {
  iss: "https://accounts.google.com",
  aud: KLIEN,
  exp: NOW / 1000 + 3600,
  sub: "110169484474386276334",
  nonce: "n",
  email: "a@contoh.test",
};
async function token(isi: object = {}, kepala: object = {}, penanda = kunci) {
  const badan = `${b64(JSON.stringify({ alg: "RS256", kid: "k1", ...kepala }))}.${b64(JSON.stringify({ ...asas, ...isi }))}`;
  const t = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", penanda.privateKey, new TextEncoder().encode(badan));
  return `${badan}.${b64(t)}`;
}
const sahkan = (t: unknown, klien = KLIEN) =>
  akaunDaripadaToken(t, { klien, nonce: "n", now: NOW }, async (kid) => (kid === "k1" ? jwk : undefined));

describe("token Google", () => {
  it("memberi hash akaun tanpa e-mel", async () => {
    expect(await sahkan(await token())).toBe(await hashSecret(`google:${asas.sub}`));
  });
  it.each([
    ["laman lain", { aud: "lain" }, {}],
    ["pengeluar lain", { iss: "https://jahat.test" }, {}],
    ["tamat tempoh", { exp: NOW / 1000 - 61 }, {}],
    ["tanpa tempoh", { exp: undefined }, {}],
    ["peranti lain", { nonce: "x" }, {}],
    ["tanpa nonce", { nonce: undefined }, {}],
    ["sub pelik", { sub: "../x" }, {}],
    ["alg none", {}, { alg: "none" }],
    ["alg HS256", {}, { alg: "HS256" }],
    ["kid tidak dikenali", {}, { kid: "k2" }],
  ])("menolak %s", async (_nama, isi, kepala) => expect(await sahkan(await token(isi, kepala))).toBeNull());

  it("menolak tandatangan palsu, isi yang diubah dan bentuk rosak", async () => {
    expect(await sahkan(await token({}, {}, penyerang))).toBeNull();
    const [kepala, , t] = (await token()).split(".");
    expect(await sahkan(`${kepala}.${b64(JSON.stringify({ ...asas, sub: "1" }))}.${t}`)).toBeNull();
    for (const rosak of [undefined, 7, "", "a.b", "a.b.c", `${kepala}..`, "x".repeat(5000)])
      expect(await sahkan(rosak)).toBeNull();
    expect(await sahkan(await token(), "")).toBeNull();
  });

  it("menyimpan kunci Google dan mengambil semula apabila kunci bertukar", async () => {
    let jam = 0;
    let kid = "a";
    const ambil = vi.fn(async () =>
      Response.json({ keys: [{ kid }] }, { headers: { "Cache-Control": "max-age=1000" } }),
    );
    const cari = kunciGoogle(ambil, () => jam);
    expect((await cari("a"))?.kid).toBe("a");
    await cari("a");
    expect(await cari("rekaan")).toBeUndefined();
    expect(ambil).toHaveBeenCalledTimes(1);
    kid = "b";
    jam = 61_000;
    expect((await cari("b"))?.kid).toBe("b");
    jam += 1_000_001;
    await cari("b");
    expect(ambil).toHaveBeenCalledTimes(3);
  });
});

describe("sambung akaun", () => {
  const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  const rahsia = (n: number) => String(n).repeat(32);

  function dunia() {
    const rekod = new Map<string, PemainKekal>();
    const google = new Map<string, string>();
    const r = (x: string) => {
      const ada = rekod.get(x) ?? new PemainKekal(undefined, () => {});
      rekod.set(x, ada);
      return ada;
    };
    const stor: StorGoogle = {
      buka: async (x, h) => r(x).buka(h),
      pemilik: async (a) => google.get(a) ?? null,
      async paut(a, x) {
        if (!r(x).tetapkanGoogle(a)) return false;
        google.set(a, x);
        return true;
      },
      keadaan: async (x, h) => ({ status: r(x).keadaan(h), profil: r(x).profil() }),
      tambahPeranti: async (x, h) => r(x).tambahPeranti(h),
      async padam(x, h) {
        const hasil = r(x).padam(h);
        if (hasil?.google) google.delete(hasil.google);
        return hasil !== null;
      },
    };
    const masuk = (n: number, akaun: string | null, lain: object = {}) =>
      sambungGoogle(
        stor,
        JSON.stringify({ token: "t", playerId: id(n), secret: rahsia(n), ...lain }),
        async () => akaun,
      );
    const main = async (n: number) => {
      const h = await hashSecret(rahsia(n));
      r(id(n)).buka(h);
      r(id(n)).kredit({ resit: `r${n}`, money: n * 10, xp: 5 });
    };
    return { r, google, masuk, main, hash: (n: number) => hashSecret(rahsia(n)) };
  }

  it("memautkan kemajuan, dan kedua-dua peranti boleh membukanya", async () => {
    const d = dunia();
    await d.main(1);
    expect(await d.masuk(1, "g")).toEqual({ status: 200, isi: { hasil: "dipaut" } });
    expect(await d.masuk(2, "g")).toEqual({ status: 200, isi: { hasil: "masuk", playerId: id(1) } });
    for (const n of [1, 2]) expect(d.r(id(1)).buka(await d.hash(n))?.delivered).toBe(1);
    expect(d.r(id(1)).buka(await d.hash(3))).toBeNull();
  });

  it("log masuk semula dengan akaun Google lain tidak memindahkan pautan", async () => {
    const d = dunia();
    await d.main(1);
    await d.masuk(1, "g");
    expect(await d.masuk(1, "lain")).toEqual({ status: 422, isi: { code: "akaun-lain" } });
    expect([...d.google]).toEqual([["g", id(1)]]);
    expect((await d.masuk(1, "g")).status).toBe(200);
  });

  it("bertanya sebelum membuang kemajuan peranti, kemudian membuangnya", async () => {
    const d = dunia();
    await d.main(1);
    await d.main(2);
    await d.masuk(1, "g");
    const tanya = await d.masuk(2, "g");
    expect(tanya.status).toBe(409);
    expect(d.r(id(2)).profil()?.delivered).toBe(1);
    expect(d.r(id(1)).buka(await d.hash(2))).toBeNull();
    expect((await d.masuk(2, "g", { ganti: true })).status).toBe(200);
    expect(d.r(id(2)).profil()).toBeNull();
  });

  it("tidak memberi akses tanpa token yang sah atau kepada rekod orang lain", async () => {
    const d = dunia();
    await d.main(1);
    expect((await d.masuk(1, null)).status).toBe(401);
    expect((await d.masuk(1, "g", { secret: rahsia(2) })).status).toBe(403);
    expect(d.google.size).toBe(0);
    expect((await d.masuk(1, "g", { playerId: "x" })).status).toBe(401);
  });

  it("memadam rekod membuang pautan, dan kod pemulihan mengeluarkan peranti lain", async () => {
    const d = dunia();
    await d.main(1);
    await d.masuk(1, "g");
    await d.masuk(2, "g");
    d.r(id(1)).pindah(await d.hash(3));
    for (const n of [1, 2]) expect(d.r(id(1)).buka(await d.hash(n))).toBeNull();
    const hasil = d.r(id(1)).padam(await d.hash(3));
    expect(hasil).toEqual({ google: "g" });
    // Pautan yang tertinggal kepada rekod yang sudah tiada tidak menghalang akaun itu.
    expect(await d.masuk(4, "g")).toEqual({ status: 200, isi: { hasil: "dipaut" } });
    expect(d.google.get("g")).toBe(id(4));
  });
});
