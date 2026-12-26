/** Menanda halaman selepas sentuhan dan membuang tandanya apabila papan kekunci dipakai. */
export function pantauCaraInput(akar: HTMLElement = document.documentElement) {
  addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType === "touch") akar.dataset.sentuh = "";
      else delete akar.dataset.sentuh;
    },
    true,
  );
  addEventListener("keydown", () => delete akar.dataset.sentuh, true);
}
