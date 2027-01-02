import { isLookCode, watakSama } from "@/data/courier-look";
import { KUNCI_WATAK, KUNCI_WATAK_TETAP } from "@/data/watak-online";
import { createRoom, joinPublic, joinRoom, leaveRoom, useOnline } from "@/lib/online-client";
import { enterOnlineWorld } from "@/lib/online-world";
import { kodDaripadaPautan, pautanWhatsApp } from "@/lib/pautan-bilik";
import { KUNCI_NAMA, selaraskan } from "@/lib/selaras";
import { useEsc } from "@/lib/use-esc";
import { formatRinggit } from "@/lib/utils";
import { MAX_ROOM_PLAYERS, cleanName, errorText } from "@/online/protocol";
import { normaliseRoomCode } from "@/online/room-code";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { usePentas } from "@/store/pentas";
import { Scene } from "@/types/scene";
import { SCOOTER_ID, VEHICLE_CATALOG } from "@/vehicles/catalog";
import { useEffect, useRef, useState } from "react";
import { useCharacterSet } from "./3d/character-style";
import { RUPA_BAHARU } from "./3d/rupa";
import { CourierLookPicker, LOOK_MULA, lookLabel } from "./CourierLookPicker";
import { Ikon } from "./Ikon";
import { GambarKenderaan, KemajuanOnline } from "./OnlineKemajuan";
import { Pautan } from "./Pautan";
import { PratontonKurier } from "./PratontonKurier";
import { useSeretKurier } from "./seret-kurier";
import "./online-lobby.css";

/** Ditulis sebaik pemain masuk bilik pertama; selepas itu watak tidak boleh ditukar pada peranti ini. */

