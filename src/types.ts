export type VectorSource = 'upload' | 'paste' | 'gallery' | 'ai' | 'none';

export type FsrsCardStateCode = 0 | 1 | 2 | 3; // 0=New, 1=Learning, 2=Review, 3=Relearning
export type FsrsGrade = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy
export type RecallMode = 'flip' | 'type' | 'speak';

export interface FsrsMemoryState {
  due: Date;
  stability: number;
  difficulty: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: FsrsCardStateCode;
  lastReview: Date | null;
}

export interface Deck {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  color: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Flashcard {
  id: string;
  ownerId: string;
  deckId: string;
  sentence: string;
  note: string;
  tags: string[];
  vectorSvg: string;
  vectorSource: VectorSource;
  visualPrompt: string;
  reviewCount: number;
  mastered: boolean;
  fsrs: FsrsMemoryState;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ReviewLogEntry {
  id: string;
  ownerId: string;
  cardId: string;
  deckId: string;
  grade: FsrsGrade;
  dayKey: string; // YYYY-MM-DD (local date)
  recallMode: RecallMode;
  accuracy: number; // -1 for flip mode, 0..100 for type recall
  createdAt: Date | null;
}

export type SmartFilter =
  | 'all'
  | 'due'
  | 'practice'
  | 'mastered'
  | 'leeches'
  | 'missing-visual';

export interface BulkDraftRow {
  id: string;
  sentence: string;
  note: string;
  tags: string[];
  selected: boolean;
}

export interface VectorPreset {
  id: string;
  title: string;
  category: string;
  svg: string;
}
