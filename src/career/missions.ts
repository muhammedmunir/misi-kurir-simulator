import { MINUTES_PER_DAY } from "@/world/daytime";

export type MissionEvent = "delivered" | "parkedProper" | "expressOnTime" | "codCollected";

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
}

export const DAILY_MISSION_COUNT = 3;

const templates: ReadonlyArray<Omit<Mission, "progress">> = [
  { kind: "delivered", target: 3, rewardMoney: 12, rewardXp: 40 },
  { kind: "parkedProper", target: 2, rewardMoney: 6, rewardXp: 20 },
  { kind: "codCollected", target: 2, rewardMoney: 8, rewardXp: 25 },
  { kind: "expressOnTime", target: 1, rewardMoney: 10, rewardXp: 30 },
];

export const missionLabels: Record<MissionEvent, string> = {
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
  return { day, missions: dailyMissions(day) };
}

export function advanceMission(mission: Mission, event: MissionEvent): Mission {
  return mission.kind === event && !isMissionComplete(mission)
    ? { ...mission, progress: mission.progress + 1 }
    : mission;
}

export function isMissionComplete(mission: Mission): boolean {
  return mission.progress >= mission.target;
}
