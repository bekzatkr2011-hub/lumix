import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceLangCode, VoicePersona, VoiceSettings } from '../types';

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

function normalizeSpeechText(input: string): string {
  return input
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const FAREWELL_PHRASES_RU = [
  'все давай',
  'все спасибо',
  'до свидания',
  'досвидания',
];

const FAREWELL_PHRASES_KZ = [
  'жақсы',
  'жаксы',
  'сау бол',
  'саубол',
  'рахмет',
  'рақмет',
  'рахмат',
];

const ALL_FAREWELL_PHRASES = [...FAREWELL_PHRASES_RU, ...FAREWELL_PHRASES_KZ];

function containsWordPhrase(normalizedText: string, phrase: string): boolean {
  const paddedText = ` ${normalizedText} `;
  return paddedText.includes(` ${phrase} `);
}

export function matchesFarewellPhrase(transcript: string): boolean {
  const normalized = normalizeSpeechText(transcript);
  if (!normalized) return false;
  return ALL_FAREWELL_PHRASES.some((phrase) => containsWordPhrase(normalized, phrase));
}

export function isLikelySpeakerEcho(candidate: string, assistantText: string): boolean {
  const normCandidate = normalizeSpeechText(candidate);
  const normAssistant = normalizeSpeechText(assistantText);
  if (!normCandidate || !normAssistant) return false;

  const candidateWords = normCandidate.split(' ').filter((w) => w.length >= 2);
  if (candidateWords.length === 0) return true;

  if (normAssistant.includes(normCandidate)) {
    return true;
  }

  let matched = 0;
  for (const word of candidateWords) {
    if (containsWordPhrase(normAssistant, word)) {
      matched += 1;
    }
  }
  return matched / candidateWords.length >= 0.6;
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

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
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
  voice?: VoicePersona;
  voiceLang: VoiceLangCode;
  voiceURI?: string;
  volume?: number;
  onPlaybackStart?: () => void;
}

export interface SpeakResult {
  source: 'gemini' | 'fallback' | 'cancelled';
}

export function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const mountedRef = useRef(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const isLocalSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const cleanupAudio = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current.src = '';
      } catch {
        // Ignore media teardown errors
      }
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (!isLocalSupported) {
      return () => {
        mountedRef.current = false;
        cleanupAudio();
      };
    }

    const loadVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices();
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);

    return () => {
      mountedRef.current = false;
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      window.speechSynthesis.cancel();
      cleanupAudio();
    };
  }, [cleanupAudio, isLocalSupported]);

  const stop = useCallback(() => {
    requestSeqRef.current += 1;
    cleanupAudio();
    if (isLocalSupported) {
      window.speechSynthesis.cancel();
    }
    if (mountedRef.current) {
      setIsLoadingAudio(false);
      setIsSpeaking(false);
      setSpeakingId(null);
    }
  }, [cleanupAudio, isLocalSupported]);

  const speakWithLocalFallback = useCallback(
    (
      cleanedText: string,
      options: VoiceSettings | SpeakOptions,
      clampedVolume: number,
      seq: number,
      id?: string
    ): Promise<SpeakResult> => {
      return new Promise((resolve) => {
        if (!isLocalSupported || seq !== requestSeqRef.current) {
          resolve({ source: 'cancelled' });
          return;
        }

        const voicePersona: VoicePersona = options.voice === 'ember' ? 'ember' : 'orbit';
        window.speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(cleanedText);
        utterance.lang = options.voiceLang;
        utterance.volume = clampedVolume;
        // Distinct timbre approximation for Orbit (calm/clean) vs Ember (warm/energetic)
        if (voicePersona === 'ember') {
          utterance.rate = 1.07;
          utterance.pitch = 1.06;
        } else {
          utterance.rate = 0.99;
          utterance.pitch = 0.96;
        }

        const chosen = pickBestVoice(voicesRef.current, options.voiceLang, options.voiceURI);
        if (chosen) {
          utterance.voice = chosen;
        }

        let settled = false;
        const finish = (source: SpeakResult['source']) => {
          if (settled) return;
          settled = true;
          if (mountedRef.current && seq === requestSeqRef.current) {
            setIsSpeaking(false);
            setSpeakingId(null);
          }
          resolve({ source });
        };

        utterance.onstart = () => {
          if (mountedRef.current && seq === requestSeqRef.current) {
            setIsSpeaking(true);
            setSpeakingId(id ?? null);
          }
          if (seq === requestSeqRef.current && 'onPlaybackStart' in options && options.onPlaybackStart) {
            options.onPlaybackStart();
          }
        };
        utterance.onend = () => finish('fallback');
        utterance.onerror = () => finish('fallback');

        try {
          window.speechSynthesis.speak(utterance);
          const approxMs = Math.max(4000, Math.min(28000, cleanedText.length * 140));
          window.setTimeout(() => {
            if (!window.speechSynthesis.speaking && !settled) {
              finish('fallback');
            }
          }, approxMs);
        } catch {
          finish('fallback');
        }
      });
    },
    [isLocalSupported]
  );

  const speak = useCallback(
    async (text: string, options: VoiceSettings | SpeakOptions, id?: string): Promise<SpeakResult> => {
      const cleaned = text.replace(/[*_`#>]/g, '').trim();
      if (!cleaned) {
        return { source: 'cancelled' };
      }

      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      cleanupAudio();
      if (isLocalSupported) {
        window.speechSynthesis.cancel();
      }

      const clampedVolume =
        typeof options.volume === 'number' && Number.isFinite(options.volume)
          ? Math.max(0, Math.min(1, options.volume))
          : 0.9;

      const voicePersona: VoicePersona = options.voice === 'ember' ? 'ember' : 'orbit';

      if (mountedRef.current) {
        setIsLoadingAudio(true);
        setSpeakingId(id ?? null);
      }

      // 1. Try server-side live Gemini TTS (/api/tts)
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: cleaned,
            voice: voicePersona,
            lang: options.voiceLang,
          }),
          signal: controller.signal,
        });

        if (seq !== requestSeqRef.current) {
          return { source: 'cancelled' };
        }

        if (res.ok) {
          const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
          if (data.audioBase64) {
            const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
            objectUrlRef.current = url;
            const audio = new Audio(url);
            audio.volume = clampedVolume;
            audioRef.current = audio;

            if (mountedRef.current) {
              setIsLoadingAudio(false);
              setIsSpeaking(true);
              setSpeakingId(id ?? null);
            }
            if ('onPlaybackStart' in options && options.onPlaybackStart) {
              options.onPlaybackStart();
            }

            return await new Promise<SpeakResult>((resolve) => {
              let done = false;
              const finish = (src: SpeakResult['source']) => {
                if (done) return;
                done = true;
                if (seq === requestSeqRef.current) {
                  cleanupAudio();
                  if (mountedRef.current) {
                    setIsSpeaking(false);
                    setSpeakingId(null);
                  }
                }
                resolve({ source: src });
              };

              audio.onended = () => finish('gemini');
              audio.onerror = () => finish('fallback');
              audio.play().catch(() => {
                // Autoplay blocked or decoding error -> gracefully fallback
                cleanupAudio();
                if (mountedRef.current && seq === requestSeqRef.current) {
                  setIsLoadingAudio(false);
                  setIsSpeaking(false);
                }
                void speakWithLocalFallback(cleaned, options, clampedVolume, seq, id).then(resolve);
              });
            });
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return { source: 'cancelled' };
        }
        // Soft fallback below
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        if (mountedRef.current && seq === requestSeqRef.current) {
          setIsLoadingAudio(false);
        }
      }

      if (seq !== requestSeqRef.current) {
        return { source: 'cancelled' };
      }

      // 2. Soft fallback to browser SpeechSynthesis with matching timbre & volume
      return await speakWithLocalFallback(cleaned, options, clampedVolume, seq, id);
    },
    [cleanupAudio, isLocalSupported, speakWithLocalFallback]
  );

  return { isSupported: true, isSpeaking, isLoadingAudio, speakingId, speak, stop };
}
