/** Satu sambungan IPv6 biasanya mendapat seluruh blok /64, jadi blok itu dikira sebagai satu alamat. */
export function kunciIp(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [kiri, kanan] = ip.toLowerCase().split("::");
  const awal = kiri ? kiri.split(":") : [];
  const akhir = kanan ? kanan.split(":") : [];
  const penuh =
    kanan === undefined ? awal : [...awal, ...Array(Math.max(0, 8 - awal.length - akhir.length)).fill("0"), ...akhir];
  return `${penuh
    .slice(0, 4)
    .map((b) => b.replace(/^0+(?=.)/, ""))
    .join(":")}::/64`;
}

export function createLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>();
  const cutoff = (now: number) => now - windowMs;
  let nextCleanup = Number.NEGATIVE_INFINITY;
  return {
    hit(key: string, now: number): boolean {
      const since = cutoff(now);
      if (now >= nextCleanup) {
        for (const [oldKey, times] of hits) {
          if (times[times.length - 1] <= since) hits.delete(oldKey);
        }
        nextCleanup = now + windowMs;
      }
      const recent = hits.get(key)?.filter((time) => time > since) ?? [];
      if (recent.length >= limit) return false;
      recent.push(now);
      hits.set(key, recent);
      return true;
    },
    /** Sudah mencapai had, tanpa merekodkan cubaan ini. */
    penuh(key: string, now: number): boolean {
      const since = cutoff(now);
      return (hits.get(key)?.filter((time) => time > since).length ?? 0) >= limit;
    },
    clear(key: string) {
      hits.delete(key);
    },
  };
}
