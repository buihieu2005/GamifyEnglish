import { GoogleGenAI } from '@google/genai';

export const VECTOR_STYLES = {
  'flat-editorial': {
    label: 'Flat Editorial',
    promptGuide:
      'modern flat editorial vector illustration, bold geometric shapes, crisp balance, warm indigo #4F46E5, soft amber #F59E0B, emerald #10B981, slate #1E293B on light alabaster/pastel background',
    palette: {
      bg: '#EEF2FF',
      sky: '#E0E7FF',
      orb: '#FDE68A',
      ground: '#C7D2FE',
      primary: '#4F46E5',
      secondary: '#10B981',
      accent: '#F59E0B',
      ink: '#1E293B',
      surface: '#FFFFFF',
    },
  },
  'warm-sunset': {
    label: 'Warm Sunset',
    promptGuide:
      'warm golden-hour vector illustration, terracotta, coral #F97316, peach #FED7AA, warm plum #7C2D12, cream highlights, inviting atmospheric shapes',
    palette: {
      bg: '#FFF7ED',
      sky: '#FFEDD5',
      orb: '#FDBA74',
      ground: '#FED7AA',
      primary: '#EA580C',
      secondary: '#F59E0B',
      accent: '#E11D48',
      ink: '#431407',
      surface: '#FFFBEB',
    },
  },
  'minimal-line': {
    label: 'Minimal Line',
    promptGuide:
      'minimalist Scandinavian line-art vector illustration on warm paper #FAFAF9, clean dark ink #0F172A strokes with 2 restrained pastel color fills (#818CF8 and #FBBF24)',
    palette: {
      bg: '#FAFAF9',
      sky: '#F5F5F4',
      orb: '#FEF08A',
      ground: '#E7E5E4',
      primary: '#0F172A',
      secondary: '#6366F1',
      accent: '#F59E0B',
      ink: '#0F172A',
      surface: '#FFFFFF',
    },
  },
  'cozy-night': {
    label: 'Cozy Night',
    promptGuide:
      'cozy nocturnal vector illustration, deep indigo night sky #1E1B4B, glowing warm lamp gold #FDE047, soft lavender #A5B4FC, teal #2DD4BF highlights',
    palette: {
      bg: '#1E1B4B',
      sky: '#312E81',
      orb: '#FDE047',
      ground: '#0F172A',
      primary: '#818CF8',
      secondary: '#2DD4BF',
      accent: '#F59E0B',
      ink: '#F8FAFC',
      surface: '#E0E7FF',
    },
  },
};

export function normalizeStyleId(style) {
  return Object.prototype.hasOwnProperty.call(VECTOR_STYLES, style)
    ? style
    : 'flat-editorial';
}

/**
 * Defense-in-depth server-side SVG sanitizer.
 * Strips scripts, embedded text/tspan (so flashcard visuals never leak English words),
 * foreignObject, external hrefs, and inline event handlers.
 */
export function sanitizeServerSvg(rawSvg) {
  if (typeof rawSvg !== 'string') return '';
  let svg = rawSvg.trim();

  // Extract the <svg ...>...</svg> block if wrapped in markdown fences or prose.
  const match = svg.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return '';
  svg = match[0];

  // Strip dangerous or spoiler elements (including <text>/<tspan> for Dual Coding).
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '')
    .replace(/<text[\s\S]*?<\/text>/gi, '')
    .replace(/<tspan[\s\S]*?<\/tspan>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:xlink:)?href\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
    .replace(/javascript:/gi, '');

  if (!/viewBox\s*=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg viewBox="0 0 400 280"');
  }
  if (!/xmlns\s*=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (svg.length > 98000) return '';
  return svg;
}

