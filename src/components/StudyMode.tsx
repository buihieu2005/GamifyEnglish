import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Volume2,
  Shuffle,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Keyboard,
  Layers,
  Flame,
  Pencil,
  Send,
  Headphones,
  Mic,
  MicOff,
  Square,
} from 'lucide-react';
import type {
  Deck,
  Flashcard,
  FsrsGrade,
  FsrsMemoryState,
  RecallMode,
} from '../types';
import { SvgStage } from './SvgStage';
import { speakEnglish, stopSpeech } from '../lib/speech';
import {
  createSpeechSession,
  isSpeechRecognitionSupported,
  type SpeechAccent,
  type SpeechSessionHandle,
} from '../lib/speechRecognition';
import { buildFirstLetterHint, buildWordCountHint } from '../lib/csv';
import {
  applyReviewGrade,
  isCardLeech,
  previewReviewGrades,
} from '../lib/fsrs';
import {
  compareSentenceRecall,
  extractAudioNudgePhrase,
  type RecallDiffResult,
} from '../lib/recallDiff';

interface StudyModeProps {
  cards: Flashcard[];
  decks: Deck[];
  sessionLabel?: string;
  onExit: () => void;
  onGradeCard: (
    card: Flashcard,
    grade: FsrsGrade,
    nextFsrs: FsrsMemoryState,
    meta: { recallMode: RecallMode; accuracy: number }
  ) => Promise<void>;
  onEditCard?: (card: Flashcard) => void;
}

const GRADE_STYLES: Record<
  FsrsGrade,
  { bg: string; badge: string; ring: string }
> = {
  1: {
    bg: 'bg-rose-50 text-rose-800 hover:bg-rose-100 ring-rose-200',
    badge: 'bg-rose-100 text-rose-700',
    ring: 'ring-2 ring-rose-500 ring-offset-2',
  },
  2: {
    bg: 'bg-amber-50 text-amber-900 hover:bg-amber-100 ring-amber-200',
    badge: 'bg-amber-100 text-amber-800',
    ring: 'ring-2 ring-amber-500 ring-offset-2',
  },
  3: {
    bg: 'bg-emerald-600 text-white hover:bg-emerald-700 ring-emerald-600',
    badge: 'bg-emerald-700/70 text-emerald-50',
    ring: 'ring-2 ring-emerald-500 ring-offset-2',
  },
  4: {
    bg: 'bg-indigo-600 text-white hover:bg-indigo-700 ring-indigo-600',
    badge: 'bg-indigo-700/70 text-indigo-50',
    ring: 'ring-2 ring-indigo-500 ring-offset-2',
  },
};

