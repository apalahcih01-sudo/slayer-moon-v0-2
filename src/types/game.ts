export type MoonPhase = 'CRESCENT' | 'HALF' | 'FULL';

export type GameMode = 'STORY' | 'ENDLESS';

export type GameScreenState =
  | 'TITLE_MENU'
  | 'STORY_INTRO'
  | 'PLAYING'
  | 'PAUSED'
  | 'CHAPTER_CLEAR'
  | 'GAME_OVER'
  | 'ENDING_SUMMARY';

export type EnemyKind =
  | 'WISP'
  | 'BRUTE'
  | 'HEXER'
  | 'SHADE'
  | 'LANCER'
  | 'WARDEN_KNIGHT'
  | 'MIRROR_SPECTER'
  | 'BOSS_PRELATE'
  | 'BOSS_TWIN_SHADE'
  | 'BOSS_TWIN_BRUTE'
  | 'BOSS_ECLIPSE_WARDEN';

export type EndingId = 'TRUE_DAWN' | 'SAD_CROWN' | 'ECLIPSE';

export type SaveSlotId = 1 | 2 | 3;

export type TerrainBracket = 'DEFAULT' | 'HAZARD_TERRAIN' | 'HYBRID_ARENA';

export type CharacterId = 'Porcelain Mask' | 'Ronin Straw Hat' | 'Violet Skull Mage';
export type SkinId = CharacterId;

export type CutsceneId = 'OPENING_AWAKENING' | 'CH1_LOCKED_BOOK' | 'CH2_CHILD_AND_WITCH';

export type MusicIntensity = 'CALM' | 'COMBAT';

export interface AllyEntity {
  x: number;
  y: number;
  vx: number;
  facing: 1 | -1;
  fireCooldown: number;
  recoilTimer: number;
  animTime: number;
}

export interface SummonedMinion {
  id: number;
  x: number;
  y: number;
  vx: number;
  facing: 1 | -1;
  attackCooldown: number;
  attackTimer: number;
  animTime: number;
  life: number;
  maxLife: number;
}

export interface Modifiers {
  glassCrown: boolean;
  fasterHex: boolean;
  noHeal: boolean;
}

export interface GameSettings {
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  screenShake: boolean;
  touchScale: 'SM' | 'MD' | 'LG';
  touchSide: 'STANDARD' | 'SWAPPED';
  touchControlsMode: 'AUTO' | 'ON' | 'OFF';
}

export interface CloakNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  alpha: number;
  phase: MoonPhase;
  poseTime: number;
  airborne: boolean;
}

export interface BladeTrailPoint {
  x: number;
  y: number;
  alpha: number;
  color: string;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsRemaining: number;
  hp: number;
  maxHp: number;
  moonPhase: MoonPhase;
  moonMeter: number; // 0 to 100
  dashTimer: number;
  dashCooldown: number;
  attackTimer: number;
  attackDuration: number;
  attackCooldown: number;
  attackCombo: number;
  parryWindowTimer: number;
  invulnTimer: number;
  hitFlashTimer: number;
  animTime: number;
  squashX: number;
  squashY: number;
  defeated: boolean;
  defeatTimer: number;
  ultCooldown: number;
  ultState: 'NONE' | 'WINDUP' | 'EXECUTE';
  ultTimer: number;
  ultTargetId: number | null;
  cloak: CloakNode[];
  afterimages: Afterimage[];
  bladeTrail: BladeTrailPoint[];
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  name?: string;
  isBoss: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  poise: number;
  maxPoise: number;
  aiState:
    | 'PATROL'
    | 'CHASE'
    | 'WINDUP'
    | 'ATTACK'
    | 'RECOVER'
    | 'TELEPORT_OUT'
    | 'TELEPORT_IN'
    | 'BEAM_WINDUP'
    | 'BEAM_FIRE';
  stateTimer: number;
  cooldownTimer: number;
  hitFlashTimer: number;
  animTime: number;
  phaseStage: number;
  targetX: number;
  targetY: number;
  hoverOffset: number;
  armorBrokenTimer: number;
  shieldedFront?: boolean;
}

export interface ProjectileEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  fromPlayer: boolean;
  parryable: boolean;
  damage: number;
  life: number;
  color: string;
  trail: Array<{ x: number; y: number }>;
  deflectedCount: number;
  isRing?: boolean;
  delayedTimer?: number;
  pendingSpeed?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  glow?: boolean;
  isSpark?: boolean;
  isShard?: boolean;
  rot?: number;
  vRot?: number;
}

