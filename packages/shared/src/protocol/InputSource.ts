export const InputSource = {
  MOUSE: { name: "MOUSE", value: "mouse" },
  TOUCH: { name: "TOUCH", value: "touch" },
  PEN: { name: "PEN", value: "pen" },
  KEYBOARD: { name: "KEYBOARD", value: "keyboard" },
  GAMEPAD: { name: "GAMEPAD", value: "gamepad" },
} as const;

export type InputSource = (typeof InputSource)[keyof typeof InputSource]["value"];
