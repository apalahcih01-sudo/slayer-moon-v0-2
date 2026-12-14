import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameSettings, MoonPhase } from '../types/game';
import { MOON_PHASE_CONFIG } from '../game/chapters';

export type TouchKey =
  | 'left'
  | 'right'
  | 'down'
  | 'jump'
  | 'slash'
  | 'dash'
  | 'phase'
  | 'burst'
  | 'summon';

interface TouchControlsProps {
  visible: boolean;
  moonPhase: MoonPhase;
  moonMeter: number;
  equippedSkin: string;
  ultCooldown: number;
  summonCooldown: number;
  summonsRemaining: number;
  touchScale: GameSettings['touchScale'];
  touchSide: GameSettings['touchSide'];
  onSyncHeld: (held: Set<TouchKey>) => void;
  onJustPressed: (key: TouchKey) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  moonPhase,
  moonMeter,
  equippedSkin,
  ultCooldown,
  summonCooldown,
  summonsRemaining,
  touchScale,
  touchSide,
  onSyncHeld,
  onJustPressed,
}) => {
  const pointersRef = useRef<Map<number, TouchKey>>(new Map());
  const [pressedKeys, setPressedKeys] = useState<Set<TouchKey>>(new Set());

  const emitSync = useCallback(() => {
    const next = new Set<TouchKey>(pointersRef.current.values());
    setPressedKeys(next);
    onSyncHeld(next);
  }, [onSyncHeld]);

  const clearAll = useCallback(() => {
    if (pointersRef.current.size === 0) return;
    pointersRef.current.clear();
    setPressedKeys(new Set());
    onSyncHeld(new Set());
  }, [onSyncHeld]);

  useEffect(() => {
    if (!visible) {
      clearAll();
    }
  }, [visible, clearAll]);

  useEffect(() => {
    const releasePointer = (e: PointerEvent) => {
      if (pointersRef.current.has(e.pointerId)) {
        pointersRef.current.delete(e.pointerId);
        emitSync();
      }
    };
    const onBlur = () => clearAll();
    const onVisibility = () => {
      if (document.hidden) clearAll();
    };

    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerup', releasePointer);
      window.removeEventListener('pointercancel', releasePointer);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [clearAll, emitSync]);

  if (!visible) return null;

  const phaseCfg = MOON_PHASE_CONFIG[moonPhase];
  const isMage = equippedSkin === 'Violet Skull Mage';
  const isRonin = equippedSkin === 'Ronin Straw Hat';
  const burstReady = ultCooldown <= 0;
  const skillLabel = isMage ? 'Fireball' : isRonin ? 'Tempest' : 'Iaijutsu';
  const summonReady = isMage && summonsRemaining > 0 && summonCooldown <= 0;
  void moonMeter;

  const bindBtn = (key: TouchKey) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      pointersRef.current.set(e.pointerId, key);
      emitSync();
      onJustPressed(key);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (pointersRef.current.has(e.pointerId)) {
        pointersRef.current.delete(e.pointerId);
        emitSync();
      }
    },
    onPointerCancel: (e: React.PointerEvent) => {
      e.preventDefault();
      if (pointersRef.current.has(e.pointerId)) {
        pointersRef.current.delete(e.pointerId);
        emitSync();
      }
    },
    onLostPointerCapture: (e: React.PointerEvent) => {
      if (pointersRef.current.has(e.pointerId)) {
        pointersRef.current.delete(e.pointerId);
        emitSync();
      }
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const scaleSizes =
    touchScale === 'SM'
      ? { move: 'h-12 w-12', down: 'h-11 w-11', act: 'h-12 w-12', slash: 'h-14 w-14', util: 'h-11 px-3' }
      : touchScale === 'LG'
        ? { move: 'h-16 w-16', down: 'h-14 w-14', act: 'h-16 w-16', slash: 'h-20 w-20', util: 'h-12 px-4' }
        : { move: 'h-14 w-14', down: 'h-12 w-12', act: 'h-14 w-14', slash: 'h-16 w-16', util: 'h-12 px-3.5' };

  const btnClass = (key: TouchKey, extra: string) =>
    `pointer-events-auto select-none flex items-center justify-center rounded-lg border text-xs font-semibold transition-transform touch-none ${
      pressedKeys.has(key)
        ? 'scale-95 border-slate-200/70 bg-slate-800/85 text-white'
        : 'border-slate-400/25 bg-slate-950/65 text-slate-100'
    } ${extra}`;

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between p-3 sm:p-5 ${
        touchSide === 'SWAPPED' ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      {/* Movement Cluster */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Move Left"
          className={btnClass('left', `${scaleSizes.move} text-base`)}
          {...bindBtn('left')}
        >
          ←
        </button>
        <button
          type="button"
          aria-label="Drop Down"
          className={btnClass('down', `${scaleSizes.down} text-sm text-slate-300`)}
          {...bindBtn('down')}
        >
          ↓
        </button>
        <button
          type="button"
          aria-label="Move Right"
          className={btnClass('right', `${scaleSizes.move} text-base`)}
          {...bindBtn('right')}
        >
          →
        </button>
      </div>

      {/* Combat & Phase Cluster */}
      <div className={`flex flex-col gap-2 ${touchSide === 'SWAPPED' ? 'items-start' : 'items-end'}`}>
        <div className="flex items-center gap-2">
          {isMage && (
            <button
              type="button"
              aria-label="Summon Minion"
              className={btnClass(
                'summon',
                `${scaleSizes.util} tabular-nums ${
                  summonReady
                    ? 'border-purple-400/70 text-purple-200'
                    : 'border-slate-700/70 text-slate-500 opacity-75'
                }`
              )}
              {...bindBtn('summon')}
            >
              {summonsRemaining <= 0
                ? 'Summon 0/3'
                : summonCooldown > 0
                  ? `${summonCooldown.toFixed(1)}s`
                  : `Summon (${summonsRemaining})`}
            </button>
          )}
          <button
            type="button"
            aria-label={skillLabel}
            className={btnClass(
              'burst',
              `${scaleSizes.util} tabular-nums ${
                burstReady
                  ? isMage
                    ? 'border-orange-300/70 text-orange-200'
                    : isRonin
                      ? 'border-amber-300/70 text-amber-200'
                      : 'border-sky-300/70 text-sky-200'
                  : 'border-slate-700/70 text-slate-500 opacity-75'
              }`
            )}
            {...bindBtn('burst')}
          >
            {burstReady ? skillLabel : `${ultCooldown.toFixed(1)}s`}
          </button>
          <button
            type="button"
            aria-label="Switch Moon Phase"
            className={btnClass('phase', scaleSizes.util)}
            style={{ borderColor: phaseCfg.color, color: phaseCfg.color }}
            {...bindBtn('phase')}
          >
            {phaseCfg.name}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Dash"
            className={btnClass('dash', scaleSizes.act)}
            {...bindBtn('dash')}
          >
            Dash
          </button>
          <button
            type="button"
            aria-label="Jump"
            className={btnClass('jump', scaleSizes.act)}
            {...bindBtn('jump')}
          >
            Jump
          </button>
          <button
            type="button"
            aria-label="Slash and Parry"
            className={btnClass('slash', `${scaleSizes.slash} border-slate-200/50 bg-slate-900/80 text-sm`)}
            style={{ boxShadow: `0 0 14px ${phaseCfg.glow}` }}
            {...bindBtn('slash')}
          >
            Slash
          </button>
        </div>
      </div>
    </div>
  );
};
