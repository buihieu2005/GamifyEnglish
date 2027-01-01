import { useState, type FormEvent } from 'react';
import { X, FolderPlus } from 'lucide-react';
import type { Deck } from '../types';

const DECK_COLORS = [
  '#4F46E5',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#0F766E',
];

interface DeckModalProps {
  initialDeck?: Deck | null;
  onClose: () => void;
  onSave: (payload: { name: string; description: string; color: string }) => Promise<void>;
}

export function DeckModal({ initialDeck, onClose, onSave }: DeckModalProps) {
  const [name, setName] = useState(initialDeck?.name || '');
  const [description, setDescription] = useState(initialDeck?.description || '');
  const [color, setColor] = useState(initialDeck?.color || DECK_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a deck name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: trimmedName.slice(0, 80),
        description: description.trim().slice(0, 240),
        color,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save deck.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deck-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FolderPlus className="h-5 w-5" />
            </div>
            <h2 id="deck-modal-title" className="text-lg font-bold text-slate-900">
              {initialDeck ? 'Edit Deck' : 'Create New Deck'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label htmlFor="deck-name" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Deck Name
            </label>
            <input
              id="deck-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder="e.g. Daily Conversation, IELTS Speaking, Travel"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="deck-desc" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Description <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="deck-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={240}
              placeholder="What situations or grammar patterns does this deck cover?"
              className="w-full resize-none rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <span className="mb-2 block text-sm font-semibold text-slate-700">Accent Color</span>
            <div className="flex flex-wrap gap-2.5">
              {DECK_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  style={{ backgroundColor: swatch }}
                  className={`h-8 w-8 rounded-full transition ${
                    color === swatch
                      ? 'scale-110 ring-2 ring-slate-900 ring-offset-2'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  aria-label={`Select color ${swatch}`}
                />
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : initialDeck ? 'Save Changes' : 'Create Deck'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
