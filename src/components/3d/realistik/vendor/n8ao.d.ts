import type { Camera, Color, Scene } from "three";
import type { Pass } from "three/examples/jsm/postprocessing/Pass.js";

export class N8AOPass extends Pass {
  constructor(scene: Scene, camera: Camera, width?: number, height?: number);
  configuration: {
    aoRadius: number;
    distanceFalloff: number;
    intensity: number;
    color: Color;
    gammaCorrection: boolean;
    halfRes: boolean;
    depthAwareUpsampling: boolean;
    screenSpaceRadius: boolean;
    depthMips?: boolean;
    transparencyAware: boolean;
    depthBufferType: number;
  };
  depthMipsSupported: boolean;
  autoDetectTransparency: boolean;
  configureAOPass(depthBufferType: number, ortho: boolean): void;
  setQualityMode(mode: "Performance" | "Low" | "Medium" | "High" | "Ultra"): void;
}
