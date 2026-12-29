/**
 * Satu dunia: permainan solo berjalan seperti biasa pada peranti, dan sambungan ini hanya memunculkan pemain lain di
 * dalamnya. Tanpa internet, atau apabila pelayan penuh, permainan diteruskan tanpa sebarang gangguan.
 */
import { topiPeranti } from "@/bengkel/kedai-topi";
import { playerState } from "@/components/3d/player/world-state";
import { isLookCode } from "@/data/courier-look";
import { fullMode } from "@/dev/full-mode";
import { terimaIsyarat } from "@/lib/isyarat";
import { onlineEndpoint, onlineUrl, useOnline } from "@/lib/online-client";
import { createIdentity } from "@/lib/online-identity";
import { receiveSnapshot, remoteTracks, remoteView } from "@/lib/online-remotes";
import { KUNCI_NAMA, namaSamaran } from "@/lib/selaras";
import { type PosMessage, roundPresence, wrapHeading } from "@/online/presence";
import {
  type HelloMessage,
  ISYARAT_SELA_MS,
  type IsyaratMessage,
  PROTOCOL_VERSION,
  type RoomPlayer,
  type ServerMessage,
  TAHAP_PAPAR_MAKS,
  cleanName,
} from "@/online/protocol";
import { normaliseRoomCode } from "@/online/room-code";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { create } from "zustand";

export const KUNCI_BANDAR = "mks-bandar";
export type Pilihan = "awam" | "sendiri";

function bacaPilihan(): Pilihan | null {
  try {
    const nilai = localStorage.getItem(KUNCI_BANDAR);
    return nilai === "awam" || nilai === "sendiri" ? nilai : null;
  } catch {
    return null;
  }
}

export const useBandar = create<{
  pilihan: Pilihan | null;
  keadaan: "luar" | "menyambung" | "dalam";
  /** Notis ringkas apabila pemain masuk; hilang sendiri. */
  berita: string | null;
  /** Panel dalam telefon kurier. */
  buka: boolean;
  /** Soalan sekali sahaja sebelum permainan pertama di bandar awam. */
  tanya: { nama: string; selesai: () => void } | null;
}>(() => ({ pilihan: bacaPilihan(), keadaan: "luar", berita: null, buka: false, tanya: null }));

/** Pelayan bilik ditetapkan dan ini bukan mod ujian yang membuka semuanya. */
export const adaBandar = (): boolean => !fullMode && !!onlineUrl();

export function pilihBandar(pilihan: Pilihan, nama?: string): void {
  try {
    if (nama) localStorage.setItem(KUNCI_NAMA, nama);
    localStorage.setItem(KUNCI_BANDAR, pilihan);
  } catch {
    // Tanpa storan, pilihan kekal untuk sesi ini sahaja.
  }
  if (nama) namaSesi = nama;
  useBandar.setState({ pilihan });
}
let namaSesi = "";
export const namaBandar = (): string | null => cleanName(namaSesi || namaSamaran());

/** Kod daripada pautan kawan dipakai sekali; bilik yang penuh atau tamat membawa pemain ke bandar awam. */
let jemputan: string | null | undefined;

/** Selesai serta-merta jika pemain sudah memilih, atau tiada pelayan. Jemputan kawan ditanya walaupun pemain biasanya bersendirian. */
export function tanyaBandar(namaKurier = "", paksa = false): Promise<void> {
  const { pilihan } = useBandar.getState();
  const dijemput = jemputan === undefined && kodJemputan() !== null;
  if (!adaBandar() || (!paksa && ((pilihan === "sendiri" && !dijemput) || (pilihan === "awam" && namaBandar()))))
    return Promise.resolve();
  return new Promise((selesai) => {
    useBandar.setState({
      tanya: {
        nama: namaBandar() ?? cleanName(namaKurier) ?? "",
        selesai: () => {
          if (useBandar.getState().pilihan === "sendiri") jemputan = null;
          useBandar.setState({ tanya: null });
          selesai();
        },
      },
    });
  });
}

export function pautanBandar(kod: string, halaman: string = location.href): string {
  const url = new URL(import.meta.env.BASE_URL, halaman);
  url.searchParams.set("bandar", kod);
  return url.href;
}
export const ajakWhatsApp = (kod: string): string =>
  `https://wa.me/?text=${encodeURIComponent(`Jom main Misi Kurir dengan saya. Saya di bandar ini: ${pautanBandar(kod)}`)}`;
export function kodJemputan(carian: string = location.search): string | null {
  const kod = new URLSearchParams(carian).get("bandar");
  return kod && adaBandar() ? normaliseRoomCode(kod) : null;
}

