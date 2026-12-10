import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { Card, DeckInfo } from "../core/deck.ts";
import { autoplayAudio, cardFace } from "../core/face.ts";
import type { Grade, Scheduler } from "../core/fsrs.ts";
import { answer } from "../core/session.ts";
import { playDeckAudio } from "../decks/audio.ts";
import { updateProgress } from "../store.ts";
import { ReviewScreen } from "../ui/ReviewScreen.tsx";

export function CardPage({
  info,
  scheduler,
  card,
  answered,
  total,
}: Readonly<{
  info: DeckInfo;
  scheduler: Scheduler;
  card: Card;
  answered: number;
  total: number;
}>) {
  const [revealed, setRevealed] = useState(false);
  const face = useMemo(() => cardFace(info, card), [info, card]);
  const audio = autoplayAudio(face, revealed);
  useEffect(() => {
    if (audio !== null) {
      play(info, audio);
    }
  }, [info, audio]);
  const handlers = useCardHandlers(info, scheduler, card, setRevealed);
  return (
    <ReviewScreen
      face={face}
      languages={info.languages}
      revealed={revealed}
      answered={answered}
      total={total}
      onClose={handlers.close}
      onPlay={handlers.play}
      onReveal={handlers.reveal}
      onForgot={handlers.forgot}
      onRemembered={handlers.remembered}
    />
  );
}

function useCardHandlers(
  info: DeckInfo,
  scheduler: Scheduler,
  card: Card,
  setRevealed: (revealed: boolean) => void,
) {
  const navigate = useNavigate();
  return useMemo(() => {
    const grade = (given: Grade) => {
      setRevealed(false);
      updateProgress(info.id, (progress) => answer(scheduler, progress, card, given, new Date()));
    };
    return {
      close: () => {
        void navigate("/");
      },
      play: () => {
        if (card.row.audio !== null) {
          play(info, card.row.audio);
        }
      },
      reveal: () => {
        setRevealed(true);
      },
      forgot: () => {
        grade("forgot");
      },
      remembered: () => {
        grade("remembered");
      },
    };
  }, [navigate, info, scheduler, card, setRevealed]);
}

/** A browser can refuse to play audio before the user touches the page. The replay button works. */
function play(info: DeckInfo, name: string): void {
  playDeckAudio(info, name).catch((error: unknown) => {
    console.warn(error);
  });
}