export function OnlineLobby() {
  const navigate = useSceneStore((state) => state.navigate);
  const { status, code, players, you, error, board, reconnecting, profil } = useOnline();
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem(KUNCI_NAMA) ?? "";
    } catch {
      return "";
    }
  });
  const supportsLook = useCharacterSet((s) => s.id === "mini" || s.id === "realistik");
  const [look, setLook] = useState(() => {
    try {
      const stored = localStorage.getItem(KUNCI_WATAK);
      return isLookCode(stored) ? stored : undefined;
    } catch {
      return undefined;
    }
  });
  const [locked, setLocked] = useState(() => {
    try {
      return localStorage.getItem(KUNCI_WATAK_TETAP) === "1" && isLookCode(localStorage.getItem(KUNCI_WATAK));
    } catch {
      return false;
    }
  });
  const [pilihan, setVehicleId] = useState(SCOOTER_ID);
  const milik = profil ? VEHICLE_CATALOG.filter(({ id }) => profil.vehicles.includes(id)) : VEHICLE_CATALOG;
  // Pilihan yang belum dimiliki digantikan dengan kenderaan terbaik pemain.
  const vehicleId = milik.some(({ id }) => id === pilihan) ? pilihan : (milik[milik.length - 1]?.id ?? SCOOTER_ID);
  const watakTetap = profil?.look;
  const [roomCode, setRoomCode] = useState(() => kodDaripadaPautan() ?? "");
  const jemputan = kodDaripadaPautan();
  const [validation, setValidation] = useState<{ field: "name" | "code"; text: string }>();
  const dipasang = useRef(true);
  useEffect(() => {
    dipasang.current = true;
    return () => {
      dipasang.current = false;
    };
  }, []);
  const heading = useRef<HTMLHeadingElement>(null);
  const isi = useRef<HTMLDivElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const inside = status === "dalam-bilik";
  const [menyelaras, setMenyelaras] = useState(false);
  const connecting = status === "menyambung" || menyelaras;
  const alert = validation?.text ?? error;

  useEffect(() => {
    if (!connecting) heading.current?.focus();
  }, [connecting]);
  // Borang dan bilik berkongsi kawasan skrol; setiap satu bermula dari atas supaya kod bilik kelihatan.
  // biome-ignore lint/correctness/useExhaustiveDependencies: dijalankan apabila skrin bertukar sahaja.
  useEffect(() => {
    if (isi.current) isi.current.scrollTop = 0;
  }, [inside]);
  useEffect(() => {
    const cleaned = cleanName(name);
    if (inside && cleaned) {
      try {
        localStorage.setItem(KUNCI_NAMA, cleaned);
      } catch {
        // Sambungan kekal aktif walaupun pelayar menyekat storan nama.
      }
    }
  }, [inside, name]);

  useEffect(() => {
    if (!inside || !supportsLook) return;
    setLocked(true);
    try {
      localStorage.setItem(KUNCI_WATAK, look ?? LOOK_MULA);
      localStorage.setItem(KUNCI_WATAK_TETAP, "1");
    } catch {
      // Tanpa storan, pilihan kekal untuk sesi ini sahaja.
    }
  }, [inside, supportsLook, look]);

  // Pelayan menyimpan watak yang pertama; peranti yang dipulihkan mengikutnya.
  useEffect(() => {
    if (watakTetap) setLook(watakTetap);
  }, [watakTetap]);
  // Mula dengan watak solo pemain, supaya pilihan yang kekal ini tidak senyap-senyap menjadi watak lain.
  const watakSolo = useGameStateStore((s) => s.player?.look);
  useEffect(() => {
    if (!inside && !locked && isLookCode(watakSolo)) setLook((kini) => kini ?? watakSolo);
  }, [inside, locked, watakSolo]);
  // Rambut dan pakaian daripada kedai solo dibawa bersama, selagi kuriernya orang yang sama.
  useEffect(() => {
    if (!inside && locked && isLookCode(watakSolo))
      setLook((kini) => (isLookCode(kini) && kini !== watakSolo && watakSama(kini, watakSolo) ? watakSolo : kini));
  }, [inside, locked, watakSolo]);
  // Rupa baharu: kurier di dunia belakang memakai pilihan ini terus.
  const kodWatak = look ?? LOOK_MULA;
  useEffect(() => {
    if (RUPA_BAHARU && supportsLook) usePentas.setState({ look: kodWatak });
  }, [kodWatak, supportsLook]);
  useEffect(() => () => usePentas.setState({ look: undefined }), []);
  const memilih = !inside && !locked && supportsLook;
  const [dekat, setDekat] = useState(false);
  useEffect(() => usePentas.setState({ sudut: !memilih ? "sisi" : dekat ? "muka" : "watak" }), [memilih, dekat]);
  useSeretKurier(memilih);

  async function submit(cara: "cipta" | "sertai" | "awam", kod = roomCode) {
    const join = cara === "sertai";
    if (connecting) return;
    useOnline.setState({ error: null });
    const cleaned = cleanName(name);
    if (!cleaned) {
      setValidation({ field: "name", text: errorText("nama") });
      nameInput.current?.focus();
      return;
    }
    const normalized = normaliseRoomCode(kod);
    if (join && !normalized) {
      setValidation({ field: "code", text: "Kod bilik mesti 6 aksara (huruf dan nombor)." });
      codeInput.current?.focus();
      return;
    }
    setValidation(undefined);
    // Wang dan kenderaan solo dibawa masuk sebelum bilik membuka rekod pemain.
    setMenyelaras(true);
    await selaraskan(true);
    setMenyelaras(false);
    if (!dipasang.current) return;
    if (join && normalized) joinRoom(normalized, cleaned, supportsLook ? kodWatak : undefined);
    else void (cara === "awam" ? joinPublic : createRoom)(cleaned, supportsLook ? kodWatak : undefined);
  }

  async function copyCode() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Kod masih boleh disalin secara manual.
    }
  }

  async function kembali() {
    // Penyertaan yang masih menunggu penyelarasan akaun dibatalkan.
    dipasang.current = false;
    leaveRoom();
    // Menu memaparkan baki akaun, tetapi pelayan yang perlahan tidak boleh menahan pemain.
    await Promise.race([selaraskan(), new Promise((siap) => setTimeout(siap, 1_500))]);
    navigate(Scene.MENU);
  }
  useEsc(inside ? null : () => void kembali());

  const terma = (
    <p className="online-lobby__terma">
      Pemain lain melihat nama samaran anda. Dengan masuk, anda bersetuju dengan{" "}
      <Pautan ke="terma">Terma Penggunaan</Pautan> dan <Pautan ke="privasi">Dasar Privasi</Pautan>.
    </p>
  );

  return (
    <section className="layar online-lobby" aria-label="Main bersama">
      <div className="helaian online-lobby__panel">
        <header className="helaian__kepala">
          {!inside && (
            <button type="button" className="butang-ikon" aria-label="Kembali" onClick={kembali}>
              <Ikon nama="kembali" />
            </button>
          )}
          <h1 ref={heading} tabIndex={-1}>
            Main bersama
          </h1>
        </header>
        <div ref={isi} className="helaian__isi online-lobby__isi">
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
              <a
                className="online-lobby__ajak"
                href={pautanWhatsApp(code ?? "")}
                target="_blank"
                rel="noopener noreferrer"
              >
                Ajak kawan melalui WhatsApp
              </a>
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
                  {milik.map(({ id, name }) => (
                    <label key={id}>
                      <input
                        type="radio"
                        name="online-vehicle"
                        value={id}
                        checked={vehicleId === id}
                        onChange={() => setVehicleId(id)}
                      />
                      <GambarKenderaan id={id} />
                      <span>{name}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {reconnecting && <output>Menyambung semula…</output>}
              <div className="online-lobby__tindakan">
                <button type="button" onClick={leaveRoom}>
                  Keluar bilik
                </button>
                <button
                  type="button"
                  className="online-lobby__primary"
                  disabled={reconnecting}
                  onClick={() => {
                    const self = players.find((player) => player.id === you);
                    if (enterOnlineWorld(vehicleId, self?.name, supportsLook ? kodWatak : undefined))
                      navigate(Scene.GAME);
                  }}
                >
                  Masuk bandar
                </button>
              </div>
              <KemajuanOnline onBeli={setVehicleId} />
            </>
          ) : (
            <>
              <form
                method="post"
                onSubmit={(event) => {
                  event.preventDefault();
                  submit("sertai");
                }}
              >
                {memilih && <PratontonKurier look={kodWatak} dekat={dekat} />}
                {jemputan && (
                  <p className="online-lobby__jemputan">
                    Anda dijemput ke bilik <strong>{jemputan}</strong>. Isi nama samaran, kemudian tekan Sertai.
                  </p>
                )}
                <div className="online-lobby__diri">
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
                  {jemputan && terma}
                  {supportsLook && locked && (
                    <p className="online-lobby__look look-kekal">
                      Watak anda: {lookLabel(kodWatak)}. Pilihan ini kekal.
                    </p>
                  )}
                  {supportsLook && !locked && (
                    <fieldset className="online-lobby__look" disabled={connecting}>
                      <CourierLookPicker
                        value={look}
                        onDekat={setDekat}
                        onChange={(code) => {
                          setLook(code);
                          try {
                            localStorage.setItem(KUNCI_WATAK, code);
                          } catch {
                            // Pilihan sesi ini masih boleh digunakan tanpa storan.
                          }
                        }}
                      />
                      <p className="look-kekal">Watak tidak boleh ditukar selepas anda masuk bilik pertama.</p>
                    </fieldset>
                  )}
                </div>
                <div className="online-lobby__masuk">
                  {!jemputan && terma}
                  <button
                    type="button"
                    className={jemputan ? undefined : "online-lobby__primary"}
                    disabled={connecting}
                    onClick={() => submit("awam")}
                  >
                    Masuk bandar awam
                  </button>
                  <h2 className="online-lobby__kawan">Main dengan kawan</h2>
                  <button type="button" disabled={connecting} onClick={() => submit("cipta")}>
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
                </div>
                {jemputan && (
                  <div className="online-lobby__tindakan">
                    <button
                      type="button"
                      className="online-lobby__primary"
                      disabled={connecting}
                      onClick={() => submit("sertai", jemputan)}
                    >
                      {`Sertai bilik ${jemputan}`}
                    </button>
                  </div>
                )}
              </form>
              {connecting && <output>Menyambung ke pelayan online…</output>}
              {!connecting && (
                <button type="button" className="pautan online-lobby__profil" onClick={() => navigate(Scene.AKAUN)}>
                  Pernah main di peranti lain? Buka Profil
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
