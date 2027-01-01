import type { Musim } from "@/world/musim";

export type PacketStatus =
  | "incoming"
  | "received"
  | "sorting"
  | "ready_to_dispatch"
  | "loaded"
  | "in_transit"
  | "out_for_delivery"
  | "delivered"
  | "failed"
  | "returned"
  | "cancelled";

export type PaymentMethod = "cod" | "prepaid" | "wallet";

export type Priority = "normal" | "express" | "urgent";

export interface Packet {
  id: string;
  trackingNumber: string;
  senderName: string;
  receiverName: string;
  senderAddress: string;
  receiverAddress: string;
  areaCode: string;
  weight: number;
  dimensions: { length: number; width: number; height: number };
  volume: number;
  paymentMethod: PaymentMethod;
  codAmount: number;
  priority: Priority;
  specialInstructions: string;
  status: PacketStatus;
  history: PacketHistoryEntry[];
  /** False jika parsel COD dititip tanpa kutipan; rekod lama menganggap COD parsel dihantar telah dikutip. */
  codCollected?: boolean;
  /** Kotak pukal (Pelan 042): hanya van muat, dihantar ke premis perniagaan. Tiada = parsel biasa. */
  bulk?: boolean;
  /** Palet industri dipunggah di dok; medan tidak diperlukan dalam simpanan lama. */
  pallet?: boolean;
  /** Kutipan parsel ini sudah direkod untuk misi, walaupun serah terima dibatalkan. */
  codMissionCredited?: boolean;
  /** Tidak sempat dihantar semalam dan menunggu di rak; tidak mengurangkan parsel baharu. */
  semalam?: boolean;
  /** Isi parsel mudah pecah rosak dalam kemalangan: bayaran separuh. */
  pecah?: boolean;
  /** Pesanan makanan dari gerai: nilainya ialah upah asas (RM). */
  makanan?: number;
  /** Kiriman pelanggan: alamat penghantarnya. Upah dan masanya mengikut `makanan`. */
  khas?: string;
  /** Barang acara bermusim: musimnya. Penerima menunggu seperti pesanan makanan, tanpa had masa. */
  acara?: Musim;
  createdAt: number;
  updatedAt: number;
}

export interface PacketHistoryEntry {
  status: PacketStatus;
  timestamp: number;
  reason: string;
}

export interface Manifest {
  id: string;
  date: string;
  packets: string[];
  totalPackets: number;
  totalWeight: number;
  totalVolume: number;
  codTotal: number;
  status: "open" | "closed" | "archived";
  createdAt: number;
  closedAt: number | null;
}

export type VehicleType =
  | "basikal"
  | "matic"
  | "bebek"
  | "kereta"
  | "kargo"
  | "touring"
  | "pickup"
  | "van"
  | "truk"
  | "lori";

export interface Vehicle {
  id: string;
  name: string;
  type: VehicleType;
  price: number;
  specs: {
    maxSpeed: number;
    acceleration: number;
    handling: number;
    fuelCapacity: number;
    cargoCapacity: number;
    cargoWeight: number;
    fuelEfficiency: number;
    durability: number;
  };
  condition: number;
  fuel: number;
  currentLocation: string;
  unlocked: boolean;
  owned: boolean;
}

export type AreaCode =
  | "bandar"
  | "perumahan"
  | "pasar"
  | "industri"
  | "kampung"
  | "sawah"
  | "perbukitan"
  | "johor"
  | "pinang"
  | "melaka"
  | "kelantan";

export interface Delivery {
  id: string;
  packetId: string;
  trackingNumber: string;
  receiverName: string;
  receiverAddress: string;
  areaCode: AreaCode;
  destination: { x: number; y: number; z: number };
  distance: number;
  codAmount: number;
  reward: number;
  xpReward: number;
  estimatedTime: number;
  status: "pending" | "active" | "completed" | "failed" | "returning";
  startedAt: number | null;
  completedAt: number | null;
  failureReason: string | null;
  proofUrl: string | null;
}

/** `gaya` yang sedang dipakai dan bahagian yang sudah dibeli, contohnya `corak:jalur`. */
export type TopiPemain = { gaya: string; milik: string[] };
/** Gaya rambut dan pakaian yang sudah dibeli, contohnya `rambut:bob`. Yang sedang dipakai ada dalam `look`. */
export type RupaPemain = {
  milik: string[];
  /** Kod rupa yang disimpan sebagai set; `null` bagi tempat kosong. */
  set?: (string | null)[];
};

export interface Player {
  id: string;
  name: string;
  look?: string;
  level: number;
  xp: number;
  xpToNext: number;
  reputation: number;
  money: number;
  totalDeliveries: number;
  successfulDeliveries: number;
  failedDeliveries: number;
  totalEarnings: number;
  /** Wang daripada penghantaran sahaja, tanpa ganjaran misi. */
  hasilSerahan?: number;
  /** Tahap naik taraf gudang solo; tiada bermakna gudang asal. */
  gudang?: number;
  /** 1: ciri dibuka mengikut level. Tiada bagi kurier yang bermula sebelum 0.23.0, yang kekal memiliki semuanya. */
  kerjaya?: 1;
  /** Sasaran yang dipilih sendiri melalui Abang Din. */
  sasaran?: string;
  /** Jumlah larasan daripada akaun online yang sudah masuk ke dalam `money` dan XP. */
  akaun?: {
    salasilah: string;
    wang: number;
    xp: number;
    /** `hausRev` akaun yang terakhir dilihat: lebih tinggi pada pelayan bermaksud bilik sudah mengubah keadaan kenderaan. */
    haus?: number;
    /** `playerId` akaun yang pemain setuju kosongkan apabila memulakan permainan baharu; dibuang selepas pelayan menerimanya. */
    ganti?: string;
  };
  topi?: TopiPemain;
  rupa?: RupaPemain;
  currentVehicleId: string | null;
  unlockedAreas: AreaCode[];
  createdAt: number;
  updatedAt: number;
}

export interface GameSettings {
  rainMode: "auto" | "on" | "off";
  soundEnabled: boolean;
  masterVolume?: number;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  bloom?: boolean;
  /** Tepi licin pada telefon dalam rupa realistik; tiada nilai bermakna dimatikan. */
  tepiLicin?: boolean;
  /** Anak panah di tanah: `auto` hanya untuk penghantaran-penghantaran pertama. */
  anakPanah?: "auto" | "sentiasa" | "tutup";
  /** Getaran telefon; tiada nilai bermakna dihidupkan. */
  getaran?: boolean;
  graphicsPreset: "low" | "medium" | "high";
  shadowQuality: "none" | "low" | "medium" | "high";
  textureQuality: "low" | "medium" | "high";
  drawDistance: number;
  trafficDensity: number;
  fontScale: 1 | 1.25 | 1.5;
  colorblindMode: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  telemetryEnabled: boolean;
}

export interface SaveSlot {
  id: string;
  timestamp: number;
  player: Player;
  manifest: Manifest | null;
  packets: Packet[];
  deliveries: Delivery[];
  vehicles: Vehicle[];
  settings: GameSettings;
  version: string;
}

export interface SaveData {
  slots: SaveSlot[];
  selectedSlot: number;
  lastPlayTime: number;
  totalPlayTime: number;
}
