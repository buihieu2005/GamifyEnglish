import type { FsrsGrade } from '../types';

export type DiffTokenKind = 'exact' | 'typo' | 'missing' | 'extra';

export interface RecallDiffToken {
  kind: DiffTokenKind;
  targetWord?: string;
  typedWord?: string;
}

export interface RecallDiffResult {
  tokens: RecallDiffToken[];
  accuracy: number;
  exactCount: number;
  typoCount: number;
  missingCount: number;
  extraCount: number;
  suggestedGrade: FsrsGrade;
  summaryLabel: string;
}

interface WordToken {
  raw: string;
  norm: string;
}

function tokenizeSentence(text: string): WordToken[] {
  return text
    .trim()
    .split(/\s+/)
    .map((raw) => {
      const cleaned = raw
        .replace(/^[^A-Za-z0-9']+/, '')
        .replace(/[^A-Za-z0-9']+$/, '');
      const norm = cleaned.toLowerCase().replace(/’/g, "'");
      return { raw: cleaned || raw, norm };
    })
    .filter((t) => t.norm.length > 0);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function isNearMatch(a: string, b: string): boolean {
  if (a === b) return true;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen <= 2) return false;
  const dist = levenshtein(a, b);
  return maxLen <= 4 ? dist <= 1 : dist <= 2;
}

/**
 * Memory Technique: Production Recall Diff Checker
 * Aligns the learner's typed English sentence against the target using LCS +
 * fuzzy typo pairing, returning word-level highlights and an FSRS grade hint.
 */
export function compareSentenceRecall(typedText: string, targetText: string): RecallDiffResult {
  const target = tokenizeSentence(targetText);
  const typed = tokenizeSentence(typedText);

  if (target.length === 0) {
    return {
      tokens: [],
      accuracy: 100,
      exactCount: 0,
      typoCount: 0,
      missingCount: 0,
      extraCount: 0,
      suggestedGrade: 3,
      summaryLabel: 'Ready to grade',
    };
  }

  // LCS table on exact normalized matches
  const m = target.length;
  const n = typed.length;
  const lcs: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (target[i].norm === typed[j].norm) {
        lcs[i][j] = 1 + lcs[i + 1][j + 1];
      } else {
        lcs[i][j] = Math.max(lcs[i + 1][j], lcs[i][j + 1]);
      }
    }
  }

  const rawOps: RecallDiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (target[i].norm === typed[j].norm) {
      rawOps.push({
        kind: 'exact',
        targetWord: target[i].raw,
        typedWord: typed[j].raw,
      });
      i += 1;
      j += 1;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      rawOps.push({ kind: 'missing', targetWord: target[i].raw });
      i += 1;
    } else {
      rawOps.push({ kind: 'extra', typedWord: typed[j].raw });
      j += 1;
    }
  }
  while (i < m) {
    rawOps.push({ kind: 'missing', targetWord: target[i].raw });
    i += 1;
  }
  while (j < n) {
    rawOps.push({ kind: 'extra', typedWord: typed[j].raw });
    j += 1;
  }

  // Pair adjacent missing + extra runs into 'typo' when edit distance is close.
  const tokens: RecallDiffToken[] = [];
  let idx = 0;
  while (idx < rawOps.length) {
    const cur = rawOps[idx];
    const next = rawOps[idx + 1];
    if (
      cur.kind === 'missing' &&
      next?.kind === 'extra' &&
      cur.targetWord &&
      next.typedWord &&
      isNearMatch(cur.targetWord.toLowerCase(), next.typedWord.toLowerCase())
    ) {
      tokens.push({
        kind: 'typo',
        targetWord: cur.targetWord,
        typedWord: next.typedWord,
      });
      idx += 2;
      continue;
    }
    if (
      cur.kind === 'extra' &&
      next?.kind === 'missing' &&
      cur.typedWord &&
      next.targetWord &&
      isNearMatch(cur.typedWord.toLowerCase(), next.targetWord.toLowerCase())
    ) {
      tokens.push({
        kind: 'typo',
        targetWord: next.targetWord,
        typedWord: cur.typedWord,
      });
      idx += 2;
      continue;
    }
    tokens.push(cur);
    idx += 1;
  }

  let exactCount = 0;
  let typoCount = 0;
  let missingCount = 0;
  let extraCount = 0;

  for (const t of tokens) {
    if (t.kind === 'exact') exactCount += 1;
    else if (t.kind === 'typo') typoCount += 1;
    else if (t.kind === 'missing') missingCount += 1;
    else extraCount += 1;
  }

  const weightedScore = exactCount + typoCount * 0.65 - extraCount * 0.15;
  const accuracy = Math.max(0, Math.min(100, Math.round((weightedScore / target.length) * 100)));

  let suggestedGrade: FsrsGrade = 1;
  let summaryLabel = 'Keep practicing this sentence';
  if (accuracy === 100 && extraCount === 0) {
    suggestedGrade = 4;
    summaryLabel = 'Perfect recall!';
  } else if (accuracy >= 85) {
    suggestedGrade = 3;
    summaryLabel = 'Strong recall — minor wording difference';
  } else if (accuracy >= 55) {
    suggestedGrade = 2;
    summaryLabel = 'Partial recall — review the highlighted words';
  }

  return {
    tokens,
    accuracy,
    exactCount,
    typoCount,
    missingCount,
    extraCount,
    suggestedGrade,
    summaryLabel,
  };
}

/**
 * Hint Level 3: Extracts an opening 2-3 word audio/anchor chunk without
 * revealing the entire sentence.
 */
export function extractAudioNudgePhrase(sentence: string): string {
  const words = sentence.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 3) return words[0] || '';
  const count = words[0].length <= 2 ? 3 : 2;
  return words.slice(0, Math.min(count, words.length - 1)).join(' ');
}
