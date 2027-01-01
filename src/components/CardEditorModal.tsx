import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  X,
  Upload,
  Code2,
  Sparkles,
  Volume2,
  RotateCw,
  Trash2,
  Check,
  Wand2,
  Loader2,
  KeyRound,
  Plus,
} from 'lucide-react';
import type { Deck, Flashcard, VectorSource } from '../types';
import { sanitizeSvg } from '../lib/svg';
import { normalizeTags } from '../lib/csv';
import { speakEnglish } from '../lib/speech';
import {
  generateAiVector,
  VECTOR_STYLE_OPTIONS,
  type GeneratedVectorResponse,
  type VectorStyleId,
} from '../lib/aiVector';
import { VECTOR_PRESETS } from '../data/starterVectors';
import { SvgStage } from './SvgStage';

type VectorTab = 'ai' | 'upload' | 'paste' | 'gallery';

interface CardEditorModalProps {
  decks: Deck[];
  defaultDeckId: string;
  initialCard?: Flashcard | null;
  serverGeminiConfigured: boolean;
  sessionGeminiKey: string;
  onChangeSessionGeminiKey: (key: string) => void;
  onClose: () => void;
  onSave: (payload: {
    deckId: string;
    sentence: string;
    note: string;
    tags: string[];
    vectorSvg: string;
    vectorSource: VectorSource;
    visualPrompt: string;
  }) => Promise<void>;
}

