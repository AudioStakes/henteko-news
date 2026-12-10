import { useEffect, useMemo, useState } from "react";
import { CATEGORIES } from "../data/words";
import type { Selections } from "../types/game";
import { ANALYTICS_EVENT_NAMES, trackError, trackEvent } from "../utils/analytics";
import { buildNewsLines, toSpeechText } from "../utils/speechText";
import { useWebSpeech } from "./useWebSpeech";

export type SpeechAvailability = "ready" | "unsupported" | "speaking" | "error";

function buildSpeechError(reason: "unsupported" | "timeout" | "error") {
  if (reason === "unsupported") {
    return "このブラウザでは読み上げできないことがあります。でも文字で遊べます。";
  }

  if (reason === "timeout") {
    return "いまは こえが でにくいみたい。文字を見てあそんで、あとで もういちど よんでみてね。";
  }

  return "よみあげが うまくできませんでした。文字でニュースを読んであそべます。";
}

export function useNewsSpeech({ singleUtterance = false }: { singleUtterance?: boolean } = {}) {
  const [speechError, setSpeechError] = useState("");
  const { speak, isSupported, isSpeaking, isBackendReady, warmup, cancel } = useWebSpeech();
  const canUseSpeech = isSupported && isBackendReady !== false;

  useEffect(() => {
    trackEvent(
      isSupported ? ANALYTICS_EVENT_NAMES.speechSupported : ANALYTICS_EVENT_NAMES.speechUnsupported,
    );
  }, [isSupported]);

  const speechAvailability: SpeechAvailability = useMemo(() => {
    if (!canUseSpeech) return "unsupported";
    if (isSpeaking) return "speaking";
    if (speechError) return "error";
    return "ready";
  }, [canUseSpeech, isSpeaking, speechError]);

  const speakNews = (nextSelections: Selections) => {
    if (buildNewsLines(nextSelections).length !== CATEGORIES.length) return;

    if (!canUseSpeech) {
      if (!isSupported) trackEvent(ANALYTICS_EVENT_NAMES.speechUnsupported);
      return;
    }

    setSpeechError("");
    const ok = speak(toSpeechText(nextSelections), {
      singleUtterance,
      onError: (reason) => {
        setSpeechError(buildSpeechError(reason));
        trackError(ANALYTICS_EVENT_NAMES.speechError, { reason });
      },
    });

    if (!ok && !isSpeaking) {
      setSpeechError(buildSpeechError("error"));
      trackError(ANALYTICS_EVENT_NAMES.speechError, { reason: "error" });
    }
  };

  return {
    speechError,
    setSpeechError,
    isSupported: canUseSpeech,
    isBackendReady,
    warmup,
    cancel,
    speakNews,
    isSpeaking,
    speechAvailability,
  };
}
