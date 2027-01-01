import type { Deck, Flashcard, VectorSource } from '../types';
import { normalizeTags } from './csv';
import { sanitizeSvg } from './svg';

export interface GamifyEnglishBackupV1 {
  format: 'gamify-english-backup';
  version: 1;
  exportedAt: string;
  decks: Array<{
    name: string;
    description: string;
    color: string;
  }>;
  cards: Array<{
    deckName: string;
    sentence: string;
    note: string;
    tags: string[];
    vectorSvg: string;
    vectorSource: VectorSource;
    visualPrompt: string;
  }>;
}

export interface ParsedBackupResult {
  decks: Array<{ name: string; description: string; color: string }>;
  cards: Array<{
    deckName: string;
    sentence: string;
    note: string;
    tags: string[];
    vectorSvg: string;
    vectorSource: VectorSource;
    visualPrompt: string;
  }>;
  skippedCount: number;
}

const VALID_HEX = /^#[0-9a-fA-F]{6}$/;
const VALID_SOURCES = new Set<VectorSource>(['upload', 'paste', 'gallery', 'ai', 'none']);

export function buildJsonBackup(
  decks: Deck[],
  cards: Flashcard[],
  deckIdFilter?: string | null
): GamifyEnglishBackupV1 {
  const targetDecks = deckIdFilter
    ? decks.filter((d) => d.id === deckIdFilter)
    : decks;
  const deckIdSet = new Set(targetDecks.map((d) => d.id));
  const deckNameById = new Map(decks.map((d) => [d.id, d.name]));

  const targetCards = deckIdFilter
    ? cards.filter((c) => deckIdSet.has(c.deckId))
    : cards;

  return {
    format: 'gamify-english-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    decks: targetDecks.map((d) => ({
      name: d.name,
      description: d.description,
      color: VALID_HEX.test(d.color) ? d.color : '#4F46E5',
    })),
    cards: targetCards.map((c) => ({
      deckName: deckNameById.get(c.deckId) || targetDecks[0]?.name || 'Imported Deck',
      sentence: c.sentence,
      note: c.note,
      tags: c.tags,
      vectorSvg: c.vectorSvg,
      vectorSource: c.vectorSource,
      visualPrompt: c.visualPrompt || '',
    })),
  };
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r?\n/g, ' ');
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvExport(
  decks: Deck[],
  cards: Flashcard[],
  deckIdFilter?: string | null
): string {
  const deckNameById = new Map(decks.map((d) => [d.id, d.name]));
  const targetCards = deckIdFilter
    ? cards.filter((c) => c.deckId === deckIdFilter)
    : cards;

  const header = ['sentence', 'note', 'tags', 'deck', 'mastered', 'reviews'].join(',');
  const rows = targetCards.map((c) =>
    [
      escapeCsvCell(c.sentence),
      escapeCsvCell(c.note),
      escapeCsvCell(c.tags.join('; ')),
      escapeCsvCell(deckNameById.get(c.deckId) || ''),
      c.mastered ? 'true' : 'false',
      String(c.reviewCount),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

export function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function parseJsonBackup(rawText: string): ParsedBackupResult {
  const parsed = JSON.parse(rawText) as Partial<GamifyEnglishBackupV1>;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.cards)) {
    throw new Error('Invalid backup file. Expected a GamifyEnglish JSON export.');
  }

  const deckMap = new Map<string, { name: string; description: string; color: string }>();

  if (Array.isArray(parsed.decks)) {
    for (const d of parsed.decks) {
      if (!d || typeof d !== 'object') continue;
      const name = String(d.name || '').trim().slice(0, 80);
      if (!name) continue;
      deckMap.set(name.toLowerCase(), {
        name,
        description: String(d.description || '').trim().slice(0, 240),
        color: VALID_HEX.test(String(d.color || '')) ? String(d.color) : '#4F46E5',
      });
    }
  }

  const validCards: ParsedBackupResult['cards'] = [];
  let skippedCount = 0;

  for (const rawCard of parsed.cards) {
    if (!rawCard || typeof rawCard !== 'object') {
      skippedCount += 1;
      continue;
    }
    const sentence = String(rawCard.sentence || '').trim().slice(0, 300);
    if (!sentence) {
      skippedCount += 1;
      continue;
    }

    const deckName =
      String(rawCard.deckName || '').trim().slice(0, 80) || 'Imported Deck';
    if (!deckMap.has(deckName.toLowerCase())) {
      deckMap.set(deckName.toLowerCase(), {
        name: deckName,
        description: 'Restored from GamifyEnglish backup',
        color: '#4F46E5',
      });
    }

    const rawSvg = String(rawCard.vectorSvg || '').trim();
    const cleanedSvg = rawSvg ? sanitizeSvg(rawSvg).svg : '';
    const candidateSource = String(rawCard.vectorSource || 'none') as VectorSource;
    const vectorSource: VectorSource = cleanedSvg
      ? VALID_SOURCES.has(candidateSource) && candidateSource !== 'none'
        ? candidateSource
        : 'upload'
      : 'none';

    validCards.push({
      deckName,
      sentence,
      note: String(rawCard.note || '').trim().slice(0, 400),
      tags: normalizeTags(Array.isArray(rawCard.tags) ? rawCard.tags.map(String) : []),
      vectorSvg: cleanedSvg,
      vectorSource,
      visualPrompt: String(rawCard.visualPrompt || '').trim().slice(0, 500),
    });
  }

  if (validCards.length === 0) {
    throw new Error('No valid flashcards were found in that backup file.');
  }

  return {
    decks: Array.from(deckMap.values()),
    cards: validCards,
    skippedCount,
  };
}
