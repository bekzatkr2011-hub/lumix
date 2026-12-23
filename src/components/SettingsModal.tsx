import { Check, ChevronDown, Play, Square, Volume1, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { getVoiceLanguageMeta, I18N, VOICE_LANGUAGES } from '../i18n';
import {
  getVoicesForLanguage,
  useAvailableVoices,
  useSpeechSynthesis,
} from '../hooks/useSpeech';
import type { Lang, VoiceLangCode, VoiceSettings } from '../types';

interface SettingsModalProps {
  uiLang: Lang;
  voiceSettings: VoiceSettings;
  onChange: (next: VoiceSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ uiLang, voiceSettings, onChange, onClose }: SettingsModalProps) {
  const t = I18N[uiLang];
  const allVoices = useAvailableVoices();
  const { isSpeaking, speak, stop } = useSpeechSynthesis();

  const matchingVoices = useMemo(
    () => getVoicesForLanguage(allVoices, voiceSettings.voiceLang),
    [allVoices, voiceSettings.voiceLang]
  );

  const activeLangMeta = getVoiceLanguageMeta(voiceSettings.voiceLang);
  const volumePercent = Math.round(Math.max(0, Math.min(1, voiceSettings.volume)) * 100);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stop();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stop();
    };
  }, [onClose, stop]);

  const handleSelectLanguage = (code: VoiceLangCode) => {
    stop();
    onChange({
      ...voiceSettings,
      voiceLang: code,
      voiceURI: '',
    });
  };

  const handleSelectVoice = (voiceURI: string) => {
    stop();
    onChange({
      ...voiceSettings,
      voiceURI,
    });
  };

  const handleVolumeChange = (percent: number) => {
    const nextVolume = Math.max(0, Math.min(100, percent)) / 100;
    onChange({
      ...voiceSettings,
      volume: nextVolume,
    });
  };

  const handleTestSound = () => {
    if (isSpeaking) {
      stop();
      return;
    }
    void speak(activeLangMeta.samplePhrase, voiceSettings, 'settings-test');
  };

  const VolumeIcon =
    volumePercent === 0 ? VolumeX : volumePercent < 50 ? Volume1 : Volume2;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lumix-settings-title"
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/72 p-3 backdrop-blur-md sm:items-center sm:p-6"
      onClick={() => {
        stop();
        onClose();
      }}
    >
      <div
        className="animate-lumix-modal lumix-glass-strong pb-safe flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header (shrink-0) */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <div className="min-w-0">
            <h2
              id="lumix-settings-title"
              className="font-display text-lg font-semibold tracking-tight text-white"
            >
              {t.settingsTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">{t.settingsSubtitle}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              stop();
              onClose();
            }}
            aria-label={t.close}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-slate-300 transition hover:bg-white/[0.1] hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8CA6FF]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content (flex-1 overflow-y-auto) */}
        <div className="lumix-scroll flex-1 overflow-y-auto px-5 py-4">
          <section>
            <h3 className="mb-2.5 text-xs font-medium text-slate-300">{t.voiceLangLabel}</h3>

            <div className="grid grid-cols-2 gap-2">
              {VOICE_LANGUAGES.map((item) => {
                const selected = voiceSettings.voiceLang === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => handleSelectLanguage(item.code)}
                    aria-pressed={selected}
                    className={`flex min-h-[54px] items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8CA6FF] ${
                      selected
                        ? 'border-[#8CA6FF]/55 bg-gradient-to-br from-[#5B7CFA]/25 to-[#8B5CF6]/22 text-white shadow-[0_0_20px_rgba(99,130,255,0.22)]'
                        : 'border-white/[0.08] bg-white/[0.03] text-slate-200 hover:border-white/16 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold leading-tight">
                        {item.name}
                      </span>
                      <span className="mt-0.5 block font-mono text-[11px] text-slate-400">
                        {item.code}
                      </span>
                    </span>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                        selected
                          ? 'border-[#A5B8FF] bg-gradient-to-br from-[#5B7CFA] to-[#8B5CF6] text-white'
                          : 'border-white/15 bg-transparent'
                      }`}
                    >
                      {selected && <Check className="h-3 w-3 stroke-[2.8]" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Browser Voice Dropdown */}
          <section className="mt-5">
            <label
              htmlFor="lumix-voice-select"
              className="mb-2 block text-xs font-medium text-slate-300"
            >
              {t.voiceSelectLabel}
            </label>

            {matchingVoices.length > 0 ? (
              <div className="relative">
                <select
                  id="lumix-voice-select"
                  value={
                    matchingVoices.some((v) => v.voiceURI === voiceSettings.voiceURI)
                      ? voiceSettings.voiceURI
                      : ''
                  }
                  onChange={(e) => handleSelectVoice(e.target.value)}
                  className="min-h-[46px] w-full appearance-none rounded-2xl border border-white/10 bg-[#0B0D12]/80 py-2.5 pr-10 pl-3.5 text-sm text-white transition focus:border-[#6382FF]/65 focus:outline-none focus:ring-2 focus:ring-[#6382FF]/25"
                >
                  <option value="" className="bg-[#12151F] text-white">
                    {t.voiceAutoOption}
                  </option>
                  {matchingVoices.map((voice) => (
                    <option
                      key={voice.voiceURI}
                      value={voice.voiceURI}
                      className="bg-[#12151F] text-white"
                    >
                      {voice.name} ({voice.lang})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
              </div>
            ) : (
              <p className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-xs leading-relaxed text-slate-400">
                {t.voiceUnavailableHint}
              </p>
            )}

            {matchingVoices.length === 1 && (
              <p className="mt-1.5 text-[11px] text-slate-500">{t.voiceSingleHint}</p>
            )}
          </section>
        </div>

        {/* Bottom Volume Section & Test Sound Button (shrink-0) */}
        <div className="shrink-0 border-t border-white/[0.08] bg-white/[0.02] px-5 pt-4 pb-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <VolumeIcon className="h-[18px] w-[18px] shrink-0 text-[#A5B8FF]" aria-hidden="true" />
              <label htmlFor="lumix-volume-slider">{t.volumeLabel}</label>
            </div>
            <span className="font-mono text-sm font-medium text-[#CBD6FF] tabular-nums">
              {volumePercent}%
            </span>
          </div>

          <div className="flex items-center gap-3">
            <input
              id="lumix-volume-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={volumePercent}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              aria-label={t.volumeLabel}
              className="lumix-range min-w-0 flex-1"
              style={{
                background: `linear-gradient(to right, #6382FF 0%, #8B5CF6 ${volumePercent}%, rgba(255,255,255,0.12) ${volumePercent}%, rgba(255,255,255,0.12) 100%)`,
              }}
            />

            <button
              type="button"
              onClick={handleTestSound}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#8CA6FF]/35 bg-gradient-to-r from-[#5B7CFA]/25 to-[#8B5CF6]/25 px-3 text-xs font-semibold text-white transition hover:border-[#A5B8FF]/55 hover:from-[#5B7CFA]/38 hover:to-[#8B5CF6]/38 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8CA6FF]"
            >
              {isSpeaking ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current text-[#CBD6FF]" aria-hidden="true" />
                  <span>{t.testSoundStop}</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current text-[#CBD6FF]" aria-hidden="true" />
                  <span>{t.testSound}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
