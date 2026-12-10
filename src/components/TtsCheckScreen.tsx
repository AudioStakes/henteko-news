import { useEffect, useMemo, useState } from "react";
import { useSpeech } from "../hooks/useSpeech";
import { toSpeechText } from "../utils/speechText";
import {
  buildRandomTtsSelections,
  DEFAULT_TTS_VOICE_STYLE_PATH,
  TTS_VOICE_STYLE_OPTIONS,
} from "../utils/ttsPreview";
import { CharacterImage } from "./CharacterImage";

const DEFAULT_SPEED = 0.75;
const MIN_SPEED = 0.5;
const MAX_SPEED = 1.25;
const SPEED_STEP = 0.05;
const TTS_TAIL_SILENCE_MS = 2000;
type VoiceStylePathSelection = (typeof TTS_VOICE_STYLE_OPTIONS)[number]["value"] | "custom";

type TtsCheckScreenProps = {
  imageUrl: string;
  isOffline: boolean;
};

function buildSpeechStatusText({
  isSupported,
  isBackendReady,
  isSpeaking,
}: {
  isSupported: boolean;
  isBackendReady: boolean | null;
  isSpeaking: boolean;
}) {
  if (!isSupported) {
    return "このブラウザでは TTS を使えないことがあります。";
  }

  if (isSpeaking) {
    return "いま よみあげちゅうです。";
  }

  if (isBackendReady === false) {
    return "TTS の読み込みに失敗しました。ページを再読み込みしてみてください。";
  }

  if (isBackendReady === null) {
    return "TTS の準備をしています。";
  }

  return "音声は準備できました。ランダム文を作って、聞きくらべできます。";
}

