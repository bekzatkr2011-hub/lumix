import { Download, Share } from 'lucide-react';
import { useState } from 'react';
import { I18N } from '../i18n';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Lang } from '../types';

interface PWAInstallButtonProps {
  lang: Lang;
}

export function PWAInstallButton({ lang }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const t = I18N[lang];

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        title={t.installApp}
        aria-label={t.installApp}
        className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.05] px-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.1] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6382FF]/70 sm:px-3"
      >
        <Download className="h-4 w-4 shrink-0 text-[#8CA6FF]" aria-hidden="true" />
        <span className="hidden sm:inline">{t.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title={t.installIOS}
          aria-label={t.installIOS}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.05] px-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.1] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6382FF]/70 sm:px-3"
        >
          <Share className="h-3.5 w-3.5 shrink-0 text-[#8CA6FF]" aria-hidden="true" />
          <span className="hidden sm:inline">{t.installIOS}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="lumix-glass-strong w-full max-w-sm rounded-3xl border p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-display text-lg font-semibold text-white">{t.iosGuideTitle}</h3>
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-slate-300">
                <li>1. {t.iosGuideStep1}</li>
                <li>2. {t.iosGuideStep2}</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-gradient-to-r from-[#5B7CFA] to-[#8B5CF6] text-sm font-semibold text-white transition active:scale-[0.98]"
              >
                {t.close}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
