import React from 'react';
import { Clapperboard, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface PauseModalProps {
  isMuted: boolean;
  autoRecordReel: boolean;
  onResume: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onToggleAutoRecord: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  isMuted,
  autoRecordReel,
  onResume,
  onRestart,
  onToggleMute,
  onToggleAutoRecord,
}) => {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 sm:p-6 bg-black/65">
      <div className="w-full max-w-xs max-h-full overflow-y-auto overflow-x-hidden bg-[#1E242B] border-2 border-[#0F1419] rounded-3xl p-5 sm:p-6 text-center shadow-[0_18px_48px_rgba(0,0,0,0.6)] flex flex-col gap-3.5">
        <h2 className="font-display font-extrabold text-2xl text-white tracking-wide">
          Over Paused
        </h2>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[46px] py-3 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#111827] font-display font-extrabold text-base flex items-center justify-center gap-2 shadow-[0_4px_0_#B45309] cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full min-h-[44px] py-2.5 px-5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Over</span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoRecord}
            aria-pressed={autoRecordReel}
            className={`w-full min-h-[44px] py-2.5 px-5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              autoRecordReel
                ? 'bg-emerald-600/30 border border-emerald-400/50 text-emerald-200'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
            }`}
          >
            <Clapperboard className="w-4 h-4" />
            <span>Reel Recording: {autoRecordReel ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="w-full min-h-[44px] py-2.5 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{isMuted ? 'Unmute Sound' : 'Mute Sound'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
