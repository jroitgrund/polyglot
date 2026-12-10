import { type CSSProperties, useMemo } from "react";
import type { CardFace, Shown } from "../core/face.ts";
import "./screens.css";
import { ActionBar, Button, CloseButton, TopBar } from "./controls.tsx";
import { Content, Screen } from "./screens.tsx";
import { Band, BandText, PlayButton, Slab } from "./Slab.tsx";
import type { Languages } from "../core/deck.ts";

type BandKind = "native" | "foreign" | "audio";

/** The audio shows in the foreign band, or alone when the foreign text does not show. */
function bandKinds(shown: Shown): readonly BandKind[] {
  return [
    ...(shown.native === null ? [] : (["native"] as const)),
    ...(shown.foreign === null ? [] : (["foreign"] as const)),
    ...(shown.audio !== null && shown.foreign === null ? (["audio"] as const) : []),
  ];
}

export function ReviewScreen({
  face,
  languages,
  revealed,
  answered,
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
  /** The cards of the session answered so far, and all the cards of the session. */
  answered: number;
  total: number;
  onClose: () => void;
  onPlay: () => void;
  onReveal: () => void;
  onForgot: () => void;
  onRemembered: () => void;
}>) {
  return (
    <Screen>
      <TopBar title={`${String(answered + 1)} of ${String(total)}`}>
        <CloseButton label="Back to the decks" onClick={onClose} />
      </TopBar>
      <SessionProgress answered={answered} total={total} />
      <Content>
        <h1 className="scr-instruction">{face.instruction}</h1>
        <CardSlab face={face} languages={languages} revealed={revealed} onPlay={onPlay} />
      </Content>
      <AnswerActions
        revealed={revealed}
        onReveal={onReveal}
        onForgot={onForgot}
        onRemembered={onRemembered}
      />
    </Screen>
  );
}

function AnswerActions({
  revealed,
  onReveal,
  onForgot,
  onRemembered,
}: Readonly<{
  revealed: boolean;
  onReveal: () => void;
  onForgot: () => void;
  onRemembered: () => void;
}>) {
  return (
    <ActionBar>
      {revealed ? (
        <Button variant="forgot" onClick={onForgot}>
          Forgot
        </Button>
      ) : undefined}
      {revealed ? (
        <Button variant="remembered" onClick={onRemembered}>
          Remembered
        </Button>
      ) : (
        <Button variant="primary" onClick={onReveal}>
          Show answer
        </Button>
      )}
    </ActionBar>
  );
}

function SessionProgress({ answered, total }: Readonly<{ answered: number; total: number }>) {
  const width = useMemo(
    (): CSSProperties => ({ width: `${String((answered / Math.max(1, total)) * 100)}%` }),
    [answered, total],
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
  revealed,
  onPlay,
}: Readonly<{ face: CardFace; languages: Languages; revealed: boolean; onPlay: () => void }>) {
  // After the reveal, the foreign text joins the audio of a listen prompt in one band.
  const prompt = useMemo(
    () =>
      revealed && face.prompt.foreign === null && face.prompt.audio !== null
        ? { ...face.prompt, foreign: face.answer.foreign }
        : face.prompt,
    [face, revealed],
  );
  const promptKinds = bandKinds(prompt);
  const answerKinds = bandKinds(face.answer).filter((kind) => !promptKinds.includes(kind));
  // The play button shows once: the prompt keeps it after the reveal.
  const answer = useMemo(
    () => (face.prompt.audio === null ? face.answer : { ...face.answer, audio: null }),
    [face],
  );
  return (
    <Slab>
      {promptKinds.map((kind) => (
        <ShownBand
          key={kind}
          kind={kind}
          shown={prompt}
          languages={languages}
          onPlay={onPlay}
          lit
        />
      ))}
      {revealed
        ? answerKinds.map((kind) => (
            <ShownBand
              key={kind}
              kind={kind}
              shown={answer}
              languages={languages}
              onPlay={onPlay}
              revealed
            />
          ))
        : undefined}
    </Slab>
  );
}

function ShownBand({
  kind,
  shown,
  languages,
  onPlay,
  lit = false,
  revealed = false,
}: Readonly<{
  kind: BandKind;
  shown: Shown;
  languages: Languages;
  onPlay: () => void;
  lit?: boolean;
  revealed?: boolean;
}>) {
  const text = kind === "native" ? shown.native : shown.foreign;
  return (
    <Band
      label={kind === "native" ? languages.native : languages.foreign}
      lit={lit}
      revealed={revealed}
    >
      {kind === "audio" || text === null ? (
        <PlayButton onPlay={onPlay} large />
      ) : (
        <BandText
          text={text.text}
          note={text.note}
          {...(kind === "foreign" && shown.audio !== null ? { onPlay } : {})}
        />
      )}
    </Band>
  );
}
