import { type CSSProperties, useMemo } from "react";
import type { Band as CardBand, CardFace } from "../core/face.ts";
import "./screens.css";
import type { Hints } from "../core/hints.ts";
import { ActionBar, CloseButton, TopBar } from "./controls.tsx";
import { HintedButton } from "./Hint.tsx";
import { Content, Screen } from "./screens.tsx";
import { Band, BandText, PlayButton, Slab } from "./Slab.tsx";
import type { Languages } from "../core/deck.ts";

export function ReviewScreen({
  face,
  languages,
  revealed,
  hints,
  done,
  total,
  onClose,
  onPlay,
  onReveal,
  onForgot,
  onRemembered,
}: Readonly<{
  face: CardFace;
  languages: Languages;
  revealed: boolean;
  hints: Hints;
  /** The cards of the session that are done, and all the cards of the session. */
  done: number;
  total: number;
  onClose: () => void;
  onPlay: () => void;
  onReveal: () => void;
  onForgot: () => void;
  onRemembered: () => void;
}>) {
  return (
    <Screen>
      <TopBar title={`${String(done + 1)} of ${String(total)}`}>
        <CloseButton label="Back to the decks" onClick={onClose} />
      </TopBar>
      <SessionProgress done={done} total={total} />
      <Content>
        <h1 className="scr-instruction">{face.instruction}</h1>
        <CardSlab face={face} languages={languages} onPlay={onPlay} />
      </Content>
      <AnswerActions
        revealed={revealed}
        hints={hints}
        onReveal={onReveal}
        onForgot={onForgot}
        onRemembered={onRemembered}
      />
    </Screen>
  );
}

const HINTS = {
  reveal: "Answer in your head first, then press this",
  forgot: "Press this if you didn't",
  remembered: "Press this if you knew the answer",
} as const;

function AnswerActions({
  revealed,
  hints,
  onReveal,
  onForgot,
  onRemembered,
}: Readonly<{
  revealed: boolean;
  hints: Hints;
  onReveal: () => void;
  onForgot: () => void;
  onRemembered: () => void;
}>) {
  return (
    <ActionBar>
      {revealed ? (
        <HintedButton
          variant="forgot"
          hint={hints.forgot ? HINTS.forgot : undefined}
          onClick={onForgot}
        >
          Forgot
        </HintedButton>
      ) : undefined}
      {revealed ? (
        <HintedButton
          variant="remembered"
          hint={hints.remembered ? HINTS.remembered : undefined}
          onClick={onRemembered}
        >
          Remembered
        </HintedButton>
      ) : (
        <HintedButton
          variant="primary"
          hint={hints.reveal ? HINTS.reveal : undefined}
          onClick={onReveal}
        >
          Show answer
        </HintedButton>
      )}
    </ActionBar>
  );
}

function SessionProgress({ done, total }: Readonly<{ done: number; total: number }>) {
  const width = useMemo(
    (): CSSProperties => ({ width: `${String((done / Math.max(1, total)) * 100)}%` }),
    [done, total],
  );
  return (
    <div className="scr-progress" aria-hidden="true">
      <span style={width} />
    </div>
  );
}

/** The prompt bands stay lit. After the reveal, the answer bands wipe in below them. */
export function CardSlab({
  face,
  languages,
  onPlay,
}: Readonly<{ face: CardFace; languages: Languages; onPlay: () => void }>) {
  return (
    <Slab>
      {face.prompt.map((band) => (
        <ShownBand key={band.kind} band={band} languages={languages} onPlay={onPlay} lit />
      ))}
      {face.answer.map((band) => (
        <ShownBand key={band.kind} band={band} languages={languages} onPlay={onPlay} revealed />
      ))}
    </Slab>
  );
}

function ShownBand({
  band,
  languages,
  onPlay,
  lit = false,
  revealed = false,
}: Readonly<{
  band: CardBand;
  languages: Languages;
  onPlay: () => void;
  lit?: boolean;
  revealed?: boolean;
}>) {
  return (
    <Band
      label={band.kind === "native" ? languages.native : languages.foreign}
      lit={lit}
      revealed={revealed}
    >
      {band.kind === "audio" ? (
        <PlayButton onPlay={onPlay} large />
      ) : (
        <BandText
          text={band.text.text}
          note={band.text.note}
          {...(band.kind === "foreign" && band.playable ? { onPlay } : {})}
        />
      )}
    </Band>
  );
}
