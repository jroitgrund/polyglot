import { type ReactNode, useCallback, useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { AppFrame } from "../ui/AppFrame.tsx";
import { type DeckListActions, DeckListScreen } from "../ui/DeckListScreen.tsx";
import { ReviewScreen } from "../ui/ReviewScreen.tsx";
import { SessionDoneScreen } from "../ui/SessionDoneScreen.tsx";
import { SignInScreen } from "../ui/SignInScreen.tsx";
import { ErrorScreen, LoadingScreen, OtherTabScreen } from "../ui/StatusScreens.tsx";
import type { DeckListMode, MyDeck } from "../ui/types.ts";
import {
  availableDecks,
  faces,
  darijaDeck,
  firstTimeHints,
  forecast,
  levantine,
  myDecks,
  noHints,
  sessionResult,
} from "./fixtures.ts";
import "./PrototypePage.css";

const SCREENS = [
  "sign-in",
  "sign-in-error",
  "sign-in-offline",
  "decks",
  "decks-edit",
  "decks-confirm",
  "decks-empty",
  "decks-offline",
  "decks-updating",
  "review",
  "done",
  "other-tab",
  "error",
  "loading",
] as const;

type Screen = (typeof SCREENS)[number];

function isScreen(value: string | null): value is Screen {
  return SCREENS.some((screen) => screen === value);
}

const GALLERY: readonly { readonly label: string; readonly query: string }[] = [
  { label: "Sign-in", query: "s=sign-in" },
  { label: "Sign-in, failed", query: "s=sign-in-error" },
  { label: "Sign-in, offline", query: "s=sign-in-offline" },
  { label: "Deck list", query: "s=decks" },
  { label: "Deck list, edit", query: "s=decks-edit" },
  { label: "Deck list, confirm the removal", query: "s=decks-confirm" },
  { label: "Deck list, first visit", query: "s=decks-empty" },
  { label: "Deck list, offline", query: "s=decks-offline" },
  { label: "Deck list, app update", query: "s=decks-updating" },
  { label: "Review, first card", query: "s=review&card=0&hints=1" },
  { label: "Review, first card revealed", query: "s=review&card=0&revealed=1&hints=1" },
  { label: "Review, say card", query: "s=review&card=0" },
  { label: "Review, say card revealed", query: "s=review&card=0&revealed=1" },
  { label: "Review, read card", query: "s=review&card=1" },
  { label: "Review, read card revealed", query: "s=review&card=1&revealed=1" },
  { label: "Review, listen card", query: "s=review&card=2" },
  { label: "Review, listen card revealed", query: "s=review&card=2&revealed=1" },
  { label: "Done for today", query: "s=done" },
  { label: "Open in another tab", query: "s=other-tab" },
  { label: "Loading", query: "s=loading" },
  { label: "The app could not start", query: "s=error" },
];

const NO_DECKS: readonly MyDeck[] = [];

const BROWSE: DeckListMode = { kind: "browse" };
const EDIT: DeckListMode = { kind: "edit" };
const CONFIRM: DeckListMode = { kind: "confirmRemove", deckId: levantine.id };

const EMAIL = "learner@example.com";
const BUILD = "864257f";

function noop(): void {
  // The prototype has no logic behind this action.
}

interface Nav {
  readonly card: number;
  readonly revealed: boolean;
  readonly hints: typeof noHints;
  readonly deckList: DeckListActions;
  readonly toDecks: () => void;
  readonly toReview: () => void;
  readonly reveal: () => void;
  readonly answer: () => void;
}

const RENDER: Readonly<Record<Screen, (nav: Nav) => ReactNode>> = {
  "sign-in": (nav) => <SignInScreen error={null} online onSignIn={nav.toDecks} />,
  "sign-in-error": (nav) => (
    <SignInScreen
      error="Polyglot needs access to its Drive folder to save your progress."
      online
      onSignIn={nav.toDecks}
    />
  ),
  "sign-in-offline": (nav) => <SignInScreen error={null} online={false} onSignIn={nav.toDecks} />,
  decks: (nav) => <PrototypeDeckList mode={BROWSE} decks={myDecks} nav={nav} />,
  "decks-offline": (nav) => (
    <PrototypeDeckList mode={BROWSE} decks={myDecks} nav={nav} online={false} />
  ),
  "decks-updating": (nav) => <PrototypeDeckList mode={BROWSE} decks={myDecks} nav={nav} updating />,
  "decks-edit": (nav) => <PrototypeDeckList mode={EDIT} decks={myDecks} nav={nav} />,
  "decks-confirm": (nav) => <PrototypeDeckList mode={CONFIRM} decks={myDecks} nav={nav} />,
  "decks-empty": (nav) => <PrototypeDeckList mode={BROWSE} decks={NO_DECKS} nav={nav} />,
  review: (nav) => <PrototypeReview nav={nav} />,
  done: (nav) => (
    <SessionDoneScreen
      deckName={darijaDeck.name}
      result={sessionResult}
      forecast={forecast}
      moreNew={10}
      moreAhead={0}
      onClose={nav.toDecks}
      onMoreNew={nav.toReview}
      onReviewAhead={nav.toReview}
    />
  ),
  "other-tab": () => <OtherTabScreen />,
  loading: () => <LoadingScreen />,
  error: (nav) => (
    <ErrorScreen
      title="The app could not start"
      detail="This device has no copy of your data, and the sync with Google Drive failed: Failed to fetch"
      onRetry={nav.toDecks}
    />
  ),
};

function PrototypeDeckList({
  mode,
  decks,
  nav,
  online = true,
  updating = false,
}: Readonly<{
  mode: DeckListMode;
  decks: readonly MyDeck[];
  nav: Nav;
  online?: boolean;
  updating?: boolean;
}>) {
  return (
    <DeckListScreen
      myDecks={decks}
      availableDecks={availableDecks}
      email={EMAIL}
      build={BUILD}
      online={online}
      updating={updating}
      mode={mode}
      actions={nav.deckList}
    />
  );
}

function PrototypeReview({ nav }: Readonly<{ nav: Nav }>) {
  const face = faces[nav.card];
  return face === undefined ? undefined : (
    <ReviewScreen
      face={nav.revealed ? face.revealed : face.prompt}
      languages={darijaDeck.languages}
      revealed={nav.revealed}
      hints={nav.hints}
      done={nav.card + 14}
      total={37}
      onClose={nav.toDecks}
      onPlay={noop}
      onReveal={nav.reveal}
      onForgot={nav.answer}
      onRemembered={nav.answer}
    />
  );
}

function useDeckListActions(go: (query: string) => void): DeckListActions {
  return useMemo(
    () => ({
      onStart: (deckId: string) => {
        go(deckId === levantine.id ? "s=done" : "s=review&card=0");
      },
      onAdd: noop,
      onEdit: () => {
        go("s=decks-edit");
      },
      onDoneEditing: () => {
        go("s=decks");
      },
      onAskRemove: () => {
        go("s=decks-confirm");
      },
      onCancelRemove: () => {
        go("s=decks-edit");
      },
      onRemove: () => {
        go("s=decks-edit");
      },
      onRetry: noop,
      onSignOut: () => {
        go("s=sign-in");
      },
    }),
    [go],
  );
}

/** The flow moves through the URL, so the browser back button works. */
function useNav(): Nav {
  const [params, setParams] = useSearchParams();
  const card = Number(params.get("card") ?? "0");
  const revealed = params.get("revealed") === "1";
  const hints = params.get("hints") === "1" ? firstTimeHints : noHints;
  const go = useCallback(
    (query: string) => {
      setParams(new URLSearchParams(query));
    },
    [setParams],
  );
  const deckList = useDeckListActions(go);
  return useMemo(
    () => ({
      card,
      revealed,
      hints,
      deckList,
      toDecks: () => {
        go("s=decks");
      },
      toReview: () => {
        go("s=review&card=0");
      },
      reveal: () => {
        go(`s=review&card=${String(card)}&revealed=1${hints.reveal ? "&hints=1" : ""}`);
      },
      answer: () => {
        go(card + 1 < faces.length ? `s=review&card=${String(card + 1)}` : "s=done");
      },
    }),
    [go, card, revealed, hints, deckList],
  );
}

/** Dev-only gallery: every screen with dummy data, linked as a clickable flow. */
export function PrototypePage() {
  const [params] = useSearchParams();
  const screen = params.get("s");
  const nav = useNav();
  return (
    <AppFrame>
      {isScreen(screen) ? (
        <>
          <Link className="proto-home" to="/prototype">
            Screens
          </Link>
          {RENDER[screen](nav)}
        </>
      ) : (
        <Gallery />
      )}
    </AppFrame>
  );
}

function Gallery() {
  return (
    <main className="proto-index">
      <div>
        <h1>Prototype</h1>
        <p>Dumb screens with dummy data. The buttons move through the flow.</p>
      </div>
      <ul className="proto-list">
        {GALLERY.map(({ label, query }) => (
          <li key={query}>
            <Link to={`?${query}`}>{label}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
