# GamifyEnglish

Visual English sentence flashcards powered by cognitive memory science and AI-generated vector art: see a text-free illustration on the front, recall or type the full English sentence on the back, and review on an adaptive spaced-repetition schedule.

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
- **AI Vector Generation Pipeline** (`POST /api/ai/generate-vector`):
  - Powered by `@google/genai` (`gemini-helium`) when configured via `GEMINI_API_KEY` or a signed-in user's session-only Gemini key, with Firebase Admin ID-token verification and defense-in-depth server-side SVG sanitization (stripping `<script>`, `<text>`, `<tspan>`, and event handlers so visuals never leak answers).
  - Built-in **Instant Scene Synthesizer** works out of the box with zero API keys required.
- **Interactive AI Vector Studio** inside the Card Editor:
  - 4 illustration style presets (*Flat Editorial*, *Warm Sunset*, *Minimal Line*, *Cozy Night*).
  - Custom scene tweak input + one-click **Regenerate** + persisted `visualPrompt`.
  - One-click **Suggested Tags** and **Memory Note** auto-fill chips.
- **Batch Missing Visuals Generator**: After bulk-importing English sentences, click **Generate Missing Visuals** to automatically illustrate, tag, and annotate every card lacking artwork.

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
- **Phase 3 (Done)**: AI Vector Studio (`@google/genai` + Instant Scene Synthesizer), style presets, custom scene tweaks, auto-tagging/notes, and Batch Missing Visuals generation.
- **Phase 4 (Next)**: Mastery analytics dashboard, daily study streaks, and JSON/CSV deck export.
