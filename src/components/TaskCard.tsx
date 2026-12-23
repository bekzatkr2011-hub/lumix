import { AlertCircle, Check, Clock, Mic, Trash2 } from 'lucide-react';
import { formatTaskDateTime, I18N } from '../i18n';
import type { Lang, TaskItem } from '../types';

interface TaskCardProps {
  task: TaskItem;
  lang: Lang;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

export function TaskCard({ task, lang, onToggle, onDelete }: TaskCardProps) {
  const t = I18N[lang];
  const { label: dateLabel, isOverdue } = formatTaskDateTime(task.datetimeISO, lang);
  const showOverdue = isOverdue && !task.completed;

  return (
    <article
      className={`animate-lumix-enter lumix-glass group flex items-start gap-2 rounded-2xl p-2 transition-all duration-150 ${
        task.completed ? 'opacity-65' : 'hover:border-white/[0.15] hover:bg-white/[0.065]'
      }`}
    >
      <button
        type="button"
        onClick={() => onToggle(task.id)}
        aria-label={task.completed ? t.markUndone : t.markDone}
        aria-pressed={task.completed}
        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6382FF]/70"
      >
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-full border transition-all duration-150 ${
            task.completed
              ? 'border-[#6382FF] bg-gradient-to-br from-[#5B7CFA] to-[#8B5CF6] text-white shadow-[0_0_12px_rgba(99,130,255,0.45)]'
              : 'border-white/25 bg-white/[0.03] group-hover:border-[#8CA6FF]/70'
          }`}
        >
          {task.completed && <Check className="h-3.5 w-3.5 stroke-[2.6]" aria-hidden="true" />}
        </span>
      </button>

      <div className="min-w-0 flex-1 py-2.5">
        <p
          className={`break-words text-[15px] font-medium leading-snug tracking-[0.005em] transition-colors ${
            task.completed ? 'text-slate-400 line-through decoration-slate-500' : 'text-[#F4F6FB]'
          }`}
        >
          {task.title}
        </p>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
          {dateLabel && (
            <span
              className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                showOverdue ? 'text-amber-300' : 'text-slate-400'
              }`}
            >
              {showOverdue ? (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#8CA6FF]" aria-hidden="true" />
              )}
              {dateLabel}
            </span>
          )}

          {showOverdue && (
            <>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="font-medium text-amber-300">{t.overdue}</span>
            </>
          )}

          {task.source === 'voice' && (
            <>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Mic className="h-3 w-3 shrink-0" aria-hidden="true" />
                Lumix
              </span>
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onDelete(task.id)}
        aria-label={t.deleteTask}
        title={t.deleteTask}
        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-rose-500/12 hover:text-rose-300 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
      >
        <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
    </article>
  );
}
