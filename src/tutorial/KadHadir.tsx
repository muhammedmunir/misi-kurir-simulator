import { UPAH_HADIR } from "@/career/hadir";
import { Ikon } from "@/components/Ikon";
import "./kad-hadir.css";

/** Tujuh petak cop. `menunggu` menandakan petak seterusnya boleh dicop sekarang. */
export function KadHadir({ terkumpul, menunggu = false }: { terkumpul: number; menunggu?: boolean }) {
  return (
    <ol className="kad-hadir" aria-label={`${terkumpul} daripada ${UPAH_HADIR.length} cop terkumpul`}>
      {UPAH_HADIR.map((upah, i) => (
        <li key={upah} data-cop={i < terkumpul ? "ada" : menunggu && i === terkumpul ? "kini" : undefined}>
          {i < terkumpul ? <Ikon nama="siap" saiz={16} /> : <span>RM{upah}</span>}
        </li>
      ))}
    </ol>
  );
}
