import { useState, type ChangeEvent } from 'react';
import {
  X,
  Download,
  Upload,
  FileJson,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { Deck, Flashcard } from '../types';
import {
  buildCsvExport,
  buildJsonBackup,
  parseJsonBackup,
  triggerFileDownload,
  type ParsedBackupResult,
} from '../lib/exportImport';
import { formatLocalDayKey } from '../lib/analytics';

interface ExportImportModalProps {
  decks: Deck[];
  cards: Flashcard[];
  onClose: () => void;
  onRestoreBackup: (parsed: ParsedBackupResult) => Promise<void>;
}

export function ExportImportModal({
  decks,
  cards,
  onClose,
  onRestoreBackup,
}: ExportImportModalProps) {
  const [tab, setTab] = useState<'export' | 'restore'>('export');
  const [scopeDeckId, setScopeDeckId] = useState<string>('all');
  const [parsedBackup, setParsedBackup] = useState<ParsedBackupResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedFilter = scopeDeckId === 'all' ? null : scopeDeckId;
  const scopedCardCount = selectedFilter
    ? cards.filter((c) => c.deckId === selectedFilter).length
    : cards.length;

  const handleDownloadJson = () => {
    const payload = buildJsonBackup(decks, cards, selectedFilter);
    const stamp = formatLocalDayKey();
    const deckSlug = selectedFilter
      ? `-${(decks.find((d) => d.id === selectedFilter)?.name || 'deck')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')}`
      : '';
    triggerFileDownload(
      JSON.stringify(payload, null, 2),
      `gamify-english${deckSlug}-${stamp}.json`,
      'application/json'
    );
  };

  const handleDownloadCsv = () => {
    const csv = buildCsvExport(decks, cards, selectedFilter);
    const stamp = formatLocalDayKey();
    triggerFileDownload(
      csv,
      `gamify-english-sentences-${stamp}.csv`,
      'text/csv;charset=utf-8'
    );
  };

  const handleJsonFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      const parsed = parseJsonBackup(text);
      setParsedBackup(parsed);
    } catch (err) {
      setParsedBackup(null);
      setError(err instanceof Error ? err.message : 'Unable to parse backup JSON file.');
    }
  };

  const handleConfirmRestore = async () => {
    if (!parsedBackup) return;
    setRestoring(true);
    setError(null);
    try {
      await onRestoreBackup(parsedBackup);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import backup.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id="export-modal-title" className="text-lg font-bold text-slate-900">
              Export &amp; Backup Library
            </h2>
            <p className="text-xs text-slate-500">
              Own your English flashcards forever — export as JSON with SVG art or CSV.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close export modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('export');
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'export' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              Export Decks
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('restore');
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'restore' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Restore JSON Backup
            </button>
          </div>

          {tab === 'export' ? (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="export-scope"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Choose Scope
                </label>
                <select
                  id="export-scope"
                  value={scopeDeckId}
                  onChange={(e) => setScopeDeckId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="all">
                    Entire Library ({decks.length} decks, {cards.length} cards)
                  </option>
                  {decks.map((d) => {
                    const count = cards.filter((c) => c.deckId === d.id).length;
                    return (
                      <option key={d.id} value={d.id}>
                        {d.name} ({count} card{count === 1 ? '' : 's'})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={scopedCardCount === 0}
                  onClick={handleDownloadJson}
                  className="flex flex-col items-start gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 text-left transition hover:bg-indigo-50 disabled:opacity-50"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
                    <FileJson className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Full JSON Backup</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Includes decks, sentences, notes, tags, SVG vectors &amp; scene prompts.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={scopedCardCount === 0}
                  onClick={handleDownloadCsv}
                  className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-left transition hover:bg-slate-100/70 disabled:opacity-50"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                    <FileSpreadsheet className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Spreadsheet / Anki CSV</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Clean CSV with sentence, note, tags, deck, mastery status &amp; review count.
                    </p>
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30">
                <FileJson className="h-7 w-7 text-indigo-500" />
                <span className="text-sm font-semibold text-slate-700">
                  {fileName || 'Select a GamifyEnglish .json backup file'}
                </span>
                <span className="text-xs text-slate-400">
                  All SVG illustrations are automatically sanitized before saving
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleJsonFileUpload}
                  className="hidden"
                />
              </label>

              {parsedBackup && (
                <div className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-950 ring-1 ring-emerald-200">
                  <div className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Ready to restore {parsedBackup.cards.length} flashcard
                    {parsedBackup.cards.length === 1 ? '' : 's'} across{' '}
                    {parsedBackup.decks.length} deck
                    {parsedBackup.decks.length === 1 ? '' : 's'}
                  </div>
                  <p className="mt-1 text-xs text-emerald-800">
                    {parsedBackup.cards.filter((c) => Boolean(c.vectorSvg)).length} cards include
                    vector artwork. Matching deck names will merge into your existing decks.
                  </p>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!parsedBackup || restoring}
                  onClick={() => void handleConfirmRestore()}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {restoring
                    ? 'Importing...'
                    : `Import ${parsedBackup?.cards.length || 0} Cards`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
