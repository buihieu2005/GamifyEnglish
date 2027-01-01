# GamifyEnglish

Visual English sentence flashcards powered by cognitive memory science, AI vector art, and mastery analytics: see a text-free illustration on the front, recall or type the full English sentence on the back, and review on an adaptive spaced-repetition schedule.

**Live App**: https://gamify-english.cloud.run

## Implemented Features

### Phase 1 — Core Visual Flashcard MVP
- **Dual-Coding Visual Flashcards**: Front displays only a clean vector illustration (zero text spoilers); back reveals the full English sentence, grammar/memory note, and audio playback.
- **Safe Vector Artwork Management**: Upload `.svg` files, paste raw SVG markup (sanitized with `DOMPurify` and normalized `viewBox`), or pick from 8 custom zero-text starter illustrations.
- **Categorization & Bulk Import**: Organize with color-coded **Decks**, **Tags**, smart filters, live search, and bulk line/CSV sentence import.
- **Cloud Sync**: Google Sign-In and Firestore persistence across devices.

### Phase 2 — Memory Science Engine
- **Adaptive Spaced Repetition (`ts-fsrs`)**: 4-grade recall bar (`1` Again, `2` Hard, `3` Good, `4` Easy) with live next-interval previews, persistent FSRS memory state, Interleaved Due Queue, and automatic session re-testing of missed cards.
- **3-Level Progressive Hint Ladder** (`H`): Word blanks → First-letter cues → Opening anchor chunk + Web Speech **Audio Nudge**.
- **Type-to-Recall Production Mode**: Word-by-word LCS diff checker with fuzzy typo highlighting, match accuracy %, and suggested FSRS grade.
- **Leech Detection**: Automatically surfaces cards missed 3+ times for visual/note reinforcement.

### Phase 3 — AI Vector Studio
- **AI Vector Generation Pipeline** (`POST /api/ai/generate-vector`): Powered by `@google/genai` (`gemini-helium`) with Firebase Admin ID-token verification and defense-in-depth server-side SVG sanitization, plus a built-in zero-key **Instant Scene Synthesizer**.
- **Interactive Studio**: 4 illustration style presets (*Flat Editorial*, *Warm Sunset*, *Minimal Line*, *Cozy Night*), custom scene tweaks, one-click regenerate, and auto-suggested tags & grammar notes.
- **Batch Missing Visuals Generator**: Automatically illustrate, tag, and annotate all cards missing vector artwork after bulk import.

### Phase 4 — Mastery Analytics, Streaks & Portable Backup
- **Mastery Analytics Dashboard**:
  - **Daily Study Streak** (current & best streak + compact header flame pill) powered by append-only Firestore `/reviewLogs`.
  - **12-Week Activity Heatmap** (84-day review intensity grid) and **30-Day Retention Rate**.
  - **7-Day Upcoming Review Forecast** bar chart computed from FSRS `due` dates.
  - **Memory Strength Stages** (New / Learning / Long-Term Review / Leeches) and **Per-Deck Mastery** breakdown with one-click deck study.
  - **Average Type-to-Recall Accuracy** tracking.
- **Export & Backup**: Export your entire library or a single deck as a full **JSON backup** (including SVG artwork and visual prompts) or **CSV**, and restore/merge JSON backups anytime with automatic SVG sanitization.

### Phase 5 — Microphone Speak-to-Recall Practice
- **Voice Production Mode (`Speak`)**: Look at the text-free illustration, tap the microphone (or press `M`), and speak the full English sentence aloud with live streaming speech recognition (`en-US` / `en-GB` accent switch).
- **Word-by-Word Pronunciation & Recall Diff**: Compares your spoken transcript against the target sentence (green = exact, amber = close word/pronunciation slip, red = missed word, strikethrough = extra word), suggests the matching FSRS grade, and tracks **Speak-Recall average precision** on the Analytics Dashboard.
- **Shadow & Re-Speak**: Listen to native pronunciation (`A`) on the back of the card and immediately re-test speaking it (`M`).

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
