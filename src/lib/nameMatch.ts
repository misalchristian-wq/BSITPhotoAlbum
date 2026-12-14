function normalizeForCompare(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function significantTokens(name: string): string[] {
  return normalizeForCompare(name)
    .split(" ")
    .filter((t) => t.length >= 2);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a))) {
    return 0.85;
  }
  const dist = levenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  return maxLen > 0 ? 1 - dist / maxLen : 0;
}

/**
 * Finds existing Solo classmate names that look like typos, shortened versions,
 * or missing-middle-name variants of `input` (excluding exact case-insensitive matches).
 */
export function findSimilarSoloNames(
  input: string,
  existingNames: string[]
): string[] {
  const trimmed = input.trim();
  if (trimmed.length < 2) return [];

  const lowerInput = trimmed.toLowerCase();
  const normInput = normalizeForCompare(trimmed);
  const inputTokens = significantTokens(trimmed);
  if (inputTokens.length === 0) return [];

  const scored: { name: string; score: number }[] = [];

  for (const candidate of existingNames) {
    const cleanCand = candidate.trim();
    if (!cleanCand) continue;
    // Exact match already auto-groups cleanly — no suggestion needed
    if (cleanCand.toLowerCase() === lowerInput) continue;

    const normCand = normalizeForCompare(cleanCand);
    const candTokens = significantTokens(cleanCand);
    if (candTokens.length === 0) continue;

    // 1. Direct substring match (e.g. "Kent" inside "Kent Diether B. Geraldo")
    let score = 0;
    if (normCand.includes(normInput) || normInput.includes(normCand)) {
      score = Math.max(score, 0.82);
    }

    // 2. Token-by-token overlap (catches "Kent B. Geraldo" vs "Kent Diether B. Geraldo")
    let matchedWeight = 0;
    for (const t of inputTokens) {
      let bestTokenScore = 0;
      for (const ct of candTokens) {
        bestTokenScore = Math.max(bestTokenScore, tokenSimilarity(t, ct));
      }
      if (bestTokenScore >= 0.72) {
        matchedWeight += bestTokenScore;
      }
    }

    const inputCoverage = matchedWeight / inputTokens.length;
    const candCoverage = matchedWeight / candTokens.length;
    if (matchedWeight >= 1.5 || (inputTokens.length === 1 && matchedWeight >= 0.78)) {
      score = Math.max(score, inputCoverage * 0.65 + candCoverage * 0.35);
    }

    // 3. Full string edit similarity (catches small typos like "Cristian Misal")
    const fullDist = levenshtein(normInput, normCand);
    const fullMax = Math.max(normInput.length, normCand.length);
    const fullSim = fullMax > 0 ? 1 - fullDist / fullMax : 0;
    if (fullSim >= 0.68) {
      score = Math.max(score, fullSim);
    }

    if (score >= 0.62) {
      scored.push({ name: cleanCand, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((s) => s.name);
}

export function isExactExistingSoloName(
  input: string,
  existingNames: string[]
): string | null {
  const lower = input.trim().toLowerCase();
  if (!lower) return null;
  return existingNames.find((n) => n.trim().toLowerCase() === lower) || null;
}
