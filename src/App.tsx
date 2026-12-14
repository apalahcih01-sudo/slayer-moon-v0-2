import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Pause,
  Gamepad2,
  Settings as SettingsIcon,
  FolderOpen,
  Map,
  Sparkles,
  Crosshair,
} from 'lucide-react';
import { soundSynth } from './audio/synth';
import {
  AllySummonModal,
  ChapterClearModal,
  ChapterGateModal,
  CreditsModal,
  CutsceneModal,
  EndingSummaryModal,
  GameOverModal,
  LoadSlotsModal,
  NarrativeModal,
  PauseModal,
  SettingsModal,
  SkinsModal,
} from './components/GameModals';
import { TouchControls, TouchKey } from './components/TouchControls';
import { MOON_PHASE_CONFIG, SKINS, WORLD_HEIGHT, WORLD_WIDTH, getSkinDefinition } from './game/chapters';
import { SlayerMoonEngine } from './game/engine';
import {
  createFreshSaveSlot,
  deleteSlot,
  formatCoins,
  getMostRecentSlot,
  loadProgress,
  updateSettings,
} from './game/storage';
import {
  CutsceneId,
  GameSettings,
  HudSnapshot,
  InputActionState,
  Modifiers,
  MoonPhase,
  PersistentProgress,
  SaveSlotData,
  SaveSlotId,
} from './types/game';

const INITIAL_HUD: HudSnapshot = {
  screen: 'TITLE_MENU',
  mode: 'STORY',
  activeSlotId: 1,
  chapter: 1,
  stage: 1,
  stageTitle: '1-1 · First Footfall',
  chapterTitle: 'Chapter I: Ashen Courtyard',
  terrainBracket: 'DEFAULT',
  objectiveText: '',
  objectiveProgress: 0,
  hazardName: 'Ash Squall',
  coins: 0,
  lastCoinsEarned: 0,
  allyRemainingSeconds: 0,
  storyChoice: null,
  equippedSkin: 'Porcelain Mask',
  ultCooldown: 0,
  summonCooldown: 0,
  summonsRemaining: 3,
  activeMinionCount: 0,
  passiveHealTimer: 7,
  hp: 5,
  maxHp: 5,
  moonPhase: 'CRESCENT',
  moonMeter: 0,
  score: 0,
  stageScore: 0,
  targetScore: 0,
  combo: 0,
  parries: 0,
  kills: 0,
  deaths: 0,
  elapsedSeconds: 0,
  endlessWave: 1,
  bossName: null,
  bossPhaseLabel: null,
  bossHp: 0,
  bossMaxHp: 0,
  shrineNearby: false,
  modifiers: { glassCrown: false, fasterHex: false, noHeal: false },
  isNgPlus: false,
  endingId: null,
};

