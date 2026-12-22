import type { SurveyAnswer } from './questions';

function normalize(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set([
  'di', 'ke', 'dari', 'yang', 'dan', 'atau', 'untuk', 'dengan', 'pakai',
  'main', 'orang', 'benda', 'makan', 'minum', 'kue', 'buah', 'bola', 'suara',
  'the', 'a', 'an', 'of',
]);

function stripStopWords(text: string): string {
  const words = text.split(' ').filter((w) => w && !STOP_WORDS.has(w));
  return words.length > 0 ? words.join(' ') : text;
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
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function isPhraseMatch(guessRaw: string, candidateRaw: string): boolean {
  const g = normalize(guessRaw);
  const c = normalize(candidateRaw);
  if (!g || !c) return false;
  if (g === c) return true;

  const gCompact = g.replace(/\s+/g, '');
  const cCompact = c.replace(/\s+/g, '');
  if (gCompact === cCompact) return true;

  // Allow short exact abbreviation match (e.g. "hp", "wa", "ig")
  if (g.length <= 2) return false;

  const gClean = stripStopWords(g);
  const cClean = stripStopWords(c);
  if (gClean === cClean) return true;

  // Direct substring match when both are substantial words
  if (c.length >= 4 && g.length >= 4 && (c.includes(g) || g.includes(c))) {
    const shorter = Math.min(c.length, g.length);
    const longer = Math.max(c.length, g.length);
    if (shorter / longer >= 0.55) return true;
  }

  // Word-level overlap
  const gTokens = gClean.split(' ').filter((t) => t.length >= 3);
  const cTokens = cClean.split(' ').filter((t) => t.length >= 3);
  if (gTokens.length > 0 && cTokens.length > 0) {
    const overlap = gTokens.filter((gt) =>
      cTokens.some((ct) => ct === gt || (gt.length >= 4 && ct.length >= 4 && levenshtein(gt, ct) <= 1))
    );
    if (overlap.length > 0 && (overlap.length === gTokens.length || overlap.length === cTokens.length)) {
      return true;
    }
  }

  // Full string typo tolerance
  const maxLen = Math.max(gCompact.length, cCompact.length);
  const threshold = maxLen >= 8 ? 2 : maxLen >= 4 ? 1 : 0;
  if (threshold > 0 && levenshtein(gCompact, cCompact) <= threshold) {
    return true;
  }

  return false;
}

export interface MatchResult {
  matchedIndex: number; // -1 if no match
  alreadyRevealed: boolean;
}

export function matchSurveyAnswer(
  guess: string,
  answers: SurveyAnswer[],
  revealed: boolean[]
): MatchResult {
  const cleaned = normalize(guess);
  if (!cleaned) {
    return { matchedIndex: -1, alreadyRevealed: false };
  }

  // First prefer unrevealed exact/fuzzy matches
  for (let i = 0; i < answers.length; i++) {
    if (revealed[i]) continue;
    const ans = answers[i];
    if (
      isPhraseMatch(guess, ans.text) ||
      ans.synonyms.some((syn) => isPhraseMatch(guess, syn))
    ) {
      return { matchedIndex: i, alreadyRevealed: false };
    }
  }

  // Then check if the guess matches an already revealed answer
  for (let i = 0; i < answers.length; i++) {
    if (!revealed[i]) continue;
    const ans = answers[i];
    if (
      isPhraseMatch(guess, ans.text) ||
      ans.synonyms.some((syn) => isPhraseMatch(guess, syn))
    ) {
      return { matchedIndex: i, alreadyRevealed: true };
    }
  }

  return { matchedIndex: -1, alreadyRevealed: false };
}
