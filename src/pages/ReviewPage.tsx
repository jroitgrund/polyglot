import { useMemo } from "react";
import { Navigate, useLoaderData } from "react-router";
import { session } from "../core/session.ts";
import type { ReviewData } from "../loaders.ts";
import { useAppStore } from "../store.ts";
import { CardPage } from "./CardPage.tsx";
import { DonePage } from "./DonePage.tsx";
import { useNow } from "./useNow.ts";

/** The review of one deck. When no card is left today, it shows "Done for today". */
export function ReviewPage() {
  const { info, deck, scheduler } = useLoaderData<ReviewData>();
  const progress = useAppStore((data) => data.decks[info.id]);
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
    <CardPage
      info={info}
      scheduler={scheduler}
      card={card}
      answered={today.done}
      total={today.done + today.queue.length}
    />
  );
}
