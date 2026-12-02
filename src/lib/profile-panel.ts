// Shared flag so the R3F frame loop can stop player movement while the
// profile panel is open (the panel is a React DOM overlay, outside the canvas).
let open = false;

export function setProfileOpen(value: boolean): void {
  open = value;
}

export function isProfileOpen(): boolean {
  return open;
}
