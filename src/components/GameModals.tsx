import React, { useEffect, useRef, useState } from 'react';
import {
  CHAPTERS,
  CHAPTER_GATE_LIST,
  CUTSCENES,
  ENDINGS,
  PISTOL_ALLY_COST,
  SKINS,
  getStageEnvironment,
  getStoryBranchFlavor,
} from '../game/chapters';
import { renderCutsceneScene } from '../game/renderer';
import { formatCoins } from '../game/storage';
import {
  CutsceneId,
  EndingId,
  GameSettings,
  HudSnapshot,
  PersistentProgress,
  SaveSlotData,
  SaveSlotId,
  SkinId,
} from '../types/game';
import { Check, Crosshair, Lock, Trash2 } from 'lucide-react';

interface NarrativeModalProps {
  chapter: number;
  stage: number;
  storyChoice: string | null;
  onSelectChoice: (choice: string) => void;
  onStart: () => void;
}

export const NarrativeModal: React.FC<NarrativeModalProps> = ({
  chapter,
  stage,
  storyChoice,
  onSelectChoice,
  onStart,
}) => {
  const env = getStageEnvironment(chapter, stage);
  const ch = env.chapter;
  const st = env.stage;
  const themeLabel =
    env.terrainBracket === 'HYBRID_ARENA'
      ? 'Hybrid Arena'
      : env.terrainBracket === 'HAZARD_TERRAIN'
        ? 'Hazard Terrain'
        : 'Default Theme';
  const branchFlavor = getStoryBranchFlavor(ch.id, storyChoice);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#06080f]/82 p-5">
      <div className="w-full max-w-lg border border-slate-700/60 bg-[#0b101d]/95 p-6 sm:p-7 text-center shadow-2xl">
        <p className="text-xs font-medium tracking-widest text-slate-400 uppercase">
          {ch.subtitle} · Stage {st.key} · {themeLabel}
        </p>
        <h2 className="font-display mt-1.5 text-2xl font-semibold text-slate-100 sm:text-3xl">
          {st.title}
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">{ch.title}</p>

        <div className="mt-4 space-y-1.5 text-sm leading-relaxed text-slate-300">
          <p>{ch.narrative[0]}</p>
          <p className="text-slate-400">{ch.narrative[1]}</p>
        </div>

        <div className="mt-4 space-y-1.5 border-t border-slate-800 pt-3.5 text-xs">
          <div className="font-medium text-amber-200/95">
            Objective: {st.objectiveLabel}
          </div>
          {branchFlavor && (
            <div className="text-fuchsia-300/90">
              {branchFlavor}
            </div>
          )}
          <div className="text-slate-400">
            Hazard · {env.hazardName}: {env.hazardDesc}
          </div>
          <div className="text-sky-300/90 tabular-nums">
            Reward: +{formatCoins(st.firstClearCoins)} Coins first clear · +{formatCoins(st.replayCoins)} replay
          </div>
          {ch.bossPhases && ch.bossPhases.length > 0 && stage === ch.stages.length && (
            <div className="pt-1 text-rose-300/90">
              {ch.bossPhases.join(' · ')}
            </div>
          )}
        </div>

        {ch.id === 1 && st.stageId === 1 && (
          <div className="mt-4 border-t border-slate-800 pt-3.5">
            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-2">
              Opening Vow {storyChoice ? `· ${storyChoice}` : '(Optional)'}
            </div>
            <div className="flex items-center justify-center gap-2">
              {['Vow of Dawn', 'Vow of Ash'].map((vow) => {
                const active = storyChoice === vow;
                return (
                  <button
                    key={vow}
                    type="button"
                    onClick={() => onSelectChoice(vow)}
                    className={`cursor-pointer border px-3 py-1.5 text-xs transition-colors ${
                      active
                        ? 'border-amber-300/80 bg-amber-300/15 text-amber-200 font-semibold'
                        : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {vow}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onStart}
            className="cursor-pointer bg-slate-100 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-white whitespace-nowrap"
          >
            Begin Stage {st.key}
          </button>
          <button
            type="button"
            onClick={onStart}
            className="cursor-pointer border border-slate-700 px-4 py-2.5 text-sm text-slate-300 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap"
          >
            Skip (Space)
          </button>
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRetry: () => void;
  onOpenAlly: () => void;
  onOpenSkins: () => void;
  onOpenSettings: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRetry,
  onOpenAlly,
  onOpenSkins,
  onOpenSettings,
  onTitle,
}) => {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#06080f]/80 p-6">
      <div className="w-full max-w-sm border border-slate-700/60 bg-[#0b101d]/95 p-6 text-center shadow-2xl">
        <h2 className="font-display text-2xl font-semibold text-slate-100">Paused</h2>
        <p className="mt-1 text-xs text-slate-400">
          {hud.chapterTitle} · {hud.stageTitle}
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="cursor-pointer bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-white"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="cursor-pointer border border-slate-700 px-5 py-2 text-sm text-slate-200 hover:border-slate-500 hover:bg-slate-800/50"
          >
            Restart {hud.mode === 'ENDLESS' ? 'Endless Run' : 'Stage'}
          </button>
          <button
            type="button"
            onClick={onOpenAlly}
            className="cursor-pointer border border-sky-400/50 px-5 py-2 text-sm text-sky-200 hover:border-sky-300 hover:bg-sky-400/10 tabular-nums"
          >
            {hud.allyRemainingSeconds > 0
              ? `Pistol Ally Active (${formatTime(hud.allyRemainingSeconds)})`
              : `Summon Ally (${formatCoins(hud.coins)} Coins)`}
          </button>
          <button
            type="button"
            onClick={onOpenSkins}
            className="cursor-pointer border border-slate-700 px-5 py-2 text-sm text-slate-200 hover:border-slate-500 hover:bg-slate-800/50"
          >
            Characters ({hud.equippedSkin})
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="cursor-pointer border border-slate-700 px-5 py-2 text-sm text-slate-200 hover:border-slate-500 hover:bg-slate-800/50"
          >
            Settings
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="cursor-pointer border border-slate-800 px-5 py-2 text-sm text-slate-400 hover:border-slate-600 hover:text-slate-200"
          >
            Return to Title
          </button>
        </div>

        <p className="mt-5 border-t border-slate-800 pt-3 text-[11px] leading-relaxed text-slate-400">
          WASD/Arrows Move · Space Jump · J/Z Slash & Parry · K/X Dash · Shift/E Phase · L/C Skill · U/V Summon
        </p>
      </div>
    </div>
  );
};

interface ChapterClearModalProps {
  hud: HudSnapshot;
  onNext: () => void;
  onReplay: () => void;
  onTitle: () => void;
}

export const ChapterClearModal: React.FC<ChapterClearModalProps> = ({
  hud,
  onNext,
  onReplay,
  onTitle,
}) => {
  const ch = CHAPTERS[Math.max(0, Math.min(CHAPTERS.length - 1, hud.chapter - 1))];
  const isChapterFinalStage = hud.stage >= ch.stages.length;
  const isCh2Final = isChapterFinalStage && hud.chapter >= 2;
  const nextLabel = isCh2Final
    ? 'Chapter II Complete · Title Menu'
    : isChapterFinalStage
      ? `Continue to Chapter ${hud.chapter + 1}`
      : `Next Stage (${hud.chapter}-${hud.stage + 1})`;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#06080f]/75 p-6">
      <div className="w-full max-w-md border border-slate-700/60 bg-[#0b101d]/95 p-7 text-center shadow-2xl">
        <p className="text-xs tracking-widest text-sky-300 uppercase">Stage Clear</p>
        <h2 className="font-display mt-2 text-2xl font-semibold text-slate-100">
          {hud.stageTitle}
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">{hud.chapterTitle}</p>

        <div className="mt-5 grid grid-cols-4 gap-2 border-y border-slate-800 py-4 text-xs">
          <div>
            <div className="text-slate-400">Coins</div>
            <div className="mt-1 text-base font-semibold text-amber-300 tabular-nums">
              +{formatCoins(hud.lastCoinsEarned)}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Bank</div>
            <div className="mt-1 text-base font-semibold text-slate-100 tabular-nums">
              {formatCoins(hud.coins)}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Parries</div>
            <div className="mt-1 text-base font-semibold text-sky-300 tabular-nums">
              {hud.parries}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Score</div>
            <div className="mt-1 text-base font-semibold text-slate-100 tabular-nums">
              {hud.score}
            </div>
          </div>
        </div>

        <p className="mt-4 text-xs text-slate-400">
          Slot {hud.activeSlotId} saved.
          {isCh2Final
            ? ' Chapters 3–11 are locked.'
            : hud.modifiers.noHeal
              ? ' (No Heal modifier active)'
              : ' +2 HP restored on next stage.'}
        </p>

        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={onNext}
            className="cursor-pointer bg-slate-100 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:bg-white"
          >
            {nextLabel}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onReplay}
              className="flex-1 cursor-pointer border border-slate-700 px-4 py-2 text-xs text-slate-200 hover:border-slate-500 hover:text-white tabular-nums"
            >
              Replay (+0.40 Coins)
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="flex-1 cursor-pointer border border-slate-800 px-4 py-2 text-xs text-slate-400 hover:border-slate-600 hover:text-slate-200"
            >
              Title Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  hud: HudSnapshot;
  onRetry: () => void;
  onTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ hud, onRetry, onTitle }) => {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#06080f]/70 p-6">
      <div className="w-full max-w-md border border-rose-900/50 bg-[#0b0e17]/95 p-7 text-center shadow-2xl">
        <p className="text-xs tracking-widest text-rose-400 uppercase">Mask Shattered</p>
        <h2 className="font-display mt-2 text-3xl font-semibold text-slate-100">Fallen</h2>
        <p className="mt-2 text-sm text-slate-400">
          {hud.mode === 'ENDLESS'
            ? `Reached Wave ${hud.endlessWave} with ${hud.score} points.`
            : `The crown rests in ${hud.stageTitle}.`}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3 border-y border-slate-800 py-3.5 text-xs">
          <div>
            <div className="text-slate-400">Score</div>
            <div className="mt-1 text-sm font-semibold text-slate-100 tabular-nums">{hud.score}</div>
          </div>
          <div>
            <div className="text-slate-400">Parries</div>
            <div className="mt-1 text-sm font-semibold text-amber-300 tabular-nums">{hud.parries}</div>
          </div>
          <div>
            <div className="text-slate-400">Slain</div>
            <div className="mt-1 text-sm font-semibold text-slate-100 tabular-nums">{hud.kills}</div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="cursor-pointer bg-slate-100 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:bg-white"
          >
            {hud.mode === 'ENDLESS' ? 'Play Again' : 'Retry Stage'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="cursor-pointer border border-slate-700 px-4 py-2.5 text-sm text-slate-300 hover:border-slate-500 hover:text-white"
          >
            Title Menu
          </button>
        </div>
      </div>
    </div>
  );
};

function formatTime(sec: number): string {
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

interface EndingSummaryModalProps {
  hud: HudSnapshot;
  unlockedEndings: EndingId[];
  onPlayEndless: () => void;
  onTitle: () => void;
}

export const EndingSummaryModal: React.FC<EndingSummaryModalProps> = ({
  hud,
  unlockedEndings,
  onPlayEndless,
  onTitle,
}) => {
  const ending = hud.endingId ? ENDINGS[hud.endingId] : ENDINGS.SAD_CROWN;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#05070e]/90 p-5">
      <div className="w-full max-w-xl border border-slate-700/70 bg-[#0b101d] p-7 text-center shadow-2xl">
        <p className="text-xs tracking-widest text-slate-400 uppercase">Run Complete · Ending</p>
        <h2
          className="font-display mt-2 text-3xl font-semibold"
          style={{ color: ending.accent }}
        >
          {ending.title}
        </h2>

        <p className="mt-4 text-sm leading-relaxed text-slate-200">{ending.epilogue}</p>

        <div className="mt-5 grid grid-cols-2 gap-3 border-y border-slate-800 py-4 text-xs sm:grid-cols-4">
          <div>
            <div className="text-slate-400">Final Score</div>
            <div className="mt-1 text-base font-semibold text-slate-100 tabular-nums">
              {hud.score}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Time</div>
            <div className="mt-1 text-base font-semibold text-slate-100 tabular-nums">
              {formatTime(hud.elapsedSeconds)}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Coins</div>
            <div className="mt-1 text-base font-semibold text-amber-300 tabular-nums">
              {formatCoins(hud.coins)}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Deaths</div>
            <div className="mt-1 text-base font-semibold text-rose-300 tabular-nums">
              {hud.deaths}
            </div>
          </div>
        </div>

        <div className="mt-4 text-xs text-slate-400">
          Endings Unlocked ({unlockedEndings.length}/3):{' '}
          {(['TRUE_DAWN', 'SAD_CROWN', 'ECLIPSE'] as EndingId[])
            .map((id) => (unlockedEndings.includes(id) ? ENDINGS[id].title : '???'))
            .join(' · ')}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          Unlocked: New Game+ Modifiers (Glass Crown, Faster Hex, No Heal) & Eclipse Endless Mode.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onPlayEndless}
            className="cursor-pointer bg-amber-300 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-200"
          >
            Enter Eclipse Endless
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="cursor-pointer border border-slate-600 px-5 py-2.5 text-sm text-slate-200 hover:border-slate-400 hover:text-white"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
};

interface LoadSlotsModalProps {
  progress: PersistentProgress;
  onLoadSlot: (slot: SaveSlotData) => void;
  onNewInSlot: (slotId: SaveSlotId) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
  onClose: () => void;
}

export const LoadSlotsModal: React.FC<LoadSlotsModalProps> = ({
  progress,
  onLoadSlot,
  onNewInSlot,
  onDeleteSlot,
  onClose,
}) => {
  const [confirmOverwrite, setConfirmOverwrite] = useState<SaveSlotId | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SaveSlotId | null>(null);

  const formatTimestamp = (ts: number) => {
    try {
      return new Date(ts).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#05070e]/85 p-5">
      <div className="w-full max-w-xl border border-slate-700/70 bg-[#0b101d] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-slate-100">
              Load & Save Slots
            </h3>
            <p className="text-xs text-slate-400">
              Select a slot to continue or begin a fresh chronicle.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer px-2.5 py-1 text-sm text-slate-400 hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {([1, 2, 3] as SaveSlotId[]).map((slotId) => {
            const slot = progress.slots[slotId];
            const isActive = progress.activeSlotId === slotId;

            if (!slot) {
              return (
                <div
                  key={slotId}
                  className="flex items-center justify-between border border-slate-800 bg-slate-950/50 p-4"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-300">Slot {slotId} · Empty</div>
                    <div className="text-xs text-slate-500">
                      Chapters 1–2 unlocked · 0.00 Coins
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNewInSlot(slotId)}
                    className="cursor-pointer bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-white"
                  >
                    New Game
                  </button>
                </div>
              );
            }

            const clearedCount = Object.keys(slot.completedStages).length;
            return (
              <div
                key={slotId}
                className={`border p-4 ${
                  isActive
                    ? 'border-sky-400/50 bg-slate-900/65'
                    : 'border-slate-700/70 bg-slate-950/60'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-100">
                        Slot {slotId} · Chapter {slot.chapter} — Stage {slot.chapter}-{slot.stage}
                      </span>
                      {isActive && (
                        <span className="border border-sky-400/40 bg-sky-400/10 px-1.5 py-0.5 text-[10px] text-sky-300 uppercase">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 tabular-nums">
                      <span className="text-amber-300 font-medium">
                        Coins: {formatCoins(slot.coins)}
                      </span>
                      <span>Stages Cleared: {clearedCount}</span>
                      <span>Skin: {slot.equippedSkin}</span>
                      {slot.storyChoice && <span>{slot.storyChoice}</span>}
                      <span className="text-slate-500">{formatTimestamp(slot.updatedAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLoadSlot(slot)}
                      className="cursor-pointer bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-white"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirmOverwrite === slotId) {
                          setConfirmOverwrite(null);
                          onNewInSlot(slotId);
                        } else {
                          setConfirmOverwrite(slotId);
                          setConfirmDelete(null);
                        }
                      }}
                      className="cursor-pointer border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
                    >
                      {confirmOverwrite === slotId ? 'Confirm Overwrite' : 'New Here'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete Slot ${slotId}`}
                      onClick={() => {
                        if (confirmDelete === slotId) {
                          setConfirmDelete(null);
                          onDeleteSlot(slotId);
                        } else {
                          setConfirmDelete(slotId);
                          setConfirmOverwrite(null);
                        }
                      }}
                      className="cursor-pointer border border-rose-900/60 p-1.5 text-rose-300 hover:border-rose-500"
                    >
                      {confirmDelete === slotId ? (
                        <span className="px-1 text-[11px] font-semibold">Confirm</span>
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onClose,
}) => {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#05070e]/85 p-5">
      <div className="w-full max-w-md border border-slate-700/70 bg-[#0b101d] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="font-display text-xl font-semibold text-slate-100">Settings</h3>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer px-2.5 py-1 text-sm text-slate-400 hover:text-white"
          >
            Done
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          {/* BGM Volume */}
          <div>
            <div className="flex items-center justify-between text-slate-300 mb-1.5">
              <span>BGM Volume</span>
              <span className="tabular-nums text-slate-400">
                {Math.round(settings.bgmVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.bgmVolume * 100)}
              onChange={(e) =>
                onUpdateSettings({ bgmVolume: Number(e.target.value) / 100 })
              }
              className="w-full accent-sky-300 cursor-pointer"
            />
          </div>

          {/* SFX Volume */}
          <div>
            <div className="flex items-center justify-between text-slate-300 mb-1.5">
              <span>SFX Volume</span>
              <span className="tabular-nums text-slate-400">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.sfxVolume * 100)}
              onChange={(e) =>
                onUpdateSettings({ sfxVolume: Number(e.target.value) / 100 })
              }
              className="w-full accent-sky-300 cursor-pointer"
            />
          </div>

          {/* Mute + Screen Shake */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onUpdateSettings({ muted: !settings.muted })}
              className={`cursor-pointer border px-3 py-2.5 text-left transition-colors ${
                settings.muted
                  ? 'border-rose-400/60 bg-rose-400/10 text-rose-200'
                  : 'border-slate-700 bg-slate-950/60 text-slate-200 hover:border-slate-500'
              }`}
            >
              <div className="text-[11px] text-slate-400">Audio Mute</div>
              <div className="mt-0.5 font-semibold">{settings.muted ? 'Muted' : 'Active'}</div>
            </button>

            <button
              type="button"
              onClick={() => onUpdateSettings({ screenShake: !settings.screenShake })}
              className={`cursor-pointer border px-3 py-2.5 text-left transition-colors ${
                settings.screenShake
                  ? 'border-sky-400/60 bg-sky-400/10 text-sky-200'
                  : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500'
              }`}
            >
              <div className="text-[11px] text-slate-400">Screen Shake</div>
              <div className="mt-0.5 font-semibold">
                {settings.screenShake ? 'Enabled' : 'Disabled'}
              </div>
            </button>
          </div>

          {/* Touch Controls Visibility */}
          <div className="border-t border-slate-800 pt-3">
            <div className="text-slate-300 mb-2">On-Screen Controls</div>
            <div className="grid grid-cols-3 gap-2">
              {(['AUTO', 'ON', 'OFF'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateSettings({ touchControlsMode: mode })}
                  className={`cursor-pointer border py-2 font-semibold ${
                    settings.touchControlsMode === mode
                      ? 'border-sky-400/70 bg-sky-400/15 text-sky-200'
                      : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Touch Scale & Side */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-slate-300 mb-2">Touch Size</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['SM', 'MD', 'LG'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onUpdateSettings({ touchScale: sz })}
                    className={`cursor-pointer border py-1.5 font-semibold ${
                      settings.touchScale === sz
                        ? 'border-sky-400/70 bg-sky-400/15 text-sky-200'
                        : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-slate-300 mb-2">Touch Layout</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(['STANDARD', 'SWAPPED'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => onUpdateSettings({ touchSide: side })}
                    className={`cursor-pointer border py-1.5 font-semibold ${
                      settings.touchSide === side
                        ? 'border-sky-400/70 bg-sky-400/15 text-sky-200'
                        : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {side === 'STANDARD' ? 'Default' : 'Swapped'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ChapterGateModalProps {
  activeSlot: SaveSlotData | null;
  onSelectStage: (chapterId: number, stageId: number) => void;
  onClose: () => void;
}

export const ChapterGateModal: React.FC<ChapterGateModalProps> = ({
  activeSlot,
  onSelectStage,
  onClose,
}) => {
  const unlockedSet = new Set(activeSlot?.unlockedChapters ?? [1, 2]);
  const completedStages = activeSlot?.completedStages ?? {};
  const [selectedChapter, setSelectedChapter] = useState<number>(activeSlot?.chapter ?? 1);

  const selectedDef =
    CHAPTERS.find((c) => c.id === selectedChapter) ?? CHAPTERS[0];
  const isSelectedUnlocked = unlockedSet.has(selectedChapter) && selectedChapter <= 7;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#05070e]/88 p-4 sm:p-6">
      <div className="flex max-h-full w-full max-w-3xl flex-col border border-slate-700/70 bg-[#0b101d] p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-slate-100">
              Chapter Gate (1–11)
            </h3>
            <p className="text-xs text-slate-400">
              Chapters 1 & 2 are unlocked (10 stages each). Chapters 3–11 remain locked.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer px-2.5 py-1 text-sm text-slate-400 hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="mt-4 grid flex-1 gap-4 overflow-y-auto sm:grid-cols-[240px_1fr]">
          {/* Chapters 1-11 List */}
          <div className="space-y-1.5 pr-1">
            {CHAPTER_GATE_LIST.map((entry) => {
              const unlocked = entry.playable && unlockedSet.has(entry.id);
              const isSelected = selectedChapter === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => setSelectedChapter(entry.id)}
                  className={`flex w-full items-center justify-between border px-3 py-2 text-left text-xs transition-colors ${
                    !unlocked
                      ? 'cursor-not-allowed border-slate-800/70 bg-slate-950/35 text-slate-500'
                      : isSelected
                        ? 'cursor-pointer border-sky-400/70 bg-sky-400/15 text-slate-100'
                        : 'cursor-pointer border-slate-700/70 bg-slate-950/60 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div>
                    <div className="font-semibold">
                      Ch. {entry.id} · {entry.title}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {unlocked
                        ? `${entry.stageCount} ${entry.stageCount === 1 ? 'stage' : 'stages'} · Unlocked`
                        : 'Locked'}
                    </div>
                  </div>
                  {!unlocked && <Lock className="h-3.5 w-3.5 shrink-0 text-slate-600" />}
                </button>
              );
            })}
          </div>

          {/* Stage Grid for Selected Unlocked Chapter */}
          <div className="border border-slate-800 bg-slate-950/50 p-4">
            {isSelectedUnlocked ? (
              <>
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <div>
                    <div className="text-xs text-slate-400 uppercase tracking-wider">
                      {selectedDef.subtitle}
                    </div>
                    <div className="font-display text-lg font-semibold text-slate-100">
                      {selectedDef.title}
                    </div>
                  </div>
                  <span className="text-xs text-slate-400">
                    Hazard: {selectedDef.hazardName}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {selectedDef.stages.map((st) => {
                    const cleared = Boolean(completedStages[st.key]);
                    return (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => onSelectStage(selectedDef.id, st.stageId)}
                        className="cursor-pointer flex items-center justify-between border border-slate-700/70 bg-slate-900/65 px-3 py-2.5 text-left transition-colors hover:border-sky-300/70 hover:bg-slate-800/80"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                            <span>
                              {st.key} · {st.title}
                            </span>
                            {cleared && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            {st.objectiveLabel}
                          </div>
                        </div>
                        <div className="text-right text-[11px] font-medium text-amber-300 tabular-nums">
                          +{formatCoins(cleared ? st.replayCoins : st.firstClearCoins)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                Locked chapter.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface SkinsModalProps {
  equippedSkin: string;
  onSelectSkin: (skinId: SkinId) => void;
  onClose: () => void;
}

export const SkinsModal: React.FC<SkinsModalProps> = ({
  equippedSkin,
  onSelectSkin,
  onClose,
}) => {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#05070e]/85 p-4 sm:p-5">
      <div className="flex max-h-full w-full max-w-2xl flex-col border border-slate-700/70 bg-[#0b101d] p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-slate-100">
              Playable Characters & Arts
            </h3>
            <p className="text-xs text-slate-400">
              Select a hero to customize your silhouette, expression, active skill (L/C), and passive trait.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer px-2.5 py-1 text-sm text-slate-400 hover:text-white"
          >
            Done
          </button>
        </div>

        <div className="mt-4 space-y-2.5 overflow-y-auto pr-1">
          {SKINS.map((skin) => {
            const active = equippedSkin === skin.id;
            const isRonin = skin.id === 'Ronin Straw Hat';
            const isMage = skin.id === 'Violet Skull Mage';
            return (
              <div
                key={skin.id}
                className={`border p-3.5 transition-colors ${
                  active
                    ? 'border-amber-300/60 bg-slate-900/75'
                    : 'border-slate-700/70 bg-slate-950/60'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center border border-slate-700/70 bg-slate-950/90"
                      style={{ boxShadow: `0 0 14px ${skin.auraColor}30` }}
                    >
                      <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                        {isMage ? (
                          <>
                            <circle cx="18" cy="8.5" r="4" fill="#f3e8ff" stroke="#c084fc" strokeWidth="1" />
                            <circle cx="16.5" cy="8.2" r="0.8" fill="#ef4444" />
                            <circle cx="19.5" cy="8.2" r="0.8" fill="#ef4444" />
                            <circle cx="18" cy="20" r="5.5" fill="#120824" stroke="#a855f7" strokeWidth="1.2" />
                            <circle cx="16.2" cy="19.5" r="1.1" fill="#ef4444" />
                            <circle cx="19.8" cy="19.5" r="1.1" fill="#ef4444" />
                            <line x1="27" y1="30" x2="29" y2="11" stroke="#c084fc" strokeWidth="1.8" />
                            <circle cx="29" cy="10" r="2.5" fill="#e879f9" />
                          </>
                        ) : isRonin ? (
                          <>
                            <polygon
                              points="4,17 18,8 32,17"
                              fill="#d97706"
                              stroke="#fde68a"
                              strokeWidth="1.2"
                            />
                            <line x1="8" y1="17" x2="28" y2="17" stroke="#92400e" strokeWidth="1.5" />
                            <circle cx="18" cy="21" r="4" fill="#cbd5e1" />
                            <line x1="11" y1="27" x2="27" y2="25" stroke="#fbbf24" strokeWidth="1.8" />
                          </>
                        ) : (
                          <>
                            <path
                              d="M12 11L11 6L15 9L18 4L21 9L25 6L24 11"
                              stroke="#fcd34d"
                              strokeWidth="1.4"
                            />
                            <circle cx="18" cy="18" r="6" fill="#e2e8f0" />
                            <path d="M12 24L9 32L21 32Z" fill="#1e293b" />
                          </>
                        )}
                      </svg>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-sm font-semibold text-slate-100">
                          {skin.displayName}
                        </span>
                        <span className="text-[11px] text-slate-400">· {skin.weaponLabel}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">{skin.subtitle}</div>
                      <div
                        className="mt-1.5 text-xs font-medium"
                        style={{ color: skin.auraColor }}
                      >
                        {skin.ultName}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                        {skin.ultDesc}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {skin.passiveDesc}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectSkin(skin.id)}
                    className={`shrink-0 cursor-pointer px-3.5 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border border-amber-300/70 bg-amber-300/15 text-amber-200'
                        : 'bg-slate-100 text-slate-950 hover:bg-white'
                    }`}
                  >
                    {active ? 'Selected' : 'Select'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface CreditsModalProps {
  unlockedEndings: EndingId[];
  onClose: () => void;
}

export const CreditsModal: React.FC<CreditsModalProps> = ({ unlockedEndings, onClose }) => {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#05070e]/85 p-5">
      <div className="w-full max-w-lg border border-slate-700/70 bg-[#0b101d] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="font-display text-xl font-semibold text-slate-100">
            Guide, Endings & Support
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer px-2.5 py-1 text-sm text-slate-400 hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs leading-relaxed text-slate-300">
          <div>
            <div className="font-semibold text-slate-100">Moon Phases & Shielded Foes (Shift / E)</div>
            <p className="mt-1 text-slate-400">
              Crescent: fastest swings and +14% speed. Half Moon: wide arc for crowd control and parrying. Full Moon: heavy damage, ground shockwaves, and breaks Brute & Warden Knight shields. Dash behind Warden Knights to flank their shields!
            </p>
          </div>
          <div>
            <div className="font-semibold text-slate-100">Three Playable Heroes & Skills (L / C & U / V)</div>
            <p className="mt-1 text-slate-400">
              Melancholic Blade (Default): 3s Iaijutsu Execution instant-kills foes at 10–15% HP. Field Tempest (Topi Sawah): 20s wide AoE shockwave hitting all enemies in range. Violet Skull Mage (Tongkat): low-damage fireball (L/C), up to 3 melee minions per stage dealing 50% damage (U/V), plus +1 HP passive heal every 7s.
            </p>
          </div>
          <div>
            <div className="font-semibold text-slate-100">
              Endings ({unlockedEndings.length}/3)
            </div>
            <ul className="mt-1 space-y-1 text-slate-400">
              {(['TRUE_DAWN', 'SAD_CROWN', 'ECLIPSE'] as EndingId[]).map((id) => (
                <li key={id}>
                  <span className="font-medium text-slate-200">{ENDINGS[id].title}:</span>{' '}
                  {ENDINGS[id].unlockHint}
                </li>
              ))}
            </ul>
          </div>
          <div className="border-t border-slate-800 pt-3 text-slate-300">
            <span className="font-semibold text-amber-200">Free / Pay What You Want:</span>{' '}
            Slayer Moon is completely free to play offline or in browser. If you enjoyed the climb, optional tips and donations on itch.io are warmly appreciated.
          </div>
        </div>
      </div>
    </div>
  );
};

interface CutsceneModalProps {
  cutsceneId: CutsceneId;
  equippedSkin: string;
  onComplete: (choice?: string) => void;
  onSkip: () => void;
}

export const CutsceneModal: React.FC<CutsceneModalProps> = ({
  cutsceneId,
  equippedSkin,
  onComplete,
  onSkip,
}) => {
  const def = CUTSCENES[cutsceneId];
  const [frameIndex, setFrameIndex] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setFrameIndex(0);
  }, [cutsceneId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let rafId = 0;
    const start = performance.now();
    const renderFrame = (now: number) => {
      const elapsed = (now - start) / 1000;
      renderCutsceneScene(ctx, cutsceneId, frameIndex, elapsed, equippedSkin);
      rafId = requestAnimationFrame(renderFrame);
    };
    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [cutsceneId, frameIndex, equippedSkin]);

  const safeIndex = Math.min(frameIndex, def.frames.length - 1);
  const frame = def.frames[safeIndex];
  const isLastFrame = safeIndex >= def.frames.length - 1;
  const hasChoices = Boolean(isLastFrame && def.choices && def.choices.length > 0);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#04060c]/92 p-4 sm:p-6">
      <div className="w-full max-w-2xl border border-slate-700/70 bg-[#0b101d] p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <p className="text-[11px] font-medium tracking-widest text-slate-400 uppercase">
              {def.subtitle}
            </p>
            <h3 className="font-display text-xl font-semibold text-slate-100">
              {def.title}
            </h3>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-400 tabular-nums">
            <span>
              {safeIndex + 1} / {def.frames.length}
            </span>
            {!hasChoices && (
              <button
                type="button"
                onClick={onSkip}
                className="cursor-pointer border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
              >
                Skip
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 overflow-hidden border border-slate-800 bg-[#050811]">
          <canvas
            ref={canvasRef}
            width={640}
            height={280}
            className="block h-auto w-full"
          />
        </div>

        <div className="mt-4 border-t border-slate-800 pt-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-amber-200">{frame.speaker}</span>
            <span className="text-slate-400">{frame.caption}</span>
          </div>
          <p className="mt-2 min-h-[3.25rem] text-sm leading-relaxed text-slate-200">
            {frame.text}
          </p>
        </div>

        {hasChoices && def.choices ? (
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {def.choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => onComplete(choice.id)}
                className="cursor-pointer border border-amber-300/60 bg-amber-300/10 p-3 text-left transition-colors hover:border-amber-200 hover:bg-amber-300/20"
              >
                <div className="text-sm font-semibold text-amber-200">{choice.label}</div>
                <div className="mt-1 text-[11px] leading-snug text-slate-300">{choice.hint}</div>
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-4 flex items-center justify-end gap-2">
            {safeIndex > 0 && (
              <button
                type="button"
                onClick={() => setFrameIndex((prev) => Math.max(0, prev - 1))}
                className="cursor-pointer border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (!isLastFrame) {
                  setFrameIndex((prev) => prev + 1);
                } else {
                  onComplete();
                }
              }}
              className="cursor-pointer bg-slate-100 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-white"
            >
              {isLastFrame ? 'Continue' : 'Next'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

interface AllySummonModalProps {
  coins: number;
  allyRemainingSeconds: number;
  onSummonPistolAlly: () => void;
  onClose: () => void;
}

export const AllySummonModal: React.FC<AllySummonModalProps> = ({
  coins,
  allyRemainingSeconds,
  onSummonPistolAlly,
  onClose,
}) => {
  const canAfford = coins >= PISTOL_ALLY_COST;
  const isActive = allyRemainingSeconds > 0;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#05070e]/85 p-5">
      <div className="w-full max-w-lg border border-slate-700/70 bg-[#0b101d] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-slate-100">
              Summon Companion
            </h3>
            <p className="text-xs text-slate-400 tabular-nums">
              Available Coins: <span className="font-semibold text-amber-300">{formatCoins(coins)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer px-2.5 py-1 text-sm text-slate-400 hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {/* Pistol Ally */}
          <div
            className={`border p-4 ${
              isActive
                ? 'border-sky-400/60 bg-slate-900/75'
                : 'border-slate-700/70 bg-slate-950/60'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-sky-400/40 bg-slate-950 text-sky-300">
                  <Crosshair className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-100">Pistol Ally</div>
                  <div className="text-[11px] text-sky-300 tabular-nums">
                    Cost: {formatCoins(PISTOL_ALLY_COST)} Coins · Duration: 5:00 (300s)
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Deploys an armed companion who stays at your flank, auto-targets enemies, and fires assisting rounds throughout combat.
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                {isActive ? (
                  <div className="border border-sky-400/60 bg-sky-400/15 px-3 py-2 text-xs font-semibold text-sky-200 tabular-nums">
                    Active · {formatTime(allyRemainingSeconds)}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={onSummonPistolAlly}
                    className={`px-3.5 py-2 text-xs font-semibold tabular-nums transition-colors ${
                      canAfford
                        ? 'cursor-pointer bg-slate-100 text-slate-950 hover:bg-white'
                        : 'cursor-not-allowed border border-slate-800 bg-slate-900/60 text-slate-500'
                    }`}
                  >
                    Summon ({formatCoins(PISTOL_ALLY_COST)})
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Mecha Ally (Locked) */}
          <div className="border border-slate-800/80 bg-slate-950/40 p-4 opacity-75">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-slate-800 bg-slate-950 text-slate-500">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-300">Mecha Companion</div>
                  <div className="text-[11px] text-slate-500">Locked · Coming Soon</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Heavy armored siege automaton sealed behind later chapters.
                  </p>
                </div>
              </div>
              <div className="shrink-0 border border-slate-800 px-3 py-1.5 text-[11px] font-medium text-slate-500">
                Locked
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
