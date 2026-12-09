import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Clapperboard, Hand, Heart, Pause, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { CricketCanvas } from './components/CricketCanvas';
import { CricketLogo } from './components/CricketLogo';
import { GameOverModal } from './components/GameOverModal';
import { PauseModal } from './components/PauseModal';
import { TitleOverlay } from './components/TitleOverlay';
import {
  downloadReelFile,
  exportReelPosterPng,
  RecordedReel,
  ReelRecorder,
  shareReelFile,
} from './game/reelRecorder';
import { BallOutcome, GameScreenState, HudSnapshot } from './game/types';

const BEST_SCORE_STORAGE_KEY = 'cricket_chaos_best_score_v1';

function pickDifferentTargetScore(prev?: number): number {
  const minTarget = 9;
  const maxTarget = 16;
  let candidate = minTarget + Math.floor(Math.random() * (maxTarget - minTarget + 1));
  if (prev !== undefined && candidate === prev) {
    candidate = candidate < maxTarget ? candidate + 1 : minTarget;
  }
  return candidate;
}

export default function App() {
  const [screenState, setScreenState] = useState<GameScreenState>('TITLE_MENU');
  const [gameSessionId, setGameSessionId] = useState<number>(1);
  const [targetScore, setTargetScore] = useState<number>(() => pickDifferentTargetScore());
  const [autoRecordReel, setAutoRecordReel] = useState<boolean>(() =>
    ReelRecorder.isSupported()
  );
  const [recordedReel, setRecordedReel] = useState<RecordedReel | null>(null);
  const [isFinalizingReel, setIsFinalizingReel] = useState<boolean>(false);
  const canvasElemRef = useRef<HTMLCanvasElement | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    score: 0,
    targetScore,
    ballsLeft: 6,
    livesLeft: 2,
    isAllOut: false,
    currentBallIndex: 1,
    phase: 'IDLE',
    powerPct: 0,
    isAiming: false,
    obstacleBounces: 0,
    zonesUnlocked: false,
    outcomes: [],
    lastCallout: null,
  }));
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      return saved ? parseInt(saved, 10) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [finalResult, setFinalResult] = useState<{
    outcomes: BallOutcome[];
    totalScore: number;
    targetScore: number;
    isNewBest: boolean;
    isAllOut: boolean;
  } | null>(null);

  const clearOldReel = useCallback(() => {
    setRecordedReel((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      setRecordedReel((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return null;
      });
    };
  }, []);

  const handleReelReady = useCallback((reel: RecordedReel | null) => {
    setIsFinalizingReel(false);
    setRecordedReel((prev) => {
      if (prev?.url && prev.url !== reel?.url) {
        URL.revokeObjectURL(prev.url);
      }
      return reel;
    });
  }, []);

  const handleStartGame = useCallback(() => {
    soundEngine.unlock();
    clearOldReel();
    setFinalResult(null);
    setGameSessionId((id) => id + 1);
    setScreenState('PLAYING');
  }, [clearOldReel]);

  const handleRestartOver = useCallback(() => {
    soundEngine.unlock();
    clearOldReel();
    setTargetScore((prev) => pickDifferentTargetScore(prev));
    setFinalResult(null);
    setGameSessionId((id) => id + 1);
    setScreenState('PLAYING');
  }, [clearOldReel]);

  const handleNextTarget = useCallback(() => {
    soundEngine.unlock();
    clearOldReel();
    setTargetScore((prev) => pickDifferentTargetScore(prev));
    setFinalResult(null);
    setGameSessionId((id) => id + 1);
    setScreenState('PLAYING');
  }, [clearOldReel]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleAutoRecord = useCallback(() => {
    setAutoRecordReel((prev) => !prev);
  }, []);

  const handleCanvasReady = useCallback((el: HTMLCanvasElement | null) => {
    canvasElemRef.current = el;
  }, []);

  const handleOverComplete = useCallback(
    (
      outcomes: BallOutcome[],
      totalScore: number,
      willFinalizeReel: boolean,
      isAllOut: boolean
    ) => {
      let isNewBest = false;
      if (totalScore > bestScore) {
        isNewBest = true;
        setBestScore(totalScore);
        try {
          localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(totalScore));
        } catch {
          // Ignore storage quota errors
        }
      }
      if (willFinalizeReel) {
        setIsFinalizingReel(true);
        setTimeout(() => {
          setIsFinalizingReel(false);
        }, 5500);
      } else {
        setIsFinalizingReel(false);
      }
      setFinalResult({ outcomes, totalScore, targetScore, isNewBest, isAllOut });
      setScreenState('GAME_OVER');
    },
    [bestScore, targetScore]
  );

  const handleDownloadReel = useCallback((): 'downloaded' | 'poster' => {
    if (recordedReel) {
      return downloadReelFile(recordedReel);
    }
    if (canvasElemRef.current) {
      const verdict = finalResult
        ? {
            totalScore: finalResult.totalScore,
            targetScore: finalResult.targetScore,
            didWin: !finalResult.isAllOut && finalResult.totalScore >= finalResult.targetScore,
            isAllOut: finalResult.isAllOut,
          }
        : null;
      exportReelPosterPng(canvasElemRef.current, hud, verdict);
    }
    return 'poster';
  }, [recordedReel, finalResult, hud]);

  const handleShareReel = useCallback(async (): Promise<'shared' | 'downloaded' | 'poster'> => {
    if (recordedReel) {
      return shareReelFile(recordedReel);
    }
    return handleDownloadReel();
  }, [recordedReel, handleDownloadReel]);

  // Global keyboard shortcuts for Title / Pause / Mute / Game Over
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'm') {
        handleToggleMute();
        return;
      }
      if (key === 'escape' || key === 'p') {
        setScreenState((curr) => {
          if (curr === 'PLAYING') return 'PAUSED';
          if (curr === 'PAUSED') return 'PLAYING';
          return curr;
        });
        return;
      }
      if ((key === 'enter' || key === ' ') && !e.repeat) {
        if (screenState === 'TITLE_MENU') {
          e.preventDefault();
          handleStartGame();
        } else if (screenState === 'GAME_OVER' && finalResult) {
          e.preventDefault();
          if (!finalResult.isAllOut && finalResult.totalScore >= finalResult.targetScore) {
            handleNextTarget();
          } else {
            handleRestartOver();
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screenState, finalResult, handleStartGame, handleRestartOver, handleNextTarget, handleToggleMute]);

  const runsNeeded = Math.max(0, targetScore - hud.score);
  const targetBeaten = !hud.isAllOut && hud.score >= targetScore;

  const overStatusText = hud.isAllOut
    ? 'All Out · Hit stumps twice!'
    : hud.phase === 'IN_FLIGHT'
      ? hud.zonesUnlocked
        ? `Zones Armed · ${hud.obstacleBounces} Bounce${hud.obstacleBounces === 1 ? '' : 's'}`
        : 'Bank off a bumper first!'
      : hud.phase === 'BOWLING_DELIVERY'
        ? 'Bowler delivering...'
        : hud.phase === 'SETTLED'
          ? targetBeaten
            ? 'Target beaten!'
            : `Need ${runsNeeded} more run${runsNeeded === 1 ? '' : 's'}`
          : targetBeaten
            ? `Target beaten! (+${hud.score - targetScore})`
            : `Need ${runsNeeded} run${runsNeeded === 1 ? '' : 's'} to win`;

  return (
    <div
      className="relative h-dvh w-screen overflow-hidden flex items-center justify-center"
      style={{
        background:
          'radial-gradient(circle at 50% 45%, #2D6620 0%, #1C4515 58%, #112A0D 100%)',
      }}
    >
      {/* Portrait Game Shell */}
      <main
        className="relative w-full max-w-[560px] h-full max-h-[960px] flex flex-col items-center justify-between px-2.5 sm:px-4"
        style={{
          paddingTop: 'max(8px, env(safe-area-inset-top))',
          paddingBottom: 'max(8px, env(safe-area-inset-bottom))',
        }}
      >
        {/* Top HUD Bar */}
        <header className="w-full flex items-center justify-between gap-1 sm:gap-2 shrink-0 z-10">
          {/* Stat Cards Group */}
          <div className="flex flex-1 sm:flex-initial items-center gap-1 sm:gap-1.5 min-w-0">
            {/* SCORE / GOAL card */}
            <div
              className="flex-1 sm:flex-initial bg-[#1E242B] border-2 border-[#0F1419] rounded-xl sm:rounded-2xl h-11 sm:h-12 px-1.5 sm:px-3 min-w-[66px] sm:min-w-[84px] flex flex-col items-center justify-center gap-0.5 shadow-[0_3px_0_rgba(15,20,25,0.45)]"
              aria-label={`Score ${hud.score} of ${targetScore} target runs`}
              title="Score / Target Runs"
            >
              <div className="text-[9px] sm:text-[10px] font-bold tracking-wider uppercase text-slate-300 leading-none whitespace-nowrap">
                Score
              </div>
              <div className="h-4 sm:h-5 font-mono-tabular font-bold text-sm sm:text-lg leading-none flex items-center justify-center whitespace-nowrap">
                <span className={targetBeaten ? 'text-emerald-400' : 'text-amber-400'}>
                  {hud.score}
                </span>
                <span className="text-[11px] sm:text-sm font-semibold text-slate-400">
                  /{targetScore}
                </span>
              </div>
            </div>

            {/* LIVES card (mobile sits next to Score; on sm+ stays with right cluster via layout below) */}
            <div
              className="flex-1 sm:hidden bg-[#1E242B] border-2 border-[#0F1419] rounded-xl h-11 px-1.5 min-w-[50px] flex flex-col items-center justify-center gap-0.5 shadow-[0_3px_0_rgba(15,20,25,0.45)]"
              aria-label={`${hud.livesLeft} of 2 lives remaining`}
              title="2 Lives (Hitting batsman stumps costs 1 life)"
            >
              <div className="text-[9px] font-bold tracking-wider uppercase text-slate-300 leading-none whitespace-nowrap">
                Lives
              </div>
              <div className="h-4 flex items-center justify-center gap-1">
                {[0, 1].map((idx) => {
                  const alive = idx < hud.livesLeft;
                  return (
                    <Heart
                      key={idx}
                      className={`w-3.5 h-3.5 transition-all ${
                        alive
                          ? 'text-rose-500 fill-rose-500'
                          : 'text-slate-600 fill-transparent'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* BALLS card (mobile) */}
            <div
              className="flex-1 sm:hidden bg-[#1E242B] border-2 border-[#0F1419] rounded-xl h-11 px-1.5 min-w-[52px] flex flex-col items-center justify-center gap-0.5 shadow-[0_3px_0_rgba(15,20,25,0.45)]"
              aria-label={`${hud.ballsLeft} of 6 balls remaining`}
            >
              <div className="text-[9px] font-bold tracking-wider uppercase text-slate-300 leading-none whitespace-nowrap">
                Balls
              </div>
              <div className="h-4 font-mono-tabular font-bold text-sm leading-none flex items-center justify-center whitespace-nowrap">
                <span className="text-amber-400">{hud.ballsLeft}</span>
                <span className="text-[11px] font-semibold text-slate-400">/6</span>
              </div>
            </div>
          </div>

          {/* Center Logo (sm+) */}
          <div className="shrink-0 -my-1 hidden sm:flex items-center [&_svg]:w-32">
            <CricketLogo size="sm" />
          </div>

          {/* Desktop LIVES + BALLS & Action Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div
              className="hidden sm:flex bg-[#1E242B] border-2 border-[#0F1419] rounded-2xl h-12 px-2.5 min-w-[64px] flex-col items-center justify-center gap-0.5 shadow-[0_3px_0_rgba(15,20,25,0.45)]"
              aria-label={`${hud.livesLeft} of 2 lives remaining`}
              title="2 Lives (Hitting batsman stumps costs 1 life)"
            >
              <div className="text-[10px] font-bold tracking-wider uppercase text-slate-300 leading-none whitespace-nowrap">
                Lives
              </div>
              <div className="h-5 flex items-center justify-center gap-1">
                {[0, 1].map((idx) => {
                  const alive = idx < hud.livesLeft;
                  return (
                    <Heart
                      key={idx}
                      className={`w-4 h-4 transition-all ${
                        alive
                          ? 'text-rose-500 fill-rose-500'
                          : 'text-slate-600 fill-transparent'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div
              className="hidden sm:flex bg-[#1E242B] border-2 border-[#0F1419] rounded-2xl h-12 px-3 min-w-[68px] flex-col items-center justify-center gap-0.5 shadow-[0_3px_0_rgba(15,20,25,0.45)]"
              aria-label={`${hud.ballsLeft} of 6 balls remaining`}
            >
              <div className="text-[10px] font-bold tracking-wider uppercase text-slate-300 leading-none whitespace-nowrap">
                Balls
              </div>
              <div className="h-5 font-mono-tabular font-bold text-lg leading-none flex items-center justify-center whitespace-nowrap">
                <span className="text-amber-400">{hud.ballsLeft}</span>
                <span className="text-sm font-semibold text-slate-400">/6</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleAutoRecord}
              aria-pressed={autoRecordReel}
              aria-label={autoRecordReel ? 'Reel recording on' : 'Reel recording off'}
              title={autoRecordReel ? '9:16 Reel Recording ON' : '9:16 Reel Recording OFF'}
              className={`w-11 h-11 sm:w-10 sm:h-12 rounded-xl sm:rounded-2xl border-2 border-[#0F1419] shadow-[0_3px_0_rgba(15,20,25,0.45)] flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                autoRecordReel
                  ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/60'
                  : 'bg-[#1E242B] hover:bg-[#2A323C] text-slate-400'
              }`}
            >
              <Clapperboard className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
              title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
              className="w-11 h-11 sm:w-10 sm:h-12 rounded-xl sm:rounded-2xl bg-[#1E242B] hover:bg-[#2A323C] border-2 border-[#0F1419] shadow-[0_3px_0_rgba(15,20,25,0.45)] flex items-center justify-center text-slate-200 cursor-pointer transition-colors shrink-0"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() =>
                setScreenState((curr) =>
                  curr === 'PLAYING' ? 'PAUSED' : curr === 'PAUSED' ? 'PLAYING' : curr
                )
              }
              disabled={screenState !== 'PLAYING' && screenState !== 'PAUSED'}
              aria-label="Pause game"
              title="Pause (Esc)"
              className="w-11 h-11 sm:w-10 sm:h-12 rounded-xl sm:rounded-2xl bg-[#1E242B] hover:bg-[#2A323C] disabled:opacity-40 border-2 border-[#0F1419] shadow-[0_3px_0_rgba(15,20,25,0.45)] flex items-center justify-center text-slate-200 cursor-pointer transition-colors shrink-0"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Playfield Canvas Container */}
        <div
          className="relative flex-1 min-h-0 w-full flex items-center justify-center my-1.5"
          style={{ containerType: 'size' }}
        >
          <div
            className="relative flex items-center justify-center"
            style={{
              width: 'min(100cqw, calc(100cqh * 600 / 880))',
              height: 'min(100cqh, calc(100cqw * 880 / 600))',
            }}
          >
            <CricketCanvas
              screenState={screenState}
              gameSessionId={gameSessionId}
              targetScore={targetScore}
              autoRecordReel={autoRecordReel}
              onHudUpdate={setHud}
              onOverComplete={handleOverComplete}
              onReelReady={handleReelReady}
              onCanvasReady={handleCanvasReady}
            />

            {screenState === 'TITLE_MENU' && (
              <TitleOverlay
                bestScore={bestScore}
                targetScore={targetScore}
                autoRecordReel={autoRecordReel}
                onToggleAutoRecord={handleToggleAutoRecord}
                onStart={handleStartGame}
              />
            )}

            {screenState === 'PAUSED' && (
              <PauseModal
                isMuted={isMuted}
                autoRecordReel={autoRecordReel}
                onResume={() => setScreenState('PLAYING')}
                onRestart={handleRestartOver}
                onToggleMute={handleToggleMute}
                onToggleAutoRecord={handleToggleAutoRecord}
              />
            )}

            {screenState === 'GAME_OVER' && finalResult && (
              <GameOverModal
                totalScore={finalResult.totalScore}
                targetScore={finalResult.targetScore}
                bestScore={bestScore}
                isNewBest={finalResult.isNewBest}
                isAllOut={finalResult.isAllOut}
                outcomes={finalResult.outcomes}
                recordedReel={recordedReel}
                isFinalizingReel={isFinalizingReel}
                onDownloadReel={handleDownloadReel}
                onShareReel={handleShareReel}
                onPlayAgain={handleRestartOver}
                onNextTarget={handleNextTarget}
              />
            )}
          </div>
        </div>

        {/* Bottom HUD: Mobile-friendly Aim Status + Power Meter + Over Ball Tracker */}
        <footer className="w-full flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-2.5 shrink-0 z-10">
          <div className="w-full sm:w-auto flex items-center justify-between gap-2">
            {/* Aim/status chip */}
            <div className="bg-[#1E242B] border-2 border-[#0F1419] rounded-2xl px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 shadow-[0_4px_0_rgba(15,20,25,0.45)] min-w-0 flex-1 sm:flex-initial">
              <Hand
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                  targetBeaten ? 'text-emerald-400' : 'text-amber-400'
                }`}
              />
              <span
                className={`text-[11px] sm:text-xs font-semibold truncate ${
                  targetBeaten ? 'text-emerald-300' : 'text-slate-200'
                }`}
              >
                {overStatusText}
              </span>
            </div>

            {/* 6-ball Over Tracker (visible on both mobile & desktop) */}
            <div
              className="flex items-center gap-1 bg-[#1E242B] border-2 border-[#0F1419] rounded-2xl px-2 py-1.5 shadow-[0_4px_0_rgba(15,20,25,0.45)] shrink-0"
              aria-label="Over ball-by-ball runs"
            >
              {Array.from({ length: 6 }, (_, i) => {
                const out = hud.outcomes[i];
                const isCurrent = !out && i === hud.outcomes.length && screenState === 'PLAYING';
                const bg = out
                  ? out.runs === 6
                    ? 'bg-purple-600 text-white'
                    : out.runs === 4
                      ? 'bg-blue-600 text-white'
                      : out.runs >= 1
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-600 text-slate-200'
                  : isCurrent
                    ? 'bg-amber-400/25 border border-amber-400 text-amber-300'
                    : 'bg-[#12171C] text-slate-500';
                return (
                  <span
                    key={i}
                    className={`w-5 h-5 rounded-full flex items-center justify-center font-mono-tabular text-[11px] font-bold ${bg}`}
                  >
                    {out ? out.runs : '·'}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Power Meter */}
          <div className="w-full sm:flex-1 sm:max-w-[180px] flex items-center sm:flex-col gap-2 sm:gap-0.5">
            <div className="flex items-center justify-between sm:w-full gap-1.5 px-1 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Power
              </span>
              <span className="font-mono-tabular text-[11px] font-bold text-white">
                {hud.powerPct}%
              </span>
            </div>
            <div className="flex-1 sm:w-full h-4 sm:h-5 bg-[#1E242B] border-2 border-[#0F1419] rounded-full p-0.5 overflow-hidden shadow-[0_3px_0_rgba(15,20,25,0.45)]">
              <div
                className="h-full rounded-full transition-[width] duration-75"
                style={{
                  width: `${hud.powerPct}%`,
                  background:
                    hud.powerPct > 80
                      ? 'linear-gradient(90deg, #FBBF24 0%, #EF4444 100%)'
                      : 'linear-gradient(90deg, #FDE047 0%, #F59E0B 100%)',
                }}
              />
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
