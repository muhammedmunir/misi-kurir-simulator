/// <reference types="vite/client" />
/**
 * Sumber pengawal pemain untuk kontrak yang menyemak kod (Pelan 039, ditulis oleh perancang).
 * `PlayerController.tsx` dipecah kepada modul dalam `src/components/3d/player/`; kontrak membaca
 * gabungan semua fail itu supaya semakan yang sama terus berlaku tanpa mengira fail mana memegang kod.
 * C9 TIDAK boleh menyunting fail ini.
 */
import controllerSrc from "@/components/3d/PlayerController.tsx?raw";

const modules = import.meta.glob("/src/components/3d/player/**/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export const playerSrc = [
  controllerSrc,
  ...Object.entries(modules)
    .filter(([file]) => !/\.test\.tsx?$/.test(file))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, src]) => src),
].join("\n");
