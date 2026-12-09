import React from 'react';
import { Clapperboard, Play } from 'lucide-react';
import { CricketLogo } from './CricketLogo';

interface TitleOverlayProps {
  bestScore: number;
  targetScore: number;
  autoRecordReel: boolean;
  onToggleAutoRecord: () => void;
  onStart: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  bestScore,
  targetScore,
  autoRecordReel,
  onToggleAutoRecord,
  onStart,
}) => {
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-3 sm:p-6 bg-black/55">
      <div className="w-full max-w-sm max-h-full overflow-y-auto overflow-x-hidden flex flex-col items-center text-center gap-3.5 sm:gap-4 bg-[#1B232B]/95 border-2 border-[#0F1419] rounded-3xl px-4 py-5 sm:px-5 sm:py-6 shadow-[0_18px_48px_rgba(0,0,0,0.6)]">
        <CricketLogo size="lg" />

        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-xs">
          Bank shots off shifting obstacles into scoring zones. Beat the target in 6 balls—hit the batsman&apos;s stumps twice and you&apos;re out!
        </p>

        <div className="w-full grid grid-cols-3 gap-2 text-xs text-slate-300 bg-[#12181E] rounded-2xl p-2.5 sm:p-3 border border-white/10">
          <div className="flex flex-col items-center gap-0.5">
            <span className="font-mono-tabular font-extrabold text-lg text-emerald-400">
              {targetScore}
            </span>
            <span>Target</span>
          </div>
          <div className="flex flex-col items-center gap-0.5 border-x border-white/10">
            <span className="font-mono-tabular font-extrabold text-lg text-amber-400">
              6
            </span>
            <span>Balls</span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <span className="font-mono-tabular font-extrabold text-lg text-rose-400">
              2
            </span>
            <span>Lives</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleAutoRecord}
          aria-pressed={autoRecordReel}
          className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
            autoRecordReel
              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
              : 'bg-[#12181E] border-white/10 text-slate-400'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Clapperboard className="w-4 h-4 shrink-0" />
            <span className="truncate">Record 9:16 Reel</span>
          </span>
          <span className="font-mono-tabular font-bold uppercase shrink-0 ml-2">
            {autoRecordReel ? 'ON' : 'OFF'}
          </span>
        </button>

        {bestScore > 0 && (
          <div className="text-xs text-amber-300 font-medium tracking-wide">
            Best Over: <span className="font-mono-tabular font-bold text-amber-200">{bestScore} / 36</span>
          </div>
        )}

        <button
          type="button"
          onClick={onStart}
          className="w-full min-h-[48px] py-3.5 px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-[#111827] font-display font-extrabold text-lg tracking-wide flex items-center justify-center gap-2.5 shadow-[0_5px_0_#B45309] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>Chase Target</span>
        </button>

        <p className="text-[11px] sm:text-xs text-slate-400">
          Drag to Aim &amp; Power · Release to Hit · Esc Pause
        </p>
      </div>
    </div>
  );
};
