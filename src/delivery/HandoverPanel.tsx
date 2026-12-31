import { tahapLangganan } from "@/career/langganan";
import { Ikon } from "@/components/Ikon";
import { Cop, KodBar } from "@/components/KodBar";
import { HAD_IMBAS, MASA_IMBAS, SISI_QR, bayar, bolehQr, corakQr, hentiBayar, mulaBayar } from "@/delivery/bayar";
import { isBulk } from "@/delivery/bulk";
import { COD_WRONG_CHANGE, codChange, codChangeOptions, codNote } from "@/delivery/cod";
import { canCollectCustomerCod } from "@/delivery/customer";
import { distinctReceiverName } from "@/delivery/receiver-display";
import { visitCod, visitPackets } from "@/delivery/visit";
import { useOnline } from "@/lib/online-client";
import { useOnlineWorld } from "@/lib/online-world";
import { useEsc } from "@/lib/use-esc";
import { formatRinggit } from "@/lib/utils";
import { useDeliveryStore } from "@/store/delivery";
import { bidikFoto, useFoto } from "@/store/foto";
import { useGameStateStore } from "@/store/gamestate";
import type { DeliverySession } from "@/types/delivery";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** Read-only helper so we can type-check without running the game. */
function getHandoverPacket(session: DeliverySession) {
  if (!session.handover) return null;
  return session.cargo.find((p) => p.id === session.handover?.packetId) ?? null;
}

/** Pemidang tilik kamera telefon, kemudian foto sebenar serahan ini. */
function FotoBukti({ kunci }: { kunci: string }) {
  const foto = useFoto();
  if (foto.kunci !== kunci) return null;
  if (foto.membidik) return createPortal(<div className="bidik" aria-hidden="true" />, document.body);
  return (
    foto.gambar && <img className="serah__foto" src={foto.gambar} width={480} height={360} alt="Foto bukti serahan" />
  );
}

const LAKAR_QR = corakQr("MISI KURIR")
  .map((gelap, i) => (gelap ? `M${i % SISI_QR} ${Math.floor(i / SISI_QR)}h1v1h-1z` : ""))
  .join("");

