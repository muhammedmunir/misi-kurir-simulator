import type { RingkasPermainan } from "@/bersama/awan";
import { isLookCode } from "@/data/courier-look";
import { errorText, hashSecret, isPlayerId } from "@/online/protocol";
import { onlineEndpoint, onlineUrl } from "./online-client";
import {
  type Identity,
  adaIdentiti,
  adoptIdentity,
  createIdentity,
  onlineIdentity,
  tandaGoogle,
} from "./online-identity";

type Ringkas = { money: number; xp: number; vehicles: number };
export type HasilMasuk =
  | { jenis: "dipaut" }
  | { jenis: "masuk"; look?: string }
  | { jenis: "tanya"; akaun: Ringkas; peranti: Ringkas; permainan?: RingkasPermainan; token: string }
  | { jenis: "ralat"; teks: string };

type ButangGoogle = {
  initialize(tetapan: { client_id: string; nonce: string; callback: (jawapan: { credential?: string }) => void }): void;
  renderButton(tempat: HTMLElement, rupa: Record<string, string | number>): void;
};

/** ID klien awam yang didaftarkan oleh pemilik; tanpanya log masuk Google tidak dipaparkan. */
export const idKlienGoogle = (): string | undefined =>
  (onlineUrl() && import.meta.env.VITE_GOOGLE_CLIENT_ID) || undefined;

const SKRIP = "https://accounts.google.com/gsi/client";
let memuat: Promise<ButangGoogle> | undefined;

/** Skrip Google hanya dimuat apabila pemain memilih untuk log masuk. */
function muatGoogle(): Promise<ButangGoogle> {
  memuat ??= new Promise<ButangGoogle>((siap, gagal) => {
    const skrip = document.createElement("script");
    skrip.src = SKRIP;
    skrip.async = true;
    skrip.onload = () => {
      const id = (window as { google?: { accounts?: { id?: ButangGoogle } } }).google?.accounts?.id;
      if (id) siap(id);
      else gagal(new Error("Skrip Google tidak lengkap"));
    };
    skrip.onerror = () => {
      skrip.remove();
      gagal(new Error("Skrip Google tidak dapat dimuat"));
    };
    document.head.append(skrip);
  }).catch((ralat) => {
    memuat = undefined;
    throw ralat;
  });
  return memuat;
}

/**
 * Identiti yang belum disimpan. Ia hanya ditulis selepas log masuk diterima, supaya membuka butang Google kemudian
 * membatalkannya tidak mencipta akaun atau menghantar kemajuan solo.
 */
let calon: Identity | undefined;
function identitiPeranti(): Identity {
  if (adaIdentiti()) return onlineIdentity();
  calon ??= createIdentity();
  return calon;
}
function terimaIdentiti(identiti: Identity) {
  adoptIdentity(identiti);
  calon = undefined;
  tandaGoogle();
}

export async function lukisButangGoogle(tempat: HTMLElement, onToken: (token: string) => void): Promise<void> {
  const klien = idKlienGoogle();
  if (!klien) return;
  const google = await muatGoogle();
  // Token diikat kepada kunci peranti ini; pelayan menolak token yang dibawa bersama kunci lain.
  const nonce = await hashSecret(identitiPeranti().secret);
  google.initialize({ client_id: klien, nonce, callback: ({ credential }) => credential && onToken(credential) });
  google.renderButton(tempat, {
    theme: "filled_black",
    size: "large",
    text: "continue_with",
    locale: "ms",
    width: 280,
  });
}

const ringkas = (v: unknown): v is Ringkas =>
  !!v && ["money", "xp", "vehicles"].every((k) => typeof (v as Record<string, unknown>)[k] === "number");

export async function masukGoogle(token: string, ganti = false): Promise<HasilMasuk> {
  const { playerId, secret } = identitiPeranti();
  try {
    const jawapan = await fetch(onlineEndpoint("/akaun/google"), {
      method: "POST",
      body: JSON.stringify({ token, playerId, secret, ...(ganti ? { ganti } : {}) }),
      signal: AbortSignal.timeout(12_000),
    });
    if (jawapan.status === 429) return { jenis: "ralat", teks: errorText("kadar") };
    if (jawapan.status === 401)
      return { jenis: "ralat", teks: "Google tidak mengesahkan log masuk ini. Tekan butang Google sekali lagi." };
    if (jawapan.status === 403)
      return {
        jenis: "ralat",
        teks: "Kemajuan pada peranti ini sudah dipindahkan ke peranti lain. Tekan Padam kemajuan online di Tetapan, kemudian cuba lagi.",
      };
    if (jawapan.status === 422)
      return {
        jenis: "ralat",
        teks: "Kemajuan ini sudah dipautkan dengan akaun Google lain. Log masuk dengan akaun yang anda guna sebelum ini.",
      };
    if (jawapan.status !== 200 && jawapan.status !== 409) return { jenis: "ralat", teks: errorText("pelayan") };
    const isi = ((await jawapan.json()) ?? {}) as Record<string, unknown>;
    if (jawapan.status === 409)
      return ringkas(isi.akaun) && ringkas(isi.peranti)
        ? {
            jenis: "tanya",
            akaun: isi.akaun,
            peranti: isi.peranti,
            ...(isi.permainan ? { permainan: isi.permainan as RingkasPermainan } : {}),
            token,
          }
        : { jenis: "ralat", teks: errorText("pelayan") };
    if (isi.hasil === "masuk") {
      if (!isPlayerId(isi.playerId)) return { jenis: "ralat", teks: errorText("pelayan") };
      terimaIdentiti({ playerId: isi.playerId, secret });
      return { jenis: "masuk", ...(isLookCode(isi.look) ? { look: isi.look } : {}) };
    }
    terimaIdentiti({ playerId, secret });
    return { jenis: "dipaut" };
  } catch {
    return { jenis: "ralat", teks: "Pelayan online tidak dapat dihubungi. Semak sambungan internet anda." };
  }
}
