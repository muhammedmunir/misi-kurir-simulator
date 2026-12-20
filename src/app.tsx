import { listenForSound } from "@/audio/sound";
import { fullMode } from "@/dev/full-mode";
import { useSceneStore } from "@/store/game";
import { Scene } from "@/types/scene";
import { Suspense, lazy, useEffect } from "react";
import { HUD } from "./components/HUD";
import { LoadSavePanel } from "./components/LoadSavePanel";
import { MainMenu } from "./components/MainMenu";
import { OnlineLobby } from "./components/OnlineLobby";
import { SettingsPanel } from "./components/SettingsPanel";
import { FeedbackForm } from "./feedback/FeedbackForm";

// Pelan 046 langkah 5: chunk rapier/three hanya dimuat apabila Scene.GAME —
// menu utama tidak perlu memuat kod fizik.
const GameScene3D = lazy(() => import("./components/GameScene3D").then((m) => ({ default: m.GameScene3D })));

const TestPanel = import.meta.env.DEV && fullMode ? lazy(() => import("./dev/FullPanel")) : null;
export function App() {
  useEffect(listenForSound, []);
  const { currentScene, nextScene, confirmScene } = useSceneStore();

  // Complete a requested transition after a brief delay
  useEffect(() => {
    if (nextScene === null) return;
    const timer = setTimeout(() => confirmScene(), 100);
    return () => clearTimeout(timer);
  }, [nextScene, confirmScene]);

  return (
    <div className="app-root" style={{ height: "100dvh", width: "100vw", overflow: "hidden", background: "#0a0a0f" }}>
      {currentScene === Scene.MENU && <MainMenu />}
      {currentScene === Scene.LOAD_SAVE && <LoadSavePanel />}
      {currentScene === Scene.ONLINE && <OnlineLobby />}
      {currentScene === Scene.GAME && (
        <Suspense fallback={null}>
          <GameScene3D />
        </Suspense>
      )}
      {currentScene === Scene.SETTINGS && <SettingsPanel />}
      {currentScene === Scene.FEEDBACK && <FeedbackForm />}
      <HUD />
      {TestPanel && (
        <Suspense fallback={null}>
          <TestPanel />
        </Suspense>
      )}
    </div>
  );
}
