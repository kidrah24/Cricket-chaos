import React from 'react';
import { ArrowRight, RotateCcw, ShieldAlert, Trophy } from 'lucide-react';
import { BallOutcome } from '../game/types';

interface GameOverModalProps {
  totalScore: number;
  targetScore: number;
  bestScore: number;
  isNewBest: boolean;
  outcomes: BallOutcome[];
  onPlayAgain: () => void;
  onNextTarget: () => void;
}

function getRunBadgeColor(runs: number): string {
  if (runs === 6) return 'bg-purple-600 text-white';
  if (runs === 4) return 'bg-blue-600 text-white';
  if (runs === 3) return 'bg-amber-500 text-slate-950';
  if (runs >= 1) return 'bg-emerald-600 text-white';
  return 'bg-slate-700 text-slate-300';
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  totalScore,
  targetScore,
  bestScore,
  isNewBest,
  outcomes,
  onPlayAgain,
  onNextTarget,
}) => {
  const didWin = totalScore >= targetScore;
  const deficit = targetScore - totalScore;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 sm:p-5 bg-black/70">
      <div className="w-full max-w-sm bg-[#1E242B] border-2 border-[#0F1419] rounded-3xl p-5 sm:p-6 text-center shadow-[0_20px_56px_rgba(0,0,0,0.65)] flex flex-col gap-3.5">
        <div className="flex flex-col items-center gap-1">
          <div
            className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest ${
              didWin ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {didWin ? (
              <Trophy className="w-4 h-4" />
            ) : (
              <ShieldAlert className="w-4 h-4" />
            )}
            <span>{didWin ? 'Target Beaten · You Win!' : 'Target Missed · You Lose'}</span>
          </div>

          <div className="flex items-baseline gap-2 mt-1">
            <span
              className={`font-mono-tabular font-extrabold text-5xl ${
                didWin ? 'text-emerald-400' : 'text-white'
              }`}
            >
              {totalScore}
            </span>
            <span className="font-mono-tabular text-lg font-bold text-slate-400">
              / {targetScore}
            </span>
          </div>

          <span className="text-xs text-slate-300">
            {didWin
              ? `Cleared target by +${totalScore - targetScore} run${totalScore - targetScore === 1 ? '' : 's'}`
              : `Fell ${deficit} run${deficit === 1 ? '' : 's'} short of ${targetScore}`}
          </span>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs font-semibold text-amber-300">
          <Trophy className="w-3.5 h-3.5 text-amber-400" />
          <span>
            {isNewBest ? 'New Best Over!' : 'Best Over:'}{' '}
            <span className="font-mono-tabular font-bold">{bestScore}</span>
          </span>
        </div>

        {/* Ball-by-ball over summary */}
        <div className="bg-[#13181E] rounded-2xl p-3 border border-white/10 flex flex-col gap-2">
          <div className="text-xs font-semibold text-slate-300 text-left">
            6-Ball Breakdown
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: 6 }, (_, idx) => {
              const ball = outcomes[idx];
              const runs = ball?.runs ?? 0;
              return (
                <div
                  key={idx}
                  className="flex flex-col items-center gap-1 bg-[#1C232B] rounded-xl py-2 px-1"
                >
                  <span className="text-[10px] text-slate-400 font-medium">
                    B{idx + 1}
                  </span>
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center font-mono-tabular font-bold text-sm ${getRunBadgeColor(runs)}`}
                  >
                    {runs}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono-tabular">
                    {ball ? `${ball.obstacleBounces}x` : '0x'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {didWin ? (
          <button
            type="button"
            onClick={onNextTarget}
            className="w-full py-3.5 px-6 rounded-2xl bg-emerald-400 hover:bg-emerald-300 active:translate-y-0.5 text-[#0F172A] font-display font-extrabold text-lg flex items-center justify-center gap-2 shadow-[0_5px_0_#047857] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 whitespace-nowrap"
          >
            <span>New Over &amp; Target</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full py-3.5 px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-[#111827] font-display font-extrabold text-lg flex items-center justify-center gap-2 shadow-[0_5px_0_#B45309] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Play Again</span>
          </button>
        )}
      </div>
    </div>
  );
};
