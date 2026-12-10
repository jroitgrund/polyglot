import { format } from "date-fns";
import { DECKS } from "../core/catalog.ts";
import type { Deck } from "../core/deck.ts";
import type { Library } from "../core/library.ts";
import {
  deckCounts,
  forecast,
  type SessionResult,
  sessionResult,
  todayCounts,
} from "../core/overview.ts";
import type { DeckProgress } from "../core/progress.ts";
import { session } from "../core/session.ts";
import type { AvailableDeck, Download, ForecastDay, MyDeck } from "../ui/types.ts";

const IDLE: Download = { kind: "idle" };

export interface DeckListView {
  readonly myDecks: readonly MyDeck[];
  readonly availableDecks: readonly AvailableDeck[];
}

/** A deck shows in "Your decks" once it is added and its cards are loaded. Else it shows "Add". */
export function deckListView(
  library: Library,
  loaded: Readonly<Record<string, Deck>>,
  downloads: Readonly<Record<string, Download>>,
  now: Date,
): DeckListView {
  const myDecks = DECKS.flatMap((info): readonly MyDeck[] => {
    const deck = loaded[info.id];
    const progress = library[info.id];
    return deck === undefined || progress === undefined
      ? []
      : [
          {
            id: info.id,
            name: info.name,
            languages: info.languages,
            counts: deckCounts(deck, progress),
            today: todayCounts(deck, progress, now),
          },
        ];
  });
  const mine = new Set(myDecks.map((deck) => deck.id));
  const availableDecks = DECKS.filter((info) => !mine.has(info.id)).map((info): AvailableDeck => ({
    id: info.id,
    name: info.name,
    description: info.description,
    languages: info.languages,
    cardCount: info.cardCount,
    download: downloads[info.id] ?? IDLE,
  }));
  return { myDecks, availableDecks };
}

export interface DoneView {
  readonly result: SessionResult;
  readonly forecast: readonly ForecastDay[];
  readonly moreNew: number;
  readonly moreAhead: number;
}

export function doneView(deck: Deck, progress: DeckProgress, now: Date): DoneView {
  const { moreNew, moreAhead } = session(deck, progress, now);
  return {
    result: sessionResult(deck, progress, now),
    forecast: forecast(deck, progress, now).map((dueDay) => ({
      label: format(dueDay.day.start, "EEE"),
      due: dueDay.due,
    })),
    moreNew,
    moreAhead,
  };
}
