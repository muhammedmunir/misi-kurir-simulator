import { worldAudio } from "@/audio/sound";
/**
 * Akibat pelanggaran pemain (Pelan 019): kerosakan, reputasi, wang, notis, bunyi dan jatuh.
 *
 * `langgar` dipanggil oleh fizik kenderaan dan pejalan kaki; satu kemalangan dikira sekali. Semasa jatuh pemain
 * berada dalam keadaan berjalan kaki (`onFoot`), jadi kamera, HUD dan simpanan tidak memerlukan kes ketiga.
 */
import { amaranKeadaan } from "@/bengkel/bantuan";
import { diketepikan } from "@/cabaran/asal";
import { pendekBergaya } from "@/cabaran/pendek";
import { hadReputasi } from "@/career/reputation";
import { pecahkan } from "@/delivery/mudah-pecah";
import { putusGaya } from "@/gaya/gaya";
import { getar } from "@/lib/getar";
import { bilikTanpaHaus, useOnlineWorld } from "@/lib/online-world";
import { formatRinggit } from "@/lib/utils";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { isCarLike, modelOf } from "@/vehicles/catalog";
import { JATUH, KEADAAN_MINIMUM, type Sasaran, akibatLanggar, nilaiHentaman } from "@/world/hentaman";
import { Vector3 } from "three";
import { PLAYER_RADIUS, resolveCircle } from "../world-collision";
import { COLLIDERS } from "./colliders";
import { GROUND_Y } from "./constants";
import { clearSprintInput } from "./input";
import { playerMutable, stopped } from "./state";

/** Hentaman lain dalam masa ini ialah kemalangan yang sama (ms). */
const SATU_KEMALANGAN = 1800;
/**
 * Sehingga serahan sebanyak ini kurier masih belajar memandu: kemalangan tidak mengambil wang atau reputasi, dan
 * parsel tidak pecah.
 */
const MASIH_BELAJAR = 3;
/** Sehingga serahan sebanyak ini kenderaan hanya rosak separuh: kenderaan pertama tidak patut mati pada hari pertama. */
const ROSAK_SEPARUH = 10;
/** Menghentam benda yang sama berulang kali, misalnya semasa cuba lepas dari tiang, dikira sekali (m, ms). */
const TEMPAT_SAMA = { jarak: 2.5, masa: 20_000 };
/** Jarak penunggang tercampak ke sisi kenderaan (m). */
const CAMPAK = 1.75;

let terakhir = Number.NEGATIVE_INFINITY;
/** Orang dikira berasingan: terkena tiang sesaat sebelumnya tidak menghapuskan akibat melanggar orang. */
let orangTerakhir = Number.NEGATIVE_INFINITY;
let orangHariIni = { hari: -1, kali: 0 };
let benda = { x: 0, z: 0, t: Number.NEGATIVE_INFINITY };

function bunyi(kuat: number, sasaran: Sasaran) {
  const a = worldAudio();
  if (!a) return;
  a.rustle(sasaran === "orang" ? 420 : 760, 0.25 + 0.35 * kuat, 0.16 + 0.2 * kuat);
  a.note(sasaran === "orang" ? 96 : 128, 0.16 + 0.1 * kuat, 0.16 + 0.12 * kuat, 0, undefined, 46);
  if (kuat > 0.5 && sasaran !== "orang") a.rustle(2900, 0.14, 0.42);
}

/** Titik mendarat di sisi yang paling lapang; `condong` memilih sisi apabila kedua-duanya kosong. */
function mendarat(condong: number) {
  const { x, z, heading } = playerMutable.motor;
  const cuba = ([1, -1] as const).map((sisi) => {
    const p = { x: x + sisi * Math.cos(heading) * CAMPAK, z: z - sisi * Math.sin(heading) * CAMPAK };
    const q = resolveCircle(p, PLAYER_RADIUS, COLLIDERS);
    const tolak = Math.hypot(q.x - p.x, q.z - p.z);
    return { sisi, x: q.x, z: q.z, skor: tolak - (Math.sign(condong) === sisi ? 0.3 : 0) };
  });
  return cuba[0].skor <= cuba[1].skor ? cuba[0] : cuba[1];
}

function mulaJatuh(condong: number) {
  const s = playerMutable;
  const { sisi, x, z } = mendarat(condong);
  s.motor.speed = 0;
  s.motorSteer = 0;
  s.motorLean = 0;
  s.onFoot = true;
  s.vel = stopped;
  s.footSpeed = 0;
  s.viewYaw = s.motor.heading;
  s.pos.set(s.motor.x, GROUND_Y, s.motor.z);
  s.jatuh = { t: 0, sisi, dari: s.pos.clone(), ke: new Vector3(x, GROUND_Y, z) };
  clearSprintInput();
}

/** Majukan jatuhan; pulangkan true apabila pemain sudah berdiri semula. */
export function stepJatuh(dt: number): boolean {
  const s = playerMutable;
  const j = s.jatuh;
  if (!j) return true;
  j.t += dt;
  // Tercampak cepat, kemudian menggelongsor perlahan sehingga berhenti.
  const k = Math.min(1, j.t / 0.75);
  s.pos.lerpVectors(j.dari, j.ke, 1 - (1 - k) ** 2);
  if (j.t < JATUH.tamat) return false;
  s.jatuh = null;
  return true;
}

