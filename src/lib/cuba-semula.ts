/** Gangguan sekejap pada hos (429, 5xx atau rangkaian terputus) tidak patut menggagalkan seluruh bandar. */
const SELA_MS = [400, 1_200, 3_000];
const sementara = (status: number) => status === 429 || status >= 500;

const tunggu = (ms: number, signal?: AbortSignal | null) =>
  new Promise<void>((resolve, reject) => {
    const tamat = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(tamat);
      reject(signal.reason);
    });
  });

/** Bungkus `fetch` supaya fail permainan (GET, asal yang sama) dicuba semula. Permintaan lain tidak disentuh. */
export function denganCubaSemula(asal: typeof fetch, lokasi: string, sela: readonly number[] = SELA_MS): typeof fetch {
  const asalLaman = new URL(lokasi).origin;
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, lokasi);
    const kaedah = init?.method ?? (input instanceof Request ? input.method : "GET");
    if (kaedah.toUpperCase() !== "GET" || url.origin !== asalLaman) return asal(input, init);
    const signal = init?.signal ?? (input instanceof Request ? input.signal : null);
    for (const ms of sela) {
      try {
        const jawapan = await asal(input, init);
        if (!sementara(jawapan.status)) return jawapan;
      } catch (ralat) {
        if (signal?.aborted) throw ralat;
      }
      await tunggu(ms, signal);
    }
    return asal(input, init);
  };
}
