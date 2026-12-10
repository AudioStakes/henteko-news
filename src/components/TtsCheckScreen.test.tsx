import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TtsCheckScreen } from "./TtsCheckScreen";

const mockSpeak = vi.fn();
const mockCancel = vi.fn();
const mockWarmup = vi.fn();
const speechState = {
  isSupported: true,
  isSpeaking: false,
  isBackendReady: true,
};

vi.mock("../hooks/useSpeech", () => ({
  useSpeech: () => ({
    speak: mockSpeak,
    cancel: mockCancel,
    warmup: mockWarmup,
    isSupported: speechState.isSupported,
    isSpeaking: speechState.isSpeaking,
    isBackendReady: speechState.isBackendReady,
  }),
}));

vi.mock("../utils/ttsPreview", () => ({
  DEFAULT_TTS_VOICE_STYLE_PATH: "/supertonic/voice_styles/M1.json",
  TTS_VOICE_STYLE_OPTIONS: [
    {
      label: "標準 M1",
      value: "/supertonic/voice_styles/M1.json",
    },
    {
      label: "あかるめ",
      value: "/supertonic/voice_styles/M1-bright.json",
    },
  ],
  buildRandomTtsSelections: () => ({
    who: { display: "ネコが" },
    when: { display: "きのうのよる" },
    where: { display: "うちゅうで" },
    what: { display: "アイスを" },
    action: { display: "たたいた", speech: "たたきました" },
  }),
}));

describe("TtsCheckScreen", () => {
  beforeEach(() => {
    mockSpeak.mockReset();
    mockCancel.mockReset();
    mockWarmup.mockReset();
    mockSpeak.mockReturnValue(true);
    speechState.isSupported = true;
    speechState.isSpeaking = false;
    speechState.isBackendReady = true;
  });

  it("builds a random preview and sends custom voice settings to speak", () => {
    render(<TtsCheckScreen imageUrl="/test.png" isOffline={false} />);

    expect(mockWarmup).toHaveBeenCalledTimes(1);
    expect(screen.getByText("ネコが")).toBeInTheDocument();
    expect(
      screen.getByText("ニュースです！ネコが、きのうのよる、うちゅうで、アイスを、たたきました！"),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("声のパターン"), { target: { value: "custom" } });
    fireEvent.change(screen.getByLabelText("voiceStylePath"), {
      target: { value: "/supertonic/voice_styles/custom.json" },
    });
    fireEvent.change(screen.getByLabelText("読み上げ速度 0.75"), { target: { value: "1.05" } });
    fireEvent.click(screen.getByRole("button", { name: "よみあげる" }));

    expect(mockSpeak).toHaveBeenCalledWith(
      "ニュースです！ネコが、きのうのよる、うちゅうで、アイスを、たたきました！",
      expect.objectContaining({
        rate: 1.05,
        pitch: 1,
        singleUtterance: true,
        tailSilenceMs: 2000,
        voiceStylePath: "/supertonic/voice_styles/custom.json",
      }),
    );
  });

  it("uses a preset voice style when selected", () => {
    render(<TtsCheckScreen imageUrl="/test.png" isOffline={false} />);

    fireEvent.change(screen.getByLabelText("声のパターン"), {
      target: { value: "/supertonic/voice_styles/M1-bright.json" },
    });
    fireEvent.click(screen.getByRole("button", { name: "よみあげる" }));

    expect(mockSpeak).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        tailSilenceMs: 2000,
        voiceStylePath: "/supertonic/voice_styles/M1-bright.json",
      }),
    );
  });

  it("stops playback when the stop button is pressed", () => {
    speechState.isSpeaking = true;
    render(<TtsCheckScreen imageUrl="/test.png" isOffline={false} />);

    fireEvent.click(screen.getByRole("button", { name: "とめる" }));

    expect(mockCancel).toHaveBeenCalledTimes(1);
  });
});
