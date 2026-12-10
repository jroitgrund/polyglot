import type { Card, CardKind, DeckInfo, Row, Text } from "./deck.ts";

/**
 * One band of the card. The audio of the card shows in the foreign band, or in its own band when
 * the foreign text does not show.
 */
export type Band =
  | { readonly kind: "native"; readonly text: Text }
  | { readonly kind: "foreign"; readonly text: Text; readonly playable: boolean }
  | { readonly kind: "audio" };

export interface CardFace {
  readonly instruction: string;
  /** The bands of the prompt. They stay after the reveal. */
  readonly prompt: readonly Band[];
  /** The bands that the reveal adds below the prompt. Empty before the reveal. */
  readonly answer: readonly Band[];
  /** The recording of the card, which each play button plays. */
  readonly audio: string | null;
  /** The recording that plays when this face shows: each side plays its audio once. */
  readonly autoplay: string | null;
}

/** What one side shows. A null field does not show. */
interface Shown {
  readonly native: Text | null;
  readonly foreign: Text | null;
  readonly audio: string | null;
}

interface Prompt {
  readonly instruction: string;
  readonly shown: Shown;
}

const PROMPTS: Readonly<Record<CardKind, (info: DeckInfo, row: Row) => Prompt>> = {
  read: (_info, { foreign, audio }) => ({
    instruction: "What does it mean?",
    shown: { native: null, foreign, audio },
  }),
  listen: (_info, { audio }) => ({
    instruction: "Listen. What does it mean?",
    shown: { native: null, foreign: null, audio },
  }),
  say: (info, { native }) => ({
    instruction: `Say it in ${info.languages.foreign}`,
    shown: { native, foreign: null, audio: null },
  }),
};

export function cardFace(info: DeckInfo, card: Card, revealed: boolean): CardFace {
  const { instruction, shown } = PROMPTS[card.kind](info, card.row);
  const { native, foreign, audio } = card.row;
  // After the reveal, the foreign text joins the audio of a listen prompt in one band.
  const prompt = bands(
    revealed && shown.foreign === null && shown.audio !== null ? { ...shown, foreign } : shown,
  );
  // The play button shows once: the prompt keeps it after the reveal.
  const answer = bands({ native, foreign, audio: shown.audio === null ? audio : null }).filter(
    (band) => !prompt.some((promptBand) => promptBand.kind === band.kind),
  );
  return {
    instruction,
    prompt,
    answer: revealed ? answer : [],
    audio,
    autoplay: revealed ? (shown.audio === null ? audio : null) : shown.audio,
  };
}

function bands({ native, foreign, audio }: Shown): readonly Band[] {
  return [
    ...(native === null ? [] : [{ kind: "native", text: native } as const]),
    ...(foreign === null
      ? []
      : [{ kind: "foreign", text: foreign, playable: audio !== null } as const]),
    ...(audio !== null && foreign === null ? [{ kind: "audio" } as const] : []),
  ];
}