function normalizeTagList(tags) {
  if (!Array.isArray(tags)) return [];
  const out = [];
  const seen = new Set();
  for (const item of tags) {
    const clean = String(item || '')
      .trim()
      .toLowerCase()
      .replace(/^#+/, '')
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
    if (out.length >= 6) break;
  }
  return out;
}

export async function generateWithGemini({
  apiKey,
  sentence,
  style,
  customTweak = '',
  existingNote = '',
}) {
  const styleId = normalizeStyleId(style);
  const styleSpec = VECTOR_STYLES[styleId];

  const ai = new GoogleGenAI({ apiKey });

  const systemInstruction = `You are a visual memory illustrator and English language coach for GamifyEnglish.
Given an English sentence, you design a memorable, text-free SVG vector scene so the learner can recall the exact sentence purely from the visual cue (Dual Coding).

Rules:
1. NEVER include ANY text, letters, numbers, speech bubble words, or <text>/<tspan> elements inside the SVG.
2. Output a clean, self-contained <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280"> with 14 to 36 crisp geometric shapes (rect, circle, ellipse, path, polygon, line, g).
3. Style guide: ${styleSpec.promptGuide}.
4. Keep the SVG well-composed, vivid, centered, and immediately recognizable at thumbnail and study-card sizes.
5. Return ONLY valid JSON matching the schema: { visualPrompt, svg, suggestedTags, suggestedNote }.`;

  const userPrompt = [
    `English sentence: "${sentence}"`,
    customTweak ? `User scene tweak: "${customTweak}"` : '',
    existingNote ? `Existing learner note: "${existingNote}"` : '',
    'Generate: (1) visualPrompt describing the zero-text visual scene, (2) crisp SVG artwork, (3) 2-4 lowercase learning tags (grammar pattern + theme), and (4) a concise 1-sentence memory/grammar tip.',
  ]
    .filter(Boolean)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-helium',
    contents: userPrompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'object',
        properties: {
          visualPrompt: { type: 'string' },
          svg: { type: 'string' },
          suggestedTags: {
            type: 'array',
            items: { type: 'string' },
          },
          suggestedNote: { type: 'string' },
        },
        required: ['visualPrompt', 'svg', 'suggestedTags', 'suggestedNote'],
      },
    },
  });

  const rawText = response.text || '';
  const parsed = JSON.parse(rawText);
  const cleanedSvg = sanitizeServerSvg(parsed.svg);
  if (!cleanedSvg) {
    throw new Error('Model returned invalid SVG markup. Please try regenerating.');
  }

  return {
    engine: 'gemini',
    model: 'gemini-helium',
    style: styleId,
    visualPrompt: String(parsed.visualPrompt || '').trim().slice(0, 500),
    svg: cleanedSvg,
    suggestedTags: normalizeTagList(parsed.suggestedTags),
    suggestedNote: String(parsed.suggestedNote || '').trim().slice(0, 400),
  };
}

// ---------- Instant Zero-Key Compositional Scene Synthesizer ----------

const PHRASAL_AND_IDIOM_HINTS = [
  {
    pattern: /\blost track of time\b|\blose track of time\b/i,
    note: '"Lose track of time" means becoming so absorbed in an activity that you stop noticing how much time has passed.',
    tags: ['idiom', 'time'],
  },
  {
    pattern: /\bkeep an eye on\b/i,
    note: '"Keep an eye on" means to watch or look after something briefly.',
    tags: ['idiom', 'polite'],
  },
  {
    pattern: /\bran into\b|\brun into\b/i,
    note: '"Run into someone" means to meet them unexpectedly by chance.',
    tags: ['phrasal-verb', 'daily'],
  },
  {
    pattern: /\btouch base\b/i,
    note: '"Touch base" means to reconnect briefly for a quick update.',
    tags: ['idiom', 'work'],
  },
  {
    pattern: /\bcatch up\b/i,
    note: '"Catch up" means to talk and share recent news after time apart, or get back on schedule.',
    tags: ['phrasal-verb', 'casual'],
  },
  {
    pattern: /\bfigure out\b|\bfigured out\b/i,
    note: '"Figure out" means to solve a problem or finally understand something.',
    tags: ['phrasal-verb', 'problem-solving'],
  },
  {
    pattern: /\bput off\b/i,
    note: '"Put off" means to postpone or delay doing something until later.',
    tags: ['phrasal-verb', 'habits'],
  },
  {
    pattern: /\bbreak the ice\b/i,
    note: '"Break the ice" means saying or doing something to ease awkwardness in a new conversation.',
    tags: ['idiom', 'social'],
  },
  {
    pattern: /\bcall it a day\b/i,
    note: '"Call it a day" means deciding to stop working for the rest of the day.',
    tags: ['idiom', 'work'],
  },
  {
    pattern: /\bpull(ed)? away\b/i,
    note: '"Pull away" describes a train, bus, or car starting to move out of a stop.',
    tags: ['phrasal-verb', 'travel'],
  },
  {
    pattern: /\bget through\b|\bgot through\b/i,
    note: '"Get through" means finishing a demanding set of tasks or a tough period.',
    tags: ['phrasal-verb', 'productivity'],
  },
  {
    pattern: /\bturn(ed)? down\b/i,
    note: '"Turn down" means to politely refuse an offer, or lower volume/heat.',
    tags: ['phrasal-verb'],
  },
  {
    pattern: /\blook(ing)? forward to\b/i,
    note: '"Look forward to + -ing/noun" expresses warm anticipation for a future event.',
    tags: ['phrasal-verb', 'polite'],
  },
];

