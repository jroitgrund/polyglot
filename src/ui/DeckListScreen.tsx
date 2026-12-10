import "./screens.css";
import { AvailableDeckRow } from "./AvailableDeckRow.tsx";
import { MyDeckRow, type MyDeckRowActions, type MyDeckRowMode } from "./MyDeckRow.tsx";
import { Content, Group, Masthead, Screen, Section } from "./screens.tsx";
import type { AvailableDeck, DeckListMode, MyDeck } from "./types.ts";

export interface DeckListActions extends MyDeckRowActions {
  readonly onAdd: (deckId: string) => void;
  readonly onEdit: () => void;
  readonly onDoneEditing: () => void;
  readonly onSignOut: () => void;
}

export function DeckListScreen({
  myDecks,
  availableDecks,
  email,
  mode,
  actions,
}: Readonly<{
  myDecks: readonly MyDeck[];
  availableDecks: readonly AvailableDeck[];
  email: string;
  mode: DeckListMode;
  actions: DeckListActions;
}>) {
  return (
    <Screen>
      <Content>
        <Masthead />
        <MyDecks decks={myDecks} mode={mode} actions={actions} />
        {availableDecks.length === 0 ? undefined : (
          <Section title="Add a deck">
            <Group>
              {availableDecks.map((deck) => (
                <AvailableDeckRow key={deck.id} deck={deck} onAdd={actions.onAdd} />
              ))}
            </Group>
          </Section>
        )}
        <footer className="scr-account">
          <span className="scr-account-email">{email}</span>
          <button type="button" className="scr-link" onClick={actions.onSignOut}>
            Sign out
          </button>
        </footer>
      </Content>
    </Screen>
  );
}

function rowMode(mode: DeckListMode, deckId: string): MyDeckRowMode {
  if (mode.kind === "confirmRemove") {
    return mode.deckId === deckId ? "confirmRemove" : "edit";
  }
  return mode.kind;
}

function MyDecks({
  decks,
  mode,
  actions,
}: Readonly<{ decks: readonly MyDeck[]; mode: DeckListMode; actions: DeckListActions }>) {
  const editing = mode.kind !== "browse";
  return (
    <section>
      <div className="scr-section-head">
        <h2 className="scr-section-title">Your decks</h2>
        {decks.length === 0 ? undefined : (
          <button
            type="button"
            className="scr-link"
            onClick={editing ? actions.onDoneEditing : actions.onEdit}
          >
            {editing ? "Done" : "Edit"}
          </button>
        )}
      </div>
      {decks.length === 0 ? (
        <p className="scr-empty">No decks yet. Add a deck below to start learning.</p>
      ) : (
        <Group>
          {decks.map((deck) => (
            <MyDeckRow key={deck.id} deck={deck} mode={rowMode(mode, deck.id)} actions={actions} />
          ))}
        </Group>
      )}
    </section>
  );
}