export interface SlashArcEffect {
  x: number;
  y: number;
  facing: 1 | -1;
  phase: MoonPhase;
  life: number;
  maxLife: number;
  radius: number;
  angleOffset: number;
  isBurst?: boolean;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

export interface GroundShockwave {
  x: number;
  y: number;
  dir: 1 | -1;
  speed: number;
  width: number;
  height: number;
  life: number;
  maxLife: number;
  color: string;
  fromEnemy: boolean;
  damage: number;
  hasHitPlayer?: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay?: boolean;
}

export interface MoonShrine {
  x: number;
  y: number;
  used: boolean;
  pulse: number;
}

export type ChapterHazardKind =
  | 'ASH_SQUALL'
  | 'BELL_TOLL'
  | 'CURSED_SIGILS'
  | 'DRIFTING_MIASMA'
  | 'REFRACTION_BOLTS'
  | 'SPIRE_LIGHTNING'
  | 'ECLIPSE_METEORS';

export interface ActiveHazard {
  id: number;
  kind: ChapterHazardKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  telegraphTimer: number;
  activeTimer: number;
  maxTelegraph: number;
  damage: number;
  hitPlayer?: boolean;
}

export type ChapterObjectiveType =
  | 'CLEAR_ENEMIES'
  | 'PARRY_COUNT'
  | 'MINIBOSS'
  | 'SURVIVAL'
  | 'SCORE_TARGET'
  | 'EVADE_SURVIVE'
  | 'FINAL_BOSS';

export interface EnemyWeight {
  kind: EnemyKind;
  weight: number;
}

export interface ChapterPalette {
  skyTop: string;
  skyBottom: string;
  moonColor: string;
  moonGlow: string;
  platformTop: string;
  platformBody: string;
  ruinSilhouette: string;
  farRuinSilhouette: string;
  mistColor: string;
  ashColor: string;
  isEclipse?: boolean;
}

export interface StageDefinition {
  chapterId: number;
  stageId: number; // 1..10 for Ch 1-2, 1 for Ch 3-7
  key: string; // e.g. '1-1'
  title: string;
  terrainBracket?: TerrainBracket;
  objectiveType: ChapterObjectiveType;
  objectiveLabel: string;
  targetKills: number;
  targetParries: number;
  targetScore?: number;
  survivalDuration: number;
  maxConcurrent: number;
  spawnInterval: number;
  enemySpeedScale?: number;
  enemyWeights: EnemyWeight[];
  miniBossKind?: EnemyKind[];
  platformsOverride?: Platform[];
  paletteOverride?: Partial<ChapterPalette>;
  hazardOverride?: ChapterHazardKind;
  hazardNameOverride?: string;
  hazardDescOverride?: string;
  firstClearCoins: number;
  replayCoins: number;
}

export interface ChapterDefinition {
  id: number; // 1..7
  title: string;
  subtitle: string;
  narrative: [string, string];
  objectiveType: ChapterObjectiveType;
  objectiveLabel: string;
  hazardKind: ChapterHazardKind;
  hazardName: string;
  hazardDesc: string;
  bossPhases?: string[];
  targetKills: number;
  targetParries: number;
  survivalDuration: number;
  maxConcurrent: number;
  spawnInterval: number;
  enemyWeights: EnemyWeight[];
  platforms: Platform[];
  shrinePos?: { x: number; y: number };
  palette: ChapterPalette;
  miniBossKind?: EnemyKind[];
  stages: StageDefinition[];
}

export interface RunStats {
  score: number;
  kills: number;
  parries: number;
  deaths: number;
  elapsedSeconds: number;
  moonBurstsUsed: number;
  highestCombo: number;
}

export interface SaveSlotData {
  slotId: SaveSlotId;
  chapter: number; // 1..7
  stage: number; // 1..10
  coins: number; // exact hundredths e.g. 0.40, 1.60
  equippedSkin: CharacterId;
  unlockedChapters: number[]; // default [1, 2] (3..11 locked)
  completedStages: Record<string, boolean>; // e.g. { '1-1': true }
  storyChoice: string | null;
  seenCutscenes: Record<string, boolean>;
  allyRemainingSeconds: number;
  hp: number;
  moonPhase: MoonPhase;
  moonMeter: number;
  stats: RunStats;
  modifiers: Modifiers;
  isNgPlus: boolean;
  updatedAt: number;
}

export interface PersistentProgress {
  activeSlotId: SaveSlotId;
  selectedCharacter: CharacterId;
  slots: Record<SaveSlotId, SaveSlotData | null>;
  unlockedEndings: EndingId[];
  ngPlusUnlocked: boolean;
  endlessUnlocked: boolean;
  endlessHighScore: number;
  endlessBestWave: number;
  settings: GameSettings;
}

export interface HudSnapshot {
  screen: GameScreenState;
  mode: GameMode;
  activeSlotId: SaveSlotId;
  chapter: number;
  stage: number;
  stageTitle: string;
  chapterTitle: string;
  terrainBracket: TerrainBracket;
  objectiveText: string;
  objectiveProgress: number;
  hazardName: string;
  coins: number;
  lastCoinsEarned: number;
  equippedSkin: CharacterId;
  allyRemainingSeconds: number;
  storyChoice: string | null;
  ultCooldown: number;
  summonCooldown: number;
  summonsRemaining: number;
  activeMinionCount: number;
  passiveHealTimer: number;
  hp: number;
  maxHp: number;
  moonPhase: MoonPhase;
  moonMeter: number;
  score: number;
  stageScore: number;
  targetScore: number;
  combo: number;
  parries: number;
  kills: number;
  deaths: number;
  elapsedSeconds: number;
  endlessWave: number;
  bossName: string | null;
  bossPhaseLabel: string | null;
  bossHp: number;
  bossMaxHp: number;
  shrineNearby: boolean;
  modifiers: Modifiers;
  isNgPlus: boolean;
  endingId: EndingId | null;
}

export interface InputActionState {
  left: boolean;
  right: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  slashPressed: boolean;
  dashPressed: boolean;
  phasePressed: boolean;
  burstPressed: boolean;
  summonPressed: boolean;
  interactPressed: boolean;
}
