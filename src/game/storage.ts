import {
  CharacterId,
  EndingId,
  GameSettings,
  Modifiers,
  PersistentProgress,
  SaveSlotData,
  SaveSlotId,
} from '../types/game';

export function normalizeCharacterId(raw: unknown): CharacterId {
  if (raw === 'Ronin Straw Hat' || raw === 'Violet Skull Mage') {
    return raw;
  }
  return 'Porcelain Mask';
}

const STORAGE_KEY = 'slayer_moon_save_v2';
const LEGACY_KEY = 'slayer_moon_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  bgmVolume: 0.45,
  sfxVolume: 0.85,
  muted: false,
  screenShake: true,
  touchScale: 'MD',
  touchSide: 'STANDARD',
  touchControlsMode: 'AUTO',
};

const DEFAULT_PROGRESS: PersistentProgress = {
  activeSlotId: 1,
  selectedCharacter: 'Porcelain Mask',
  slots: {
    1: null,
    2: null,
    3: null,
  },
  unlockedEndings: [],
  ngPlusUnlocked: false,
  endlessUnlocked: false,
  endlessHighScore: 0,
  endlessBestWave: 0,
  settings: { ...DEFAULT_SETTINGS },
};

export function roundCoins(value: number): number {
  return Math.round(value * 100) / 100;
}

export function addCoins(current: number, delta: number): number {
  const cents = Math.round(current * 100) + Math.round(delta * 100);
  return Math.max(0, cents) / 100;
}

export function formatCoins(coins: number): string {
  return roundCoins(coins).toFixed(2);
}

export function createFreshSaveSlot(
  slotId: SaveSlotId,
  modifiers: Modifiers,
  isNgPlus: boolean,
  characterId: CharacterId = 'Porcelain Mask'
): SaveSlotData {
  return {
    slotId,
    chapter: 1,
    stage: 1,
    coins: 0,
    equippedSkin: normalizeCharacterId(characterId),
    unlockedChapters: [1, 2],
    completedStages: {},
    storyChoice: null,
    seenCutscenes: {},
    allyRemainingSeconds: 0,
    hp: modifiers.glassCrown ? 2 : 5,
    moonPhase: 'CRESCENT',
    moonMeter: 0,
    stats: {
      score: 0,
      kills: 0,
      parries: 0,
      deaths: 0,
      elapsedSeconds: 0,
      moonBurstsUsed: 0,
      highestCombo: 0,
    },
    modifiers: { ...modifiers },
    isNgPlus,
    updatedAt: Date.now(),
  };
}

