import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_NEWS_SPEECH_CONFIG } from "../constants/speech";

type SpeakOptions = {
  onEnd?: () => void;
  onError?: (reason: "timeout" | "error") => void;
  singleUtterance?: boolean;
};

const WEB_SPEECH_LANG = "ja-JP";

function splitSpeechText(text: string, singleUtterance = false) {
  if (singleUtterance) return [text.trim()].filter(Boolean);
  return text
    .split(/[、。！!？?]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function useWebSpeech() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isBackendReady, setIsBackendReady] = useState<boolean | null>(null);
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const requestIdRef = useRef(0);

  const isSupported =
    typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof window.SpeechSynthesisUtterance !== "undefined";

  const cleanup = useCallback(() => {
    if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
    window.speechSynthesis.cancel();
    currentUtteranceRef.current = null;
  }, []);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
      cleanup();
      setIsSpeaking(false);
    },
    [cleanup],
  );

  const warmup = useCallback(() => {
    setIsBackendReady(isSupported);
  }, [isSupported]);

  const cancel = useCallback(() => {
    requestIdRef.current += 1;
    cleanup();
    setIsSpeaking(false);
  }, [cleanup]);

  const speak = useCallback(
    (text: string, options: SpeakOptions) => {
      if (!isSupported || isSpeaking) return false;

      const parts = splitSpeechText(text, options.singleUtterance);
      if (parts.length === 0) return false;

      requestIdRef.current += 1;
      const requestId = requestIdRef.current;
      setIsSpeaking(true);
      setIsBackendReady(true);

      const speakPart = (index: number) => {
        if (requestId !== requestIdRef.current) return;
        if (index >= parts.length) {
          currentUtteranceRef.current = null;
          setIsSpeaking(false);
          options.onEnd?.();
          return;
        }

        const utterance = new window.SpeechSynthesisUtterance(parts[index]);
        utterance.lang = WEB_SPEECH_LANG;
        utterance.rate = DEFAULT_NEWS_SPEECH_CONFIG.rate;
        utterance.pitch = DEFAULT_NEWS_SPEECH_CONFIG.pitch;
        utterance.onend = () => {
          if (requestId !== requestIdRef.current) return;
          currentUtteranceRef.current = null;
          speakPart(index + 1);
        };
        utterance.onerror = () => {
          if (requestId !== requestIdRef.current) return;
          currentUtteranceRef.current = null;
          setIsSpeaking(false);
          options.onError?.("error");
        };

        currentUtteranceRef.current = utterance;
        window.speechSynthesis.speak(utterance);
      };

      speakPart(0);
      return true;
    },
    [isSpeaking, isSupported],
  );

  return { isSupported, isSpeaking, isBackendReady, speak, warmup, cancel };
}
