import type { DeckInfo } from "./deck.ts";

/** The prebuilt decks. Each is a folder `<id>/` in the deck bucket. */
export const DECKS: readonly DeckInfo[] = [
  {
    id: "8da305f9-97a1-483c-a48d-c40c7d8ff299",
    name: "Sinhala for travel",
    description: "Spoken Sinhala for greetings, food, transport and small talk, from French.",
    languages: { native: "French", foreign: "Sinhala" },
    version: 1,
    cardCount: 720,
  },
];

export function catalogDeck(deckId: string): DeckInfo | undefined {
  return DECKS.find((info) => info.id === deckId);
}
