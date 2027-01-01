import type { Deck, Flashcard, VectorPreset } from '../types';
import { createInitialFsrsState } from '../lib/fsrs';

export const VECTOR_PRESETS: VectorPreset[] = [
  {
    id: 'coffee-shop',
    title: 'Warm Coffee Cup',
    category: 'Daily Life',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
  <rect width="400" height="280" rx="20" fill="#FEF3C7"/>
  <circle cx="320" cy="64" r="42" fill="#FDE68A"/>
  <rect x="44" y="210" width="312" height="18" rx="9" fill="#D97706" opacity="0.22"/>
  <ellipse cx="200" cy="214" rx="96" ry="14" fill="#B45309" opacity="0.28"/>
  <path d="M126 116 H262 V170 C262 200 236 214 194 214 C152 214 126 200 126 170 Z" fill="#FFFFFF" stroke="#92400E" stroke-width="6"/>
  <path d="M262 132 H282 C298 132 308 144 308 158 C308 172 298 184 282 184 H262" fill="none" stroke="#92400E" stroke-width="8" stroke-linecap="round"/>
  <ellipse cx="194" cy="116" rx="68" ry="12" fill="#78350F"/>
  <ellipse cx="194" cy="118" rx="52" ry="7" fill="#B45309"/>
  <path d="M164 88 C156 72 174 62 166 46" fill="none" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/>
  <path d="M196 84 C188 66 206 54 198 38" fill="none" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/>
  <path d="M228 88 C220 72 238 62 230 46" fill="none" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/>
  <circle cx="96" cy="196" r="14" fill="#F59E0B"/>
  <circle cx="110" cy="202" r="10" fill="#D97706"/>
</svg>`,
  },
  {
    id: 'missed-train',
    title: 'Departing Train',
    category: 'Travel',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
  <rect width="400" height="280" rx="20" fill="#E0E7FF"/>
  <rect x="0" y="206" width="400" height="74" fill="#CBD5E1"/>
  <rect x="0" y="198" width="400" height="10" fill="#FACC15"/>
  <circle cx="88" cy="70" r="28" fill="#FFFFFF" stroke="#4F46E5" stroke-width="5"/>
  <line x1="88" y1="70" x2="88" y2="52" stroke="#4F46E5" stroke-width="4" stroke-linecap="round"/>
  <line x1="88" y1="70" x2="102" y2="76" stroke="#EF4444" stroke-width="4" stroke-linecap="round"/>
  <rect x="172" y="102" width="228" height="90" rx="22" fill="#4F46E5"/>
  <rect x="194" y="122" width="54" height="34" rx="8" fill="#C7D2FE"/>
  <rect x="262" y="122" width="54" height="34" rx="8" fill="#C7D2FE"/>
  <rect x="330" y="122" width="54" height="34" rx="8" fill="#C7D2FE"/>
  <rect x="172" y="168" width="228" height="12" fill="#F59E0B"/>
  <line x1="126" y1="122" x2="158" y2="122" stroke="#6366F1" stroke-width="5" stroke-linecap="round"/>
  <line x1="112" y1="142" x2="154" y2="142" stroke="#818CF8" stroke-width="5" stroke-linecap="round"/>
  <line x1="130" y1="162" x2="158" y2="162" stroke="#6366F1" stroke-width="5" stroke-linecap="round"/>
  <circle cx="72" cy="146" r="14" fill="#1E293B"/>
  <path d="M72 162 L62 198 M72 162 L92 196 M62 174 L98 164" stroke="#1E293B" stroke-width="8" stroke-linecap="round"/>
</svg>`,
  },
  {
    id: 'reading-late',
    title: 'Night Reading',
    category: 'Daily Life',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
  <rect width="400" height="280" rx="20" fill="#1E1B4B"/>
  <circle cx="322" cy="68" r="28" fill="#FDE047"/>
  <circle cx="336" cy="60" r="24" fill="#1E1B4B"/>
  <circle cx="76" cy="54" r="4" fill="#FDE68A"/>
  <circle cx="134" cy="40" r="3" fill="#FDE68A"/>
  <circle cx="256" cy="46" r="4" fill="#FDE68A"/>
  <circle cx="94" cy="108" r="3" fill="#C7D2FE"/>
  <polygon points="154,196 246,196 286,98 114,98" fill="#FDE047" opacity="0.16"/>
  <path d="M84 198 Q142 176 200 198 Q258 176 316 198 L308 232 Q254 214 200 232 Q146 214 92 232 Z" fill="#F8FAFC"/>
  <line x1="200" y1="196" x2="200" y2="232" stroke="#6366F1" stroke-width="5"/>
  <path d="M108 192 Q154 176 194 192" fill="none" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
  <path d="M206 192 Q246 176 292 192" fill="none" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
  <rect x="172" y="128" width="56" height="46" rx="10" fill="#F59E0B"/>
  <circle cx="200" cy="151" r="14" fill="#FFFBEB"/>
  <line x1="200" y1="151" x2="200" y2="142" stroke="#1E1B4B" stroke-width="3" stroke-linecap="round"/>
  <line x1="200" y1="151" x2="208" y2="155" stroke="#EF4444" stroke-width="3" stroke-linecap="round"/>
</svg>`,
  },
  {
    id: 'team-brainstorm',
    title: 'Team Idea Spark',
    category: 'Work & Focus',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
  <rect width="400" height="280" rx="20" fill="#ECFDF5"/>
  <rect x="78" y="48" width="244" height="148" rx="14" fill="#FFFFFF" stroke="#0F766E" stroke-width="6"/>
  <rect x="102" y="72" width="76" height="48" rx="8" fill="#FEF08A"/>
  <rect x="192" y="72" width="54" height="48" rx="8" fill="#BFDBFE"/>
  <rect x="260" y="72" width="38" height="48" rx="8" fill="#FBCFE8"/>
  <path d="M108 158 L150 134 L196 152 L254 118 L292 136" fill="none" stroke="#10B981" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="292" cy="136" r="7" fill="#059669"/>
  <circle cx="136" cy="226" r="20" fill="#0F766E"/>
  <circle cx="200" cy="220" r="22" fill="#4F46E5"/>
  <circle cx="264" cy="226" r="20" fill="#F59E0B"/>
  <path d="M104 268 C108 248 164 248 168 268" fill="#14B8A6"/>
  <path d="M164 268 C170 244 230 244 236 268" fill="#6366F1"/>
  <path d="M232 268 C236 248 292 248 296 268" fill="#FBBF24"/>
</svg>`,
  },
  {
    id: 'rainy-umbrella',
    title: 'Sudden Rainstorm',
    category: 'Travel',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
  <rect width="400" height="280" rx="20" fill="#DBEAFE"/>
  <path d="M92 84 C92 60 116 46 138 54 C150 34 188 34 202 52 C224 44 252 60 250 84 Z" fill="#64748B"/>
  <path d="M220 96 C220 76 242 64 262 72 C276 56 308 58 318 76 C336 74 350 88 346 106 H220 Z" fill="#94A3B8"/>
  <line x1="116" y1="106" x2="106" y2="128" stroke="#3B82F6" stroke-width="5" stroke-linecap="round"/>
  <line x1="156" y1="102" x2="146" y2="124" stroke="#3B82F6" stroke-width="5" stroke-linecap="round"/>
  <line x1="252" y1="118" x2="242" y2="140" stroke="#3B82F6" stroke-width="5" stroke-linecap="round"/>
  <line x1="296" y1="118" x2="286" y2="140" stroke="#3B82F6" stroke-width="5" stroke-linecap="round"/>
  <line x1="330" y1="134" x2="320" y2="156" stroke="#3B82F6" stroke-width="5" stroke-linecap="round"/>
  <path d="M116 184 C116 134 156 108 200 108 C244 108 284 134 284 184 Z" fill="#EF4444"/>
  <path d="M158 184 C158 140 178 108 200 108 C222 108 242 140 242 184 Z" fill="#F87171"/>
  <line x1="200" y1="102" x2="200" y2="232" stroke="#1E293B" stroke-width="6" stroke-linecap="round"/>
  <path d="M200 232 C200 246 180 246 180 234" fill="none" stroke="#1E293B" stroke-width="6" stroke-linecap="round"/>
  <ellipse cx="200" cy="252" rx="108" ry="10" fill="#93C5FD"/>
</svg>`,
  },
  {
    id: 'airport-takeoff',
    title: 'Airplane Takeoff',
    category: 'Travel',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
  <rect width="400" height="280" rx="20" fill="#E0F2FE"/>
  <circle cx="316" cy="76" r="34" fill="#FDE047"/>
  <path d="M36 226 C70 198 118 200 144 222 C164 206 206 208 224 228 H36 Z" fill="#FFFFFF"/>
  <path d="M214 236 C244 208 294 210 318 232 C340 218 370 222 384 242 H214 Z" fill="#FFFFFF"/>
  <g transform="rotate(-18 200 140)">
    <path d="M84 140 L282 140 C306 140 322 148 322 156 C322 164 306 170 282 170 L108 170 L74 148 Z" fill="#FFFFFF" stroke="#0284C7" stroke-width="5"/>
    <path d="M168 140 L216 92 L242 92 L214 140 Z" fill="#38BDF8"/>
    <path d="M164 170 L206 204 L232 204 L208 170 Z" fill="#0284C7"/>
    <path d="M96 140 L74 106 L96 106 L124 140 Z" fill="#F97316"/>
    <circle cx="256" cy="154" r="5" fill="#0284C7"/>
    <circle cx="236" cy="154" r="5" fill="#0284C7"/>
    <circle cx="216" cy="154" r="5" fill="#0284C7"/>
    <circle cx="196" cy="154" r="5" fill="#0284C7"/>
  </g>
</svg>`,
  },
  {
    id: 'cooking-dinner',
    title: 'Home Cooking',
    category: 'Daily Life',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
  <rect width="400" height="280" rx="20" fill="#FFF1F2"/>
  <rect x="44" y="216" width="312" height="16" rx="8" fill="#FDA4AF" opacity="0.45"/>
  <rect x="108" y="138" width="184" height="78" rx="18" fill="#E11D48"/>
  <rect x="82" y="152" width="26" height="14" rx="7" fill="#881337"/>
  <rect x="292" y="152" width="26" height="14" rx="7" fill="#881337"/>
  <path d="M114 132 C126 98 274 98 286 132 Z" fill="#FB7185"/>
  <circle cx="200" cy="96" r="10" fill="#881337"/>
  <path d="M164 80 C156 64 176 54 168 38" fill="none" stroke="#F43F5E" stroke-width="6" stroke-linecap="round"/>
  <path d="M200 72 C192 56 212 46 204 30" fill="none" stroke="#FB923C" stroke-width="6" stroke-linecap="round"/>
  <path d="M236 80 C228 64 248 54 240 38" fill="none" stroke="#F43F5E" stroke-width="6" stroke-linecap="round"/>
  <circle cx="144" cy="176" r="10" fill="#FDA4AF" opacity="0.6"/>
</svg>`,
  },
  {
    id: 'deadline-focus',
    title: 'Deep Focus Desk',
    category: 'Work & Focus',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
  <rect width="400" height="280" rx="20" fill="#F3E8FF"/>
  <rect x="52" y="212" width="296" height="18" rx="9" fill="#9333EA" opacity="0.25"/>
  <rect x="108" y="96" width="184" height="114" rx="14" fill="#1E1B4B"/>
  <rect x="120" y="108" width="160" height="86" rx="6" fill="#EDE9FE"/>
  <rect x="134" y="122" width="64" height="10" rx="5" fill="#7C3AED"/>
  <rect x="134" y="142" width="112" height="8" rx="4" fill="#A78BFA"/>
  <rect x="134" y="158" width="90" height="8" rx="4" fill="#C4B5FD"/>
  <rect x="134" y="174" width="46" height="10" rx="5" fill="#10B981"/>
  <rect x="176" y="206" width="48" height="12" rx="4" fill="#4C1D95"/>
  <circle cx="316" cy="184" r="24" fill="#10B981"/>
  <rect x="304" y="196" width="24" height="20" rx="4" fill="#F59E0B"/>
  <circle cx="84" cy="184" r="18" fill="#F472B6"/>
</svg>`,
  },
];

