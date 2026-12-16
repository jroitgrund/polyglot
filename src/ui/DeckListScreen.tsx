import "./screens.css";
import { AvailableDeckRow } from "./AvailableDeckRow.tsx";
import { MyDeckRow, type MyDeckRowActions, type MyDeckRowMode } from "./MyDeckRow.tsx";
import { Content, Group, Masthead, OfflineNote, Screen, Section } from "./screens.tsx";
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
  build,
  online,
  updating,
  mode,
  actions,
}: Readonly<{
  myDecks: readonly MyDeck[];
  availableDecks: readonly AvailableDeck[];
  email: string;
  build: string;
  online: boolean;
  updating: boolean;
  mode: DeckListMode;
  actions: DeckListActions;
}>) {
  return (
    <Screen>
      <Content>
        <Masthead updating={updating} />
        {online ? undefined : (
          <OfflineNote>
            You are offline. Your progress syncs when you are back online. You can add a deck only
            online.
          </OfflineNote>
        )}
        <MyDecks decks={myDecks} online={online} mode={mode} actions={actions} />
        {availableDecks.length === 0 ? undefined : (
          <Section title="Add a deck">
            <Group>
              {availableDecks.map((deck) => (
                <AvailableDeckRow key={deck.id} deck={deck} online={online} onAdd={actions.onAdd} />
              ))}
            </Group>
          </Section>
        )}
        <footer className="scr-account">
          <span className="scr-account-email">{email}</span>
          <span className="scr-account-build">{build}</span>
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
  online,
  mode,
  actions,
}: Readonly<{
  decks: readonly MyDeck[];
  online: boolean;
  mode: DeckListMode;
  actions: DeckListActions;
}>) {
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
            <MyDeckRow
              key={deck.id}
              deck={deck}
              online={online}
              mode={rowMode(mode, deck.id)}
              actions={actions}
            />
          ))}
        </Group>
      )}
    </section>
  );
}
