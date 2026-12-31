/**
 * Kanvas kepada fail JPEG, serta-merta. `toBlob` menunggu masa lapang pelayar, dan sementara dunia 3D dilukis masa itu
 * tidak pernah tiba: di Poco M8 Pro gambar hanya siap selepas 4.2 saat.
 */
export function kanvasKeFail(kanvas: HTMLCanvasElement, nama: string, mutu = 0.9): File | null {
  const [kepala, isi] = kanvas.toDataURL("image/jpeg", mutu).split(",");
  if (!isi || !kepala.includes("image/jpeg")) return null;
  const bait = Uint8Array.from(atob(isi), (h) => h.charCodeAt(0));
  return new File([bait], nama, { type: "image/jpeg" });
}
