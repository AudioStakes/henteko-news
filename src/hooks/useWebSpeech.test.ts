import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWebSpeech } from "./useWebSpeech";

class MockSpeechSynthesisUtterance {
  text: string;
  lang = "";
  rate = 1;
  pitch = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

describe("useWebSpeech", () => {
  const speak = vi.fn();
  const cancel = vi.fn();
  const synth = { speak, cancel };
  const originalSpeechSynthesis = Object.getOwnPropertyDescriptor(window, "speechSynthesis");
  const originalUtterance = Object.getOwnPropertyDescriptor(window, "SpeechSynthesisUtterance");

  beforeEach(() => {
    speak.mockReset();
    cancel.mockReset();
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: synth,
    });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: MockSpeechSynthesisUtterance,
    });
  });

  afterEach(() => {
    if (originalSpeechSynthesis) {
      Object.defineProperty(window, "speechSynthesis", originalSpeechSynthesis);
    } else {
      Reflect.deleteProperty(window, "speechSynthesis");
    }

    if (originalUtterance) {
      Object.defineProperty(window, "SpeechSynthesisUtterance", originalUtterance);
    } else {
      Reflect.deleteProperty(window, "SpeechSynthesisUtterance");
    }
  });

  it("speaks via Web Speech API", () => {
    const { result } = renderHook(() => useWebSpeech());

    act(() => {
      expect(
        result.current.speak("ニュースです！テスト", {
          singleUtterance: true,
        }),
      ).toBe(true);
    });

    expect(speak).toHaveBeenCalledTimes(1);
    const utterance = speak.mock.calls[0]?.[0] as MockSpeechSynthesisUtterance;
    expect(utterance.text).toBe("ニュースです！テスト");
    expect(utterance.lang).toBe("ja-JP");
    expect(utterance.rate).toBe(0.75);
    expect(utterance.pitch).toBe(1.25);

    act(() => {
      utterance.onend?.();
    });

    expect(result.current.isSpeaking).toBe(false);
  });

  it("reports unsupported when Web Speech API is missing", () => {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: undefined,
    });

    const { result } = renderHook(() => useWebSpeech());

    expect(result.current.isSupported).toBe(false);
    expect(result.current.isBackendReady).toBeNull();
    expect(result.current.speak("テスト", { singleUtterance: true })).toBe(false);
  });
});
