import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Volume2,
  Shuffle,
  Lightbulb,
  CheckCircle2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { Deck, Flashcard } from '../types';
import { SvgStage } from './SvgStage';
import { speakEnglish, stopSpeech } from '../lib/speech';
import { buildFirstLetterHint, buildWordCountHint } from '../lib/csv';

interface StudyModeProps {
  cards: Flashcard[];
  decks: Deck[];
  onExit: () => void;
  onMarkReview: (card: Flashcard, mastered: boolean) => Promise<void>;
}

export function StudyMode({ cards, decks, onExit, onMarkReview }: StudyModeProps) {
  const [orderedCards, setOrderedCards] = useState<Flashcard[]>(cards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [autoPlayAudio, setAutoPlayAudio] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [sessionRecalled, setSessionRecalled] = useState<Set<string>>(new Set());
  const [sessionPractice, setSessionPractice] = useState<Set<string>>(new Set());
  const [completed, setCompleted] = useState(false);

  const deckMap = useMemo(() => new Map(decks.map((d) => [d.id, d])), [decks]);

  useEffect(() => {
    setOrderedCards(cards);
    setIndex(0);
    setFlipped(false);
    setHintLevel(0);
    setCompleted(false);
  }, [cards]);

  const currentCard = orderedCards[index];

  useEffect(() => {
    if (flipped && autoPlayAudio && currentCard) {
      speakEnglish(currentCard.sentence, {
        rate: 0.96,
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
      });
    }
    return () => stopSpeech();
  }, [flipped, autoPlayAudio, currentCard]);

  const goNext = () => {
    stopSpeech();
    if (index + 1 >= orderedCards.length) {
      setCompleted(true);
      return;
    }
    setIndex((i) => i + 1);
    setFlipped(false);
    setHintLevel(0);
  };

  const goPrev = () => {
    stopSpeech();
    if (index > 0) {
      setIndex((i) => i - 1);
      setFlipped(false);
      setHintLevel(0);
    }
  };

  const handleShuffle = () => {
    stopSpeech();
    const copy = [...orderedCards];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setOrderedCards(copy);
    setIndex(0);
    setFlipped(false);
    setHintLevel(0);
    setCompleted(false);
  };

  const handleSelfGrade = async (mastered: boolean) => {
    if (!currentCard) return;
    if (mastered) {
      setSessionRecalled((prev) => new Set(prev).add(currentCard.id));
      setSessionPractice((prev) => {
        const next = new Set(prev);
        next.delete(currentCard.id);
        return next;
      });
    } else {
      setSessionPractice((prev) => new Set(prev).add(currentCard.id));
      setSessionRecalled((prev) => {
        const next = new Set(prev);
        next.delete(currentCard.id);
        return next;
      });
    }
    await onMarkReview(currentCard, mastered);
    goNext();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        stopSpeech();
        onExit();
      } else if (completed) {
        return;
      } else if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((v) => !v);
      } else if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      } else if (e.key.toLowerCase() === 'h' && !flipped) {
        setHintLevel((lvl) => (lvl === 2 ? 0 : ((lvl + 1) as 0 | 1 | 2)));
      } else if (e.key.toLowerCase() === 'a' && currentCard) {
        speakEnglish(currentCard.sentence, {
          rate: 0.96,
          onStart: () => setSpeaking(true),
          onEnd: () => setSpeaking(false),
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!currentCard) {
    return null;
  }

  const deck = deckMap.get(currentCard.deckId);
  const progressPct = Math.round(((index + (completed ? 1 : 0)) / orderedCards.length) * 100);

  if (completed) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-14 text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-100 text-emerald-600">
          <Sparkles className="h-8 w-8" />
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900">Session Complete!</h2>
        <p className="mt-2 text-sm text-slate-600">
          You practiced {orderedCards.length} visual English flashcard
          {orderedCards.length === 1 ? '' : 's'}.
        </p>

        <div className="mt-6 grid w-full grid-cols-2 gap-3">
          <div className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
            <div className="text-2xl font-extrabold text-emerald-700">{sessionRecalled.size}</div>
            <div className="text-xs font-semibold text-emerald-800">Recalled Confidently</div>
          </div>
          <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
            <div className="text-2xl font-extrabold text-amber-700">{sessionPractice.size}</div>
            <div className="text-xs font-semibold text-amber-800">Needs More Practice</div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setFlipped(false);
              setHintLevel(0);
              setCompleted(false);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <RotateCcw className="h-4 w-4" />
            Study Again
          </button>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Library
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col px-4 py-6 sm:px-6">
      {/* Study Top Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            stopSpeech();
            onExit();
          }}
          className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-200/70 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Exit Study
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <span>
            Card {index + 1} / {orderedCards.length}
          </span>
          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Shuffle
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200">
            <input
              type="checkbox"
              checked={autoPlayAudio}
              onChange={(e) => setAutoPlayAudio(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Auto-Audio
          </label>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-6 h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-indigo-600 transition-all duration-300"
          style={{ width: `${Math.max(progressPct, 6)}%` }}
        />
      </div>

      {/* 3D Flip Flashcard Stage */}
      <div className="perspective-1200 w-full">
        <div
          onClick={() => setFlipped((v) => !v)}
          className={`preserve-3d relative min-h-[380px] w-full cursor-pointer transition-transform duration-500 sm:min-h-[420px] ${
            flipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* FRONT: Pure Vector Visual + Progressive Hint Ladder */}
          <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-3xl bg-white p-6 shadow-card ring-1 ring-slate-200/80 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              {deck ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: deck.color }}
                  />
                  {deck.name}
                </span>
              ) : (
                <span />
              )}
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                Visual Recall
              </span>
            </div>

            <div className="my-4 flex flex-1 items-center justify-center">
              <SvgStage
                svg={currentCard.vectorSvg}
                className="h-56 w-full max-w-md rounded-2xl sm:h-64"
                emptyLabel="No visual attached yet — flip to practice"
              />
            </div>

            <div className="space-y-3">
              {hintLevel > 0 && (
                <div className="rounded-2xl bg-amber-50 px-4 py-2.5 text-center font-mono text-sm font-semibold tracking-wide text-amber-900 ring-1 ring-amber-200">
                  {hintLevel === 1
                    ? buildWordCountHint(currentCard.sentence)
                    : buildFirstLetterHint(currentCard.sentence)}
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-slate-400">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHintLevel((lvl) => (lvl === 2 ? 0 : ((lvl + 1) as 0 | 1 | 2)));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 font-semibold text-amber-700 transition hover:bg-amber-100"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {hintLevel === 0
                    ? 'Hint 1: Word Blanks (H)'
                    : hintLevel === 1
                      ? 'Hint 2: First Letters (H)'
                      : 'Hide Hint (H)'}
                </button>
                <span className="font-medium">Click card or press Space to reveal</span>
              </div>
            </div>
          </div>

          {/* BACK: English Sentence + Memory Note + Audio Shadowing */}
          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-3xl bg-white p-6 shadow-card ring-1 ring-indigo-200/90 sm:p-8">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                English Sentence
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakEnglish(currentCard.sentence, {
                      rate: 0.96,
                      onStart: () => setSpeaking(true),
                      onEnd: () => setSpeaking(false),
                    });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    speaking
                      ? 'bg-indigo-600 text-white'
                      : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Listen (A)
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakEnglish(currentCard.sentence, {
                      rate: 0.72,
                      onStart: () => setSpeaking(true),
                      onEnd: () => setSpeaking(false),
                    });
                  }}
                  className="rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
                >
                  0.75x Slow
                </button>
              </div>
            </div>

            <div className="my-auto space-y-4 px-2 py-6 text-center">
              <p className="text-2xl font-extrabold leading-snug text-slate-900 sm:text-3xl">
                {currentCard.sentence}
              </p>
              {currentCard.note && (
                <p className="mx-auto max-w-lg rounded-2xl bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-600 ring-1 ring-slate-200/70">
                  {currentCard.note}
                </p>
              )}
              {currentCard.tags.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                  {currentCard.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <p className="text-center text-xs font-medium text-slate-400">
              Say the sentence out loud to reinforce memory, then rate your recall below
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={goPrev}
          disabled={index === 0}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </button>

        {flipped ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleSelfGrade(false)}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800 ring-1 ring-amber-200 transition hover:bg-amber-100"
            >
              <RotateCcw className="h-4 w-4" />
              Need Practice
            </button>
            <button
              type="button"
              onClick={() => handleSelfGrade(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              Recalled It!
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setFlipped(true)}
            className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Reveal Sentence (Space)
          </button>
        )}

        <button
          type="button"
          onClick={goNext}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
