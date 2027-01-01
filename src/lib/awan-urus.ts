/** Buka, banding dan pilih permainan yang disimpan dalam akaun Google. Hanya menu menggantikan permainan peranti ini. */
import type { BacaanAwan } from "@/bersama/awan";
import { saveBackends } from "@/save/backend";
import { migrate } from "@/save/migrate";
import { loadSaved } from "@/save/save-game";
import { SAVE_VERSION, type SaveV1, buildSave, validateSave } from "@/save/save-schema";
import { ambilSimpanan } from "@/save/tab";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { pentasSemula } from "@/store/pentas";
import { Scene } from "@/types/scene";
import { awanAktif, bacaJejak, ringkasSimpanan, tandaKemajuan, tulisJejak, useAwan } from "./awan";
import { baruBermula } from "./ingat-simpan";
import { onlineEndpoint } from "./online-client";
import { lupakanIdentiti, onlineIdentity } from "./online-identity";
import { useOnlineWorld } from "./online-world";
import { selaraskan, tungguSelaras } from "./selaras";
import { bacaLama, buangLama, simpanLama } from "./simpanan-lama";

/** Permainan yang sedang dimainkan tidak pernah ditukar di bawah kaki pemain. */
function diMenu(): boolean {
  const { currentScene, nextScene } = useSceneStore.getState();
  return currentScene !== Scene.GAME && nextScene !== Scene.GAME && !useOnlineWorld.getState().active;
}

const sahkan = (mentah: unknown): SaveV1 | undefined => {
  const pindah = migrate(mentah);
  const sah = pindah.ok ? validateSave(pindah.data) : pindah;
  return sah.ok ? sah.save : undefined;
};

/** `null`: peranti ini tiada permainan. `"baharu"`: simpanannya ditulis oleh versi yang lebih baharu. */
async function permainanPeranti(): Promise<SaveV1 | "baharu" | null> {
  if (useGameStateStore.getState().player) return buildSave(Date.now());
  const mentah = await saveBackends.current.read();
  if (Number((mentah as { version?: unknown } | null)?.version) > SAVE_VERSION) return "baharu";
  return sahkan(mentah) ?? null;
}

async function pakai(simpanan: SaveV1, rev: number): Promise<boolean> {
  if (!diMenu()) return false;
  await saveBackends.current.write({
    ...simpanan,
    // Jam permainan berhenti pada kali terakhir ia dimainkan, bukan apabila peranti ini membukanya.
    jamAkhir: simpanan.jamAkhir ?? simpanan.savedAt,
    savedAt: Date.now(),
  });
  ambilSimpanan();
  if (!(await loadSaved(saveBackends.current)).ok) return false;
  pentasSemula();
  tulisJejak({ rev, tanda: tandaKemajuan(simpanan), masa: Date.now() });
  return true;
}

export type HasilSemak = "tiada" | "sama" | "dibuka" | "pilih" | "gagal";

async function semak(): Promise<HasilSemak> {
  await tungguSelaras();
  const peranti = await permainanPeranti();
  if (peranti === "baharu") return "gagal";
  const jejak = bacaJejak();
  const identiti = onlineIdentity();
  const jawapan = await fetch(onlineEndpoint("/pemain/simpanan"), {
    method: "POST",
    // Tanpa permainan pada peranti ini, isinya diperlukan walaupun `rev` itu pernah dilihat.
    body: JSON.stringify({ ...identiti, rev: peranti ? (jejak?.rev ?? 0) : 0 }),
    signal: AbortSignal.timeout(8_000),
  });
  if (jawapan.status === 403) {
    const { code } = ((await jawapan.json().catch(() => null)) ?? {}) as { code?: unknown };
    if (onlineIdentity().playerId !== identiti.playerId) return "gagal";
    if (code === "dipadam") lupakanIdentiti();
    else useAwan.setState({ sebab: "keluar" });
    return "gagal";
  }
  if (!jawapan.ok) return "gagal";
  const awan = (await jawapan.json()) as BacaanAwan;
  // Pemain mungkin sudah log keluar atau bertukar akaun sementara jawapan ini ditunggu.
  if (onlineIdentity().playerId !== identiti.playerId) return "gagal";
  if (awan.rev === 0) {
    tulisJejak(undefined);
    useAwan.setState({ tertunda: false, konflik: undefined, sebab: undefined });
    return "tiada";
  }
  if (!("simpanan" in awan) || !awan.simpanan) {
    useAwan.setState({ tertunda: false, konflik: undefined, sebab: undefined });
    return "sama";
  }
  const mentah = JSON.parse(awan.simpanan);
  const simpanan = sahkan(mentah);
  if (!simpanan) {
    // Versi lama tidak boleh menindih simpanan yang tidak difahaminya.
    useAwan.setState({ tertunda: true, konflik: undefined, sebab: "versi" });
    return "gagal";
  }
  const tanda = peranti && tandaKemajuan(peranti);
  // Penghantaran semasa halaman ditutup sampai ke pelayan tanpa jawapannya: permainan di sini sama atau lebih baharu.
  const sendiri = awan.sendiri && peranti?.player.id === simpanan.player.id;
  const bersih = !sendiri && tanda === jejak?.tanda;
  if (peranti && !bersih && (sendiri || tanda === tandaKemajuan(simpanan))) {
    tulisJejak({ rev: awan.rev, tanda: tandaKemajuan(simpanan), masa: awan.ringkas.pada });
    useAwan.setState({ tertunda: false, konflik: undefined, sebab: undefined });
    return "sama";
  }
  if (!peranti || bersih) {
    if (!(await pakai(simpanan, awan.rev))) return "gagal";
    useAwan.setState({ tertunda: false, konflik: undefined, sebab: undefined });
    return "dibuka";
  }
  // Permainan yang baru bermula mengalah kepada akaun tanpa soalan, tetapi salinannya disimpan dahulu.
  if (
    peranti.player.id !== simpanan.player.id &&
    baruBermula(peranti.player) &&
    simpanLama("peranti", peranti) &&
    (await pakai(simpanan, awan.rev))
  ) {
    useAwan.setState({ tertunda: false, konflik: undefined, sebab: undefined });
    return "dibuka";
  }
  const { rev, salasilah, ringkas } = awan;
  useAwan.setState({
    tertunda: true,
    sebab: undefined,
    konflik: {
      rev,
      salasilah,
      ringkas,
      simpanan,
      peranti: ringkasSimpanan(peranti),
      serumpun: peranti.player.id === simpanan.player.id,
    },
  });
  return "pilih";
}

