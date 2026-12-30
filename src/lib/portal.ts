import { create } from "zustand";

/**
 * Binaan untuk portal permainan (`npm run build:portal`). Portal melarang log masuk luar, derma, pautan ke tempat
 * lain dan butang skrin penuh sendiri, dan menyediakan bingkai serta putaran skrinnya sendiri.
 */
export const PORTAL = import.meta.env.VITE_PORTAL === "1";

/** Portal menyenyapkan permainan dari luar; ia mengatasi tetapan bunyi pemain. */
export const useBisu = create<{ bisu: boolean }>(() => ({ bisu: false }));
