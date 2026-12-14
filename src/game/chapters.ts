import {
  ChapterDefinition,
  ChapterPalette,
  CutsceneId,
  EndingId,
  EnemyWeight,
  MoonPhase,
  Platform,
  RunStats,
  SkinId,
  StageDefinition,
  TerrainBracket,
} from '../types/game';

export interface SkinDefinition {
  id: SkinId;
  shortName: string;
  displayName: string;
  subtitle: string;
  weaponLabel: string;
  auraColor: string;
  ultName: string;
  ultDesc: string;
  passiveDesc: string;
}

export const SKINS: SkinDefinition[] = [
  {
    id: 'Porcelain Mask',
    shortName: 'Default',
    displayName: 'Melancholic Blade',
    subtitle: 'Default · Porcelain Sad Mask & Thin Crown',
    weaponLabel: 'Moon Katana',
    auraColor: '#7dd3fc',
    ultName: 'Iaijutsu Execution (3s Cooldown)',
    ultDesc:
      'Grips scabbard with mouth smoke puffs, then dashes & auto-locks: instant-kills foes at 10–15% HP, minor graze damage above 15% HP.',
    passiveDesc: 'Balanced lunar stance with rapid 3-second execution art.',
  },
  {
    id: 'Ronin Straw Hat',
    shortName: 'Topi Sawah',
    displayName: 'Field Tempest',
    subtitle: 'Straw Hat (Topi Sawah) · Calm Focused Stance',
    weaponLabel: 'Harvest Blade',
    auraColor: '#fbbf24',
    ultName: 'Field Tempest AoE (20s Cooldown)',
    ultDesc:
      'Unleashes a wide-area wind and harvest shockwave slash that damages and guard-breaks all enemies in range at once.',
    passiveDesc: 'Calm focus with swirling golden wind & crop aura.',
  },
  {
    id: 'Violet Skull Mage',
    shortName: 'Tongkat Mage',
    displayName: 'Violet Skull Mage',
    subtitle: 'Tongkat Staff · Floating Skull & Red Eyes',
    weaponLabel: 'Tongkat Arcane Staff',
    auraColor: '#c084fc',
    ultName: 'Ember Bolt (L/C) · Raise Minion (U/V)',
    ultDesc:
      'Casts a fast low-damage fireball (L/C) and summons melee minions (50% Default damage, up to 3 summons per stage via U/V).',
    passiveDesc: 'Passive Soul Mend: Auto-heals +1 HP every 7s while below Max HP.',
  },
];

export const CHARACTER_ROSTER = SKINS;

export function getSkinDefinition(skinId: string): SkinDefinition {
  return SKINS.find((s) => s.id === skinId) ?? SKINS[0];
}

export interface CutsceneFrame {
  speaker: string;
  text: string;
  caption: string;
}

export interface CutsceneDefinition {
  id: CutsceneId;
  title: string;
  subtitle: string;
  frames: CutsceneFrame[];
  choices?: Array<{
    id: string;
    label: string;
    hint: string;
  }>;
}

export const CUTSCENES: Record<CutsceneId, CutsceneDefinition> = {
  OPENING_AWAKENING: {
    id: 'OPENING_AWAKENING',
    title: 'Awakening in Ash',
    subtitle: 'Prologue · Broken Memory',
    frames: [
      {
        speaker: 'Nameless Wanderer',
        text: 'Cold ash fills your lungs beneath a pale moon. You remember no name, no homeland—only scraps of crimson ink and an aching emptiness.',
        caption: 'Memory fragment: Who am I?',
      },
      {
        speaker: 'Inner Whisper',
        text: 'Your fingers twitch toward the katana resting beside you. A strange bloodlust hums along the steel, as if the blade remembers battles your mind has forgotten.',
        caption: 'Drawn to the katana...',
      },
      {
        speaker: 'Nameless Wanderer',
        text: 'Footsteps echo beyond the courtyard archway. Whatever past you buried waits behind the iron gate.',
        caption: 'Step into Chapter I',
      },
    ],
  },
  CH1_LOCKED_BOOK: {
    id: 'CH1_LOCKED_BOOK',
    title: 'The Iron-Clasped Book',
    subtitle: 'Interlude · After Chapter I',
    frames: [
      {
        speaker: 'Courtyard Altar',
        text: 'Beyond the fallen Prelate lies a weathered stone lectern holding a leather-bound book sealed by heavy iron clasps.',
        caption: 'A relic left behind...',
      },
      {
        speaker: 'Nameless Wanderer',
        text: 'A crescent keyhole glows coldly across the spine. You need a Key before its pages will yield who you truly are.',
        caption: 'The book remains locked',
      },
    ],
  },
  CH2_CHILD_AND_WITCH: {
    id: 'CH2_CHILD_AND_WITCH',
    title: 'The Belfry Abduction',
    subtitle: 'Chapter II Entry · Crossroads',
    frames: [
      {
        speaker: 'Lost Child',
        text: 'A small hooded child stumbles out of the belfry mist, clutching your cloak: "Father! You came back for me!"',
        caption: '"Father..." — another forgotten memory?',
      },
      {
        speaker: 'Pale Witch',
        text: 'Violet flames split the fog! A tall horned Witch sweeps down from the rafters, snatches the child into a hex cage, and vanishes up the spire!',
        caption: 'The child is taken!',
      },
      {
        speaker: 'Crossroads of Dusk',
        text: 'The locked book weighs inside your coat while the Witch’s laughter fades toward the tower. Which trail will you pursue first?',
        caption: 'Choose your path for Chapter II',
      },
    ],
    choices: [
      {
        id: 'Search for the Key',
        label: 'Search for the Key',
        hint: 'Follow the locked book’s keyhole resonance to uncover your forgotten name.',
      },
      {
        id: 'Search for the Child',
        label: 'Search for the Child',
        hint: 'Chase the Witch’s violet hex trail across the Shattered Belfry.',
      },
    ],
  },
};

export function getStoryBranchFlavor(chapterId: number, storyChoice: string | null): string | null {
  if (chapterId === 2) {
    if (storyChoice === 'Search for the Key') {
      return 'Branch · Search for the Key: Every belfry sentinel may guard a clue to unlock the iron book.';
    }
    if (storyChoice === 'Search for the Child') {
      return 'Branch · Search for the Child: Follow the Witch’s violet embers higher into the belfry.';
    }
  }
  return null;
}

export const PISTOL_ALLY_COST = 10;
export const PISTOL_ALLY_DURATION = 300; // 5 minutes (300 seconds)

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 616;

