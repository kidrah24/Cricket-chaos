import React, { useCallback, useEffect, useState } from 'react';
import { Hand, Pause, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { CricketCanvas } from './components/CricketCanvas';
import { CricketLogo } from './components/CricketLogo';
import { GameOverModal } from './components/GameOverModal';
import { PauseModal } from './components/PauseModal';
import { TitleOverlay } from './components/TitleOverlay';
import { BallOutcome, GameScreenState, HudSnapshot } from './game/types';

const BEST_SCORE_STORAGE_KEY = 'cricket_chaos_best_score_v1';

function pickDifferentTargetScore(prev?: number): number {
  const minTarget = 13;
  const maxTarget = 25;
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
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    score: 0,
    targetScore,
    ballsLeft: 6,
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
  } | null>(null);

  const handleStartGame = useCallback(() => {
    soundEngine.unlock();
    setFinalResult(null);
    setGameSessionId((id) => id + 1);
    setScreenState('PLAYING');
  }, []);

  const handleRestartOver = useCallback(() => {
    soundEngine.unlock();
    setTargetScore((prev) => pickDifferentTargetScore(prev));
    setFinalResult(null);
    setGameSessionId((id) => id + 1);
    setScreenState('PLAYING');
  }, []);

  const handleNextTarget = useCallback(() => {
    soundEngine.unlock();
    setTargetScore((prev) => pickDifferentTargetScore(prev));
    setFinalResult(null);
    setGameSessionId((id) => id + 1);
    setScreenState('PLAYING');
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleOverComplete = useCallback(
    (outcomes: BallOutcome[], totalScore: number) => {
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
      setFinalResult({ outcomes, totalScore, targetScore, isNewBest });
      setScreenState('GAME_OVER');
    },
    [bestScore, targetScore]
  );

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
          if (finalResult.totalScore >= finalResult.targetScore) {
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
  const targetBeaten = hud.score >= targetScore;

  const overStatusText =
    hud.phase === 'IN_FLIGHT'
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
      <main className="relative w-full max-w-[540px] h-full max-h-[960px] flex flex-col items-center justify-between px-2.5 py-2 sm:px-4 sm:py-3">
        {/* Top HUD Bar */}
        <header className="w-full flex items-center justify-between gap-2 shrink-0 z-10">
          {/* SCORE / TARGET card */}
          <div className="bg-[#1E242B] border-2 border-[#0F1419] rounded-2xl px-3 py-1.5 min-w-[96px] sm:min-w-[112px] text-center shadow-[0_4px_0_rgba(15,20,25,0.45)]">
            <div className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-slate-300 leading-tight">
              Score / Target
            </div>
            <div className="font-mono-tabular font-bold text-lg sm:text-xl leading-tight flex items-baseline justify-center gap-1">
              <span className={targetBeaten ? 'text-emerald-400' : 'text-amber-400'}>
                {hud.score}
              </span>
              <span className="text-xs sm:text-sm text-slate-400">/ {targetScore}</span>
            </div>
          </div>

          {/* Center Logo */}
          <div className="shrink-0 -my-1">
            <CricketLogo size="sm" />
          </div>

          {/* BALLS LEFT + utility controls */}
          <div className="flex items-center gap-1.5">
            <div className="bg-[#1E242B] border-2 border-[#0F1419] rounded-2xl px-3 py-1.5 min-w-[82px] sm:min-w-[94px] text-center shadow-[0_4px_0_rgba(15,20,25,0.45)]">
              <div className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-slate-300 leading-tight">
                Balls Left
              </div>
              <div className="font-mono-tabular font-bold text-lg sm:text-xl text-amber-400 leading-tight">
                {hud.ballsLeft} / 6
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
                title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                className="w-8 h-8 rounded-xl bg-[#1E242B] hover:bg-[#2A323C] border-2 border-[#0F1419] flex items-center justify-center text-slate-200 cursor-pointer transition-colors"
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
                className="w-8 h-8 rounded-xl bg-[#1E242B] hover:bg-[#2A323C] disabled:opacity-40 border-2 border-[#0F1419] flex items-center justify-center text-slate-200 cursor-pointer transition-colors"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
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
              onHudUpdate={setHud}
              onOverComplete={handleOverComplete}
            />

            {screenState === 'TITLE_MENU' && (
              <TitleOverlay
                bestScore={bestScore}
                targetScore={targetScore}
                onStart={handleStartGame}
              />
            )}

            {screenState === 'PAUSED' && (
              <PauseModal
                isMuted={isMuted}
                onResume={() => setScreenState('PLAYING')}
                onRestart={handleRestartOver}
                onToggleMute={handleToggleMute}
              />
            )}

            {screenState === 'GAME_OVER' && finalResult && (
              <GameOverModal
                totalScore={finalResult.totalScore}
                targetScore={finalResult.targetScore}
                bestScore={bestScore}
                isNewBest={finalResult.isNewBest}
                outcomes={finalResult.outcomes}
                onPlayAgain={handleRestartOver}
                onNextTarget={handleNextTarget}
              />
            )}
          </div>
        </div>

        {/* Bottom HUD: Aim Hint + Power Meter + Over Ball Tracker */}
        <footer className="w-full flex items-center justify-between gap-2.5 shrink-0 z-10 pb-0.5">
          {/* Left aim/status chip */}
          <div className="bg-[#1E242B] border-2 border-[#0F1419] rounded-2xl px-3 py-1.5 flex items-center gap-2 shadow-[0_4px_0_rgba(15,20,25,0.45)] min-w-0">
            <Hand
              className={`w-4 h-4 shrink-0 ${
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

          {/* Center Power Meter */}
          <div className="flex-1 max-w-[190px] flex flex-col items-center gap-0.5">
            <div className="flex items-center justify-between w-full px-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Power
              </span>
              <span className="font-mono-tabular text-[11px] font-bold text-white">
                {hud.powerPct}%
              </span>
            </div>
            <div className="w-full h-5 bg-[#1E242B] border-2 border-[#0F1419] rounded-full p-0.5 overflow-hidden shadow-[0_3px_0_rgba(15,20,25,0.45)]">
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

          {/* Right 6-ball Over Tracker */}
          <div
            className="hidden sm:flex items-center gap-1 bg-[#1E242B] border-2 border-[#0F1419] rounded-2xl px-2.5 py-2 shadow-[0_4px_0_rgba(15,20,25,0.45)]"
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
        </footer>
      </main>
    </div>
  );
}
