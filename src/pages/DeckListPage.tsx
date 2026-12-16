import { useMemo, useState } from "react";
import { useLoaderData, useNavigate } from "react-router";
import { signOut } from "../auth/auth.ts";
import { retryDeck, useDeckStore } from "../decks/deckSync.ts";
import type { DeckListData } from "../loaders.ts";
import { addDeck, removeDeck, useAppStore } from "../store.ts";
import { type DeckListActions, DeckListScreen } from "../ui/DeckListScreen.tsx";
import type { DeckListMode } from "../ui/types.ts";
import { useBuild, useNow, useOnline } from "./browserState.ts";
import { deckListView } from "./views.ts";

const BROWSE: DeckListMode = { kind: "browse" };
const EDIT: DeckListMode = { kind: "edit" };

export function DeckListPage() {
  const { email } = useLoaderData<DeckListData>();
  const library = useAppStore((data) => data.decks);
  const downloads = useDeckStore((state) => state.downloads);
  const { build, updating } = useBuild();
  const now = useNow();
  const online = useOnline();
  const [mode, setMode] = useState(BROWSE);
  const view = useMemo(() => deckListView(library, downloads, now), [library, downloads, now]);
  const actions = useDeckListActions(view.myDecks.length, setMode);
  return (
    <DeckListScreen
      myDecks={view.myDecks}
      availableDecks={view.availableDecks}
      email={email}
      build={build}
      online={online}
      updating={updating}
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
      onAdd: addDeck,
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
        removeDeck(deckId);
        setMode(deckCount > 1 ? EDIT : BROWSE);
      },
      onRetry: retryDeck,
      onSignOut: () => {
        void signOut();
      },
    }),
    [navigate, setMode, deckCount],
  );
}
