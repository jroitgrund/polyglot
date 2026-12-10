import { type CSSProperties, useCallback, useMemo } from "react";
import "./DeckRows.css";
import { PlusIcon, RetryIcon } from "./icons.tsx";
import type { AvailableDeck, Download } from "./types.ts";

export function AvailableDeckRow({
  deck,
  onAdd,
}: Readonly<{ deck: AvailableDeck; onAdd: (deckId: string) => void }>) {
  const add = useCallback(() => {
    onAdd(deck.id);
  }, [onAdd, deck.id]);
  return (
    <div className="deck-row">
      <div className="deck-row-main">
        <p className="deck-row-name">{deck.name}</p>
        <p className="deck-row-meta">{deck.description}</p>
        <p className="deck-row-meta">
          {deck.languages.foreign} · {deck.cardCount} cards
        </p>
      </div>
      <DownloadControl download={deck.download} name={deck.name} onAdd={add} />
    </div>
  );
}

function DownloadControl({
  download,
  name,
  onAdd,
}: Readonly<{ download: Download; name: string; onAdd: () => void }>) {
  if (download.kind === "downloading") {
    return <DownloadProgress fraction={download.fraction} />;
  }
  const failed = download.kind === "failed";
  return (
    <button
      type="button"
      className={failed ? "deck-row-add deck-row-failed" : "deck-row-add"}
      aria-label={failed ? `Retry the download of ${name}: ${download.message}` : `Add ${name}`}
      onClick={onAdd}
    >
      {failed ? <RetryIcon size={18} /> : <PlusIcon size={18} />}
      {failed ? "Retry" : "Add"}
    </button>
  );
}

function DownloadProgress({ fraction }: Readonly<{ fraction: number }>) {
  const width = useMemo(
    (): CSSProperties => ({ width: `${String(Math.round(fraction * 100))}%` }),
    [fraction],
  );
  return (
    <output className="deck-row-download">
      Downloading
      <span className="deck-row-download-bar">
        <span style={width} />
      </span>
    </output>
  );
}
