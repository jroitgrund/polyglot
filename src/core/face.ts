import type { Card, CardKind, DeckInfo, Row, Text } from "./deck.ts";

/** What the screen shows. A null field does not show. */
export interface Shown {
  readonly native: Text | null;
  readonly foreign: Text | null;
  /** The audio file name. Audio plays when it first shows. */
  readonly audio: string | null;
}

export interface CardFace {
  readonly instruction: string;
  readonly prompt: Shown;
  /** The prompt stays after the reveal, so the answer holds the prompt too. */
  readonly answer: Shown;
}

const PROMPTS: Readonly<Record<CardKind, (info: DeckInfo, row: Row) => Omit<CardFace, "answer">>> =
  {
    read: (_info, { foreign, audio }) => ({
      instruction: "What does it mean?",
      prompt: { native: null, foreign, audio },
    }),
    listen: (_info, { audio }) => ({
      instruction: "Listen. What does it mean?",
      prompt: { native: null, foreign: null, audio },
    }),
    say: (info, { native }) => ({
      instruction: `Say it in ${info.languages.foreign}`,
      prompt: { native, foreign: null, audio: null },
    }),
  };

export function cardFace(info: DeckInfo, card: Card): CardFace {
  const { native, foreign, audio } = card.row;
  return { ...PROMPTS[card.kind](info, card.row), answer: { native, foreign, audio } };
}

/** The audio that plays when the face shows: each side plays its audio once, when it appears. */
export function autoplayAudio(face: CardFace, revealed: boolean): string | null {
  if (!revealed) {
    return face.prompt.audio;
  }
  return face.prompt.audio === null ? face.answer.audio : null;
}
