import { useMemo } from "react";
import { Navigate, useLoaderData } from "react-router";
import { progressOf } from "../core/library.ts";
import { session } from "../core/session.ts";
import type { ReviewData } from "../loaders.ts";
import { useAppStore } from "../store.ts";
import { CardPage } from "./CardPage.tsx";
import { DonePage } from "./DonePage.tsx";
import { useNow } from "./browserState.ts";

/** The review of one deck. When no card is left today, it shows "Done for today". */
export function ReviewPage() {
  const { info, deck, scheduler } = useLoaderData<ReviewData>();
  const progress = useAppStore((data) => progressOf(data.decks, info.id));
  const now = useNow();
  const today = useMemo(
    () => (progress === undefined ? undefined : session(deck, progress, now)),
    [deck, progress, now],
  );
  if (progress === undefined || today === undefined) {
    return <Navigate to="/" replace />;
  }
  const card = today.queue[0];
  return card === undefined ? (
    <DonePage info={info} deck={deck} progress={progress} now={now} />
  ) : (
    // A new card mounts a new page, with its own audio channel: the cleanup of the old card cannot
    // stop the audio of the new card.
    <CardPage
      key={card.id}
      info={info}
      scheduler={scheduler}
      card={card}
      done={today.done}
      total={today.done + today.queue.length}
    />
  );
}
