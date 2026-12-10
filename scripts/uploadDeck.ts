// Uploads the files of decks/<deck id>/ to the R2 bucket. Run: node scripts/uploadDeck.ts <deck id>
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { limitAsync, partition } from "es-toolkit";
import { type Freshness, deckFile } from "../src/core/deckFiles.ts";

const BUCKET = "polyglot-decks";
const PARALLEL_UPLOADS = 8;

const CACHE_CONTROL: Readonly<Record<Freshness, string>> = {
  mutable: "no-cache",
  immutable: "public, max-age=31536000, immutable",
};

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
  const file = deckFile(id, name);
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
      `${BUCKET}/${file.path}`,
      "--remote",
      `--file=${path.join(folder, name)}`,
      `--content-type=${contentType}`,
      `--cache-control=${CACHE_CONTROL[file.freshness]}`,
    ],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  const exit: readonly unknown[] = await once(wrangler, "exit");
  const code = exit[0];
  if (code !== 0) {
    throw new Error(`${file.path}: wrangler exited with ${String(code)}`);
  }
  console.log(file.path);
}

// The new cards.csv names the new audio, so the audio must be in the bucket before it.
const [audio, cards] = partition(
  await readdir(folder),
  (name) => deckFile(deckId, name).freshness === "immutable",
);
const uploadLimited = limitAsync(upload, PARALLEL_UPLOADS);
await Promise.all(audio.map((name) => uploadLimited(deckId, name)));
await Promise.all(cards.map((name) => uploadLimited(deckId, name)));