export interface PhaseStats {
  name: string;
  shortDesc: string;
  color: string;
  glow: string;
  damage: number;
  range: number;
  arcSpread: number;
  cooldown: number;
  duration: number;
  knockback: number;
  speedMult: number;
  poiseDamage: number;
}

export const MOON_PHASE_CONFIG: Record<MoonPhase, PhaseStats> = {
  CRESCENT: {
    name: 'Crescent',
    shortDesc: 'Swift strikes · +14% speed',
    color: '#7dd3fc',
    glow: 'rgba(125, 211, 252, 0.55)',
    damage: 16,
    range: 94,
    arcSpread: 1.55,
    cooldown: 0.2,
    duration: 0.14,
    knockback: 210,
    speedMult: 1.14,
    poiseDamage: 14,
  },
  HALF: {
    name: 'Half Moon',
    shortDesc: 'Wide arc · Long reach',
    color: '#e2e8f0',
    glow: 'rgba(226, 232, 240, 0.55)',
    damage: 25,
    range: 142,
    arcSpread: 2.4,
    cooldown: 0.34,
    duration: 0.2,
    knockback: 320,
    speedMult: 1.0,
    poiseDamage: 26,
  },
  FULL: {
    name: 'Full Moon',
    shortDesc: 'Heavy cleave · Breaks shields & armor',
    color: '#fcd34d',
    glow: 'rgba(252, 211, 77, 0.6)',
    damage: 45,
    range: 112,
    arcSpread: 1.95,
    cooldown: 0.54,
    duration: 0.26,
    knockback: 600,
    speedMult: 0.9,
    poiseDamage: 72,
  },
};

const CH1_HAZARD_PLATFORMS: Platform[] = [
  { x: 90, y: 505, w: 190, h: 16, oneWay: true },
  { x: 380, y: 405, w: 200, h: 16, oneWay: true },
  { x: 700, y: 405, w: 200, h: 16, oneWay: true },
  { x: 1000, y: 505, w: 190, h: 16, oneWay: true },
];

const CH1_HAZARD_PALETTE: Partial<ChapterPalette> = {
  skyTop: '#040a10',
  skyBottom: '#112a36',
  moonColor: '#bae6fd',
  moonGlow: 'rgba(56, 189, 248, 0.25)',
  platformTop: '#38bdf8',
  platformBody: '#132a38',
  mistColor: 'rgba(56, 189, 248, 0.11)',
  ashColor: 'rgba(186, 230, 253, 0.52)',
};

const CH1_HYBRID_PLATFORMS: Platform[] = [
  { x: 120, y: 470, w: 260, h: 16, oneWay: true },
  { x: 520, y: 335, w: 240, h: 16, oneWay: true },
  { x: 900, y: 470, w: 260, h: 16, oneWay: true },
];

const CH1_HYBRID_PALETTE: Partial<ChapterPalette> = {
  skyTop: '#0d0912',
  skyBottom: '#291c2b',
  moonColor: '#fde68a',
  moonGlow: 'rgba(251, 191, 36, 0.24)',
  platformTop: '#a78bfa',
  platformBody: '#241a2b',
  mistColor: 'rgba(244, 114, 182, 0.09)',
  ashColor: 'rgba(253, 230, 138, 0.45)',
};