function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function detectMotif(combinedText) {
  const t = combinedText.toLowerCase();
  if (/(coffee|tea|cafe|espresso|cup|latte|morning|breakfast|mug)/.test(t)) return 'coffee';
  if (/(train|subway|station|platform|bus|commute|traffic|ticket)/.test(t)) return 'transit';
  if (/(flight|airport|plane|passport|luggage|trip|travel|hotel|vacation|bag)/.test(t)) return 'travel';
  if (/(rain|umbrella|storm|downpour|weather|cloud|snow|wind)/.test(t)) return 'weather';
  if (/(book|read|study|library|learn|exam|write|journal|word|english)/.test(t)) return 'reading';
  if (/(clock|time|late|deadline|hurry|schedule|hour|minute|alarm|early)/.test(t)) return 'time';
  if (/(meeting|team|office|work|project|idea|board|laptop|task|draft|boss|client)/.test(t)) return 'work';
  if (/(cook|dinner|lunch|food|meal|kitchen|restaurant|hungry|eat|dish)/.test(t)) return 'food';
  if (/(friend|talk|chat|meet|phone|call|message|social|party|smile|greet)/.test(t)) return 'conversation';
  if (/(run|walk|park|gym|health|jog|exercise|mountain|nature|sun|beach)/.test(t)) return 'outdoor';
  return 'abstract-spark';
}

function detectTagsAndNote(sentence, motif) {
  const tags = new Set();
  let note = '';

  for (const rule of PHRASAL_AND_IDIOM_HINTS) {
    if (rule.pattern.test(sentence)) {
      rule.tags.forEach((tag) => tags.add(tag));
      if (!note) note = rule.note;
    }
  }

  if (/\?$/.test(sentence.trim())) tags.add('question');
  if (/\b(could you|would you|mind if|please|wondering if)\b/i.test(sentence)) tags.add('polite');
  if (/\b(if|would have|had known|unless)\b/i.test(sentence)) tags.add('conditional');
  if (/\b(yesterday|ago|last night|was|were|went|ran|sprinted|packed|lost)\b/i.test(sentence)) {
    tags.add('past-tense');
  }

  const motifTagMap = {
    coffee: 'daily-life',
    transit: 'commute',
    travel: 'travel',
    weather: 'weather',
    reading: 'study',
    time: 'time-expression',
    work: 'work',
    food: 'food',
    conversation: 'conversational',
    outdoor: 'lifestyle',
    'abstract-spark': 'speaking',
  };
  tags.add(motifTagMap[motif] || 'speaking');

  if (!note) {
    if (tags.has('question') && tags.has('polite')) {
      note = 'Polite request pattern — practice rising-falling intonation at the end of the question.';
    } else if (tags.has('conditional')) {
      note = 'Conditional phrasing — notice how the cause and result clauses connect smoothly.';
    } else {
      note = 'Picture the scene first, then speak the whole chunk naturally without translating word-by-word.';
    }
  }

  return {
    suggestedTags: Array.from(tags).slice(0, 4),
    suggestedNote: note,
  };
}