export function StudyMode({
  cards,
  decks,
  sessionLabel = 'Interleaved Study Queue',
  onExit,
  onGradeCard,
  onEditCard,
}: StudyModeProps) {
  const [queue, setQueue] = useState<Flashcard[]>(cards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [recallMode, setRecallMode] = useState<RecallMode>('flip');
  const [typedInput, setTypedInput] = useState('');
  const [diffResult, setDiffResult] = useState<RecallDiffResult | null>(null);
  const [diffSource, setDiffSource] = useState<'type' | 'speak' | null>(null);

  // Microphone Speak-to-Recall state
  const speechSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const [speechAccent, setSpeechAccent] = useState<SpeechAccent>('en-US');
  const [listening, setListening] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const speechSessionRef = useRef<SpeechSessionHandle | null>(null);

  const [autoPlayAudio, setAutoPlayAudio] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [grading, setGrading] = useState(false);
  const [completed, setCompleted] = useState(false);

  const [sessionCounts, setSessionCounts] = useState<Record<FsrsGrade, number>>({
    1: 0,
    2: 0,
    3: 0,
    4: 0,
  });
  const [requeuedIds, setRequeuedIds] = useState<Set<string>>(new Set());

  const deckMap = useMemo(() => new Map(decks.map((d) => [d.id, d])), [decks]);

  const stopMicrophone = (abort = true) => {
    if (speechSessionRef.current) {
      if (abort) speechSessionRef.current.abort();
      else speechSessionRef.current.stop();
      speechSessionRef.current = null;
    }
    setListening(false);
  };

  useEffect(() => {
    return () => {
      stopMicrophone(true);
      stopSpeech();
    };
  }, []);

  useEffect(() => {
    stopMicrophone(true);
    setQueue(cards);
    setIndex(0);
    setFlipped(false);
    setHintLevel(0);
    setTypedInput('');
    setSpokenTranscript('');
    setInterimTranscript('');
    setMicError(null);
    setDiffResult(null);
    setDiffSource(null);
    setCompleted(false);
    setSessionCounts({ 1: 0, 2: 0, 3: 0, 4: 0 });
    setRequeuedIds(new Set());
  }, [cards]);

  const currentCard = queue[index];

  const gradePreviews = useMemo(() => {
    if (!currentCard) return [];
    return previewReviewGrades(currentCard.fsrs, new Date());
  }, [currentCard]);

  useEffect(() => {
    if (flipped && autoPlayAudio && currentCard && !listening) {
      speakEnglish(currentCard.sentence, {
        rate: 0.96,
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
      });
    }
    return () => stopSpeech();
  }, [flipped, autoPlayAudio, currentCard, listening]);

  const resetCardTurn = () => {
    stopMicrophone(true);
    setFlipped(false);
    setHintLevel(0);
    setTypedInput('');
    setSpokenTranscript('');
    setInterimTranscript('');
    setMicError(null);
    setDiffResult(null);
    setDiffSource(null);
  };

  const goNext = (customLength?: number) => {
    stopSpeech();
    stopMicrophone(true);
    const len = customLength ?? queue.length;
    if (index + 1 >= len) {
      setCompleted(true);
      return;
    }
    setIndex((i) => i + 1);
    resetCardTurn();
  };

  const goPrev = () => {
    stopSpeech();
    stopMicrophone(true);
    if (index > 0) {
      setIndex((i) => i - 1);
      resetCardTurn();
    }
  };

  const handleShuffle = () => {
    stopSpeech();
    stopMicrophone(true);
    const copy = [...queue];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setQueue(copy);
    setIndex(0);
    resetCardTurn();
    setCompleted(false);
  };

  const handleCycleHint = () => {
    if (!currentCard) return;
    const nextLevel = hintLevel === 3 ? 0 : ((hintLevel + 1) as 0 | 1 | 2 | 3);
    setHintLevel(nextLevel);
    if (nextLevel === 3) {
      stopMicrophone(true);
      const nudge = extractAudioNudgePhrase(currentCard.sentence);
      if (nudge) {
        speakEnglish(nudge, {
          rate: 0.9,
          onStart: () => setSpeaking(true),
          onEnd: () => setSpeaking(false),
        });
      }
    }
  };

  const evaluateTranscriptAndFlip = (transcript: string, source: 'type' | 'speak') => {
    if (!currentCard) return;
    const cleaned = transcript.trim();
    if (cleaned) {
      setDiffResult(compareSentenceRecall(cleaned, currentCard.sentence));
      setDiffSource(source);
    } else {
      setDiffResult(null);
      setDiffSource(null);
    }
    setFlipped(true);
  };

  const handleCheckTyped = (e?: FormEvent) => {
    e?.preventDefault();
    evaluateTranscriptAndFlip(typedInput, 'type');
  };

  const handleToggleMicrophone = (autoFlipOnComplete = true) => {
    if (!currentCard) return;
    if (listening) {
      stopMicrophone(false);
      return;
    }

    if (!speechSupported) {
      setMicError(
        'Voice recognition requires Chrome, Edge, or Safari. You can still practice with Type Recall or Flip mode.'
      );
      return;
    }

    setMicError(null);
    setSpokenTranscript('');
    setInterimTranscript('');

    const session = createSpeechSession({
      lang: speechAccent,
      onStart: () => setListening(true),
      onTranscript: ({ finalText, interimText }) => {
        setSpokenTranscript(finalText);
        setInterimTranscript(interimText);
      },
      onComplete: (finalTranscript) => {
        setSpokenTranscript(finalTranscript);
        setInterimTranscript('');
        if (autoFlipOnComplete) {
          evaluateTranscriptAndFlip(finalTranscript, 'speak');
        } else {
          setDiffResult(compareSentenceRecall(finalTranscript, currentCard.sentence));
          setDiffSource('speak');
        }
      },
      onError: (friendlyMessage) => {
        setMicError(friendlyMessage);
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
        speechSessionRef.current = null;
      },
    });

    if (!session) {
      setMicError('Speech recognition is unavailable in this browser.');
      return;
    }

    speechSessionRef.current = session;
    session.start();
  };

  const handleSwitchRecallMode = (mode: RecallMode) => {
    stopMicrophone(true);
    setMicError(null);
    setRecallMode(mode);
  };

  const handleGrade = async (grade: FsrsGrade) => {
    if (!currentCard || grading) return;
    setGrading(true);
    stopSpeech();
    stopMicrophone(true);
    try {
      const now = new Date();
      const nextFsrs = applyReviewGrade(currentCard.fsrs, grade, now);
      const effectiveMode: RecallMode = diffResult && diffSource ? diffSource : 'flip';
      const accuracy = diffResult ? diffResult.accuracy : -1;
      await onGradeCard(currentCard, grade, nextFsrs, {
        recallMode: effectiveMode,
        accuracy,
      });

      setSessionCounts((prev) => ({ ...prev, [grade]: prev[grade] + 1 }));

      const updatedCard: Flashcard = {
        ...currentCard,
        fsrs: nextFsrs,
        reviewCount: currentCard.reviewCount + 1,
        mastered: nextFsrs.state === 2 && nextFsrs.scheduledDays >= 1,
      };

      // Active re-testing: always refresh every queue entry for this card so Previous/Practice Again
      // never submit stale FSRS counters, and re-queue "Again" cards once at the end of the session.
      let nextQueueLength = queue.length;
      if (grade === 1 && !requeuedIds.has(currentCard.id)) {
        setRequeuedIds((prev) => new Set(prev).add(currentCard.id));
        setQueue((prev) => [
          ...prev.map((c) => (c.id === currentCard.id ? updatedCard : c)),
          updatedCard,
        ]);
        nextQueueLength = queue.length + 1;
      } else {
        setQueue((prev) =>
          prev.map((c) => (c.id === currentCard.id ? updatedCard : c))
        );
      }

      goNext(nextQueueLength);
    } finally {
      setGrading(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const inTextInput =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement;

      if (e.key === 'Escape') {
        stopSpeech();
        stopMicrophone(true);
        onExit();
        return;
      }
      if (completed || inTextInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!flipped && recallMode === 'type' && typedInput.trim()) {
          handleCheckTyped();
        } else if (!flipped && recallMode === 'speak' && (spokenTranscript || interimTranscript)) {
          stopMicrophone(true);
          evaluateTranscriptAndFlip(`${spokenTranscript} ${interimTranscript}`, 'speak');
        } else {
          stopMicrophone(true);
          setFlipped((v) => !v);
        }
      } else if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      } else if (e.key.toLowerCase() === 'h' && !flipped) {
        handleCycleHint();
      } else if (e.key.toLowerCase() === 'm') {
        if (!flipped) {
          if (recallMode !== 'speak') setRecallMode('speak');
          handleToggleMicrophone(true);
        } else {
          handleToggleMicrophone(false);
        }
      } else if (e.key.toLowerCase() === 'a' && currentCard) {
        stopMicrophone(true);
        speakEnglish(currentCard.sentence, {
          rate: 0.96,
          onStart: () => setSpeaking(true),
          onEnd: () => setSpeaking(false),
        });
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
        void handleGrade(Number(e.key) as FsrsGrade);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!currentCard) {
    return null;
  }

  const deck = deckMap.get(currentCard.deckId);
  const leech = isCardLeech(currentCard);
  const nudgePhrase = extractAudioNudgePhrase(currentCard.sentence);
  const liveCombinedSpeech = `${spokenTranscript} ${interimTranscript}`.trim();
  const progressPct = Math.round(
    ((index + (completed ? 1 : 0)) / Math.max(queue.length, 1)) * 100
  );

  if (completed) {
    const totalGraded =
      sessionCounts[1] + sessionCounts[2] + sessionCounts[3] + sessionCounts[4];
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-14 text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-100 text-emerald-600">
          <Sparkles className="h-8 w-8" />
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900">
          Spaced-Repetition Session Complete!
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          You completed {totalGraded || queue.length} review
          {(totalGraded || queue.length) === 1 ? '' : 's'}. Next due dates have
          been scheduled based on your recall strength.
        </p>

        <div className="mt-6 grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-rose-50 p-3.5 ring-1 ring-rose-200">
            <div className="text-xl font-extrabold text-rose-700">
              {sessionCounts[1]}
            </div>
            <div className="text-xs font-semibold text-rose-800">Again</div>
          </div>
          <div className="rounded-2xl bg-amber-50 p-3.5 ring-1 ring-amber-200">
            <div className="text-xl font-extrabold text-amber-700">
              {sessionCounts[2]}
            </div>
            <div className="text-xs font-semibold text-amber-800">Hard</div>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-3.5 ring-1 ring-emerald-200">
            <div className="text-xl font-extrabold text-emerald-700">
              {sessionCounts[3]}
            </div>
            <div className="text-xs font-semibold text-emerald-800">Good</div>
          </div>
          <div className="rounded-2xl bg-indigo-50 p-3.5 ring-1 ring-indigo-200">
            <div className="text-xl font-extrabold text-indigo-700">
              {sessionCounts[4]}
            </div>
            <div className="text-xs font-semibold text-indigo-800">Easy</div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              const latestById = new Map<string, Flashcard>();
              queue.forEach((c) => latestById.set(c.id, c));
              const freshQueue = cards.map((c) => latestById.get(c.id) || c);
              setQueue(freshQueue);
              setIndex(0);
              resetCardTurn();
              setCompleted(false);
              setSessionCounts({ 1: 0, 2: 0, 3: 0, 4: 0 });
              setRequeuedIds(new Set());
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <RotateCcw className="h-4 w-4" />
            Practice Again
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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              stopMicrophone(true);
              onExit();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-200/70 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Exit
          </button>
          <span className="hidden text-xs font-bold uppercase tracking-wider text-slate-400 md:inline">
            {sessionLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
          {/* 3-Way Recall Mode Switch: Flip | Type | Speak */}
          <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5">
            <button
              type="button"
              onClick={() => handleSwitchRecallMode('flip')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                recallMode === 'flip'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Flip
            </button>
            <button
              type="button"
              onClick={() => handleSwitchRecallMode('type')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                recallMode === 'type'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Keyboard className="h-3.5 w-3.5" />
              Type
            </button>
            <button
              type="button"
              onClick={() => handleSwitchRecallMode('speak')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                recallMode === 'speak'
                  ? 'bg-white text-rose-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Mic className="h-3.5 w-3.5" />
              Speak
            </button>
          </div>

          <span className="px-1">
            {index + 1} / {queue.length}
          </span>

          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Shuffle
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200">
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
      <div className="mb-5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-indigo-600 transition-all duration-300"
          style={{ width: `${Math.max(progressPct, 6)}%` }}
        />
      </div>

      {/* Leech Coaching Banner */}
      {leech && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 ring-1 ring-amber-200">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Leech card ({currentCard.fsrs.lapses} lapses):</strong> Hard
              to stick? Try linking a more vivid illustration or a memorable note.
            </span>
          </div>
          {onEditCard && (
            <button
              type="button"
              onClick={() => onEditCard(currentCard)}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 font-semibold text-white transition hover:bg-amber-700"
            >
              <Pencil className="h-3 w-3" />
              Strengthen Card
            </button>
          )}
        </div>
      )}

      {/* 3D Flip Flashcard Stage */}
      <div className="perspective-1200 w-full">
        <div
          onClick={() => {
            if (recallMode === 'flip' || flipped) {
              stopMicrophone(true);
              setFlipped((v) => !v);
            }
          }}
          className={`preserve-3d grid w-full transition-transform duration-500 ${
            recallMode === 'flip' || flipped ? 'cursor-pointer' : ''
          } ${flipped ? 'rotate-y-180' : ''}`}
        >
          {/* FRONT: Pure Vector Visual + 3-Level Hint Ladder + Optional Type / Speak Recall */}
          <div className="backface-hidden col-start-1 row-start-1 flex min-h-[420px] flex-col justify-between rounded-3xl bg-white p-6 shadow-card ring-1 ring-slate-200/80 sm:p-8">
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
              <div className="flex items-center gap-2">
                {requeuedIds.has(currentCard.id) && (
                  <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600">
                    Re-testing
                  </span>
                )}
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  {recallMode === 'speak'
                    ? 'Speak Recall'
                    : recallMode === 'type'
                      ? 'Type Recall'
                      : 'Visual Recall'}
                </span>
              </div>
            </div>

            <div className="my-4 flex flex-1 items-center justify-center">
              <SvgStage
                svg={currentCard.vectorSvg}
                className="h-48 w-full max-w-md rounded-2xl sm:h-56"
                emptyLabel="No visual attached yet — flip to practice"
              />
            </div>

            {/* 3-Level Progressive Hint Ladder */}
            <div className="space-y-3">
              {hintLevel === 1 && (
                <div className="rounded-2xl bg-amber-50 px-4 py-2.5 text-center font-mono text-sm font-semibold tracking-wide text-amber-900 ring-1 ring-amber-200">
                  <span className="mb-0.5 block font-sans text-[10px] font-bold uppercase tracking-wider text-amber-600">
                    Hint 1 · Sentence Structure
                  </span>
                  {buildWordCountHint(currentCard.sentence)}
                </div>
              )}

              {hintLevel === 2 && (
                <div className="rounded-2xl bg-amber-50 px-4 py-2.5 text-center font-mono text-sm font-semibold tracking-wide text-amber-900 ring-1 ring-amber-200">
                  <span className="mb-0.5 block font-sans text-[10px] font-bold uppercase tracking-wider text-amber-600">
                    Hint 2 · First-Letter Cues
                  </span>
                  {buildFirstLetterHint(currentCard.sentence)}
                </div>
              )}

              {hintLevel === 3 && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-indigo-50 px-4 py-3 text-sm text-indigo-900 ring-1 ring-indigo-200"
                >
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                      Hint 3 · Opening Chunk &amp; Audio Nudge
                    </span>
                    <span className="font-bold">&ldquo;{nudgePhrase} ...&rdquo;</span>
                    {currentCard.tags[0] && (
                      <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-indigo-700">
                        #{currentCard.tags[0]}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglish(nudgePhrase, {
                        rate: 0.9,
                        onStart: () => setSpeaking(true),
                        onEnd: () => setSpeaking(false),
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    Replay Nudge
                  </button>
                </div>
              )}

              {/* Optional Type-to-Recall Form */}
              {recallMode === 'type' && (
                <form
                  onSubmit={handleCheckTyped}
                  onClick={(e) => e.stopPropagation()}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={typedInput}
                    onChange={(e) => setTypedInput(e.target.value)}
                    placeholder="Type the English sentence from memory and press Enter..."
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                  >
                    <Send className="h-4 w-4" />
                    Check
                  </button>
                </form>
              )}

              {/* Microphone Speak-to-Recall Panel */}
              {recallMode === 'speak' && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleMicrophone(true)}
                        className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition ${
                          listening
                            ? 'bg-rose-600 ring-4 ring-rose-200 hover:bg-rose-700'
                            : 'bg-indigo-600 hover:bg-indigo-700'
                        }`}
                      >
                        {listening ? (
                          <>
                            <Square className="h-3.5 w-3.5 fill-current" />
                            Stop &amp; Check (M)
                          </>
                        ) : (
                          <>
                            <Mic className="h-4 w-4" />
                            Tap to Speak (M)
                          </>
                        )}
                      </button>

                      {/* Accent Selector */}
                      <div className="inline-flex rounded-lg bg-white p-0.5 text-[11px] font-bold shadow-sm ring-1 ring-slate-200">
                        <button
                          type="button"
                          onClick={() => setSpeechAccent('en-US')}
                          className={`rounded-md px-2 py-1 transition ${
                            speechAccent === 'en-US'
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          US
                        </button>
                        <button
                          type="button"
                          onClick={() => setSpeechAccent('en-GB')}
                          className={`rounded-md px-2 py-1 transition ${
                            speechAccent === 'en-GB'
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          UK
                        </button>
                      </div>
                    </div>

                    {liveCombinedSpeech && !listening && (
                      <button
                        type="button"
                        onClick={() => evaluateTranscriptAndFlip(liveCombinedSpeech, 'speak')}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Check Result
                      </button>
                    )}
                  </div>

                  {/* Live Transcript Preview */}
                  <div className="min-h-[44px] rounded-xl bg-white px-3.5 py-2.5 text-sm ring-1 ring-slate-200/80">
                    {listening && !liveCombinedSpeech ? (
                      <span className="inline-flex items-center gap-2 font-medium text-rose-600">
                        <span className="h-2 w-2 animate-ping rounded-full bg-rose-500" />
                        Listening... say the English sentence aloud
                      </span>
                    ) : liveCombinedSpeech ? (
                      <p className="font-semibold text-slate-900">
                        {spokenTranscript}{' '}
                        {interimTranscript && (
                          <span className="font-normal text-slate-400">
                            {interimTranscript}
                          </span>
                        )}
                      </p>
                    ) : (
                      <span className="text-xs text-slate-400">
                        {speechSupported
                          ? 'Look at the illustration, press M (or tap the mic), and speak the full English sentence.'
                          : 'Speech recognition is not supported in this browser. Switch to Type or Flip mode.'}
                      </span>
                    )}
                  </div>

                  {micError && (
                    <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                      <MicOff className="h-4 w-4 shrink-0" />
                      <span>{micError}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCycleHint();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 font-semibold text-amber-700 transition hover:bg-amber-100"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {hintLevel === 0
                    ? 'Hint 1: Word Blanks (H)'
                    : hintLevel === 1
                      ? 'Hint 2: First Letters (H)'
                      : hintLevel === 2
                        ? 'Hint 3: Audio Nudge (H)'
                        : 'Hide Hints (H)'}
                </button>
                <span className="font-medium">
                  {recallMode === 'speak'
                    ? 'Press M to speak aloud, or Space to reveal'
                    : recallMode === 'type'
                      ? 'Type your recall above, or click Reveal below'
                      : 'Click card or press Space to reveal'}
                </span>
              </div>
            </div>
          </div>

          {/* BACK: English Sentence + Word-by-Word Spoken/Typed Diff + Audio Shadowing */}
          <div className="backface-hidden rotate-y-180 col-start-1 row-start-1 flex min-h-[420px] flex-col justify-between rounded-3xl bg-white p-6 shadow-card ring-1 ring-indigo-200/90 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                English Sentence
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {speechSupported && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleMicrophone(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      listening
                        ? 'bg-rose-600 text-white'
                        : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                    }`}
                  >
                    <Mic className="h-3.5 w-3.5" />
                    {listening ? 'Listening...' : 'Shadow & Re-Speak (M)'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    stopMicrophone(true);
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
                    stopMicrophone(true);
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

            <div className="my-auto space-y-4 px-1 py-5 text-center">
              <p className="text-2xl font-extrabold leading-snug text-slate-900 sm:text-3xl">
                {currentCard.sentence}
              </p>

              {/* Word-by-Word Spoken or Typed Recall Diff Result */}
              {diffResult && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="mx-auto max-w-xl rounded-2xl bg-slate-50 p-4 text-left ring-1 ring-slate-200"
                >
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5 text-slate-700">
                      {diffSource === 'speak' ? (
                        <Mic className="h-3.5 w-3.5 text-rose-500" />
                      ) : (
                        <Keyboard className="h-3.5 w-3.5 text-indigo-500" />
                      )}
                      {diffSource === 'speak' ? 'Spoken Recall · ' : 'Typed Recall · '}
                      {diffResult.summaryLabel}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 ${
                        diffResult.accuracy >= 85
                          ? 'bg-emerald-100 text-emerald-800'
                          : diffResult.accuracy >= 55
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {diffResult.accuracy}% match
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-sm font-semibold">
                    {diffResult.tokens.map((tok, i) => {
                      if (tok.kind === 'exact') {
                        return (
                          <span
                            key={`t-${i}`}
                            className="rounded-lg bg-emerald-100 px-2 py-0.5 text-emerald-900"
                          >
                            {tok.targetWord}
                          </span>
                        );
                      }
                      if (tok.kind === 'typo') {
                        return (
                          <span
                            key={`t-${i}`}
                            className="rounded-lg bg-amber-100 px-2 py-0.5 text-amber-900"
                            title={`Heard/typed "${tok.typedWord}"`}
                          >
                            <span className="line-through opacity-60">
                              {tok.typedWord}
                            </span>{' '}
                            {tok.targetWord}
                          </span>
                        );
                      }
                      if (tok.kind === 'missing') {
                        return (
                          <span
                            key={`t-${i}`}
                            className="rounded-lg bg-rose-100 px-2 py-0.5 text-rose-800"
                            title="Missing word"
                          >
                            {tok.targetWord}
                          </span>
                        );
                      }
                      return (
                        <span
                          key={`t-${i}`}
                          className="rounded-lg bg-slate-200 px-2 py-0.5 text-slate-500 line-through"
                          title="Extra word"
                        >
                          {tok.typedWord}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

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
              Rate your recall with keys 1–4 to schedule the optimal next review
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Controls: FSRS 4-Grade Rating Bar or Navigation */}
      <div className="mt-6 space-y-3">
        {flipped ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {gradePreviews.map((item) => {
              const style = GRADE_STYLES[item.grade];
              const isSuggested = diffResult?.suggestedGrade === item.grade;
              return (
                <button
                  key={item.grade}
                  type="button"
                  disabled={grading}
                  onClick={() => void handleGrade(item.grade)}
                  className={`relative flex flex-col items-center justify-center rounded-2xl px-3 py-3 text-center ring-1 transition disabled:opacity-60 ${style.bg} ${
                    isSuggested ? style.ring : ''
                  }`}
                >
                  {isSuggested && (
                    <span className="absolute -top-2.5 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                      Suggested
                    </span>
                  )}
                  <div className="flex items-center gap-1.5 text-sm font-extrabold">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${style.badge}`}
                    >
                      {item.shortcut}
                    </span>
                    {item.label}
                  </div>
                  <span className="mt-0.5 text-xs font-semibold opacity-80">
                    {item.intervalLabel}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={goPrev}
              disabled={index === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>

            <button
              type="button"
              onClick={() => {
                if (recallMode === 'type' && typedInput.trim()) {
                  handleCheckTyped();
                } else if (recallMode === 'speak' && liveCombinedSpeech) {
                  stopMicrophone(true);
                  evaluateTranscriptAndFlip(liveCombinedSpeech, 'speak');
                } else {
                  stopMicrophone(true);
                  setFlipped(true);
                }
              }}
              className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              {recallMode === 'type' && typedInput.trim()
                ? 'Check & Reveal'
                : recallMode === 'speak' && liveCombinedSpeech
                  ? 'Check Speech & Reveal'
                  : 'Reveal Sentence (Space)'}
            </button>

            <button
              type="button"
              onClick={() => goNext()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
            >
              Skip
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
