import { stopSpeech } from './speech';

export type SpeechAccent = 'en-US' | 'en-GB';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): BrowserSpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionCtor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export interface SpeechSessionHandle {
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface SpeechSessionCallbacks {
  lang: SpeechAccent;
  onStart?: () => void;
  onTranscript: (payload: {
    finalText: string;
    interimText: string;
    combined: string;
  }) => void;
  onComplete: (finalTranscript: string) => void;
  onError: (friendlyMessage: string) => void;
  onEnd?: () => void;
}

function mapRecognitionError(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. Allow microphone access in your browser address bar and try again.';
    case 'audio-capture':
      return 'No microphone was detected. Check your audio input device and try again.';
    case 'no-speech':
      return 'No speech was heard. Tap the microphone and speak clearly toward your mic.';
    case 'network':
      return 'Speech recognition needs an active internet connection. Please check your network and retry.';
    case 'aborted':
      return '';
    default:
      return 'Could not capture speech cleanly. Please try speaking again.';
  }
}

export function createSpeechSession(
  callbacks: SpeechSessionCallbacks
): SpeechSessionHandle | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang = callbacks.lang;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let committedFinal = '';
  let latestCombined = '';
  let aborted = false;

  recognition.onstart = () => {
    committedFinal = '';
    latestCombined = '';
    aborted = false;
    callbacks.onStart?.();
  };

  recognition.onresult = (event) => {
    let interim = '';
    let finalChunk = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = result[0]?.transcript || '';
      if (result.isFinal) {
        finalChunk += `${text} `;
      } else {
        interim += text;
      }
    }
    if (finalChunk) {
      committedFinal = `${committedFinal} ${finalChunk}`.trim();
    }
    const combined = `${committedFinal} ${interim}`.trim();
    latestCombined = combined;
    callbacks.onTranscript({
      finalText: committedFinal,
      interimText: interim.trim(),
      combined,
    });
  };

  recognition.onerror = (event) => {
    if (aborted || event.error === 'aborted') return;
    const msg = mapRecognitionError(event.error);
    if (msg) callbacks.onError(msg);
  };

  recognition.onend = () => {
    callbacks.onEnd?.();
    if (!aborted && latestCombined.trim()) {
      callbacks.onComplete(latestCombined.trim());
    }
  };

  return {
    start: () => {
      // Stop any TTS playback first so the microphone never hears the app's voice.
      stopSpeech();
      aborted = false;
      try {
        recognition.start();
      } catch {
        callbacks.onError('Microphone is already active. Please wait a moment and try again.');
      }
    },
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore if already stopped
      }
    },
    abort: () => {
      aborted = true;
      try {
        recognition.abort();
      } catch {
        // Ignore if already stopped
      }
    },
  };
}
