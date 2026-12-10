import { useCallback } from "react";
import "./DeckRows.css";
import { CheckIcon, ChevronRightIcon, MinusIcon } from "./icons.tsx";
import { RegisterBar } from "./RegisterBar.tsx";
import type { MyDeck } from "./types.ts";

export type MyDeckRowMode = "browse" | "edit" | "confirmRemove";

export interface MyDeckRowActions {
  readonly onStart: (deckId: string) => void;
  readonly onAskRemove: (deckId: string) => void;
  readonly onCancelRemove: () => void;
  readonly onRemove: (deckId: string) => void;
}

export function MyDeckRow({
  deck,
  mode,
  actions,
}: Readonly<{ deck: MyDeck; mode: MyDeckRowMode; actions: MyDeckRowActions }>) {
  const start = useCallback(() => {
    actions.onStart(deck.id);
  }, [actions, deck.id]);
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
      <div className="deck-row">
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
  return (
    <button type="button" className="deck-row" onClick={start}>
      <DeckSummary deck={deck} />
      <div className="deck-row-side">
        <TodayBadge left={deck.today.due + deck.today.new} />
        <ChevronRightIcon size={18} />
      </div>
    </button>
  );
}

function DeckSummary({ deck }: Readonly<{ deck: MyDeck }>) {
  return (
    <div className="deck-row-main">
      <p className="deck-row-name">{deck.name}</p>
      <p className="deck-row-meta">
        {deck.languages.foreign} · from {deck.languages.native}
      </p>
      <div className="deck-row-bar">
        <RegisterBar counts={deck.counts} />
      </div>
    </div>
  );
}

function TodayBadge({ left }: Readonly<{ left: number }>) {
  return left === 0 ? (
    <span className="deck-row-done">
      <CheckIcon size={16} />
      Done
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
