import { useCallback, useEffect, useRef, useState } from "react";
import {
  preloadSupertonic,
  synthesizeSupertonicSpeech,
} from "../utils/supertonic/supertonicClient";

type SpeakOptions = {
  rate: number;
  pitch: number;
  voiceStylePath?: string;
  tailSilenceMs?: number;
  onEnd?: () => void;
  onError?: (reason: "timeout" | "error") => void;
  singleUtterance?: boolean;
};

const START_WATCHDOG_TIMEOUT_MS = 1500;
const speechWarmupState = { warmed: false };

function splitSpeechText(text: string, singleUtterance = false) {
  if (singleUtterance) return [text.trim()].filter(Boolean);
  return text
    .split(/[、。！!？?]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function useSpeech() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isBackendReady, setIsBackendReady] = useState<boolean | null>(null);
  const isSpeakingRef = useRef(false);
  const requestIdRef = useRef(0);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioContextRef = useRef<AudioContext | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const startWatchdogRef = useRef<number | null>(null);
  const activeRevokeRef = useRef<(() => void) | null>(null);

  const isSupported =
    typeof window !== "undefined" &&
    typeof window.Audio !== "undefined" &&
    typeof window.fetch !== "undefined";

  const setSpeaking = useCallback((next: boolean) => {
    isSpeakingRef.current = next;
    setIsSpeaking(next);
  }, []);

  const cleanupPlayback = useCallback(() => {
    if (startWatchdogRef.current !== null) {
      window.clearTimeout(startWatchdogRef.current);
      startWatchdogRef.current = null;
    }
    if (activeSourceRef.current) {
      activeSourceRef.current.onended = null;
      try {
        activeSourceRef.current.stop();
      } catch {
        // Ignore already-stopped sources.
      }
      activeSourceRef.current.disconnect();
      activeSourceRef.current = null;
    }
    if (activeAudioRef.current) {
      activeAudioRef.current.onended = null;
      activeAudioRef.current.onerror = null;
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    activeRevokeRef.current?.();
    activeRevokeRef.current = null;
  }, []);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
      cleanupPlayback();
      isSpeakingRef.current = false;
    },
    [cleanupPlayback],
  );

  const cancel = useCallback(() => {
    if (!isSupported) return;
    requestIdRef.current += 1;
    cleanupPlayback();
    setSpeaking(false);
  }, [cleanupPlayback, isSupported, setSpeaking]);

  const warmup = useCallback(() => {
    if (!isSupported || speechWarmupState.warmed) return;
    speechWarmupState.warmed = true;
    void Promise.resolve(preloadSupertonic())
      .then((ready) => {
        setIsBackendReady(ready);
      })
      .catch(() => {
        setIsBackendReady(false);
      });
  }, [isSupported]);

  const getAudioContext = useCallback(() => {
    if (activeAudioContextRef.current) return activeAudioContextRef.current;
    if (typeof window.AudioContext === "undefined") return null;
    activeAudioContextRef.current = new window.AudioContext();
    return activeAudioContextRef.current;
  }, []);

  const playThroughAudioContext = useCallback(
    async (
      samples: number[] | Float32Array,
      sampleRate: number,
      requestId: number,
      onEnd: () => void,
    ) => {
      const audioContext = getAudioContext();
      if (!audioContext) return false;

      try {
        await audioContext.resume();
      } catch {
        // Ignore resume failures and fall back to the normal error path.
      }

      const pcm = samples instanceof Float32Array ? samples : Float32Array.from(samples);
      const buffer = audioContext.createBuffer(1, pcm.length, sampleRate);
      buffer.copyToChannel(Float32Array.from(pcm), 0);

      const source = audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(audioContext.destination);
      source.onended = () => {
        if (requestId !== requestIdRef.current) return;
        cleanupPlayback();
        void onEnd();
      };
      activeSourceRef.current = source;
      source.start();
      return true;
    },
    [cleanupPlayback, getAudioContext],
  );

  const speak = useCallback(
    (text: string, options: SpeakOptions) => {
      if (!isSupported || isSpeakingRef.current || isBackendReady === false) return false;
      const parts = splitSpeechText(text, options.singleUtterance);
      if (parts.length === 0) return false;

      requestIdRef.current += 1;
      const requestId = requestIdRef.current;
      setSpeaking(true);

      const playPart = async (index: number): Promise<void> => {
        if (requestId !== requestIdRef.current) return;
        if (index >= parts.length) {
          cleanupPlayback();
          setSpeaking(false);
          options.onEnd?.();
          return;
        }

        try {
          const audioContext = getAudioContext();
          if (audioContext) {
            void audioContext.resume();
          }
          const ready = await Promise.resolve(preloadSupertonic());
          setIsBackendReady(ready);
          if (!ready) {
            cleanupPlayback();
            setSpeaking(false);
            return;
          }

          cleanupPlayback();
          if (startWatchdogRef.current !== null) window.clearTimeout(startWatchdogRef.current);
          startWatchdogRef.current = window.setTimeout(() => {
            if (requestId !== requestIdRef.current) return;
            cleanupPlayback();
            setSpeaking(false);
            options.onError?.("timeout");
          }, START_WATCHDOG_TIMEOUT_MS);

          const result = await synthesizeSupertonicSpeech({
            text: parts[index],
            speed: options.rate,
            voiceStylePath: options.voiceStylePath,
            tailSilenceMs: options.tailSilenceMs,
          });
          if (requestId !== requestIdRef.current) {
            result.revoke();
            return;
          }
          if (startWatchdogRef.current !== null) {
            window.clearTimeout(startWatchdogRef.current);
            startWatchdogRef.current = null;
          }

          activeRevokeRef.current = result.revoke;
          const played = await playThroughAudioContext(
            result.wav,
            result.sampleRate,
            requestId,
            () => playPart(index + 1),
          );

          if (!played) {
            const audio = new Audio(result.url);
            activeAudioRef.current = audio;

            audio.onended = () => {
              if (requestId !== requestIdRef.current) return;
              cleanupPlayback();
              void playPart(index + 1);
            };
            audio.onerror = () => {
              if (requestId !== requestIdRef.current) return;
              cleanupPlayback();
              setSpeaking(false);
              options.onError?.("error");
            };

            await audio.play();
          }
        } catch {
          if (requestId !== requestIdRef.current) return;
          cleanupPlayback();
          setSpeaking(false);
          options.onError?.("error");
        }
      };

      void playPart(0);
      return true;
    },
    [
      cleanupPlayback,
      getAudioContext,
      isBackendReady,
      isSupported,
      playThroughAudioContext,
      setSpeaking,
    ],
  );

  return { isSupported, isSpeaking, isBackendReady, speak, warmup, cancel };
}
