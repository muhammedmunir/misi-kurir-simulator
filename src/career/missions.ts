import type { KemajuanAcara } from "@/acara/acara";
import type { Cerita } from "@/cerita/cerita";
import type { KemajuanMinggu } from "@/minggu/minggu";
import { MINUTES_PER_DAY } from "@/world/daytime";
import type { Hadir } from "./hadir";
import type { Langganan } from "./langganan";
import type { Panggilan } from "./panggilan";
import type { Pasukan } from "./pasukan";

export type MissionEvent = "delivered" | "parkedProper" | "expressOnTime" | "codCollected" | "quick" | "clean" | "late";

export interface Mission {
  kind: MissionEvent;
  target: number;
  progress: number;
  rewardMoney: number;
  rewardXp: number;
}

export interface Career {
  day: number;
  missions: Mission[];
  weekly?: Mission[];
  challenge?: Mission;
  badges?: string[];
  today?: number;
  /** Wang penghantaran hari ini. */
  earned?: number;
  /** Kiraan hari sebelumnya, supaya ringkasan selepas tengah malam masih lengkap. */
  semalam?: { today: number; earned: number };
  /** Hari terakhir tenaga lebih tahan selepas makan di gerai. */
  kenyang?: number;
  late?: number;
  expressTotal?: number;
  expressTimely?: number;
  distance?: Record<string, number>;
  damaged?: boolean;
  hadir?: Hadir;
  /** Kunjungan berjaya bagi setiap alamat. */
  langganan?: Langganan;
  cerita?: Cerita;
  panggilan?: Panggilan;
  /** Kurier upahan dan cawangan. */
  pasukan?: Pasukan;
  /** Acara bermusim yang sedang atau baru dimainkan. */
  acara?: KemajuanAcara;
  /** Acara hujung minggu yang sedang atau baru dimainkan. */
  minggu?: KemajuanMinggu;
  /** Acara yang pernah ditamatkan, contohnya `krismas-2026`. */
  kenangan?: string[];
}

export const DAILY_MISSION_COUNT = 3;

const templates: ReadonlyArray<Omit<Mission, "progress">> = [
  { kind: "delivered", target: 3, rewardMoney: 12, rewardXp: 40 },
  { kind: "parkedProper", target: 2, rewardMoney: 6, rewardXp: 20 },
  { kind: "codCollected", target: 2, rewardMoney: 8, rewardXp: 25 },
  { kind: "expressOnTime", target: 1, rewardMoney: 10, rewardXp: 30 },
];

export const missionLabels: Record<MissionEvent, string> = {
  quick: "Hantar dalam dua minit",
  clean: "Hantar tanpa perlanggaran",
  late: "Ekspres lewat",
  delivered: "Hantar parsel",
  parkedProper: "Parkir dalam kotak",
  codCollected: "Kutip bayaran COD",
  expressOnTime: "Hantar ekspres tepat masa",
};

export function dailyMissions(dayIndex: number): Mission[] {
  return [templates[0], templates[1], templates[2 + (dayIndex % 2)]]
    .slice(0, DAILY_MISSION_COUNT)
    .map((mission) => ({ ...mission, progress: 0 }));
}

export function careerForMinutes(worldMinutes: number): Career {
  const day = Math.floor(worldMinutes / MINUTES_PER_DAY);
  return {
    day,
    missions: dailyMissions(day),
    weekly: week(),
    challenge: challenge(day),
    badges: [],
    today: 0,
    late: 0,
    expressTotal: 0,
    expressTimely: 0,
    distance: {},
    damaged: false,
  };
}

export function advanceMission(mission: Mission, event: MissionEvent): Mission {
  return mission.kind === event && !isMissionComplete(mission)
    ? { ...mission, progress: mission.progress + 1 }
    : mission;
}

export function isMissionComplete(mission: Mission): boolean {
  return mission.progress >= mission.target;
}

export const badges = ["Serahan pertama", "100 serahan", "Sehari tanpa lewat", "Pakar ekspres"];
function week(): Mission[] {
  return [
    { kind: "delivered", target: 20, progress: 0, rewardMoney: 100, rewardXp: 300 },
    { kind: "clean", target: 12, progress: 0, rewardMoney: 60, rewardXp: 150 },
  ];
}
function challenge(day: number): Mission {
  return { kind: day % 2 ? "clean" : "quick", target: 3, progress: 0, rewardMoney: 15, rewardXp: 45 };
}
export function nextDay(c: Career, minutes: number): Career {
  const fresh = careerForMinutes(minutes);
  const earned = new Set(c.badges);
  if (c.today && !c.late) earned.add(badges[2]);
  return {
    ...c,
    ...fresh,
    panggilan: undefined,
    earned: 0,
    semalam: { today: c.today ?? 0, earned: c.earned ?? 0 },
    weekly: Math.floor(c.day / 7) === Math.floor(fresh.day / 7) ? (c.weekly ?? week()) : fresh.weekly,
    badges: [...earned],
    distance: c.distance,
    expressTotal: c.expressTotal,
    expressTimely: c.expressTimely,
    damaged: c.damaged,
  };
}
export function progressCareer(
  c: Career,
  events: readonly MissionEvent[],
  successful: number,
  advance: (m: Mission) => Mission,
): Career {
  const count = (e: MissionEvent) => events.filter((item) => item === e).length;
  const timely = (c.expressTimely ?? 0) + count("expressOnTime");
  const earned = new Set(c.badges);
  if (successful >= 1) earned.add(badges[0]);
  if (successful >= 100) earned.add(badges[1]);
  if (timely >= 10) earned.add(badges[3]);
  return {
    ...c,
    missions: c.missions.map(advance),
    weekly: (c.weekly ?? week()).map(advance),
    challenge: advance(c.challenge ?? challenge(c.day)),
    badges: [...earned],
    today: (c.today ?? 0) + count("delivered"),
    late: (c.late ?? 0) + count("late"),
    expressTotal: (c.expressTotal ?? 0) + count("late") + count("expressOnTime"),
    expressTimely: timely,
  };
}
