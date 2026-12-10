import { useCallback } from "react";
import "./DeckRows.css";
import { PlusIcon } from "./icons.tsx";
import type { AvailableDeck } from "./types.ts";

export function AvailableDeckRow({
  deck,
  online,
  onAdd,
}: Readonly<{ deck: AvailableDeck; online: boolean; onAdd: (deckId: string) => void }>) {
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
      <button
        type="button"
        className="deck-row-add"
        aria-label={`Add ${deck.name}`}
        disabled={!online}
        onClick={add}
      >
        <PlusIcon size={18} />
        Add
      </button>
    </div>
  );
}
