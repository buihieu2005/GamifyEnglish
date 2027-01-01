import { auth } from './firebase';

export type VectorStyleId =
  | 'flat-editorial'
  | 'warm-sunset'
  | 'minimal-line'
  | 'cozy-night';

export const VECTOR_STYLE_OPTIONS: Array<{
  id: VectorStyleId;
  label: string;
  swatch: string;
}> = [
  { id: 'flat-editorial', label: 'Flat Editorial', swatch: '#4F46E5' },
  { id: 'warm-sunset', label: 'Warm Sunset', swatch: '#EA580C' },
  { id: 'minimal-line', label: 'Minimal Line', swatch: '#0F172A' },
  { id: 'cozy-night', label: 'Cozy Night', swatch: '#312E81' },
];

export interface AiStatusResponse {
  serverGeminiConfigured: boolean;
  model: string;
}

export interface GeneratedVectorResponse {
  engine: 'gemini' | 'instant-scene';
  model: string;
  style: VectorStyleId;
  visualPrompt: string;
  svg: string;
  suggestedTags: string[];
  suggestedNote: string;
}

export async function fetchAiStatus(): Promise<AiStatusResponse> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) return { serverGeminiConfigured: false, model: 'gemini-helium' };
    return (await res.json()) as AiStatusResponse;
  } catch {
    return { serverGeminiConfigured: false, model: 'gemini-helium' };
  }
}

export async function generateAiVector(params: {
  sentence: string;
  style: VectorStyleId;
  customTweak?: string;
  existingNote?: string;
  variation?: number;
  sessionGeminiKey?: string;
}): Promise<GeneratedVectorResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (auth.currentUser) {
    const idToken = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${idToken}`;
    if (params.sessionGeminiKey?.trim()) {
      headers['X-Gemini-Api-Key'] = params.sessionGeminiKey.trim();
    }
  }

  const res = await fetch('/api/ai/generate-vector', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      sentence: params.sentence,
      style: params.style,
      customTweak: params.customTweak || '',
      existingNote: params.existingNote || '',
      variation: params.variation ?? 0,
    }),
  });

  const data = (await res.json()) as Partial<GeneratedVectorResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Could not generate vector artwork.');
  }
  return data as GeneratedVectorResponse;
}
