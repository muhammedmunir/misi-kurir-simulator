import { type ReactNode, Suspense, useEffect, useState } from "react";

const SELANG_MS = 40;

function Tanda({ siap }: { siap: () => void }) {
  useEffect(() => siap(), [siap]);
  return null;
}

/**
 * Suspense untuk model yang wajib ada sebelum tirai dibuka. React menahan setiap pendedahan Suspense sekurang-kurangnya
 * 300 ms selepas yang sebelumnya, jadi trafik, kereta, kurier dan kenderaan masuk satu demi satu. Kemas kini biasa
 * tidak ditahan: selagi kandungan menggantung, cuba semula melalui kemas kini.
 */
export function Segera({ children }: { children: ReactNode }) {
  const [, cuba] = useState(0);
  const [siap, setSiap] = useState(false);
  const [tandakan] = useState(() => () => setSiap(true));
  useEffect(() => {
    if (siap) return;
    const id = window.setInterval(() => cuba((n) => n + 1), SELANG_MS);
    return () => window.clearInterval(id);
  }, [siap]);
  return (
    <Suspense fallback={null}>
      {children}
      <Tanda siap={tandakan} />
    </Suspense>
  );
}
