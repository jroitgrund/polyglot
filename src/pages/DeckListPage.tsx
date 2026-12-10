import { useMemo, useState } from "react";
import { useLoaderData, useNavigate } from "react-router";
import { signOut } from "../auth/auth.ts";
import { addDeck, removeDeck, useDeckStore } from "../decks/deckStore.ts";
import type { DeckListData } from "../loaders.ts";
import { useAppStore } from "../store.ts";
import { type DeckListActions, DeckListScreen } from "../ui/DeckListScreen.tsx";
import type { DeckListMode } from "../ui/types.ts";
import { useNow } from "./useNow.ts";
import { deckListView } from "./views.ts";

const BROWSE: DeckListMode = { kind: "browse" };
const EDIT: DeckListMode = { kind: "edit" };

export function DeckListPage() {
  const { email } = useLoaderData<DeckListData>();
  const library = useAppStore((data) => data.decks);
  const loaded = useDeckStore((state) => state.loaded);
  const downloads = useDeckStore((state) => state.downloads);
  const now = useNow();
  const [mode, setMode] = useState(BROWSE);
  const view = useMemo(
    () => deckListView(library, loaded, downloads, now),
    [library, loaded, downloads, now],
  );
  const actions = useDeckListActions(view.myDecks.length, setMode);
  return (
    <DeckListScreen
      myDecks={view.myDecks}
      availableDecks={view.availableDecks}
      email={email}
      mode={mode}
      actions={actions}
    />
  );
}

function useDeckListActions(
  deckCount: number,
  setMode: (mode: DeckListMode) => void,
): DeckListActions {
  const navigate = useNavigate();
  return useMemo(
    () => ({
      onStart: (deckId: string) => {
        void navigate(`/review/${deckId}`);
      },
      onAdd: (deckId: string) => {
        void addDeck(deckId);
      },
      onEdit: () => {
        setMode(EDIT);
      },
      onDoneEditing: () => {
        setMode(BROWSE);
      },
      onAskRemove: (deckId: string) => {
        setMode({ kind: "confirmRemove", deckId });
      },
      onCancelRemove: () => {
        setMode(EDIT);
      },
      onRemove: (deckId: string) => {
        void removeDeck(deckId);
        setMode(deckCount > 1 ? EDIT : BROWSE);
      },
      onSignOut: () => {
        void signOut();
      },
    }),
    [navigate, setMode, deckCount],
  );
}
