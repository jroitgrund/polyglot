import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { Card, DeckInfo } from "../core/deck.ts";
import { cardFace } from "../core/face.ts";
import type { Grade, Scheduler } from "../core/fsrs.ts";
import { hintsOf } from "../core/hints.ts";
import { answer } from "../core/session.ts";
import { type AudioChannel, openAudioChannel } from "../decks/audio.ts";
import { pressButton, updateProgress, useAppStore } from "../store.ts";
import { ReviewScreen } from "../ui/ReviewScreen.tsx";

export function CardPage({
  info,
  scheduler,
  card,
  done,
  total,
}: Readonly<{
  info: DeckInfo;
  scheduler: Scheduler;
  card: Card;
  done: number;
  total: number;
}>) {
  const [revealed, setRevealed] = useState(false);
  const face = useMemo(() => cardFace(info, card, revealed), [info, card, revealed]);
  const audio = face.autoplay;
  const channel = useMemo(() => openAudioChannel(info), [info]);
  useEffect(() => channel.stop, [channel]);
  useEffect(() => {
    if (audio !== null) {
      channel.play(audio);
    }
  }, [channel, audio]);
  const pressed = useAppStore((data) => data.pressedButtons);
  const hints = useMemo(() => hintsOf(pressed), [pressed]);
  const handlers = useCardHandlers(info, scheduler, card, face.audio, channel, setRevealed);
  return (
    <ReviewScreen
      face={face}
      languages={info.languages}
      revealed={revealed}
      hints={hints}
      done={done}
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
  audio: string | null,
  channel: AudioChannel,
  setRevealed: (revealed: boolean) => void,
) {
  const navigate = useNavigate();
  return useMemo(() => {
    const grade = (given: Grade) => {
      setRevealed(false);
      pressButton(given);
      updateProgress(info.id, (progress) => answer(scheduler, progress, card, given, new Date()));
    };
    return {
      close: () => {
        void navigate("/");
      },
      play: () => {
        if (audio !== null) {
          channel.play(audio);
        }
      },
      reveal: () => {
        pressButton("reveal");
        setRevealed(true);
      },
      forgot: () => {
        grade("forgot");
      },
      remembered: () => {
        grade("remembered");
      },
    };
  }, [navigate, info, scheduler, card, audio, channel, setRevealed]);
}
