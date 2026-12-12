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
    clear(key: string) {
      hits.delete(key);
    },
  };
}
