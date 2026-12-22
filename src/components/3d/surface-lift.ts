/** Ketinggian permukaan lukisan; rupa baharu memasangnya apabila dimuat, rupa asas kekal rata. */
type Surface = (x: number, z: number) => number;
let surface: Surface | null = null;

export function setSurface(next: Surface | null): void {
  surface = next;
}

let grass: ((x: number, z: number) => boolean) | null = null;
export function pasangRumput(next: typeof grass): void {
  grass = next;
}
/** Tanah berumput di bawah titik ini; rupa asas sentiasa memulangkan `false`. */
export const onGrass = (x: number, z: number): boolean => grass?.(x, z) ?? false;

/** Tambahan ketinggian di atas `base`, iaitu aras yang sudah digunakan oleh objek itu. */
export function surfaceLift(x: number, z: number, base = 0): number {
  return surface ? surface(x, z) - base : 0;
}
