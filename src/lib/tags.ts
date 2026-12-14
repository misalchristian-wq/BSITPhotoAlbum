export interface NormalizedTag {
  slug: string;
  label: string;
}

export function normalizeTagInput(raw: string): NormalizedTag | null {
  const cleaned = raw
    .trim()
    .replace(/^#+/, "")
    .replace(/[^a-zA-Z0-9_-]/g, "");

  if (!cleaned || cleaned.length < 2) return null;

  const trimmed = cleaned.slice(0, 28);
  const slug = trimmed.toLowerCase();
  const label = `#${trimmed}`;
  return { slug, label };
}

export function parseTagsList(inputs: string[]): NormalizedTag[] {
  const seen = new Map<string, NormalizedTag>();
  for (const item of inputs) {
    // Allow space or comma separated hashtags in a single string
    const tokens = item.split(/[\s,]+/);
    for (const token of tokens) {
      const parsed = normalizeTagInput(token);
      if (parsed && !seen.has(parsed.slug)) {
        seen.set(parsed.slug, parsed);
      }
    }
  }
  return Array.from(seen.values()).slice(0, 6);
}

const TAPE_STYLES = [
  "washi-peach",
  "washi-sage",
  "washi-sky",
  "washi-butter",
  "paperclip",
] as const;

export function pickRandomTapeStyle(): string {
  return TAPE_STYLES[Math.floor(Math.random() * TAPE_STYLES.length)];
}

export function pickRandomRotation(): number {
  const raw = (Math.random() * 8 - 4).toFixed(2);
  const val = Number(raw);
  // Avoid perfectly flat 0 so Polaroids feel naturally placed by hand
  return Math.abs(val) < 0.6 ? (val >= 0 ? 1.2 : -1.2) : val;
}