function formatAllyTimer(sec: number): string {
  const total = Math.max(0, Math.ceil(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function MoonPhaseSvg({ phase, color }: { phase: MoonPhase; color: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {phase === 'CRESCENT' && (
        <path
          d="M15.5 4.5A8.5 8.5 0 1 0 19.5 16.5A6.8 6.8 0 0 1 15.5 4.5Z"
          fill={color}
        />
      )}
      {phase === 'HALF' && (
        <>
          <circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth="1.5" />
          <path d="M12 3.5A8.5 8.5 0 0 1 12 20.5Z" fill={color} />
        </>
      )}
      {phase === 'FULL' && <circle cx="12" cy="12" r="8.5" fill={color} />}
    </svg>
  );
}

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SlayerMoonEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [progress, setProgress] = useState<PersistentProgress>(() => loadProgress());
  const [modifiers, setModifiers] = useState<Modifiers>({
    glassCrown: false,
    fasterHex: false,
    noHeal: false,
  });
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showChapterGate, setShowChapterGate] = useState(false);
  const [showSkinsModal, setShowSkinsModal] = useState(false);
  const [showAllyModal, setShowAllyModal] = useState(false);
  const [showCredits, setShowCredits] = useState(false);
  const [cutsceneQueue, setCutsceneQueue] = useState<CutsceneId[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const activeCutscene = cutsceneQueue.length > 0 ? cutsceneQueue[0] : null;

  // Isolated mutable input refs so 60fps loop never triggers React re-renders on keystrokes
  const heldKeysRef = useRef<Set<string>>(new Set());
  const touchHeldRef = useRef<Set<TouchKey>>(new Set());
  const justPressedRef = useRef({
    jump: false,
    slash: false,
    dash: false,
    phase: false,
    burst: false,
    summon: false,
    interact: false,
  });

  const clearAllInputs = useCallback(() => {
    heldKeysRef.current.clear();
    touchHeldRef.current.clear();
    justPressedRef.current.jump = false;
    justPressedRef.current.slash = false;
    justPressedRef.current.dash = false;
    justPressedRef.current.phase = false;
    justPressedRef.current.burst = false;
    justPressedRef.current.summon = false;
    justPressedRef.current.interact = false;
  }, []);

  const refreshProgress = useCallback(() => {
    setProgress(loadProgress());
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    const next = updateSettings(patch);
    setProgress(next);
    soundSynth.setMuted(next.settings.muted);
    soundSynth.setVolumes(next.settings.bgmVolume, next.settings.sfxVolume);
    engineRef.current?.setScreenShake(next.settings.screenShake);
  }, []);

  const toggleMute = useCallback(() => {
    const curr = loadProgress().settings.muted;
    handleUpdateSettings({ muted: !curr });
  }, [handleUpdateSettings]);

  const cycleTouchMode = useCallback(() => {
    const order: GameSettings['touchControlsMode'][] = ['AUTO', 'ON', 'OFF'];
    const curr = loadProgress().settings.touchControlsMode;
    const nextMode = order[(order.indexOf(curr) + 1) % order.length];
    handleUpdateSettings({ touchControlsMode: nextMode });
  }, [handleUpdateSettings]);

  const toggleFullscreen = useCallback(() => {
    const target = containerRef.current ?? document.documentElement;
    if (!document.fullscreenElement) {
      target.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    setIsTouchDevice(hasTouch);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Clear active movement/buttons on screen transitions or modal overlays
  const anyOverlayOpen =
    showLoadModal ||
    showSettingsModal ||
    showChapterGate ||
    showSkinsModal ||
    showAllyModal ||
    showCredits ||
    Boolean(activeCutscene);
  useEffect(() => {
    if (hud.screen !== 'PLAYING' || anyOverlayOpen) {
      clearAllInputs();
    }
  }, [hud.screen, anyOverlayOpen, clearAllInputs]);

  // Initialize Engine + 60fps RequestAnimationFrame Loop
  useEffect(() => {
    const engine = new SlayerMoonEngine((snapshot) => {
      setHud(snapshot);
      if (
        snapshot.screen === 'CHAPTER_CLEAR' ||
        snapshot.screen === 'GAME_OVER' ||
        snapshot.screen === 'ENDING_SUMMARY' ||
        snapshot.screen === 'STORY_INTRO'
      ) {
        setProgress(loadProgress());
      }
    });
    engineRef.current = engine;
    engine.emitHud();

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = WORLD_WIDTH * dpr;
      canvas.height = WORLD_HEIGHT * dpr;
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      const held = heldKeysRef.current;
      const tHeld = touchHeldRef.current;
      const jp = justPressedRef.current;

      const input: InputActionState = {
        left: held.has('KeyA') || held.has('ArrowLeft') || tHeld.has('left'),
        right: held.has('KeyD') || held.has('ArrowRight') || tHeld.has('right'),
        down: held.has('KeyS') || held.has('ArrowDown') || tHeld.has('down'),
        jumpHeld:
          held.has('Space') ||
          held.has('KeyW') ||
          held.has('ArrowUp') ||
          tHeld.has('jump'),
        jumpPressed: jp.jump,
        slashPressed: jp.slash,
        dashPressed: jp.dash,
        phasePressed: jp.phase,
        burstPressed: jp.burst,
        summonPressed: jp.summon,
        interactPressed: jp.interact,
      };

      // Consume edge-triggered presses
      jp.jump = false;
      jp.slash = false;
      jp.dash = false;
      jp.phase = false;
      jp.burst = false;
      jp.summon = false;
      jp.interact = false;

      engine.update(rawDt, input);
      if (ctx) {
        engine.render(ctx);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Keyboard & Window Focus/Visibility Cleanup Listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      soundSynth.unlock();

      if (
        ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
      ) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
        }
      }

      const engine = engineRef.current;
      if (!engine) return;
      const screen = engine.getScreen();

      if (e.repeat) return;

      // Global shortcuts
      if (e.code === 'KeyM') {
        toggleMute();
        return;
      }
      if (e.code === 'KeyF') {
        toggleFullscreen();
        return;
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (showCredits) {
          setShowCredits(false);
          return;
        }
        if (showAllyModal) {
          setShowAllyModal(false);
          return;
        }
        if (showSkinsModal) {
          setShowSkinsModal(false);
          return;
        }
        if (showSettingsModal) {
          setShowSettingsModal(false);
          return;
        }
        if (showLoadModal) {
          setShowLoadModal(false);
          return;
        }
        if (showChapterGate) {
          setShowChapterGate(false);
          return;
        }
        if (activeCutscene) {
          return;
        }
        if (screen === 'PLAYING' || screen === 'PAUSED') {
          clearAllInputs();
          engine.togglePause();
          return;
        }
      }

      if (anyOverlayOpen) {
        return;
      }

      // Modal keyboard advancement
      if (screen === 'STORY_INTRO' && (e.code === 'Space' || e.code === 'Enter')) {
        engine.dismissIntroAndPlay();
        return;
      }
      if (screen === 'CHAPTER_CLEAR' && (e.code === 'Space' || e.code === 'Enter')) {
        const snap = engine.getHudSnapshot();
        const wasCh1Final = snap.chapter === 1 && snap.stage >= 10;
        engine.advanceNextChapter();
        if (wasCh1Final) {
          const queue: CutsceneId[] = [];
          if (!engine.hasSeenCutscene('CH1_LOCKED_BOOK')) queue.push('CH1_LOCKED_BOOK');
          if (!engine.hasSeenCutscene('CH2_CHILD_AND_WITCH') && !engine.getStoryChoice()) {
            queue.push('CH2_CHILD_AND_WITCH');
          }
          if (queue.length > 0) setCutsceneQueue(queue);
        }
        return;
      }
      if (screen === 'GAME_OVER' && (e.code === 'Space' || e.code === 'Enter')) {
        engine.retryCurrentChapter();
        return;
      }
      if (screen === 'TITLE_MENU' && e.code === 'Enter') {
        const latest = getMostRecentSlot(loadProgress());
        if (latest) {
          engine.loadSaveSlot({
            ...latest,
            equippedSkin: engine.getHudSnapshot().equippedSkin,
          });
          const snap = engine.getHudSnapshot();
          if (
            snap.chapter === 2 &&
            !engine.hasSeenCutscene('CH2_CHILD_AND_WITCH') &&
            !engine.getStoryChoice()
          ) {
            setCutsceneQueue(['CH2_CHILD_AND_WITCH']);
          }
        } else {
          engine.startNewGameInSlot(1, modifiers, loadProgress().ngPlusUnlocked);
          setCutsceneQueue(['OPENING_AWAKENING']);
        }
        refreshProgress();
        return;
      }

      if (screen !== 'PLAYING') {
        return;
      }

      heldKeysRef.current.add(e.code);

      if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
        justPressedRef.current.jump = true;
      }
      if (e.code === 'KeyJ' || e.code === 'KeyZ') {
        justPressedRef.current.slash = true;
      }
      if (e.code === 'KeyK' || e.code === 'KeyX') {
        justPressedRef.current.dash = true;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
        justPressedRef.current.phase = true;
      }
      if (e.code === 'KeyL' || e.code === 'KeyC') {
        justPressedRef.current.burst = true;
      }
      if (e.code === 'KeyU' || e.code === 'KeyV') {
        justPressedRef.current.summon = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
    };

    const onBlur = () => {
      clearAllInputs();
    };

    const onVisibility = () => {
      if (document.hidden) {
        clearAllInputs();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    activeCutscene,
    anyOverlayOpen,
    clearAllInputs,
    modifiers,
    refreshProgress,
    showAllyModal,
    showChapterGate,
    showCredits,
    showLoadModal,
    showSettingsModal,
    showSkinsModal,
    toggleFullscreen,
    toggleMute,
  ]);

  const handleTouchSyncHeld = useCallback((held: Set<TouchKey>) => {
    touchHeldRef.current = held;
  }, []);

  const handleTouchJustPressed = useCallback((key: TouchKey) => {
    soundSynth.unlock();
    if (key === 'jump') justPressedRef.current.jump = true;
    if (key === 'slash') justPressedRef.current.slash = true;
    if (key === 'dash') justPressedRef.current.dash = true;
    if (key === 'phase') justPressedRef.current.phase = true;
    if (key === 'burst') justPressedRef.current.burst = true;
    if (key === 'summon') justPressedRef.current.summon = true;
  }, []);

  const maybeQueueChapter2Cutscene = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const snap = engine.getHudSnapshot();
    if (
      snap.chapter === 2 &&
      !engine.hasSeenCutscene('CH2_CHILD_AND_WITCH') &&
      !engine.getStoryChoice()
    ) {
      setCutsceneQueue(['CH2_CHILD_AND_WITCH']);
    }
  }, []);

  const handleStartNewGame = (slotId?: SaveSlotId) => {
    soundSynth.unlock();
    clearAllInputs();
    const targetSlot =
      slotId ??
      (([1, 2, 3] as SaveSlotId[]).find((id) => !progress.slots[id]) ?? progress.activeSlotId);
    setShowLoadModal(false);
    setShowChapterGate(false);
    engineRef.current?.startNewGameInSlot(targetSlot, modifiers, progress.ngPlusUnlocked);
    setCutsceneQueue(['OPENING_AWAKENING']);
    refreshProgress();
  };

  const recentSlot = getMostRecentSlot(progress);

  const handleContinue = () => {
    if (!recentSlot) return;
    soundSynth.unlock();
    clearAllInputs();
    engineRef.current?.loadSaveSlot({
      ...recentSlot,
      equippedSkin: hud.equippedSkin,
    });
    maybeQueueChapter2Cutscene();
    refreshProgress();
  };

  const handleLoadSlot = (slot: SaveSlotData) => {
    soundSynth.unlock();
    clearAllInputs();
    setShowLoadModal(false);
    engineRef.current?.loadSaveSlot(slot);
    maybeQueueChapter2Cutscene();
    refreshProgress();
  };

  const handleDeleteSlot = (slotId: SaveSlotId) => {
    const next = deleteSlot(slotId);
    setProgress(next);
  };

  const handleSelectGateStage = (chapterId: number, stageId: number) => {
    soundSynth.unlock();
    clearAllInputs();
    setShowChapterGate(false);
    const baseSlot =
      progress.slots[progress.activeSlotId] ??
      recentSlot ??
      createFreshSaveSlot(1, modifiers, progress.ngPlusUnlocked);
    engineRef.current?.loadSaveSlot(baseSlot, chapterId, stageId);
    maybeQueueChapter2Cutscene();
    refreshProgress();
  };

  const handleAdvanceNextChapter = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const wasCh1Final = hud.chapter === 1 && hud.stage >= 10;
    engine.advanceNextChapter();
    if (wasCh1Final) {
      const queue: CutsceneId[] = [];
      if (!engine.hasSeenCutscene('CH1_LOCKED_BOOK')) queue.push('CH1_LOCKED_BOOK');
      if (!engine.hasSeenCutscene('CH2_CHILD_AND_WITCH') && !engine.getStoryChoice()) {
        queue.push('CH2_CHILD_AND_WITCH');
      }
      if (queue.length > 0) setCutsceneQueue(queue);
    }
    refreshProgress();
  };

  const handleCompleteCutscene = (choice?: string) => {
    if (!activeCutscene) return;
    engineRef.current?.markCutsceneSeen(activeCutscene);
    if (choice) {
      engineRef.current?.setStoryChoice(choice);
    }
    setCutsceneQueue((prev) => prev.slice(1));
    refreshProgress();
  };

  const handleSkipCutscene = () => {
    if (!activeCutscene) return;
    engineRef.current?.markCutsceneSeen(activeCutscene);
    if (activeCutscene === 'CH2_CHILD_AND_WITCH' && !engineRef.current?.getStoryChoice()) {
      engineRef.current?.setStoryChoice('Search for the Key');
    }
    setCutsceneQueue((prev) => prev.slice(1));
    refreshProgress();
  };

  const handleStartEndless = () => {
    soundSynth.unlock();
    clearAllInputs();
    engineRef.current?.startEndlessRun(modifiers);
  };

  const showTouchControls =
    hud.screen === 'PLAYING' &&
    !anyOverlayOpen &&
    (progress.settings.touchControlsMode === 'ON' ||
      (progress.settings.touchControlsMode === 'AUTO' && isTouchDevice));

  const phaseCfg = MOON_PHASE_CONFIG[hud.moonPhase];

  return (
    <div
      ref={containerRef}
      className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-[#05070d]"
    >
      {/* Responsive 16:9 Canvas Stage (auto-fits itch.io iframes and fullscreens cleanly) */}
      <div className="relative flex aspect-video max-h-full w-full max-w-[177.78vh] items-center justify-center overflow-hidden bg-[#07090f] shadow-2xl">
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          onPointerDown={() => soundSynth.unlock()}
        />

        {/* PLAYING HUD (Low-occlusion perimeter overlay) */}
        {hud.screen !== 'TITLE_MENU' && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
            {/* Top Bar */}
            <div className="flex items-start justify-between gap-4">
              {/* Top-Left: HP + Moon Phase + Moon Meter */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-1" aria-label={`HP ${hud.hp} of ${hud.maxHp}`}>
                    {Array.from({ length: hud.maxHp }).map((_, i) => (
                      <span
                        key={i}
                        className={`inline-block h-3 w-3 rotate-45 border transition-colors ${
                          i < hud.hp
                            ? 'border-slate-100 bg-slate-100'
                            : 'border-slate-600 bg-slate-950/60'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-slate-200 tabular-nums">
                    HP {hud.hp}/{hud.maxHp}
                  </span>
                </div>

                {/* Active Moon Phase & Moon Meter */}
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => (justPressedRef.current.phase = true)}
                    title="Cycle Moon Phase (Shift / E)"
                    className="pointer-events-auto flex cursor-pointer items-center gap-1.5 border border-slate-700/60 bg-slate-950/65 px-2 py-1 text-xs font-medium hover:border-slate-500"
                    style={{ color: phaseCfg.color }}
                  >
                    <MoonPhaseSvg phase={hud.moonPhase} color={phaseCfg.color} />
                    <span>{phaseCfg.name}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <div className="h-2 w-24 overflow-hidden border border-slate-700/70 bg-slate-900/90">
                      <div
                        className="h-full transition-all duration-100"
                        style={{
                          width: `${Math.round(hud.moonMeter)}%`,
                          backgroundColor: hud.moonMeter >= 50 ? '#fde047' : phaseCfg.color,
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-slate-300 tabular-nums">
                      {Math.round(hud.moonMeter)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (hud.ultCooldown <= 0) justPressedRef.current.burst = true;
                      }}
                      className={`pointer-events-auto cursor-pointer border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums transition-colors ${
                        hud.ultCooldown <= 0
                          ? hud.equippedSkin === 'Violet Skull Mage'
                            ? 'border-orange-300/70 bg-orange-400/20 text-orange-200 hover:bg-orange-400/30'
                            : hud.equippedSkin === 'Ronin Straw Hat'
                              ? 'border-amber-300/70 bg-amber-300/20 text-amber-200 hover:bg-amber-300/30'
                              : 'border-sky-300/70 bg-sky-300/20 text-sky-200 hover:bg-sky-300/30'
                          : 'border-slate-700 bg-slate-900/80 text-slate-400'
                      }`}
                    >
                      {hud.equippedSkin === 'Violet Skull Mage'
                        ? hud.ultCooldown <= 0
                          ? 'L/C Fireball'
                          : `Fireball ${hud.ultCooldown.toFixed(1)}s`
                        : hud.equippedSkin === 'Ronin Straw Hat'
                          ? hud.ultCooldown <= 0
                            ? 'L/C Tempest'
                            : `Tempest ${hud.ultCooldown.toFixed(1)}s`
                          : hud.ultCooldown <= 0
                            ? 'L/C Iaijutsu'
                            : `Iaijutsu ${hud.ultCooldown.toFixed(1)}s`}
                    </button>
                    {hud.equippedSkin === 'Violet Skull Mage' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (hud.summonsRemaining > 0 && hud.summonCooldown <= 0) {
                              justPressedRef.current.summon = true;
                            }
                          }}
                          className={`pointer-events-auto cursor-pointer border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums transition-colors ${
                            hud.summonsRemaining > 0 && hud.summonCooldown <= 0
                              ? 'border-purple-400/70 bg-purple-500/20 text-purple-200 hover:bg-purple-500/30'
                              : 'border-slate-700 bg-slate-900/80 text-slate-400'
                          }`}
                        >
                          U/V Minion ({hud.summonsRemaining}/3)
                        </button>
                        {!hud.modifiers.noHeal && hud.hp < hud.maxHp && (
                          <span className="border border-purple-400/40 bg-purple-950/60 px-1.5 py-0.5 text-[10px] text-purple-200 tabular-nums">
                            Mend {hud.passiveHealTimer.toFixed(1)}s
                          </span>
                        )}
                      </>
                    )}
                    {hud.allyRemainingSeconds > 0 && (
                      <span className="border border-sky-400/50 bg-sky-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 tabular-nums">
                        Ally · {formatAllyTimer(hud.allyRemainingSeconds)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Top-Center: Stage, Objective & Hazard */}
              <div className="hidden flex-col items-center text-center sm:flex">
                <div className="text-xs font-semibold tracking-wide text-slate-200">
                  {hud.chapterTitle} · <span className="text-sky-300">{hud.stageTitle}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300 tabular-nums">
                  {hud.objectiveText} · <span className="text-slate-400">{hud.hazardName}</span>
                  {hud.chapter === 2 && hud.storyChoice ? (
                    <span className="text-fuchsia-300/90"> · {hud.storyChoice}</span>
                  ) : null}
                </div>
                {hud.objectiveProgress > 0 && (
                  <div className="mt-1 h-1 w-44 overflow-hidden bg-slate-900/80">
                    <div
                      className="h-full bg-slate-200 transition-all duration-150"
                      style={{ width: `${Math.round(hud.objectiveProgress * 100)}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Top-Right: Score, Coins, Parries + Utility Buttons */}
              <div className="flex items-center gap-3">
                <div className="text-right text-xs tabular-nums">
                  <div className="font-semibold text-slate-100">
                    {hud.score} pts · <span className="text-amber-300">{formatCoins(hud.coins)} Coins</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {hud.combo > 1 ? (
                      <span className="font-semibold text-amber-300">{hud.combo}x Combo · </span>
                    ) : null}
                    Parries {hud.parries} · Slot {hud.activeSlotId}
                  </div>
                </div>

                <div className="pointer-events-auto flex items-center gap-1">
                  <button
                    type="button"
                    onClick={cycleTouchMode}
                    title={`On-Screen Controls: ${progress.settings.touchControlsMode}`}
                    aria-label="Toggle Touch Controls"
                    className={`cursor-pointer border border-slate-700/60 bg-slate-950/65 p-2 text-slate-300 hover:text-white ${
                      showTouchControls ? 'border-sky-400/60 text-sky-300' : ''
                    }`}
                  >
                    <Gamepad2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSettingsModal(true)}
                    title="Settings"
                    aria-label="Open Settings"
                    className="cursor-pointer border border-slate-700/60 bg-slate-950/65 p-2 text-slate-300 hover:text-white"
                  >
                    <SettingsIcon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleMute}
                    title="Mute / Unmute (M)"
                    aria-label="Toggle Sound"
                    className="cursor-pointer border border-slate-700/60 bg-slate-950/65 p-2 text-slate-300 hover:text-white"
                  >
                    {progress.settings.muted ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    title="Fullscreen (F)"
                    aria-label="Toggle Fullscreen"
                    className="cursor-pointer border border-slate-700/60 bg-slate-950/65 p-2 text-slate-300 hover:text-white"
                  >
                    {isFullscreen ? (
                      <Minimize2 className="h-4 w-4" />
                    ) : (
                      <Maximize2 className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.togglePause()}
                    title="Pause (P)"
                    aria-label="Pause Game"
                    className="cursor-pointer border border-slate-700/60 bg-slate-950/65 p-2 text-slate-300 hover:text-white"
                  >
                    <Pause className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Boss HP Bar */}
            {hud.bossName && (
              <div className="mx-auto mb-1 w-full max-w-md text-center">
                <div className="mb-1 flex items-center justify-between text-xs font-semibold text-amber-200">
                  <span>
                    {hud.bossName}
                    {hud.bossPhaseLabel ? (
                      <span className="ml-2 text-[11px] font-normal text-rose-300">
                        · {hud.bossPhaseLabel}
                      </span>
                    ) : null}
                  </span>
                  <span className="tabular-nums">
                    {Math.ceil(hud.bossHp)} / {hud.bossMaxHp}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden border border-amber-400/40 bg-slate-950/85">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-amber-300 transition-all duration-100"
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* TOUCH / MOUSE CONTROLS */}
        <TouchControls
          visible={showTouchControls}
          moonPhase={hud.moonPhase}
          moonMeter={hud.moonMeter}
          equippedSkin={hud.equippedSkin}
          ultCooldown={hud.ultCooldown}
          summonCooldown={hud.summonCooldown}
          summonsRemaining={hud.summonsRemaining}
          touchScale={progress.settings.touchScale}
          touchSide={progress.settings.touchSide}
          onSyncHeld={handleTouchSyncHeld}
          onJustPressed={handleTouchJustPressed}
        />

        {/* RPG TITLE SCREEN */}
        {hud.screen === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-r from-[#05070e]/94 via-[#05070e]/72 to-transparent p-6 sm:p-10">
            {/* Top Utility Row */}
            <div className="flex items-center justify-between">
              <div className="text-xs text-slate-400">
                Action RPG Platformer · Free / Pay What You Want
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(true)}
                  className="flex cursor-pointer items-center gap-1.5 border border-slate-700/70 bg-slate-950/60 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
                >
                  <SettingsIcon className="h-3.5 w-3.5" />
                  <span>Settings</span>
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  className="flex cursor-pointer items-center gap-1.5 border border-slate-700/70 bg-slate-950/60 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
                >
                  {progress.settings.muted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  <span>{progress.settings.muted ? 'Muted' : 'Audio On'}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="flex cursor-pointer items-center gap-1.5 border border-slate-700/70 bg-slate-950/60 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                  <span>Fullscreen</span>
                </button>
              </div>
            </div>

            {/* Main Title Lockup & RPG Menu */}
            <div className="my-auto max-w-md">
              <div className="flex items-center gap-3.5">
                <svg width="42" height="42" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                  <path
                    d="M31 9C21 10 14 18 15 28C16 36 22 41 31 41C24 38 21 32 21 25C21 18 25 12 31 9Z"
                    fill="#e2e8f0"
                  />
                  <path
                    d="M17 9L15 3L20 7L24 1L28 7L33 3L31 9"
                    stroke="#fcd34d"
                    strokeWidth="1.6"
                    strokeLinejoin="miter"
                  />
                </svg>
                <div>
                  <h1 className="font-display text-4xl font-semibold tracking-wider text-slate-100 sm:text-5xl">
                    SLAYER MOON
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Three moon heroes · Deflecting steel · Chapters 1–11
                  </p>
                </div>
              </div>

              {/* 3-Character Interactive Roster Preview Strip */}
              <div className="mt-4 max-w-sm border border-slate-700/70 bg-slate-950/75 p-2.5">
                <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Select Active Hero</span>
                  <button
                    type="button"
                    onClick={() => setShowSkinsModal(true)}
                    className="cursor-pointer text-amber-300 hover:text-amber-200 underline underline-offset-2"
                  >
                    Details
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {SKINS.map((char) => {
                    const selected = hud.equippedSkin === char.id;
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => {
                          soundSynth.unlock();
                          engineRef.current?.setEquippedSkin(char.id);
                          refreshProgress();
                        }}
                        className={`cursor-pointer border px-2 py-1.5 text-left transition-colors ${
                          selected
                            ? 'border-slate-200/80 bg-slate-800/90 text-slate-100'
                            : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                        }`}
                        style={
                          selected
                            ? { borderColor: char.auraColor, boxShadow: `0 0 12px ${char.auraColor}28` }
                            : undefined
                        }
                      >
                        <div className="truncate text-[11px] font-semibold" style={{ color: selected ? char.auraColor : undefined }}>
                          {char.shortName}
                        </div>
                        <div className="truncate text-[10px] text-slate-400">{char.displayName}</div>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-1.5 truncate text-[11px] text-slate-300">
                  <span style={{ color: getSkinDefinition(hud.equippedSkin).auraColor }}>
                    {getSkinDefinition(hud.equippedSkin).ultName}
                  </span>
                </div>
              </div>

              {/* Primary RPG Menu Actions */}
              <div className="mt-3.5 flex max-w-sm flex-col gap-2">
                {recentSlot && (
                  <button
                    type="button"
                    onClick={handleContinue}
                    className="flex cursor-pointer items-center justify-between bg-slate-100 px-4 py-2.5 text-left text-sm font-semibold text-slate-950 transition-colors hover:bg-white"
                  >
                    <div>
                      <div>
                        Continue · Slot {recentSlot.slotId} ({recentSlot.chapter}-{recentSlot.stage})
                      </div>
                      <div className="text-[11px] font-normal text-slate-600 tabular-nums">
                        {formatCoins(recentSlot.coins)} Coins · {getSkinDefinition(recentSlot.equippedSkin).displayName}
                      </div>
                    </div>
                    <span className="text-xs font-normal text-slate-600">Enter</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleStartNewGame()}
                  className={`flex cursor-pointer items-center justify-between px-4 py-2 text-sm font-semibold transition-colors ${
                    recentSlot
                      ? 'border border-slate-600 bg-slate-950/75 text-slate-100 hover:border-slate-400 hover:bg-slate-900'
                      : 'bg-slate-100 text-slate-950 hover:bg-white'
                  }`}
                >
                  <span>{progress.ngPlusUnlocked ? 'New Game+' : 'New Game'}</span>
                  {!recentSlot && <span className="text-xs font-normal text-slate-600">Enter</span>}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLoadModal(true)}
                    className="flex cursor-pointer items-center justify-center gap-1.5 border border-slate-700 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>Load (3 Slots)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowChapterGate(true)}
                    className="flex cursor-pointer items-center justify-center gap-1.5 border border-slate-700 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white"
                  >
                    <Map className="h-3.5 w-3.5" />
                    <span>Chapters (1–11)</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSkinsModal(true)}
                    className="flex cursor-pointer items-center justify-between border border-amber-300/40 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-amber-200 hover:border-amber-300/80"
                  >
                    <span className="truncate">Roster · {getSkinDefinition(hud.equippedSkin).shortName}</span>
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAllyModal(true)}
                    className="flex cursor-pointer items-center justify-between border border-sky-400/40 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-sky-200 hover:border-sky-300 tabular-nums"
                  >
                    <span className="truncate">
                      {hud.allyRemainingSeconds > 0
                        ? `Ally · ${formatAllyTimer(hud.allyRemainingSeconds)}`
                        : 'Summon Ally'}
                    </span>
                    <Crosshair className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                  </button>
                </div>

                {/* Eclipse Endless Mode */}
                {progress.endlessUnlocked ? (
                  <button
                    type="button"
                    onClick={handleStartEndless}
                    className="flex cursor-pointer items-center justify-between border border-amber-300/50 bg-amber-300/10 px-4 py-1.5 text-left text-xs font-semibold text-amber-200 hover:bg-amber-300/20"
                  >
                    <span>Eclipse Endless</span>
                    <span className="text-[11px] font-normal text-amber-200/80 tabular-nums">
                      Best: {progress.endlessHighScore} (W{progress.endlessBestWave})
                    </span>
                  </button>
                ) : (
                  <div className="border border-slate-800/80 bg-slate-950/40 px-3 py-1 text-[11px] text-slate-500">
                    Eclipse Endless · Unlocks after Chapter 7
                  </div>
                )}

                {/* NG+ Modifiers */}
                {progress.ngPlusUnlocked && (
                  <div className="mt-1 border-t border-slate-800/80 pt-2">
                    <div className="mb-1 text-[11px] font-medium text-slate-400">
                      New Game+ Modifiers (Optional)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { key: 'glassCrown', label: 'Glass Crown (2 HP · 1.5x)' },
                          { key: 'fasterHex', label: 'Faster Hex (+30%)' },
                          { key: 'noHeal', label: 'No Heal' },
                        ] as const
                      ).map((m) => {
                        const active = modifiers[m.key];
                        return (
                          <button
                            key={m.key}
                            type="button"
                            onClick={() =>
                              setModifiers((prev) => ({ ...prev, [m.key]: !prev[m.key] }))
                            }
                            className={`cursor-pointer border px-2 py-0.5 text-[11px] transition-colors ${
                              active
                                ? 'border-amber-300/70 bg-amber-300/15 text-amber-200'
                                : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowCredits(true)}
                  className="cursor-pointer self-start pt-0.5 text-xs text-slate-400 underline underline-offset-4 hover:text-slate-200"
                >
                  Guide, Endings ({progress.unlockedEndings.length}/3) & Tip Jar Info
                </button>
              </div>
            </div>

            {/* Bottom Control Hint & PWYW Note */}
            <div className="flex flex-col gap-1 border-t border-slate-800/70 pt-3 text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
              <div>
                WASD / Arrows Move · Space Jump · J / Z Slash & Parry · K / X Dash · Shift / E Phase · L / C Skill · U / V Summon · P Pause
              </div>
              <div className="text-slate-500">
                Free to play · Optional tips on itch.io appreciated
              </div>
            </div>
          </div>
        )}

        {/* GAME MODALS */}
        {hud.screen === 'STORY_INTRO' && !activeCutscene && (
          <NarrativeModal
            chapter={hud.chapter}
            stage={hud.stage}
            storyChoice={engineRef.current?.getStoryChoice() ?? hud.storyChoice}
            onSelectChoice={(choice) => {
              engineRef.current?.setStoryChoice(choice);
              refreshProgress();
            }}
            onStart={() => engineRef.current?.dismissIntroAndPlay()}
          />
        )}

        {hud.screen === 'PAUSED' && (
          <PauseModal
            hud={hud}
            onResume={() => engineRef.current?.togglePause()}
            onRetry={() => engineRef.current?.retryCurrentChapter()}
            onOpenAlly={() => setShowAllyModal(true)}
            onOpenSkins={() => setShowSkinsModal(true)}
            onOpenSettings={() => setShowSettingsModal(true)}
            onTitle={() => {
              refreshProgress();
              engineRef.current?.returnToTitle();
            }}
          />
        )}

        {hud.screen === 'CHAPTER_CLEAR' && (
          <ChapterClearModal
            hud={hud}
            onNext={handleAdvanceNextChapter}
            onReplay={() => engineRef.current?.retryCurrentChapter()}
            onTitle={() => {
              refreshProgress();
              engineRef.current?.returnToTitle();
            }}
          />
        )}

        {hud.screen === 'GAME_OVER' && (
          <GameOverModal
            hud={hud}
            onRetry={() => engineRef.current?.retryCurrentChapter()}
            onTitle={() => {
              refreshProgress();
              engineRef.current?.returnToTitle();
            }}
          />
        )}

        {hud.screen === 'ENDING_SUMMARY' && (
          <EndingSummaryModal
            hud={hud}
            unlockedEndings={progress.unlockedEndings}
            onPlayEndless={() => engineRef.current?.startEndlessRun(modifiers)}
            onTitle={() => {
              refreshProgress();
              engineRef.current?.returnToTitle();
            }}
          />
        )}

        {activeCutscene && (
          <CutsceneModal
            cutsceneId={activeCutscene}
            equippedSkin={hud.equippedSkin}
            onComplete={handleCompleteCutscene}
            onSkip={handleSkipCutscene}
          />
        )}

        {showAllyModal && (
          <AllySummonModal
            coins={hud.coins}
            allyRemainingSeconds={hud.allyRemainingSeconds}
            onSummonPistolAlly={() => {
              engineRef.current?.summonPistolAlly();
              refreshProgress();
            }}
            onClose={() => setShowAllyModal(false)}
          />
        )}

        {showLoadModal && (
          <LoadSlotsModal
            progress={progress}
            onLoadSlot={handleLoadSlot}
            onNewInSlot={(slotId) => handleStartNewGame(slotId)}
            onDeleteSlot={handleDeleteSlot}
            onClose={() => setShowLoadModal(false)}
          />
        )}

        {showSettingsModal && (
          <SettingsModal
            settings={progress.settings}
            onUpdateSettings={handleUpdateSettings}
            onClose={() => setShowSettingsModal(false)}
          />
        )}

        {showChapterGate && (
          <ChapterGateModal
            activeSlot={progress.slots[progress.activeSlotId] ?? recentSlot}
            onSelectStage={handleSelectGateStage}
            onClose={() => setShowChapterGate(false)}
          />
        )}

        {showSkinsModal && (
          <SkinsModal
            equippedSkin={hud.equippedSkin}
            onSelectSkin={(skinId) => {
              engineRef.current?.setEquippedSkin(skinId);
              refreshProgress();
            }}
            onClose={() => setShowSkinsModal(false)}
          />
        )}

        {showCredits && (
          <CreditsModal
            unlockedEndings={progress.unlockedEndings}
            onClose={() => setShowCredits(false)}
          />
        )}
      </div>
    </div>
  );
}