/**
 * Laporkan satu hentaman (km/j ke arah sasaran). `condong` ialah sisi yang dituju selepas hentaman: + ke kiri.
 * Pulangkan tahapnya supaya fizik boleh menghentikan kenderaan.
 */
export function langgar(sasaran: Sasaran, kmj: number, condong = 0): "sentuh" | "goyang" | "jatuh" {
  const kini = performance.now();
  const game = useGameStateStore.getState();
  const jenis = modelOf(game.activeVehicleId)?.kind ?? "motor";
  const { tahap, rosak: penuh } = nilaiHentaman(kmj, jenis, sasaran);
  const sebelum = sasaran === "orang" ? orangTerakhir : terakhir;
  if (tahap === "sentuh" || kini - sebelum < SATU_KEMALANGAN) return "sentuh";
  if (sasaran === "benda") {
    const { x, z } = playerMutable.motor;
    const sama = kini - benda.t < TEMPAT_SAMA.masa && Math.hypot(x - benda.x, z - benda.z) < TEMPAT_SAMA.jarak;
    benda = { x, z, t: kini };
    if (sama && tahap === "goyang") return "sentuh";
  }
  terakhir = kini;
  if (sasaran === "orang") orangTerakhir = kini;
  // Satu kemalangan di hujung Waktu puncak tidak patut memadam seluruh cabaran.
  putusGaya(pendekBergaya());
  bunyi(tahap === "jatuh" ? 1 : 0.3, sasaran);
  getar(tahap === "jatuh" ? "jatuh" : "sentuh");
  const duaRoda = !isCarLike(jenis);
  playerMutable.goyang = { t: 0, kuat: tahap === "jatuh" ? 1 : 0.5, sisi: condong < 0 ? -1 : 1 };
  if (tahap === "jatuh" && duaRoda) mulaJatuh(condong);

  // Motor cabaran pendek dipinjam, dan pelayan lama tidak menyimpan keadaan kenderaan.
  if (bilikTanpaHaus() || diketepikan()) return tahap;
  const online = useOnlineWorld.getState().active;
  const hari = game.career.day;
  if (orangHariIni.hari !== hari) orangHariIni = { hari, kali: 0 };
  const serahan = online ? Number.POSITIVE_INFINITY : (game.player?.successfulDeliveries ?? ROSAK_SEPARUH);
  const belajar = serahan < MASIH_BELAJAR;
  const rosak = serahan < ROSAK_SEPARUH ? Math.ceil(penuh / 2) : penuh;
  // Dalam bilik hanya kenderaan sendiri yang rosak: wang dan reputasi dikira oleh pelayan, dan parsel milik bersama.
  const { reputasi, bayar } =
    belajar || online ? { reputasi: 0, bayar: 0 } : akibatLanggar(sasaran, tahap, orangHariIni.kali);
  if (sasaran === "orang") orangHariIni.kali++;
  const dibayar = Math.min(bayar, Math.max(0, game.player?.money ?? 0));
  const lama = game.vehicles.find((v) => v.id === game.activeVehicleId)?.condition ?? 100;
  useGameStateStore.setState((st) => ({
    vehicles: st.vehicles.map((v) =>
      v.id === st.activeVehicleId
        ? { ...v, condition: Math.min(v.condition, Math.max(KEADAAN_MINIMUM, v.condition - rosak)) }
        : v,
    ),
    player: st.player && {
      ...st.player,
      money: st.player.money - dibayar,
      reputation: hadReputasi(st.player.reputation + reputasi),
    },
    career: useDeliveryStore.getState().session.phase === "delivering" ? { ...st.career, damaged: true } : st.career,
  }));
  // Hanya hentaman kuat memecahkan isi parsel; goyangan biasa sudah dibayar dengan keadaan kenderaan.
  let bilanganPecah = 0;
  if (tahap === "jatuh" && !online && !belajar) {
    const { session } = useDeliveryStore.getState();
    const { cargo, bilangan } = pecahkan(session.cargo);
    bilanganPecah = bilangan;
    if (bilangan) useDeliveryStore.setState({ session: { ...session, cargo } });
  }
  const apa =
    sasaran === "orang"
      ? "Anda melanggar pejalan kaki"
      : sasaran === "kenderaan"
        ? "Anda melanggar kenderaan"
        : tahap === "jatuh" && duaRoda
          ? "Anda terjatuh"
          : "Kenderaan terhentam";
  const kesan = [
    reputasi && `reputasi −${-reputasi}`,
    dibayar && `${sasaran === "orang" ? "pampasan" : "baiki"} ${formatRinggit(dibayar)}`,
    `keadaan −${rosak}%`,
    bilanganPecah && `${bilanganPecah} parsel pecah`,
  ].filter(Boolean);
  const amaran = amaranKeadaan(lama, Math.min(lama, Math.max(KEADAAN_MINIMUM, lama - rosak)));
  useDeliveryStore.getState().notify(`${apa}: ${kesan.join(", ")}${amaran && `. ${amaran}`}`, Date.now());
  return tahap;
}

/** Untuk ujian dan permainan baharu. */
export function lupaLanggar(): void {
  terakhir = orangTerakhir = Number.NEGATIVE_INFINITY;
  orangHariIni = { hari: -1, kali: 0 };
  benda.t = Number.NEGATIVE_INFINITY;
  playerMutable.jatuh = null;
  playerMutable.goyang = null;
}
