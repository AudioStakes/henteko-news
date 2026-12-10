import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, "..");
const sourcePath = join(repoRoot, "public/supertonic/voice_styles/M1.json");

const variants = [
  {
    fileName: "M1-soft.json",
    label: "やわらかめ",
    transform(value, index) {
      return value * 0.88 + (index % 7 === 0 ? 0.004 : 0);
    },
  },
  {
    fileName: "M1-bright.json",
    label: "あかるめ",
    transform(value, index) {
      return value * 1.08 + 0.008 + (index % 11 === 0 ? 0.003 : 0);
    },
  },
  {
    fileName: "M1-clear.json",
    label: "はっきり",
    transform(value) {
      return value >= 0 ? value * 1.12 : value * 0.82;
    },
  },
  {
    fileName: "M1-warm.json",
    label: "あたたかめ",
    transform(value, index) {
      return value * 0.94 + 0.014 + (index % 13 === 0 ? 0.002 : 0);
    },
  },
];

function walkValues(value, transform, index = { current: 0 }) {
  if (Array.isArray(value)) {
    return value.map((item) => walkValues(item, transform, index));
  }

  const next = transform(Number(value), index.current);
  index.current += 1;
  return Number(next.toFixed(8));
}

const source = JSON.parse(await readFile(sourcePath, "utf8"));

for (const variant of variants) {
  const next = structuredClone(source);
  next.style_ttl.data = walkValues(source.style_ttl.data, variant.transform);
  next.style_dp.data = walkValues(source.style_dp.data, variant.transform);
  next.metadata = {
    ...source.metadata,
    source_file: variant.fileName.replace(".json", ".wav"),
    variant_label: variant.label,
    derived_from: "M1.json",
  };
  await writeFile(
    join(repoRoot, "public/supertonic/voice_styles", variant.fileName),
    `${JSON.stringify(next)}\n`,
  );
}