function normalizeSlot(raw: Partial<SaveSlotData> | null | undefined, slotId: SaveSlotId): SaveSlotData | null {
  if (!raw || typeof raw !== 'object') return null;
  const unlocked = [1, 2];

  return {
    slotId,
    chapter: typeof raw.chapter === 'number' ? Math.max(1, Math.min(2, raw.chapter)) : 1,
    stage: typeof raw.stage === 'number' ? Math.max(1, Math.min(10, raw.stage)) : 1,
    coins: typeof raw.coins === 'number' && Number.isFinite(raw.coins) ? roundCoins(raw.coins) : 0,
    equippedSkin: normalizeCharacterId(raw.equippedSkin),
    unlockedChapters: unlocked,
    completedStages:
      raw.completedStages && typeof raw.completedStages === 'object' ? { ...raw.completedStages } : {},
    storyChoice: typeof raw.storyChoice === 'string' ? raw.storyChoice : null,
    seenCutscenes:
      raw.seenCutscenes && typeof raw.seenCutscenes === 'object' ? { ...raw.seenCutscenes } : {},
    allyRemainingSeconds:
      typeof raw.allyRemainingSeconds === 'number' && Number.isFinite(raw.allyRemainingSeconds)
        ? Math.max(0, raw.allyRemainingSeconds)
        : 0,
    hp: typeof raw.hp === 'number' ? Math.max(1, raw.hp) : 5,
    moonPhase:
      raw.moonPhase === 'HALF' || raw.moonPhase === 'FULL' ? raw.moonPhase : 'CRESCENT',
    moonMeter: typeof raw.moonMeter === 'number' ? Math.max(0, Math.min(100, raw.moonMeter)) : 0,
    stats: raw.stats ?? {
      score: 0,
      kills: 0,
      parries: 0,
      deaths: 0,
      elapsedSeconds: 0,
      moonBurstsUsed: 0,
      highestCombo: 0,
    },
    modifiers: raw.modifiers ?? { glassCrown: false, fasterHex: false, noHeal: false },
    isNgPlus: Boolean(raw.isNgPlus),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

export function loadProgress(): PersistentProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Check legacy v1 save to migrate into Slot 1 cleanly
      const legacyRaw = window.localStorage.getItem(LEGACY_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw);
        const migrated: PersistentProgress = {
          ...DEFAULT_PROGRESS,
          unlockedEndings: Array.isArray(legacy.unlockedEndings) ? legacy.unlockedEndings : [],
          ngPlusUnlocked: Boolean(legacy.ngPlusUnlocked),
          endlessUnlocked: Boolean(legacy.endlessUnlocked),
          endlessHighScore: typeof legacy.endlessHighScore === 'number' ? legacy.endlessHighScore : 0,
          endlessBestWave: typeof legacy.endlessBestWave === 'number' ? legacy.endlessBestWave : 0,
          settings: {
            ...DEFAULT_SETTINGS,
            muted: Boolean(legacy.muted),
            touchControlsMode:
              legacy.touchControlsMode === 'ON' || legacy.touchControlsMode === 'OFF'
                ? legacy.touchControlsMode
                : 'AUTO',
          },
        };
        if (legacy.checkpoint) {
          migrated.slots[1] = normalizeSlot(
            {
              ...legacy.checkpoint,
              slotId: 1,
              stage: 1,
            },
            1
          );
        }
        saveProgress(migrated);
        return migrated;
      }
      return {
        ...DEFAULT_PROGRESS,
        slots: { 1: null, 2: null, 3: null },
        settings: { ...DEFAULT_SETTINGS },
      };
    }

    const parsed = JSON.parse(raw) as Partial<PersistentProgress>;
    const rawSettings: Partial<GameSettings> = parsed.settings ?? {};
    const settings: GameSettings = {
      bgmVolume:
        typeof rawSettings.bgmVolume === 'number'
          ? Math.max(0, Math.min(1, rawSettings.bgmVolume))
          : DEFAULT_SETTINGS.bgmVolume,
      sfxVolume:
        typeof rawSettings.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, rawSettings.sfxVolume))
          : DEFAULT_SETTINGS.sfxVolume,
      muted: Boolean(rawSettings.muted),
      screenShake: rawSettings.screenShake !== undefined ? Boolean(rawSettings.screenShake) : true,
      touchScale:
        rawSettings.touchScale === 'SM' || rawSettings.touchScale === 'LG'
          ? rawSettings.touchScale
          : 'MD',
      touchSide: rawSettings.touchSide === 'SWAPPED' ? 'SWAPPED' : 'STANDARD',
      touchControlsMode:
        rawSettings.touchControlsMode === 'ON' || rawSettings.touchControlsMode === 'OFF'
          ? rawSettings.touchControlsMode
          : 'AUTO',
    };

    const activeSlotId: SaveSlotId =
      parsed.activeSlotId === 2 || parsed.activeSlotId === 3 ? parsed.activeSlotId : 1;

    const slots = {
      1: normalizeSlot(parsed.slots?.[1], 1),
      2: normalizeSlot(parsed.slots?.[2], 2),
      3: normalizeSlot(parsed.slots?.[3], 3),
    };
    const selectedCharacter = normalizeCharacterId(
      parsed.selectedCharacter ?? slots[activeSlotId]?.equippedSkin
    );

    return {
      activeSlotId,
      selectedCharacter,
      slots,
      unlockedEndings: Array.isArray(parsed.unlockedEndings) ? parsed.unlockedEndings : [],
      ngPlusUnlocked: Boolean(parsed.ngPlusUnlocked),
      endlessUnlocked: Boolean(parsed.endlessUnlocked),
      endlessHighScore: typeof parsed.endlessHighScore === 'number' ? parsed.endlessHighScore : 0,
      endlessBestWave: typeof parsed.endlessBestWave === 'number' ? parsed.endlessBestWave : 0,
      settings,
    };
  } catch {
    return {
      ...DEFAULT_PROGRESS,
      slots: { 1: null, 2: null, 3: null },
      settings: { ...DEFAULT_SETTINGS },
    };
  }
}

