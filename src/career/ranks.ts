import type { Player } from "@/types/game";
import { kosLevel, tahapDaripada } from "./tahap";

export const grades = [
  { name: "Kurier Pelatih", level: 1, rep: 0, bonus: 0 },
  { name: "Kurier", level: 2, rep: 5, bonus: 5 },
  { name: "Kurier Kanan", level: 4, rep: 20, bonus: 10 },
  { name: "Ketua Pasukan", level: 6, rep: 45, bonus: 15 },
  { name: "Pengurus Hab", level: 9, rep: 80, bonus: 25 },
] as const;
export function rank(p?: Pick<Player, "level" | "reputation"> | null) {
  let i = 0;
  while (p && i + 1 < grades.length && p.level >= grades[i + 1].level && p.reputation >= grades[i + 1].rep) i++;
  return i;
}
export function basePay(amount: number, grade = 0) {
  return amount * (1 + (grades[grade]?.bonus ?? 0) / 100);
}
export function nextStep(p: Player) {
  const next = grades[rank(p) + 1];
  if (!next) return "Pangkat tertinggi dicapai";
  let xp = 0;
  for (let i = Math.max(1, p.level); i < next.level; i++) xp += kosLevel(i);
  const baki = [
    xp > p.xp && `${xp - p.xp} XP`,
    next.rep > p.reputation && `${next.rep - p.reputation} mata reputasi`,
  ].filter(Boolean);
  return `${next.name} · Baki ${baki.join(" dan ")}`;
}

// Bilik hanya menerima serahan berjaya. Dua mata reputasi asas setiap satu.
export function roomGrade(xp: number, delivered: number) {
  return grades[rank({ level: tahapDaripada(xp).level, reputation: 2 * delivered })].name;
}
