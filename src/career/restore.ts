import { sahAcara, sahKenangan } from "@/acara/acara";
import { sahCerita } from "@/cerita/cerita";
import { sahMinggu } from "@/minggu/minggu";
import { modelOf } from "@/vehicles/catalog";
import { MINUTES_PER_DAY } from "@/world/daytime";
import { sahHadir } from "./hadir";
import { sahLangganan } from "./langganan";
import { type Career, type Mission, badges, careerForMinutes } from "./missions";
import { sahPanggilan } from "./panggilan";
import { sahPasukan } from "./pasukan";
function count(n: unknown) {
  return typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : 0;
}
const wang = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : 0);
export function restoreCareer(saved: Career | undefined, minutes: number, success: number): Career {
  const base = careerForMinutes(saved ? saved.day * MINUTES_PER_DAY : minutes);
  const earned = new Set(Array.isArray(saved?.badges) ? saved.badges : []);
  if (success >= 1) earned.add(badges[0]);
  if (success >= 100) earned.add(badges[1]);
  const restore = (template: Mission, m?: Mission) => ({
    ...template,
    progress: m?.kind === template.kind ? Math.min(template.target, count(m.progress)) : 0,
  });
  const distance = Object.fromEntries(
    Object.entries(saved?.distance ?? {}).filter(
      ([k, v]) => (k === "foot" || modelOf(k)) && Number.isFinite(v) && v >= 0,
    ),
  );
  const expressTotal = count(saved?.expressTotal);
  const hadir = sahHadir(saved?.hadir);
  const panggilan = sahPanggilan(saved?.panggilan);
  const pasukan = sahPasukan(saved?.pasukan);
  const acara = sahAcara(saved?.acara);
  const kenangan = sahKenangan(saved?.kenangan);
  const minggu = sahMinggu(saved?.minggu);
  return {
    ...base,
    missions: saved?.missions ?? base.missions,
    weekly: base.weekly?.map((m, i) => restore(m, Array.isArray(saved?.weekly) ? saved.weekly[i] : undefined)),
    challenge: base.challenge && restore(base.challenge, saved?.challenge),
    badges: badges.filter((b) => earned.has(b)),
    distance,
    expressTotal,
    expressTimely: Math.min(expressTotal, count(saved?.expressTimely)),
    today: count(saved?.today),
    earned: wang(saved?.earned),
    ...(saved?.semalam && {
      semalam: { today: count(saved.semalam.today), earned: wang(saved.semalam.earned) },
    }),
    ...(typeof saved?.kenyang === "number" && { kenyang: count(saved.kenyang) }),
    ...(hadir && { hadir }),
    ...(panggilan && { panggilan }),
    ...(pasukan && { pasukan }),
    ...(acara && { acara }),
    ...(minggu && { minggu }),
    ...(kenangan.length > 0 && { kenangan }),
    ...(saved?.langganan && { langganan: sahLangganan(saved.langganan) }),
    ...(saved?.cerita && { cerita: sahCerita(saved.cerita) }),
    late: count(saved?.late),
    damaged: saved?.damaged === true,
  };
}
