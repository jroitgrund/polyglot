import { format } from "date-fns";
import { DECKS } from "../core/catalog.ts";
import type { Deck } from "../core/deck.ts";
import { type DeckDownload } from "../core/deckSync.ts";
import { addedDecks, isAdded, type Library } from "../core/library.ts";
import {
  deckCounts,
  forecast,
  type SessionResult,
  sessionResult,
  todayCounts,
} from "../core/overview.ts";
import type { DeckProgress } from "../core/progress.ts";
import { session } from "../core/session.ts";
import type { AvailableDeck, ForecastDay, MyDeck, MyDeckStatus } from "../ui/types.ts";

export interface DeckListView {
  readonly myDecks: readonly MyDeck[];
  readonly availableDecks: readonly AvailableDeck[];
}

/** An added deck shows in "Your decks", with its download until the download is done. */
export function deckListView(
  library: Library,
  downloads: Readonly<Record<string, DeckDownload>>,
  now: Date,
): DeckListView {
  const myDecks = addedDecks(library).map(({ info, progress }): MyDeck => ({
    id: info.id,
    name: info.name,
    languages: info.languages,
    status: myDeckStatus(downloads[info.id], progress, now),
  }));
  const availableDecks = DECKS.filter((info) => !isAdded(library, info.id)).map(
    (info): AvailableDeck => ({
      id: info.id,
      name: info.name,
      description: info.description,
      languages: info.languages,
      cardCount: info.cardCount,
    }),
  );
  return { myDecks, availableDecks };
}

/** A download that did not start yet shows as a download at 0%. */
function myDeckStatus(
  download: DeckDownload | undefined,
  progress: DeckProgress,
  now: Date,
): MyDeckStatus {
  if (download === undefined || download.kind === "checking") {
    return { kind: "downloading", fraction: 0 };
  }
  return download.kind === "ready" || download.kind === "updating"
    ? {
        kind: "ready",
        counts: deckCounts(download.deck, progress),
        today: todayCounts(download.deck, progress, now),
        updateFraction: updateFraction(download),
      }
    : download;
}

/** A paused update shows nothing, because it starts again with no action of the user. */
function updateFraction(download: DeckDownload): number | null {
  return download.kind === "updating" && download.update.kind === "running"
    ? download.update.fraction
    : null;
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
