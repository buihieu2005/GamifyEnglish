import type { Deck, Flashcard, ReviewLogEntry } from '../types';
import { isCardDue, isCardLeech } from './fsrs';

export function formatLocalDayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(base: Date, deltaDays: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + deltaDays);
  return copy;
}

export interface HeatmapCell {
  dayKey: string;
  label: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ForecastDay {
  dayKey: string;
  shortLabel: string;
  count: number;
  isToday: boolean;
}

export interface DeckMasterySummary {
  deck: Deck;
  total: number;
  mastered: number;
  due: number;
  leeches: number;
  masteryPct: number;
}

export interface AnalyticsSnapshot {
  currentStreak: number;
  bestStreak: number;
  reviewedToday: number;
  totalReviews: number;
  retentionRate: number | null; // null if no reviews in last 30 days
  avgTypeAccuracy: number | null;
  typeReviewCount: number;
  avgSpeakAccuracy: number | null;
  speakReviewCount: number;
  masteryPct: number;
  stateBreakdown: {
    newCount: number;
    learningCount: number;
    reviewCount: number;
    leechCount: number;
  };
  heatmap84: HeatmapCell[];
  forecast7: ForecastDay[];
  deckSummaries: DeckMasterySummary[];
}

export function computeAnalytics(
  decks: Deck[],
  cards: Flashcard[],
  logs: ReviewLogEntry[],
  now: Date = new Date()
): AnalyticsSnapshot {
  const todayKey = formatLocalDayKey(now);
  const yesterdayKey = formatLocalDayKey(addDays(now, -1));

  // Count reviews per dayKey
  const countsByDay = new Map<string, number>();
  for (const log of logs) {
    if (!log.dayKey) continue;
    countsByDay.set(log.dayKey, (countsByDay.get(log.dayKey) || 0) + 1);
  }

  const reviewedToday = countsByDay.get(todayKey) || 0;

  // Compute current streak (active if studied today or yesterday)
  let currentStreak = 0;
  let cursorOffset = countsByDay.has(todayKey)
    ? 0
    : countsByDay.has(yesterdayKey)
      ? -1
      : 1; // 1 => no active streak

  if (cursorOffset <= 0) {
    while (true) {
      const key = formatLocalDayKey(addDays(now, cursorOffset));
      if ((countsByDay.get(key) || 0) > 0) {
        currentStreak += 1;
        cursorOffset -= 1;
      } else {
        break;
      }
    }
  }

  // Compute best streak across all logged days
  const sortedActiveDays = Array.from(countsByDay.keys()).sort();
  let bestStreak = 0;
  let running = 0;
  let prevDayDate: Date | null = null;

  for (const key of sortedActiveDays) {
    const [y, m, d] = key.split('-').map(Number);
    const curDate = new Date(y, m - 1, d);
    if (prevDayDate) {
      const diffDays = Math.round(
        (curDate.getTime() - prevDayDate.getTime()) / 86_400_000
      );
      running = diffDays === 1 ? running + 1 : 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prevDayDate = curDate;
  }

  // 30-day retention rate (% graded Good=3 or Easy=4)
  const cutoff30Key = formatLocalDayKey(addDays(now, -29));
  const recentLogs = logs.filter((l) => l.dayKey >= cutoff30Key);
  const retainedCount = recentLogs.filter((l) => l.grade >= 3).length;
  const retentionRate =
    recentLogs.length > 0
      ? Math.round((retainedCount / recentLogs.length) * 100)
      : null;

  // Type-to-Recall and Speak-to-Recall average accuracy
  const typeLogs = logs.filter((l) => l.recallMode === 'type' && l.accuracy >= 0);
  const avgTypeAccuracy =
    typeLogs.length > 0
      ? Math.round(
          typeLogs.reduce((sum, l) => sum + l.accuracy, 0) / typeLogs.length
        )
      : null;

  const speakLogs = logs.filter((l) => l.recallMode === 'speak' && l.accuracy >= 0);
  const avgSpeakAccuracy =
    speakLogs.length > 0
      ? Math.round(
          speakLogs.reduce((sum, l) => sum + l.accuracy, 0) / speakLogs.length
        )
      : null;

  // Card memory state breakdown
  let newCount = 0;
  let learningCount = 0;
  let reviewCount = 0;
  let leechCount = 0;
  let masteredTotal = 0;

  for (const card of cards) {
    if (card.mastered) masteredTotal += 1;
    if (isCardLeech(card)) leechCount += 1;
    if (card.fsrs.state === 0) newCount += 1;
    else if (card.fsrs.state === 2) reviewCount += 1;
    else learningCount += 1;
  }

  const masteryPct =
    cards.length > 0 ? Math.round((masteredTotal / cards.length) * 100) : 0;

  // 84-day (12-week) activity heatmap
  const heatmap84: HeatmapCell[] = [];
  for (let offset = -83; offset <= 0; offset += 1) {
    const dt = addDays(now, offset);
    const key = formatLocalDayKey(dt);
    const count = countsByDay.get(key) || 0;
    const level: 0 | 1 | 2 | 3 | 4 =
      count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 10 ? 3 : 4;
    heatmap84.push({
      dayKey: key,
      label: dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      count,
      level,
    });
  }

  // 7-day upcoming review forecast
  const forecast7: ForecastDay[] = [];
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let d = 0; d < 7; d += 1) {
    const dayStart = addDays(startOfToday, d);
    const dayEnd = addDays(startOfToday, d + 1);
    const count = cards.filter((card) => {
      if (d === 0) {
        return isCardDue(card, now) || (card.fsrs.due >= now && card.fsrs.due < dayEnd);
      }
      if (card.fsrs.state === 0) return false; // New cards counted in Today
      return card.fsrs.due >= dayStart && card.fsrs.due < dayEnd;
    }).length;

    forecast7.push({
      dayKey: formatLocalDayKey(dayStart),
      shortLabel:
        d === 0
          ? 'Today'
          : dayStart.toLocaleDateString('en-US', { weekday: 'short' }),
      count,
      isToday: d === 0,
    });
  }

  // Per-deck mastery summary
  const deckSummaries: DeckMasterySummary[] = decks.map((deck) => {
    const deckCards = cards.filter((c) => c.deckId === deck.id);
    const mastered = deckCards.filter((c) => c.mastered).length;
    const due = deckCards.filter((c) => isCardDue(c, now)).length;
    const leeches = deckCards.filter((c) => isCardLeech(c)).length;
    return {
      deck,
      total: deckCards.length,
      mastered,
      due,
      leeches,
      masteryPct:
        deckCards.length > 0 ? Math.round((mastered / deckCards.length) * 100) : 0,
    };
  });

  return {
    currentStreak,
    bestStreak,
    reviewedToday,
    totalReviews: logs.length,
    retentionRate,
    avgTypeAccuracy,
    typeReviewCount: typeLogs.length,
    avgSpeakAccuracy,
    speakReviewCount: speakLogs.length,
    masteryPct,
    stateBreakdown: {
      newCount,
      learningCount,
      reviewCount,
      leechCount,
    },
    heatmap84,
    forecast7,
    deckSummaries,
  };
}
