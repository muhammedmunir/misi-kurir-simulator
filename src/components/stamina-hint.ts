export function staminaHint({
  touch,
  exhausted,
  carrying,
}: { touch: boolean; exhausted: boolean; carrying: boolean }): string {
  if (exhausted) return "";
  if (carrying) return "Membawa barang: tidak boleh lari";
  return touch ? "Tahan Lari" : "Tahan Shift untuk lari";
}
