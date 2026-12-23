import { ArrowLeft, Loader2, Mic, MicOff, Send, Settings, Square, Trash2, Volume2 } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { getVoiceLanguageMeta, I18N } from '../i18n';
import {
  extractQueryAfterWakeWord,
  getSpeechRecognitionCtor,
  matchesWakeWord,
  type SpeechRecognitionLike,
  useSpeechSynthesis,
} from '../hooks/useSpeech';
import { sendToLumix } from '../services/lumixApi';
import type { ChatMessage, Lang, OrbState, VoiceSettings } from '../types';
import { LangSwitch } from './LangSwitch';
import { LumixOrb } from './LumixOrb';

interface LumixAssistantOverlayProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  voiceSettings: VoiceSettings;
  onOpenSettings: () => void;
  onClose: () => void;
}

function createMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function LumixAssistantOverlay({
  lang,
  onLangChange,
  voiceSettings,
  onOpenSettings,
  onClose,
}: LumixAssistantOverlayProps) {
  const t = I18N[lang];
  const { isSpeaking, isLoadingAudio, speakingId, speak, stop: stopSpeech } = useSpeechSynthesis();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const speechSupported = getSpeechRecognitionCtor() !== null;

  // Refs to keep callbacks fresh across async SpeechRecognition events
  const activeRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeRestartTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const isListeningRef = useRef(false);
  const isThinkingRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const wakeEnabledRef = useRef(false);
  const langRef = useRef<Lang>(lang);
  const voiceSettingsRef = useRef<VoiceSettings>(voiceSettings);
  const messagesRef = useRef<ChatMessage[]>([]);
  const finalCaptureRef = useRef('');
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    voiceSettingsRef.current = voiceSettings;
  }, [voiceSettings]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  useEffect(() => {
    isThinkingRef.current = isThinking;
  }, [isThinking]);

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  useEffect(() => {
    wakeEnabledRef.current = wakeWordEnabled;
  }, [wakeWordEnabled]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isThinking, interimText]);

  const stopWakeListener = useCallback(() => {
    if (wakeRestartTimerRef.current !== null) {
      window.clearTimeout(wakeRestartTimerRef.current);
      wakeRestartTimerRef.current = null;
    }
    if (wakeRecognitionRef.current) {
      const rec = wakeRecognitionRef.current;
      wakeRecognitionRef.current = null;
      rec.onend = null;
      rec.onerror = null;
      rec.onresult = null;
      try {
        rec.abort();
      } catch {
        // Ignore abort errors
      }
    }
  }, []);

  const stopActiveCapture = useCallback(() => {
    if (activeRecognitionRef.current) {
      const rec = activeRecognitionRef.current;
      activeRecognitionRef.current = null;
      try {
        rec.stop();
      } catch {
        // Ignore stop errors
      }
    }
    if (mountedRef.current) {
      setIsListening(false);
      setInterimText('');
    }
  }, []);

  const startWakeListenerRef = useRef<() => void>(() => {});
  const startActiveCaptureRef = useRef<() => void>(() => {});

  const scheduleWakeResume = useCallback((delayMs = 550) => {
    if (!mountedRef.current || !wakeEnabledRef.current) return;
    if (wakeRestartTimerRef.current !== null) {
      window.clearTimeout(wakeRestartTimerRef.current);
    }
    wakeRestartTimerRef.current = window.setTimeout(() => {
      wakeRestartTimerRef.current = null;
      if (
        mountedRef.current &&
        wakeEnabledRef.current &&
        !isListeningRef.current &&
        !isThinkingRef.current &&
        !isSpeakingRef.current
      ) {
        startWakeListenerRef.current();
      }
    }, delayMs);
  }, []);

  const sendAssistantPrompt = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) {
        scheduleWakeResume(400);
        return;
      }

      stopWakeListener();
      setStatusNotice(null);
      setInterimText('');

      const userMsg: ChatMessage = {
        id: createMessageId(),
        role: 'user',
        text: cleaned,
        timestamp: new Date().toISOString(),
      };

      const historyForCall = [...messagesRef.current];
      setMessages((prev) => [...prev, userMsg]);
      setIsThinking(true);
      isThinkingRef.current = true;

      const currentLang = langRef.current;
      const currentVoiceSettings = voiceSettingsRef.current;
      const strings = I18N[currentLang];

      try {
        const result = await sendToLumix({
          message: cleaned,
          lang: currentLang,
          voiceLang: currentVoiceSettings.voiceLang,
          mode: 'assistant',
          history: historyForCall,
        });

        const replyText = result.reply?.trim() || strings.networkError;
        const assistantId = createMessageId();
        const assistantMsg: ChatMessage = {
          id: assistantId,
          role: 'assistant',
          text: replyText,
          timestamp: new Date().toISOString(),
        };

        if (mountedRef.current) {
          setMessages((prev) => [...prev, assistantMsg]);
          setIsThinking(false);
          isThinkingRef.current = false;
        }

        isSpeakingRef.current = true;
        await speak(replyText, voiceSettingsRef.current, assistantId);
        isSpeakingRef.current = false;
      } catch (err) {
        const msg = err instanceof Error ? err.message : strings.networkError;
        if (mountedRef.current) {
          setMessages((prev) => [
            ...prev,
            {
              id: createMessageId(),
              role: 'assistant',
              text: msg,
              timestamp: new Date().toISOString(),
              isError: true,
            },
          ]);
          setIsThinking(false);
          isThinkingRef.current = false;
        }
      } finally {
        scheduleWakeResume(650);
      }
    },
    [scheduleWakeResume, speak, stopWakeListener]
  );

  const startActiveCapture = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    const strings = I18N[langRef.current];
    if (!Ctor) {
      setStatusNotice(strings.speechUnsupported);
      return;
    }

    stopWakeListener();
    stopSpeech();
    setStatusNotice(null);
    setInterimText('');
    finalCaptureRef.current = '';

    const recognition = new Ctor();
    recognition.lang = voiceSettingsRef.current.voiceLang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      if (mountedRef.current) {
        setIsListening(true);
        isListeningRef.current = true;
      }
    };

    recognition.onresult = (event) => {
      let interim = '';
      let finalText = finalCaptureRef.current;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalText += (finalText ? ' ' : '') + piece.trim();
        } else {
          interim += piece;
        }
      }
      finalCaptureRef.current = finalText;
      if (mountedRef.current) {
        setInterimText((finalText + ' ' + interim).trim());
      }
    };

    recognition.onerror = (event) => {
      if (mountedRef.current) {
        setIsListening(false);
        isListeningRef.current = false;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setStatusNotice(strings.micPermissionDenied);
          setWakeWordEnabled(false);
          wakeEnabledRef.current = false;
        } else if (event.error === 'no-speech') {
          setStatusNotice(strings.noVoiceDetected);
        }
      }
    };

    recognition.onend = () => {
      activeRecognitionRef.current = null;
      if (!mountedRef.current) return;
      setIsListening(false);
      isListeningRef.current = false;
      const captured = finalCaptureRef.current.trim();
      finalCaptureRef.current = '';
      if (captured) {
        void sendAssistantPrompt(captured);
      } else {
        setInterimText('');
        scheduleWakeResume(650);
      }
    };

    activeRecognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      isListeningRef.current = false;
      setStatusNotice(strings.speechUnsupported);
    }
  }, [scheduleWakeResume, sendAssistantPrompt, stopSpeech, stopWakeListener]);

  const startWakeListener = useCallback(() => {
    if (!mountedRef.current || !wakeEnabledRef.current) return;
    if (isListeningRef.current || isThinkingRef.current || isSpeakingRef.current) return;

    const Ctor = getSpeechRecognitionCtor();
    const strings = I18N[langRef.current];
    if (!Ctor) {
      setStatusNotice(strings.wakeWordUnsupported);
      setWakeWordEnabled(false);
      wakeEnabledRef.current = false;
      return;
    }

    stopWakeListener();

    const recognition = new Ctor();
    recognition.lang = voiceSettingsRef.current.voiceLang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let triggered = false;

    recognition.onresult = (event) => {
      if (triggered || !wakeEnabledRef.current) return;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const phrase = res[0]?.transcript ?? '';
        if (!matchesWakeWord(phrase)) continue;

        const remainder = extractQueryAfterWakeWord(phrase);
        // Wait for final chunk if user appears to be mid-sentence after wake word
        if (remainder.length > 3 && !res.isFinal) {
          continue;
        }

        triggered = true;
        stopWakeListener();

        if (remainder.length > 2) {
          void sendAssistantPrompt(remainder);
        } else {
          void (async () => {
            const currentSettings = voiceSettingsRef.current;
            const greeting = getVoiceLanguageMeta(currentSettings.voiceLang).wakeGreeting;
            isSpeakingRef.current = true;
            await speak(greeting, currentSettings);
            isSpeakingRef.current = false;
            if (mountedRef.current && wakeEnabledRef.current) {
              startActiveCaptureRef.current();
            }
          })();
        }
        return;
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        if (mountedRef.current) {
          setStatusNotice(I18N[langRef.current].micPermissionDenied);
          setWakeWordEnabled(false);
          wakeEnabledRef.current = false;
        }
        stopWakeListener();
      }
    };

    recognition.onend = () => {
      wakeRecognitionRef.current = null;
      if (!triggered) {
        scheduleWakeResume(450);
      }
    };

    wakeRecognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      wakeRecognitionRef.current = null;
    }
  }, [scheduleWakeResume, sendAssistantPrompt, speak, stopWakeListener]);

  useEffect(() => {
    startWakeListenerRef.current = startWakeListener;
  }, [startWakeListener]);

  useEffect(() => {
    startActiveCaptureRef.current = startActiveCapture;
  }, [startActiveCapture]);

  // Start/stop wake-word listener when toggle or voice language changes
  useEffect(() => {
    if (wakeWordEnabled) {
      stopWakeListener();
      startWakeListener();
    } else {
      stopWakeListener();
    }
  }, [wakeWordEnabled, lang, voiceSettings.voiceLang, startWakeListener, stopWakeListener]);

  // Cleanup everything on unmount
  useEffect(() => {
    mountedRef.current = true;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      mountedRef.current = false;
      window.removeEventListener('keydown', onKeyDown);
      stopWakeListener();
      stopActiveCapture();
      stopSpeech();
    };
  }, [onClose, stopActiveCapture, stopSpeech, stopWakeListener]);

  const handleOrbClick = () => {
    if (isThinking) return;
    if (isSpeaking) {
      stopSpeech();
      scheduleWakeResume(450);
      return;
    }
    if (isListening) {
      stopActiveCapture();
      return;
    }
    startActiveCapture();
  };

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isThinking) return;
    const text = inputText;
    setInputText('');
    stopActiveCapture();
    stopSpeech();
    void sendAssistantPrompt(text);
  };

  const handleReplaySpeech = (msg: ChatMessage) => {
    if ((isSpeaking || isLoadingAudio) && speakingId === msg.id) {
      stopSpeech();
      scheduleWakeResume(450);
      return;
    }
    stopWakeListener();
    void (async () => {
      isSpeakingRef.current = true;
      await speak(msg.text, voiceSettingsRef.current, msg.id);
      isSpeakingRef.current = false;
      scheduleWakeResume(500);
    })();
  };

  const handleToggleWakeWord = () => {
    if (!speechSupported) {
      setStatusNotice(t.wakeWordUnsupported);
      return;
    }
    setStatusNotice(null);
    setWakeWordEnabled((prev) => !prev);
  };

  const orbState: OrbState = isThinking
    ? 'thinking'
    : isSpeaking
      ? 'speaking'
      : isListening
        ? 'listening'
        : wakeWordEnabled
          ? 'wake'
          : 'idle';

  const stateCaption =
    orbState === 'thinking'
      ? t.stateThinking
      : orbState === 'speaking'
        ? t.stateSpeaking
        : orbState === 'listening'
          ? t.stateListening
          : orbState === 'wake'
            ? t.stateWake
            : t.stateIdle;

  const hasConversation = messages.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lumix"
      className="lumix-bg-glow fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden"
    >
      {/* Header (shrink-0): Back/Close, Lumix title, RU/KZ switch */}
      <header className="lumix-glass-strong pt-safe shrink-0 border-b">
        <div className="mx-auto flex h-[58px] w-full max-w-3xl items-center justify-between gap-3 px-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            aria-label={t.backToTasks}
            title={t.backToTasks}
            className="flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-2.5 text-slate-200 transition hover:bg-white/[0.1] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6382FF]/70"
          >
            <ArrowLeft className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span className="hidden text-xs font-medium sm:inline">{t.backToTasks}</span>
          </button>

          <span className="font-display whitespace-nowrap shrink-0 text-lg font-semibold tracking-tight text-white">
            Lumix
          </span>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {hasConversation && (
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setMessages([]);
                }}
                aria-label={t.clearChat}
                title={t.clearChat}
                className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 transition hover:bg-white/[0.1] hover:text-slate-100"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <LangSwitch lang={lang} onChange={onLangChange} />
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={t.settingsOpen}
              title={t.settingsOpen}
              className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-slate-300 transition hover:border-white/20 hover:bg-white/[0.1] hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6382FF]/70"
            >
              <Settings className="h-[17px] w-[17px]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Center Scrollable Content Area (flex-1 overflow-y-auto) */}
      <div className="lumix-scroll flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 pt-5 pb-6 sm:px-6">
          {/* Luminous Orb + Wake-word Toggle */}
          <div
            className={`flex flex-col items-center text-center transition-all duration-300 ${
              hasConversation ? 'pb-5' : 'my-auto py-4'
            }`}
          >
            <LumixOrb
              state={orbState}
              onClick={handleOrbClick}
              ariaLabel={isListening ? t.stopMic : t.startMic}
              compact={hasConversation}
            />

            <p className="mt-5 text-sm font-medium text-slate-200">{stateCaption}</p>

            {/* Wake-word activation toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={wakeWordEnabled}
              onClick={handleToggleWakeWord}
              className={`mt-4 inline-flex min-h-[44px] items-center gap-3 rounded-2xl border px-3.5 py-2 text-left transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8CA6FF] ${
                wakeWordEnabled
                  ? 'border-[#8CA6FF]/40 bg-[#6382FF]/15 text-white shadow-[0_0_20px_rgba(99,130,255,0.2)]'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.07]'
              }`}
            >
              <span
                className={`relative flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
                  wakeWordEnabled
                    ? 'bg-gradient-to-r from-[#5B7CFA] to-[#8B5CF6]'
                    : 'bg-white/15'
                }`}
              >
                <span
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
                    wakeWordEnabled ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
              <span className="flex flex-col">
                <span className="text-xs font-semibold leading-tight">{t.wakeWordToggleLabel}</span>
                <span className="text-[11px] leading-tight text-slate-400">
                  {t.wakeWordToggleHint}
                </span>
              </span>
            </button>

            {statusNotice && (
              <p className="mt-3 max-w-sm rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                {statusNotice}
              </p>
            )}

            {/* Empty-state suggestions (pure conversation, NO task saving) */}
            {!hasConversation && !interimText && (
              <div className="mt-7 w-full max-w-md space-y-2">
                <h2 className="font-display text-lg font-semibold text-white">
                  {t.assistantEmptyTitle}
                </h2>
                <p className="text-xs leading-relaxed text-slate-400">{t.assistantEmptyHint}</p>
                <div className="flex flex-col gap-2 pt-3">
                  {t.assistantSuggestions.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => {
                        void sendAssistantPrompt(prompt);
                      }}
                      className="lumix-glass min-h-[44px] rounded-2xl px-4 py-2.5 text-left text-xs text-slate-200 transition hover:border-[#8CA6FF]/40 hover:bg-white/[0.08] active:scale-[0.99]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Conversation History */}
          {(hasConversation || interimText) && (
            <div className="flex flex-col gap-3">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isThisSpeaking = isSpeaking && speakingId === msg.id;
                const isThisLoading = isLoadingAudio && speakingId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className={`animate-lumix-enter flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-3xl px-4 py-3 text-[15px] leading-relaxed sm:max-w-[78%] ${
                        isUser
                          ? 'border border-[#8CA6FF]/30 bg-gradient-to-br from-[#5B7CFA]/32 to-[#8B5CF6]/28 text-white'
                          : msg.isError
                            ? 'border border-rose-400/30 bg-rose-500/12 text-rose-100'
                            : 'lumix-glass text-[#F4F6FB]'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                      {!isUser && !msg.isError && (
                        <button
                          type="button"
                          onClick={() => handleReplaySpeech(msg)}
                          className="mt-2.5 inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-2.5 text-xs font-medium text-slate-300 transition hover:border-[#8CA6FF]/40 hover:bg-white/[0.1] hover:text-white active:scale-95"
                        >
                          {isThisLoading ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#A5B8FF]" aria-hidden="true" />
                              <span>{t.testSoundLoading}</span>
                            </>
                          ) : isThisSpeaking ? (
                            <>
                              <Square className="h-3 w-3 fill-current text-[#A5B8FF]" aria-hidden="true" />
                              <span>{t.stopSpeech}</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5 text-[#A5B8FF]" aria-hidden="true" />
                              <span>{t.repeatSpeech}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {interimText && (
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-3xl border border-[#8CA6FF]/25 bg-[#6382FF]/12 px-4 py-2.5 text-sm text-slate-200">
                    <span className="mr-1.5 text-xs font-medium text-[#A5B8FF]">
                      {t.interimLabel}:
                    </span>
                    {interimText}
                  </div>
                </div>
              )}

              {isThinking && (
                <div className="flex justify-start">
                  <div className="lumix-glass inline-flex items-center gap-2 rounded-3xl px-4 py-3 text-xs text-slate-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#8CA6FF]" />
                    <span>{t.stateThinking}</span>
                  </div>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Composer Bar (shrink-0 + safe-area-inset-bottom) */}
      <footer className="lumix-glass-strong pb-safe shrink-0 border-t pt-3">
        <form
          onSubmit={handleTextSubmit}
          className="mx-auto flex w-full max-w-3xl items-center gap-2 px-3 sm:px-6"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={t.assistantInputPlaceholder}
            className="min-h-[46px] min-w-0 flex-1 rounded-2xl border border-white/10 bg-[#0B0D12]/80 px-4 text-sm text-white placeholder:text-slate-500 transition focus:border-[#6382FF]/65 focus:outline-none focus:ring-2 focus:ring-[#6382FF]/25"
          />

          <button
            type="button"
            onClick={handleOrbClick}
            disabled={isThinking}
            aria-label={isListening ? t.stopMic : t.startMic}
            title={isListening ? t.stopMic : t.startMic}
            className={`flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl border transition active:scale-95 disabled:opacity-50 ${
              isListening
                ? 'border-[#8CA6FF] bg-gradient-to-br from-[#5B7CFA] to-[#8B5CF6] text-white shadow-[0_0_20px_rgba(99,130,255,0.5)]'
                : 'border-white/12 bg-white/[0.06] text-[#A5B8FF] hover:border-[#8CA6FF]/45 hover:bg-white/[0.1]'
            }`}
          >
            {isListening ? (
              <MicOff className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Mic className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          <button
            type="submit"
            disabled={!inputText.trim() || isThinking}
            aria-label={t.sendMessage}
            title={t.sendMessage}
            className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5B7CFA] to-[#8B5CF6] text-white shadow-[0_4px_18px_rgba(99,130,255,0.38)] transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </form>
      </footer>
    </div>
  );
}
