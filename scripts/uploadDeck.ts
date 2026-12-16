// Uploads one version of a deck, from decks/<deck id>/, to the R2 bucket.
// Run: node scripts/uploadDeck.ts <deck id>
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { limitAsync, partition } from "es-toolkit";
import { deckFilePath, deckFileUrl } from "../src/core/deckFiles.ts";

const BUCKET = "polyglot-decks";
const PARALLEL_UPLOADS = 8;

// A deck file never changes at its URL.
const CACHE_CONTROL = "public, max-age=31536000, immutable";

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".csv": "text/csv; charset=utf-8",
  ".m4a": "audio/mp4",
};

const deckId = process.argv[2];
if (deckId === undefined) {
  throw new Error("Usage: node scripts/uploadDeck.ts <deck id>");
}
const folder = path.join(import.meta.dirname, "..", "decks", deckId);

async function upload(id: string, name: string): Promise<void> {
  const filePath = deckFilePath(id, name);
  const contentType = CONTENT_TYPES[path.extname(name)];
  if (contentType === undefined) {
    throw new Error(`${name}: unknown file type`);
  }
  const wrangler = spawn(
    "pnpm",
    [
      "exec",
      "wrangler",
      "r2",
      "object",
      "put",
      `${BUCKET}/${filePath}`,
      "--remote",
      `--file=${path.join(folder, name)}`,
      `--content-type=${contentType}`,
      `--cache-control=${CACHE_CONTROL}`,
    ],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  const exit: readonly unknown[] = await once(wrangler, "exit");
  const code = exit[0];
  if (code !== 0) {
    throw new Error(`${filePath}: wrangler exited with ${String(code)}`);
  }
  console.log(filePath);
}

/** A device never downloads the same name twice, so a changed cards file needs a new version. */
async function refuseChangedCards(id: string, name: string): Promise<void> {
  const url = deckFileUrl(deckFilePath(id, name));
  const response = await fetch(url);
  if (response.status === 404) {
    return;
  }
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${String(response.status)}`);
  }
  if ((await response.text()) !== (await readFile(path.join(folder, name), "utf-8"))) {
    throw new Error(`${name} is already in the bucket, with other content. Build a new version.`);
  }
}

const [cards, audio] = partition(await readdir(folder), (name) => path.extname(name) === ".csv");
const [cardsName] = cards;
if (cardsName === undefined || cards.length > 1) {
  throw new Error(`${folder} must hold one cards file, but it holds ${String(cards.length)}.`);
}
await refuseChangedCards(deckId, cardsName);
const uploadLimited = limitAsync(upload, PARALLEL_UPLOADS);
await Promise.all(audio.map((name) => uploadLimited(deckId, name)));
// Last, so a cards file in the bucket means that its audio is there too.
await upload(deckId, cardsName);
