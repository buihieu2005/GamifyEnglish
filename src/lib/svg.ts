import DOMPurify from 'dompurify';

export const MAX_SVG_BYTES = 100_000;

export interface SvgSanitizeResult {
  svg: string;
  error?: string;
}

export function sanitizeSvg(rawInput: string): SvgSanitizeResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { svg: '' };
  }

  if (trimmed.length > MAX_SVG_BYTES) {
    return {
      svg: '',
      error: `SVG file is too large (${Math.round(trimmed.length / 1024)} KB). Please keep vectors under 100 KB.`,
    };
  }

  const cleaned = DOMPurify.sanitize(trimmed, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'audio', 'video'],
    FORBID_ATTR: [
      'onload',
      'onerror',
      'onclick',
      'onmouseover',
      'onfocus',
      'onblur',
      'href',
      'xlink:href',
    ],
  }).trim();

  if (!cleaned || !cleaned.toLowerCase().includes('<svg')) {
    return {
      svg: '',
      error: 'Could not find a valid <svg> root element in the provided file or snippet.',
    };
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(cleaned, 'image/svg+xml');
    const parseError = doc.querySelector('parsererror');
    const root = doc.documentElement;

    if (parseError || !root || root.tagName.toLowerCase() !== 'svg') {
      return {
        svg: '',
        error: 'The SVG markup has syntax errors and could not be parsed.',
      };
    }

    // Normalize dimensions so every vector scales crisply inside flashcard frames.
    if (!root.getAttribute('viewBox')) {
      const w = parseFloat(root.getAttribute('width') || '400') || 400;
      const h = parseFloat(root.getAttribute('height') || '300') || 300;
      root.setAttribute('viewBox', `0 0 ${w} ${h}`);
    }
    root.setAttribute('width', '100%');
    root.setAttribute('height', '100%');
    if (!root.getAttribute('preserveAspectRatio')) {
      root.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    }

    const serialized = new XMLSerializer().serializeToString(root);
    if (serialized.length > MAX_SVG_BYTES) {
      return {
        svg: '',
        error: 'Sanitized SVG exceeds the 100 KB storage limit.',
      };
    }
    return { svg: serialized };
  } catch {
    return {
      svg: '',
      error: 'Unable to parse SVG markup.',
    };
  }
}
