import { Loader2, Mic, MicOff, Volume2 } from 'lucide-react';
import type { OrbState } from '../types';

interface LumixOrbProps {
  state: OrbState;
  onClick: () => void;
  ariaLabel: string;
  compact?: boolean;
}

export function LumixOrb({ state, onClick, ariaLabel, compact = false }: LumixOrbProps) {
  const isListening = state === 'listening';
  const isThinking = state === 'thinking';
  const isSpeaking = state === 'speaking';
  const isWake = state === 'wake';

  const sizeClass = compact ? 'h-28 w-28' : 'h-40 w-40 sm:h-44 sm:w-44';
  const auraSizeClass = compact ? 'h-40 w-40' : 'h-56 w-56 sm:h-64 sm:w-64';

  return (
    <div className="relative flex items-center justify-center">
      {/* Soft ambient aura glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute rounded-full transition-all duration-500 ${auraSizeClass} ${
          isListening
            ? 'scale-110 opacity-95'
            : isSpeaking
              ? 'animate-lumix-speak opacity-95'
              : isThinking
                ? 'scale-105 opacity-90'
                : isWake
                  ? 'animate-lumix-breathe opacity-75'
                  : 'animate-lumix-breathe opacity-60'
        }`}
        style={{
          background:
            'radial-gradient(circle, rgba(99,130,255,0.42) 0%, rgba(139,92,246,0.28) 42%, rgba(56,189,248,0.08) 65%, rgba(11,13,18,0) 78%)',
          filter: 'blur(18px)',
        }}
      />

      {/* Expanding wave rings while listening or speaking */}
      {(isListening || isSpeaking) && (
        <>
          <span
            aria-hidden="true"
            className={`animate-lumix-wave pointer-events-none absolute rounded-full border border-[#8CA6FF]/50 ${sizeClass}`}
          />
          <span
            aria-hidden="true"
            className={`animate-lumix-wave-delayed pointer-events-none absolute rounded-full border border-[#A78BFA]/45 ${sizeClass}`}
          />
        </>
      )}

      {/* Subtle wake-word standby halo */}
      {isWake && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-full border border-[#6382FF]/35 ${
            compact ? 'h-32 w-32' : 'h-48 w-48 sm:h-52 sm:w-52'
          }`}
        />
      )}

      {/* Main interactive sphere */}
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={`group relative flex items-center justify-center overflow-hidden rounded-full border border-white/25 transition-transform duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A5B8FF] ${sizeClass} ${
          isSpeaking ? 'animate-lumix-speak' : isListening ? 'scale-[1.04]' : 'hover:scale-[1.03]'
        }`}
        style={{
          boxShadow: isListening
            ? '0 0 55px rgba(99,130,255,0.58), inset 0 0 28px rgba(255,255,255,0.28)'
            : isSpeaking
              ? '0 0 52px rgba(139,92,246,0.55), inset 0 0 26px rgba(255,255,255,0.26)'
              : '0 0 36px rgba(99,130,255,0.34), inset 0 0 22px rgba(255,255,255,0.18)',
        }}
      >
        {/* Rotating conic iridescent core */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-4 rounded-full ${
            isThinking ? 'animate-lumix-spin-fast' : 'animate-lumix-spin'
          }`}
          style={{
            background:
              'conic-gradient(from 120deg, #3b82f6, #8b5cf6, #38bdf8, #6366f1, #c084fc, #3b82f6)',
          }}
        />

        {/* Deep inner velvet shading */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[3px] rounded-full"
          style={{
            background:
              'radial-gradient(circle at 34% 28%, rgba(255,255,255,0.48) 0%, rgba(124,152,255,0.3) 26%, rgba(30,27,75,0.52) 68%, rgba(11,13,18,0.82) 100%)',
          }}
        />

        {/* Glass highlight crescent */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-3 left-5 h-[28%] w-[52%] -rotate-12 rounded-full bg-white/30 blur-md"
        />

        {/* Crisp functional center icon */}
        <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full bg-black/20 text-white backdrop-blur-sm transition-transform duration-150 group-hover:scale-105">
          {isThinking ? (
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
          ) : isSpeaking ? (
            <Volume2 className="h-6 w-6" aria-hidden="true" />
          ) : isListening ? (
            <MicOff className="h-6 w-6" aria-hidden="true" />
          ) : (
            <Mic className="h-6 w-6" aria-hidden="true" />
          )}
        </span>
      </button>
    </div>
  );
}
