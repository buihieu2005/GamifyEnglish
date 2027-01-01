import { Timestamp } from 'firebase/firestore';
import { createEmptyCard, fsrs, Rating, State, type Card as TsFsrsCard, type Grade } from 'ts-fsrs';
import type { Flashcard, FsrsCardStateCode, FsrsGrade, FsrsMemoryState } from '../types';

export const LEECH_LAPSE_THRESHOLD = 3;

const scheduler = fsrs({
  request_retention: 0.9,
  enable_fuzz: false,
  enable_short_term: true,
});

export interface GradePreview {
  grade: FsrsGrade;
  label: 'Again' | 'Hard' | 'Good' | 'Easy';
  shortcut: '1' | '2' | '3' | '4';
  intervalLabel: string;
  nextState: FsrsMemoryState;
}

export function createInitialFsrsState(now: Date = new Date()): FsrsMemoryState {
  const empty = createEmptyCard(now);
  return {
    due: empty.due,
    stability: 0,
    difficulty: 0,
    scheduledDays: 0,
    learningSteps: 0,
    reps: 0,
    lapses: 0,
    state: 0,
    lastReview: null,
  };
}

function toTsFsrsCard(mem: FsrsMemoryState): TsFsrsCard {
  const card: TsFsrsCard = {
    due: mem.due,
    stability: mem.stability,
    difficulty: mem.difficulty,
    scheduled_days: mem.scheduledDays,
    learning_steps: mem.learningSteps,
    reps: mem.reps,
    lapses: mem.lapses,
    state: mem.state as State,
  };
  if (mem.lastReview) {
    card.last_review = mem.lastReview;
  }
  return card;
}

function fromTsFsrsCard(card: TsFsrsCard): FsrsMemoryState {
  const rawState = Number(card.state);
  const clampedState: FsrsCardStateCode =
    rawState === 1 || rawState === 2 || rawState === 3 ? rawState : 0;

  return {
    due: card.due instanceof Date ? card.due : new Date(card.due),
    stability: Number.isFinite(card.stability) ? Math.max(0, Number(card.stability.toFixed(4))) : 0,
    difficulty: Number.isFinite(card.difficulty)
      ? Math.min(15, Math.max(0, Number(card.difficulty.toFixed(4))))
      : 0,
    scheduledDays: Number.isFinite(card.scheduled_days)
      ? Math.min(36500, Math.max(0, Math.round(card.scheduled_days)))
      : 0,
    learningSteps: Number.isFinite(card.learning_steps)
      ? Math.min(100, Math.max(0, Math.trunc(card.learning_steps)))
      : 0,
    reps: Number.isFinite(card.reps) ? Math.max(0, Math.trunc(card.reps)) : 0,
    lapses: Number.isFinite(card.lapses) ? Math.max(0, Math.trunc(card.lapses)) : 0,
    state: clampedState,
    lastReview: card.last_review ? new Date(card.last_review) : null,
  };
}

export function serializeFsrsForFirestore(mem: FsrsMemoryState) {
  return {
    due: Timestamp.fromDate(mem.due),
    stability: mem.stability,
    difficulty: mem.difficulty,
    scheduledDays: mem.scheduledDays,
    learningSteps: mem.learningSteps,
    reps: mem.reps,
    lapses: mem.lapses,
    state: mem.state,
    lastReview: mem.lastReview ? Timestamp.fromDate(mem.lastReview) : null,
  };
}

