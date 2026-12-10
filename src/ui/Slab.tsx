import type { ReactNode } from "react";
import { PlayIcon } from "./icons.tsx";
import "./Slab.css";

/** One text in stacked registers, like the Rosetta stone. Children are bands. */
export function Slab({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="slab">{children}</div>;
}

/** One register of a slab. `lit` marks the prompt. `revealed` wipes the band in. */
export function Band({
  label,
  lit = false,
  revealed = false,
  children,
}: Readonly<{ label: string; lit?: boolean; revealed?: boolean; children: ReactNode }>) {
  const className = ["slab-band", lit ? "slab-lit" : "", revealed ? "slab-revealed" : ""].join(" ");
  return (
    <section className={className} aria-label={label}>
      <p className="slab-label">{label}</p>
      {children}
    </section>
  );
}

export function BandText({
  text,
  note,
  onPlay,
}: Readonly<{ text: string; note: string | null; onPlay?: () => void }>) {
  return (
    <>
      <div className="slab-row">
        <p className="slab-text">{text}</p>
        {onPlay === undefined ? undefined : <PlayButton onPlay={onPlay} />}
      </div>
      {note === null ? undefined : <p className="slab-note">{note}</p>}
    </>
  );
}

export function PlayButton({
  onPlay,
  large = false,
}: Readonly<{ onPlay: () => void; large?: boolean }>) {
  return (
    <button
      type="button"
      className={large ? `slab-play slab-play-large` : "slab-play"}
      aria-label="Play the recording"
      onClick={onPlay}
    >
      <PlayIcon size={large ? 36 : 20} />
    </button>
  );
}

export function BandNumber({ value, note }: Readonly<{ value: number; note: string }>) {
  return (
    <>
      <p className="slab-number">{value}</p>
      <p className="slab-note">{note}</p>
    </>
  );
}
