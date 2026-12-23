import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceLangCode, VoiceSettings } from '../types';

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
  const normalized = transcript
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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

export function getVoicesForLanguage(
  voices: SpeechSynthesisVoice[],
  voiceLang: VoiceLangCode
): SpeechSynthesisVoice[] {
  const target = voiceLang.toLowerCase();
  const prefix = target.split('-')[0];
  const exact = voices.filter((v) => v.lang.toLowerCase().replace('_', '-') === target);
  const sameBase = voices.filter((v) => {
    const normalized = v.lang.toLowerCase().replace('_', '-');
    return normalized !== target && normalized.startsWith(`${prefix}-`);
  });
  return [...exact, ...sameBase];
}

function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  voiceLang: VoiceLangCode,
  preferredURI?: string
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;

  if (preferredURI) {
    const exactURI = voices.find((v) => v.voiceURI === preferredURI);
    if (exactURI) return exactURI;
  }

  const matching = getVoicesForLanguage(voices, voiceLang);
  if (matching.length > 0) return matching[0];

  // Fallback to Russian voice for Kazakh if OS lacks a kk-KZ voice pack
  if (voiceLang === 'kk-KZ') {
    const ruFallback = voices.find((v) => v.lang.toLowerCase().startsWith('ru'));
    if (ruFallback) return ruFallback;
  }

  return null;
}

export function useAvailableVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, []);

  return voices;
}

export interface SpeakOptions {
  voiceLang: VoiceLangCode;
  voiceURI?: string;
  volume?: number;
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
    (text: string, options: VoiceSettings | SpeakOptions, id?: string): Promise<void> => {
      return new Promise((resolve) => {
        if (!isSupported || !text.trim()) {
          resolve();
          return;
        }

        const clampedVolume =
          typeof options.volume === 'number' && Number.isFinite(options.volume)
            ? Math.max(0, Math.min(1, options.volume))
            : 1;

        // If volume is muted to 0%, still honor mute cleanly without forcing audio
        window.speechSynthesis.cancel();
        const cleaned = text.replace(/[*_`#>]/g, '').trim();
        const utterance = new SpeechSynthesisUtterance(cleaned);
        utterance.lang = options.voiceLang;
        utterance.rate = 1.02;
        utterance.pitch = 1.0;
        utterance.volume = clampedVolume;

        const chosen = pickBestVoice(voicesRef.current, options.voiceLang, options.voiceURI);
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
