import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  BookOpen,
  Plus,
  Upload,
  Search,
  Volume2,
  Pencil,
  Trash2,
  Sparkles,
  FolderPlus,
  Layers,
  CheckCircle2,
  ImageOff,
  LogOut,
  ExternalLink,
  AlertCircle,
  Play,
  Tag,
  Clock,
  Flame,
  Wand2,
  Loader2,
  BarChart3,
  Download,
} from 'lucide-react';
import type {
  BulkDraftRow,
  Deck,
  Flashcard,
  FsrsGrade,
  FsrsMemoryState,
  RecallMode,
  ReviewLogEntry,
  SmartFilter,
  VectorSource,
} from './types';
import {
  auth,
  db,
  getStandaloneBrowserUrl,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import { normalizeTags } from './lib/csv';
import { speakEnglish } from './lib/speech';
import { sanitizeSvg } from './lib/svg';
import { fetchAiStatus, generateAiVector } from './lib/aiVector';
import { computeAnalytics, formatLocalDayKey } from './lib/analytics';
import type { ParsedBackupResult } from './lib/exportImport';
import {
  buildInterleavedQueue,
  createInitialFsrsState,
  formatDueBadge,
  hydrateFsrsFromFirestore,
  isCardDue,
  isCardLeech,
  serializeFsrsForFirestore,
} from './lib/fsrs';
import {
  buildPreviewShowcase,
  getPresetSvg,
  STARTER_SEED_CARDS,
  STARTER_SEED_DECKS,
} from './data/starterVectors';
import { SvgStage } from './components/SvgStage';
import { DeckModal } from './components/DeckModal';
import { CardEditorModal } from './components/CardEditorModal';
import { BulkImportModal } from './components/BulkImportModal';
import { StudyMode } from './components/StudyMode';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { ExportImportModal } from './components/ExportImportModal';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [decks, setDecks] = useState<Deck[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [reviewLogs, setReviewLogs] = useState<ReviewLogEntry[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  const [activeView, setActiveView] = useState<'library' | 'analytics'>('library');
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [smartFilter, setSmartFilter] = useState<SmartFilter>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [studySession, setStudySession] = useState<{
    cards: Flashcard[];
    label: string;
  } | null>(null);
  const [showDeckModal, setShowDeckModal] = useState(false);
  const [editingDeck, setEditingDeck] = useState<Deck | null>(null);
  const [showCardModal, setShowCardModal] = useState(false);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  const [serverGeminiConfigured, setServerGeminiConfigured] = useState(false);
  const [sessionGeminiKey, setSessionGeminiKey] = useState('');
  const [batchGenerating, setBatchGenerating] = useState<{
    done: number;
    total: number;
  } | null>(null);

  const [seedingStarter, setSeedingStarter] = useState(false);
  const [banner, setBanner] = useState<{
    type: 'info' | 'error';
    message: string;
    showStandaloneLink?: boolean;
  } | null>(null);

  const [previewCards, setPreviewCards] = useState<Flashcard[]>(
    () => buildPreviewShowcase().cards
  );
  const [previewLogs, setPreviewLogs] = useState<ReviewLogEntry[]>([]);
  const previewDecks = useMemo(() => buildPreviewShowcase().decks, []);

  useEffect(() => {
    void fetchAiStatus().then((status) => {
      setServerGeminiConfigured(status.serverGeminiConfigured);
    });
  }, []);

  useEffect(() => {
    let unsubDecks: Unsubscribe | null = null;
    let unsubCards: Unsubscribe | null = null;
    let unsubLogs: Unsubscribe | null = null;

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubDecks?.();
      unsubCards?.();
      unsubLogs?.();
      unsubDecks = null;
      unsubCards = null;
      unsubLogs = null;

      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        setDecks([]);
        setCards([]);
        setReviewLogs([]);
        setDataLoading(false);
        return;
      }

      setDataLoading(true);
      const decksQuery = query(
        collection(db, 'decks'),
        where('ownerId', '==', currentUser.uid)
      );
      const cardsQuery = query(
        collection(db, 'cards'),
        where('ownerId', '==', currentUser.uid)
      );
      const logsQuery = query(
        collection(db, 'reviewLogs'),
        where('ownerId', '==', currentUser.uid)
      );

      unsubDecks = onSnapshot(
        decksQuery,
        (snap) => {
          const loaded: Deck[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                ownerId: String(data.ownerId || ''),
                name: String(data.name || ''),
                description: String(data.description || ''),
                color: String(data.color || '#4F46E5'),
                createdAt: data.createdAt?.toDate?.() || null,
                updatedAt: data.updatedAt?.toDate?.() || null,
              };
            })
            .sort((a, b) => a.name.localeCompare(b.name));
          setDecks(loaded);
          setDataLoading(false);
        },
        (err) => {
          setDataLoading(false);
          setBanner({
            type: 'error',
            message: 'Could not sync decks. Please check your connection.',
          });
          handleFirestoreError(err, OperationType.LIST, 'decks');
        }
      );

      unsubCards = onSnapshot(
        cardsQuery,
        (snap) => {
          const loaded: Flashcard[] = snap.docs
            .map((d) => {
              const data = d.data();
              const createdAt: Date | null = data.createdAt?.toDate?.() || null;
              return {
                id: d.id,
                ownerId: String(data.ownerId || ''),
                deckId: String(data.deckId || ''),
                sentence: String(data.sentence || ''),
                note: String(data.note || ''),
                tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
                vectorSvg: String(data.vectorSvg || ''),
                vectorSource: (data.vectorSource || 'none') as VectorSource,
                visualPrompt: String(data.visualPrompt || ''),
                reviewCount: Number(data.reviewCount || 0),
                mastered: Boolean(data.mastered),
                fsrs: hydrateFsrsFromFirestore(data.fsrs, createdAt),
                createdAt,
                updatedAt: data.updatedAt?.toDate?.() || null,
              };
            })
            .sort(
              (a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)
            );
          setCards(loaded);
        },
        (err) => {
          setBanner({ type: 'error', message: 'Could not sync flashcards.' });
          handleFirestoreError(err, OperationType.LIST, 'cards');
        }
      );

      unsubLogs = onSnapshot(
        logsQuery,
        (snap) => {
          const loaded: ReviewLogEntry[] = snap.docs.map((d) => {
            const data = d.data();
            const gradeNum = Number(data.grade || 3);
            const grade: FsrsGrade =
              gradeNum === 1 || gradeNum === 2 || gradeNum === 3 || gradeNum === 4
                ? gradeNum
                : 3;
            return {
              id: d.id,
              ownerId: String(data.ownerId || ''),
              cardId: String(data.cardId || ''),
              deckId: String(data.deckId || ''),
              grade,
              dayKey: String(data.dayKey || ''),
              recallMode:
                data.recallMode === 'speak'
                  ? 'speak'
                  : data.recallMode === 'type'
                    ? 'type'
                    : 'flip',
              accuracy: Number(data.accuracy ?? -1),
              createdAt: data.createdAt?.toDate?.() || null,
            };
          });
          setReviewLogs(loaded);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'reviewLogs');
        }
      );
    });

    return () => {
      unsubDecks?.();
      unsubCards?.();
      unsubLogs?.();
      unsubAuth();
    };
  }, []);

  const isPreviewMode = authReady && !user;
  const activeDecks = isPreviewMode ? previewDecks : decks;
  const activeCards = isPreviewMode ? previewCards : cards;
  const activeLogs = isPreviewMode ? previewLogs : reviewLogs;

  const ensureAuthenticatedUser = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    const outcome = await signInWithGoogle();
    if (outcome.user) {
      setBanner(null);
      return outcome.user;
    }
    if (outcome.errorMessage) {
      setBanner({
        type: 'error',
        message: outcome.errorMessage,
        showStandaloneLink: outcome.needsStandaloneBrowser,
      });
    }
    return null;
  };

  const ensureAtLeastOneDeck = async (uid: string): Promise<string> => {
    if (decks.length > 0) return decks[0].id;
    try {
      const ref = await addDoc(collection(db, 'decks'), {
        ownerId: uid,
        name: 'My English Sentences',
        description: 'Personal visual flashcard deck',
        color: '#4F46E5',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'decks');
    }
  };

  const handleLoadStarterPack = async () => {
    const activeUser = await ensureAuthenticatedUser();
    if (!activeUser) return;

    setSeedingStarter(true);
    setBanner(null);
    try {
      const batch = writeBatch(db);
      const keyToDeckId = new Map<string, string>();
      const initialFsrs = serializeFsrsForFirestore(createInitialFsrsState());

      for (const seedDeck of STARTER_SEED_DECKS) {
        const deckRef = doc(collection(db, 'decks'));
        keyToDeckId.set(seedDeck.key, deckRef.id);
        batch.set(deckRef, {
          ownerId: activeUser.uid,
          name: seedDeck.name,
          description: seedDeck.description,
          color: seedDeck.color,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const seedCard of STARTER_SEED_CARDS) {
        const cardRef = doc(collection(db, 'cards'));
        batch.set(cardRef, {
          ownerId: activeUser.uid,
          deckId: keyToDeckId.get(seedCard.deckKey) || '',
          sentence: seedCard.sentence,
          note: seedCard.note,
          tags: seedCard.tags,
          vectorSvg: getPresetSvg(seedCard.presetId),
          vectorSource: 'gallery',
          visualPrompt: '',
          reviewCount: 0,
          mastered: false,
          fsrs: initialFsrs,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setSelectedDeckId(null);
      setBanner({
        type: 'info',
        message:
          'Added 3 starter decks and 6 illustrated English flashcards to your library!',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'decks/cards');
    } finally {
      setSeedingStarter(false);
    }
  };

  const handleSaveDeck = async (payload: {
    name: string;
    description: string;
    color: string;
  }) => {
    const activeUser = await ensureAuthenticatedUser();
    if (!activeUser) throw new Error('Sign in with Google to save decks.');

    try {
      if (editingDeck && !editingDeck.id.startsWith('preview-')) {
        await updateDoc(doc(db, 'decks', editingDeck.id), {
          name: payload.name,
          description: payload.description,
          color: payload.color,
          updatedAt: serverTimestamp(),
        });
      } else {
        const created = await addDoc(collection(db, 'decks'), {
          ownerId: activeUser.uid,
          name: payload.name,
          description: payload.description,
          color: payload.color,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSelectedDeckId(created.id);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'decks');
    }
  };

  const handleDeleteDeck = async (deck: Deck) => {
    if (deck.id.startsWith('preview-')) return;
    const activeUser = await ensureAuthenticatedUser();
    if (!activeUser) return;

    const deckCards = cards.filter((c) => c.deckId === deck.id);
    const confirmed = window.confirm(
      `Delete deck "${deck.name}" and its ${deckCards.length} card${deckCards.length === 1 ? '' : 's'}?`
    );
    if (!confirmed) return;

    try {
      const batch = writeBatch(db);
      deckCards.forEach((c) => batch.delete(doc(db, 'cards', c.id)));
      batch.delete(doc(db, 'decks', deck.id));
      await batch.commit();
      if (selectedDeckId === deck.id) setSelectedDeckId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `decks/${deck.id}`);
    }
  };

  const handleSaveCard = async (payload: {
    deckId: string;
    sentence: string;
    note: string;
    tags: string[];
    vectorSvg: string;
    vectorSource: VectorSource;
    visualPrompt: string;
  }) => {
    const activeUser = await ensureAuthenticatedUser();
    if (!activeUser) throw new Error('Sign in with Google to save flashcards.');

    const resolvedDeckId = decks.some((d) => d.id === payload.deckId)
      ? payload.deckId
      : await ensureAtLeastOneDeck(activeUser.uid);

    try {
      if (editingCard && !editingCard.id.startsWith('preview-')) {
        await updateDoc(doc(db, 'cards', editingCard.id), {
          deckId: resolvedDeckId,
          sentence: payload.sentence,
          note: payload.note,
          tags: payload.tags,
          vectorSvg: payload.vectorSvg,
          vectorSource: payload.vectorSource,
          visualPrompt: payload.visualPrompt,
          fsrs: serializeFsrsForFirestore(editingCard.fsrs),
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'cards'), {
          ownerId: activeUser.uid,
          deckId: resolvedDeckId,
          sentence: payload.sentence,
          note: payload.note,
          tags: payload.tags,
          vectorSvg: payload.vectorSvg,
          vectorSource: payload.vectorSource,
          visualPrompt: payload.visualPrompt,
          reviewCount: 0,
          mastered: false,
          fsrs: serializeFsrsForFirestore(createInitialFsrsState()),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'cards');
    }
  };

  const handleDeleteCard = async (card: Flashcard) => {
    if (card.id.startsWith('preview-')) return;
    const activeUser = await ensureAuthenticatedUser();
    if (!activeUser) return;

    try {
      await deleteDoc(doc(db, 'cards', card.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cards/${card.id}`);
    }
  };

  const handleBulkImport = async (payload: {
    deckId: string;
    defaultTags: string[];
    rows: BulkDraftRow[];
  }) => {
    const activeUser = await ensureAuthenticatedUser();
    if (!activeUser) throw new Error('Sign in with Google to import flashcards.');

    const resolvedDeckId = decks.some((d) => d.id === payload.deckId)
      ? payload.deckId
      : await ensureAtLeastOneDeck(activeUser.uid);

    try {
      const initialFsrs = serializeFsrsForFirestore(createInitialFsrsState());
      const CHUNK = 400;
      for (let start = 0; start < payload.rows.length; start += CHUNK) {
        const batch = writeBatch(db);
        const slice = payload.rows.slice(start, start + CHUNK);
        for (const row of slice) {
          const ref = doc(collection(db, 'cards'));
          const mergedTags = normalizeTags([...payload.defaultTags, ...row.tags]);
          batch.set(ref, {
            ownerId: activeUser.uid,
            deckId: resolvedDeckId,
            sentence: row.sentence.slice(0, 300),
            note: row.note.slice(0, 400),
            tags: mergedTags,
            vectorSvg: '',
            vectorSource: 'none',
            visualPrompt: '',
            reviewCount: 0,
            mastered: false,
            fsrs: initialFsrs,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      setActiveView('library');
      setSmartFilter('missing-visual');
      setSelectedDeckId(null);
      setBanner({
        type: 'info',
        message: `Imported ${payload.rows.length} sentence${payload.rows.length === 1 ? '' : 's'}! Click "Generate Missing Visuals" below to illustrate them automatically.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cards');
    }
  };

  const handleRestoreBackup = async (parsed: ParsedBackupResult) => {
    const activeUser = await ensureAuthenticatedUser();
    if (!activeUser) throw new Error('Sign in with Google to restore a backup.');

    try {
      const deckIdByName = new Map<string, string>();
      decks.forEach((d) => deckIdByName.set(d.name.trim().toLowerCase(), d.id));

      // Create any decks missing from the user's account first (chunked <= 400)
      const missingDecks = parsed.decks.filter(
        (d) => !deckIdByName.has(d.name.trim().toLowerCase())
      );
      const DECK_CHUNK = 400;
      for (let start = 0; start < missingDecks.length; start += DECK_CHUNK) {
        const deckBatch = writeBatch(db);
        for (const d of missingDecks.slice(start, start + DECK_CHUNK)) {
          const ref = doc(collection(db, 'decks'));
          deckIdByName.set(d.name.trim().toLowerCase(), ref.id);
          deckBatch.set(ref, {
            ownerId: activeUser.uid,
            name: d.name.slice(0, 80),
            description: d.description.slice(0, 240),
            color: d.color,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await deckBatch.commit();
      }

      // Write cards in safe chunks (<= 400 cards AND <= 10 distinct decks per batch)
      const initialFsrs = serializeFsrsForFirestore(createInitialFsrsState());
      let cardBatch = writeBatch(db);
      let opsInBatch = 0;
      const decksInBatch = new Set<string>();

      for (const card of parsed.cards) {
        const targetDeckId =
          deckIdByName.get(card.deckName.trim().toLowerCase()) ||
          Array.from(deckIdByName.values())[0];

        const wouldExceedDecks =
          !decksInBatch.has(targetDeckId) && decksInBatch.size >= 10;
        if (opsInBatch >= 400 || wouldExceedDecks) {
          await cardBatch.commit();
          cardBatch = writeBatch(db);
          opsInBatch = 0;
          decksInBatch.clear();
        }

        const ref = doc(collection(db, 'cards'));
        cardBatch.set(ref, {
          ownerId: activeUser.uid,
          deckId: targetDeckId,
          sentence: card.sentence,
          note: card.note,
          tags: card.tags,
          vectorSvg: card.vectorSvg,
          vectorSource: card.vectorSource,
          visualPrompt: card.visualPrompt,
          reviewCount: 0,
          mastered: false,
          fsrs: initialFsrs,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        opsInBatch += 1;
        decksInBatch.add(targetDeckId);
      }

      if (opsInBatch > 0) {
        await cardBatch.commit();
      }

      setActiveView('library');
      setBanner({
        type: 'info',
        message: `Restored ${parsed.cards.length} flashcard${parsed.cards.length === 1 ? '' : 's'} from backup!`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'decks/cards');
    }
  };

  const handleBatchGenerateMissing = async () => {
    const activeUser = await ensureAuthenticatedUser();
    if (!activeUser) return;

    const missing = cards.filter((c) => !c.vectorSvg.trim());
    if (missing.length === 0) return;

    setBatchGenerating({ done: 0, total: missing.length });
    setBanner(null);

    let succeeded = 0;
    try {
      for (let i = 0; i < missing.length; i += 1) {
        const card = missing[i];
        const generated = await generateAiVector({
          sentence: card.sentence,
          style: 'flat-editorial',
          existingNote: card.note,
          variation: i,
          sessionGeminiKey,
        });
        const clean = sanitizeSvg(generated.svg);
        if (clean.svg) {
          const mergedTags = normalizeTags([...card.tags, ...generated.suggestedTags]);
          await updateDoc(doc(db, 'cards', card.id), {
            vectorSvg: clean.svg,
            vectorSource: 'ai',
            visualPrompt: generated.visualPrompt.slice(0, 500),
            tags: mergedTags,
            note: card.note || generated.suggestedNote.slice(0, 400),
            fsrs: serializeFsrsForFirestore(card.fsrs),
            updatedAt: serverTimestamp(),
          });
          succeeded += 1;
        }
        setBatchGenerating({ done: i + 1, total: missing.length });
      }
      setBanner({
        type: 'info',
        message: `Generated vector illustrations for ${succeeded} of ${missing.length} flashcard${missing.length === 1 ? '' : 's'}!`,
      });
      if (smartFilter === 'missing-visual') {
        setSmartFilter('all');
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Batch vector generation encountered an error.',
      });
    } finally {
      setBatchGenerating(null);
    }
  };

  const handleGradeCard = async (
    card: Flashcard,
    grade: FsrsGrade,
    nextFsrs: FsrsMemoryState,
    meta: { recallMode: RecallMode; accuracy: number }
  ) => {
    const graduated = nextFsrs.state === 2 && nextFsrs.scheduledDays >= 1;
    const dayKey = formatLocalDayKey(new Date());

    if (!auth.currentUser || card.id.startsWith('preview-')) {
      setPreviewCards((prev) =>
        prev.map((c) =>
          c.id === card.id
            ? {
                ...c,
                fsrs: nextFsrs,
                reviewCount: c.reviewCount + 1,
                mastered: graduated,
              }
            : c
        )
      );
      setPreviewLogs((prev) => [
        ...prev,
        {
          id: `preview-log-${Date.now()}-${Math.random()}`,
          ownerId: '',
          cardId: card.id,
          deckId: card.deckId,
          grade,
          dayKey,
          recallMode: meta.recallMode,
          accuracy: meta.accuracy,
          createdAt: new Date(),
        },
      ]);
      return;
    }

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'cards', card.id), {
        reviewCount: increment(1),
        mastered: graduated,
        fsrs: serializeFsrsForFirestore(nextFsrs),
        visualPrompt: card.visualPrompt || '',
        updatedAt: serverTimestamp(),
      });
      const logRef = doc(collection(db, 'reviewLogs'));
      const scoredMode = meta.recallMode === 'type' || meta.recallMode === 'speak';
      batch.set(logRef, {
        ownerId: auth.currentUser.uid,
        cardId: card.id,
        deckId: card.deckId,
        grade,
        dayKey,
        recallMode: meta.recallMode,
        accuracy: scoredMode
          ? Math.max(0, Math.min(100, Math.round(meta.accuracy)))
          : -1,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `cards/${card.id}`);
    }
  };

  const deckMap = useMemo(
    () => new Map(activeDecks.map((d) => [d.id, d])),
    [activeDecks]
  );

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    activeCards.forEach((c) => {
      c.tags.forEach((t) => counts.set(t, (counts.get(t) || 0) + 1));
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [activeCards]);

  const dueCards = useMemo(() => {
    const now = new Date();
    return buildInterleavedQueue(
      activeCards.filter((c) => isCardDue(c, now)),
      now
    );
  }, [activeCards]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = new Date();
    return activeCards.filter((card) => {
      if (selectedDeckId && card.deckId !== selectedDeckId) return false;
      if (smartFilter === 'due' && !isCardDue(card, now)) return false;
      if (smartFilter === 'practice' && card.mastered) return false;
      if (smartFilter === 'mastered' && !card.mastered) return false;
      if (smartFilter === 'leeches' && !isCardLeech(card)) return false;
      if (smartFilter === 'missing-visual' && card.vectorSvg.trim().length > 0)
        return false;
      if (selectedTag && !card.tags.includes(selectedTag)) return false;
      if (q) {
        const hay = `${card.sentence} ${card.note} ${card.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeCards, selectedDeckId, smartFilter, selectedTag, searchQuery]);

  const stats = useMemo(() => {
    const now = new Date();
    const total = activeCards.length;
    const due = activeCards.filter((c) => isCardDue(c, now)).length;
    const mastered = activeCards.filter((c) => c.mastered).length;
    const leeches = activeCards.filter((c) => isCardLeech(c)).length;
    const missingVisual = activeCards.filter((c) => !c.vectorSvg.trim()).length;
    return { total, due, mastered, practice: total - mastered, leeches, missingVisual };
  }, [activeCards]);

  const analytics = useMemo(
    () => computeAnalytics(activeDecks, activeCards, activeLogs),
    [activeDecks, activeCards, activeLogs]
  );

  const openNewCardModal = () => {
    setEditingCard(null);
    setShowCardModal(true);
  };

  const startDueStudy = () => {
    if (dueCards.length === 0) return;
    setStudySession({
      cards: dueCards,
      label: 'Due Today · Interleaved Queue',
    });
  };

  const startDeckStudy = (deckId: string) => {
    const deckCards = activeCards.filter((c) => c.deckId === deckId);
    if (deckCards.length === 0) return;
    const deckName = deckMap.get(deckId)?.name || 'Deck';
    setStudySession({
      cards: buildInterleavedQueue(deckCards, new Date()),
      label: `Deck: ${deckName}`,
    });
  };

  const startFilteredStudy = () => {
    if (filteredCards.length === 0) return;
    const activeDeckName = selectedDeckId ? deckMap.get(selectedDeckId)?.name : null;
    setStudySession({
      cards: buildInterleavedQueue(filteredCards, new Date()),
      label: activeDeckName ? `Deck: ${activeDeckName}` : 'Filtered Study Queue',
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                  GamifyEnglish
                </h1>
                <p className="text-xs font-medium text-slate-500">
                  Visual Sentence Flashcards
                </p>
              </div>
            </div>

            {!studySession && (
              <nav className="hidden rounded-xl bg-slate-100 p-1 sm:inline-flex">
                <button
                  type="button"
                  onClick={() => setActiveView('library')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    activeView === 'library'
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Library
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('analytics')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    activeView === 'analytics'
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Analytics
                </button>
              </nav>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Streak Flame Pill */}
            {!studySession && (
              <button
                type="button"
                onClick={() => setActiveView('analytics')}
                title="View study streak & mastery analytics"
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-extrabold transition ${
                  analytics.currentStreak > 0
                    ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200/70'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                {analytics.currentStreak}d
              </button>
            )}

            {!studySession && dueCards.length > 0 && (
              <button
                type="button"
                onClick={startDueStudy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Play className="h-4 w-4 fill-current" />
                Study Due ({dueCards.length})
              </button>
            )}

            {!studySession &&
              activeView === 'library' &&
              filteredCards.length > 0 &&
              (selectedDeckId || selectedTag || smartFilter !== 'all' || dueCards.length === 0) && (
                <button
                  type="button"
                  onClick={startFilteredStudy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 ring-1 ring-indigo-200 transition hover:bg-indigo-100"
                >
                  <Sparkles className="h-4 w-4" />
                  Practice View ({filteredCards.length})
                </button>
              )}

            {!studySession && (
              <>
                <button
                  type="button"
                  onClick={openNewCardModal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" />
                  Add Card
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
                >
                  <Upload className="h-4 w-4" />
                  Import
                </button>
                <button
                  type="button"
                  onClick={() => setShowExportModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
                  title="Export or restore library backup"
                >
                  <Download className="h-4 w-4" />
                </button>
              </>
            )}

            {user ? (
              <div className="ml-1 flex items-center gap-2 rounded-xl bg-slate-100 py-1 pl-2.5 pr-1.5">
                <span className="max-w-[140px] truncate text-xs font-semibold text-slate-700">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white hover:text-slate-900"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => ensureAuthenticatedUser()}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
              >
                Sign in with Google
              </button>
            )}
          </div>
        </div>

        {/* Mobile View Switcher */}
        {!studySession && (
          <div className="flex border-t border-slate-100 px-4 py-2 sm:hidden">
            <div className="grid w-full grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveView('library')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold ${
                  activeView === 'library' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Library
              </button>
              <button
                type="button"
                onClick={() => setActiveView('analytics')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold ${
                  activeView === 'analytics'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Analytics
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Alert / Status Banner */}
      {banner && (
        <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
          <div
            role="alert"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium ${
              banner.type === 'error'
                ? 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
                : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{banner.message}</span>
            </div>
            <div className="flex items-center gap-3">
              {banner.showStandaloneLink && (
                <a
                  href={getStandaloneBrowserUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                >
                  Open in Browser to Sign In
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setBanner(null)}
                className="text-xs font-semibold underline opacity-75 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {studySession ? (
        <StudyMode
          cards={studySession.cards}
          decks={activeDecks}
          sessionLabel={studySession.label}
          onExit={() => setStudySession(null)}
          onGradeCard={handleGradeCard}
          onEditCard={(card) => {
            setStudySession(null);
            setEditingCard(card);
            setShowCardModal(true);
          }}
        />
      ) : activeView === 'analytics' ? (
        <AnalyticsDashboard
          analytics={analytics}
          totalCards={activeCards.length}
          dueCount={dueCards.length}
          onStartDueStudy={startDueStudy}
          onStudyDeck={startDeckStudy}
          onOpenLeeches={() => {
            setActiveView('library');
            setSelectedDeckId(null);
            setSmartFilter('leeches');
          }}
          onOpenExport={() => setShowExportModal(true)}
        />
      ) : (
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
          {/* Sidebar: Smart Views, Decks & Tags */}
          <aside className="space-y-6 lg:col-span-3">
            {/* Smart Filters */}
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
              <h2 className="mb-2.5 px-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                Study Queues
              </h2>
              <nav className="space-y-1">
                {[
                  {
                    id: 'due' as SmartFilter,
                    label: 'Due Today',
                    count: stats.due,
                    icon: Clock,
                    accent: stats.due > 0 ? 'bg-indigo-100 text-indigo-700' : '',
                  },
                  {
                    id: 'all' as SmartFilter,
                    label: 'All Flashcards',
                    count: stats.total,
                    icon: Layers,
                    accent: '',
                  },
                  {
                    id: 'practice' as SmartFilter,
                    label: 'Learning',
                    count: stats.practice,
                    icon: Sparkles,
                    accent: '',
                  },
                  {
                    id: 'mastered' as SmartFilter,
                    label: 'Long-Term Review',
                    count: stats.mastered,
                    icon: CheckCircle2,
                    accent: '',
                  },
                  {
                    id: 'leeches' as SmartFilter,
                    label: 'Leeches (3+ lapses)',
                    count: stats.leeches,
                    icon: Flame,
                    accent: stats.leeches > 0 ? 'bg-amber-100 text-amber-800' : '',
                  },
                  {
                    id: 'missing-visual' as SmartFilter,
                    label: 'Missing Visuals',
                    count: stats.missingVisual,
                    icon: ImageOff,
                    accent: stats.missingVisual > 0 ? 'bg-violet-100 text-violet-800' : '',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = smartFilter === item.id && !selectedDeckId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSmartFilter(item.id);
                        setSelectedDeckId(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold transition ${
                        active
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          item.accent || 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Decks */}
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
              <div className="mb-2.5 flex items-center justify-between px-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Decks
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingDeck(null);
                    setShowDeckModal(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  New
                </button>
              </div>

              {activeDecks.length === 0 ? (
                <p className="px-2 py-3 text-xs text-slate-400">
                  Create a deck to organize sentences by topic or situation.
                </p>
              ) : (
                <div className="space-y-1">
                  {activeDecks.map((deck) => {
                    const count = activeCards.filter((c) => c.deckId === deck.id).length;
                    const active = selectedDeckId === deck.id;
                    return (
                      <div
                        key={deck.id}
                        className={`group flex items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold transition ${
                          active
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDeckId(active ? null : deck.id);
                            setSmartFilter('all');
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: deck.color }}
                          />
                          <span className="truncate">{deck.name}</span>
                        </button>
                        <div className="flex items-center gap-1">
                          {!isPreviewMode && (
                            <button
                              type="button"
                              onClick={() => handleDeleteDeck(deck)}
                              className="hidden rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 group-hover:inline-flex"
                              title="Delete deck"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                            {count}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Tags */}
            {allTags.length > 0 && (
              <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
                <div className="mb-2.5 flex items-center justify-between px-2">
                  <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                    <Tag className="h-3.5 w-3.5" />
                    Tags
                  </h2>
                  {selectedTag && (
                    <button
                      type="button"
                      onClick={() => setSelectedTag(null)}
                      className="text-xs font-semibold text-indigo-600"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 px-1">
                  {allTags.map(([tag, count]) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                        selectedTag === tag
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700'
                      }`}
                    >
                      #{tag} <span className="opacity-70">({count})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Main Workspace */}
          <main className="space-y-5 lg:col-span-9">
            {/* Visitor Preview Notice */}
            {isPreviewMode && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-5 text-white shadow-md">
                <div className="max-w-xl">
                  <p className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                    Visual English Memory Studio
                  </p>
                  <h2 className="mt-0.5 text-lg font-extrabold">
                    See the illustration. Recall or type the English sentence.
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-indigo-100">
                    Practice Study Due, explore Analytics &amp; the AI Vector Studio right now, or
                    sign in with Google to sync your decks and study streak across devices.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLoadStarterPack}
                  disabled={seedingStarter}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-50 disabled:opacity-70"
                >
                  <Sparkles className="h-4 w-4" />
                  {seedingStarter
                    ? 'Saving Starter Pack...'
                    : 'Save Starter Pack to My Account'}
                </button>
              </div>
            )}

            {/* Batch Missing Visuals Action Bar */}
            {user && stats.missingVisual > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-violet-50 px-4 py-3.5 text-sm text-violet-950 ring-1 ring-violet-200">
                <div className="flex items-center gap-2.5">
                  <Wand2 className="h-5 w-5 shrink-0 text-violet-600" />
                  <div>
                    <p className="font-bold">
                      {stats.missingVisual} card{stats.missingVisual === 1 ? '' : 's'} missing
                      vector artwork
                    </p>
                    <p className="text-xs text-violet-800">
                      Generate text-free illustrations and smart grammar tags in one click.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(batchGenerating)}
                  onClick={() => void handleBatchGenerateMissing()}
                  className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-violet-700 disabled:opacity-60"
                >
                  {batchGenerating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Generating {batchGenerating.done} / {batchGenerating.total}...
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-3.5 w-3.5" />
                      Generate Missing Visuals ({stats.missingVisual})
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Leech coaching banner when viewing Leeches */}
            {smartFilter === 'leeches' && filteredCards.length > 0 && (
              <div className="flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
                <Flame className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-bold">Memory Bottlenecks (Leeches)</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
                    These sentences were missed 3 or more times. Open any card in the AI Vector
                    Studio to regenerate a more vivid scene or refine its memory note.
                  </p>
                </div>
              </div>
            )}

            {/* Signed-in Empty Library Callout */}
            {user && !dataLoading && activeCards.length === 0 && (
              <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-200 bg-white px-6 py-14 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <Sparkles className="h-7 w-7" />
                </div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  Your visual flashcard library is ready
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-slate-500">
                  Start with 6 illustrated English sentences across Daily Life, Travel, and Work,
                  import your own list, or restore a JSON backup.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleLoadStarterPack}
                    disabled={seedingStarter}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                  >
                    <Sparkles className="h-4 w-4" />
                    {seedingStarter ? 'Loading Starter Pack...' : 'Load 6 Starter Cards'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBulkModal(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
                  >
                    <Upload className="h-4 w-4" />
                    Bulk Import Sentences
                  </button>
                </div>
              </div>
            )}

            {/* Search & Active Filter Bar */}
            {activeCards.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search English sentences, notes, or tags..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
                <div className="text-xs font-semibold text-slate-500">
                  Showing {filteredCards.length} of {activeCards.length} card
                  {activeCards.length === 1 ? '' : 's'}
                </div>
              </div>
            )}

            {/* Flashcard Grid */}
            {filteredCards.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredCards.map((card) => {
                  const deck = deckMap.get(card.deckId);
                  const dueBadge = formatDueBadge(card);
                  const leech = isCardLeech(card);
                  const badgeToneClass =
                    dueBadge.tone === 'indigo'
                      ? 'bg-indigo-600 text-white'
                      : dueBadge.tone === 'amber'
                        ? 'bg-amber-500 text-white'
                        : dueBadge.tone === 'emerald'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-700 text-white';

                  return (
                    <article
                      key={card.id}
                      className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-slate-200/80 transition hover:-translate-y-0.5 hover:shadow-card-hover"
                    >
                      <div className="relative bg-slate-50/60 p-3">
                        <SvgStage
                          svg={card.vectorSvg}
                          className="aspect-[10/7] w-full rounded-xl"
                          emptyLabel="Click Edit to generate SVG visual"
                        />
                        <div className="absolute right-5 top-5 flex flex-col items-end gap-1">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-sm ${badgeToneClass}`}
                          >
                            {dueBadge.label}
                          </span>
                          {leech && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
                              <Flame className="h-3 w-3" />
                              Leech ({card.fsrs.lapses})
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            {deck && (
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: deck.color }}
                                />
                                {deck.name}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => speakEnglish(card.sentence)}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600"
                              title="Listen to pronunciation"
                            >
                              <Volume2 className="h-4 w-4" />
                            </button>
                          </div>

                          <p className="text-sm font-bold leading-snug text-slate-900">
                            {card.sentence}
                          </p>

                          {card.note && (
                            <p className="line-clamp-2 text-xs leading-relaxed text-slate-500">
                              {card.note}
                            </p>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                          <div className="flex flex-wrap gap-1">
                            {card.tags.slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCard(card);
                                setShowCardModal(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600"
                              title={isPreviewMode ? 'Customize & save copy' : 'Edit card'}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {!isPreviewMode && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCard(card)}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                title="Delete card"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              activeCards.length > 0 && (
                <div className="rounded-2xl bg-white px-6 py-12 text-center shadow-sm ring-1 ring-slate-200/80">
                  <p className="text-sm font-semibold text-slate-700">
                    No flashcards match the current filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDeckId(null);
                      setSmartFilter('all');
                      setSelectedTag(null);
                      setSearchQuery('');
                    }}
                    className="mt-3 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Reset all filters
                  </button>
                </div>
              )
            )}
          </main>
        </div>
      )}

      {/* Modals */}
      {showDeckModal && (
        <DeckModal
          initialDeck={editingDeck}
          onClose={() => {
            setShowDeckModal(false);
            setEditingDeck(null);
          }}
          onSave={handleSaveDeck}
        />
      )}

      {showCardModal && (
        <CardEditorModal
          decks={activeDecks}
          defaultDeckId={selectedDeckId || activeDecks[0]?.id || ''}
          initialCard={editingCard}
          serverGeminiConfigured={serverGeminiConfigured}
          sessionGeminiKey={sessionGeminiKey}
          onChangeSessionGeminiKey={setSessionGeminiKey}
          onClose={() => {
            setShowCardModal(false);
            setEditingCard(null);
          }}
          onSave={handleSaveCard}
        />
      )}

      {showBulkModal && (
        <BulkImportModal
          decks={activeDecks}
          defaultDeckId={selectedDeckId || activeDecks[0]?.id || ''}
          onClose={() => setShowBulkModal(false)}
          onImport={handleBulkImport}
        />
      )}

      {showExportModal && (
        <ExportImportModal
          decks={activeDecks}
          cards={activeCards}
          onClose={() => setShowExportModal(false)}
          onRestoreBackup={handleRestoreBackup}
        />
      )}
    </div>
  );
}
