import { useState, type ChangeEvent } from 'react';
import { X, FileSpreadsheet, AlignLeft, Upload, CheckSquare, Square } from 'lucide-react';
import type { BulkDraftRow, Deck } from '../types';
import { normalizeTags, parseCsvImport, parseLinesImport } from '../lib/csv';

interface BulkImportModalProps {
  decks: Deck[];
  defaultDeckId: string;
  onClose: () => void;
  onImport: (payload: {
    deckId: string;
    defaultTags: string[];
    rows: BulkDraftRow[];
  }) => Promise<void>;
}

const SAMPLE_LINES = `Could you keep an eye on my bag for a minute? | "Keep an eye on" = watch briefly | travel, polite
I ran into an old friend on my way home. | "Run into" = meet unexpectedly | phrasal-verb, daily
Let's touch base early next week to review the draft. | "Touch base" = briefly reconnect | work, meetings`;

export function BulkImportModal({
  decks,
  defaultDeckId,
  onClose,
  onImport,
}: BulkImportModalProps) {
  const [mode, setMode] = useState<'lines' | 'csv'>('lines');
  const [deckId, setDeckId] = useState(defaultDeckId || decks[0]?.id || '');
  const [defaultTagsText, setDefaultTagsText] = useState('');
  const [rawText, setRawText] = useState('');
  const [rows, setRows] = useState<BulkDraftRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTextChange = (value: string) => {
    setRawText(value);
    setRows(parseLinesImport(value));
    setError(null);
  };

  const handleCsvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsvImport(text);
    if (parsed.length === 0) {
      setError('No valid rows found in CSV. Use columns: sentence,note,tags');
      setRows([]);
      return;
    }
    setError(null);
    setRows(parsed);
  };

  const toggleRow = (id: string) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, selected: !row.selected } : row))
    );
  };

  const selectedRows = rows.filter((r) => r.selected);

  const handleConfirmImport = async () => {
    if (selectedRows.length === 0) {
      setError('Add or select at least one English sentence to import.');
      return;
    }
    setImporting(true);
    setError(null);
    try {
      await onImport({
        deckId: deckId || decks[0]?.id || 'default',
        defaultTags: normalizeTags(defaultTagsText),
        rows: selectedRows,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to import sentences.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-import-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id="bulk-import-title" className="text-lg font-bold text-slate-900">
              Bulk Import English Sentences
            </h2>
            <p className="text-xs text-slate-500">
              Import multiple sentences at once, then attach or generate vectors for each card.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close bulk import modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bulk-deck" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Target Deck
              </label>
              <select
                id="bulk-deck"
                value={deckId}
                onChange={(e) => setDeckId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              >
                {decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bulk-tags" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Default Tags <span className="font-normal text-slate-400">(applied to all)</span>
              </label>
              <input
                id="bulk-tags"
                type="text"
                value={defaultTagsText}
                onChange={(e) => setDefaultTagsText(e.target.value)}
                placeholder="speaking, unit-1"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('lines');
                setRows(parseLinesImport(rawText));
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === 'lines' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              <AlignLeft className="h-3.5 w-3.5" />
              Paste Sentences
            </button>
            <button
              type="button"
              onClick={() => setMode('csv')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === 'csv' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Upload CSV
            </button>
          </div>

          {mode === 'lines' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  One per line. Optional pipe format: <code className="rounded bg-slate-100 px-1.5 py-0.5">Sentence | Note | tag1, tag2</code>
                </span>
                <button
                  type="button"
                  onClick={() => handleTextChange(SAMPLE_LINES)}
                  className="font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Load Example
                </button>
              </div>
              <textarea
                rows={5}
                value={rawText}
                onChange={(e) => handleTextChange(e.target.value)}
                placeholder={`Paste one English sentence per line...\nI'd love to catch up over lunch sometime. | "Catch up" = talk after time apart | casual, friends`}
                className="w-full rounded-2xl border border-slate-200 p-3.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30">
              <Upload className="h-6 w-6 text-indigo-500" />
              <span className="text-sm font-semibold text-slate-700">
                Upload a .csv file
              </span>
              <span className="text-xs text-slate-400">
                Columns supported: sentence, note, tags
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvUpload}
                className="hidden"
              />
            </label>
          )}

          {rows.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-600">
                <span>
                  Preview ({selectedRows.length} of {rows.length} selected)
                </span>
                <span>Cards without visuals will appear in &ldquo;Missing Visuals&rdquo;</span>
              </div>
              <div className="max-h-52 divide-y divide-slate-100 overflow-y-auto">
                {rows.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => toggleRow(row.id)}
                    className="flex w-full items-start gap-3 px-4 py-2.5 text-left transition hover:bg-slate-50"
                  >
                    {row.selected ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">{row.sentence}</p>
                      {(row.note || row.tags.length > 0) && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          {row.note && <span>{row.note}</span>}
                          {row.tags.map((t) => (
                            <span key={t} className="rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] text-indigo-700">
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmImport}
            disabled={importing || selectedRows.length === 0}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {importing
              ? 'Importing...'
              : `Import ${selectedRows.length} Card${selectedRows.length === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
