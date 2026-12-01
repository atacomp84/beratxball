import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { arcadeAudio } from './game/audio';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BrickBreakerEngine,
} from './game/engine';
import { LEVELS } from './game/levels';
import { GameState, HudSnapshot } from './game/types';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  OfflineIndicator,
  PWAAutoPrompt,
  PWAHeaderButton,
} from './components/PWAInstallUI';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BrickBreakerEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [selectedStartLevel, setSelectedStartLevel] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(false);
  const [manualIOSGuideOpen, setManualIOSGuideOpen] = useState<boolean>(false);
  const pwa = usePWAInstall();
  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    highScore: 0,
    lives: 3,
    levelIndex: 0,
    levelName: LEVELS[0].name,
    totalLevels: LEVELS.length,
    bricksRemaining: 0,
    bricksTotal: 0,
    combo: 0,
    activeEffects: {
      fireball: 0,
      laser: 0,
      expand: 0,
      shrink: 0,
      slow: 0,
    },
    ballStuck: true,
  });

  // Initialize engine and animation loop
  useEffect(() => {
    const engine = new BrickBreakerEngine({
      onStateChange: (nextState) => {
        setGameState(nextState);
      },
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
    });
    engineRef.current = engine;
    setHud(engine.getHudSnapshot());

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = ARENA_WIDTH * dpr;
    canvas.height = ARENA_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let animId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      engine.update(dt);
      engine.render(ctx);

      animId = window.requestAnimationFrame(frame);
    };

    animId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(animId);
    };
  }, []);

  const blurActive = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleStartGame = useCallback(() => {
    blurActive();
    engineRef.current?.startNewGame(selectedStartLevel);
  }, [selectedStartLevel]);

  const handleNextLevel = useCallback(() => {
    blurActive();
    engineRef.current?.startNextLevel();
  }, []);

  const handleTogglePause = useCallback(() => {
    blurActive();
    engineRef.current?.togglePause();
  }, []);

  const handleReturnToMenu = useCallback(() => {
    blurActive();
    engineRef.current?.returnToMenu();
  }, []);

  const handleToggleMute = useCallback(() => {
    blurActive();
    setMuted((prev) => {
      const next = !prev;
      arcadeAudio.setMuted(next);
      return next;
    });
  }, []);

  // Keyboard & Arrow Keys controller
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      const key = e.key;
      const lower = key.toLowerCase();

      if (
        key === 'ArrowLeft' ||
        key === 'ArrowRight' ||
        key === 'ArrowUp' ||
        key === ' '
      ) {
        e.preventDefault();
      }

      if (key === 'ArrowLeft' || lower === 'a') {
        engine.setKey('left', true);
        return;
      }

      if (key === 'ArrowRight' || lower === 'd') {
        engine.setKey('right', true);
        return;
      }

      if (key === ' ' || key === 'ArrowUp' || lower === 'w') {
        const currentState = engine.getState();
        if (currentState === 'PLAYING') {
          engine.setKey('fire', true);
        } else if (currentState === 'LEVEL_CLEAR') {
          engine.startNextLevel();
        }
        return;
      }

      if (key === 'Enter') {
        const currentState = engine.getState();
        if (currentState === 'TITLE_MENU') {
          engine.startNewGame(selectedStartLevel);
        } else if (currentState === 'LEVEL_CLEAR') {
          engine.startNextLevel();
        } else if (currentState === 'GAME_OVER' || currentState === 'VICTORY') {
          engine.startNewGame(selectedStartLevel);
        } else if (currentState === 'PAUSED') {
          engine.togglePause();
        }
        return;
      }

      if (lower === 'p' || key === 'Escape') {
        const currentState = engine.getState();
        if (currentState === 'PLAYING' || currentState === 'PAUSED') {
          engine.togglePause();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      const key = e.key;
      const lower = key.toLowerCase();

      if (key === 'ArrowLeft' || lower === 'a') {
        engine.setKey('left', false);
      } else if (key === 'ArrowRight' || lower === 'd') {
        engine.setKey('right', false);
      } else if (key === ' ' || key === 'ArrowUp' || lower === 'w') {
        engine.setKey('fire', false);
      }
    };

    const onWindowBlur = () => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.setKey('left', false);
      engine.setKey('right', false);
      engine.setKey('fire', false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [selectedStartLevel]);

  const activeEffectItems: Array<{ label: string; sec: number; tone: string }> =
    [];
  if (hud.activeEffects.expand > 0) {
    activeEffectItems.push({
      label: 'Geniş Raket',
      sec: hud.activeEffects.expand,
      tone: 'text-emerald-400',
    });
  }
  if (hud.activeEffects.shrink > 0) {
    activeEffectItems.push({
      label: 'Dar Raket',
      sec: hud.activeEffects.shrink,
      tone: 'text-rose-400',
    });
  }
  if (hud.activeEffects.fireball > 0) {
    activeEffectItems.push({
      label: 'Ateş Topu',
      sec: hud.activeEffects.fireball,
      tone: 'text-orange-400',
    });
  }
  if (hud.activeEffects.laser > 0) {
    activeEffectItems.push({
      label: 'Çift Lazer',
      sec: hud.activeEffects.laser,
      tone: 'text-amber-400',
    });
  }
  if (hud.activeEffects.slow > 0) {
    activeEffectItems.push({
      label: 'Yavaş Top',
      sec: hud.activeEffects.slow,
      tone: 'text-sky-400',
    });
  }

  return (
    <div className="min-h-screen bg-[#090D18] text-slate-100 flex flex-col">
      {/* Top Bar (3-zone contract) */}
      <header className="w-full border-b border-slate-800/80 bg-[#0D1322]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={handleReturnToMenu}
            className="font-display text-lg font-bold tracking-tight text-slate-50 hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
          >
            Tuğla Kırma DX
          </button>

          <div className="hidden md:flex items-center gap-2.5 text-sm text-slate-400 whitespace-nowrap">
            <span className="text-slate-200 font-medium">
              Bölüm {hud.levelIndex + 1}/{hud.totalLevels}
            </span>
            <span aria-hidden="true">·</span>
            <span>{hud.levelName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              Kalan Tuğla: {hud.bricksRemaining}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <PWAHeaderButton
              isInstallable={pwa.isInstallable}
              isInstalled={pwa.isInstalled}
              isIOS={pwa.isIOS}
              onInstall={async () => {
                blurActive();
                return pwa.install();
              }}
              onOpenIOSGuide={() => {
                blurActive();
                setManualIOSGuideOpen(true);
              }}
            />

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-50 border border-slate-700/80 rounded-lg hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              <span>{muted ? 'Sessiz' : 'Ses Açık'}</span>
            </button>

            {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
              <button
                type="button"
                onClick={handleTogglePause}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                {gameState === 'PAUSED' ? (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Devam Et</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>Duraklat</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Arena Section */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-4 sm:py-6">
        <div className="w-full max-w-[840px] flex flex-col gap-3">
          {/* Crisp HUD Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2.5 rounded-xl bg-[#111829] border border-slate-800">
            <div className="flex items-center gap-6">
              <div>
                <div className="text-[11px] font-medium text-slate-400">
                  Puan
                </div>
                <div className="font-mono-tabular text-xl font-bold text-amber-400 leading-tight">
                  {hud.score}
                </div>
              </div>

              <div className="h-7 w-px bg-slate-800" aria-hidden="true" />

              <div>
                <div className="text-[11px] font-medium text-slate-400">
                  En Yüksek
                </div>
                <div className="font-mono-tabular text-xl font-bold text-slate-100 leading-tight">
                  {hud.highScore}
                </div>
              </div>

              {hud.combo >= 2 && (
                <>
                  <div className="h-7 w-px bg-slate-800" aria-hidden="true" />
                  <div>
                    <div className="text-[11px] font-medium text-slate-400">
                      Seri
                    </div>
                    <div className="font-mono-tabular text-xl font-bold text-cyan-400 leading-tight">
                      {hud.combo}×
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Active Power-Up Timers (only shown when active) */}
            {activeEffectItems.length > 0 && (
              <div className="flex items-center gap-3 text-xs font-medium">
                {activeEffectItems.map((item, idx) => (
                  <span
                    key={item.label}
                    className="inline-flex items-center gap-1.5"
                  >
                    {idx > 0 && (
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <span className={item.tone}>
                      {item.label} ({item.sec}sn)
                    </span>
                  </span>
                ))}
              </div>
            )}

            {/* Lives */}
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-slate-400">Can</span>
              <div
                className="flex items-center gap-1"
                aria-label={`Kalan Can: ${hud.lives}`}
              >
                {Array.from({ length: 5 }).map((_, i) => {
                  const active = i < hud.lives;
                  if (i >= 3 && !active) return null;
                  return (
                    <Heart
                      key={i}
                      className={`w-4 h-4 transition-opacity ${
                        active
                          ? 'text-rose-500 fill-rose-500'
                          : 'text-slate-700'
                      }`}
                    />
                  );
                })}
                <span className="font-mono-tabular text-sm font-bold text-slate-200 ml-1">
                  {hud.lives}
                </span>
              </div>
            </div>
          </div>

          {/* Canvas Viewport Container */}
          <div className="relative w-full aspect-[840/600] rounded-xl overflow-hidden border border-slate-700/80 bg-[#080C17] shadow-2xl shadow-black/50">
            <canvas
              ref={canvasRef}
              onPointerMove={(e) => {
                if (gameState !== 'PLAYING') return;
                const rect = e.currentTarget.getBoundingClientRect();
                if (rect.width <= 0) return;
                const arenaX = ((e.clientX - rect.left) / rect.width) * ARENA_WIDTH;
                engineRef.current?.setMouseX(arenaX);
              }}
              onPointerDown={(e) => {
                if (gameState !== 'PLAYING') return;
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                const rect = e.currentTarget.getBoundingClientRect();
                if (rect.width > 0) {
                  const arenaX =
                    ((e.clientX - rect.left) / rect.width) * ARENA_WIDTH;
                  engineRef.current?.setMouseX(arenaX);
                }
                engineRef.current?.setKey('fire', true);
              }}
              onPointerUp={() => {
                engineRef.current?.setKey('fire', false);
              }}
              onPointerLeave={() => {
                engineRef.current?.setMouseX(null);
                engineRef.current?.setKey('fire', false);
              }}
              onPointerCancel={() => {
                engineRef.current?.setMouseX(null);
                engineRef.current?.setKey('fire', false);
              }}
              className="block w-full h-full cursor-pointer touch-none"
            />

            {/* TITLE MENU OVERLAY */}
            {gameState === 'TITLE_MENU' && (
              <div className="absolute inset-0 bg-[#080C17]/88 backdrop-blur-sm flex items-center justify-center p-6">
                <div className="w-full max-w-md bg-[#111829] border border-slate-700/80 rounded-xl p-6 sm:p-7 flex flex-col gap-5 text-center">
                  <div className="flex flex-col gap-1.5">
                    <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-50">
                      Tuğla Kırma DX
                    </h1>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Klasik DX-Ball tarzı tuğla kırma deneyimi. Top her tuğlaya
                      çarptığında <strong className="text-amber-400">+10 puan</strong>{' '}
                      kazanırsınız.
                    </p>
                  </div>

                  {/* Keyboard & Mouse Controls Breakdown */}
                  <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-800 text-xs">
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="flex items-center gap-1">
                        <kbd className="px-2 py-1 rounded bg-slate-800 border border-slate-700 font-mono text-slate-200">
                          Fare
                        </kbd>
                        <kbd className="px-1.5 py-1 rounded bg-slate-800 border border-slate-700 font-mono text-slate-200">
                          ←→
                        </kbd>
                      </div>
                      <span className="text-slate-400">Raket (veya A / D)</span>
                    </div>

                    <div className="flex flex-col items-center gap-1.5">
                      <kbd className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 font-mono text-slate-200">
                        Tık / Boşluk
                      </kbd>
                      <span className="text-slate-400">Fırlat / Lazer</span>
                    </div>

                    <div className="flex flex-col items-center gap-1.5">
                      <kbd className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 font-mono text-slate-200">
                        P
                      </kbd>
                      <span className="text-slate-400">Duraklat</span>
                    </div>
                  </div>

                  {/* Starting Level Selector */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Başlangıç Bölümü</span>
                      <span className="text-slate-200 font-medium">
                        {LEVELS[selectedStartLevel].name}
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1.5 p-1 rounded-lg bg-[#0A0F1D] border border-slate-800">
                      {LEVELS.map((lvl, idx) => (
                        <button
                          key={lvl.name}
                          type="button"
                          onClick={() => setSelectedStartLevel(idx)}
                          className={`py-1.5 text-xs font-mono-tabular font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            selectedStartLevel === idx
                              ? 'bg-amber-400 text-slate-950'
                              : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleStartGame}
                    className="w-full py-3 px-6 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-base transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    Oyuna Başla
                  </button>
                </div>
              </div>
            )}

            {/* PAUSED OVERLAY */}
            {gameState === 'PAUSED' && (
              <div className="absolute inset-0 bg-[#080C17]/80 backdrop-blur-sm flex items-center justify-center p-6">
                <div className="w-full max-w-sm bg-[#111829] border border-slate-700/80 rounded-xl p-6 flex flex-col gap-4 text-center">
                  <h2 className="font-display text-2xl font-bold text-slate-50">
                    Oyun Duraklatıldı
                  </h2>
                  <p className="text-sm text-slate-400">
                    Bölüm {hud.levelIndex + 1} · {hud.levelName}
                  </p>
                  <div className="flex flex-col gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={handleTogglePause}
                      className="w-full py-2.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                    >
                      Devam Et
                    </button>
                    <button
                      type="button"
                      onClick={handleStartGame}
                      className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
                    >
                      Yeniden Başlat
                    </button>
                    <button
                      type="button"
                      onClick={handleReturnToMenu}
                      className="w-full py-2 px-4 rounded-lg text-slate-400 hover:text-slate-200 font-medium text-sm transition-colors cursor-pointer"
                    >
                      Ana Menüye Dön
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* LEVEL CLEAR OVERLAY */}
            {gameState === 'LEVEL_CLEAR' && (
              <div className="absolute inset-0 bg-[#080C17]/85 backdrop-blur-sm flex items-center justify-center p-6">
                <div className="w-full max-w-sm bg-[#111829] border border-slate-700/80 rounded-xl p-6 flex flex-col gap-4 text-center">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-emerald-400">
                      Bölüm {hud.levelIndex + 1} Temizlendi
                    </span>
                    <h2 className="font-display text-2xl font-bold text-slate-50">
                      {hud.levelName} Tamamlandı
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-800">
                    <div>
                      <div className="text-xs text-slate-400">Toplam Puan</div>
                      <div className="font-mono-tabular text-xl font-bold text-amber-400">
                        {hud.score}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Kalan Can</div>
                      <div className="font-mono-tabular text-xl font-bold text-slate-100">
                        {hud.lives}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleNextLevel}
                    className="w-full py-2.5 px-5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm transition-colors cursor-pointer"
                  >
                    Sonraki Bölüm ({hud.levelIndex + 2}/{hud.totalLevels})
                  </button>
                </div>
              </div>
            )}

            {/* GAME OVER / VICTORY OVERLAY */}
            {(gameState === 'GAME_OVER' || gameState === 'VICTORY') && (
              <div className="absolute inset-0 bg-[#080C17]/88 backdrop-blur-sm flex items-center justify-center p-6">
                <div className="w-full max-w-sm bg-[#111829] border border-slate-700/80 rounded-xl p-6 flex flex-col gap-4 text-center">
                  <div className="flex flex-col gap-1">
                    <span
                      className={`text-xs font-semibold ${
                        gameState === 'VICTORY'
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {gameState === 'VICTORY'
                        ? 'Tüm Bölümler Tamamlandı'
                        : 'Canlar Tükendi'}
                    </span>
                    <h2 className="font-display text-2xl font-bold text-slate-50">
                      {gameState === 'VICTORY' ? 'Zafer!' : 'Oyun Bitti'}
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-800">
                    <div>
                      <div className="text-xs text-slate-400">Final Puanı</div>
                      <div className="font-mono-tabular text-2xl font-bold text-amber-400">
                        {hud.score}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">En Yüksek</div>
                      <div className="font-mono-tabular text-2xl font-bold text-slate-100">
                        {hud.highScore}
                      </div>
                    </div>
                  </div>

                  {hud.score > 0 && hud.score >= hud.highScore && (
                    <p className="text-xs font-semibold text-amber-300">
                      Yeni En Yüksek Skor Rekoru!
                    </p>
                  )}

                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleStartGame}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Tekrar Oyna</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReturnToMenu}
                      className="w-full py-2 px-4 rounded-lg text-slate-400 hover:text-slate-200 font-medium text-sm transition-colors cursor-pointer"
                    >
                      Ana Menüye Dön
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Touch Controls (visible on small/touch viewports) + Desktop Keyboard Hint */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
            <div className="flex md:hidden items-center justify-center gap-2 w-full">
              <button
                type="button"
                onPointerDown={() => engineRef.current?.setKey('left', true)}
                onPointerUp={() => engineRef.current?.setKey('left', false)}
                onPointerLeave={() => engineRef.current?.setKey('left', false)}
                onPointerCancel={() => engineRef.current?.setKey('left', false)}
                aria-label="Raketi Sola Kaydır"
                className="flex-1 h-12 rounded-lg bg-[#111829] border border-slate-700 active:bg-slate-800 flex items-center justify-center gap-1.5 text-sm font-semibold text-slate-200 select-none"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Sola</span>
              </button>

              <button
                type="button"
                onPointerDown={() => engineRef.current?.setKey('fire', true)}
                onPointerUp={() => engineRef.current?.setKey('fire', false)}
                onPointerLeave={() => engineRef.current?.setKey('fire', false)}
                onPointerCancel={() => engineRef.current?.setKey('fire', false)}
                aria-label="Topu Fırlat veya Lazer Ateşle"
                className="px-5 h-12 rounded-lg bg-amber-400 active:bg-amber-300 text-slate-950 flex items-center justify-center gap-1.5 text-sm font-bold select-none"
              >
                <ArrowUp className="w-4 h-4" />
                <span>Fırlat</span>
              </button>

              <button
                type="button"
                onPointerDown={() => engineRef.current?.setKey('right', true)}
                onPointerUp={() => engineRef.current?.setKey('right', false)}
                onPointerLeave={() => engineRef.current?.setKey('right', false)}
                onPointerCancel={() =>
                  engineRef.current?.setKey('right', false)
                }
                aria-label="Raketi Sağa Kaydır"
                className="flex-1 h-12 rounded-lg bg-[#111829] border border-slate-700 active:bg-slate-800 flex items-center justify-center gap-1.5 text-sm font-semibold text-slate-200 select-none"
              >
                <span>Sağa</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="hidden md:flex items-center gap-2 text-xs text-slate-400">
              <span>Kontroller:</span>
              <span className="text-slate-200 font-medium">
                Fare, ← → veya A / D ile raket
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-200 font-medium">
                Sol Tık, Boşluk veya ↑ ile topu fırlat ve lazer ateşle
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-200 font-medium">P ile duraklat</span>
            </div>

            <div className="text-xs text-slate-400">
              Her tuğla vuruşu <span className="text-amber-400 font-semibold">+10 puan</span>
            </div>
          </div>
        </div>
      </main>

      <PWAAutoPrompt
        isInstallable={pwa.isInstallable}
        isInstalled={pwa.isInstalled}
        isIOS={pwa.isIOS}
        isAndroid={pwa.isAndroid}
        autoShowAndroid={pwa.autoShowAndroid}
        autoShowIOS={pwa.autoShowIOS}
        manualIOSGuideOpen={manualIOSGuideOpen}
        onInstall={pwa.install}
        onDismissAndroid={pwa.dismissAndroidAutoPrompt}
        onDismissIOS={pwa.dismissIOSAutoGuide}
        onCloseManualIOSGuide={() => setManualIOSGuideOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}
