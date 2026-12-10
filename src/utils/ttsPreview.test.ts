import { describe, expect, test, vi } from "vitest";
import {
  buildRandomTtsSelections,
  DEFAULT_TTS_VOICE_STYLE_PATH,
  TTS_VOICE_STYLE_OPTIONS,
} from "./ttsPreview";

describe("ttsPreview", () => {
  test("exports the default voice style path", () => {
    expect(DEFAULT_TTS_VOICE_STYLE_PATH).toBe("/supertonic/voice_styles/M1.json");
  });

  test("exposes multiple voice style presets", () => {
    expect(TTS_VOICE_STYLE_OPTIONS.map((option) => option.value)).toEqual([
      "/supertonic/voice_styles/M1.json",
      "/supertonic/voice_styles/M1-soft.json",
      "/supertonic/voice_styles/M1-bright.json",
      "/supertonic/voice_styles/M1-clear.json",
      "/supertonic/voice_styles/M1-warm.json",
    ]);
  });

  test("buildRandomTtsSelections picks one word from each category", () => {
    const random = vi
      .fn()
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.5)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.25)
      .mockReturnValueOnce(0.75);

    const selections = buildRandomTtsSelections(random);

    expect(selections.who).toMatchObject({ display: "アイドルが" });
    expect(selections.when).toBeDefined();
    expect(selections.where).toMatchObject({ display: "うちゅうで" });
    expect(selections.what).toBeDefined();
    expect(selections.action).toBeDefined();
    expect(random).toHaveBeenCalledTimes(5);
  });
});
