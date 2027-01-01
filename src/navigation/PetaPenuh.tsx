import { playerState } from "@/components/3d/PlayerController";
import { Ikon, type NamaIkon } from "@/components/Ikon";
import { DELIVERY_ZONES, pendingCargo } from "@/lib/delivery-system";
import { useOnline } from "@/lib/online-client";
import { remoteColor, remoteView } from "@/lib/online-remotes";
import { useOnlineWorld } from "@/lib/online-world";
import { isProfileOpen, setMapOpen } from "@/lib/profile-panel";
import { IKON_TEMPAT, type JenisTempat, type Tempat as TempatMalam, tempatTerbuka, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { DeliverySession, DeliveryZone } from "@/types/delivery";
import { useCharging } from "@/vehicles/charge-session";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS, useFuelStation } from "@/vehicles/fuel-stations";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useIkut } from "./ikut-pemain";
import { type Titik, cariLaluan, panjang } from "./laluan";
import { laluanSemasa, pintuMasuk } from "./laluan-semasa";
import { lukisBandar, lukisIkon, lukisKawan, lukisLaluan, lukisPemain } from "./lukis-bandar";
import { formatDistance } from "./nav";

interface Tempat {
  /** Boleh dijadikan sasaran papan arah. */
  lawat?: TempatMalam;
  id: string;
  nama: string;
  jenis: string;
  ikon: NamaIkon;
  titik: Titik;
  masuk: Titik;
}

const zon = (z: DeliveryZone): Tempat => ({
  id: z.id,
  nama: z.name,
  jenis: z.type === "pickup" ? "Ambil parsel dan pengedar" : (z.description ?? "Alamat penghantaran"),
  ikon: z.type === "pickup" ? "gudang" : "pin",
  titik: z.lot ?? z.position,
  masuk: pintuMasuk(z),
});
const stesen = (nama: string, titik: Titik, ikon: NamaIkon, jenis: string): Tempat => ({
  id: nama,
  nama,
  jenis,
  ikon,
  titik,
  masuk: titik,
});
const TEMPAT: Tempat[] = [
  ...DELIVERY_ZONES.map(zon),
  ...INDUSTRIAL_ZONES.map(zon),
  ...FUEL_STATIONS.map((s) => stesen(s.name, s.position, "minyak", "Isi minyak")),
  ...CHARGE_STATIONS.map((s) =>
    stesen(s.name, s.position, "bateri", s.kind === "cas" ? "Cas kenderaan elektrik" : "Tukar bateri motosikal"),
  ),
];
const JENIS: Record<JenisTempat, string> = {
  rumah: "Tidur selepas 9 malam",
  bengkel: "Naik taraf dan servis",
  gunting: "Tukar gaya rambut dan misai",
  butik: "Beli baju dan tudung",
  gerai: "Makan untuk tenaga lebih tahan",
  foto: "Sudut bergambar",
  kiriman: "Ambil kiriman pelanggan",
  acara: "Acara musim ini",
  din: "Naik taraf gudang",
  penjual: "Beli kenderaan",
  bantuan: "Bantuan jalan",
  stesen: "Isi tenaga kenderaan",
};
/** Main bersama tidak mempunyai pengedar, minyak atau cas. */
const TEMPAT_ONLINE = TEMPAT.filter((t) => t.ikon !== "minyak" && t.ikon !== "bateri").map((t) =>
  t.ikon === "gudang" ? { ...t, jenis: "Ambil parsel" } : t,
);
/** Bilik sewa dan bengkel solo sahaja; gerai terbuka dalam kedua-dua mod. */
const semuaTempat = (online: boolean): Tempat[] => [
  ...(online ? TEMPAT_ONLINE : TEMPAT),
  ...tempatTerbuka(online).map((t) => ({
    ...stesen(t.nama, t.position, IKON_TEMPAT[t.jenis], JENIS[t.jenis]),
    id: `lawat-${t.nama}`,
    masuk: t.parking,
    lawat: t,
  })),
];
const HAD = { min: 0.45, max: 7 };

