import { Ikon } from "@/components/Ikon";
import { useEffect, useState } from "react";
import { bacaArahan } from "./arahan";

export function NavArrow() {
  const [papan, setPapan] = useState(bacaArahan);
  useEffect(() => {
    const id = setInterval(() => {
      const kini = bacaArahan();
      setPapan((lama) =>
        kini &&
        lama &&
        kini.name === lama.name &&
        kini.dist === lama.dist &&
        kini.ikon === lama.ikon &&
        kini.arahan === lama.arahan &&
        Math.abs(kini.turn - lama.turn) <= 0.05
          ? lama
          : kini,
      );
    }, 100);
    return () => clearInterval(id);
  }, []);

  if (!papan) return null;
  return (
    <div className="nav-hud">
      <div className="nav-hud__arrow" style={{ transform: `rotate(${papan.turn}rad)` }} data-nav-arrow>
        <Ikon nama={papan.ikon} saiz={30} />
      </div>
      <div className="nav-hud__teks">
        {papan.arahan && <span className="nav-hud__arahan">{papan.arahan}</span>}
        <span className="nav-hud__target">{papan.name}</span>
      </div>
      <span className="nav-hud__dist">{papan.dist}</span>
    </div>
  );
}