export function hydrateFsrsFromFirestore(raw: unknown, fallbackDate?: Date | null): FsrsMemoryState {
  if (!raw || typeof raw !== 'object') {
    return createInitialFsrsState(fallbackDate || new Date());
  }
  const obj = raw as Record<string, unknown>;
  const parseDate = (val: unknown): Date | null => {
    if (!val) return null;
    if (val instanceof Date) return val;
    if (typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
      return (val as { toDate: () => Date }).toDate();
    }
    if (typeof val === 'string' || typeof val === 'number') {
      const parsed = new Date(val);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    return null;
  };

  const stateNum = Number(obj.state ?? 0);
  const state: FsrsCardStateCode =
    stateNum === 1 || stateNum === 2 || stateNum === 3 ? stateNum : 0;

  return {
    due: parseDate(obj.due) || fallbackDate || new Date(),
    stability: Math.max(0, Number(obj.stability || 0)),
    difficulty: Math.min(15, Math.max(0, Number(obj.difficulty || 0))),
    scheduledDays: Math.max(0, Number(obj.scheduledDays || 0)),
    learningSteps: Math.max(0, Math.trunc(Number(obj.learningSteps || 0))),
    reps: Math.max(0, Math.trunc(Number(obj.reps || 0))),
    lapses: Math.max(0, Math.trunc(Number(obj.lapses || 0))),
    state,
    lastReview: parseDate(obj.lastReview),
  };
}

export function formatIntervalDuration(from: Date, to: Date): string {
  const diffMs = Math.max(0, to.getTime() - from.getTime());
  const minutes = Math.round(diffMs / 60_000);
  if (minutes < 1) return '< 1m';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(diffMs / 3_600_000);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(diffMs / 86_400_000);
  if (days < 30) return `${days}d`;
  const months = days / 30;
  if (months < 12) return `${months.toFixed(months < 3 ? 1 : 0)}mo`;
  const years = days / 365;
  return `${years.toFixed(1)}y`;
}

export function previewReviewGrades(mem: FsrsMemoryState, now: Date = new Date()): GradePreview[] {
  const recordLog = scheduler.repeat(toTsFsrsCard(mem), now);
  const specs: Array<{
    grade: FsrsGrade;
    rating: Grade;
    label: 'Again' | 'Hard' | 'Good' | 'Easy';
    shortcut: '1' | '2' | '3' | '4';
  }> = [
    { grade: 1, rating: Rating.Again, label: 'Again', shortcut: '1' },
    { grade: 2, rating: Rating.Hard, label: 'Hard', shortcut: '2' },
    { grade: 3, rating: Rating.Good, label: 'Good', shortcut: '3' },
    { grade: 4, rating: Rating.Easy, label: 'Easy', shortcut: '4' },
  ];

  return specs.map(({ grade, rating, label, shortcut }) => {
    const nextCard = fromTsFsrsCard(recordLog[rating].card);
    return {
      grade,
      label,
      shortcut,
      intervalLabel: formatIntervalDuration(now, nextCard.due),
      nextState: nextCard,
    };
  });
}

export function applyReviewGrade(
  mem: FsrsMemoryState,
  grade: FsrsGrade,
  now: Date = new Date()
): FsrsMemoryState {
  const ratingMap: Record<FsrsGrade, Grade> = {
    1: Rating.Again,
    2: Rating.Hard,
    3: Rating.Good,
    4: Rating.Easy,
  };
  const result = scheduler.next(toTsFsrsCard(mem), now, ratingMap[grade]);
  return fromTsFsrsCard(result.card);
}

export function isCardDue(card: Flashcard, now: Date = new Date()): boolean {
  if (card.fsrs.state === 0) return true;
  return card.fsrs.due.getTime() <= now.getTime();
}

export function isCardLeech(card: Flashcard): boolean {
  return card.fsrs.lapses >= LEECH_LAPSE_THRESHOLD;
}

export function formatDueBadge(
  card: Flashcard,
  now: Date = new Date()
): { label: string; tone: 'indigo' | 'amber' | 'emerald' | 'slate' } {
  if (card.fsrs.state === 0) {
    return { label: 'New', tone: 'indigo' };
  }
  const diffMs = card.fsrs.due.getTime() - now.getTime();
  if (diffMs <= 0) {
    const overdueDays = Math.floor(Math.abs(diffMs) / 86_400_000);
    return {
      label: overdueDays >= 1 ? `Overdue ${overdueDays}d` : 'Due now',
      tone: 'amber',
    };
  }
  const interval = formatIntervalDuration(now, card.fsrs.due);
  if (card.fsrs.state === 2 && card.fsrs.scheduledDays >= 1) {
    return { label: `Due in ${interval}`, tone: 'emerald' };
  }
  return { label: `In ${interval}`, tone: 'slate' };
}

/**
 * Memory Technique: Interleaved Spaced-Repetition Queue.
 * Orders cards by due urgency (learning/overdue -> due review -> new), then
 * round-robins across decks so the learner practices retrieval discrimination
 * instead of blocking one context at a time.
 */
export function buildInterleavedQueue(cards: Flashcard[], now: Date = new Date()): Flashcard[] {
  const priorityScore = (card: Flashcard): number => {
    const dueMs = card.fsrs.due.getTime();
    const nowMs = now.getTime();
    if ((card.fsrs.state === 1 || card.fsrs.state === 3) && dueMs <= nowMs) return 0; // Learning/Relearning due
    if (card.fsrs.state === 2 && dueMs <= nowMs) return 1; // Review overdue
    if (card.fsrs.state === 0) return 2; // New card
    return 3; // Future review
  };

  const buckets = new Map<number, Map<string, Flashcard[]>>();

  const sorted = [...cards].sort((a, b) => {
    const pDiff = priorityScore(a) - priorityScore(b);
    if (pDiff !== 0) return pDiff;
    return a.fsrs.due.getTime() - b.fsrs.due.getTime();
  });

  for (const card of sorted) {
    const p = priorityScore(card);
    if (!buckets.has(p)) buckets.set(p, new Map());
    const deckGroups = buckets.get(p)!;
    const key = card.deckId || 'default';
    if (!deckGroups.has(key)) deckGroups.set(key, []);
    deckGroups.get(key)!.push(card);
  }

  const interleaved: Flashcard[] = [];
  for (const p of [0, 1, 2, 3]) {
    const deckGroups = buckets.get(p);
    if (!deckGroups) continue;
    const queues = Array.from(deckGroups.values());
    let hasRemaining = true;
    while (hasRemaining) {
      hasRemaining = false;
      for (const q of queues) {
        const next = q.shift();
        if (next) {
          interleaved.push(next);
          hasRemaining = true;
        }
      }
    }
  }

  return interleaved;
}
