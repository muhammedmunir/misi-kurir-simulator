import { create } from "zustand";

export const CHARACTER_LOOKS = [
  { value: "asal", label: "Asal" },
  { value: "padan", label: "Padan dunia" },
  { value: "rata", label: "Rata v2" },
] as const;

export type CharacterLook = (typeof CHARACTER_LOOKS)[number]["value"];

function isCharacterLook(value: unknown): value is CharacterLook {
  return CHARACTER_LOOKS.some((look) => look.value === value);
}

const fromUrl = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("rupa") : null;

// Pratonton sahaja: jangan masukkan pilihan ini ke dalam simpanan pemain.
export const useCharacterLook = create<{ look: CharacterLook }>(() => ({
  look: isCharacterLook(fromUrl) ? fromUrl : "asal",
}));

export function setCharacterLook(look: CharacterLook): void {
  if (isCharacterLook(look)) useCharacterLook.setState({ look });
}
