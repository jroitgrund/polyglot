import type { Card, CardKind, DeckInfo, Languages, Row } from "../core/deck.ts";
import { type CardFace, cardFace } from "../core/face.ts";
import { HINTED_BUTTONS, hintsOf } from "../core/hints.ts";
import type { SessionResult } from "../core/overview.ts";
import type { AvailableDeck, ForecastDay, MyDeck } from "../ui/types.ts";

const darija: Languages = { native: "English", foreign: "Darija" };

export const darijaDeck: MyDeck = {
  id: "darija-travel",
  name: "Darija for travel",
  languages: darija,
  status: {
    kind: "ready",
    counts: { new: 412, learning: 38, known: 96 },
    today: { due: 17, new: 20 },
    updateFraction: null,
  },
};

export const levantine: MyDeck = {
  id: "levantine-basics",
  name: "Levantine basics",
  languages: { native: "English", foreign: "Levantine Arabic" },
  status: {
    kind: "ready",
    counts: { new: 160, learning: 4, known: 211 },
    today: { due: 0, new: 0 },
    updateFraction: 0.6,
  },
};

export const myDecks: readonly MyDeck[] = [
  darijaDeck,
  levantine,
  {
    id: "portuguese-br",
    name: "Brazilian Portuguese 1",
    languages: { native: "English", foreign: "Portuguese" },
    status: { kind: "downloading", fraction: 0.42 },
  },
  {
    id: "greek-sounds",
    name: "Greek sounds",
    languages: { native: "English", foreign: "Greek" },
    status: { kind: "failed", message: "The network is offline." },
  },
];

export const availableDecks: readonly AvailableDeck[] = [
  {
    id: "turkish-travel",
    name: "Turkish for travel",
    description: "Cafés, markets, taxis and hotels.",
    languages: { native: "English", foreign: "Turkish" },
    cardCount: 480,
  },
];

export const forecast: readonly ForecastDay[] = [
  { label: "Thu", due: 22 },
  { label: "Fri", due: 14 },
  { label: "Sat", due: 31 },
  { label: "Sun", due: 9 },
  { label: "Mon", due: 18 },
  { label: "Tue", due: 6 },
  { label: "Wed", due: 12 },
];

const darijaInfo: DeckInfo = {
  id: darijaDeck.id,
  name: darijaDeck.name,
  description: "Moroccan Arabic for cafés, markets, taxis and small talk.",
  languages: darija,
  version: 1,
  cardCount: 523,
};

function fixtureCard(kind: CardKind, row: Omit<Row, "cards">): Card {
  return { id: `${row.id}/${kind}`, kind, row: { ...row, cards: [kind] } };
}

const cards: readonly Card[] = [
  fixtureCard("say", {
    id: "tea",
    native: { text: "I'd like a mint tea, please.", note: "at a café" },
    foreign: { text: "3afak, bghit atay b na3na3.", note: "3afak: please. Na3na3: mint." },
    audio: "tea.m4a",
  }),
  fixtureCard("read", {
    id: "price",
    native: { text: "How much is it?", note: null },
    foreign: { text: "Bshal hada?", note: "Hada: this one. Point at the thing." },
    audio: "price.m4a",
  }),
  fixtureCard("listen", {
    id: "no-problem",
    native: { text: "No problem.", note: null },
    foreign: { text: "Mashi mushkil.", note: null },
    audio: "no-problem.m4a",
  }),
];

/** The face of each card, before and after the reveal. */
export const faces: readonly { readonly prompt: CardFace; readonly revealed: CardFace }[] =
  cards.map((card) => ({
    prompt: cardFace(darijaInfo, card, false),
    revealed: cardFace(darijaInfo, card, true),
  }));

export const sessionResult: SessionResult = { reviewed: 37, forgotten: 6 };

/** The hints of a user who never pressed a review button, and of a user who pressed them all. */
export const firstTimeHints = hintsOf([]);
export const noHints = hintsOf(HINTED_BUTTONS);
