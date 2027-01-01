// Shared touch input state across the React DOM overlay and the R3F frame loop.

export interface JoystickInput {
  forward: number;
  right: number;
  active: boolean;
  /** Hendal ditolak dengan ibu jari tanpa pedal minyak: kekal pada laju bandar. */
  santai?: boolean;
}

export interface TouchInput {
  joystick: JoystickInput;
  brake: boolean;
  sprint: boolean;
}

export const touchInput: TouchInput = {
  joystick: { forward: 0, right: 0, active: false },
  brake: false,
  sprint: false,
};
