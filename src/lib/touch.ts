// Shared touch input state across the React DOM overlay and the R3F frame loop.

export interface JoystickInput {
  forward: number;
  right: number;
  active: boolean;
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
