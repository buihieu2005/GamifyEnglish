export type VectorSource = 'upload' | 'paste' | 'gallery' | 'ai' | 'none';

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
  reviewCount: number;
  mastered: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type SmartFilter = 'all' | 'practice' | 'mastered' | 'missing-visual';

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
