import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Download,
  RotateCcw,
  Share2,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import { canShareReelFile, getReelFilename, RecordedReel } from '../game/reelRecorder';
import { BallOutcome } from '../game/types';

interface GameOverModalProps {
  totalScore: number;
  targetScore: number;
  bestScore: number;
  isNewBest: boolean;
  isAllOut?: boolean;
  outcomes: BallOutcome[];
  recordedReel: RecordedReel | null;
  isFinalizingReel: boolean;
  onDownloadReel: () => 'downloaded' | 'poster';
  onShareReel: () => Promise<'shared' | 'downloaded' | 'poster'>;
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
  isAllOut = false,
  outcomes,
  recordedReel,
  isFinalizingReel,
  onDownloadReel,
  onShareReel,
  onPlayAgain,
  onNextTarget,
}) => {
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const didWin = !isAllOut && totalScore >= targetScore;
  const deficit = targetScore - totalScore;

  const canShare = useMemo(() => canShareReelFile(recordedReel), [recordedReel]);

  const showStatus = (msg: string) => {
    setExportStatus(msg);
    setTimeout(() => setExportStatus(null), 2400);
  };

  const handlePosterDownload = () => {
    onDownloadReel();
    showStatus('9:16 Poster Saved!');
  };

  const handleVideoAnchorClick = () => {
    showStatus('9:16 Video Downloading!');
  };

  const handleShare = async () => {
    const result = await onShareReel();
    if (result === 'shared') {
      showStatus('Reel Shared!');
    } else if (result === 'downloaded') {
      showStatus('9:16 Video Saved!');
    } else {
      showStatus('9:16 Poster Saved!');
    }
  };

  const formatTag = recordedReel
    ? `9:16 ${recordedReel.extension.toUpperCase()}`
    : '9:16 PNG';

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-2.5 sm:p-5 bg-black/70">
      <div className="w-full max-w-sm max-h-full overflow-y-auto overflow-x-hidden bg-[#1E242B] border-2 border-[#0F1419] rounded-3xl p-4 sm:p-6 text-center shadow-[0_20px_56px_rgba(0,0,0,0.65)] flex flex-col gap-3">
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
            <span>
              {didWin
                ? 'Target Beaten · You Win!'
                : isAllOut
                  ? 'All Out · You Lose'
                  : 'Target Missed · You Lose'}
            </span>
          </div>

          <div className="flex items-baseline gap-2 mt-0.5">
            <span
              className={`font-mono-tabular font-extrabold text-4xl sm:text-5xl ${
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
              ? outcomes.length < 6
                ? `Won in ${outcomes.length} ball${outcomes.length === 1 ? '' : 's'} (+${totalScore - targetScore} ahead)`
                : `Cleared target by +${totalScore - targetScore} run${totalScore - targetScore === 1 ? '' : 's'}`
              : isAllOut
                ? 'Hit batsman stumps twice (0 lives left)'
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
        <div className="bg-[#13181E] rounded-2xl p-2.5 sm:p-3 border border-white/10 flex flex-col gap-2">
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
                  className="flex flex-col items-center gap-1 bg-[#1C232B] rounded-xl py-1.5 sm:py-2 px-1"
                >
                  <span className="text-[10px] text-slate-400 font-medium">
                    B{idx + 1}
                  </span>
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center font-mono-tabular font-bold text-sm ${
                      ball ? getRunBadgeColor(runs) : 'bg-[#12171C] text-slate-500'
                    }`}
                  >
                    {ball ? runs : '–'}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono-tabular">
                    {ball ? `${ball.obstacleBounces}x` : '–'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {didWin ? (
            <button
              type="button"
              onClick={onNextTarget}
              className="w-full min-h-[48px] py-3 px-6 rounded-2xl bg-emerald-400 hover:bg-emerald-300 active:translate-y-0.5 text-[#0F172A] font-display font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 shadow-[0_5px_0_#047857] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 whitespace-nowrap"
            >
              <span>New Over &amp; Target</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onPlayAgain}
              className="w-full min-h-[48px] py-3 px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-[#111827] font-display font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 shadow-[0_5px_0_#B45309] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Play Again</span>
            </button>
          )}

          {/* Direct Download + optional Mobile Share Row */}
          <div className="w-full min-w-0 flex items-stretch gap-2">
            {recordedReel && !isFinalizingReel ? (
              <a
                href={recordedReel.url}
                download={getReelFilename(recordedReel)}
                onClick={handleVideoAnchorClick}
                className="flex-1 min-w-0 min-h-[46px] py-2.5 px-3.5 rounded-2xl bg-[#27313B] hover:bg-[#323E4B] border border-white/15 text-white font-semibold text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer no-underline"
              >
                <span className="flex items-center gap-2 min-w-0">
                  {exportStatus ? (
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Download className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                  <span className="truncate">{exportStatus ?? 'Download Reel'}</span>
                </span>
                <span className="font-mono-tabular text-[11px] font-bold text-amber-300 shrink-0">
                  {formatTag}
                </span>
              </a>
            ) : (
              <button
                type="button"
                onClick={handlePosterDownload}
                disabled={isFinalizingReel}
                className="flex-1 min-w-0 min-h-[46px] py-2.5 px-3.5 rounded-2xl bg-[#27313B] hover:bg-[#323E4B] disabled:opacity-60 border border-white/15 text-white font-semibold text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  {exportStatus ? (
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Download className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                  <span className="truncate">
                    {isFinalizingReel
                      ? 'Preparing Reel...'
                      : exportStatus ?? 'Download Reel'}
                  </span>
                </span>
                <span className="font-mono-tabular text-[11px] font-bold text-amber-300 shrink-0">
                  {formatTag}
                </span>
              </button>
            )}

            {canShare && !isFinalizingReel && (
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share 9:16 Reel"
                title="Share 9:16 Reel"
                className="shrink-0 min-w-[46px] min-h-[46px] px-3 rounded-2xl bg-[#27313B] hover:bg-[#323E4B] border border-white/15 text-amber-300 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
