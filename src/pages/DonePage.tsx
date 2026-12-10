import { useMemo } from "react";
import { useNavigate } from "react-router";
import type { Deck, DeckInfo } from "../core/deck.ts";
import type { DeckProgress } from "../core/progress.ts";
import { addNewCards, reviewAhead } from "../core/session.ts";
import { updateProgress } from "../store.ts";
import { SessionDoneScreen } from "../ui/SessionDoneScreen.tsx";
import { doneView } from "./views.ts";

export function DonePage({
  info,
  deck,
  progress,
  now,
}: Readonly<{ info: DeckInfo; deck: Deck; progress: DeckProgress; now: Date }>) {
  const navigate = useNavigate();
  const view = useMemo(() => doneView(deck, progress, now), [deck, progress, now]);
  const handlers = useMemo(
    () => ({
      close: () => {
        void navigate("/");
      },
      moreNew: () => {
        updateProgress(info.id, (current) => addNewCards(current, new Date()));
      },
      reviewAhead: () => {
        updateProgress(info.id, (current) => reviewAhead(deck, current, new Date()));
      },
    }),
    [navigate, info.id, deck],
  );
  return (
    <SessionDoneScreen
      deckName={info.name}
      result={view.result}
      forecast={view.forecast}
      moreNew={view.moreNew}
      moreAhead={view.moreAhead}
      onClose={handlers.close}
      onMoreNew={handlers.moreNew}
      onReviewAhead={handlers.reviewAhead}
    />
  );
}
