import { courierLookOf, isLookCode, lookCode } from "@/data/courier-look";
import { assetUrl } from "@/lib/asset-url";
import { createRoom, joinRoom, leaveRoom, useOnline } from "@/lib/online-client";
import { enterOnlineWorld } from "@/lib/online-world";
import { formatRinggit } from "@/lib/utils";
import { MAX_ROOM_PLAYERS, cleanName, errorText } from "@/online/protocol";
import { normaliseRoomCode } from "@/online/room-code";
import { useSceneStore } from "@/store/game";
import { Scene } from "@/types/scene";
import { SCOOTER_ID, VEHICLE_CATALOG } from "@/vehicles/catalog";
import { useEffect, useRef, useState } from "react";
import { useCharacterSet } from "./3d/character-style";
import { RUPA_BAHARU } from "./3d/rupa";
import { CourierLookPicker, lookLabel } from "./CourierLookPicker";
import "./online-lobby.css";

const nameKey = "mks-online-nama";
const lookKey = "mks-online-look";
/** Ditulis sebaik pemain masuk bilik pertama; selepas itu watak tidak boleh ditukar pada peranti ini. */
const lockKey = "mks-online-look-kekal";

export function OnlineLobby() {
  const navigate = useSceneStore((state) => state.navigate);
  const { status, code, players, you, error, board, reconnecting } = useOnline();
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem(nameKey) ?? "";
    } catch {
      return "";
    }
  });
  const supportsLook = useCharacterSet((s) => s.id === "mini" || s.id === "realistik");
  const [look, setLook] = useState(() => {
    try {
      const stored = localStorage.getItem(lookKey);
      return isLookCode(stored) ? stored : undefined;
    } catch {
      return undefined;
    }
  });
  const [locked, setLocked] = useState(() => {
    try {
      return localStorage.getItem(lockKey) === "1" && isLookCode(localStorage.getItem(lookKey));
    } catch {
      return false;
    }
  });
  const [vehicleId, setVehicleId] = useState(SCOOTER_ID);
  const [roomCode, setRoomCode] = useState("");
  const [validation, setValidation] = useState<{ field: "name" | "code"; text: string }>();
  const heading = useRef<HTMLHeadingElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const inside = status === "dalam-bilik";
  const connecting = status === "menyambung";
  const alert = validation?.text ?? error;

  useEffect(() => {
    if (!connecting) heading.current?.focus();
  }, [connecting]);
  useEffect(() => {
    const cleaned = cleanName(name);
    if (inside && cleaned) {
      try {
        localStorage.setItem(nameKey, cleaned);
      } catch {
        // Sambungan kekal aktif walaupun pelayar menyekat storan nama.
      }
    }
  }, [inside, name]);

  useEffect(() => {
    if (!inside || !supportsLook) return;
    setLocked(true);
    try {
      localStorage.setItem(lookKey, lookCode(courierLookOf(look)));
      localStorage.setItem(lockKey, "1");
    } catch {
      // Tanpa storan, pilihan kekal untuk sesi ini sahaja.
    }
  }, [inside, supportsLook, look]);

  function submit(join: boolean) {
    if (connecting) return;
    useOnline.setState({ error: null });
    const cleaned = cleanName(name);
    if (!cleaned) {
      setValidation({ field: "name", text: errorText("nama") });
      nameInput.current?.focus();
      return;
    }
    const normalized = normaliseRoomCode(roomCode);
    if (join && !normalized) {
      setValidation({ field: "code", text: "Kod bilik mesti 6 aksara (huruf dan nombor)." });
      codeInput.current?.focus();
      return;
    }
    setValidation(undefined);
    if (join && normalized) joinRoom(normalized, cleaned, supportsLook ? look : undefined);
    else void createRoom(cleaned, supportsLook ? look : undefined);
  }

  async function copyCode() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Kod masih boleh disalin secara manual.
    }
  }

  return (
    <section className="online-lobby" aria-label="Main bersama">
      <div className="online-lobby__panel">
        <h1 ref={heading} tabIndex={-1}>
          Main bersama
        </h1>
        {alert && (
          <p id="online-alert" role="alert">
            {alert}
          </p>
        )}
        {inside ? (
          <>
            <div className="online-lobby__invite">
              <div>
                <p id="online-code-label">Kod bilik semasa</p>
                <code aria-labelledby="online-code-label">{code}</code>
              </div>
              <button type="button" onClick={copyCode}>
                Salin kod
              </button>
            </div>
            <output>
              {players.length}/{MAX_ROOM_PLAYERS} pemain
            </output>
            <ul aria-label="Pemain dalam bilik">
              {players.map((player) => {
                const entry = board?.find(([id]) => id === player.id);
                return (
                  <li key={player.id}>
                    {player.name}
                    {player.id === you ? " (anda)" : ""}
                    {entry ? ` · ${entry[1]} parsel · ${formatRinggit(entry[2])}` : ""}
                  </li>
                );
              })}
            </ul>
            <fieldset className="online-lobby__vehicles" role="radiogroup" aria-labelledby="online-vehicle-label">
              <legend id="online-vehicle-label">Kenderaan</legend>
              <div>
                {VEHICLE_CATALOG.map(({ id, name }) => (
                  <label key={id}>
                    <input
                      type="radio"
                      name="online-vehicle"
                      value={id}
                      checked={vehicleId === id}
                      onChange={() => setVehicleId(id)}
                    />
                    {RUPA_BAHARU && (
                      <img
                        src={assetUrl(`aset/kenderaan/kad/${id}.webp`)}
                        width={320}
                        height={200}
                        loading="lazy"
                        alt=""
                      />
                    )}
                    <span>{name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {reconnecting && <output>Menyambung semula…</output>}
            <button
              type="button"
              className="online-lobby__primary"
              disabled={reconnecting}
              onClick={() => {
                const self = players.find((player) => player.id === you);
                if (enterOnlineWorld(vehicleId, self?.name, supportsLook ? look : undefined)) navigate(Scene.GAME);
              }}
            >
              Masuk bandar
            </button>
            <button type="button" onClick={leaveRoom}>
              Keluar bilik
            </button>
          </>
        ) : (
          <>
            <form
              method="post"
              onSubmit={(event) => {
                event.preventDefault();
                submit(true);
              }}
            >
              <label htmlFor="online-name">Nama samaran</label>
              <input
                id="online-name"
                name="nickname"
                autoComplete="nickname"
                ref={nameInput}
                value={name}
                disabled={connecting}
                aria-invalid={validation?.field === "name" || undefined}
                aria-describedby={validation?.field === "name" ? "online-alert" : undefined}
                onChange={(event) => {
                  setName(event.target.value);
                  setValidation(undefined);
                }}
              />
              {supportsLook && locked && (
                <p className="online-lobby__look look-kekal">Watak anda: {lookLabel(look)}. Pilihan ini kekal.</p>
              )}
              {supportsLook && !locked && (
                <fieldset className="online-lobby__look" disabled={connecting}>
                  <CourierLookPicker
                    value={look}
                    onChange={(code) => {
                      setLook(code);
                      try {
                        localStorage.setItem(lookKey, code);
                      } catch {
                        // Pilihan sesi ini masih boleh digunakan tanpa storan.
                      }
                    }}
                  />
                  <p className="look-kekal">Watak tidak boleh ditukar selepas anda masuk bilik pertama.</p>
                </fieldset>
              )}
              <button
                type="button"
                className="online-lobby__primary"
                disabled={connecting}
                onClick={() => submit(false)}
              >
                Cipta bilik
              </button>
              <div className="online-lobby__join">
                <div>
                  <label htmlFor="online-code">Kod bilik</label>
                  <input
                    id="online-code"
                    name="code"
                    ref={codeInput}
                    value={roomCode}
                    maxLength={7}
                    autoCapitalize="characters"
                    inputMode="text"
                    spellCheck={false}
                    disabled={connecting}
                    aria-invalid={validation?.field === "code" || undefined}
                    aria-describedby={validation?.field === "code" ? "online-alert" : undefined}
                    onChange={(event) => {
                      setRoomCode(event.target.value);
                      setValidation(undefined);
                    }}
                  />
                </div>
                <button type="submit" disabled={connecting}>
                  Sertai
                </button>
              </div>
            </form>
            {connecting && <output>Menyambung ke pelayan online…</output>}
            <button
              type="button"
              onClick={() => {
                leaveRoom();
                navigate(Scene.MENU);
              }}
            >
              Kembali
            </button>
          </>
        )}
      </div>
    </section>
  );
}
