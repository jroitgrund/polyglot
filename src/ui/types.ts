/** Card counts of one deck, by memory state. They add up to the cards of the deck. */
export interface DeckCounts {
  readonly new: number;
  readonly learning: number;
  readonly known: number;
}

/** The cards left in today's session of a deck. */
export interface TodayCounts {
  readonly due: number;
  readonly new: number;
}

export interface Languages {
  readonly native: string;
  readonly foreign: string;
}

export interface MyDeck {
  readonly id: string;
  readonly name: string;
  readonly languages: Languages;
  readonly counts: DeckCounts;
  readonly today: TodayCounts;
}

export type Download =
  | { readonly kind: "idle" }
  | { readonly kind: "downloading"; readonly fraction: number }
  | { readonly kind: "failed"; readonly message: string };

export interface AvailableDeck {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly languages: Languages;
  readonly cardCount: number;
  readonly download: Download;
}

/** The due cards of each of the next days, starting tomorrow. */
export interface ForecastDay {
  readonly label: string;
  readonly due: number;
}

/** What the list of the user's decks lets the user do. */
export type DeckListMode =
  | { readonly kind: "browse" }
  | { readonly kind: "edit" }
  | { readonly kind: "confirmRemove"; readonly deckId: string };
