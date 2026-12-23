import { useCallback, useEffect, useRef, useState } from 'react';
import { I18N } from '../i18n';
import type { Lang, TaskItem } from '../types';

export type NotificationStatus = 'unsupported' | 'default' | 'granted' | 'denied';

function readPermission(): NotificationStatus {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

interface UseTaskNotificationsParams {
  tasks: TaskItem[];
  lang: Lang;
  onMarkNotified: (id: string) => void;
  onReminderToast: (task: TaskItem) => void;
}

export function useTaskNotifications({
  tasks,
  lang,
  onMarkNotified,
  onReminderToast,
}: UseTaskNotificationsParams) {
  const [permission, setPermission] = useState<NotificationStatus>(readPermission);
  const tasksRef = useRef(tasks);
  const langRef = useRef(lang);
  const markNotifiedRef = useRef(onMarkNotified);
  const toastRef = useRef(onReminderToast);

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    markNotifiedRef.current = onMarkNotified;
  }, [onMarkNotified]);

  useEffect(() => {
    toastRef.current = onReminderToast;
  }, [onReminderToast]);

  const requestPermission = useCallback(async (): Promise<NotificationStatus> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported';
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      return result;
    } catch {
      const current = readPermission();
      setPermission(current);
      return current;
    }
  }, []);

  useEffect(() => {
    const checkDueTasks = () => {
      const now = Date.now();
      const t = I18N[langRef.current];

      for (const task of tasksRef.current) {
        if (task.completed || task.notified) continue;
        const targetTime = Date.parse(task.datetimeISO);
        if (Number.isNaN(targetTime)) continue;

        // Fire when due time arrives (within past 24 hours so old cleared items don't spam)
        if (targetTime <= now && now - targetTime < 86_400_000) {
          markNotifiedRef.current(task.id);
          toastRef.current(task);

          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
              const notification = new Notification(t.notificationTitle, {
                body: task.title,
                icon: '/pwa-192x192.png',
                badge: '/pwa-192x192.png',
                tag: `lumix-task-${task.id}`,
              });
              notification.onclick = () => {
                window.focus();
                notification.close();
              };
            } catch {
              // Ignore Notification constructor errors on restricted mobile WebViews
            }
          }
        }
      }
    };

    checkDueTasks();
    const intervalId = window.setInterval(checkDueTasks, 10_000);
    return () => window.clearInterval(intervalId);
  }, []);

  return { permission, requestPermission };
}
