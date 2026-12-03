import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { resolveInitialCharacterSet } from "./components/3d/character-style";
import "./index.css";

const root = document.getElementById("root") as HTMLElement;

void resolveInitialCharacterSet().then(() => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

if (import.meta.env.DEV) {
  import("./dev/test-api").then((m) => {
    window.__mks = m.createTestApi();
  });
}
