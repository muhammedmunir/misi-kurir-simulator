/** Kiraan pemain tanpa nama. Peranti tidak menghantar nombor pemain, nama atau apa-apa yang boleh mengenalinya. */
import { type Denyut, SELANG_DENYUT_MS, nomborHari, tandaDenyut } from "@/bersama/kiraan";
import { fullMode } from "@/dev/full-mode";
import { onlineEndpoint, onlineUrl } from "./online-client";
import { useOnlineWorld } from "./online-world";

const KUNCI = "mks.kiraan.v1";
let denyutAkhir = Number.NEGATIVE_INFINITY;

async function denyut() {
  const now = Date.now();
  if (document.visibilityState !== "visible" || now - denyutAkhir < SELANG_DENYUT_MS - 1000) return;
  denyutAkhir = now;
  let tanda: Omit<Denyut, "mod" | "telefon"> = { hari: false, minggu: false, bulan: false, baharu: false };
  try {
    const simpan = localStorage.getItem(KUNCI);
    tanda = tandaDenyut(simpan === null ? null : Number(simpan), now);
  } catch {
    // Tanpa storan, peranti ini tidak tahu sama ada ia sudah dikira; ia tidak dikira sebagai pemain baharu setiap kali.
  }
  const badan: Denyut = {
    mod: useOnlineWorld.getState().active ? "bersama" : "solo",
    telefon: window.matchMedia?.("(pointer: coarse)").matches === true,
    ...tanda,
  };
  try {
    const { ok } = await fetch(onlineEndpoint("/kiraan"), {
      method: "POST",
      body: JSON.stringify(badan),
      signal: AbortSignal.timeout(6_000),
    });
    if (ok && tanda.hari) localStorage.setItem(KUNCI, String(nomborHari(now)));
  } catch {
    // Kiraan tidak penting kepada pemain; denyut seterusnya mencuba lagi.
  }
}

/** Dipanggil semasa pemain berada dalam permainan, solo atau bersama. */
export function mulaKiraan(): () => void {
  if (fullMode || !onlineUrl()) return () => {};
  const semak = () => void denyut();
  semak();
  const selang = window.setInterval(semak, SELANG_DENYUT_MS);
  document.addEventListener("visibilitychange", semak);
  return () => {
    window.clearInterval(selang);
    document.removeEventListener("visibilitychange", semak);
  };
}
