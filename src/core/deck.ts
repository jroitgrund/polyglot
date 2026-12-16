import { uniq, uniqBy } from "es-toolkit";
import Papa from "papaparse";
import { z } from "zod";

export const cardKindSchema = z.enum(["read", "listen", "say"]);

export type CardKind = z.infer<typeof cardKindSchema>;

export type CardId = `${string}/${CardKind}`;

export const cardIdSchema = z.templateLiteral([z.string(), "/", cardKindSchema]);

export interface Text {
  readonly text: string;
  readonly note: string | null;
}

export interface Row {
  readonly id: string;
  readonly cards: readonly CardKind[];
  readonly native: Text;
  readonly foreign: Text;
  /** The file name of the recording of the foreign text, in the deck folder. */
  readonly audio: string | null;
}

export interface Card {
  readonly id: CardId;
  readonly kind: CardKind;
  readonly row: Row;
}

export interface Deck {
  /** In the order of the rows, then in the order of `cards` inside a row. */
  readonly cards: readonly Card[];
  readonly cardsById: Readonly<Record<CardId, Card>>;
}

export interface Languages {
  readonly native: string;
  readonly foreign: string;
}

export interface DeckInfo {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly languages: Languages;
  /** The version that each device must reach. The bucket holds its cards file. */
  readonly version: number;
  /** The cards of this version, so the app can show it before the download. */
  readonly cardCount: number;
}

export type DeckParseResult =
  | { readonly kind: "parsed"; readonly deck: Deck }
  | { readonly kind: "invalid"; readonly message: string };

const optionalTextSchema = z.string().transform((value) => (value === "" ? null : value));

const rowSchema = z
  .object({
    id: z.uuid(),
    cards: z
      .string()
      .transform((value): readonly string[] => value.split(" ").filter((kind) => kind !== ""))
      .pipe(z.array(cardKindSchema).min(1).readonly()),
    native_text: z.string().min(1),
    native_note: optionalTextSchema,
    foreign_text: z.string().min(1),
    foreign_note: optionalTextSchema,
    audio: optionalTextSchema,
  })
  .readonly()
  .transform((row): Row => ({
    id: row.id,
    cards: row.cards,
    native: { text: row.native_text, note: row.native_note },
    foreign: { text: row.foreign_text, note: row.foreign_note },
    audio: row.audio === null ? null : `${row.id}-${row.audio}.m4a`,
  }))
  .refine((row) => uniq(row.cards).length === row.cards.length, "A row repeats a card.")
  .refine(
    (row) => !row.cards.includes("listen") || row.audio !== null,
    "A row with a listen card has no audio.",
  );

const rowsSchema = z
  .array(rowSchema)
  .readonly()
  .refine(
    (rows) => uniqBy(rows, (row) => row.id).length === rows.length,
    "Two rows have the same id.",
  );

export function parseDeck(csv: string): DeckParseResult {
  const table = Papa.parse<unknown>(csv, { header: true, skipEmptyLines: true });
  const tableError = table.errors[0];
  if (tableError !== undefined) {
    return { kind: "invalid", message: `Row ${String(tableError.row)}: ${tableError.message}` };
  }
  const rows = rowsSchema.safeParse(table.data);
  if (!rows.success) {
    return { kind: "invalid", message: z.prettifyError(rows.error) };
  }
  const cards = rows.data.flatMap((row) =>
    row.cards.map((kind): Card => ({ id: `${row.id}/${kind}`, kind, row })),
  );
  return {
    kind: "parsed",
    deck: { cards, cardsById: Object.fromEntries(cards.map((card) => [card.id, card])) },
  };
}