export interface StarterSeedDeck {
  key: string;
  name: string;
  description: string;
  color: string;
}

export interface StarterSeedCard {
  deckKey: string;
  sentence: string;
  note: string;
  tags: string[];
  presetId: string;
}

export const STARTER_SEED_DECKS: StarterSeedDeck[] = [
  {
    key: 'daily-life',
    name: 'Daily Life',
    description: 'Natural everyday sentences for routines, habits, and casual chats.',
    color: '#4F46E5',
  },
  {
    key: 'travel',
    name: 'Travel & Commute',
    description: 'Useful sentences for trains, flights, weather, and getting around.',
    color: '#0EA5E9',
  },
  {
    key: 'work-focus',
    name: 'Work & Focus',
    description: 'Clear phrasing for meetings, teamwork, and staying on schedule.',
    color: '#10B981',
  },
];

export const STARTER_SEED_CARDS: StarterSeedCard[] = [
  {
    deckKey: 'daily-life',
    sentence: 'Nothing beats a hot cup of coffee on a quiet morning.',
    note: '"Nothing beats..." is a natural way to say something is the very best.',
    tags: ['idiom', 'morning', 'casual'],
    presetId: 'coffee-shop',
  },
  {
    deckKey: 'travel',
    sentence: 'I sprinted to the platform, but the train pulled away just in time.',
    note: '"Pull away" means a vehicle starts moving out of a station or stop.',
    tags: ['phrasal-verb', 'commute', 'past-tense'],
    presetId: 'missed-train',
  },
  {
    deckKey: 'daily-life',
    sentence: 'I completely lost track of time while reading late at night.',
    note: '"Lose track of time" means becoming so absorbed that you stop noticing how late it is.',
    tags: ['idiom', 'habits', 'b2'],
    presetId: 'reading-late',
  },
  {
    deckKey: 'work-focus',
    sentence: 'Let us map out our best ideas on the board before we vote.',
    note: '"Map out" means to plan or organize ideas visually step by step.',
    tags: ['phrasal-verb', 'meetings', 'teamwork'],
    presetId: 'team-brainstorm',
  },
  {
    deckKey: 'travel',
    sentence: 'Good thing I packed an umbrella before the downpour started.',
    note: '"Good thing..." is a conversational shortcut for "It is lucky that...".',
    tags: ['weather', 'conversational'],
    presetId: 'rainy-umbrella',
  },
  {
    deckKey: 'work-focus',
    sentence: 'Once I silence my notifications, I can get through my tasks twice as fast.',
    note: '"Get through" means to finish a set of tasks or workload.',
    tags: ['phrasal-verb', 'productivity'],
    presetId: 'deadline-focus',
  },
];

export function getPresetSvg(presetId: string): string {
  return VECTOR_PRESETS.find((p) => p.id === presetId)?.svg || '';
}

export function buildPreviewShowcase(): { decks: Deck[]; cards: Flashcard[] } {
  const decks: Deck[] = STARTER_SEED_DECKS.map((d) => ({
    id: `preview-${d.key}`,
    ownerId: '',
    name: d.name,
    description: d.description,
    color: d.color,
    createdAt: null,
    updatedAt: null,
  }));

  const cards: Flashcard[] = STARTER_SEED_CARDS.map((c, idx) => ({
    id: `preview-card-${idx}`,
    ownerId: '',
    deckId: `preview-${c.deckKey}`,
    sentence: c.sentence,
    note: c.note,
    tags: c.tags,
    vectorSvg: getPresetSvg(c.presetId),
    vectorSource: 'gallery',
    visualPrompt: '',
    reviewCount: 0,
    mastered: false,
    fsrs: createInitialFsrsState(),
    createdAt: null,
    updatedAt: null,
  }));

  return { decks, cards };
}
