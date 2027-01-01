# GamifyEnglish

Visual English sentence flashcards powered by cognitive memory science: see a vector illustration on the front, recall or type the full English sentence on the back, and review on an adaptive spaced-repetition schedule.

## Implemented Features

### Phase 1 — Core Visual Flashcard MVP
- **Dual-Coding Visual Flashcards**: Front displays only a clean vector illustration (zero text spoilers); back reveals the full English sentence, grammar/memory note, and audio playback.
- **Safe Vector Artwork Management**: Upload `.svg` files, paste raw SVG markup (sanitized with `DOMPurify` and normalized `viewBox`), or pick from 8 custom zero-text starter illustrations.
- **Categorization & Bulk Import**: Organize with color-coded **Decks**, **Tags**, smart filters, live search, and bulk line/CSV sentence import.
- **Cloud Sync**: Google Sign-In and Firestore persistence across devices.

### Phase 2 — Memory Science Engine
- **Adaptive Spaced Repetition (`ts-fsrs`)**:
  - 4-grade recall rating bar (`1` Again, `2` Hard, `3` Good, `4` Easy) showing exact dynamically calculated next-review intervals.
  - Persistent per-card FSRS memory state (`due`, `stability`, `difficulty`, `scheduledDays`, `learningSteps`, `reps`, `lapses`, `state`, `lastReview`).
  - **Interleaved Due Queue** (`Study Due`) that prioritizes learning/overdue cards and interleaves across decks to strengthen retrieval discrimination.
  - Active session re-testing: cards rated **Again** are automatically re-queued before the session finishes.
- **3-Level Progressive Hint Ladder** (`H`):
  1. Word-count blanks (`___ ___ ___`)
  2. First-letter lexical cues (`I c_____ l___ t____ ...`)
  3. Opening anchor chunk + Web Speech **Audio Nudge**
- **Type-to-Recall Production Mode**:
  - Type the English sentence directly from the visual illustration and get a word-by-word LCS diff (exact matches in green, typos in amber with expected spelling, missing words in red, extra words crossed out) plus an accuracy score and suggested FSRS grade.
- **Leech Detection**: Automatically flags cards missed 3+ times (`Leeches` view & study coaching callout) so learners can strengthen the visual cue or memory note.

## Development

```bash
bun install
bun run dev
```

Production build & server:

```bash
bun run build
npm start
```

## Roadmap

- **Phase 1 (Done)**: Core Flashcard MVP, Deck/Tag management, sanitized SVG upload/paste, Bulk Import, 3D Flip Study Mode & Web Speech audio, Firestore persistence.
- **Phase 2 (Done)**: `ts-fsrs` spaced-repetition scheduler, Interleaved Due Queue, 3-level Hint Ladder with Audio Nudge, Type-to-Recall word diff checker, and Leech detection.
- **Phase 3 (Next)**: AI Vector Studio (scene prompt expansion + AI SVG generation + auto-tagging).
- **Phase 4**: Mastery analytics, daily streaks, and deck export.
