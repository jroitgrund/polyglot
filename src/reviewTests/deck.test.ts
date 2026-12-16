import { describe, expect, test } from "vitest";
import type { DeckInfo } from "../core/deck.ts";
import { parseDeck } from "../core/deck.ts";
import { cardFace } from "../core/face.ts";
import { DECK_ID, HEADER, deckOf, defined, ids, loadDeck, rowId } from "./simulation.ts";

describe("deck", () => {
  test("lists the cards in the order of the rows, then of the cards column", () => {
    const deck = deckOf(2, () => ["say", "read"]);
    expect(ids(deck.cards)).toEqual([
      `${rowId(0)}/say`,
      `${rowId(0)}/read`,
      `${rowId(1)}/say`,
      `${rowId(1)}/read`,
    ]);
  });

  test("reads the notes and names the audio file", () => {
    const deck = loadDeck(
      [HEADER, `${rowId(0)},read,hello,greeting,salam,"formal, polite",abc123`].join("\n"),
    );
    expect(defined(deck.cards[0]).row).toEqual({
      id: rowId(0),
      cards: ["read"],
      native: { text: "hello", note: "greeting" },
      foreign: { text: "salam", note: "formal, polite" },
      audio: `${rowId(0)}-abc123.m4a`,
    });
  });

  test("reads an empty note and empty audio as none", () => {
    const deck = loadDeck([HEADER, `${rowId(0)},say,hello,,salam,,`].join("\n"));
    expect(defined(deck.cards[0]).row).toMatchObject({
      native: { text: "hello", note: null },
      foreign: { text: "salam", note: null },
      audio: null,
    });
  });

  test.each([
    ["an unknown card", `${rowId(0)},write,a,,b,,h`],
    ["no card", `${rowId(0)},,a,,b,,h`],
    ["a repeated card", `${rowId(0)},say say,a,,b,,h`],
    ["a listen card with no audio", `${rowId(0)},listen,a,,b,,`],
    ["an id that is not a UUID", `row-1,say,a,,b,,h`],
    ["no native text", `${rowId(0)},say,,,b,,h`],
    ["no foreign text", `${rowId(0)},say,a,,,,h`],
    ["two rows with the same id", `${rowId(0)},say,a,,b,,h\n${rowId(0)},read,c,,d,,h`],
  ])("refuses %s", (_, rows) => {
    expect(parseDeck([HEADER, rows].join("\n")).kind).toBe("invalid");
  });

  test("refuses a file with a missing column", () => {
    expect(parseDeck(`id,cards\n${rowId(0)},say`).kind).toBe("invalid");
  });
});

const info: DeckInfo = {
  id: DECK_ID,
  name: "Darija travel",
  description: "Travel phrases.",
  languages: { native: "English", foreign: "Darija" },
  version: 1,
  cardCount: 3,
};
const deck = loadDeck(
  [HEADER, `${rowId(0)},read listen say,hello,greeting,salam,polite,abc`].join("\n"),
);
const native = { text: "hello", note: "greeting" };
const foreign = { text: "salam", note: "polite" };
const audio = `${rowId(0)}-abc.m4a`;
const nativeBand = { kind: "native", text: native } as const;
const foreignBand = { kind: "foreign", text: foreign, playable: true } as const;

describe("card face", () => {
  test("read prompts with the foreign side, and plays its audio with the prompt", () => {
    const card = defined(deck.cards[0]);
    expect(cardFace(info, card, false)).toEqual({
      instruction: "What does it mean?",
      prompt: [foreignBand],
      answer: [],
      audio,
      autoplay: audio,
    });
    expect(cardFace(info, card, true)).toMatchObject({
      prompt: [foreignBand],
      answer: [nativeBand],
      autoplay: null,
    });
  });

  test("listen prompts with the audio only, then shows the foreign text with the audio", () => {
    const card = defined(deck.cards[1]);
    expect(cardFace(info, card, false)).toEqual({
      instruction: "Listen. What does it mean?",
      prompt: [{ kind: "audio" }],
      answer: [],
      audio,
      autoplay: audio,
    });
    expect(cardFace(info, card, true)).toMatchObject({
      prompt: [foreignBand],
      answer: [nativeBand],
      autoplay: null,
    });
  });

  test("say prompts with the native side, and plays the audio at the reveal", () => {
    const card = defined(deck.cards[2]);
    expect(cardFace(info, card, false)).toEqual({
      instruction: "Say it in Darija",
      prompt: [nativeBand],
      answer: [],
      audio,
      autoplay: null,
    });
    expect(cardFace(info, card, true)).toMatchObject({
      prompt: [nativeBand],
      answer: [foreignBand],
      autoplay: audio,
    });
  });
});
