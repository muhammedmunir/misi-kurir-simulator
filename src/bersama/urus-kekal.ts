/** Mesej bilik yang memerlukan storan pemain; aliran yang sama dalam Worker dan pelayan tiruan. */
import {
  type ActMessage,
  type HelloMessage,
  type KekalMessage,
  hashSecret,
  isPlayerId,
  isSecret,
} from "@/online/protocol";
import type { Outbound } from "@/online/room-core";
import { bacaSelaras } from "./akaun";
import type { Catatan } from "./papan";
import { type BacaAwan, type PadamPemain, type Serahan, type StorPemain, buatKod, kemasKod } from "./pemain-kekal";
import type { RoomHost } from "./room-host";

export type HasilAct = { out: Outbound[]; changed: boolean };

const rawak = (n: number) => crypto.getRandomValues(new Uint8Array(n));

/** Buka profil sebelum `room.hello`. `undefined` = tetamu; `null` = kunci salah. */
export function bukaProfil(stor: StorPemain | undefined, msg: HelloMessage, hash: string) {
  return stor && msg.kekal ? stor.buka(msg.playerId, hash, msg.look) : Promise.resolve(undefined);
}

async function kreditkan(stor: StorPemain, id: string, serahan: Serahan) {
  for (let cuba = 1; ; cuba++) {
    try {
      return await stor.kredit(id, serahan);
    } catch (ralat) {
      if (cuba >= 3) return console.error("Kredit gagal", serahan.resit, ralat);
    }
  }
}

export async function urusAct(
  room: RoomHost,
  stor: StorPemain | undefined,
  socket: string,
  msg: ActMessage | KekalMessage,
  now: number,
  /** Papan pendahulu. Kegagalannya tidak menjejaskan bayaran yang sudah dikreditkan. */
  catat?: (catatan: Catatan) => Promise<void>,
): Promise<HasilAct | undefined> {
  const id = room.playerOf(socket);
  if (!id) return undefined;
  if (msg.t === "act") {
    const hasil = room.act(socket, msg, now);
    if (hasil?.serahan && stor) {
      await kreditkan(stor, id, hasil.serahan);
      const nama = room.players().find((p) => p.id === id)?.name;
      if (nama) await catat?.({ id, nama, wang: hasil.serahan.money }).catch(() => {});
    }
    return hasil;
  }
  if (!stor || !room.profilOf(id)) return { out: [{ to: [socket], msg: { t: "tolak", e: "tetamu" } }], changed: false };
  if (msg.a === "beli") return room.selepasBeli(socket, msg.id, await stor.beli(id, msg.id));
  if (msg.a === "haus") return room.selepasHaus(socket, msg, await stor.haus(id, msg, room.posOf(socket)), now);
  const kod = buatKod(rawak);
  await stor.tetapkanKod(id, await hashSecret(kod));
  return { out: [{ to: [socket], msg: { t: "kod", kod } }], changed: false };
}

function objek(badan: string): Record<string, unknown> | null {
  if (badan.length > 512) return null;
  try {
    return JSON.parse(badan) ?? {};
  } catch {
    return null;
  }
}

/** `POST /pemain/padam` dengan badan `{ playerId, secret }`: pemain memadam rekodnya sendiri. */
export async function padamkan(padam: PadamPemain, badan: string): Promise<boolean> {
  const { playerId, secret } = objek(badan) ?? {};
  return isPlayerId(playerId) && isSecret(secret) && padam(playerId, await hashSecret(secret));
}

/** `POST /pemain/selaras`. `"kunci"` = akaun ini sudah dipindahkan ke peranti lain; `"dipadam"` = pemain sudah memadamnya. */
export async function selaraskanSolo(stor: StorPemain, badan: string, catat: (c: Catatan) => Promise<void>) {
  const minta = bacaSelaras(badan);
  if (!minta) return null;
  const hasil = await stor.selaras(minta.playerId, await hashSecret(minta.secret), minta.solo, minta.awan);
  if (!hasil) return "kunci";
  if (hasil === "dipadam" || "konflik" in hasil) return hasil;
  if (hasil.papan && minta.nama)
    await catat({ id: minta.playerId, nama: minta.nama, ...hasil.papan, solo: true }).catch(() => {});
  const { money, xp, vehicles, haus } = hasil.profil;
  return {
    money,
    xp,
    vehicles,
    haus,
    hausRev: hasil.hausRev ?? 0,
    ...(hasil.rev ? { rev: hasil.rev } : {}),
  };
}

/** Jawapan HTTP bagi `selaraskanSolo` dan `bacaSimpananAwan`, sama dalam Worker dan pelayan tiruan. */
export function jawapanAkaun(hasil: object | "dipadam" | "kunci" | null): { status: number; isi?: object } {
  if (hasil === "dipadam" || hasil === "kunci")
    return { status: 403, isi: { code: hasil === "kunci" ? "kunci-salah" : hasil } };
  if (!hasil) return { status: 400 };
  return { status: "konflik" in hasil ? 409 : 200, isi: hasil };
}

/** `POST /pemain/simpanan` dengan badan `{ playerId, secret, rev }`: simpanan penuh yang lebih baharu daripada `rev`. */
export async function bacaSimpananAwan(baca: BacaAwan, badan: string) {
  const { playerId, secret, rev } = objek(badan) ?? {};
  if (!isPlayerId(playerId) || !isSecret(secret)) return null;
  return (await baca(playerId, await hashSecret(secret), typeof rev === "number" ? rev : 0)) ?? "kunci";
}

/** `POST /pemain/pulih` dengan badan `{ kod, secret }`: peranti ini mengambil alih rekod pemilik kod. */
export async function pulihkan(stor: StorPemain, badan: string) {
  const { kod, secret } = objek(badan) ?? {};
  const kemas = kemasKod(kod);
  if (!kemas || !isSecret(secret)) return null;
  return stor.pulih(await hashSecret(kemas), await hashSecret(secret));
}