/** Alamat parsel yang menunggu, ikut giliran, dengan bilangan parsel. */
function giliran(session: DeliverySession) {
  const kira = new Map<string, number>();
  for (const p of pendingCargo(session)) {
    const id = session.targets[p.id];
    if (id) kira.set(id, (kira.get(id) ?? 0) + 1);
  }
  return [...kira].flatMap(([id, bil]) => {
    const t = TEMPAT.find((x) => x.id === id);
    return t ? [{ ...t, bil }] : [];
  });
}

/** Semua parsel ke alamat ini dihantar dahulu; susunan yang lain kekal. Papan arah kembali kepada penghantaran. */
function dahulukan(id: string) {
  useTempat.setState({ tuju: null });
  useDeliveryStore.setState(({ session }) => {
    const ke = (p: { id: string }) => session.targets[p.id] === id;
    return { session: { ...session, cargo: [...session.cargo.filter(ke), ...session.cargo.filter((p) => !ke(p))] } };
  });
}

export function PetaPenuh({ onTutup }: { onTutup: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const kanvas = useRef<HTMLCanvasElement>(null);
  /** Pusat pandangan (meter dunia) dan skala (piksel CSS semeter). */
  const pandang = useRef({ x: 0, z: 0, k: 0 });
  const [pilih, setPilih] = useState<string | null>(null);
  const session = useDeliveryStore((s) => s.session);
  const butaWarna = useGameStateStore((s) => s.settings.colorblindMode);
  const online = useOnlineWorld((s) => s.active);
  const ramai = useOnline((s) => s.players.length > 1);
  const hantar = useMemo(() => giliran(session), [session]);
  const pemain = playerState.getPosition();
  const jarak = (t: Tempat) => formatDistance(panjang(cariLaluan({ x: pemain.x, z: pemain.z }, t.masuk)));
  const tempat = useMemo(() => semuaTempat(online), [online]);
  const kemudahan = tempat.filter((t) => t.ikon !== "pin");
  const tuju = useTempat((s) => s.tuju);
  const dipilih = tempat.find((t) => t.id === pilih);
  const ikut = useIkut((s) => s.id);
  // Pemain lain bergerak semasa peta dibuka, jadi jaraknya dikira semula setiap saat.
  const [, detik] = useState(0);
  useEffect(() => {
    if (!ramai) return;
    const id = window.setInterval(() => detik((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [ramai]);
  const kawan = remoteView.current.map((r) => ({ ...r, jarak: Math.hypot(r.x - pemain.x, r.z - pemain.z) }));
  kawan.sort((a, b) => a.jarak - b.jarak);

  useEffect(() => {
    dialog.current?.showModal();
    setMapOpen(true);
    return () => setMapOpen(false);
  }, []);

  const lukis = useRef(() => {});
  useLayoutEffect(() => {
    lukis.current = () => {
      const c = kanvas.current;
      const ctx = c?.getContext("2d");
      if (!c || !ctx || !c.clientWidth) return;
      const w = c.clientWidth;
      const h = c.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      const p = playerState.getPosition();
      const v = pandang.current;
      if (!v.k) Object.assign(v, { x: p.x, z: p.z, k: Math.min(HAD.max, Math.max(HAD.min, Math.min(w, h) / 230)) });
      const skrin = (t: Titik) => ({ x: w / 2 + (t.x - v.x) * v.k, y: h / 2 + (t.z - v.z) * v.k });
      ctx.setTransform(v.k * dpr, 0, 0, v.k * dpr, (w / 2 - v.x * v.k) * dpr, (h / 2 - v.z * v.k) * dpr);
      lukisBandar(ctx);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const tebal = Math.min(9, Math.max(4, v.k * 3));
      lukisLaluan(ctx, laluanSemasa().map(skrin), tebal);
      if (dipilih && (tuju || dipilih.id !== hantar[0]?.id)) {
        // Laluan ke tempat yang dilihat: putus-putus, supaya tidak dikelirukan dengan laluan tugas.
        ctx.setLineDash([2, tebal * 1.6]);
        ctx.strokeStyle = "#151515";
        ctx.lineWidth = tebal * 0.7;
        ctx.lineCap = "round";
        ctx.beginPath();
        cariLaluan({ x: p.x, z: p.z }, dipilih.masuk)
          .map(skrin)
          .forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const aktif = new Set(hantar.map((t) => t.id));
      const utama = (t: Tempat) =>
        t.id === pilih ? 0 : t.id === hantar[0]?.id ? 1 : aktif.has(t.id) ? 2 : t.ikon === "pin" ? 4 : 3;
      const susun = [...tempat].sort((a, b) => utama(a) - utama(b));
      const hijau = butaWarna ? "#8cc4ff" : "#8fe0b5";
      for (const t of [...susun].reverse()) {
        const q = skrin(t.titik);
        const kini = aktif.has(t.id);
        const saiz = (kini || t.id === pilih ? 30 : t.ikon === "pin" ? 20 : 26) * (v.k < 0.8 ? 0.75 : 1);
        lukisIkon(
          ctx,
          t.ikon,
          q.x,
          q.y,
          saiz,
          kini ? "#ffc21a" : t.ikon === "gudang" ? hijau : t.ikon === "pin" ? "#c6c6c6" : "#ffffff",
          "#151515",
        );
      }

      // Nama: yang penting dahulu; nama yang akan bertindih ditinggalkan.
      const guna: [number, number, number, number][] = [];
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.lineJoin = "round";
      for (const t of susun) {
        if (utama(t) > 2 && v.k < 1.3) continue;
        const q = skrin(t.titik);
        ctx.font = `600 ${utama(t) < 3 ? 15 : 13}px "Barlow Semi Condensed", system-ui, sans-serif`;
        const l = ctx.measureText(t.nama).width / 2 + 4;
        const y = q.y + 17;
        const kotak: (typeof guna)[number] = [q.x - l, y, q.x + l, y + 18];
        if (guna.some((g) => kotak[0] < g[2] && g[0] < kotak[2] && kotak[1] < g[3] && g[1] < kotak[3])) continue;
        guna.push(kotak);
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 4;
        ctx.strokeText(t.nama, q.x, y);
        ctx.fillStyle = "#151515";
        ctx.fillText(t.nama, q.x, y);
      }

      for (const r of remoteView.current) {
        const q = skrin(r);
        lukisKawan(ctx, q.x, q.y, Math.PI - r.h, remoteColor(r.id), 1.15);
        ctx.font = '700 14px "Barlow Semi Condensed", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 4;
        ctx.strokeText(r.name, q.x, q.y + 13);
        ctx.fillStyle = "#151515";
        ctx.fillText(r.name, q.x, q.y + 13);
      }
      const q = skrin(p);
      // Peta: x dunia ke kanan, z ke bawah; arah hadapan ialah (sin h, cos h).
      lukisPemain(ctx, q.x, q.y, Math.PI - playerState.getHeading(), 1.35);
    };
    lukis.current();
  });

  useEffect(() => {
    const semula = () => lukis.current();
    const saiz = new ResizeObserver(semula);
    if (kanvas.current) saiz.observe(kanvas.current);
    void document.fonts?.ready.then(semula);
    // Pemain lain bergerak semasa peta dibuka.
    const id = ramai ? window.setInterval(semula, 200) : 0;
    return () => {
      saiz.disconnect();
      window.clearInterval(id);
    };
  }, [ramai]);

  const zum = (faktor: number, titik?: { x: number; y: number }) => {
    const c = kanvas.current;
    if (!c) return;
    const v = pandang.current;
    const k = Math.min(HAD.max, Math.max(HAD.min, v.k * faktor));
    const dx = titik ? titik.x - c.clientWidth / 2 : 0;
    const dy = titik ? titik.y - c.clientHeight / 2 : 0;
    // Titik di bawah kursor kekal di tempatnya.
    v.x += dx / v.k - dx / k;
    v.z += dy / v.k - dy / k;
    v.k = k;
    lukis.current();
  };
  const pergi = (t: Titik) => {
    Object.assign(pandang.current, { x: t.x, z: t.z });
    lukis.current();
  };
  const anjak = (x: number, z: number) => {
    const v = pandang.current;
    v.x = Math.min(320, Math.max(-200, v.x + x / v.k));
    v.z = Math.min(200, Math.max(-200, v.z + z / v.k));
    lukis.current();
  };

  // Roda tetikus: pendengar pasif React tidak boleh menghalang tatal halaman.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `zum` hanya membaca rujukan
  useEffect(() => {
    const c = kanvas.current;
    if (!c) return;
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      zum(Math.exp(-e.deltaY * 0.0015), { x: e.offsetX, y: e.offsetY });
    };
    c.addEventListener("wheel", roda, { passive: false });
    return () => c.removeEventListener("wheel", roda);
  }, []);

  const jari = useRef(new Map<number, { x: number; y: number }>());
  const gerak = useRef(0);
  const setempat = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const lepas = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = jari.current.get(e.pointerId);
    jari.current.delete(e.pointerId);
    if (!p || gerak.current > 8 || e.type !== "pointerup") return;
    const v = pandang.current;
    const c = e.currentTarget;
    let dekat: { id: string; d: number } | null = null;
    for (const t of tempat) {
      const d = Math.hypot(
        c.clientWidth / 2 + (t.titik.x - v.x) * v.k - p.x,
        c.clientHeight / 2 + (t.titik.z - v.z) * v.k - p.y,
      );
      if (d < 28 && (!dekat || d < dekat.d)) dekat = { id: t.id, d };
    }
    setPilih(dekat?.id ?? null);
  };

  const baris = (t: Tempat & { bil?: number }, seterusnya = false) => (
    <li key={t.id}>
      <button
        type="button"
        aria-pressed={pilih === t.id}
        onClick={() => {
          setPilih(t.id);
          pergi(t.titik);
        }}
      >
        <span className="peta__tanda" data-jenis={t.bil ? "parsel" : t.ikon}>
          <Ikon nama={t.ikon} saiz={18} />
        </span>
        <span className="peta__nama">
          {t.nama}
          <small>
            {t.bil ? `${t.bil} parsel${seterusnya ? ", seterusnya" : ""}` : t.jenis} · {jarak(t)}
          </small>
        </span>
      </button>
    </li>
  );

  return (
    <dialog
      ref={dialog}
      className="peta"
      aria-label="Peta bandar"
      onClose={onTutup}
      onKeyDown={(e) => {
        const langkah = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key];
        if (e.code === "KeyM") {
          // Kekunci yang masih ditahan selepas membuka peta tidak menutupnya.
          if (!e.repeat) dialog.current?.close();
        } else if (langkah && e.target === kanvas.current) anjak(langkah[0], langkah[1]);
        else if (e.key === "+" || e.key === "=") zum(1.35);
        else if (e.key === "-") zum(1 / 1.35);
        else return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div className="peta__kanvas">
        <canvas
          ref={kanvas}
          tabIndex={0}
          role="img"
          aria-label="Peta jalan bandar. Kekunci anak panah menganjak, tambah dan tolak mengezum."
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            if (!jari.current.size) gerak.current = 0;
            jari.current.set(e.pointerId, setempat(e));
          }}
          onPointerMove={(e) => {
            const lama = jari.current.get(e.pointerId);
            if (!lama) return;
            const kini = setempat(e);
            const lain = [...jari.current].find(([id]) => id !== e.pointerId)?.[1];
            gerak.current += Math.hypot(kini.x - lama.x, kini.y - lama.y);
            jari.current.set(e.pointerId, kini);
            if (lain) {
              const d = Math.hypot(lama.x - lain.x, lama.y - lain.y);
              if (d > 10)
                zum(Math.hypot(kini.x - lain.x, kini.y - lain.y) / d, {
                  x: (kini.x + lain.x) / 2,
                  y: (kini.y + lain.y) / 2,
                });
              anjak((lama.x - kini.x) / 2, (lama.y - kini.y) / 2);
            } else anjak(lama.x - kini.x, lama.y - kini.y);
          }}
          onPointerUp={lepas}
          onPointerCancel={lepas}
        />
        <div className="peta__zum">
          <button type="button" className="butang-ikon" aria-label="Zum masuk" onClick={() => zum(1.5)}>
            <Ikon nama="tambah" />
          </button>
          <button type="button" className="butang-ikon" aria-label="Zum keluar" onClick={() => zum(1 / 1.5)}>
            <Ikon nama="tolak" />
          </button>
          <button type="button" className="butang-ikon" aria-label="Ke lokasi saya" onClick={() => pergi(pemain)}>
            <Ikon nama="lokasi" />
          </button>
        </div>
      </div>

      <aside className="peta__sisi">
        <header>
          <h2>Peta</h2>
          <button type="button" className="butang-ikon" aria-label="Tutup peta" onClick={() => dialog.current?.close()}>
            <Ikon nama="tutup" />
          </button>
        </header>
        {dipilih && (
          <div className="peta__pilihan">
            <strong>{dipilih.nama}</strong>
            <p>
              {dipilih.jenis}. {jarak(dipilih)} ikut jalan.
            </p>
            {!online && hantar.some((t, i) => (i > 0 || tuju) && t.id === dipilih.id) && (
              <button type="button" className="wh-btn wh-btn--primary" onClick={() => dahulukan(dipilih.id)}>
                Hantar ke sini dahulu
              </button>
            )}
            {dipilih.lawat && (
              <button
                type="button"
                className="wh-btn wh-btn--primary"
                aria-pressed={tuju === dipilih.lawat}
                onClick={() => useTempat.setState({ tuju: tuju === dipilih.lawat ? null : (dipilih.lawat ?? null) })}
              >
                {tuju === dipilih.lawat ? "Batalkan arah" : "Tunjuk jalan ke sini"}
              </button>
            )}
          </div>
        )}
        <div className="peta__senarai">
          {kawan.length > 0 && (
            <>
              <h3>Pemain lain</h3>
              <ul>
                {kawan.map((r) => (
                  <li key={r.id} className="peta__kawan">
                    <button type="button" onClick={() => pergi(r)}>
                      <span className="peta__tanda" style={{ background: remoteColor(r.id) }}>
                        <Ikon nama={r.vk === "kaki" ? "orang" : (r.vk as NamaIkon)} saiz={18} />
                      </span>
                      <span className="peta__nama">
                        {r.name}
                        <small>{formatDistance(r.jarak)} dari anda</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="butang-ikon"
                      aria-pressed={ikut === r.id}
                      aria-label={`Tunjuk jalan ke ${r.name}`}
                      onClick={() => useIkut.setState({ id: ikut === r.id ? null : r.id })}
                    >
                      <Ikon nama="lurus" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <h3>Penghantaran</h3>
          {hantar.length ? (
            <ul>{hantar.map((t, i) => baris(t, i === 0))}</ul>
          ) : (
            <p className="nota">Tiada parsel dalam kenderaan. Ambil parsel di gudang.</p>
          )}
          <h3>Kemudahan</h3>
          <ul>{kemudahan.map((t) => baris(t))}</ul>
        </div>
      </aside>
    </dialog>
  );
}

/** Peta tidak dibuka di atas panel lain. */
function bolehBuka(): boolean {
  const { session, handoverPreview, playerPos } = useDeliveryStore.getState();
  return !(
    isProfileOpen() ||
    session.panelOpen ||
    session.handover ||
    session.summary ||
    handoverPreview ||
    !playerPos ||
    useFuelStation.getState().station ||
    useCharging.getState().station
  );
}

/** Peta mini itu sendiri ialah butang peta penuh; kekunci M membuka peta yang sama. */
export function ButangPeta({ children }: { children: ReactNode }) {
  const [buka, setBuka] = useState(false);
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if (e.code !== "KeyM" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.matches("input, textarea, select")) return;
      if (bolehBuka()) setBuka(true);
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, []);
  return (
    <>
      <button
        type="button"
        className="minimap__butang"
        aria-label="Buka peta"
        aria-keyshortcuts="m"
        title="Buka peta (M)"
        onClick={(e) => {
          // Fokus yang kembali ke sini akan membuka peta semula apabila pemain menekan Space.
          e.currentTarget.blur();
          if (bolehBuka()) setBuka(true);
        }}
      >
        {children}
        <span className="minimap__tanda" aria-hidden="true">
          <Ikon nama="peta" saiz={14} />
          <kbd>M</kbd>
        </span>
      </button>
      {buka && createPortal(<PetaPenuh onTutup={() => setBuka(false)} />, document.body)}
    </>
  );
}
