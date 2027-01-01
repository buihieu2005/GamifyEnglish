# GamifyEnglish

Visual English sentence flashcards powered by cognitive memory techniques: see a vector illustration on the front, recall the full English sentence on the back.

## Phase 1 Features (Implemented)

- **Dual-Coding Visual Flashcards**: Front displays only a clean vector illustration (zero text spoilers); back reveals the full English sentence, grammar/memory note, and audio playback.
- **3D Flip Study Mode & Progressive Hint Ladder**:
  - 3D flip stage with keyboard shortcuts (`Space` flip, `←`/`→` navigate, `A` listen, `H` cycle hints, `Esc` exit).
  - Two-step active recall hints: **Word Blanks** (`___ ___ ___`) and **First-Letter Cues** (`I c_____ l___ t____ ...`).
  - Built-in **Web Speech API** pronunciation at normal and `0.75x` slow speed, plus optional auto-play on flip.
- **Safe Vector Artwork Management**:
  - Upload `.svg` files or paste raw SVG markup—automatically sanitized with `DOMPurify` and normalized for responsive scaling.
  - Built-in starter vector illustration gallery for quick testing.
- **Categorization & Bulk Import**:
  - Organize cards with color-coded **Decks**, **Tags**, smart library filters (*Ready to Practice*, *Recalled*, *Missing Visuals*), and live search.
  - Import multiple English sentences at once via pasted lines (`Sentence | Note | tag1, tag2`) or `.csv` upload.
- **Cloud Sync**: Google Sign-In and Firestore persistence so decks and cards sync across devices.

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

- **Phase 1 (Done)**: Core Flashcard MVP, Deck/Tag management, sanitized SVG upload/paste, Bulk Import, Study Mode with Hint Ladder & Web Speech audio, Firestore persistence.
- **Phase 2 (Next)**: `ts-fsrs` spaced-repetition scheduler (`Due Today` queue, `Again / Hard / Good / Easy` ratings), Type-to-Recall diff checker, and Leech detection.
- **Phase 3**: AI Vector Studio (scene prompt expansion + AI SVG generation + auto-tagging).
- **Phase 4**: Mastery analytics, daily streaks, and deck export.
