export enum Scene {
  MENU = "menu",
  LOAD_SAVE = "load_save",
  TUTORIAL = "tutorial",
  GAME = "game",
  PAUSE = "pause",
  WAREHOUSE = "warehouse",
  DELIVERY = "delivery",
  SHOP = "shop",
  BUSINESS = "business",
  SETTINGS = "settings",
  // Pelan 040: borang maklum balas. Scene baharu supaya borang tidak berada
  // dalam scene GAME — fizik permainan tidak perlu dijeda untuk membukanya.
  FEEDBACK = "feedback",
  ONLINE = "online",
  PAPAN = "papan",
  KEMAS_KINI = "kemas_kini",
  SOKONG = "sokong",
  AKAUN = "akaun",
}

export type AppStateAction =
  | { type: "NAVIGATE"; scene: Scene }
  | { type: "SET_SCENE"; scene: Scene }
  | { type: "CANCEL_TRANSITION" };