let berjalan: Promise<HasilSemak> | undefined;

/** Bandingkan permainan peranti ini dengan akaun. Permainan yang lebih baharu dibuka terus jika tiada yang hilang. */
export function semakAwan(): Promise<HasilSemak> {
  if (!awanAktif() || !diMenu()) return Promise.resolve("tiada");
  berjalan ??= semak()
    .catch((): HasilSemak => "gagal")
    .finally(() => {
      berjalan = undefined;
    });
  return berjalan;
}

let dimuat = false;
/** Semakan pertama menunggu simpanan peranti dimuat, supaya bacaan itu tidak menindih permainan yang baru dibuka. */
export function mulaSemak(): void {
  dimuat = true;
  void semakAwan();
}
/** Setiap kali menu dibuka semula. */
export function semakDiMenu(): void {
  if (dimuat) void semakAwan();
}

/** Tunggu semakan yang sedang berjalan; talian yang perlahan tidak boleh menahan pemain. */
export const tungguSemakan = (hadMs: number): Promise<unknown> =>
  berjalan ? Promise.race([berjalan, new Promise((siap) => setTimeout(siap, hadMs))]) : Promise.resolve();

export async function bukaPermainanAkaun(): Promise<boolean> {
  const { konflik } = useAwan.getState();
  if (!konflik) return false;
  const peranti = await permainanPeranti().catch(() => "baharu" as const);
  if (peranti === "baharu" || (peranti && !simpanLama("peranti", peranti))) return false;
  if (!(await pakai(konflik.simpanan, konflik.rev).catch(() => false))) return false;
  useAwan.setState({ tertunda: false, konflik: undefined });
  return true;
}

/**
 * Pemain sudah melihat permainan dalam akaun dan memilih yang ini; `rev` itu menjadi asas tulisan seterusnya. Konflik
 * kekal jika permainan akaun tidak dapat disandarkan dahulu.
 */
export async function simpanPermainanPeranti(): Promise<boolean> {
  const { konflik } = useAwan.getState();
  if (!konflik || !simpanLama("akaun", konflik.simpanan)) return false;
  tulisJejak({ rev: konflik.rev, tanda: "", masa: konflik.ringkas.pada });
  useAwan.setState({ tertunda: false, konflik: undefined });
  return selaraskan();
}

/** Kemajuan terakhir dihantar dahulu. Permainan pada peranti ini kekal dan boleh dimainkan sebagai tetamu. */
export async function keluarGoogle(): Promise<void> {
  await selaraskan();
  lupakanIdentiti();
  useAwan.setState({ tertunda: false, konflik: undefined, sebab: undefined, masa: undefined });
}

/** Tukar permainan semasa dengan yang disimpan 30 hari. Kedua-duanya sentiasa ada salinan. */
export async function bukaPermainanLama(): Promise<boolean> {
  const lama = bacaLama();
  const simpanan = lama && sahkan(lama.simpanan);
  if (!lama || !simpanan || !diMenu() || useAwan.getState().tertunda) return false;
  await selaraskan();
  const kini = await permainanPeranti().catch(() => "baharu" as const);
  if (kini === "baharu" || (kini && !simpanLama("peranti", kini))) return false;
  const jejak = bacaJejak();
  if (!(await pakai(simpanan, jejak?.rev ?? 0).catch(() => false))) {
    simpanLama(lama.asal, lama.simpanan, lama.pada);
    return false;
  }
  if (!kini) buangLama();
  // Tanda kosong: permainan ini belum pernah dilihat oleh akaun, jadi peranti lain yang lebih baharu tetap ditanya.
  tulisJejak(jejak && { ...jejak, tanda: "" });
  await selaraskan();
  return true;
}