const CHAPTER_1_STAGES: StageDefinition[] = [
  {
    chapterId: 1,
    stageId: 1,
    key: '1-1',
    title: 'First Footfall',
    terrainBracket: 'DEFAULT',
    objectiveType: 'CLEAR_ENEMIES',
    objectiveLabel: 'Defeat 6 courtyard wisps',
    targetKills: 6,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 2,
    spawnInterval: 2.5,
    enemySpeedScale: 0.84,
    enemyWeights: [
      { kind: 'WISP', weight: 75 },
      { kind: 'LANCER', weight: 25 },
    ],
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 1,
    stageId: 2,
    key: '1-2',
    title: 'Outer Steps',
    terrainBracket: 'DEFAULT',
    objectiveType: 'CLEAR_ENEMIES',
    objectiveLabel: 'Defeat 8 foes',
    targetKills: 8,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 3,
    spawnInterval: 2.3,
    enemySpeedScale: 0.9,
    enemyWeights: [
      { kind: 'WISP', weight: 60 },
      { kind: 'LANCER', weight: 40 },
    ],
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 1,
    stageId: 3,
    key: '1-3',
    title: 'Broken Archway',
    terrainBracket: 'DEFAULT',
    objectiveType: 'CLEAR_ENEMIES',
    objectiveLabel: 'Defeat 10 foes',
    targetKills: 10,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 3,
    spawnInterval: 2.15,
    enemyWeights: [
      { kind: 'WISP', weight: 45 },
      { kind: 'LANCER', weight: 35 },
      { kind: 'BRUTE', weight: 20 },
    ],
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 1,
    stageId: 4,
    key: '1-4',
    title: 'Ash Promenade',
    terrainBracket: 'DEFAULT',
    objectiveType: 'SCORE_TARGET',
    objectiveLabel: 'Reach 1,200 Stage Score',
    targetKills: 0,
    targetParries: 0,
    targetScore: 1200,
    survivalDuration: 0,
    maxConcurrent: 4,
    spawnInterval: 2.0,
    enemyWeights: [
      { kind: 'WISP', weight: 40 },
      { kind: 'LANCER', weight: 35 },
      { kind: 'BRUTE', weight: 25 },
    ],
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 1,
    stageId: 5,
    key: '1-5',
    title: 'Wind-Scoured Ramparts',
    terrainBracket: 'HAZARD_TERRAIN',
    objectiveType: 'SURVIVAL',
    objectiveLabel: 'Survive the storm ramparts',
    targetKills: 0,
    targetParries: 0,
    survivalDuration: 32,
    maxConcurrent: 4,
    spawnInterval: 2.0,
    enemyWeights: [
      { kind: 'WISP', weight: 45 },
      { kind: 'LANCER', weight: 35 },
      { kind: 'BRUTE', weight: 20 },
    ],
    platformsOverride: CH1_HAZARD_PLATFORMS,
    paletteOverride: CH1_HAZARD_PALETTE,
    hazardOverride: 'CURSED_SIGILS',
    hazardNameOverride: 'Ash-Veiled Sigils',
    hazardDescOverride: 'Frost-ash runes erupt along the rampart flagstones.',
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 1,
    stageId: 6,
    key: '1-6',
    title: 'Silent Cistern',
    terrainBracket: 'HAZARD_TERRAIN',
    objectiveType: 'EVADE_SURVIVE',
    objectiveLabel: 'Evade & survive 26s (No Kill)',
    targetKills: 0,
    targetParries: 0,
    survivalDuration: 26,
    maxConcurrent: 4,
    spawnInterval: 2.1,
    enemyWeights: [
      { kind: 'WISP', weight: 40 },
      { kind: 'LANCER', weight: 40 },
      { kind: 'BRUTE', weight: 20 },
    ],
    platformsOverride: CH1_HAZARD_PLATFORMS,
    paletteOverride: CH1_HAZARD_PALETTE,
    hazardOverride: 'CURSED_SIGILS',
    hazardNameOverride: 'Ash-Veiled Sigils',
    hazardDescOverride: 'Dodge foes & floor sigils without slaying anyone.',
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 1,
    stageId: 7,
    key: '1-7',
    title: 'Stray Hexes',
    terrainBracket: 'HAZARD_TERRAIN',
    objectiveType: 'PARRY_COUNT',
    objectiveLabel: 'Parry 4 hexes & clear 10 foes',
    targetKills: 10,
    targetParries: 4,
    survivalDuration: 0,
    maxConcurrent: 4,
    spawnInterval: 2.0,
    enemyWeights: [
      { kind: 'HEXER', weight: 42 },
      { kind: 'WISP', weight: 33 },
      { kind: 'LANCER', weight: 25 },
    ],
    platformsOverride: CH1_HAZARD_PLATFORMS,
    paletteOverride: CH1_HAZARD_PALETTE,
    hazardOverride: 'CURSED_SIGILS',
    hazardNameOverride: 'Ash-Veiled Sigils',
    hazardDescOverride: 'Deflect stray hex bolts while avoiding erupting runes.',
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 1,
    stageId: 8,
    key: '1-8',
    title: 'Broken Bastion Crossing',
    terrainBracket: 'HYBRID_ARENA',
    objectiveType: 'CLEAR_ENEMIES',
    objectiveLabel: 'Defeat 16 bastion foes',
    targetKills: 16,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 5,
    spawnInterval: 1.85,
    enemyWeights: [
      { kind: 'BRUTE', weight: 35 },
      { kind: 'LANCER', weight: 35 },
      { kind: 'WISP', weight: 30 },
    ],
    platformsOverride: CH1_HYBRID_PLATFORMS,
    paletteOverride: CH1_HYBRID_PALETTE,
    hazardOverride: 'BELL_TOLL',
    hazardNameOverride: 'Bastion Shockwaves',
    hazardDescOverride: 'Hybrid dusk arena with sweeping floor shockwaves.',
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 1,
    stageId: 9,
    key: '1-9',
    title: 'Threshold of Ash',
    terrainBracket: 'HYBRID_ARENA',
    objectiveType: 'SCORE_TARGET',
    objectiveLabel: 'Reach 2,200 Stage Score',
    targetKills: 0,
    targetParries: 0,
    targetScore: 2200,
    survivalDuration: 0,
    maxConcurrent: 5,
    spawnInterval: 1.8,
    enemyWeights: [
      { kind: 'LANCER', weight: 35 },
      { kind: 'BRUTE', weight: 30 },
      { kind: 'HEXER', weight: 20 },
      { kind: 'WISP', weight: 15 },
    ],
    platformsOverride: CH1_HYBRID_PLATFORMS,
    paletteOverride: CH1_HYBRID_PALETTE,
    hazardOverride: 'BELL_TOLL',
    hazardNameOverride: 'Bastion Shockwaves',
    hazardDescOverride: 'Build combos across raised bridges to hit the score target.',
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 1,
    stageId: 10,
    key: '1-10',
    title: 'Courtyard Gatekeeper',
    terrainBracket: 'HYBRID_ARENA',
    objectiveType: 'MINIBOSS',
    objectiveLabel: 'Defeat the Courtyard Prelate',
    targetKills: 8,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 4,
    spawnInterval: 1.95,
    enemyWeights: [
      { kind: 'WISP', weight: 35 },
      { kind: 'LANCER', weight: 35 },
      { kind: 'BRUTE', weight: 30 },
    ],
    miniBossKind: ['BOSS_PRELATE'],
    platformsOverride: CH1_HYBRID_PLATFORMS,
    paletteOverride: CH1_HYBRID_PALETTE,
    hazardOverride: 'BELL_TOLL',
    hazardNameOverride: 'Bastion Shockwaves',
    hazardDescOverride: 'Vanguard skirmish followed by the Hollow Prelate.',
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
];

const CH2_HAZARD_PLATFORMS: Platform[] = [
  { x: 80, y: 515, w: 180, h: 16, oneWay: true },
  { x: 340, y: 425, w: 190, h: 16, oneWay: true },
  { x: 750, y: 425, w: 190, h: 16, oneWay: true },
  { x: 1020, y: 515, w: 180, h: 16, oneWay: true },
  { x: 540, y: 315, w: 200, h: 16, oneWay: true },
];

const CH2_HAZARD_PALETTE: Partial<ChapterPalette> = {
  skyTop: '#0d0618',
  skyBottom: '#2d163c',
  moonColor: '#f5d0fe',
  moonGlow: 'rgba(232, 121, 249, 0.25)',
  platformTop: '#c084fc',
  platformBody: '#271436',
  mistColor: 'rgba(232, 121, 249, 0.1)',
  ashColor: 'rgba(245, 208, 254, 0.48)',
};

const CH2_HYBRID_PLATFORMS: Platform[] = [
  { x: 130, y: 485, w: 220, h: 16, oneWay: true },
  { x: 460, y: 385, w: 360, h: 16, oneWay: true },
  { x: 930, y: 485, w: 220, h: 16, oneWay: true },
  { x: 250, y: 275, w: 160, h: 16, oneWay: true },
  { x: 870, y: 275, w: 160, h: 16, oneWay: true },
];

const CH2_HYBRID_PALETTE: Partial<ChapterPalette> = {
  skyTop: '#090712',
  skyBottom: '#291529',
  moonColor: '#ffe4e6',
  moonGlow: 'rgba(251, 113, 133, 0.24)',
  platformTop: '#fb7185',
  platformBody: '#271322',
  mistColor: 'rgba(251, 113, 133, 0.09)',
  ashColor: 'rgba(254, 205, 211, 0.5)',
};

const CHAPTER_2_STAGES: StageDefinition[] = [
  {
    chapterId: 2,
    stageId: 1,
    key: '2-1',
    title: 'Belfry Steps',
    terrainBracket: 'DEFAULT',
    objectiveType: 'CLEAR_ENEMIES',
    objectiveLabel: 'Clear 10 bell-tower foes',
    targetKills: 10,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 4,
    spawnInterval: 2.05,
    enemyWeights: [
      { kind: 'HEXER', weight: 32 },
      { kind: 'WISP', weight: 28 },
      { kind: 'LANCER', weight: 24 },
      { kind: 'WARDEN_KNIGHT', weight: 16 },
    ],
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 2,
    stageId: 2,
    key: '2-2',
    title: 'Cracked Chimes',
    terrainBracket: 'DEFAULT',
    objectiveType: 'SCORE_TARGET',
    objectiveLabel: 'Reach 1,800 Stage Score',
    targetKills: 0,
    targetParries: 0,
    targetScore: 1800,
    survivalDuration: 0,
    maxConcurrent: 4,
    spawnInterval: 1.95,
    enemyWeights: [
      { kind: 'HEXER', weight: 30 },
      { kind: 'LANCER', weight: 25 },
      { kind: 'BRUTE', weight: 20 },
      { kind: 'SHADE', weight: 25 },
    ],
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 2,
    stageId: 3,
    key: '2-3',
    title: 'Crimson Echo',
    terrainBracket: 'DEFAULT',
    objectiveType: 'PARRY_COUNT',
    objectiveLabel: 'Deflect 5 hexes & clear 10 foes',
    targetKills: 10,
    targetParries: 5,
    survivalDuration: 0,
    maxConcurrent: 4,
    spawnInterval: 1.95,
    enemyWeights: [
      { kind: 'HEXER', weight: 44 },
      { kind: 'WISP', weight: 20 },
      { kind: 'LANCER', weight: 20 },
      { kind: 'MIRROR_SPECTER', weight: 16 },
    ],
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 2,
    stageId: 4,
    key: '2-4',
    title: 'High Rafters',
    terrainBracket: 'DEFAULT',
    objectiveType: 'CLEAR_ENEMIES',
    objectiveLabel: 'Clear 14 mixed belfry foes',
    targetKills: 14,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 5,
    spawnInterval: 1.9,
    enemyWeights: [
      { kind: 'WARDEN_KNIGHT', weight: 24 },
      { kind: 'HEXER', weight: 26 },
      { kind: 'LANCER', weight: 25 },
      { kind: 'BRUTE', weight: 25 },
    ],
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 2,
    stageId: 5,
    key: '2-5',
    title: 'Spire Scaffolding',
    terrainBracket: 'HAZARD_TERRAIN',
    objectiveType: 'SURVIVAL',
    objectiveLabel: 'Endure the chime scaffold (38s)',
    targetKills: 0,
    targetParries: 0,
    survivalDuration: 38,
    maxConcurrent: 5,
    spawnInterval: 1.85,
    enemyWeights: [
      { kind: 'HEXER', weight: 28 },
      { kind: 'LANCER', weight: 24 },
      { kind: 'WISP', weight: 22 },
      { kind: 'SHADE', weight: 26 },
    ],
    platformsOverride: CH2_HAZARD_PLATFORMS,
    paletteOverride: CH2_HAZARD_PALETTE,
    hazardOverride: 'REFRACTION_BOLTS',
    hazardNameOverride: 'Chime Refraction',
    hazardDescOverride: 'Horizontal lunar chime bolts lance across scaffold lanes.',
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 2,
    stageId: 6,
    key: '2-6',
    title: 'Hushed Vault',
    terrainBracket: 'HAZARD_TERRAIN',
    objectiveType: 'EVADE_SURVIVE',
    objectiveLabel: 'Evade & survive 30s (No Kill)',
    targetKills: 0,
    targetParries: 0,
    survivalDuration: 30,
    maxConcurrent: 5,
    spawnInterval: 1.95,
    enemyWeights: [
      { kind: 'MIRROR_SPECTER', weight: 28 },
      { kind: 'LANCER', weight: 28 },
      { kind: 'WARDEN_KNIGHT', weight: 22 },
      { kind: 'WISP', weight: 22 },
    ],
    platformsOverride: CH2_HAZARD_PLATFORMS,
    paletteOverride: CH2_HAZARD_PALETTE,
    hazardOverride: 'REFRACTION_BOLTS',
    hazardNameOverride: 'Chime Refraction',
    hazardDescOverride: 'Weave through chime bolts & sentinels without slaying.',
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 2,
    stageId: 7,
    key: '2-7',
    title: 'Clapper Vault',
    terrainBracket: 'HAZARD_TERRAIN',
    objectiveType: 'CLEAR_ENEMIES',
    objectiveLabel: 'Clear 16 vault defenders',
    targetKills: 16,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 5,
    spawnInterval: 1.8,
    enemyWeights: [
      { kind: 'WARDEN_KNIGHT', weight: 26 },
      { kind: 'MIRROR_SPECTER', weight: 22 },
      { kind: 'HEXER', weight: 22 },
      { kind: 'LANCER', weight: 16 },
      { kind: 'WISP', weight: 14 },
    ],
    platformsOverride: CH2_HAZARD_PLATFORMS,
    paletteOverride: CH2_HAZARD_PALETTE,
    hazardOverride: 'REFRACTION_BOLTS',
    hazardNameOverride: 'Chime Refraction',
    hazardDescOverride: 'High scaffolds against Warden Knights and Mirror Specters.',
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 2,
    stageId: 8,
    key: '2-8',
    title: 'Shattered Nave',
    terrainBracket: 'HYBRID_ARENA',
    objectiveType: 'SCORE_TARGET',
    objectiveLabel: 'Reach 2,600 Stage Score',
    targetKills: 0,
    targetParries: 0,
    targetScore: 2600,
    survivalDuration: 0,
    maxConcurrent: 5,
    spawnInterval: 1.75,
    enemyWeights: [
      { kind: 'HEXER', weight: 24 },
      { kind: 'WARDEN_KNIGHT', weight: 24 },
      { kind: 'SHADE', weight: 22 },
      { kind: 'LANCER', weight: 16 },
      { kind: 'BRUTE', weight: 14 },
    ],
    platformsOverride: CH2_HYBRID_PLATFORMS,
    paletteOverride: CH2_HYBRID_PALETTE,
    hazardOverride: 'SPIRE_LIGHTNING',
    hazardNameOverride: 'Nave Lightning',
    hazardDescOverride: 'Stepped cathedral arena struck by spire lightning pillars.',
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 2,
    stageId: 9,
    key: '2-9',
    title: 'Peal of Woe',
    terrainBracket: 'HYBRID_ARENA',
    objectiveType: 'PARRY_COUNT',
    objectiveLabel: 'Deflect 7 hexes & clear 14 foes',
    targetKills: 14,
    targetParries: 7,
    survivalDuration: 0,
    maxConcurrent: 5,
    spawnInterval: 1.75,
    enemyWeights: [
      { kind: 'HEXER', weight: 32 },
      { kind: 'MIRROR_SPECTER', weight: 24 },
      { kind: 'WARDEN_KNIGHT', weight: 18 },
      { kind: 'LANCER', weight: 14 },
      { kind: 'BRUTE', weight: 12 },
    ],
    platformsOverride: CH2_HYBRID_PLATFORMS,
    paletteOverride: CH2_HYBRID_PALETTE,
    hazardOverride: 'SPIRE_LIGHTNING',
    hazardNameOverride: 'Nave Lightning',
    hazardDescOverride: 'Turn rings and hexes back amid crimson lightning strikes.',
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
  {
    chapterId: 2,
    stageId: 10,
    key: '2-10',
    title: 'Bell-Tower Sanctum',
    terrainBracket: 'HYBRID_ARENA',
    objectiveType: 'MINIBOSS',
    objectiveLabel: 'Purge vanguard & Cinder Shade',
    targetKills: 10,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 5,
    spawnInterval: 1.8,
    enemyWeights: [
      { kind: 'HEXER', weight: 26 },
      { kind: 'WARDEN_KNIGHT', weight: 26 },
      { kind: 'LANCER', weight: 24 },
      { kind: 'BRUTE', weight: 24 },
    ],
    miniBossKind: ['BOSS_TWIN_SHADE'],
    platformsOverride: CH2_HYBRID_PLATFORMS,
    paletteOverride: CH2_HYBRID_PALETTE,
    hazardOverride: 'SPIRE_LIGHTNING',
    hazardNameOverride: 'Nave Lightning',
    hazardDescOverride: 'Defeat the combined vanguard to face Cinder Shade.',
    firstClearCoins: 1.0,
    replayCoins: 0.4,
  },
];

export const CHAPTERS: ChapterDefinition[] = [
  {
    id: 1,
    title: 'Ashen Courtyard',
    subtitle: 'Chapter I',
    narrative: [
      'A thin crown weighs heavy upon a weeping porcelain mask.',
      'Beyond the gate, ash squalls sweep across steel-hungry spirits and lunging lancers.',
    ],
    objectiveType: 'CLEAR_ENEMIES',
    objectiveLabel: 'Purge the courtyard',
    hazardKind: 'ASH_SQUALL',
    hazardName: 'Ash Squall',
    hazardDesc: 'Periodic wind gusts push fighters across the courtyard.',
    targetKills: 22,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 4,
    spawnInterval: 2.0,
    enemyWeights: [
      { kind: 'WISP', weight: 45 },
      { kind: 'LANCER', weight: 30 },
      { kind: 'BRUTE', weight: 25 },
    ],
    platforms: [
      { x: 140, y: 490, w: 220, h: 16, oneWay: true },
      { x: 520, y: 420, w: 240, h: 16, oneWay: true },
      { x: 920, y: 490, w: 220, h: 16, oneWay: true },
    ],
    shrinePos: { x: 640, y: 420 },
    palette: {
      skyTop: '#070b14',
      skyBottom: '#162033',
      moonColor: '#dbeafe',
      moonGlow: 'rgba(147, 197, 253, 0.24)',
      platformTop: '#64748b',
      platformBody: '#1e293b',
      ruinSilhouette: '#0e1523',
      farRuinSilhouette: '#111a2c',
      mistColor: 'rgba(148, 163, 184, 0.11)',
      ashColor: 'rgba(203, 213, 225, 0.55)',
    },
    stages: CHAPTER_1_STAGES,
  },
  {
    id: 2,
    title: 'Shattered Belfry',
    subtitle: 'Chapter II',
    narrative: [
      'Silent bells crack above the mist, humming with stray crimson hexes.',
      'Leap the resonant shockwaves and turn Hexer bolts back upon the belfry.',
    ],
    objectiveType: 'PARRY_COUNT',
    objectiveLabel: 'Deflect Hexer orbs & clear',
    hazardKind: 'BELL_TOLL',
    hazardName: 'Resonant Bells',
    hazardDesc: 'Bells toll periodically, sending floor shockwaves to leap over.',
    targetKills: 18,
    targetParries: 8,
    survivalDuration: 0,
    maxConcurrent: 5,
    spawnInterval: 2.1,
    enemyWeights: [
      { kind: 'HEXER', weight: 42 },
      { kind: 'LANCER', weight: 24 },
      { kind: 'WISP', weight: 20 },
      { kind: 'BRUTE', weight: 14 },
    ],
    platforms: [
      { x: 110, y: 500, w: 210, h: 16, oneWay: true },
      { x: 960, y: 500, w: 210, h: 16, oneWay: true },
      { x: 380, y: 400, w: 200, h: 16, oneWay: true },
      { x: 700, y: 400, w: 200, h: 16, oneWay: true },
      { x: 520, y: 290, w: 240, h: 16, oneWay: true },
    ],
    shrinePos: { x: 640, y: 290 },
    palette: {
      skyTop: '#0a0918',
      skyBottom: '#211c3f',
      moonColor: '#ede9fe',
      moonGlow: 'rgba(196, 181, 253, 0.25)',
      platformTop: '#6b689c',
      platformBody: '#211e3c',
      ruinSilhouette: '#121026',
      farRuinSilhouette: '#171430',
      mistColor: 'rgba(167, 139, 250, 0.1)',
      ashColor: 'rgba(221, 214, 254, 0.5)',
    },
    stages: CHAPTER_2_STAGES,
  },
  {
    id: 3,
    title: 'Pale Catacombs',
    subtitle: 'Chapter III',
    narrative: [
      'Cursed floor sigils erupt from the ossuary flagstones below.',
      'Flank the shielded Warden Knights and face the Hollow Prelate.',
    ],
    objectiveType: 'MINIBOSS',
    objectiveLabel: 'Defeat the Hollow Prelate',
    hazardKind: 'CURSED_SIGILS',
    hazardName: 'Cursed Floor Sigils',
    hazardDesc: 'Floor runes charge and erupt vertically after a brief glow.',
    bossPhases: ['Phase I: Halberd Sweep & Frost Orbs', 'Phase II: Seismic Slam & 5-Orb Arc'],
    targetKills: 20,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 5,
    spawnInterval: 1.95,
    enemyWeights: [
      { kind: 'SHADE', weight: 28 },
      { kind: 'WARDEN_KNIGHT', weight: 24 },
      { kind: 'HEXER', weight: 22 },
      { kind: 'LANCER', weight: 16 },
      { kind: 'WISP', weight: 10 },
    ],
    miniBossKind: ['BOSS_PRELATE'],
    platforms: [
      { x: 150, y: 480, w: 240, h: 16, oneWay: true },
      { x: 890, y: 480, w: 240, h: 16, oneWay: true },
      { x: 490, y: 370, w: 300, h: 16, oneWay: true },
    ],
    shrinePos: { x: 640, y: 616 },
    palette: {
      skyTop: '#050b0e',
      skyBottom: '#0f272f',
      moonColor: '#cffafe',
      moonGlow: 'rgba(103, 232, 249, 0.22)',
      platformTop: '#4c7988',
      platformBody: '#152b33',
      ruinSilhouette: '#0a171d',
      farRuinSilhouette: '#0d1f26',
      mistColor: 'rgba(94, 234, 212, 0.09)',
      ashColor: 'rgba(165, 243, 252, 0.52)',
    },
    stages: [
      {
        chapterId: 3,
        stageId: 1,
        key: '3-1',
        title: 'Ossuary Threshold',
        objectiveType: 'MINIBOSS',
        objectiveLabel: 'Defeat the Hollow Prelate',
        targetKills: 20,
        targetParries: 0,
        survivalDuration: 0,
        maxConcurrent: 5,
        spawnInterval: 1.95,
        enemyWeights: [
          { kind: 'SHADE', weight: 28 },
          { kind: 'WARDEN_KNIGHT', weight: 24 },
          { kind: 'HEXER', weight: 22 },
          { kind: 'LANCER', weight: 16 },
          { kind: 'WISP', weight: 10 },
        ],
        miniBossKind: ['BOSS_PRELATE'],
        firstClearCoins: 2.6,
        replayCoins: 0.4,
      },
    ],
  },
  {
    id: 4,
    title: 'Gardens of Dust',
    subtitle: 'Chapter IV',
    narrative: [
      'Mirror Specters drift through toxic moon-spores beneath a bruised violet sky.',
      'Endure the relentless tide until the midnight bell tolls.',
    ],
    objectiveType: 'SURVIVAL',
    objectiveLabel: 'Survive the night tide',
    hazardKind: 'DRIFTING_MIASMA',
    hazardName: 'Drifting Miasma',
    hazardDesc: 'Toxic spore clouds drift across the garden; keep moving.',
    targetKills: 0,
    targetParries: 0,
    survivalDuration: 95,
    maxConcurrent: 6,
    spawnInterval: 1.7,
    enemyWeights: [
      { kind: 'MIRROR_SPECTER', weight: 26 },
      { kind: 'SHADE', weight: 24 },
      { kind: 'WARDEN_KNIGHT', weight: 20 },
      { kind: 'LANCER', weight: 16 },
      { kind: 'BRUTE', weight: 14 },
    ],
    platforms: [
      { x: 100, y: 495, w: 210, h: 16, oneWay: true },
      { x: 410, y: 430, w: 180, h: 16, oneWay: true },
      { x: 690, y: 430, w: 180, h: 16, oneWay: true },
      { x: 970, y: 495, w: 210, h: 16, oneWay: true },
    ],
    shrinePos: { x: 640, y: 616 },
    palette: {
      skyTop: '#0c0814',
      skyBottom: '#261734',
      moonColor: '#fae8ff',
      moonGlow: 'rgba(217, 70, 239, 0.2)',
      platformTop: '#715385',
      platformBody: '#271932',
      ruinSilhouette: '#150c1d',
      farRuinSilhouette: '#1b1025',
      mistColor: 'rgba(216, 180, 254, 0.1)',
      ashColor: 'rgba(240, 171, 252, 0.45)',
    },
    stages: [
      {
        chapterId: 4,
        stageId: 1,
        key: '4-1',
        title: 'Withered Lilies',
        objectiveType: 'SURVIVAL',
        objectiveLabel: 'Survive the night tide',
        targetKills: 0,
        targetParries: 0,
        survivalDuration: 95,
        maxConcurrent: 6,
        spawnInterval: 1.7,
        enemyWeights: [
          { kind: 'MIRROR_SPECTER', weight: 26 },
          { kind: 'SHADE', weight: 24 },
          { kind: 'WARDEN_KNIGHT', weight: 20 },
          { kind: 'LANCER', weight: 16 },
          { kind: 'BRUTE', weight: 14 },
        ],
        firstClearCoins: 2.8,
        replayCoins: 0.4,
      },
    ],
  },
  {
    id: 5,
    title: 'Mirror Causeway',
    subtitle: 'Chapter V',
    narrative: [
      'Glass arches reflect every flash of steel and stray lunar refraction.',
      'Deflect twelve rings or hexes back across the fractured span.',
    ],
    objectiveType: 'PARRY_COUNT',
    objectiveLabel: 'Parry projectiles & clear span',
    hazardKind: 'REFRACTION_BOLTS',
    hazardName: 'Refraction Bolts',
    hazardDesc: 'Stray lunar lances sweep horizontally across signalled lanes.',
    targetKills: 28,
    targetParries: 12,
    survivalDuration: 0,
    maxConcurrent: 6,
    spawnInterval: 1.75,
    enemyWeights: [
      { kind: 'MIRROR_SPECTER', weight: 28 },
      { kind: 'HEXER', weight: 26 },
      { kind: 'WARDEN_KNIGHT', weight: 18 },
      { kind: 'LANCER', weight: 16 },
      { kind: 'SHADE', weight: 12 },
    ],
    platforms: [
      { x: 140, y: 490, w: 250, h: 16, oneWay: true },
      { x: 890, y: 490, w: 250, h: 16, oneWay: true },
      { x: 460, y: 380, w: 360, h: 16, oneWay: true },
      { x: 240, y: 290, w: 170, h: 16, oneWay: true },
      { x: 870, y: 290, w: 170, h: 16, oneWay: true },
    ],
    shrinePos: { x: 640, y: 380 },
    palette: {
      skyTop: '#040812',
      skyBottom: '#142642',
      moonColor: '#f8fafc',
      moonGlow: 'rgba(186, 230, 253, 0.28)',
      platformTop: '#7890aa',
      platformBody: '#1d2d44',
      ruinSilhouette: '#0b1526',
      farRuinSilhouette: '#0f1c32',
      mistColor: 'rgba(226, 232, 240, 0.1)',
      ashColor: 'rgba(224, 242, 254, 0.55)',
    },
    stages: [
      {
        chapterId: 5,
        stageId: 1,
        key: '5-1',
        title: 'Fractured Span',
        objectiveType: 'PARRY_COUNT',
        objectiveLabel: 'Parry projectiles & clear span',
        targetKills: 28,
        targetParries: 12,
        survivalDuration: 0,
        maxConcurrent: 6,
        spawnInterval: 1.75,
        enemyWeights: [
          { kind: 'MIRROR_SPECTER', weight: 28 },
          { kind: 'HEXER', weight: 26 },
          { kind: 'WARDEN_KNIGHT', weight: 18 },
          { kind: 'LANCER', weight: 16 },
          { kind: 'SHADE', weight: 12 },
        ],
        firstClearCoins: 3.0,
        replayCoins: 0.4,
      },
    ],
  },
  {
    id: 6,
    title: 'Spire of the Waning Crown',
    subtitle: 'Chapter VI',
    narrative: [
      'Crimson lightning splits the obsidian ribs of the high spire.',
      'Shatter the vanguard and overcome the Twin Wardens together.',
    ],
    objectiveType: 'MINIBOSS',
    objectiveLabel: 'Defeat Twin Wardens',
    hazardKind: 'SPIRE_LIGHTNING',
    hazardName: 'Spire Lightning',
    hazardDesc: 'Sky pillars lock onto positions before striking down.',
    bossPhases: ['Cinder Shade: Shadow Flanks', 'Iron Brute: Guarded Seismic Slams'],
    targetKills: 22,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 6,
    spawnInterval: 1.65,
    enemyWeights: [
      { kind: 'WARDEN_KNIGHT', weight: 25 },
      { kind: 'SHADE', weight: 25 },
      { kind: 'LANCER', weight: 20 },
      { kind: 'MIRROR_SPECTER', weight: 16 },
      { kind: 'HEXER', weight: 14 },
    ],
    miniBossKind: ['BOSS_TWIN_SHADE', 'BOSS_TWIN_BRUTE'],
    platforms: [
      { x: 120, y: 500, w: 220, h: 16, oneWay: true },
      { x: 940, y: 500, w: 220, h: 16, oneWay: true },
      { x: 420, y: 400, w: 180, h: 16, oneWay: true },
      { x: 680, y: 400, w: 180, h: 16, oneWay: true },
      { x: 540, y: 285, w: 200, h: 16, oneWay: true },
    ],
    shrinePos: { x: 640, y: 285 },
    palette: {
      skyTop: '#0f060b',
      skyBottom: '#30131e',
      moonColor: '#ffe4e6',
      moonGlow: 'rgba(251, 113, 133, 0.24)',
      platformTop: '#874a5d',
      platformBody: '#2b151e',
      ruinSilhouette: '#17090f',
      farRuinSilhouette: '#1f0d15',
      mistColor: 'rgba(251, 113, 133, 0.1)',
      ashColor: 'rgba(253, 164, 175, 0.5)',
    },
    stages: [
      {
        chapterId: 6,
        stageId: 1,
        key: '6-1',
        title: 'Obsidian Ribs',
        objectiveType: 'MINIBOSS',
        objectiveLabel: 'Defeat Twin Wardens',
        targetKills: 22,
        targetParries: 0,
        survivalDuration: 0,
        maxConcurrent: 6,
        spawnInterval: 1.65,
        enemyWeights: [
          { kind: 'WARDEN_KNIGHT', weight: 25 },
          { kind: 'SHADE', weight: 25 },
          { kind: 'LANCER', weight: 20 },
          { kind: 'MIRROR_SPECTER', weight: 16 },
          { kind: 'HEXER', weight: 14 },
        ],
        miniBossKind: ['BOSS_TWIN_SHADE', 'BOSS_TWIN_BRUTE'],
        firstClearCoins: 3.4,
        replayCoins: 0.4,
      },
    ],
  },
  {
    id: 7,
    title: 'Throne of the Eclipse',
    subtitle: 'Final Chapter',
    narrative: [
      'The moon bleeds molten gold as the Eclipse Warden rises from the altar.',
      'Weather three phases of scythes, eclipse beams, and falling stars to claim the dawn.',
    ],
    objectiveType: 'FINAL_BOSS',
    objectiveLabel: 'Slay the Eclipse Warden',
    hazardKind: 'ECLIPSE_METEORS',
    hazardName: 'Eclipse Meteors',
    hazardDesc: 'During Phase II+, dark stars rain onto signalled altar zones.',
    bossPhases: [
      'Phase I: Gilded Scythe & Tri-Orbs',
      'Phase II: Eclipse Beam & Shockwaves',
      'Phase III: Umbral Fury & Meteor Rain',
    ],
    targetKills: 0,
    targetParries: 0,
    survivalDuration: 0,
    maxConcurrent: 3,
    spawnInterval: 9.0,
    enemyWeights: [
      { kind: 'MIRROR_SPECTER', weight: 50 },
      { kind: 'LANCER', weight: 50 },
    ],
    miniBossKind: ['BOSS_ECLIPSE_WARDEN'],
    platforms: [
      { x: 140, y: 475, w: 210, h: 16, oneWay: true },
      { x: 930, y: 475, w: 210, h: 16, oneWay: true },
      { x: 490, y: 365, w: 300, h: 16, oneWay: true },
    ],
    shrinePos: { x: 640, y: 616 },
    palette: {
      skyTop: '#070409',
      skyBottom: '#231018',
      moonColor: '#09090b',
      moonGlow: 'rgba(245, 158, 11, 0.45)',
      platformTop: '#8f6944',
      platformBody: '#251912',
      ruinSilhouette: '#120a0b',
      farRuinSilhouette: '#190d0f',
      mistColor: 'rgba(245, 158, 11, 0.1)',
      ashColor: 'rgba(251, 191, 36, 0.55)',
      isEclipse: true,
    },
    stages: [
      {
        chapterId: 7,
        stageId: 1,
        key: '7-1',
        title: 'Eclipse Altar',
        objectiveType: 'FINAL_BOSS',
        objectiveLabel: 'Slay the Eclipse Warden',
        targetKills: 0,
        targetParries: 0,
        survivalDuration: 0,
        maxConcurrent: 3,
        spawnInterval: 9.0,
        enemyWeights: [
          { kind: 'MIRROR_SPECTER', weight: 50 },
          { kind: 'LANCER', weight: 50 },
        ],
        miniBossKind: ['BOSS_ECLIPSE_WARDEN'],
        firstClearCoins: 5.0,
        replayCoins: 0.4,
      },
    ],
  },
];

export interface ChapterGateEntry {
  id: number; // 1..11
  title: string;
  stageCount: number;
  playable: boolean;
}

export const CHAPTER_GATE_LIST: ChapterGateEntry[] = [
  { id: 1, title: 'Ashen Courtyard', stageCount: 10, playable: true },
  { id: 2, title: 'Shattered Belfry', stageCount: 10, playable: true },
  { id: 3, title: 'Pale Catacombs', stageCount: 1, playable: false },
  { id: 4, title: 'Gardens of Dust', stageCount: 1, playable: false },
  { id: 5, title: 'Mirror Causeway', stageCount: 1, playable: false },
  { id: 6, title: 'Spire of the Waning Crown', stageCount: 1, playable: false },
  { id: 7, title: 'Throne of the Eclipse', stageCount: 1, playable: false },
  { id: 8, title: 'Ashen Outer Sea', stageCount: 10, playable: false },
  { id: 9, title: 'Veiled Reliquary', stageCount: 10, playable: false },
  { id: 10, title: 'Crownfall Bastion', stageCount: 10, playable: false },
  { id: 11, title: 'Dawn Beyond the Eclipse', stageCount: 10, playable: false },
];

export function getStageDefinition(chapterId: number, stageId: number): StageDefinition {
  const ch = CHAPTERS[Math.max(0, Math.min(CHAPTERS.length - 1, chapterId - 1))];
  return ch.stages[Math.max(0, Math.min(ch.stages.length - 1, stageId - 1))];
}

export function getStageEnvironment(chapterId: number, stageId: number) {
  const ch = CHAPTERS[Math.max(0, Math.min(CHAPTERS.length - 1, chapterId - 1))];
  const st = getStageDefinition(ch.id, stageId);
  const terrainBracket: TerrainBracket =
    st.terrainBracket ??
    (st.stageId >= 8 ? 'HYBRID_ARENA' : st.stageId >= 5 ? 'HAZARD_TERRAIN' : 'DEFAULT');
  const palette: ChapterPalette = st.paletteOverride
    ? { ...ch.palette, ...st.paletteOverride }
    : ch.palette;
  const platforms: Platform[] = st.platformsOverride ?? ch.platforms;
  const hazardKind = st.hazardOverride ?? ch.hazardKind;
  const hazardName = st.hazardNameOverride ?? ch.hazardName;
  const hazardDesc = st.hazardDescOverride ?? ch.hazardDesc;

  return {
    chapter: ch,
    stage: st,
    terrainBracket,
    palette,
    platforms,
    hazardKind,
    hazardName,
    hazardDesc,
  };
}

export function pickWeightedEnemy(weights: EnemyWeight[]): ChapterDefinition['enemyWeights'][number]['kind'] {
  const total = weights.reduce((acc, item) => acc + item.weight, 0);
  let r = Math.random() * total;
  for (const item of weights) {
    r -= item.weight;
    if (r <= 0) return item.kind;
  }
  return weights[0].kind;
}

export function getEndlessWaveWeights(wave: number): EnemyWeight[] {
  if (wave <= 2) {
    return [
      { kind: 'WISP', weight: 40 },
      { kind: 'LANCER', weight: 25 },
      { kind: 'BRUTE', weight: 20 },
      { kind: 'HEXER', weight: 15 },
    ];
  }
  if (wave <= 5) {
    return [
      { kind: 'WISP', weight: 18 },
      { kind: 'LANCER', weight: 18 },
      { kind: 'BRUTE', weight: 16 },
      { kind: 'HEXER', weight: 18 },
      { kind: 'SHADE', weight: 15 },
      { kind: 'WARDEN_KNIGHT', weight: 15 },
    ];
  }
  return [
    { kind: 'WISP', weight: 12 },
    { kind: 'LANCER', weight: 15 },
    { kind: 'BRUTE', weight: 13 },
    { kind: 'HEXER', weight: 15 },
    { kind: 'SHADE', weight: 15 },
    { kind: 'WARDEN_KNIGHT', weight: 15 },
    { kind: 'MIRROR_SPECTER', weight: 15 },
  ];
}

export interface EndingInfo {
  id: EndingId;
  title: string;
  epilogue: string;
  unlockHint: string;
  accent: string;
}

export const ENDINGS: Record<EndingId, EndingInfo> = {
  TRUE_DAWN: {
    id: 'TRUE_DAWN',
    title: 'True Dawn',
    epilogue:
      'With the Eclipse Warden shattered, your sad porcelain mask cracks and falls to ash. Warm amber light spills across the horizon—the thin crown lifts at last.',
    unlockHint: 'Achieved with 16+ Parries and 2 or fewer deaths.',
    accent: '#fcd34d',
  },
  SAD_CROWN: {
    id: 'SAD_CROWN',
    title: 'Sad Crown',
    epilogue:
      'The Eclipse Warden kneels in silence, yet the sky remains a cold silver twilight. You keep the mask, bearing the quiet vigil of the pale moon.',
    unlockHint: 'Achieved by enduring to victory through balanced trials.',
    accent: '#cbd5e1',
  },
  ECLIPSE: {
    id: 'ECLIPSE',
    title: 'Eclipse',
    epilogue:
      'Shadow answers shadow. Having leaned deep into lunar fury or fallen many times upon the stone, you ascend the altar as the new veiled sovereign of the dark sun.',
    unlockHint: 'Achieved with 5+ deaths, 6+ Moon Bursts, or finishing at 1 HP.',
    accent: '#fb7185',
  },
};

export function evaluateEnding(stats: RunStats, finalHp: number): EndingId {
  if (stats.parries >= 16 && stats.deaths <= 2) {
    return 'TRUE_DAWN';
  }
  if (stats.deaths >= 5 || stats.moonBurstsUsed >= 6 || finalHp <= 1) {
    return 'ECLIPSE';
  }
  return 'SAD_CROWN';
}
