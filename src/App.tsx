import { Bell, WifiOff, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { LumixAssistantOverlay } from './components/LumixAssistantOverlay';
import { OrganizerView } from './components/OrganizerView';
import { useTaskNotifications } from './hooks/useNotifications';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { I18N } from './i18n';
import type { Lang, TaskItem } from './types';

const STORAGE_KEY_TASKS = 'lumix_tasks_v1';
const STORAGE_KEY_LANG = 'lumix_lang_v1';

function loadInitialTasks(): TaskItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_TASKS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TaskItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as TaskItem).id === 'string' &&
        typeof (item as TaskItem).title === 'string' &&
        typeof (item as TaskItem).datetimeISO === 'string'
    );
  } catch {
    return [];
  }
}

function loadInitialLang(): Lang {
  if (typeof window === 'undefined') return 'ru';
  const saved = window.localStorage.getItem(STORAGE_KEY_LANG);
  return saved === 'kz' ? 'kz' : 'ru';
}

export default function App() {
  const [lang, setLang] = useState<Lang>(loadInitialLang);
  const [tasks, setTasks] = useState<TaskItem[]>(loadInitialTasks);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [activeReminder, setActiveReminder] = useState<TaskItem | null>(null);
  const isOnline = useOnlineStatus();
  const t = I18N[lang];

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_TASKS, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota errors
    }
  }, [tasks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_LANG, lang);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.lang = lang === 'kz' ? 'kk' : 'ru';
  }, [lang]);

  const handleAddTask = useCallback(
    ({ title, datetimeISO, source }: { title: string; datetimeISO: string; source: 'manual' | 'voice' }) => {
      const newTask: TaskItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        title,
        datetimeISO,
        completed: false,
        notified: false,
        createdAt: new Date().toISOString(),
        source,
      };
      setTasks((prev) => [newTask, ...prev]);
    },
    []
  );

  const handleToggleTask = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
    );
  }, []);

  const handleDeleteTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearCompleted = useCallback(() => {
    setTasks((prev) => prev.filter((item) => !item.completed));
  }, []);

  const handleMarkNotified = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, notified: true } : item))
    );
  }, []);

  const handleReminderToast = useCallback((task: TaskItem) => {
    setActiveReminder(task);
  }, []);

  const { permission: notificationPermission, requestPermission } = useTaskNotifications({
    tasks,
    lang,
    onMarkNotified: handleMarkNotified,
    onReminderToast: handleReminderToast,
  });

  return (
    <>
      <OrganizerView
        lang={lang}
        onLangChange={setLang}
        tasks={tasks}
        onAddTask={handleAddTask}
        onToggleTask={handleToggleTask}
        onDeleteTask={handleDeleteTask}
        onClearCompleted={handleClearCompleted}
        onOpenAssistant={() => setIsAssistantOpen(true)}
        notificationPermission={notificationPermission}
        onRequestNotification={requestPermission}
      />

      {isAssistantOpen && (
        <LumixAssistantOverlay
          lang={lang}
          onLangChange={setLang}
          onClose={() => setIsAssistantOpen(false)}
        />
      )}

      {/* In-app reminder notification banner */}
      {activeReminder && (
        <div
          role="alert"
          className="animate-lumix-enter lumix-glass-strong fixed top-[70px] right-4 left-4 z-[60] mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-[#8CA6FF]/40 p-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#5B7CFA] to-[#8B5CF6] text-white">
            <Bell className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#A5B8FF]">{t.notificationTitle}</p>
            <p className="mt-0.5 text-sm font-medium text-white">{activeReminder.title}</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveReminder(null)}
            aria-label={t.close}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Offline indicator */}
      {!isOnline && (
        <div className="fixed bottom-4 left-1/2 z-[65] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-xl border border-amber-400/35 bg-amber-500/20 px-3.5 py-2 text-xs font-medium text-amber-100 backdrop-blur-md">
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t.offlineBanner}</span>
        </div>
      )}
    </>
  );
}
