import type { Lang } from '../types';

interface LangSwitchProps {
  lang: Lang;
  onChange: (lang: Lang) => void;
}

export function LangSwitch({ lang, onChange }: LangSwitchProps) {
  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex shrink-0 items-center rounded-xl border border-white/10 bg-white/[0.04] p-0.5 backdrop-blur-md"
    >
      {(['ru', 'kz'] as const).map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => onChange(code)}
            aria-pressed={active}
            className={`min-h-[34px] min-w-[32px] whitespace-nowrap shrink-0 rounded-[9px] px-2 text-xs font-semibold tracking-wide transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6382FF]/70 sm:min-w-[38px] sm:px-2.5 ${
              active
                ? 'bg-gradient-to-br from-[#5B7CFA]/85 to-[#8B5CF6]/85 text-white shadow-[0_2px_12px_rgba(99,130,255,0.35)]'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
