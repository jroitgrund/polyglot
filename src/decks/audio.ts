import type { DeckInfo } from "../core/deck.ts";
import { loadAudio } from "./deckCache.ts";

let playing: { readonly audio: HTMLAudioElement; readonly url: string } | undefined;

/** Stops the recording that plays, then plays this one. */
export async function playDeckAudio(info: DeckInfo, name: string): Promise<void> {
  const url = URL.createObjectURL(await loadAudio(info, name));
  if (playing !== undefined) {
    playing.audio.pause();
    URL.revokeObjectURL(playing.url);
  }
  const audio = new Audio(url);
  playing = { audio, url };
  await audio.play();
}
