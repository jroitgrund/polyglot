// Uploads the files of decks/<deck id>/ to the R2 bucket. Run: node scripts/uploadDeck.ts <deck id>
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { limitAsync } from "es-toolkit";
import { deckFilePath } from "../src/core/deckFiles.ts";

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

const uploadLimited = limitAsync(upload, PARALLEL_UPLOADS);
await Promise.all((await readdir(folder)).map((name) => uploadLimited(deckId, name)));