export function TtsCheckScreen({ imageUrl, isOffline }: TtsCheckScreenProps) {
  const { speak, cancel, warmup, isSupported, isSpeaking, isBackendReady } = useSpeech();
  const [selections, setSelections] = useState(() => buildRandomTtsSelections());
  const [voiceStylePathSelection, setVoiceStylePathSelection] = useState<VoiceStylePathSelection>(
    TTS_VOICE_STYLE_OPTIONS[0].value,
  );
  const [customVoiceStylePath, setCustomVoiceStylePath] = useState(DEFAULT_TTS_VOICE_STYLE_PATH);
  const [speed, setSpeed] = useState(DEFAULT_SPEED);
  const [speechError, setSpeechError] = useState("");

  useEffect(() => {
    warmup();
  }, [warmup]);

  const speechText = useMemo(() => toSpeechText(selections), [selections]);
  const previewLines = useMemo(
    () =>
      [
        { key: "who", text: selections.who?.display },
        { key: "when", text: selections.when?.display },
        { key: "where", text: selections.where?.display },
        { key: "what", text: selections.what?.display },
        {
          key: "action",
          text: selections.action
            ? `${selections.action.speech ?? selections.action.display}！`
            : undefined,
        },
      ].filter(
        (item): item is { key: string; text: string } =>
          typeof item.text === "string" && item.text.length > 0,
      ),
    [selections],
  );
  const isCustomVoiceStyle = voiceStylePathSelection === "custom";
  const resolvedVoiceStylePath = isCustomVoiceStyle
    ? customVoiceStylePath.trim() || DEFAULT_TTS_VOICE_STYLE_PATH
    : voiceStylePathSelection;
  const speechStatusText = buildSpeechStatusText({
    isSupported,
    isBackendReady,
    isSpeaking,
  });

  const regenerate = () => {
    cancel();
    setSelections(buildRandomTtsSelections());
    setSpeechError("");
  };

  const handleSpeak = () => {
    setSpeechError("");
    const ok = speak(speechText, {
      rate: speed,
      pitch: 1,
      singleUtterance: true,
      voiceStylePath: resolvedVoiceStylePath,
      tailSilenceMs: TTS_TAIL_SILENCE_MS,
      onError: (reason) => {
        setSpeechError(
          reason === "timeout"
            ? "よみあげが つまったみたいです。もういちど ためしてください。"
            : "よみあげに しっぱいしました。",
        );
      },
    });

    if (!ok && !isSpeaking) {
      setSpeechError(
        !isSupported
          ? "このブラウザでは TTS を使えません。"
          : "よみあげを はじめられませんでした。少し待ってから もういちど おしてください。",
      );
    }
  };

  return (
    <section className={`tts-page${isOffline ? " is-offline" : ""}`}>
      <div className="tts-page__backdrop" aria-hidden="true" />
      <div className="tts-page__shell">
        <header className="tts-page__masthead">
          <img src="/assets/header-logo.webp" alt="へんてこニュース" className="tts-page__logo" />
        </header>

        {isOffline && (
          <p className="tts-page__offline">オフラインです。音声は使えないことがあります。</p>
        )}

        <main className="tts-page__main">
          <section className="tts-page__hero">
            <p className="tts-page__eyebrow">TTS CHECK ONLY</p>
            <h1 className="tts-page__title">TTS かくにん</h1>
            <p className="speech-status tts-page__status" aria-live="polite">
              {speechStatusText}
            </p>
          </section>

          <section className="tts-page__story">
            <div className="tts-page__preview-panel">
              <p className="tts-page__section-title">できあがり</p>
              <ul className="tts-page__lines" aria-label="ランダムニュースの ぶんしょう">
                {previewLines.map((item) => (
                  <li key={item.key} className="tts-page__line">
                    {item.text}
                  </li>
                ))}
              </ul>
            </div>

            <div className="tts-page__bubble">
              <p className="tts-page__bubble-text">{speechText}</p>
            </div>
          </section>

          <section className="tts-page__stage">
            <div className="tts-page__mascot-wrap">
              <CharacterImage
                variant="result"
                src={imageUrl}
                alt="キャラクター"
                className="tts-page__mascot"
              />
            </div>
            <div className="tts-page__controls">
              <button
                type="button"
                className="tts-page__button tts-page__button--primary"
                onClick={regenerate}
                disabled={isSpeaking}
              >
                ランダムに つくる
              </button>
              <button
                type="button"
                className="tts-page__button tts-page__button--accent"
                onClick={handleSpeak}
                disabled={isSpeaking || !isSupported}
              >
                よみあげる
              </button>
              <button
                type="button"
                className="tts-page__button tts-page__button--ghost"
                onClick={cancel}
                disabled={!isSpeaking}
              >
                とめる
              </button>
            </div>
          </section>

          <section className="tts-page__settings">
            <div className="tts-page__settings-card">
              <label className="tts-page__field" htmlFor="tts-check-voice-style">
                <span className="tts-page__label">声のパターン</span>
                <select
                  id="tts-check-voice-style"
                  className="tts-page__select"
                  value={voiceStylePathSelection}
                  onChange={(event) =>
                    setVoiceStylePathSelection(event.target.value as VoiceStylePathSelection)
                  }
                >
                  {TTS_VOICE_STYLE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                  <option value="custom">カスタム voice style</option>
                </select>
              </label>

              {isCustomVoiceStyle && (
                <label className="tts-page__field" htmlFor="tts-check-custom-style">
                  <span className="tts-page__label">voiceStylePath</span>
                  <input
                    id="tts-check-custom-style"
                    className="tts-page__input"
                    type="text"
                    value={customVoiceStylePath}
                    onChange={(event) => setCustomVoiceStylePath(event.target.value)}
                    placeholder="/supertonic/voice_styles/your-style.json"
                    spellCheck={false}
                  />
                </label>
              )}

              <label className="tts-page__field" htmlFor="tts-check-speed">
                <span className="tts-page__label">読み上げ速度 {speed.toFixed(2)}</span>
                <input
                  id="tts-check-speed"
                  className="tts-page__range"
                  type="range"
                  min={MIN_SPEED}
                  max={MAX_SPEED}
                  step={SPEED_STEP}
                  value={speed}
                  onChange={(event) => setSpeed(Number(event.target.value))}
                />
              </label>

              <p className="tts-page__voice-path">
                いまの voiceStylePath: {resolvedVoiceStylePath}
              </p>
            </div>
          </section>

          {speechError && (
            <p className="speech-error tts-page__error" role="status" aria-live="polite">
              {speechError}
            </p>
          )}
        </main>
      </div>
    </section>
  );
}
