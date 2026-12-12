export const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 6;

export function makeRoomCode(rng: () => number): string {
  return Array.from(
    { length: ROOM_CODE_LENGTH },
    () => ROOM_CODE_ALPHABET[Math.floor(rng() * ROOM_CODE_ALPHABET.length)],
  ).join("");
}

export function normaliseRoomCode(input: string): string | null {
  const compact = input.replace(/[\s-]/g, "");
  if (!/^[A-Za-z0-9]{6}$/.test(compact)) return null;
  const code = compact.toUpperCase();
  return [...code].every((char) => ROOM_CODE_ALPHABET.includes(char)) ? code : null;
}
