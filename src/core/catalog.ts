import type { DeckInfo } from "./deck.ts";

/** The prebuilt decks. Each is a folder `<id>/` in the deck bucket, and in `decks/` in the repo. */
export const DECKS: readonly DeckInfo[] = [
  {
    id: "a1ef89e7-354c-45ee-ad9b-aa41edfb8357",
    name: "Darija for travel",
    description: "Moroccan Arabic for cafés, markets, taxis and small talk.",
    languages: { native: "English", foreign: "Darija" },
    cardCount: 523,
  },
];

export function catalogDeck(deckId: string): DeckInfo | undefined {
  return DECKS.find((info) => info.id === deckId);
}
