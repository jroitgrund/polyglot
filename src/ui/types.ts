import type { Languages } from "../core/deck.ts";
import type { DeckCounts, TodayCounts } from "../core/overview.ts";

export interface MyDeck {
  readonly id: string;
  readonly name: string;
  readonly languages: Languages;
  readonly status: MyDeckStatus;
}

/** An added deck can start its review only when all the files of a version are on the device. */
export type MyDeckStatus =
  | {
      readonly kind: "ready";
      readonly counts: DeckCounts;
      readonly today: TodayCounts;
      /**
       * The download of a new version, from 0 to 1, while the user can review the older one. Null
       * when no update runs.
       */
      readonly updateFraction: number | null;
    }
  | { readonly kind: "downloading"; readonly fraction: number }
  | { readonly kind: "failed"; readonly message: string };

export interface AvailableDeck {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly languages: Languages;
  readonly cardCount: number;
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