export function CardEditorModal({
  decks,
  defaultDeckId,
  initialCard,
  serverGeminiConfigured,
  sessionGeminiKey,
  onChangeSessionGeminiKey,
  onClose,
  onSave,
}: CardEditorModalProps) {
  const [deckId, setDeckId] = useState(
    initialCard?.deckId || defaultDeckId || decks[0]?.id || ''
  );
  const [sentence, setSentence] = useState(initialCard?.sentence || '');
  const [note, setNote] = useState(initialCard?.note || '');
  const [tagsText, setTagsText] = useState(initialCard?.tags.join(', ') || '');
  const [vectorSvg, setVectorSvg] = useState(initialCard?.vectorSvg || '');
  const [vectorSource, setVectorSource] = useState<VectorSource>(
    initialCard?.vectorSource || 'none'
  );
  const [visualPrompt, setVisualPrompt] = useState(initialCard?.visualPrompt || '');
  const [rawPaste, setRawPaste] = useState(
    initialCard?.vectorSource === 'paste' ? initialCard.vectorSvg : ''
  );
  const [activeTab, setActiveTab] = useState<VectorTab>('ai');
  const [selectedStyle, setSelectedStyle] = useState<VectorStyleId>('flat-editorial');
  const [customTweak, setCustomTweak] = useState('');
  const [variation, setVariation] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [aiResult, setAiResult] = useState<GeneratedVectorResponse | null>(null);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [draftKey, setDraftKey] = useState(sessionGeminiKey);

  const [previewFlipped, setPreviewFlipped] = useState(false);
  const [svgError, setSvgError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleGenerateAiVector = async () => {
    const trimmed = sentence.trim();
    if (!trimmed) {
      setSvgError('Enter an English sentence above first so the studio can illustrate it.');
      return;
    }

    setGenerating(true);
    setSvgError(null);
    try {
      const result = await generateAiVector({
        sentence: trimmed,
        style: selectedStyle,
        customTweak: customTweak.trim(),
        existingNote: note.trim(),
        variation,
        sessionGeminiKey,
      });

      const sanitized = sanitizeSvg(result.svg);
      if (sanitized.error || !sanitized.svg) {
        setSvgError(sanitized.error || 'Generated SVG could not be sanitized.');
        return;
      }

      setVectorSvg(sanitized.svg);
      setVectorSource('ai');
      setVisualPrompt(result.visualPrompt.slice(0, 500));
      setAiResult(result);
      setVariation((v) => v + 1);
      setPreviewFlipped(false);
    } catch (err) {
      setSvgError(err instanceof Error ? err.message : 'Unable to generate vector.');
    } finally {
      setGenerating(false);
    }
  };

  const handleApplySuggestedTag = (tag: string) => {
    const current = normalizeTags(tagsText);
    if (!current.includes(tag)) {
      setTagsText([...current, tag].slice(0, 10).join(', '));
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.svg') && file.type !== 'image/svg+xml') {
      setSvgError('Please upload an .svg vector file.');
      return;
    }
    const text = await file.text();
    const result = sanitizeSvg(text);
    if (result.error) {
      setSvgError(result.error);
      return;
    }
    setSvgError(null);
    setVectorSvg(result.svg);
    setVectorSource('upload');
    setPreviewFlipped(false);
  };

  const handleApplyPastedSvg = () => {
    const result = sanitizeSvg(rawPaste);
    if (result.error) {
      setSvgError(result.error);
      return;
    }
    setSvgError(null);
    setVectorSvg(result.svg);
    setVectorSource(result.svg ? 'paste' : 'none');
    setPreviewFlipped(false);
  };

  const handlePickPreset = (svg: string) => {
    const result = sanitizeSvg(svg);
    if (!result.error) {
      setSvgError(null);
      setVectorSvg(result.svg);
      setVectorSource('gallery');
      setPreviewFlipped(false);
    }
  };

  const handleClearVector = () => {
    setVectorSvg('');
    setRawPaste('');
    setVectorSource('none');
    setVisualPrompt('');
    setAiResult(null);
    setSvgError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedSentence = sentence.trim();
    if (!trimmedSentence) {
      setFormError('Please enter the English sentence for the back of the card.');
      return;
    }
    if (!deckId && decks.length > 0) {
      setFormError('Please select a deck.');
      return;
    }

    const finalSvgResult = vectorSvg ? sanitizeSvg(vectorSvg) : { svg: '' };
    if (finalSvgResult.error) {
      setFormError(finalSvgResult.error);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      await onSave({
        deckId: deckId || decks[0]?.id || '',
        sentence: trimmedSentence.slice(0, 300),
        note: note.trim().slice(0, 400),
        tags: normalizeTags(tagsText),
        vectorSvg: finalSvgResult.svg,
        vectorSource: finalSvgResult.svg ? vectorSource : 'none',
        visualPrompt: visualPrompt.trim().slice(0, 500),
      });
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save flashcard.');
    } finally {
      setSaving(false);
    }
  };

  const parsedTags = normalizeTags(tagsText);
  const usingGemini = serverGeminiConfigured || Boolean(sessionGeminiKey.trim());

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-editor-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id="card-editor-title" className="text-lg font-bold text-slate-900">
              {initialCard ? 'Edit Visual Flashcard' : 'Create Visual Flashcard'}
            </h2>
            <p className="text-xs text-slate-500">
              Front shows only the text-free vector scene; back reveals the English sentence and audio.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close card editor"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid flex-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12">
          {/* Left Column: Sentence, Deck, Tags & Vector Studio */}
          <div className="space-y-5 lg:col-span-7">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="card-sentence" className="text-sm font-semibold text-slate-800">
                  English Sentence <span className="text-rose-500">*</span>
                </label>
                {sentence.trim() && (
                  <button
                    type="button"
                    onClick={() => speakEnglish(sentence)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Preview Voice
                  </button>
                )}
              </div>
              <textarea
                id="card-sentence"
                rows={2}
                value={sentence}
                onChange={(e) => setSentence(e.target.value)}
                maxLength={300}
                placeholder="e.g. I completely lost track of time while reading late at night."
                className="w-full resize-none rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                autoFocus
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="card-deck" className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Deck Category
                </label>
                <select
                  id="card-deck"
                  value={deckId}
                  onChange={(e) => setDeckId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  {decks.map((deck) => (
                    <option key={deck.id} value={deck.id}>
                      {deck.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="card-tags" className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Tags <span className="font-normal text-slate-400">(comma-separated)</span>
                </label>
                <input
                  id="card-tags"
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="phrasal-verb, travel, b2"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            {parsedTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {parsedTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div>
              <label htmlFor="card-note" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Memory Tip / Grammar Note <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="card-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={400}
                placeholder='e.g. "Lose track of time" = stop noticing how much time passed'
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            {/* Vector Visual Studio */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-800">
                  Front Side Vector Artwork
                </span>
                <div className="inline-flex flex-wrap rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
                  <button
                    type="button"
                    onClick={() => setActiveTab('ai')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      activeTab === 'ai'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    AI Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('upload')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      activeTab === 'upload'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('paste')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      activeTab === 'paste'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    Paste
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('gallery')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      activeTab === 'gallery'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Library
                  </button>
                </div>
              </div>

              {activeTab === 'ai' && (
                <div className="space-y-3">
                  {/* Style Picker */}
                  <div className="flex flex-wrap gap-1.5">
                    {VECTOR_STYLE_OPTIONS.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setSelectedStyle(style.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                          selectedStyle === style.id
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: style.swatch }}
                        />
                        {style.label}
                      </button>
                    ))}
                  </div>

                  {/* Custom Scene Tweak */}
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={customTweak}
                      onChange={(e) => setCustomTweak(e.target.value)}
                      maxLength={200}
                      placeholder="Optional scene tweak (e.g. add a giant clock or rainy window)"
                      className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                    <button
                      type="button"
                      disabled={generating}
                      onClick={() => void handleGenerateAiVector()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {generating ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <Wand2 className="h-3.5 w-3.5" />
                          {vectorSvg ? 'Regenerate' : 'Generate Vector'}
                        </>
                      )}
                    </button>
                  </div>

                  {/* AI Engine Status & Optional Session Key */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>
                      Engine:{' '}
                      <strong className="text-slate-700">
                        {usingGemini ? 'Gemini AI Illustration' : 'Instant Scene Synthesizer'}
                      </strong>
                    </span>
                    {!serverGeminiConfigured && (
                      <button
                        type="button"
                        onClick={() => setShowKeyInput((v) => !v)}
                        className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        <KeyRound className="h-3 w-3" />
                        {sessionGeminiKey ? 'Update Gemini Key' : 'Connect Gemini Key (Optional)'}
                      </button>
                    )}
                  </div>

                  {showKeyInput && !serverGeminiConfigured && (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-2.5 ring-1 ring-indigo-200">
                      <input
                        type="password"
                        value={draftKey}
                        onChange={(e) => setDraftKey(e.target.value)}
                        placeholder="Paste Gemini API key (kept in memory for this session only)"
                        className="min-w-[180px] flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onChangeSessionGeminiKey(draftKey.trim());
                          setShowKeyInput(false);
                        }}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Use Key
                      </button>
                      {sessionGeminiKey && (
                        <button
                          type="button"
                          onClick={() => {
                            setDraftKey('');
                            onChangeSessionGeminiKey('');
                            setShowKeyInput(false);
                          }}
                          className="rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}

                  {/* AI Suggestions (Tags + Note) */}
                  {aiResult && (
                    <div className="space-y-2 rounded-xl bg-white p-3 ring-1 ring-indigo-100">
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        <strong className="text-slate-700">Scene prompt:</strong>{' '}
                        {aiResult.visualPrompt}
                      </p>
                      {aiResult.suggestedTags.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-slate-500">
                            Suggested tags:
                          </span>
                          {aiResult.suggestedTags.map((tag) => {
                            const added = parsedTags.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => handleApplySuggestedTag(tag)}
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
                                  added
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                                }`}
                              >
                                {added ? (
                                  <Check className="h-2.5 w-2.5" />
                                ) : (
                                  <Plus className="h-2.5 w-2.5" />
                                )}
                                #{tag}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {aiResult.suggestedNote && aiResult.suggestedNote !== note.trim() && (
                        <div className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600">
                          <span>{aiResult.suggestedNote}</span>
                          <button
                            type="button"
                            onClick={() => setNote(aiResult.suggestedNote)}
                            className="shrink-0 rounded-md bg-indigo-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-indigo-700"
                          >
                            Apply Note
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'upload' && (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-6 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30">
                  <Upload className="h-6 w-6 text-indigo-500" />
                  <span className="text-sm font-semibold text-slate-700">
                    Choose an .svg vector file
                  </span>
                  <span className="text-xs text-slate-400">
                    Automatically sanitized &amp; scaled to fit (max 100 KB)
                  </span>
                  <input
                    type="file"
                    accept=".svg,image/svg+xml"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}

              {activeTab === 'paste' && (
                <div className="space-y-2.5">
                  <textarea
                    rows={4}
                    value={rawPaste}
                    onChange={(e) => setRawPaste(e.target.value)}
                    placeholder='<svg viewBox="0 0 400 280">...</svg>'
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 font-mono text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPastedSvg}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Sanitize &amp; Apply SVG
                  </button>
                </div>
              )}

              {activeTab === 'gallery' && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {VECTOR_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePickPreset(preset.svg)}
                      className="group overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 text-left transition hover:border-indigo-400 hover:shadow-sm"
                    >
                      <SvgStage svg={preset.svg} className="h-16 w-full rounded-lg" />
                      <p className="mt-1 truncate px-0.5 text-[11px] font-semibold text-slate-700 group-hover:text-indigo-700">
                        {preset.title}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {svgError && (
                <p className="mt-2.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {svgError}
                </p>
              )}
            </div>
          </div>

          {/* Right Column: Live Dual-Sided Preview */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/80 p-4 lg:col-span-5">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Live Card Preview — {previewFlipped ? 'Back (Sentence)' : 'Front (Visual)'}
                </span>
                <div className="flex items-center gap-1.5">
                  {vectorSvg && (
                    <button
                      type="button"
                      onClick={handleClearVector}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      title="Remove vector"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewFlipped((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-100"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    Flip
                  </button>
                </div>
              </div>

              <div
                onClick={() => setPreviewFlipped((v) => !v)}
                className="cursor-pointer overflow-hidden rounded-2xl bg-white p-4 shadow-card ring-1 ring-slate-200/80"
              >
                {!previewFlipped ? (
                  <div className="space-y-3">
                    <SvgStage
                      svg={vectorSvg}
                      className="aspect-[10/7] w-full rounded-xl"
                      emptyLabel="Click Generate Vector or upload SVG"
                    />
                    <p className="text-center text-xs font-medium text-slate-400">
                      Learner sees only the illustration — tap to flip
                    </p>
                  </div>
                ) : (
                  <div className="flex aspect-[10/7] flex-col items-center justify-center gap-3 px-4 text-center">
                    <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                      Target Sentence
                    </span>
                    <p className="text-lg font-bold leading-snug text-slate-900">
                      {sentence.trim() || 'Your English sentence will appear here.'}
                    </p>
                    {note.trim() && (
                      <p className="text-xs leading-relaxed text-slate-500">{note.trim()}</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {formError && (
                <p className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-200/70"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : initialCard ? 'Save Card' : 'Add Flashcard'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
