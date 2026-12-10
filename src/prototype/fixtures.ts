import type { CardFace } from "../core/face.ts";
import type { Languages } from "../core/deck.ts";
import type { SessionResult } from "../core/overview.ts";
import type { AvailableDeck, ForecastDay, MyDeck } from "../ui/types.ts";

const darija: Languages = { native: "English", foreign: "Darija" };

export const darijaDeck: MyDeck = {
  id: "darija-travel",
  name: "Darija for travel",
  languages: darija,
  counts: { new: 412, learning: 38, known: 96 },
  today: { due: 17, new: 20 },
};

export const levantine: MyDeck = {
  id: "levantine-basics",
  name: "Levantine basics",
  languages: { native: "English", foreign: "Levantine Arabic" },
  counts: { new: 160, learning: 4, known: 211 },
  today: { due: 0, new: 0 },
};

export const myDecks: readonly MyDeck[] = [darijaDeck, levantine];

export const availableDecks: readonly AvailableDeck[] = [
  {
    id: "turkish-travel",
    name: "Turkish for travel",
    description: "Cafés, markets, taxis and hotels.",
    languages: { native: "English", foreign: "Turkish" },
    cardCount: 480,
    download: { kind: "idle" },
  },
  {
    id: "portuguese-br",
    name: "Brazilian Portuguese 1",
    description: "The 600 most common words, with example sentences.",
    languages: { native: "English", foreign: "Portuguese" },
    cardCount: 1200,
    download: { kind: "downloading", fraction: 0.42 },
  },
  {
    id: "greek-sounds",
    name: "Greek sounds",
    description: "The alphabet and its sounds, with minimal recordings.",
    languages: { native: "English", foreign: "Greek" },
    cardCount: 96,
    download: { kind: "failed", message: "The network is offline." },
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

const tea = {
  native: { text: "I'd like a mint tea, please.", note: "at a café" },
  foreign: { text: "3afak, bghit atay b na3na3.", note: "3afak: please. Na3na3: mint." },
  audio: "tea.m4a",
};

const price = {
  native: { text: "How much is it?", note: null },
  foreign: { text: "Bshal hada?", note: "Hada: this one. Point at the thing." },
  audio: "price.m4a",
};

const noProblem = {
  native: { text: "No problem.", note: null },
  foreign: { text: "Mashi mushkil.", note: null },
  audio: "no-problem.m4a",
};

export const cards: readonly CardFace[] = [
  {
    instruction: "Say it in Darija",
    prompt: { native: tea.native, foreign: null, audio: null },
    answer: tea,
  },
  {
    instruction: "What does it mean?",
    prompt: { native: null, foreign: price.foreign, audio: price.audio },
    answer: price,
  },
  {
    instruction: "Listen. What does it mean?",
    prompt: { native: null, foreign: null, audio: noProblem.audio },
    answer: noProblem,
  },
];

export const sessionResult: SessionResult = { answered: 37, forgotten: 6 };