/** Handover panel rendered inside the HUD overlay. */
export function HandoverPanel() {
  const session = useDeliveryStore((s) => s.session);
  const takeProof = useDeliveryStore((s) => s.takeProof);
  const confirmHandover = useDeliveryStore((s) => s.confirmHandover);
  const collectCod = useDeliveryStore((s) => s.collectCod);
  const reportAbsent = useDeliveryStore((s) => s.reportAbsent);
  const cancelHandover = useDeliveryStore((s) => s.cancelHandover);

  const online = useOnlineWorld((s) => s.active);
  const kunjungan = useGameStateStore((s) => s.career.langganan);
  const pending = useOnline((s) => s.pending === "deliver") && online;
  const now = Date.now();

  const preview = useDeliveryStore((s) => s.handoverPreview);
  const handover = preview?.handover ?? session.handover;
  const packet = preview?.packet ?? getHandoverPacket(session);
  const bolehBatal = !!handover && !!packet && !pending && (!!preview || handover.mood !== "refuse" || isBulk(packet));
  useEsc(bolehBatal ? cancelHandover : null);
  const serahan = session.handover?.packetId;
  const [imbas, setImbas] = useState<string>();
  const dikutip = session.handover?.codCollected;
  useEffect(() => {
    if (!serahan) return;
    return () => {
      hentiBayar();
      setImbas(undefined);
    };
  }, [serahan]);
  // Pelanggan mengimbas kod; bayarannya tepat, jadi tiada baki.
  useEffect(() => {
    if (!imbas || imbas !== serahan || dikutip) return;
    const mula = performance.now();
    const id = window.setInterval(() => {
      const kini = performance.now();
      if (!(bayar.bermula && kini - bayar.bermula > MASA_IMBAS) && kini - mula < HAD_IMBAS) return;
      const jumlah = visitCod(visitPackets(useDeliveryStore.getState().session));
      collectCod(codChange(jumlah), Date.now());
    }, 100);
    return () => window.clearInterval(id);
  }, [imbas, serahan, dikutip, collectCod]);
  if (!handover || !packet) return null;

  const zone = preview?.zone ?? session.nearbyZone;
  const bulk = isBulk(packet);
  const mood = bulk ? "home" : (handover.mood ?? (zone?.receiverHome === false ? "absent" : "home"));
  const receiver = distinctReceiverName(zone?.name, packet.receiverName);
  const canCollect = canCollectCustomerCod(mood);
  const langganan = !online && !bulk && mood === "home" ? tahapLangganan(kunjungan?.[zone?.id ?? ""]) : undefined;
  const hasProof = handover.proofTaken;
  const packets = preview ? [packet] : visitPackets(session);
  const amount = visitCod(packets);
  const isCod = amount > 0;
  const codDone = !isCod || handover.codCollected === true;

  return (
    <dialog
      data-cod={isCod || undefined}
      className="wh-panel serah"
      open
      data-panel="serah"
      aria-label="Panel Serah Terima"
      style={{ pointerEvents: "auto" }}
    >
      <header className="serah__papan">
        <h3>Serah Terima</h3>
        <p>{zone?.name ?? "Alamat tidak diketahui"}</p>
      </header>

      <div className="serah__kod">
        <KodBar teks={packet.trackingNumber} />
      </div>

      {receiver && (
        <div className="wh-panel__row">
          <span className="wh-panel__label">Penerima:</span>
          <span>
            {receiver}
            {langganan && ` · ${langganan.nama}, tip ${formatRinggit(langganan.tip)}`}
          </span>
        </div>
      )}

      <div className="wh-panel__row">
        <span className="wh-panel__label">{packets.length > 1 ? `${packets.length} parsel:` : "Penjejakan:"}</span>
        <span className="wh-panel__mono">
          {packets.map((p) => (
            <span key={p.id} className="serah__nombor">
              {p.trackingNumber}
            </span>
          ))}
        </span>
      </div>

      <div className="wh-panel__row wh-handover__payment">
        <span className="wh-panel__label">Bayaran:</span>
        <span>{isCod ? `COD ${formatRinggit(amount)}` : "Prabayar"}</span>
      </div>

      {packets.some((p) => p.pecah) && (
        <p className="wh-panel__note">Isi parsel pecah dalam kemalangan: bayaran separuh</p>
      )}

      {mood === "absent" && (
        <>
          <p className="wh-panel__note">Tiada orang menjawab</p>
          {handover.neighbourAvailable && (
            <button type="button" className="wh-btn wh-btn--primary serah__jiran" onClick={() => confirmHandover(now)}>
              Tinggal pada jiran
            </button>
          )}
        </>
      )}
      {mood === "refuse" && <p className="wh-panel__note">Pelanggan menolak parsel</p>}
      {canCollect && (
        <>
          {(online || session.interactionMessage === COD_WRONG_CHANGE) && session.interactionMessage && (
            <output className="wh-panel__msg">{session.interactionMessage}</output>
          )}
          {isCod && !codDone && imbas === packet.id && (
            <div className="serah__qr">
              <svg viewBox={`0 0 ${SISI_QR} ${SISI_QR}`} aria-hidden="true">
                <path d={LAKAR_QR} />
              </svg>
              <output>
                <strong>{formatRinggit(amount)}</strong>
                Pelanggan sedang mengimbas kod QR anda
              </output>
            </div>
          )}
          {isCod && !codDone && imbas !== packet.id && (
            <>
              <p className="wh-panel__note">Pelanggan bayar {formatRinggit(codNote(amount))}. Berapa baki?</p>
              <div className="wh-cod__options">
                {codChangeOptions(amount).map((v) => (
                  <button
                    key={v}
                    type="button"
                    className="wh-btn"
                    aria-label={`Baki ${v.toFixed(2)}`}
                    onClick={() => collectCod(v, now)}
                  >
                    {formatRinggit(v)}
                  </button>
                ))}
              </div>
              {!preview && bolehQr(packet.trackingNumber) && (
                <button
                  type="button"
                  className="wh-btn serah__guna-qr"
                  onClick={() => {
                    mulaBayar("qr", amount);
                    setImbas(packet.id);
                  }}
                >
                  Terima bayaran QR
                </button>
              )}
            </>
          )}
          {isCod && codDone && (
            <p className="serah__terima">
              COD diterima: {formatRinggit(amount)} <Cop>Dibayar</Cop>
            </p>
          )}

          {hasProof && <FotoBukti kunci={packet.id} />}
          <button
            type="button"
            className={`wh-btn ${codDone ? "wh-btn--primary" : ""}`}
            onClick={() => {
              takeProof();
              bidikFoto(packet.id);
            }}
            disabled={!!preview || hasProof}
          >
            {hasProof ? (
              <>
                <Ikon nama="siap" saiz={18} /> Bukti: foto diambil
              </>
            ) : (
              "Ambil bukti"
            )}
          </button>

          <button
            type="button"
            className="wh-btn wh-btn--primary"
            onClick={() => {
              confirmHandover(now);
            }}
            disabled={pending || !hasProof || !codDone}
          >
            {mood === "neighbour" ? "Serahkan kepada jiran" : "Serahkan parsel"}
          </button>
        </>
      )}

      <div className="serah__lain">
        {!online && !bulk && !packet.makanan && mood !== "neighbour" && (
          <button
            type="button"
            // Tanpa jiran atau penerima, inilah satu-satunya langkah seterusnya.
            className={`wh-btn ${mood === "refuse" || (mood === "absent" && !handover.neighbourAvailable) ? "wh-btn--primary" : "wh-btn--sunyi"}`}
            disabled={!!preview}
            onClick={() => reportAbsent(now)}
          >
            {mood === "refuse" ? "Pelanggan menolak" : "Penerima tiada"}
          </button>
        )}
        {(preview || mood !== "refuse") && (
          <button type="button" className="wh-btn wh-btn--sunyi" disabled={pending} onClick={cancelHandover}>
            Batal
          </button>
        )}
      </div>
    </dialog>
  );
}
