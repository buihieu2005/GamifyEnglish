import {
  Flame,
  Target,
  CheckCircle2,
  BarChart3,
  Calendar,
  Play,
  Download,
  Sparkles,
  Keyboard,
} from 'lucide-react';
import type { AnalyticsSnapshot } from '../lib/analytics';

interface AnalyticsDashboardProps {
  analytics: AnalyticsSnapshot;
  totalCards: number;
  dueCount: number;
  onStartDueStudy: () => void;
  onStudyDeck: (deckId: string) => void;
  onOpenLeeches: () => void;
  onOpenExport: () => void;
}

const HEATMAP_LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-slate-100 ring-1 ring-slate-200/70',
  1: 'bg-emerald-200',
  2: 'bg-emerald-400',
  3: 'bg-emerald-500',
  4: 'bg-emerald-700',
};

export function AnalyticsDashboard({
  analytics,
  totalCards,
  dueCount,
  onStartDueStudy,
  onStudyDeck,
  onOpenLeeches,
  onOpenExport,
}: AnalyticsDashboardProps) {
  const maxForecast = Math.max(1, ...analytics.forecast7.map((d) => d.count));
  const { newCount, learningCount, reviewCount, leechCount } = analytics.stateBreakdown;
  const safeTotal = Math.max(totalCards, 1);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Mastery &amp; Memory Analytics
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Track your daily study streak, recall retention, and upcoming review load.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export / Backup
          </button>
          {dueCount > 0 && (
            <button
              type="button"
              onClick={onStartDueStudy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Play className="h-4 w-4 fill-current" />
              Study Due Today ({dueCount})
            </button>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Daily Streak */}
        <div className="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Daily Streak
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Flame className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">
              {analytics.currentStreak}
            </span>
            <span className="text-sm font-semibold text-slate-500">
              day{analytics.currentStreak === 1 ? '' : 's'}
            </span>
          </div>
          <p className="mt-1.5 text-xs font-medium text-slate-500">
            Best streak: <strong className="text-slate-700">{analytics.bestStreak}d</strong> ·
            Today: <strong className="text-slate-700">{analytics.reviewedToday}</strong> reviews
          </p>
        </div>

        {/* 30-Day Retention */}
        <div className="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              30-Day Retention
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Target className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">
              {analytics.retentionRate !== null ? `${analytics.retentionRate}%` : '—'}
            </span>
            <span className="text-xs font-semibold text-emerald-600">Target 90%</span>
          </div>
          <p className="mt-1.5 text-xs font-medium text-slate-500">
            Share of reviews rated Good or Easy
          </p>
        </div>

        {/* Mastery Progress */}
        <div className="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Long-Term Mastery
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">
              {analytics.masteryPct}%
            </span>
            <span className="text-xs font-semibold text-slate-500">
              {reviewCount} / {totalCards} cards
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all"
              style={{ width: `${analytics.masteryPct}%` }}
            />
          </div>
        </div>

        {/* Total Reviews & Type Accuracy */}
        <div className="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Total Reviews
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <Keyboard className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">
              {analytics.totalReviews}
            </span>
            <span className="text-sm font-semibold text-slate-500">logged</span>
          </div>
          <div className="mt-1.5 space-y-0.5 text-xs font-medium text-slate-500">
            {analytics.avgSpeakAccuracy !== null && (
              <p>
                Speak-Recall avg:{' '}
                <strong className="text-indigo-700">{analytics.avgSpeakAccuracy}%</strong> (
                {analytics.speakReviewCount})
              </p>
            )}
            {analytics.avgTypeAccuracy !== null && (
              <p>
                Type-Recall avg:{' '}
                <strong className="text-violet-700">{analytics.avgTypeAccuracy}%</strong> (
                {analytics.typeReviewCount})
              </p>
            )}
            {analytics.avgSpeakAccuracy === null && analytics.avgTypeAccuracy === null && (
              <p>Try Speak or Type Recall to track precision</p>
            )}
          </div>
        </div>
      </div>

      {/* Heatmap + 7-Day Forecast */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* 12-Week Study Activity Heatmap */}
        <div className="rounded-2xl bg-white p-6 shadow-card ring-1 ring-slate-200/80 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900">
                12-Week Study Activity
              </h3>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
              <span>Less</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  className={`h-3 w-3 rounded-[3px] ${HEATMAP_LEVEL_CLASSES[lvl]}`}
                />
              ))}
              <span>More</span>
            </div>
          </div>

          <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto pb-1">
            {analytics.heatmap84.map((cell) => (
              <div
                key={cell.dayKey}
                title={`${cell.label} (${cell.dayKey}): ${cell.count} review${cell.count === 1 ? '' : 's'}`}
                className={`h-4 w-4 rounded-[4px] transition hover:scale-110 ${HEATMAP_LEVEL_CLASSES[cell.level]}`}
              />
            ))}
          </div>

          <p className="mt-3 text-xs text-slate-400">
            Hover any square to inspect daily reviews. Study at least 1 card each day to keep your
            streak alive.
          </p>
        </div>

        {/* 7-Day Upcoming Review Forecast */}
        <div className="rounded-2xl bg-white p-6 shadow-card ring-1 ring-slate-200/80 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                7-Day Review Forecast
              </h3>
            </div>
            <span className="text-xs font-semibold text-slate-400">Scheduled cards</span>
          </div>

          <div className="flex h-44 items-end justify-between gap-2 pt-4">
            {analytics.forecast7.map((day) => {
              const heightPct = day.count === 0 ? 6 : Math.max(14, Math.round((day.count / maxForecast) * 100));
              return (
                <div
                  key={day.dayKey}
                  className="flex flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span className="text-xs font-bold text-slate-700">{day.count}</span>
                  <div className="flex h-28 w-full items-end justify-center">
                    <div
                      className={`w-full max-w-[34px] rounded-t-xl transition-all ${
                        day.isToday
                          ? 'bg-indigo-600'
                          : day.count > 0
                            ? 'bg-indigo-200 hover:bg-indigo-300'
                            : 'bg-slate-100'
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`${day.shortLabel}: ${day.count} due`}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-semibold ${
                      day.isToday ? 'text-indigo-700' : 'text-slate-500'
                    }`}
                  >
                    {day.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Memory Stage Breakdown + Per-Deck Mastery */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Memory Strength Stages */}
        <div className="rounded-2xl bg-white p-6 shadow-card ring-1 ring-slate-200/80 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Memory Strength Stages
              </h3>
            </div>
            <span className="text-xs font-semibold text-slate-400">
              {totalCards} total
            </span>
          </div>

          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
            {reviewCount > 0 && (
              <div
                className="bg-emerald-500"
                style={{ width: `${(reviewCount / safeTotal) * 100}%` }}
                title={`Long-term review: ${reviewCount}`}
              />
            )}
            {learningCount > 0 && (
              <div
                className="bg-amber-400"
                style={{ width: `${(learningCount / safeTotal) * 100}%` }}
                title={`Learning / Relearning: ${learningCount}`}
              />
            )}
            {newCount > 0 && (
              <div
                className="bg-indigo-400"
                style={{ width: `${(newCount / safeTotal) * 100}%` }}
                title={`New: ${newCount}`}
              />
            )}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-indigo-50/70 p-3">
              <span className="text-[11px] font-bold uppercase text-indigo-700">New</span>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{newCount}</p>
            </div>
            <div className="rounded-xl bg-amber-50/70 p-3">
              <span className="text-[11px] font-bold uppercase text-amber-800">Learning</span>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{learningCount}</p>
            </div>
            <div className="rounded-xl bg-emerald-50/70 p-3">
              <span className="text-[11px] font-bold uppercase text-emerald-700">
                Long-Term
              </span>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{reviewCount}</p>
            </div>
            <button
              type="button"
              onClick={onOpenLeeches}
              className="rounded-xl bg-rose-50/80 p-3 text-left transition hover:bg-rose-100/70"
            >
              <span className="text-[11px] font-bold uppercase text-rose-700">Leeches</span>
              <p className="mt-1 text-xl font-extrabold text-rose-900">{leechCount}</p>
            </button>
          </div>
        </div>

        {/* Per-Deck Mastery Progress */}
        <div className="rounded-2xl bg-white p-6 shadow-card ring-1 ring-slate-200/80 lg:col-span-7">
          <h3 className="mb-4 text-sm font-bold text-slate-900">Deck Mastery Breakdown</h3>

          {analytics.deckSummaries.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">
              No decks yet. Create a deck or load the starter pack to track progress.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.deckSummaries.map((item) => (
                <div
                  key={item.deck.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.deck.color }}
                      />
                      <span className="truncate text-sm font-bold text-slate-900">
                        {item.deck.name}
                      </span>
                      <span className="text-xs font-medium text-slate-400">
                        ({item.total} card{item.total === 1 ? '' : 's'})
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${item.masteryPct}%`,
                            backgroundColor: item.deck.color,
                          }}
                        />
                      </div>
                      <span className="w-10 text-right text-xs font-bold text-slate-600">
                        {item.masteryPct}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.due > 0 && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                        {item.due} due
                      </span>
                    )}
                    {item.total > 0 && (
                      <button
                        type="button"
                        onClick={() => onStudyDeck(item.deck.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-indigo-50"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        Study
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
