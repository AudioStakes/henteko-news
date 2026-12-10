import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSpeech } from "./useSpeech";

const { mockPreload, mockSynthesize } = vi.hoisted(() => ({
  mockPreload: vi.fn(),
  mockSynthesize: vi.fn(),
}));

vi.mock("../utils/supertonic/supertonicClient", () => ({
  preloadSupertonic: mockPreload,
  synthesizeSupertonicSpeech: mockSynthesize,
}));

describe("useSpeech", () => {
  const audioSources: Array<{
    onended: (() => void) | null;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];
  let mockAudioContext: {
    resume: ReturnType<typeof vi.fn>;
    createBuffer: ReturnType<typeof vi.fn>;
    createBufferSource: ReturnType<typeof vi.fn>;
    destination: Record<string, never>;
  };

  async function waitForAudioSource() {
    for (let i = 0; i < 10 && audioSources.length === 0; i += 1) {
      await Promise.resolve();
    }
  }

  beforeEach(() => {
    audioSources.length = 0;
    mockPreload.mockReset();
    mockSynthesize.mockReset();
    mockPreload.mockResolvedValue(true);
    mockAudioContext = {
      resume: vi.fn(async () => {}),
      createBuffer: vi.fn((_channels: number, length: number) => {
        const channel = new Float32Array(length);
        return {
          copyToChannel: (samples: Float32Array) => channel.set(samples),
        };
      }),
      createBufferSource: vi.fn(() => {
        const source = {
          onended: null,
          connect: vi.fn(),
          disconnect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        };
        audioSources.push(source);
        return source;
      }),
      destination: {},
    };
    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      value: function MockAudioContext() {
        return mockAudioContext;
      },
    });
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:mock"),
      revokeObjectURL: vi.fn(),
    });
  });

  it("returns false when speak is called while busy", () => {
    mockSynthesize.mockResolvedValue({
      url: "blob:1",
      revoke: vi.fn(),
      durationSec: 1,
      sampleRate: 44100,
      wav: [0, 0, 0],
    });
    const { result } = renderHook(() => useSpeech());

    const first = result.current.speak("こんにちは", { rate: 1, pitch: 1 });
    const second = result.current.speak("にどめ", { rate: 1, pitch: 1 });

    expect(first).toBe(true);
    expect(second).toBe(false);
  });

  it("warmup calls preloadSupertonic", () => {
    const { result } = renderHook(() => useSpeech());
    act(() => result.current.warmup());
    expect(mockPreload).toHaveBeenCalledTimes(1);
  });

  it("forwards the selected voice style path to synthesis", async () => {
    mockSynthesize.mockResolvedValue({
      url: "blob:voice-style",
      revoke: vi.fn(),
      durationSec: 1,
      sampleRate: 44100,
      wav: [0, 0, 0],
    });

    const { result } = renderHook(() => useSpeech());
    act(() =>
      result.current.speak("こんにちは", {
        rate: 1,
        pitch: 1,
        voiceStylePath: "/supertonic/voice_styles/custom.json",
      }),
    );
    await waitForAudioSource();

    expect(mockSynthesize).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "こんにちは",
        speed: 1,
        voiceStylePath: "/supertonic/voice_styles/custom.json",
      }),
    );
  });

  it("forwards tailSilenceMs to synthesis", async () => {
    mockSynthesize.mockResolvedValue({
      url: "blob:tail-silence",
      revoke: vi.fn(),
      durationSec: 1,
      sampleRate: 44100,
      wav: [0, 0, 0],
    });

    const { result } = renderHook(() => useSpeech());
    act(() =>
      result.current.speak("こんにちは", {
        rate: 1,
        pitch: 1,
        tailSilenceMs: 1000,
      }),
    );
    await waitForAudioSource();

    expect(mockSynthesize).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "こんにちは",
        tailSilenceMs: 1000,
      }),
    );
  });

  it("calls onEnd after successful playback", async () => {
    const revoke = vi.fn();
    const onEnd = vi.fn();
    mockSynthesize.mockResolvedValue({
      url: "blob:ok",
      revoke,
      durationSec: 1,
      sampleRate: 44100,
      wav: [0, 0, 0],
    });

    const { result } = renderHook(() => useSpeech());
    act(() => result.current.speak("こんにちは", { rate: 1, pitch: 1, onEnd }));
    await waitForAudioSource();
    act(() => audioSources[0].onended?.());

    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  it('calls onError("error") when synthesis fails', async () => {
    const onError = vi.fn();
    mockSynthesize.mockRejectedValue(new Error("boom"));
    const { result } = renderHook(() => useSpeech());

    act(() => result.current.speak("こんにちは", { rate: 1, pitch: 1, onError }));
    await Promise.resolve();
    await Promise.resolve();

    expect(onError).toHaveBeenCalledWith("error");
  });

  it("does not call stale onEnd after cancel", async () => {
    const onEnd = vi.fn();
    const revoke = vi.fn();
    mockSynthesize.mockResolvedValue({
      url: "blob:cancel",
      revoke,
      durationSec: 1,
      sampleRate: 44100,
      wav: [0, 0, 0],
    });

    const { result } = renderHook(() => useSpeech());
    act(() => result.current.speak("こんにちは", { rate: 1, pitch: 1, onEnd }));
    await waitForAudioSource();
    act(() => result.current.cancel());
    act(() => audioSources[0].onended?.());

    expect(onEnd).not.toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledTimes(1);
  });
});
