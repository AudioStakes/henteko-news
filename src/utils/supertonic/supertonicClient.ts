import {
  loadTextToSpeech,
  loadVoiceStyle,
  type Style,
  type TextToSpeech,
  writeWavFile,
} from "./helper";

type SupertonicInput = {
  text: string;
  lang?: string;
  voiceStylePath?: string;
  totalStep?: number;
  speed?: number;
  tailSilenceMs?: number;
};

type SynthesisResult = {
  url: string;
  revoke: () => void;
  durationSec: number;
  sampleRate: number;
  wav: number[];
};

const DEFAULT_VOICE_STYLE_PATH = "/supertonic/voice_styles/M1.json";
const DEFAULT_LANG = "ja";
const DEFAULT_TOTAL_STEP = 8;
const DEFAULT_SPEED = 1;
const ONNX_DIR = "/supertonic/onnx";

let preloadPromise: Promise<boolean> | null = null;
let preloadState: "idle" | "loading" | "ready" | "failed" = "idle";
let ttsPromise: Promise<TextToSpeech> | null = null;
const styleCache = new Map<string, Promise<Style>>();

async function getTts() {
  if (preloadState === "failed") {
    throw new Error("supertonic assets are unavailable");
  }
  if (!ttsPromise) {
    ttsPromise = loadTextToSpeech(ONNX_DIR).then((loaded) => loaded.textToSpeech);
  }
  return ttsPromise;
}

function getStyle(path: string) {
  const cached = styleCache.get(path);
  if (cached) return cached;
  const next = loadVoiceStyle([path]);
  styleCache.set(path, next);
  return next;
}

export async function preloadSupertonic() {
  if (preloadState === "ready") return true;
  if (preloadState === "failed") return false;

  if (!preloadPromise) {
    preloadState = "loading";
    preloadPromise = Promise.all([getTts(), getStyle(DEFAULT_VOICE_STYLE_PATH)])
      .then(() => {
        preloadState = "ready";
        return true;
      })
      .catch(() => {
        preloadState = "failed";
        ttsPromise = null;
        styleCache.clear();
        return false;
      });
  }
  return preloadPromise;
}

export async function synthesizeSupertonicSpeech({
  text,
  lang = DEFAULT_LANG,
  voiceStylePath = DEFAULT_VOICE_STYLE_PATH,
  totalStep = DEFAULT_TOTAL_STEP,
  speed = DEFAULT_SPEED,
  tailSilenceMs = 0,
}: SupertonicInput): Promise<SynthesisResult> {
  if (!text.trim()) throw new Error("text is empty");
  const tts = await getTts();
  const style = await getStyle(voiceStylePath);
  const result = await tts.call(text, lang, style, totalStep, speed);
  const durationSec = result.duration[0] ?? 0;
  const tailSilenceSamples = Math.max(0, Math.round((tts.sampleRate * tailSilenceMs) / 1000));
  const wav = Array.from(result.wav);
  const targetSampleCount = Math.max(
    1,
    Math.floor(tts.sampleRate * durationSec) + tailSilenceSamples,
  );
  if (wav.length < targetSampleCount) {
    wav.push(...Array.from({ length: targetSampleCount - wav.length }, () => 0));
  }

  const blob = writeWavFile(wav, tts.sampleRate);
  const url = URL.createObjectURL(blob);
  return {
    url,
    durationSec,
    sampleRate: tts.sampleRate,
    wav,
    revoke: () => URL.revokeObjectURL(url),
  };
}
