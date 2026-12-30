/**
 * SDK CrazyGames (https://docs.crazygames.com/sdk/intro/), hanya dalam binaan portal dan hanya di laman mereka.
 * Di domain lain `init` menunggu 7 saat lalu setiap panggilan melontar ralat, jadi skripnya tidak diminta langsung.
 */
import { type SaveBackend, saveBackends } from "@/save/backend";
import { useSceneStore } from "@/store/game";
import { useMuat } from "@/store/muat";
import { KUNCI_TUTORIAL, bacaSemulaTutorial, useTutorial } from "@/tutorial/simpanan";
import { Scene } from "@/types/scene";
import { PORTAL, useBisu } from "./portal";

interface Data {
  getItem(kunci: string): string | null;
  setItem(kunci: string, nilai: string): void;
  removeItem(kunci: string): void;
}
interface TetapanPortal {
  muteAudio?: boolean;
}
export interface Sdk {
  environment: string;
  init(): Promise<void>;
  data: Data;
  game: {
    settings?: TetapanPortal;
    addSettingsChangeListener(dengar: (t: TetapanPortal) => void): void;
    loadingStart(): void;
    loadingStop(): void;
    gameplayStart(): void;
    gameplayStop(): void;
  };
  user: { addAuthListener(dengar: () => void): void };
}

const SKRIP = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
const SIMPANAN = "simpanan";
/** Rangkaian yang tersangkut tidak menahan permainan; sesi itu memakai simpanan pelayar. */
const TUNGGU_MS = 6_000;

export const diCrazyGames = ({ hostname, search }: Pick<Location, "hostname" | "search">): boolean =>
  /(^|\.)(crazygames(\.com?)?\.[a-z]{2,3}|1001juegos\.com)$/.test(hostname) ||
  (/^(localhost|127\.0\.0\.1)$/.test(hostname) && /[?&]sdk=1\b/.test(search));

/**
 * Simpanan mengikut akaun CrazyGames; tetamu disimpan oleh SDK dalam pelayar. Simpanan pelayar kita sendiri tidak
 * dicampur, supaya kemajuan seorang tidak berpindah kepada akaun orang lain pada peranti yang sama.
 */
export function simpananCrazy(data: Data, masihSah: () => boolean): SaveBackend {
  return {
    async read() {
      return JSON.parse(data.getItem(SIMPANAN) ?? "null");
    },
    async write(isi) {
      if (!masihSah()) throw new Error("Akaun sudah bertukar");
      data.setItem(SIMPANAN, JSON.stringify(isi));
    },
    async clear() {
      if (masihSah()) data.removeItem(SIMPANAN);
    },
  };
}

function muatSkrip(): Promise<Sdk> {
  return new Promise((siap, gagal) => {
    const skrip = document.createElement("script");
    skrip.src = SKRIP;
    skrip.onload = () => {
      const sdk = (window as { CrazyGames?: { SDK: Sdk } }).CrazyGames?.SDK;
      if (sdk) siap(sdk);
      else gagal(new Error("SDK tiada"));
    };
    skrip.onerror = () => gagal(new Error("SDK gagal dimuat"));
    document.head.append(skrip);
  });
}

/** Isyarat hanya maklumat untuk portal; ralatnya tidak boleh menghentikan permainan. */
const cuba = (buat: () => void) => {
  try {
    buat();
  } catch {}
};

export function sambungSdk(sdk: Sdk, muatSemula = () => window.location.reload()): void {
  const { data, game, user } = sdk;
  let akaunSah = true;
  // Melontar apabila simpanan tidak dihidupkan semasa penghantaran: simpanan pelayar kekal dipakai.
  cuba(() => {
    data.getItem(SIMPANAN);
    saveBackends.current = simpananCrazy(data, () => akaunSah);
    const tutorial = data.getItem(KUNCI_TUTORIAL);
    if (tutorial) localStorage.setItem(KUNCI_TUTORIAL, tutorial);
    else localStorage.removeItem(KUNCI_TUTORIAL);
    bacaSemulaTutorial();
    useTutorial.subscribe(() => {
      const kini = JSON.stringify(useTutorial.getState());
      if (akaunSah) cuba(() => data.setItem(KUNCI_TUTORIAL, kini));
    });
  });
  // Data SDK bertukar sebaik pemain log masuk atau keluar; permainan yang sedang berjalan milik akaun sebelumnya.
  cuba(() =>
    user.addAuthListener(() => {
      akaunSah = false;
      muatSemula();
    }),
  );
  cuba(() => {
    const ikut = (t?: TetapanPortal) => useBisu.setState({ bisu: t?.muteAudio === true });
    ikut(game.settings);
    game.addSettingsChangeListener(ikut);
  });

  cuba(() => game.loadingStart());
  let memuat = true;
  let bermain = false;
  const semak = () => {
    const siap = useMuat.getState().siap;
    if (memuat && siap) {
      memuat = false;
      cuba(() => game.loadingStop());
    }
    const kini = siap && useSceneStore.getState().currentScene === Scene.GAME;
    if (kini === bermain) return;
    bermain = kini;
    cuba(() => (kini ? game.gameplayStart() : game.gameplayStop()));
  };
  useMuat.subscribe(semak);
  useSceneStore.subscribe(semak);
  semak();
}

/** Dipanggil sebelum permainan dipasang, kerana simpanan dibaca sebaik sahaja ia dipasang. */
export async function mulaPortal(): Promise<void> {
  if (!PORTAL || !diCrazyGames(window.location)) return;
  let tamat = false;
  const sambung = async () => {
    const sdk = await muatSkrip();
    await sdk.init();
    // Terlambat: sesi ini sudah membaca simpanan pelayar, jadi ia tidak boleh menimpa simpanan akaun.
    if (!tamat && sdk.environment !== "disabled") sambungSdk(sdk);
  };
  await Promise.race([sambung().catch(() => {}), new Promise((siap) => window.setTimeout(siap, TUNGGU_MS))]);
  tamat = true;
}
