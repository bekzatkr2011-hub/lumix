import {
  Bell,
  BellOff,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDefaultDateTimeLocal, I18N } from '../i18n';
import {
  getSpeechRecognitionCtor,
  matchesFarewellPhrase,
  type SpeechRecognitionLike,
  useSpeechSynthesis,
} from '../hooks/useSpeech';
import type { NotificationStatus } from '../hooks/useNotifications';
import { sendToLumix } from '../services/lumixApi';
import type { Lang, TaskFilter, TaskItem, VoiceSettings } from '../types';
import { LangSwitch } from './LangSwitch';
import { PWAInstallButton } from './PWAInstallButton';
import { TaskCard } from './TaskCard';

interface OrganizerViewProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  voiceSettings: VoiceSettings;
  onOpenSettings: () => void;
  tasks: TaskItem[];
  onAddTask: (task: { title: string; datetimeISO: string; source: 'manual' | 'voice' }) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onClearCompleted: () => void;
  onOpenAssistant: () => void;
  notificationPermission: NotificationStatus;
  onRequestNotification: () => Promise<NotificationStatus>;
}

interface FeedbackBanner {
  type: 'success' | 'info' | 'error';
  text: string;
}

export function OrganizerView({
  lang,
  onLangChange,
  voiceSettings,
  onOpenSettings,
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onClearCompleted,
  onOpenAssistant,
  notificationPermission,
  onRequestNotification,
}: OrganizerViewProps) {
  const t = I18N[lang];
  const { speak, stop: stopSpeech } = useSpeechSynthesis();

  const [titleInput, setTitleInput] = useState('');
  const [dateTimeInput, setDateTimeInput] = useState(getDefaultDateTimeLocal);
  const [filter, setFilter] = useState<TaskFilter>('all');

  const [isListening, setIsListening] = useState(false);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef('');
  const silenceTimerRef = useRef<number | null>(null);
  const farewellStoppedRef = useRef(false);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearSilenceTimer();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore abort errors on unmount
        }
        recognitionRef.current = null;
      }
      stopSpeech();
    };
  }, [clearSilenceTimer, stopSpeech]);

  const activeCount = useMemo(() => tasks.filter((item) => !item.completed).length, [tasks]);
  const doneCount = useMemo(() => tasks.filter((item) => item.completed).length, [tasks]);

  const filteredTasks = useMemo(() => {
    const list = tasks.filter((item) => {
      if (filter === 'active') return !item.completed;
      if (filter === 'done') return item.completed;
      return true;
    });
    return [...list].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return Date.parse(a.datetimeISO) - Date.parse(b.datetimeISO);
    });
  }, [tasks, filter]);

  const processVoiceCommand = useCallback(
    async (transcript: string) => {
      const cleaned = transcript.trim();
      if (!cleaned) return;

      setIsProcessingVoice(true);
      setInterimTranscript('');
      setFeedback({ type: 'info', text: `${t.voiceProcessing} «${cleaned}»` });

      try {
        const result = await sendToLumix({
          message: cleaned,
          lang,
          voiceLang: voiceSettings.voiceLang,
          mode: 'organizer',
        });

        const reply = result.reply?.trim() || '';

        if (result.action === 'create_task' && result.task?.title && result.task?.datetimeISO) {
          onAddTask({
            title: result.task.title,
            datetimeISO: result.task.datetimeISO,
            source: 'voice',
          });
          const spoken = reply || `${t.taskCreatedToast}: ${result.task.title}`;
          setFeedback({ type: 'success', text: spoken });
          void speak(spoken, voiceSettings);
        } else {
          const message = reply || t.emptySubtitle;
          setFeedback({ type: 'info', text: message });
          void speak(message, voiceSettings);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : t.networkError;
        setFeedback({ type: 'error', text: msg });
      } finally {
        setIsProcessingVoice(false);
      }
    },
    [lang, onAddTask, speak, t, voiceSettings]
  );

  const stopVoiceCapture = useCallback(() => {
    clearSilenceTimer();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    setIsListening(false);
  }, [clearSilenceTimer]);

  const toggleVoiceCapture = useCallback(() => {
    if (isListening) {
      stopVoiceCapture();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setFeedback({ type: 'error', text: t.speechUnsupported });
      return;
    }

    stopSpeech();
    clearSilenceTimer();
    setFeedback(null);
    setInterimTranscript('');
    finalTranscriptRef.current = '';
    farewellStoppedRef.current = false;

    const recognition = new Ctor();
    recognition.lang = voiceSettings.voiceLang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    const resetTimer = () => {
      clearSilenceTimer();
      silenceTimerRef.current = window.setTimeout(() => {
        silenceTimerRef.current = null;
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {
            // Ignore stop errors
          }
        }
      }, 2600);
    };

    recognition.onstart = () => {
      setIsListening(true);
      resetTimer();
    };

    recognition.onresult = (event) => {
      resetTimer();
      let interim = '';
      let finalText = finalTranscriptRef.current;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalText += (finalText ? ' ' : '') + piece.trim();
        } else {
          interim += piece;
        }
      }

      const combined = `${finalText} ${interim}`.trim();
      if (matchesFarewellPhrase(combined)) {
        farewellStoppedRef.current = true;
        finalTranscriptRef.current = '';
        clearSilenceTimer();
        setInterimTranscript('');
        setIsListening(false);
        setFeedback({ type: 'info', text: t.sessionEndedFarewell });
        try {
          recognition.abort();
        } catch {
          // Ignore abort errors
        }
        return;
      }

      finalTranscriptRef.current = finalText;
      setInterimTranscript(combined);
    };

    recognition.onerror = (event) => {
      clearSilenceTimer();
      setIsListening(false);
      if (farewellStoppedRef.current) return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setFeedback({ type: 'error', text: t.micPermissionDenied });
      } else if (event.error === 'no-speech') {
        setFeedback({ type: 'info', text: t.noVoiceDetected });
      } else if (event.error !== 'aborted') {
        setFeedback({ type: 'error', text: t.noVoiceDetected });
      }
    };

    recognition.onend = () => {
      clearSilenceTimer();
      setIsListening(false);
      recognitionRef.current = null;
      if (farewellStoppedRef.current) {
        farewellStoppedRef.current = false;
        return;
      }
      const captured = finalTranscriptRef.current.trim();
      if (captured) {
        void processVoiceCommand(captured);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      clearSilenceTimer();
      setIsListening(false);
      setFeedback({ type: 'error', text: t.speechUnsupported });
    }
  }, [clearSilenceTimer, isListening, processVoiceCommand, stopSpeech, stopVoiceCapture, t, voiceSettings.voiceLang]);

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = titleInput.trim();
    if (!cleaned) return;

    const parsedMs = dateTimeInput ? Date.parse(dateTimeInput) : Number.NaN;
    const datetimeISO = !Number.isNaN(parsedMs)
      ? new Date(parsedMs).toISOString()
      : new Date(Date.now() + 3_600_000).toISOString();

    onAddTask({
      title: cleaned,
      datetimeISO,
      source: 'manual',
    });

    setTitleInput('');
    setDateTimeInput(getDefaultDateTimeLocal());
    setFeedback({ type: 'success', text: `${t.taskCreatedToast}: ${cleaned}` });
  };

  const handleNotificationToggle = async () => {
    await onRequestNotification();
  };

  return (
    <div className="lumix-bg-glow flex h-[100dvh] w-full flex-col overflow-hidden">
      {/* Header (shrink-0) */}
      <header className="lumix-glass-strong pt-safe shrink-0 border-b">
        <div className="mx-auto flex h-[58px] w-full max-w-5xl items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <img
              src="/icon.svg"
              alt="Lumix"
              className="h-7 w-7 shrink-0 rounded-xl shadow-[0_0_16px_rgba(99,130,255,0.4)] sm:h-8 sm:w-8"
            />
            <span className="font-display whitespace-nowrap shrink-0 text-[15px] font-semibold tracking-tight text-white sm:text-lg">
              Lumix
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <PWAInstallButton lang={lang} />
            <LangSwitch lang={lang} onChange={onLangChange} />
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={t.settingsOpen}
              title={t.settingsOpen}
              className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-slate-300 backdrop-blur-md transition hover:border-white/20 hover:bg-white/[0.1] hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6382FF]/70 sm:min-h-[38px] sm:min-w-[38px]"
            >
              <Settings className="h-[17px] w-[17px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                stopVoiceCapture();
                stopSpeech();
                onOpenAssistant();
              }}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-[#8CA6FF]/35 bg-gradient-to-r from-[#5B7CFA]/25 to-[#8B5CF6]/25 px-2.5 text-[11px] font-semibold text-[#EDF1FF] shadow-[0_0_20px_rgba(99,130,255,0.22)] backdrop-blur-md transition hover:border-[#A5B8FF]/55 hover:from-[#5B7CFA]/38 hover:to-[#8B5CF6]/38 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8CA6FF] sm:min-h-[38px] sm:gap-1.5 sm:px-3 sm:text-xs"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#A5B8FF]" aria-hidden="true" />
              <span>{t.askLumix}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Main Workspace (flex-1 overflow-y-auto) */}
      <main className="lumix-scroll pb-safe flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 pt-5 pb-6 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:px-6 lg:pt-7">
          {/* Left Panel: Heading, Notification Control, Task Composer */}
          <section className="flex flex-col gap-4 lg:col-span-5 lg:sticky lg:top-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-semibold tracking-tight text-white [text-wrap:balance] sm:text-[28px]">
                  {t.organizerTitle}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="tabular-nums">{t.tasksCountActive(activeCount)}</span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="tabular-nums">{t.tasksCountDone(doneCount)}</span>
                </div>
              </div>

              {notificationPermission !== 'unsupported' && (
                <button
                  type="button"
                  onClick={() => {
                    void handleNotificationToggle();
                  }}
                  title={
                    notificationPermission === 'granted'
                      ? t.notificationsOn
                      : notificationPermission === 'denied'
                        ? t.notificationsBlocked
                        : t.notificationsEnable
                  }
                  aria-label={
                    notificationPermission === 'granted'
                      ? t.notificationsOn
                      : notificationPermission === 'denied'
                        ? t.notificationsBlocked
                        : t.notificationsEnable
                  }
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6382FF]/70 ${
                    notificationPermission === 'granted'
                      ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200'
                      : notificationPermission === 'denied'
                        ? 'border-white/10 bg-white/[0.04] text-slate-400'
                        : 'border-white/12 bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]'
                  }`}
                >
                  {notificationPermission === 'denied' ? (
                    <BellOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline lg:hidden xl:inline whitespace-nowrap">
                    {notificationPermission === 'granted'
                      ? t.notificationsOn
                      : notificationPermission === 'denied'
                        ? t.notificationsBlocked
                        : t.notificationsEnable}
                  </span>
                </button>
              )}
            </div>

            {/* Composer Card */}
            <form
              onSubmit={handleManualSubmit}
              className="lumix-glass flex flex-col gap-3 rounded-3xl p-4"
            >
              <label htmlFor="lumix-task-title" className="text-xs font-medium text-slate-300">
                {t.organizerHint}
              </label>

              <div className="flex items-center gap-2">
                <input
                  id="lumix-task-title"
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder={t.taskInputPlaceholder}
                  className="min-h-[46px] min-w-0 flex-1 rounded-2xl border border-white/10 bg-[#0B0D12]/70 px-3.5 text-sm text-white placeholder:text-slate-500 transition focus:border-[#6382FF]/60 focus:outline-none focus:ring-2 focus:ring-[#6382FF]/25"
                />

                <button
                  type="button"
                  onClick={toggleVoiceCapture}
                  disabled={isProcessingVoice}
                  aria-label={isListening ? t.voiceStop : t.voiceAddTitle}
                  title={isListening ? t.voiceStop : t.voiceAddTitle}
                  className={`relative flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl border transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8CA6FF] disabled:opacity-60 ${
                    isListening
                      ? 'border-[#8CA6FF] bg-gradient-to-br from-[#5B7CFA] to-[#8B5CF6] text-white shadow-[0_0_24px_rgba(99,130,255,0.6)]'
                      : 'border-white/12 bg-white/[0.06] text-[#A5B8FF] hover:border-[#8CA6FF]/45 hover:bg-white/[0.1]'
                  }`}
                >
                  {isListening && (
                    <span
                      aria-hidden="true"
                      className="animate-lumix-wave pointer-events-none absolute inset-0 rounded-2xl border border-[#8CA6FF]/60"
                    />
                  )}
                  {isProcessingVoice ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  ) : isListening ? (
                    <MicOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Mic className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {(isListening || interimTranscript) && (
                <div className="rounded-2xl border border-[#6382FF]/25 bg-[#6382FF]/10 px-3.5 py-2.5 text-xs text-slate-200">
                  <span className="font-semibold text-[#A5B8FF]">{t.voiceListening}</span>
                  {interimTranscript && <p className="mt-1 text-slate-200">{interimTranscript}</p>}
                </div>
              )}

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex min-w-0 flex-1 items-center">
                  <CalendarClock
                    className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="datetime-local"
                    aria-label={t.dateTimeLabel}
                    value={dateTimeInput}
                    onChange={(e) => setDateTimeInput(e.target.value)}
                    className="min-h-[44px] w-full rounded-2xl border border-white/10 bg-[#0B0D12]/70 py-2 pr-3 pl-9 font-mono text-xs text-slate-200 tabular-nums transition focus:border-[#6382FF]/60 focus:outline-none focus:ring-2 focus:ring-[#6382FF]/25"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!titleInput.trim()}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-gradient-to-r from-[#5B7CFA] to-[#8B5CF6] px-5 text-sm font-semibold text-white shadow-[0_6px_22px_rgba(99,130,255,0.3)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.addTask}</span>
                </button>
              </div>
            </form>

            {/* Feedback Banner from Voice / API / Manual Add */}
            {feedback && (
              <div
                role="status"
                className={`animate-lumix-enter flex items-start justify-between gap-2.5 rounded-2xl border px-3.5 py-3 text-xs leading-relaxed ${
                  feedback.type === 'success'
                    ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-100'
                    : feedback.type === 'error'
                      ? 'border-rose-400/25 bg-rose-500/10 text-rose-100'
                      : 'border-[#6382FF]/25 bg-[#6382FF]/10 text-slate-100'
                }`}
              >
                <p className="min-w-0 flex-1">{feedback.text}</p>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  aria-label={t.close}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg opacity-70 transition hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Quick Voice Command Examples */}
            <div className="hidden flex-col gap-2 lg:flex">
              <p className="text-xs text-slate-400">{t.examplesLabel}</p>
              <div className="flex flex-col gap-1.5">
                {t.quickExamples.map((example) => (
                  <button
                    key={example}
                    type="button"
                    disabled={isProcessingVoice}
                    onClick={() => {
                      void processVoiceCommand(example);
                    }}
                    className="flex min-h-[40px] items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-left text-xs text-slate-300 transition hover:border-[#8CA6FF]/35 hover:bg-white/[0.06] hover:text-white active:scale-[0.99] disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#8CA6FF]" aria-hidden="true" />
                    <span className="truncate">{example}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Right Panel: Filter Bar & Task List */}
          <section className="flex flex-col gap-3.5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="Filter tasks"
                className="inline-flex items-center rounded-xl border border-white/10 bg-white/[0.04] p-1"
              >
                {(
                  [
                    { id: 'all', label: t.filterAll },
                    { id: 'active', label: t.filterActive },
                    { id: 'done', label: t.filterDone },
                  ] as const
                ).map((tab) => {
                  const selected = filter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={selected}
                      onClick={() => setFilter(tab.id)}
                      className={`min-h-[34px] whitespace-nowrap shrink-0 rounded-lg px-3 text-xs font-medium transition-all duration-150 ${
                        selected
                          ? 'bg-white/[0.12] text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {doneCount > 0 && (
                <button
                  type="button"
                  onClick={onClearCompleted}
                  className="min-h-[36px] whitespace-nowrap shrink-0 rounded-lg px-2.5 text-xs font-medium text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-200"
                >
                  {t.clearCompleted}
                </button>
              )}
            </div>

            {filteredTasks.length === 0 ? (
              <div className="lumix-glass flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05]">
                  <CheckCircle2 className="h-6 w-6 text-[#8CA6FF]" aria-hidden="true" />
                </div>
                <h2 className="font-display text-base font-semibold text-white">{t.emptyTitle}</h2>
                <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-400">
                  {t.emptySubtitle}
                </p>

                <div className="mt-5 flex w-full max-w-sm flex-col gap-2 lg:hidden">
                  {t.quickExamples.slice(0, 2).map((example) => (
                    <button
                      key={example}
                      type="button"
                      disabled={isProcessingVoice}
                      onClick={() => {
                        void processVoiceCommand(example);
                      }}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 text-xs font-medium text-slate-200 transition hover:border-[#8CA6FF]/40 hover:bg-white/[0.08] active:scale-[0.98]"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#8CA6FF]" aria-hidden="true" />
                      <span className="truncate">{example}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {filteredTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    lang={lang}
                    onToggle={onToggleTask}
                    onDelete={onDeleteTask}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
