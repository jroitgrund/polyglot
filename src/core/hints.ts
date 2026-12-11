import { uniq } from "es-toolkit";
import { z } from "zod";

/** The review buttons that show a hint until the user presses them for the first time. */
export const HINTED_BUTTONS = ["reveal", "forgot", "remembered"] as const;

export type HintedButton = (typeof HINTED_BUTTONS)[number];

/** The buttons that the user pressed at least once, sorted, with no duplicates. */
export const pressedButtonsSchema = z.array(z.enum(HINTED_BUTTONS)).readonly();

export type PressedButtons = z.infer<typeof pressedButtonsSchema>;

export type Hints = Readonly<Record<HintedButton, boolean>>;

export function hintsOf(pressed: PressedButtons): Hints {
  return {
    reveal: !pressed.includes("reveal"),
    forgot: !pressed.includes("forgot"),
    remembered: !pressed.includes("remembered"),
  };
}

export function press(pressed: PressedButtons, button: HintedButton): PressedButtons {
  return mergePressedButtons(pressed, [button]);
}

/** A union, so a hint never shows again on a device after the user pressed its button on another. */
export function mergePressedButtons(a: PressedButtons, b: PressedButtons): PressedButtons {
  return uniq([...a, ...b]).toSorted();
}