export function saveProgress(progress: PersistentProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors in private iframes
  }
}

export function saveSlot(slot: SaveSlotData): PersistentProgress {
  const current = loadProgress();
  const normalized = normalizeSlot({ ...slot, updatedAt: Date.now() }, slot.slotId);
  const next: PersistentProgress = {
    ...current,
    activeSlotId: slot.slotId,
    selectedCharacter: normalized?.equippedSkin ?? current.selectedCharacter,
    slots: {
      ...current.slots,
      [slot.slotId]: normalized,
    },
  };
  saveProgress(next);
  return next;
}

export function setSelectedCharacter(characterId: CharacterId): PersistentProgress {
  const current = loadProgress();
  const normalizedChar = normalizeCharacterId(characterId);
  const activeSlot = current.slots[current.activeSlotId];
  const updatedSlot = activeSlot
    ? { ...activeSlot, equippedSkin: normalizedChar, updatedAt: Date.now() }
    : null;
  const next: PersistentProgress = {
    ...current,
    selectedCharacter: normalizedChar,
    slots: updatedSlot
      ? {
          ...current.slots,
          [current.activeSlotId]: updatedSlot,
        }
      : current.slots,
  };
  saveProgress(next);
  return next;
}

export function deleteSlot(slotId: SaveSlotId): PersistentProgress {
  const current = loadProgress();
  const next: PersistentProgress = {
    ...current,
    slots: {
      ...current.slots,
      [slotId]: null,
    },
  };
  saveProgress(next);
  return next;
}

export function getMostRecentSlot(progress: PersistentProgress): SaveSlotData | null {
  const active = progress.slots[progress.activeSlotId];
  const all = ([1, 2, 3] as SaveSlotId[])
    .map((id) => progress.slots[id])
    .filter((s): s is SaveSlotData => Boolean(s));
  if (all.length === 0) return null;
  if (active) return active;
  return all.sort((a, b) => b.updatedAt - a.updatedAt)[0];
}

export function updateSettings(patch: Partial<GameSettings>): PersistentProgress {
  const current = loadProgress();
  const next: PersistentProgress = {
    ...current,
    settings: {
      ...current.settings,
      ...patch,
    },
  };
  saveProgress(next);
  return next;
}

export function recordEndingUnlock(ending: EndingId): PersistentProgress {
  const current = loadProgress();
  const set = new Set<EndingId>(current.unlockedEndings);
  set.add(ending);
  const next: PersistentProgress = {
    ...current,
    unlockedEndings: Array.from(set),
    ngPlusUnlocked: true,
    endlessUnlocked: true,
  };
  saveProgress(next);
  return next;
}

export function recordEndlessScore(score: number, wave: number): PersistentProgress {
  const current = loadProgress();
  const next: PersistentProgress = {
    ...current,
    endlessHighScore: Math.max(current.endlessHighScore, score),
    endlessBestWave: Math.max(current.endlessBestWave, wave),
  };
  saveProgress(next);
  return next;
}
