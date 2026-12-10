import { CATEGORIES } from "../data/words";
import type { Selections } from "../types/game";
import { toWordOption } from "./wordOption";

export const DEFAULT_TTS_VOICE_STYLE_PATH = "/supertonic/voice_styles/M1.json";

export const TTS_VOICE_STYLE_OPTIONS = [
  {
    label: "標準 M1",
    value: DEFAULT_TTS_VOICE_STYLE_PATH,
  },
  {
    label: "やわらかめ",
    value: "/supertonic/voice_styles/M1-soft.json",
  },
  {
    label: "あかるめ",
    value: "/supertonic/voice_styles/M1-bright.json",
  },
  {
    label: "はっきり",
    value: "/supertonic/voice_styles/M1-clear.json",
  },
  {
    label: "あたたかめ",
    value: "/supertonic/voice_styles/M1-warm.json",
  },
] as const;

export function buildRandomTtsSelections(random = Math.random): Selections {
  return Object.fromEntries(
    CATEGORIES.map((category) => {
      const index = Math.floor(random() * category.words.length);
      return [category.key, toWordOption(category.words[index])];
    }),
  ) as Selections;
}
