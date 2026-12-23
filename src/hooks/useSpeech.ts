import { useCallback, useEffect, useRef, useState } from 'react';
import { getLocaleCode } from '../i18n';
import type { Lang } from '../types';

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

export interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

export interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

export interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
  readonly message?: string;
}

export interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((ev: Event) => void) | null;
  onend: ((ev: Event) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const WAKE_WORD_PATTERNS = [
  'люмикс',
  'люмекс',
  'люмыкс',
  'лүмикс',
  'лумикс',
  'лю микс',
  'lumix',
  'lumics',
  'lumex',
];

export function matchesWakeWord(transcript: string): boolean {
  const normalized = transcript.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!normalized) return false;
  return WAKE_WORD_PATTERNS.some((pattern) => normalized.includes(pattern));
}

export function extractQueryAfterWakeWord(transcript: string): string {
  const lower = transcript.toLowerCase();
  for (const pattern of WAKE_WORD_PATTERNS) {
    const idx = lower.indexOf(pattern);
    if (idx !== -1) {
      return transcript.slice(idx + pattern.length).replace(/^[\s,.:;!?—-]+/, '').trim();
    }
  }
  return '';
}

function pickBestVoice(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const exactPrefix = lang === 'kz' ? 'kk' : 'ru';
  const exactMatch = voices.find((v) => v.lang.toLowerCase().startsWith(exactPrefix));
  if (exactMatch) return exactMatch;

  // Fallback to Russian voice for Kazakh if OS lacks a kk-KZ voice pack
  if (lang === 'kz') {
    const ruFallback = voices.find((v) => v.lang.toLowerCase().startsWith('ru'));
    if (ruFallback) return ruFallback;
  }
  return null;
}

export function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const mountedRef = useRef(true);

  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    mountedRef.current = true;
    if (!isSupported) return;

    const loadVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices();
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);

    return () => {
      mountedRef.current = false;
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      window.speechSynthesis.cancel();
    };
  }, [isSupported]);

  const stop = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    if (mountedRef.current) {
      setIsSpeaking(false);
      setSpeakingId(null);
    }
  }, [isSupported]);

  const speak = useCallback(
    (text: string, lang: Lang, id?: string): Promise<void> => {
      return new Promise((resolve) => {
        if (!isSupported || !text.trim()) {
          resolve();
          return;
        }

        window.speechSynthesis.cancel();
        const cleaned = text.replace(/[*_`#>]/g, '').trim();
        const utterance = new SpeechSynthesisUtterance(cleaned);
        utterance.lang = getLocaleCode(lang);
        utterance.rate = 1.02;
        utterance.pitch = 1.0;

        const chosen = pickBestVoice(voicesRef.current, lang);
        if (chosen) {
          utterance.voice = chosen;
        }

        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (mountedRef.current) {
            setIsSpeaking(false);
            setSpeakingId(null);
          }
          resolve();
        };

        utterance.onstart = () => {
          if (mountedRef.current) {
            setIsSpeaking(true);
            setSpeakingId(id ?? null);
          }
        };
        utterance.onend = finish;
        utterance.onerror = finish;

        try {
          window.speechSynthesis.speak(utterance);
          // Safety fallback in case a mobile browser skips onend
          const approxMs = Math.max(4000, Math.min(28000, cleaned.length * 140));
          window.setTimeout(() => {
            if (!window.speechSynthesis.speaking && !settled) {
              finish();
            }
          }, approxMs);
        } catch {
          finish();
        }
      });
    },
    [isSupported]
  );

  return { isSupported, isSpeaking, speakingId, speak, stop };
}
