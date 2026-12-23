const params = new URLSearchParams(typeof location === "undefined" ? "" : location.search);

/** Pautan yang diberi kepada penguji: semua dibuka untuk solo, dengan simpanan berasingan dan tanpa online. */
export const modPenguji = params.has("penguji");

export const fullMode = modPenguji || (import.meta.env.DEV && params.get("ujian") === "penuh");
