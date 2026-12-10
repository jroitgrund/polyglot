import type { DeckInfo } from "../core/deck.ts";
import { loadAudio } from "./deckCache.ts";

/** The audio of one screen. `stop` stops only the audio that this channel started. */
export interface AudioChannel {
  readonly play: (name: string) => void;
  readonly stop: () => void;
}

interface Loading {
  readonly kind: "loading";
  readonly channel: AudioChannel;
}

type Current =
  | Loading
  | {
      readonly kind: "playing";
      readonly channel: AudioChannel;
      readonly audio: HTMLAudioElement;
      readonly url: string;
    };

/** One recording at a time, for all channels. */
let current: Current | undefined;

export function openAudioChannel(info: DeckInfo): AudioChannel {
  const channel: AudioChannel = {
    play: (name) => {
      start(channel, info, name);
    },
    stop: () => {
      if (current?.channel === channel) {
        stopCurrent();
      }
    },
  };
  return channel;
}

/**
 * A load that a later play or a stop overtook does not play. A browser can refuse to play audio
 * before the user touches the page: the replay button then works.
 */
function start(channel: AudioChannel, info: DeckInfo, name: string): void {
  stopCurrent();
  const loading: Loading = { kind: "loading", channel };
  current = loading;
  void playWhenLoaded(loading, info, name);
}

async function playWhenLoaded(loading: Loading, info: DeckInfo, name: string): Promise<void> {
  try {
    const blob = await loadAudio(info, name);
    if (current !== loading) {
      return;
    }
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    current = { kind: "playing", channel: loading.channel, audio, url };
    await audio.play();
  } catch (error) {
    console.warn(error);
  }
}

function stopCurrent(): void {
  if (current?.kind === "playing") {
    current.audio.pause();
    URL.revokeObjectURL(current.url);
  }
  current = undefined;
}
