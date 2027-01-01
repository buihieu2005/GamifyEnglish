import type { BulkDraftRow } from '../types';

export function normalizeTags(raw: string | string[]): string[] {
  const list = Array.isArray(raw) ? raw : raw.split(/[,;]+/);
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const item of list) {
    const tag = item
      .trim()
      .replace(/^#+/, '')
      .toLowerCase()
      .slice(0, 32);
    if (tag && !seen.has(tag)) {
      seen.add(tag);
      cleaned.push(tag);
    }
    if (cleaned.length >= 10) break;
  }
  return cleaned;
}

export function parseLinesImport(text: string): BulkDraftRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.map((line, index) => {
    const parts = line.split('|').map((p) => p.trim());
    const sentence = (parts[0] || '').slice(0, 300);
    const note = (parts[1] || '').slice(0, 400);
    const tags = normalizeTags(parts[2] || '');
    return {
      id: `line-${index}-${Date.now()}`,
      sentence,
      note,
      tags,
      selected: Boolean(sentence),
    };
  }).filter((row) => row.sentence.length > 0);
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseCsvImport(csvText: string): BulkDraftRow[] {
  const rawLines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawLines.length === 0) return [];

  const firstCells = parseCsvLine(rawLines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCells.includes('sentence') ||
    firstCells.includes('english') ||
    firstCells.includes('phrase');

  const sentenceIdx = hasHeader
    ? Math.max(
        0,
        firstCells.findIndex((c) => ['sentence', 'english', 'phrase', 'text'].includes(c))
      )
    : 0;
  const noteIdx = hasHeader
    ? firstCells.findIndex((c) => ['note', 'meaning', 'translation', 'grammar'].includes(c))
    : 1;
  const tagsIdx = hasHeader
    ? firstCells.findIndex((c) => ['tags', 'tag', 'category'].includes(c))
    : 2;

  const dataLines = hasHeader ? rawLines.slice(1) : rawLines;
  const rows: BulkDraftRow[] = [];

  dataLines.forEach((line, index) => {
    const cells = parseCsvLine(line);
    const sentence = (cells[sentenceIdx] || '').trim().slice(0, 300);
    if (!sentence) return;
    const note = noteIdx >= 0 ? (cells[noteIdx] || '').trim().slice(0, 400) : '';
    const tags = tagsIdx >= 0 ? normalizeTags(cells[tagsIdx] || '') : [];
    rows.push({
      id: `csv-${index}-${Date.now()}`,
      sentence,
      note,
      tags,
      selected: true,
    });
  });

  return rows;
}

/**
 * Memory Technique: Progressive Hint Ladder
 * Level 1: Blank word-count structure so learner recalls sentence rhythm.
 * Level 2: First-letter cues to trigger lexical retrieval without giving away the answer.
 */
export function buildWordCountHint(sentence: string): string {
  return sentence
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const match = token.match(/^([^A-Za-z0-9']*)([A-Za-z0-9']+)([^A-Za-z0-9']*)$/);
      if (!match) return token;
      const [, lead, word, trail] = match;
      return `${lead}${'_'.repeat(Math.min(Math.max(word.length, 2), 8))}${trail}`;
    })
    .join(' ');
}

export function buildFirstLetterHint(sentence: string): string {
  return sentence
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const match = token.match(/^([^A-Za-z0-9']*)([A-Za-z0-9']+)([^A-Za-z0-9']*)$/);
      if (!match) return token;
      const [, lead, word, trail] = match;
      if (word.length <= 2) {
        return `${lead}${word[0]}${'_'.repeat(Math.max(word.length - 1, 1))}${trail}`;
      }
      return `${lead}${word[0]}${'_'.repeat(Math.min(word.length - 1, 6))}${trail}`;
    })
    .join(' ');
}
