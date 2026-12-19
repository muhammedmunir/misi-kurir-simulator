import { isBulk } from "@/delivery/bulk";
import { COD_WRONG_CHANGE, codChangeOptions, codNote } from "@/delivery/cod";
import { canCollectCustomerCod } from "@/delivery/customer";
import { distinctReceiverName } from "@/delivery/receiver-display";
import { useOnline } from "@/lib/online-client";
import { useOnlineWorld } from "@/lib/online-world";
import { formatRinggit } from "@/lib/utils";
import { useDeliveryStore } from "@/store/delivery";
import type { DeliverySession } from "@/types/delivery";

/** Read-only helper so we can type-check without running the game. */
function getHandoverPacket(session: DeliverySession) {
  if (!session.handover) return null;
  return session.cargo.find((p) => p.id === session.handover?.packetId) ?? null;
}

/** Handover panel rendered inside the HUD overlay. */
export function HandoverPanel() {
  const session = useDeliveryStore((s) => s.session);
  const takeProof = useDeliveryStore((s) => s.takeProof);
  const confirmHandover = useDeliveryStore((s) => s.confirmHandover);
  const collectCod = useDeliveryStore((s) => s.collectCod);
  const reportAbsent = useDeliveryStore((s) => s.reportAbsent);
  const cancelHandover = useDeliveryStore((s) => s.cancelHandover);

  const online = useOnlineWorld((s) => s.active);
  const pending = useOnline((s) => s.pending === "deliver") && online;
  const now = Date.now();

  const preview = useDeliveryStore((s) => s.handoverPreview);
  const handover = preview?.handover ?? session.handover;
  const packet = preview?.packet ?? getHandoverPacket(session);
  if (!handover || !packet) return null;

  const zone = preview?.zone ?? session.nearbyZone;
  const bulk = isBulk(packet);
  const mood = bulk ? "home" : (handover.mood ?? (zone?.receiverHome === false ? "absent" : "home"));
  const receiver = distinctReceiverName(zone?.name, packet.receiverName);
  const canCollect = canCollectCustomerCod(mood);
  const hasProof = handover.proofTaken;
  const isCod = packet.paymentMethod === "cod";
  const codDone = !isCod || handover.codCollected === true;

  return (
    <dialog
      data-cod={isCod || undefined}
      className="wh-panel"
      open
      aria-label="Panel Serah Terima"
      style={{ pointerEvents: "auto" }}
    >
      <h3>Serah Terima</h3>

      {receiver && (
        <div className="wh-panel__row">
          <span className="wh-panel__label">Penerima:</span>
          <span>{receiver}</span>
        </div>
      )}

      <div className="wh-panel__row">
        <span className="wh-panel__label">Alamat:</span>
        <span>{zone?.name ?? "Tidak diketahui"}</span>
      </div>

      <div className="wh-panel__row">
        <span className="wh-panel__label">Penjejakan:</span>
        <span className="wh-panel__mono">{packet.trackingNumber}</span>
      </div>

      <div className="wh-panel__row wh-handover__payment">
        <span className="wh-panel__label">Status:</span>
        <span>{isCod ? `COD ${formatRinggit(packet.codAmount)}` : "Prabayar"}</span>
      </div>

      {mood === "absent" && (
        <>
          <p className="wh-panel__note">Tiada orang di rumah</p>
          {handover.neighbourAvailable && (
            <button
              type="button"
              className="wh-btn wh-btn--primary"
              style={{ minHeight: 48, marginBottom: 8 }}
              onClick={() => confirmHandover(now)}
            >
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
          {isCod && !codDone && (
            <>
              <p className="wh-panel__note">Pelanggan bayar {formatRinggit(codNote(packet.codAmount))}. Berapa baki?</p>
              <div className="wh-cod__options">
                {codChangeOptions(packet.codAmount).map((v) => (
                  <button
                    key={v}
                    type="button"
                    className="wh-btn"
                    style={{ minHeight: 48 }}
                    aria-label={`Baki ${v.toFixed(2)}`}
                    onClick={() => collectCod(v, now)}
                  >
                    {formatRinggit(v)}
                  </button>
                ))}
              </div>
            </>
          )}
          {isCod && codDone && <p className="wh-panel__note">COD diterima: {formatRinggit(packet.codAmount)}</p>}

          <button
            type="button"
            className="wh-btn wh-btn--primary"
            style={{ minHeight: 48, marginBottom: hasProof ? 0 : 8 }}
            onClick={() => {
              takeProof();
            }}
            disabled={!!preview || hasProof}
          >
            {hasProof ? "Bukti: foto diambil" : "Ambil bukti"}
          </button>

          <button
            type="button"
            className="wh-btn wh-btn--primary"
            style={{ minHeight: 48, marginBottom: 8 }}
            onClick={() => {
              confirmHandover(now);
            }}
            disabled={pending || !hasProof || !codDone}
          >
            {mood === "neighbour" ? "Serahkan kepada jiran" : "Serahkan parsel"}
          </button>
        </>
      )}

      {!online && !bulk && mood !== "neighbour" && (
        <button
          type="button"
          className="wh-btn"
          style={{ minHeight: 48, marginBottom: 8 }}
          disabled={!!preview}
          onClick={() => reportAbsent(now)}
        >
          {mood === "refuse" ? "Pelanggan menolak" : "Penerima tiada"}
        </button>
      )}
      {(preview || mood !== "refuse") && (
        <button type="button" className="wh-btn" style={{ minHeight: 48 }} disabled={pending} onClick={cancelHandover}>
          Batal
        </button>
      )}
    </dialog>
  );
}