function buildMotifLayers(motif, p, flipX) {
  const transform = flipX ? ' transform="translate(400 0) scale(-1 1)"' : '';

  switch (motif) {
    case 'coffee':
      return `<g${transform}>
        <ellipse cx="200" cy="218" rx="102" ry="14" fill="${p.ink}" opacity="0.14"/>
        <path d="M128 118 H260 V172 C260 202 234 216 194 216 C154 216 128 202 128 172 Z" fill="${p.surface}" stroke="${p.ink}" stroke-width="5"/>
        <path d="M260 134 H280 C296 134 306 146 306 160 C306 174 296 186 280 186 H260" fill="none" stroke="${p.ink}" stroke-width="7" stroke-linecap="round"/>
        <ellipse cx="194" cy="118" rx="66" ry="12" fill="${p.primary}"/>
        <path d="M164 88 C156 72 174 62 166 46 M196 84 C188 66 206 54 198 38 M228 88 C220 72 238 62 230 46" fill="none" stroke="${p.accent}" stroke-width="5" stroke-linecap="round"/>
        <circle cx="94" cy="196" r="15" fill="${p.secondary}"/>
      </g>`;
    case 'transit':
      return `<g${transform}>
        <rect x="0" y="204" width="400" height="76" fill="${p.ground}"/>
        <rect x="0" y="196" width="400" height="9" fill="${p.accent}"/>
        <rect x="148" y="102" width="224" height="88" rx="22" fill="${p.primary}"/>
        <rect x="172" y="122" width="52" height="34" rx="8" fill="${p.surface}"/>
        <rect x="238" y="122" width="52" height="34" rx="8" fill="${p.surface}"/>
        <rect x="304" y="122" width="52" height="34" rx="8" fill="${p.surface}"/>
        <rect x="148" y="166" width="224" height="10" fill="${p.accent}"/>
        <line x1="92" y1="124" x2="132" y2="124" stroke="${p.secondary}" stroke-width="5" stroke-linecap="round"/>
        <line x1="78" y1="146" x2="128" y2="146" stroke="${p.primary}" stroke-width="5" stroke-linecap="round"/>
        <circle cx="72" cy="150" r="14" fill="${p.ink}"/>
        <path d="M72 166 L60 198 M72 166 L88 198" stroke="${p.ink}" stroke-width="7" stroke-linecap="round"/>
      </g>`;
    case 'travel':
      return `<g${transform}>
        <path d="M36 226 C70 198 118 200 144 222 C164 206 206 208 224 228 H36 Z" fill="${p.surface}" opacity="0.9"/>
        <path d="M214 234 C244 208 294 210 318 230 C340 218 370 222 384 242 H214 Z" fill="${p.surface}" opacity="0.9"/>
        <g transform="rotate(-16 200 140)">
          <path d="M88 138 L278 138 C302 138 318 146 318 154 C318 162 302 168 278 168 L112 168 L78 146 Z" fill="${p.surface}" stroke="${p.primary}" stroke-width="5"/>
          <path d="M168 138 L216 92 L242 92 L214 138 Z" fill="${p.secondary}"/>
          <path d="M164 168 L206 202 L232 202 L208 168 Z" fill="${p.primary}"/>
          <path d="M98 138 L78 106 L98 106 L124 138 Z" fill="${p.accent}"/>
        </g>
        <rect x="64" y="180" width="54" height="62" rx="10" fill="${p.accent}" stroke="${p.ink}" stroke-width="4"/>
        <rect x="80" y="166" width="22" height="14" rx="4" fill="none" stroke="${p.ink}" stroke-width="4"/>
      </g>`;
    case 'weather':
      return `<g${transform}>
        <path d="M86 88 C86 64 112 50 134 58 C148 38 186 38 200 56 C222 48 248 64 246 88 Z" fill="${p.primary}" opacity="0.7"/>
        <path d="M214 98 C214 78 236 66 256 74 C270 58 302 60 312 78 C330 76 344 90 340 108 H214 Z" fill="${p.primary}" opacity="0.5"/>
        <line x1="120" y1="108" x2="110" y2="130" stroke="${p.secondary}" stroke-width="5" stroke-linecap="round"/>
        <line x1="160" y1="104" x2="150" y2="126" stroke="${p.secondary}" stroke-width="5" stroke-linecap="round"/>
        <line x1="256" y1="118" x2="246" y2="140" stroke="${p.secondary}" stroke-width="5" stroke-linecap="round"/>
        <line x1="298" y1="120" x2="288" y2="142" stroke="${p.secondary}" stroke-width="5" stroke-linecap="round"/>
        <path d="M116 186 C116 136 156 110 200 110 C244 110 284 136 284 186 Z" fill="${p.accent}"/>
        <line x1="200" y1="104" x2="200" y2="234" stroke="${p.ink}" stroke-width="6" stroke-linecap="round"/>
        <path d="M200 234 C200 248 180 248 180 236" fill="none" stroke="${p.ink}" stroke-width="6" stroke-linecap="round"/>
      </g>`;
    case 'reading':
      return `<g${transform}>
        <polygon points="154,196 246,196 286,96 114,96" fill="${p.orb}" opacity="0.28"/>
        <path d="M84 198 Q142 174 200 198 Q258 174 316 198 L308 236 Q254 216 200 236 Q146 216 92 236 Z" fill="${p.surface}" stroke="${p.ink}" stroke-width="4"/>
        <line x1="200" y1="196" x2="200" y2="236" stroke="${p.primary}" stroke-width="5"/>
        <path d="M112 194 Q154 180 192 194 M208 194 Q246 180 288 194" fill="none" stroke="${p.secondary}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="200" cy="134" r="30" fill="${p.accent}"/>
        <circle cx="200" cy="134" r="14" fill="${p.surface}"/>
      </g>`;
    case 'time':
      return `<g${transform}>
        <circle cx="200" cy="144" r="78" fill="${p.surface}" stroke="${p.primary}" stroke-width="10"/>
        <circle cx="200" cy="144" r="8" fill="${p.ink}"/>
        <line x1="200" y1="144" x2="200" y2="92" stroke="${p.ink}" stroke-width="7" stroke-linecap="round"/>
        <line x1="200" y1="144" x2="242" y2="160" stroke="${p.accent}" stroke-width="6" stroke-linecap="round"/>
        <rect x="174" y="42" width="52" height="14" rx="7" fill="${p.secondary}"/>
        <path d="M88 124 L110 132 M80 152 L106 152 M294 132 L316 124 M298 152 L324 152" stroke="${p.accent}" stroke-width="6" stroke-linecap="round"/>
      </g>`;
    case 'work':
      return `<g${transform}>
        <rect x="78" y="64" width="244" height="138" rx="16" fill="${p.surface}" stroke="${p.primary}" stroke-width="6"/>
        <rect x="102" y="88" width="76" height="44" rx="8" fill="${p.orb}"/>
        <rect x="192" y="88" width="54" height="44" rx="8" fill="${p.ground}"/>
        <rect x="260" y="88" width="38" height="44" rx="8" fill="${p.secondary}" opacity="0.5"/>
        <path d="M108 168 L152 146 L196 162 L254 128 L292 144" fill="none" stroke="${p.secondary}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="144" cy="232" r="18" fill="${p.primary}"/>
        <circle cx="200" cy="226" r="20" fill="${p.accent}"/>
        <circle cx="256" cy="232" r="18" fill="${p.secondary}"/>
      </g>`;
    case 'food':
      return `<g${transform}>
        <ellipse cx="200" cy="218" rx="116" ry="16" fill="${p.ink}" opacity="0.12"/>
        <path d="M104 154 H296 C292 204 252 220 200 220 C148 220 108 204 104 154 Z" fill="${p.primary}"/>
        <path d="M116 146 C134 108 266 108 284 146 Z" fill="${p.accent}"/>
        <circle cx="200" cy="106" r="11" fill="${p.ink}"/>
        <path d="M164 88 C156 72 174 62 166 46 M200 80 C192 64 210 54 202 38 M236 88 C228 72 246 62 238 46" fill="none" stroke="${p.secondary}" stroke-width="5" stroke-linecap="round"/>
      </g>`;
    case 'conversation':
      return `<g${transform}>
        <rect x="64" y="64" width="154" height="92" rx="22" fill="${p.primary}"/>
        <polygon points="104,156 132,156 96,184" fill="${p.primary}"/>
        <circle cx="116" cy="110" r="10" fill="${p.surface}"/>
        <circle cx="144" cy="110" r="10" fill="${p.surface}"/>
        <circle cx="172" cy="110" r="10" fill="${p.surface}"/>
        <rect x="184" y="114" width="154" height="92" rx="22" fill="${p.accent}"/>
        <polygon points="274,206 302,206 310,234" fill="${p.accent}"/>
        <path d="M220 156 H302 M220 176 H276" stroke="${p.surface}" stroke-width="8" stroke-linecap="round"/>
      </g>`;
    case 'outdoor':
      return `<g${transform}>
        <path d="M0 220 L118 118 L216 206 L296 132 L400 220 V280 H0 Z" fill="${p.secondary}"/>
        <path d="M164 220 L264 136 L364 220 Z" fill="${p.primary}" opacity="0.85"/>
        <path d="M0 226 Q200 198 400 226 V280 H0 Z" fill="${p.ground}"/>
        <circle cx="122" cy="198" r="16" fill="${p.accent}"/>
        <rect x="118" y="210" width="8" height="28" rx="4" fill="${p.ink}"/>
      </g>`;
    default:
      return `<g${transform}>
        <rect x="86" y="76" width="228" height="142" rx="24" fill="${p.surface}" stroke="${p.primary}" stroke-width="6"/>
        <circle cx="164" cy="146" r="38" fill="${p.accent}"/>
        <polygon points="214,184 252,108 290,184" fill="${p.secondary}"/>
        <circle cx="252" cy="96" r="12" fill="${p.primary}"/>
        <path d="M62 112 L74 112 M326 178 L338 178 M200 44 L200 56" stroke="${p.accent}" stroke-width="6" stroke-linecap="round"/>
      </g>`;
  }
}