const DETAK_MS = 250;
/** Pemain lain dianggap hilang selepas 4 saat senyap (`REMOVE_AFTER_MS`). */
const DIAM_MS = 1_900;
const SEMBUNYI_MS = 60_000;
const CUBA_MS = { mula: 5_000, maks: 300_000 };
const BERITA_MS = 4_000;

let hantarKini: ((mesej: IsyaratMessage) => boolean) | undefined;
let isyaratLalu = Number.NEGATIVE_INFINITY;
export function isyaratBandar(k: number): boolean {
  const { you } = useOnline.getState();
  const kini = performance.now();
  if (!you || kini - isyaratLalu < ISYARAT_SELA_MS || !hantarKini?.({ t: "isyarat", k })) return false;
  isyaratLalu = kini;
  terimaIsyarat(you, k);
  return true;
}

let jamBerita: ReturnType<typeof setTimeout> | undefined;
function berita(teks: string) {
  clearTimeout(jamBerita);
  useBandar.setState({ berita: teks });
  jamBerita = setTimeout(() => useBandar.setState({ berita: null }), BERITA_MS);
}

export function mulaBandar(): () => void {
  const nama = namaBandar();
  if (!adaBandar() || useBandar.getState().pilihan !== "awam" || !nama) return () => {};
  if (jemputan === undefined) jemputan = kodJemputan();
  const identiti = createIdentity();
  let ws: WebSocket | undefined;
  let giliran = 0;
  let gagal = 0;
  let seq = 0;
  let henti = false;
  let kodUtama = jemputan;
  let kodBandar: string | null = null;
  let jamCuba: ReturnType<typeof setTimeout> | undefined;
  let jamSembunyi: ReturnType<typeof setTimeout> | undefined;
  let lalu: { x: number; z: number; h: number; at: number } | undefined;

  const pemain = (players: RoomPlayer[]) => useOnline.setState({ players });
  const putus = () => {
    giliran++;
    clearTimeout(jamCuba);
    const lama = ws;
    ws = undefined;
    lalu = undefined;
    hantarKini = undefined;
    remoteTracks.clear();
    remoteView.current = [];
    useOnline.setState({ players: [], you: null, code: null });
    useBandar.setState({ keadaan: "luar" });
    lama?.close(1000);
  };
  const cubaLagi = (sekurangnya = 0) => {
    putus();
    if (henti || document.visibilityState === "hidden") return;
    const lengah = Math.max(sekurangnya, Math.min(CUBA_MS.maks, CUBA_MS.mula * 2 ** gagal++));
    jamCuba = setTimeout(() => void sambung(), lengah);
  };
  const tamat = () => {
    henti = true;
    putus();
  };

  async function cariKod(): Promise<string | null> {
    if (kodUtama) {
      const kod = kodUtama;
      kodUtama = null;
      jemputan = null;
      return kod;
    }
    const response = await fetch(onlineEndpoint("/awam"), { method: "POST", signal: AbortSignal.timeout(12_000) });
    // Pelayan lama tidak mempunyai bandar awam.
    if (response.status === 404) return null;
    if (response.status === 429) gagal = Math.max(gagal, 6);
    if (!response.ok) throw new Error(String(response.status));
    const { code } = (await response.json()) as { code?: unknown };
    if (typeof code !== "string" || normaliseRoomCode(code) !== code) throw new Error("kod");
    return code;
  }

  async function sambung() {
    clearTimeout(jamCuba);
    if (henti || ws) return;
    const saya = ++giliran;
    const semasa = () => !henti && giliran === saya;
    useBandar.setState({ keadaan: "menyambung" });
    try {
      const kod = await cariKod();
      if (!semasa()) return;
      if (!kod) return tamat();
      const url = new URL(onlineEndpoint(`/bilik/${kod}`));
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      const baharu = new WebSocket(url.href);
      ws = baharu;
      // Sambungan yang tergantung tidak boleh menahan cubaan seterusnya.
      jamCuba = setTimeout(() => semasa() && cubaLagi(), 12_000);
      baharu.addEventListener("open", () => semasa() && baharu.send(JSON.stringify(salam())));
      baharu.addEventListener("close", () => semasa() && cubaLagi());
      baharu.addEventListener("message", ({ data }) => {
        if (semasa()) terima(JSON.parse(String(data)) as ServerMessage);
      });
    } catch {
      if (semasa()) cubaLagi();
    }
  }

  function salam(): HelloMessage {
    const { player } = useGameStateStore.getState();
    const topi = topiPeranti();
    const lv = Math.min(TAHAP_PAPAR_MAKS, Math.max(1, player?.level ?? 1));
    return {
      t: "hello",
      v: PROTOCOL_VERSION,
      ...identiti,
      name: nama ?? "",
      hadir: true,
      lv,
      ...(isLookCode(player?.look) ? { look: player.look } : {}),
      ...(topi ? { topi } : {}),
    };
  }

  function terima(m: ServerMessage) {
    const { players, you } = useOnline.getState();
    if (m.t === "welcome") {
      clearTimeout(jamCuba);
      gagal = 0;
      kodUtama = m.code;
      kodBandar = m.code;
      const soket = ws;
      hantarKini = (mesej) => {
        if (soket?.readyState !== WebSocket.OPEN) return false;
        soket.send(JSON.stringify(mesej));
        return true;
      };
      useOnline.setState({ players: m.players, you: m.you, code: m.code });
      useBandar.setState({ keadaan: "dalam" });
      if (m.players.length > 1) berita(`${m.players.length - 1} pemain lain ada di bandar ini`);
    } else if (m.t === "join") {
      if (!players.some((p) => p.id === m.player.id)) berita(`${m.player.name} masuk ke bandar`);
      pemain([...players.filter((p) => p.id !== m.player.id), m.player]);
      // Pemain baharu belum pernah menerima kedudukan ini.
      lalu = undefined;
    } else if (m.t === "leave") {
      remoteTracks.delete(m.id);
      pemain(players.filter((p) => p.id !== m.id));
    } else if (m.t === "snap") {
      receiveSnapshot(m.p.filter(([id]) => id !== you));
    } else if (m.t === "isyarat") {
      terimaIsyarat(m.id, m.k);
    } else if (m.t === "err") {
      if (m.code === "versi" || m.code === "nama") tamat();
      else cubaLagi(m.code === "bilik-penuh" || m.code === "bilik-tiada" ? 0 : 60_000);
    }
  }

  /** Bersendirian di bandar, tiada apa-apa dihantar: pelayan percuma dikira mengikut mesej. */
  function detak() {
    if (document.visibilityState === "hidden" || ws?.readyState !== WebSocket.OPEN) return;
    if (useOnline.getState().players.length < 2) return;
    const { x, z } = playerState.getPosition();
    const h = playerState.getHeading();
    const at = performance.now();
    const jarak = lalu ? Math.hypot(x - lalu.x, z - lalu.z) : 0;
    const gerak = !lalu || jarak > 0.05 || Math.abs(wrapHeading(h - lalu.h)) > 0.02;
    if (lalu && !gerak && at - lalu.at < DIAM_MS) return;
    const kaki = playerState.isOnFoot();
    const laju = kaki ? (lalu ? (jarak * 1000) / Math.max(1, at - lalu.at) : 0) : playerState.getSpeed();
    const pose = roundPresence({ x, z, h, s: laju });
    const mesej: PosMessage = {
      t: "pos",
      ...pose,
      s: Math.max(-60, Math.min(60, pose.s)),
      vk: kaki ? "kaki" : (modelOf(useGameStateStore.getState().activeVehicleId ?? "")?.kind ?? "kaki"),
      seq: seq++,
    };
    ws.send(JSON.stringify(mesej));
    lalu = { x, z, h, at };
  }

  const nampak = () => {
    clearTimeout(jamSembunyi);
    if (document.visibilityState === "hidden") jamSembunyi = setTimeout(putus, SEMBUNYI_MS);
    else semula();
  };
  const semula = () => {
    if (henti || ws) return;
    gagal = 0;
    void sambung();
  };
  const selang = window.setInterval(detak, DETAK_MS);
  document.addEventListener("visibilitychange", nampak);
  window.addEventListener("online", semula);
  window.addEventListener("pagehide", putus);
  void sambung();
  // Rupa dihantar dalam `hello` sahaja, jadi kedai gunting dan butik memerlukan sambungan baharu.
  const hentiRupa = useGameStateStore.subscribe((kini, dahulu) => {
    if (!ws || !kini.player || kini.player.id !== dahulu.player?.id || kini.player.look === dahulu.player.look) return;
    putus();
    kodUtama = kodBandar;
    semula();
  });
  return () => {
    hentiRupa();
    window.clearInterval(selang);
    clearTimeout(jamSembunyi);
    clearTimeout(jamBerita);
    document.removeEventListener("visibilitychange", nampak);
    window.removeEventListener("online", semula);
    window.removeEventListener("pagehide", putus);
    tamat();
    // Kembali ke bandar yang sama jika pemain hanya singgah di menu.
    jemputan = kodUtama;
    useBandar.setState({ berita: null, buka: false });
  };
}
