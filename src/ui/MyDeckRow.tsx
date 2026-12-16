import { type CSSProperties, useCallback, useMemo } from "react";
import "./DeckRows.css";
import { CheckIcon, ChevronRightIcon, MinusIcon, RetryIcon } from "./icons.tsx";
import { RegisterBar } from "./RegisterBar.tsx";
import type { MyDeck, MyDeckStatus } from "./types.ts";

export type MyDeckRowMode = "browse" | "edit" | "confirmRemove";

export interface MyDeckRowActions {
  readonly onStart: (deckId: string) => void;
  readonly onAskRemove: (deckId: string) => void;
  readonly onCancelRemove: () => void;
  readonly onRemove: (deckId: string) => void;
  readonly onRetry: (deckId: string) => void;
}

export function MyDeckRow({
  deck,
  online,
  mode,
  actions,
}: Readonly<{ deck: MyDeck; online: boolean; mode: MyDeckRowMode; actions: MyDeckRowActions }>) {
  const askRemove = useCallback(() => {
    actions.onAskRemove(deck.id);
  }, [actions, deck.id]);
  const remove = useCallback(() => {
    actions.onRemove(deck.id);
  }, [actions, deck.id]);
  if (mode === "confirmRemove") {
    return <ConfirmRemove name={deck.name} onCancel={actions.onCancelRemove} onRemove={remove} />;
  }
  if (mode === "edit") {
    return (
      <div className="deck-row deck-row-stacked">
        <DeckSummary deck={deck} />
        <button
          type="button"
          className="deck-row-add deck-row-failed"
          aria-label={`Remove ${deck.name}`}
          onClick={askRemove}
        >
          <MinusIcon size={18} />
          Remove
        </button>
      </div>
    );
  }
  return <BrowseRow deck={deck} online={online} actions={actions} />;
}

function BrowseRow({
  deck,
  online,
  actions,
}: Readonly<{ deck: MyDeck; online: boolean; actions: MyDeckRowActions }>) {
  const start = useCallback(() => {
    actions.onStart(deck.id);
  }, [actions, deck.id]);
  const retry = useCallback(() => {
    actions.onRetry(deck.id);
  }, [actions, deck.id]);
  if (deck.status.kind === "ready") {
    return (
      <button type="button" className="deck-row deck-row-stacked" onClick={start}>
        <DeckSummary deck={deck} />
        <div className="deck-row-side">
          <TodayBadge left={deck.status.today.due + deck.status.today.new} />
          <ChevronRightIcon size={18} />
        </div>
      </button>
    );
  }
  return (
    <div className="deck-row deck-row-stacked">
      <DeckSummary deck={deck} />
      {deck.status.kind === "downloading" ? (
        <DownloadProgress fraction={deck.status.fraction} />
      ) : (
        <button
          type="button"
          className="deck-row-add deck-row-failed"
          aria-label={`Retry the download of ${deck.name}: ${deck.status.message}`}
          disabled={!online}
          onClick={retry}
        >
          <RetryIcon size={18} />
          Retry
        </button>
      )}
    </div>
  );
}

function DeckSummary({ deck }: Readonly<{ deck: MyDeck }>) {
  return (
    <div className="deck-row-main">
      <p className="deck-row-name">{deck.name}</p>
      <p className="deck-row-meta">
        {deck.languages.foreign} · from {deck.languages.native}
      </p>
      <StatusBar status={deck.status} />
    </div>
  );
}

function StatusBar({ status }: Readonly<{ status: MyDeckStatus }>) {
  return status.kind === "ready" ? (
    <>
      <div className="deck-row-bar">
        <RegisterBar counts={status.counts} />
      </div>
      {status.updateFraction === null ? undefined : (
        <UpdateProgress fraction={status.updateFraction} />
      )}
    </>
  ) : undefined;
}

function UpdateProgress({ fraction }: Readonly<{ fraction: number }>) {
  return (
    <output className="deck-row-update">
      Updating
      <ProgressBar fraction={fraction} />
    </output>
  );
}

function DownloadProgress({ fraction }: Readonly<{ fraction: number }>) {
  return (
    <output className="deck-row-download">
      Downloading
      <ProgressBar fraction={fraction} />
    </output>
  );
}

function ProgressBar({ fraction }: Readonly<{ fraction: number }>) {
  const width = useMemo(
    (): CSSProperties => ({ width: `${String(Math.round(fraction * 100))}%` }),
    [fraction],
  );
  return (
    <span className="deck-row-download-bar">
      <span style={width} />
    </span>
  );
}

function TodayBadge({ left }: Readonly<{ left: number }>) {
  return left === 0 ? (
    <span className="deck-row-done">
      <CheckIcon size={16} />
      Done for today
    </span>
  ) : (
    <span className="deck-row-today">{left} today</span>
  );
}

function ConfirmRemove({
  name,
  onCancel,
  onRemove,
}: Readonly<{ name: string; onCancel: () => void; onRemove: () => void }>) {
  return (
    <div className="deck-row deck-row-confirm" role="alertdialog" aria-label={`Remove ${name}`}>
      <div className="deck-row-main">
        <p className="deck-row-name">Remove {name}?</p>
        <p className="deck-row-meta">This deletes your review progress of the deck.</p>
      </div>
      <div className="deck-row-confirm-actions">
        <button type="button" className="deck-row-add" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="deck-row-add deck-row-remove" onClick={onRemove}>
          Remove
        </button>
      </div>
    </div>
  );
}
