/**
 * Generate unique IDs using crypto.randomUUID fallback to nanoid-like pattern.
 */
export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback: pseudo-random ID
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Generate a unique ID (UUID v4 fallback).
 */
export function nanoid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** Wang disimpan tepat ke sen, supaya baki yang dipaparkan sama dengan baki yang dibandingkan dengan harga. */
export const keSen = (amount: number): number => Math.round(amount * 100) / 100;

// Membina pemformat jauh lebih mahal daripada memakainya, dan HUD memformat wang berulang kali.
const RINGGIT = new Intl.NumberFormat("ms-MY", { style: "currency", currency: "MYR", minimumFractionDigits: 2 });

export function formatRinggit(amount: number): string {
  return RINGGIT.format(amount).replace("MYR", "RM").replace(/\s/, "");
}

/**
 * Format time from milliseconds.
 */
/** Jam permainan, contohnya 09:05. */
export const formatJam = (minit: number): string =>
  `${String(Math.floor(minit / 60) % 24).padStart(2, "0")}:${String(Math.floor(minit) % 60).padStart(2, "0")}`;

export function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    const remainingMinutes = minutes % 60;
    return `${hours}j ${remainingMinutes}m`;
  }
  if (minutes > 0) {
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  }
  return `${seconds}s`;
}

/**
 * Format time from milliseconds (m:ss).
 */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

/**
 * Format timestamp to readable date in BM.
 */
export function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString("ms-MY", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Clamp value between min and max.
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Linear interpolation.
 */
export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * clamp(t, 0, 1);
}

/**
 * Calculate volume from dimensions (cm -> liters).
 */
export function calcVolume(length: number, width: number, height: number): number {
  return (length * width * height) / 1000; // convert cm³ to liters
}

/**
 * Generate a random tracking number.
 */
export function generateTrackingNumber(prefix = "MSK"): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}

/**
 * Shuffle array (Fisher-Yates).
 */
export function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Degreesto radians.
 */
export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}