export function synthesizeSceneVector({
  sentence,
  style,
  customTweak = '',
  variation = 0,
}) {
  const styleId = normalizeStyleId(style);
  const styleSpec = VECTOR_STYLES[styleId];
  const p = styleSpec.palette;

  const combined = `${sentence} ${customTweak}`.trim();
  const motif = detectMotif(combined);
  const seed = hashString(`${combined}#${variation}`);
  const flipX = seed % 2 === 1;
  const orbX = flipX ? 86 : 316;
  const orbY = 64 + (seed % 18);

  const { suggestedTags, suggestedNote } = detectTagsAndNote(sentence, motif);

  const motifLabel = {
    coffee: 'a warm coffee cup with rising steam',
    transit: 'a departing train along a station platform',
    travel: 'a climbing airplane with travel luggage',
    weather: 'rain clouds pouring over a bright umbrella',
    reading: 'an open book illuminated under a warm glow',
    time: 'a bold clock face with motion accents',
    work: 'a collaborative whiteboard and rising progress chart',
    food: 'a steaming home-cooked pot on a counter',
    conversation: 'overlapping dialogue speech bubbles',
    outdoor: 'layered hills and fresh outdoor scenery',
    'abstract-spark': 'a geometric memory anchor composition',
  }[motif];

  const visualPrompt = customTweak
    ? `${styleSpec.label} zero-text vector scene featuring ${motifLabel}, customized with: ${customTweak.trim()}.`
    : `${styleSpec.label} zero-text vector scene featuring ${motifLabel} to visually anchor the English sentence.`;

  const motifSvg = buildMotifLayers(motif, p, flipX);
  const rawSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
  <rect width="400" height="280" rx="20" fill="${p.bg}"/>
  <circle cx="${orbX}" cy="${orbY}" r="36" fill="${p.orb}" opacity="0.85"/>
  <circle cx="${orbX === 86 ? 334 : 68}" cy="228" r="24" fill="${p.sky}" opacity="0.7"/>
  ${motifSvg}
</svg>`;

  return {
    engine: 'instant-scene',
    model: 'instant-scene-v1',
    style: styleId,
    visualPrompt: visualPrompt.slice(0, 500),
    svg: sanitizeServerSvg(rawSvg),
    suggestedTags,
    suggestedNote,
  };
}
