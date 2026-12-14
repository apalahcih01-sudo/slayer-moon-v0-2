import { soundSynth } from '../audio/synth';
import {
  CHAPTERS,
  ENDINGS,
  evaluateEnding,
  getEndlessWaveWeights,
  getStageDefinition,
  getStageEnvironment,
  GROUND_Y,
  MOON_PHASE_CONFIG,
  PISTOL_ALLY_COST,
  PISTOL_ALLY_DURATION,
  pickWeightedEnemy,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './chapters';
import { renderGameScene } from './renderer';
import {
  addCoins,
  createFreshSaveSlot,
  loadProgress,
  normalizeCharacterId,
  recordEndlessScore,
  recordEndingUnlock,
  saveSlot,
  setSelectedCharacter,
} from './storage';
import {
  ActiveHazard,
  AllyEntity,
  ChapterHazardKind,
  ChapterPalette,
  CharacterId,
  CloakNode,
  CutsceneId,
  EndingId,
  EnemyEntity,
  EnemyKind,
  FloatingText,
  GameMode,
  GameScreenState,
  GroundShockwave,
  HudSnapshot,
  InputActionState,
  Modifiers,
  MoonPhase,
  MoonShrine,
  Particle,
  Platform,
  PlayerState,
  ProjectileEntity,
  RunStats,
  SaveSlotData,
  SaveSlotId,
  ShockwaveRing,
  SkinId,
  SlashArcEffect,
  StageDefinition,
  SummonedMinion,
  TerrainBracket,
} from '../types/game';

const GRAVITY = 1820;
const BASE_MOVE_SPEED = 345;
const JUMP_VELOCITY = -700;
const DASH_SPEED = 800;

function createCloak(x: number, y: number): CloakNode[] {
  const nodes: CloakNode[] = [];
  for (let i = 0; i < 8; i++) {
    nodes.push({ x: x - i * 4.5, y: y - 44 + i * 5.2, vx: 0, vy: 0 });
  }
  return nodes;
}

function createPlayer(hp: number, maxHp: number, moonPhase: MoonPhase, moonMeter: number): PlayerState {
  const startX = 240;
  const startY = GROUND_Y;
  return {
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    width: 26,
    height: 60,
    facing: 1,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    jumpsRemaining: 2,
    hp,
    maxHp,
    moonPhase,
    moonMeter,
    dashTimer: 0,
    dashCooldown: 0,
    attackTimer: 0,
    attackDuration: 0.16,
    attackCooldown: 0,
    attackCombo: 0,
    parryWindowTimer: 0,
    invulnTimer: 0,
    hitFlashTimer: 0,
    animTime: 0,
    squashX: 1,
    squashY: 1,
    defeated: false,
    defeatTimer: 0,
    ultCooldown: 0,
    ultState: 'NONE',
    ultTimer: 0,
    ultTargetId: null,
    cloak: createCloak(startX, startY),
    afterimages: [],
    bladeTrail: [],
  };
}

function defaultStats(): RunStats {
  return {
    score: 0,
    kills: 0,
    parries: 0,
    deaths: 0,
    elapsedSeconds: 0,
    moonBurstsUsed: 0,
    highestCombo: 0,
  };
}

export class SlayerMoonEngine {
  private screen: GameScreenState = 'TITLE_MENU';
  private mode: GameMode = 'STORY';
  private chapterIdx = 0;
  private stageId = 1;
  private endlessWave = 1;
  private endlessWaveKills = 0;
  private endlessWaveTarget = 10;

  private modifiers: Modifiers = {
    glassCrown: false,
    fasterHex: false,
    noHeal: false,
  };
  private isNgPlus = false;
  private activeSlot: SaveSlotData = createFreshSaveSlot(
    1,
    { glassCrown: false, fasterHex: false, noHeal: false },
    false
  );
  private lastCoinsEarned = 0;
  private screenShakeEnabled = true;

  private player: PlayerState = createPlayer(5, 5, 'CRESCENT', 0);
  private ally: AllyEntity | null = null;
  private allySaveAccum = 0;
  private minions: SummonedMinion[] = [];
  private stageSummonsUsed = 0;
  private summonCooldown = 0;
  private mageHealTimer = 7.0;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private particles: Particle[] = [];
  private slashArcs: SlashArcEffect[] = [];
  private rings: ShockwaveRing[] = [];
  private groundShockwaves: GroundShockwave[] = [];
  private hazards: ActiveHazard[] = [];
  private floatingTexts: FloatingText[] = [];
  private platforms: Platform[] = CHAPTERS[0].platforms;
  private shrine: MoonShrine | null = null;

  private stats: RunStats = defaultStats();
  private stageScore = 0;
  private chapterKills = 0;
  private chapterParries = 0;
  private survivalTimer = 0;
  private miniBossSpawned = false;
  private spawnTimer = 1.0;
  private hazardTimer = 5.5;
  private windIntensity = 0;
  private windTarget = 0;

  private terrainBracket: TerrainBracket = 'DEFAULT';
  private activePalette: ChapterPalette = CHAPTERS[0].palette;
  private activeHazardKind: ChapterHazardKind = CHAPTERS[0].hazardKind;
  private activeHazardName = CHAPTERS[0].hazardName;

  private comboCount = 0;
  private comboTimer = 0;
  private time = 0;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private shakeDirX = 0;
  private shakeDirY = 0;
  private afterimageAccum = 0;
  private ultSmokeAccum = 0;
  private nextEntityId = 1;
  private endingId: EndingId | null = null;
  private ultSlashLine: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    life: number;
    maxLife: number;
    executed: boolean;
  } | null = null;

  private eclipseBeam: {
    active: boolean;
    x: number;
    width: number;
    timer: number;
    telegraph: number;
  } | null = null;

  private onHudUpdate: (hud: HudSnapshot) => void;
  private hudSyncTimer = 0;

  constructor(onHudUpdate: (hud: HudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    const saved = loadProgress();
    soundSynth.setMuted(saved.settings.muted);
    soundSynth.setVolumes(saved.settings.bgmVolume, saved.settings.sfxVolume);
    this.screenShakeEnabled = saved.settings.screenShake;
    const existing = saved.slots[saved.activeSlotId];
    if (existing) {
      this.activeSlot = {
        ...existing,
        equippedSkin: normalizeCharacterId(existing.equippedSkin ?? saved.selectedCharacter),
        completedStages: { ...existing.completedStages },
        unlockedChapters: [...existing.unlockedChapters],
        seenCutscenes: { ...(existing.seenCutscenes ?? {}) },
        allyRemainingSeconds: existing.allyRemainingSeconds ?? 0,
        stats: { ...existing.stats },
        modifiers: { ...existing.modifiers },
      };
    } else {
      this.activeSlot = createFreshSaveSlot(
        saved.activeSlotId,
        { glassCrown: false, fasterHex: false, noHeal: false },
        false,
        saved.selectedCharacter
      );
    }
    this.platforms = CHAPTERS[0].platforms;
    this.player.x = 880;
    this.player.y = GROUND_Y;
    this.player.facing = -1;
    this.player.cloak = createCloak(this.player.x, this.player.y);
    this.syncAllyEntity();
    this.syncMusicIntensity();
  }

  public getScreen(): GameScreenState {
    return this.screen;
  }

  private syncMusicIntensity(): void {
    soundSynth.setMusicIntensity(this.screen === 'PLAYING' ? 'COMBAT' : 'CALM');
  }

  private syncAllyEntity(): void {
    if (this.activeSlot.allyRemainingSeconds > 0) {
      if (!this.ally) {
        this.ally = {
          x: this.player.x - this.player.facing * 54,
          y: this.player.y,
          vx: 0,
          facing: this.player.facing,
          fireCooldown: 0.45,
          recoilTimer: 0,
          animTime: 0,
        };
      }
    } else {
      this.ally = null;
    }
  }

  public summonPistolAlly(): boolean {
    if (this.activeSlot.coins < PISTOL_ALLY_COST || this.activeSlot.allyRemainingSeconds > 0) {
      return false;
    }
    soundSynth.unlock();
    this.activeSlot.coins = addCoins(this.activeSlot.coins, -PISTOL_ALLY_COST);
    this.activeSlot.allyRemainingSeconds = PISTOL_ALLY_DURATION;
    this.activeSlot.updatedAt = Date.now();
    saveSlot(this.activeSlot);
    this.syncAllyEntity();
    soundSynth.playHeal();
    if (this.screen === 'PLAYING' || this.screen === 'PAUSED') {
      this.addFloatingText(this.player.x, this.player.y - 84, 'PISTOL ALLY SUMMONED · 5:00', '#7dd3fc', 1.2);
    }
    this.emitHud();
    return true;
  }

  public hasSeenCutscene(id: CutsceneId): boolean {
    return Boolean(this.activeSlot.seenCutscenes?.[id]);
  }

  public markCutsceneSeen(id: CutsceneId): void {
    this.activeSlot.seenCutscenes = {
      ...(this.activeSlot.seenCutscenes ?? {}),
      [id]: true,
    };
    this.activeSlot.updatedAt = Date.now();
    saveSlot(this.activeSlot);
  }

  public setScreenShake(enabled: boolean): void {
    this.screenShakeEnabled = enabled;
    if (!enabled) {
      this.shakeTimer = 0;
      this.shakeIntensity = 0;
    }
  }

  public setEquippedSkin(skinId: SkinId): void {
    const normalized: CharacterId = normalizeCharacterId(skinId);
    setSelectedCharacter(normalized);
    this.activeSlot = {
      ...this.activeSlot,
      equippedSkin: normalized,
      updatedAt: Date.now(),
    };
    this.mageHealTimer = 7.0;
    const saved = loadProgress();
    if (saved.slots[this.activeSlot.slotId]) {
      saveSlot(this.activeSlot);
    }
    this.emitHud();
  }

  public startNewGameInSlot(slotId: SaveSlotId, modifiers: Modifiers, isNgPlus: boolean): void {
    const selectedSkin = normalizeCharacterId(
      this.activeSlot.equippedSkin || loadProgress().selectedCharacter
    );
    this.mode = 'STORY';
    this.modifiers = { ...modifiers };
    this.isNgPlus = isNgPlus;
    this.activeSlot = {
      ...createFreshSaveSlot(slotId, modifiers, isNgPlus, selectedSkin),
      equippedSkin: selectedSkin,
    };
    this.stats = defaultStats();
    this.endingId = null;
    this.lastCoinsEarned = 0;
    const maxHp = modifiers.glassCrown ? 2 : 5;
    this.player = createPlayer(maxHp, maxHp, 'CRESCENT', 0);
    this.loadStage(1, 1, true);
    this.syncAllyEntity();
    this.saveCurrentSlotProgress();
    this.screen = 'STORY_INTRO';
    this.syncMusicIntensity();
    this.emitHud();
  }

  public loadSaveSlot(slot: SaveSlotData, targetChapter?: number, targetStage?: number): void {
    this.mode = 'STORY';
    this.modifiers = { ...slot.modifiers };
    this.isNgPlus = slot.isNgPlus;
    this.stats = { ...slot.stats };
    this.endingId = null;
    this.lastCoinsEarned = 0;
    const chId = Math.max(1, Math.min(2, targetChapter ?? slot.chapter));
    const stDef = getStageDefinition(chId, targetStage ?? slot.stage);
    this.activeSlot = {
      ...slot,
      chapter: chId,
      stage: stDef.stageId,
      completedStages: { ...slot.completedStages },
      unlockedChapters: [1, 2],
      seenCutscenes: { ...(slot.seenCutscenes ?? {}) },
      allyRemainingSeconds: slot.allyRemainingSeconds ?? 0,
      stats: { ...slot.stats },
      modifiers: { ...slot.modifiers },
    };
    const maxHp = this.modifiers.glassCrown ? 2 : 5;
    const restoredHp = Math.max(1, Math.min(maxHp, slot.hp));
    this.player = createPlayer(restoredHp, maxHp, slot.moonPhase, slot.moonMeter);
    this.loadStage(chId, stDef.stageId, false);
    this.syncAllyEntity();
    this.saveCurrentSlotProgress();
    this.screen = 'STORY_INTRO';
    this.syncMusicIntensity();
    this.emitHud();
  }

  public setStoryChoice(choice: string): void {
    this.activeSlot.storyChoice = choice;
    this.saveCurrentSlotProgress();
    this.emitHud();
  }

  public getStoryChoice(): string | null {
    return this.activeSlot.storyChoice;
  }

  public startEndlessRun(modifiers: Modifiers): void {
    this.mode = 'ENDLESS';
    this.modifiers = { ...modifiers };
    this.isNgPlus = true;
    this.stats = defaultStats();
    this.endingId = null;
    this.lastCoinsEarned = 0;
    this.endlessWave = 1;
    this.endlessWaveKills = 0;
    this.endlessWaveTarget = 10;
    const maxHp = modifiers.glassCrown ? 2 : 5;
    this.player = createPlayer(maxHp, maxHp, 'CRESCENT', 25);

    this.chapterIdx = 4;
    this.stageId = 1;
    this.stageScore = 0;
    const arena = CHAPTERS[4];
    this.terrainBracket = 'HYBRID_ARENA';
    this.platforms = arena.platforms;
    this.activePalette = arena.palette;
    this.activeHazardKind = arena.hazardKind;
    this.activeHazardName = 'Refraction Bolts';
    this.shrine = modifiers.noHeal ? null : { x: 640, y: 380, used: false, pulse: 0 };
    this.resetCombatEntities();
    this.syncAllyEntity();
    this.screen = 'PLAYING';
    soundSynth.unlock();
    this.syncMusicIntensity();
    this.addFloatingText(WORLD_WIDTH / 2, 240, 'ECLIPSE ENDLESS · WAVE 1', '#fcd34d', 1.35);
    this.emitHud();
  }

  public dismissIntroAndPlay(): void {
    if (this.screen === 'STORY_INTRO') {
      soundSynth.unlock();
      this.screen = 'PLAYING';
      this.syncMusicIntensity();
      this.emitHud();
    }
  }

  public togglePause(): void {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      this.syncMusicIntensity();
      this.emitHud();
    } else if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      soundSynth.unlock();
      this.syncMusicIntensity();
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.screen = 'TITLE_MENU';
    this.syncMusicIntensity();
    this.resetCombatEntities();
    this.platforms = CHAPTERS[0].platforms;
    this.player = createPlayer(5, 5, 'CRESCENT', 0);
    this.player.x = 880;
    this.player.y = GROUND_Y;
    this.player.facing = -1;
    this.player.cloak = createCloak(880, GROUND_Y);
    this.emitHud();
  }

  public retryCurrentChapter(): void {
    if (this.mode === 'ENDLESS') {
      this.startEndlessRun(this.modifiers);
      return;
    }
    const maxHp = this.modifiers.glassCrown ? 2 : 5;
    this.player = createPlayer(maxHp, maxHp, this.player.moonPhase, Math.max(20, this.player.moonMeter * 0.5));
    this.lastCoinsEarned = 0;
    this.loadStage(this.chapterIdx + 1, this.stageId, false);
    this.screen = 'PLAYING';
    soundSynth.unlock();
    this.syncMusicIntensity();
    this.emitHud();
  }

  public advanceNextChapter(): void {
    const ch = CHAPTERS[this.chapterIdx];
    let nextChapter = ch.id;
    let nextStage = this.stageId;
    if (this.stageId < ch.stages.length) {
      nextStage = this.stageId + 1;
    } else if (ch.id === 1) {
      nextChapter = 2;
      nextStage = 1;
    } else {
      // Chapters 3-11 remain locked
      this.returnToTitle();
      return;
    }

    if (!this.modifiers.noHeal) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
    }
    this.lastCoinsEarned = 0;
    this.loadStage(nextChapter, nextStage, false);
    this.saveCurrentSlotProgress();
    this.screen = 'STORY_INTRO';
    this.syncMusicIntensity();
    this.emitHud();
  }

  private getCurrentStageDef(): StageDefinition {
    return getStageDefinition(this.chapterIdx + 1, this.stageId);
  }

  private loadStage(chapterId: number, stageId: number, fresh: boolean): void {
    const env = getStageEnvironment(chapterId, stageId);
    const ch = env.chapter;
    const st = env.stage;
    this.chapterIdx = ch.id - 1;
    this.stageId = st.stageId;
    this.terrainBracket = env.terrainBracket;
    this.platforms = env.platforms;
    this.activePalette = env.palette;
    this.activeHazardKind = env.hazardKind;
    this.activeHazardName = env.hazardName;
    this.shrine =
      !this.modifiers.noHeal && ch.shrinePos
        ? { x: ch.shrinePos.x, y: ch.shrinePos.y, used: false, pulse: 0 }
        : null;

    this.minions = [];
    this.stageSummonsUsed = 0;
    this.summonCooldown = 0;
    this.mageHealTimer = 7.0;
    this.resetCombatEntities();
    this.player.x = 220;
    this.player.y = GROUND_Y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.defeated = false;
    this.player.defeatTimer = 0;
    this.player.invulnTimer = 0.6;
    this.player.ultCooldown = 0;
    this.player.ultState = 'NONE';
    this.player.ultTimer = 0;
    this.player.ultTargetId = null;
    this.player.cloak = createCloak(this.player.x, this.player.y);
    this.syncAllyEntity();

    this.stageScore = 0;
    this.chapterKills = 0;
    this.chapterParries = 0;
    this.survivalTimer = st.survivalDuration;
    this.miniBossSpawned = false;
    this.spawnTimer = 0.9;
    this.hazardTimer = st.key === '1-1' ? 7.5 : 5.5;
    this.windIntensity = 0;
    this.windTarget = 0;

    if (fresh) {
      this.comboCount = 0;
      this.comboTimer = 0;
    }

    if (st.objectiveType === 'FINAL_BOSS') {
      this.spawnBosses(st.miniBossKind ?? ['BOSS_ECLIPSE_WARDEN']);
      this.miniBossSpawned = true;
    }
  }

  private resetCombatEntities(): void {
    this.enemies = [];
    this.minions = [];
    this.projectiles = [];
    this.particles = [];
    this.slashArcs = [];
    this.rings = [];
    this.groundShockwaves = [];
    this.hazards = [];
    this.floatingTexts = [];
    this.eclipseBeam = null;
    this.ultSlashLine = null;
    this.ultSmokeAccum = 0;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.windIntensity = 0;
    this.windTarget = 0;
  }

  private saveCurrentSlotProgress(): void {
    if (this.mode !== 'STORY') return;
    this.activeSlot = {
      ...this.activeSlot,
      chapter: this.chapterIdx + 1,
      stage: this.stageId,
      hp: Math.max(1, this.player.hp),
      moonPhase: this.player.moonPhase,
      moonMeter: this.player.moonMeter,
      stats: { ...this.stats },
      modifiers: { ...this.modifiers },
      isNgPlus: this.isNgPlus,
      updatedAt: Date.now(),
    };
    saveSlot(this.activeSlot);
  }

  public update(rawDt: number, input: InputActionState): void {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    if (this.screen === 'TITLE_MENU') {
      this.player.animTime += dt * 4;
      this.updateCloak(dt);
      return;
    }

    if (this.screen !== 'PLAYING') {
      if (this.screen === 'GAME_OVER') {
        this.player.defeatTimer += dt;
        this.updateCloak(dt);
        this.updateEffects(dt);
      }
      return;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.stats.elapsedSeconds += dt;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
      }
    }

    this.updatePlayer(dt, input);
    this.updateAlly(dt);
    this.updateMinions(dt);
    this.updateMagePassive(dt);
    this.updateCloak(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateGroundShockwaves(dt);
    this.updateHazards(dt);
    this.updateEclipseBeam(dt);
    this.updateSpawningAndObjectives(dt);
    this.updateEffects(dt);

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.05) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const ch = this.mode === 'ENDLESS' ? CHAPTERS[4] : CHAPTERS[this.chapterIdx];
    const ratio = this.shakeTimer > 0 ? this.shakeTimer / 0.24 : 0;
    const shakeMag = this.shakeIntensity * ratio;
    const vibX = shakeMag > 0 ? (Math.random() * 2 - 1) * shakeMag * 0.65 : 0;
    const vibY = shakeMag > 0 ? (Math.random() * 2 - 1) * shakeMag * 0.65 : 0;
    const shakeX = vibX + this.shakeDirX * shakeMag * 0.7;
    const shakeY = vibY + this.shakeDirY * shakeMag * 0.7;

    renderGameScene(ctx, {
      time: this.time,
      chapter: ch.id,
      terrainBracket: this.terrainBracket,
      equippedSkin: this.activeSlot.equippedSkin,
      palette: this.mode === 'ENDLESS' ? CHAPTERS[4].palette : this.activePalette,
      platforms: this.platforms,
      shrine: this.shrine,
      player: this.player,
      ally: this.ally,
      minions: this.minions,
      enemies: this.enemies,
      projectiles: this.projectiles,
      particles: this.particles,
      slashArcs: this.slashArcs,
      rings: this.rings,
      groundShockwaves: this.groundShockwaves,
      hazards: this.hazards,
      floatingTexts: this.floatingTexts,
      shakeX,
      shakeY,
      eclipseBeam: this.eclipseBeam
        ? {
            active: this.eclipseBeam.active,
            x: this.eclipseBeam.x,
            width: this.eclipseBeam.width,
            telegraph: this.eclipseBeam.telegraph,
          }
        : null,
      ultSlashLine: this.ultSlashLine,
      windIntensity: this.windIntensity,
      isTitleBackdrop: this.screen === 'TITLE_MENU',
    });
  }

  private updateAlly(dt: number): void {
    if (this.activeSlot.allyRemainingSeconds <= 0) {
      this.ally = null;
      return;
    }

    this.activeSlot.allyRemainingSeconds = Math.max(
      0,
      this.activeSlot.allyRemainingSeconds - dt
    );
    this.allySaveAccum += dt;

    if (this.activeSlot.allyRemainingSeconds <= 0) {
      this.ally = null;
      this.saveCurrentSlotProgress();
      this.addFloatingText(this.player.x, this.player.y - 76, 'PISTOL ALLY DEPARTED', '#94a3b8', 1.0);
      this.emitHud();
      return;
    }

    if (this.allySaveAccum >= 4.0) {
      this.allySaveAccum = 0;
      this.saveCurrentSlotProgress();
    }

    this.syncAllyEntity();
    const ally = this.ally;
    if (!ally) return;

    const p = this.player;
    ally.animTime += dt * 7;
    if (ally.recoilTimer > 0) ally.recoilTimer = Math.max(0, ally.recoilTimer - dt);
    if (ally.fireCooldown > 0) ally.fireCooldown = Math.max(0, ally.fireCooldown - dt);

    const desiredX = Math.max(36, Math.min(WORLD_WIDTH - 36, p.x - p.facing * 54));
    const dxFollow = desiredX - ally.x;
    ally.vx = dxFollow * 6.5;
    ally.x += ally.vx * Math.min(1, dt);
    ally.y += (p.y - ally.y) * Math.min(1, dt * 8.0);

    // Find nearest target enemy
    let target: EnemyEntity | null = null;
    let bestDist = 960;
    for (const e of this.enemies) {
      if (e.aiState === 'TELEPORT_OUT' || e.hp <= 0) continue;
      const d = Math.hypot(e.x - ally.x, e.y - e.height * 0.5 - (ally.y - 34));
      if (d < bestDist) {
        bestDist = d;
        target = e;
      }
    }

    if (target) {
      ally.facing = target.x >= ally.x ? 1 : -1;
      const targetX = target.x;
      const targetY = target.y - target.height * 0.52;

      const isEvadeTrial =
        this.mode === 'STORY' && this.getCurrentStageDef().objectiveType === 'EVADE_SURVIVE';

      if (ally.fireCooldown <= 0 && !isEvadeTrial) {
        ally.fireCooldown = 0.68;
        ally.recoilTimer = 0.14;

        const muzzleX = ally.x + ally.facing * 26;
        const muzzleY = ally.y - 35;
        const ang = Math.atan2(targetY - muzzleY, targetX - muzzleX);
        const speed = 980;
        this.projectiles.push({
          id: this.nextEntityId++,
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          radius: 5.5,
          fromPlayer: true,
          parryable: false,
          damage: 14,
          life: 1.5,
          color: '#7dd3fc',
          trail: [],
          deflectedCount: 0,
        });
        soundSynth.playPistolShot();
        this.spawnSparks(muzzleX, muzzleY, '#bae6fd', 4, 180);
      }
    } else {
      ally.facing = p.facing;
    }
  }

  private updatePlayer(dt: number, input: InputActionState): void {
    const p = this.player;
    if (p.defeated) return;

    p.animTime += dt * 8;
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hitFlashTimer > 0) p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);
    if (p.parryWindowTimer > 0) p.parryWindowTimer = Math.max(0, p.parryWindowTimer - dt);
    if (p.ultCooldown > 0) p.ultCooldown = Math.max(0, p.ultCooldown - dt);
    if (this.summonCooldown > 0) this.summonCooldown = Math.max(0, this.summonCooldown - dt);

    // Default (Melancholic Blade) Iaijutsu Windup (stands still gripping scabbard with mouth smoke puffs)
    if (p.ultState === 'WINDUP') {
      p.vx = 0;
      p.vy = 0;
      p.invulnTimer = Math.max(p.invulnTimer, 0.14);
      this.ultSmokeAccum += dt;
      if (this.ultSmokeAccum >= 0.085) {
        this.ultSmokeAccum = 0;
        this.spawnMouthSmoke(p.x + p.facing * 8, p.y - 45, p.facing);
      }
      p.ultTimer -= dt;
      if (p.ultTimer <= 0) {
        this.executeRoninUlt();
      }
      for (let i = p.bladeTrail.length - 1; i >= 0; i--) {
        p.bladeTrail[i].alpha -= dt * 7.5;
        if (p.bladeTrail[i].alpha <= 0) p.bladeTrail.splice(i, 1);
      }
      for (let i = p.afterimages.length - 1; i >= 0; i--) {
        p.afterimages[i].alpha -= dt * 5.2;
        if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
      }
      return;
    }

    if (p.ultState === 'EXECUTE') {
      p.ultTimer -= dt;
      if (p.ultTimer <= 0) {
        p.ultState = 'NONE';
      }
    }

    // Phase Cycle anytime
    if (input.phasePressed) {
      const order: MoonPhase[] = ['CRESCENT', 'HALF', 'FULL'];
      const next = order[(order.indexOf(p.moonPhase) + 1) % order.length];
      p.moonPhase = next;
      const cfg = MOON_PHASE_CONFIG[next];
      soundSynth.playPhaseSwitch(next);
      this.spawnSparks(p.x, p.y - 34, cfg.color, 8, 220);
      this.addFloatingText(p.x, p.y - 72, cfg.name, cfg.color, 0.95);
      this.emitHud();
    }

    if (input.burstPressed) {
      const charId = this.activeSlot.equippedSkin;
      if (charId === 'Porcelain Mask') {
        // Character 1 (Default — Melancholic Blade): 3s-cooldown Iaijutsu Execution
        if (p.ultCooldown <= 0 && p.ultState === 'NONE') {
          p.ultCooldown = 3.0;
          p.ultState = 'WINDUP';
          p.ultTimer = 0.42;
          p.dashTimer = 0;
          p.vx = 0;
          p.vy = 0;
          p.invulnTimer = Math.max(p.invulnTimer, 0.56);
          this.ultSmokeAccum = 0;
          soundSynth.playTelegraph();
          soundSynth.playExecutionRiser(0.42);
          this.spawnMouthSmoke(p.x + p.facing * 8, p.y - 45, p.facing);
          this.addFloatingText(p.x, p.y - 78, 'IAIJUTSU...', '#7dd3fc', 1.0);
          this.emitHud();
          return;
        }
      } else if (charId === 'Ronin Straw Hat') {
        // Character 2 (Straw Hat / Topi Sawah — Field Tempest): 20s-cooldown Wide AoE Shockwave
        if (p.ultCooldown <= 0) {
          this.executeFieldTempestAoE();
        }
      } else if (charId === 'Violet Skull Mage') {
        // Character 3 (Violet Skull Mage): Low-damage Fireball Projectile
        if (p.ultCooldown <= 0) {
          this.castMageFireball();
        }
      }
    }

    if (input.summonPressed && this.activeSlot.equippedSkin === 'Violet Skull Mage') {
      this.summonMageMinion();
    }

    if (p.grounded) {
      p.coyoteTimer = 0.11;
      p.jumpsRemaining = 2;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (input.jumpPressed) {
      p.jumpBufferTimer = 0.12;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    if (input.dashPressed && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      const dir = input.left ? -1 : input.right ? 1 : p.facing;
      p.facing = dir;
      p.dashTimer = 0.15;
      p.dashCooldown = 0.44;
      p.invulnTimer = Math.max(p.invulnTimer, 0.18);
      p.vx = dir * DASH_SPEED;
      p.vy = 0;
      p.squashX = 1.3;
      p.squashY = 0.76;
      soundSynth.playDash();
      this.spawnSparks(p.x, p.y - 26, MOON_PHASE_CONFIG[p.moonPhase].color, 10, 260);
    }

    const phaseCfg = MOON_PHASE_CONFIG[p.moonPhase];
    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      this.afterimageAccum += dt;
      if (this.afterimageAccum >= 0.022) {
        this.afterimageAccum = 0;
        p.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          alpha: 0.92,
          phase: p.moonPhase,
          poseTime: p.animTime,
          airborne: !p.grounded,
        });
      }
    } else {
      let moveDir = 0;
      if (input.left) moveDir -= 1;
      if (input.right) moveDir += 1;

      if (moveDir !== 0) {
        p.facing = moveDir as 1 | -1;
      }

      const targetVx = moveDir * BASE_MOVE_SPEED * phaseCfg.speedMult + this.windIntensity * 115;
      const accel = p.grounded ? 2650 : 1900;
      if (p.vx < targetVx) {
        p.vx = Math.min(targetVx, p.vx + accel * dt);
      } else if (p.vx > targetVx) {
        p.vx = Math.max(targetVx, p.vx - accel * dt);
      }
    }

    if (p.jumpBufferTimer > 0) {
      if (p.coyoteTimer > 0) {
        p.vy = JUMP_VELOCITY;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.jumpsRemaining = 1;
        p.squashX = 0.76;
        p.squashY = 1.25;
        soundSynth.playJump();
        this.spawnParticles(p.x, p.y, '#94a3b8', 6, 95);
      } else if (p.jumpsRemaining > 0) {
        p.vy = JUMP_VELOCITY * 0.92;
        p.jumpsRemaining -= 1;
        p.jumpBufferTimer = 0;
        p.squashX = 0.8;
        p.squashY = 1.22;
        soundSynth.playJump();
        this.rings.push({
          x: p.x,
          y: p.y - 4,
          radius: 6,
          maxRadius: 38,
          life: 0.22,
          maxLife: 0.22,
          color: phaseCfg.color,
          lineWidth: 2.2,
        });
      }
    }

    if (!input.jumpHeld && p.vy < -240 && p.dashTimer <= 0) {
      p.vy += GRAVITY * 1.45 * dt;
    }

    if (p.dashTimer <= 0) {
      p.vy = Math.min(1150, p.vy + GRAVITY * dt);
    }

    const prevY = p.y;
    const prevVy = p.vy;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(24, Math.min(WORLD_WIDTH - 24, p.x));

    let landed = false;
    if (p.vy >= 0 && !input.down) {
      for (const plat of this.platforms) {
        if (p.x + 10 >= plat.x && p.x - 10 <= plat.x + plat.w && prevY <= plat.y + 4 && p.y >= plat.y) {
          p.y = plat.y;
          if (!p.grounded && prevVy > 260) {
            p.squashX = 1.24;
            p.squashY = 0.78;
            if (prevVy > 580) {
              this.spawnGroundImpact(p.x, p.y, phaseCfg.color, false, 0);
            }
          }
          p.vy = 0;
          landed = true;
          break;
        }
      }
    }

    if (p.y >= GROUND_Y) {
      p.y = GROUND_Y;
      if (!p.grounded && prevVy > 260) {
        p.squashX = 1.26;
        p.squashY = 0.76;
        if (prevVy > 580) {
          this.spawnGroundImpact(p.x, GROUND_Y, phaseCfg.color, false, 0);
        }
      }
      p.vy = 0;
      landed = true;
    }
    p.grounded = landed;

    if (this.shrine && !this.shrine.used) {
      const dist = Math.hypot(p.x - this.shrine.x, p.y - this.shrine.y);
      if (dist < 46 && p.hp < p.maxHp) {
        this.shrine.used = true;
        p.hp = Math.min(p.maxHp, p.hp + 2);
        soundSynth.playHeal();
        this.spawnParticles(this.shrine.x, this.shrine.y - 50, '#7dd3fc', 20, 180, true);
        this.addFloatingText(p.x, p.y - 78, '+2 HP · MOON SHRINE', '#7dd3fc', 1.15);
        this.emitHud();
      }
    }

    if (input.slashPressed && p.attackCooldown <= 0) {
      this.performPlayerSlash();
    }

    // Record blade motion trail during slash
    if (p.attackTimer > 0) {
      const prog = 1 - p.attackTimer / Math.max(0.01, p.attackDuration);
      const swing = -1.25 + prog * 2.6;
      const ang = p.facing === 1 ? swing : Math.PI - swing;
      const bladeLen = p.moonPhase === 'HALF' ? 54 : p.moonPhase === 'FULL' ? 50 : 42;
      p.bladeTrail.push({
        x: p.x + Math.cos(ang) * bladeLen,
        y: p.y - 46 + Math.sin(ang) * bladeLen,
        alpha: 1,
        color: phaseCfg.color,
      });
      if (p.bladeTrail.length > 10) p.bladeTrail.shift();
    }

    for (let i = p.bladeTrail.length - 1; i >= 0; i--) {
      p.bladeTrail[i].alpha -= dt * 7.5;
      if (p.bladeTrail[i].alpha <= 0) p.bladeTrail.splice(i, 1);
    }

    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 5.2;
      if (p.afterimages[i].alpha <= 0) {
        p.afterimages.splice(i, 1);
      }
    }
  }

  private performPlayerSlash(): void {
    const p = this.player;
    const cfg = MOON_PHASE_CONFIG[p.moonPhase];
    const dmgMult = this.modifiers.glassCrown ? 1.5 : 1.0;

    p.attackDuration = cfg.duration;
    p.attackTimer = cfg.duration;
    p.attackCooldown = cfg.cooldown;
    p.parryWindowTimer = 0.2;
    p.attackCombo = (p.attackCombo + 1) % 2;

    soundSynth.playSlash(p.moonPhase);

    const originX = p.x + p.facing * 14;
    const originY = p.y - 34;

    this.slashArcs.push({
      x: originX,
      y: originY,
      facing: p.facing,
      phase: p.moonPhase,
      life: cfg.duration + 0.05,
      maxLife: cfg.duration + 0.05,
      radius: cfg.range,
      angleOffset: p.attackCombo === 0 ? -0.15 : 0.15,
    });

    // Full Moon cleave sends a ground impact shockwave if grounded
    if (p.moonPhase === 'FULL' && p.grounded) {
      this.groundShockwaves.push({
        x: p.x + p.facing * 44,
        y: GROUND_Y,
        dir: p.facing,
        speed: 440,
        width: 54,
        height: 24,
        life: 0.36,
        maxLife: 0.36,
        color: cfg.color,
        fromEnemy: false,
        damage: 16,
      });
    }

    this.checkParryProjectiles(originX, originY, cfg.range + 22);

    let hitAny = false;
    let heavyHit = p.moonPhase === 'FULL';
    for (const enemy of this.enemies) {
      if (enemy.aiState === 'TELEPORT_OUT') continue;
      const ex = enemy.x;
      const ey = enemy.y - enemy.height * 0.5;
      const dx = ex - p.x;
      const dy = ey - (p.y - 32);
      const dist = Math.hypot(dx, dy);

      const inFront = dx * p.facing >= -24;
      const reach = cfg.range + enemy.width * 0.5;
      if (dist <= reach && (inFront || dist < 44)) {
        hitAny = true;
        this.damageEnemy(
          enemy,
          cfg.damage * dmgMult,
          cfg.knockback,
          cfg.poiseDamage,
          p.facing,
          p.moonPhase === 'FULL',
          p.x
        );
      }
    }

    if (hitAny) {
      p.moonMeter = Math.min(100, p.moonMeter + 6);
      // 2-4 frames hitstop + directional shake
      if (heavyHit) {
        this.triggerHitstop(0.064, 9, p.facing, 0.25);
      } else {
        this.triggerHitstop(0.036, 4.5, p.facing, 0);
      }
    }
  }

  private checkParryProjectiles(ox: number, oy: number, radius: number): boolean {
    let parried = false;
    for (const proj of this.projectiles) {
      if (proj.fromPlayer || !proj.parryable) continue;
      const d = Math.hypot(proj.x - ox, proj.y - oy);
      if (d <= radius + proj.radius + 16) {
        this.deflectProjectile(proj);
        parried = true;
      }
    }
    return parried;
  }

  private deflectProjectile(proj: ProjectileEntity): void {
    const p = this.player;
    proj.fromPlayer = true;
    proj.parryable = false;
    proj.delayedTimer = 0;
    proj.deflectedCount += 1;
    proj.damage = Math.max(52, proj.damage * 2.8);
    proj.color = '#fde047';
    proj.life = 2.5;

    let target: EnemyEntity | null = null;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      if (e.aiState === 'TELEPORT_OUT') continue;
      const d = Math.hypot(e.x - proj.x, e.y - e.height * 0.5 - proj.y);
      if (d < bestDist) {
        bestDist = d;
        target = e;
      }
    }

    const speed = 820;
    if (target) {
      const tx = target.x;
      const ty = target.y - target.height * 0.5;
      const ang = Math.atan2(ty - proj.y, tx - proj.x);
      proj.vx = Math.cos(ang) * speed;
      proj.vy = Math.sin(ang) * speed;
    } else {
      proj.vx = p.facing * speed;
      proj.vy = 0;
    }

    p.moonMeter = Math.min(100, p.moonMeter + 30);
    p.invulnTimer = Math.max(p.invulnTimer, 0.26);
    this.stats.parries += 1;
    this.chapterParries += 1;
    this.stats.score += 200;
    this.stageScore += 200;
    this.comboCount += 1;
    this.comboTimer = 4.0;
    this.stats.highestCombo = Math.max(this.stats.highestCombo, this.comboCount);

    soundSynth.playParry();
    this.triggerHitstop(0.072, 10, p.facing, -0.3);
    this.rings.push({
      x: proj.x,
      y: proj.y,
      radius: 8,
      maxRadius: 105,
      life: 0.3,
      maxLife: 0.3,
      color: '#fde047',
      lineWidth: 4,
    });
    // Crisp directional spark burst on parry!
    this.spawnSparks(proj.x, proj.y, '#fef08a', 22, 460);
    this.addFloatingText(proj.x, proj.y - 24, 'PARRY! +30%', '#fde047', 1.28);
    this.emitHud();
  }

  private triggerMoonBurst(): void {
    const p = this.player;
    const fullCharge = p.moonMeter >= 95;
    p.moonMeter = fullCharge ? 0 : p.moonMeter - 50;
    this.stats.moonBurstsUsed += 1;

    soundSynth.playMoonBurst();
    this.triggerHitstop(0.075, 13, 0, -0.6);

    const radius = fullCharge ? 320 : 240;
    const dmg = (fullCharge ? 78 : 50) * (this.modifiers.glassCrown ? 1.4 : 1.0);
    const cfg = MOON_PHASE_CONFIG[p.moonPhase];

    this.rings.push({
      x: p.x,
      y: p.y - 32,
      radius: 16,
      maxRadius: radius,
      life: 0.38,
      maxLife: 0.38,
      color: cfg.color,
      lineWidth: 5.5,
    });
    this.slashArcs.push({
      x: p.x,
      y: p.y - 32,
      facing: p.facing,
      phase: p.moonPhase,
      life: 0.3,
      maxLife: 0.3,
      radius: radius * 0.76,
      angleOffset: 0,
      isBurst: true,
    });
    this.spawnSparks(p.x, p.y - 32, cfg.color, 26, 420);
    this.spawnGroundImpact(p.x, GROUND_Y, cfg.color, false, 0);

    if (fullCharge && !this.modifiers.noHeal && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + 1);
      this.addFloatingText(p.x, p.y - 84, 'LUNAR ECLIPSE · +1 HP', '#fde68a', 1.25);
    } else {
      this.addFloatingText(p.x, p.y - 84, 'MOON BURST!', cfg.color, 1.2);
    }

    for (const proj of this.projectiles) {
      if (!proj.fromPlayer && proj.parryable) {
        const d = Math.hypot(proj.x - p.x, proj.y - (p.y - 32));
        if (d <= radius) {
          this.deflectProjectile(proj);
        }
      }
    }

    for (const enemy of this.enemies) {
      const d = Math.hypot(enemy.x - p.x, enemy.y - enemy.height * 0.5 - (p.y - 32));
      if (d <= radius + enemy.width * 0.4) {
        const dir = enemy.x >= p.x ? 1 : -1;
        this.damageEnemy(enemy, dmg, 500, 80, dir, true, p.x);
      }
    }
    this.emitHud();
  }

  private updateCloak(dt: number): void {
    const p = this.player;
    if (p.cloak.length === 0) return;

    const anchorX = p.x - p.facing * 4;
    const anchorY = p.defeated ? p.y - 16 : p.y - 44;
    p.cloak[0].x = anchorX;
    p.cloak[0].y = anchorY;
    p.cloak[0].vx = 0;
    p.cloak[0].vy = 0;

    const segLen = 6.8;
    const stiffness = 240;
    const damping = 0.82;
    const windForce = -p.facing * 120 + this.windIntensity * 420 + Math.sin(this.time * 3.4) * 55;

    for (let i = 1; i < p.cloak.length; i++) {
      const prev = p.cloak[i - 1];
      const curr = p.cloak[i];

      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const stretch = dist - segLen;
      const nx = dx / dist;
      const ny = dy / dist;

      // Spring pull toward previous node + gravity + wind
      curr.vx = (curr.vx + (-nx * stretch * stiffness + windForce) * dt) * damping;
      curr.vy = (curr.vy + (-ny * stretch * stiffness + 520) * dt) * damping;

      curr.x += curr.vx * dt;
      curr.y += curr.vy * dt;

      // Hard distance constraint pass for stability during fast dashes
      const dx2 = curr.x - prev.x;
      const dy2 = curr.y - prev.y;
      const d2 = Math.hypot(dx2, dy2) || 0.001;
      if (d2 > segLen * 1.15) {
        curr.x = prev.x + (dx2 / d2) * segLen * 1.15;
        curr.y = prev.y + (dy2 / d2) * segLen * 1.15;
      }
      if (curr.y > GROUND_Y - 2) curr.y = GROUND_Y - 2;
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    dmg: number,
    knockback: number,
    poiseDmg: number,
    dir: 1 | -1,
    breakArmor: boolean,
    attackerX: number
  ): void {
    let finalDmg = dmg;
    const hitFromFront = (attackerX - enemy.x) * enemy.facing > 0;

    // Warden Knight front shield blocks frontal non-Full-Moon attacks and punishes mashing!
    if (enemy.kind === 'WARDEN_KNIGHT' && enemy.poise > 0 && enemy.armorBrokenTimer <= 0 && hitFromFront && !breakArmor) {
      enemy.poise -= poiseDmg * 0.45;
      finalDmg = dmg * 0.2;
      soundSynth.playParry();
      this.spawnSparks(enemy.x + enemy.facing * 20, enemy.y - 36, '#cbd5e1', 12, 320);
      this.addFloatingText(enemy.x, enemy.y - enemy.height - 10, 'SHIELDED!', '#94a3b8', 0.92);
      // Slight recoil on player for careless frontal spam
      if (Math.abs(attackerX - enemy.x) < 110) {
        this.player.vx = -dir * 220;
      }
    } else if (
      (enemy.kind === 'BRUTE' || enemy.kind === 'BOSS_TWIN_BRUTE' || enemy.kind === 'WARDEN_KNIGHT') &&
      enemy.poise > 0 &&
      enemy.armorBrokenTimer <= 0
    ) {
      enemy.poise -= poiseDmg;
      if (enemy.poise <= 0 || breakArmor) {
        enemy.armorBrokenTimer = 3.4;
        enemy.poise = 0;
        enemy.aiState = 'RECOVER';
        enemy.stateTimer = 0.8;
        this.addFloatingText(enemy.x, enemy.y - enemy.height - 18, 'GUARD BROKEN!', '#fcd34d', 1.15);
        this.spawnSparks(enemy.x, enemy.y - 40, '#fcd34d', 16, 360);
        this.triggerHitstop(0.075, 10, dir, 0);
        soundSynth.playHit(true);
      } else {
        finalDmg *= 0.6;
        soundSynth.playHit(false);
      }
    } else {
      soundSynth.playHit(breakArmor);
    }

    enemy.hp -= finalDmg;
    enemy.hitFlashTimer = 0.11;

    const kbResist = enemy.isBoss ? 0.18 : enemy.kind === 'BRUTE' || enemy.kind === 'WARDEN_KNIGHT' ? 0.35 : 1.0;
    enemy.vx += dir * knockback * kbResist;
    if (!enemy.isBoss && enemy.kind !== 'WISP' && enemy.kind !== 'HEXER' && enemy.kind !== 'MIRROR_SPECTER') {
      enemy.vy = Math.min(enemy.vy, -130 * kbResist);
    }

    this.comboCount += 1;
    this.comboTimer = 3.5;
    this.stats.highestCombo = Math.max(this.stats.highestCombo, this.comboCount);
    const dmgScore = Math.round(finalDmg * (1 + Math.min(2, this.comboCount * 0.05)));
    this.stats.score += dmgScore;
    this.stageScore += dmgScore;

    this.spawnSparks(enemy.x, enemy.y - enemy.height * 0.5, MOON_PHASE_CONFIG[this.player.moonPhase].color, 7, 260);
    this.addFloatingText(
      enemy.x + (Math.random() * 18 - 9),
      enemy.y - enemy.height - 8,
      `${Math.round(finalDmg)}`,
      breakArmor ? '#fcd34d' : '#f8fafc',
      breakArmor ? 1.12 : 0.92
    );

    if (enemy.hp <= 0) {
      this.onEnemyKilled(enemy, dir);
    }
  }

  private onEnemyKilled(enemy: EnemyEntity, dir: 1 | -1): void {
    this.stats.kills += 1;
    this.chapterKills += 1;
    this.endlessWaveKills += 1;

    const scoreBonus = enemy.isBoss ? 1400 : 140;
    const modMult =
      (this.modifiers.glassCrown ? 1.5 : 1) *
      (this.modifiers.fasterHex ? 1.35 : 1) *
      (this.modifiers.noHeal ? 1.4 : 1);
    const earnedPts = Math.round(scoreBonus * modMult);
    this.stats.score += earnedPts;
    this.stageScore += earnedPts;

    // Kind-specific death burst color & shard reaction
    const deathColor =
      enemy.kind === 'WISP'
        ? '#7dd3fc'
        : enemy.kind === 'HEXER'
          ? '#f43f5e'
          : enemy.kind === 'MIRROR_SPECTER'
            ? '#a5f3fc'
            : enemy.kind === 'LANCER'
              ? '#38bdf8'
              : enemy.kind === 'WARDEN_KNIGHT' || enemy.kind === 'BRUTE'
                ? '#fda4af'
                : enemy.isBoss
                  ? '#fbbf24'
                  : '#e2e8f0';

    this.spawnSparks(enemy.x, enemy.y - enemy.height * 0.5, deathColor, enemy.isBoss ? 36 : 16, 400);
    this.spawnParticles(enemy.x, enemy.y - enemy.height * 0.5, deathColor, enemy.isBoss ? 26 : 12, 240, true);

    const shardCount = enemy.isBoss ? 12 : enemy.kind === 'WARDEN_KNIGHT' || enemy.kind === 'MIRROR_SPECTER' || enemy.kind === 'BRUTE' ? 6 : 3;
    for (let i = 0; i < shardCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 200;
      this.particles.push({
        x: enemy.x,
        y: enemy.y - enemy.height * 0.55,
        vx: Math.cos(a) * spd + dir * 60,
        vy: Math.sin(a) * spd - 90,
        size: enemy.isBoss ? 5 : 3.5,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
        color: deathColor,
        gravity: 480,
        isShard: true,
        rot: Math.random() * 6.28,
        vRot: (Math.random() - 0.5) * 16,
      });
    }

    this.rings.push({
      x: enemy.x,
      y: enemy.y - enemy.height * 0.5,
      radius: 10,
      maxRadius: enemy.isBoss ? 175 : 72,
      life: 0.34,
      maxLife: 0.34,
      color: deathColor,
      lineWidth: 3.2,
    });
    if (enemy.isBoss) {
      this.triggerHitstop(0.095, 14, dir, -0.3);
      this.spawnGroundImpact(enemy.x, GROUND_Y, '#fde047', false, 0);
    }

    if (enemy.kind === 'BOSS_ECLIPSE_WARDEN') {
      this.eclipseBeam = null;
    }

    const idx = this.enemies.indexOf(enemy);
    if (idx !== -1) this.enemies.splice(idx, 1);

    if (this.mode === 'STORY') {
      const st = this.getCurrentStageDef();
      if (st.objectiveType === 'EVADE_SURVIVE') {
        this.survivalTimer = Math.min(st.survivalDuration + 15, this.survivalTimer + 5);
        this.addFloatingText(enemy.x, enemy.y - enemy.height - 20, 'NO-KILL TRIAL · +5s', '#fb7185', 1.15);
      } else if (st.objectiveType === 'FINAL_BOSS') {
        if (!this.enemies.some((e) => e.isBoss)) {
          this.completeStoryRun();
        }
      }
    }
  }

  private damagePlayer(dmg: number, sourceX: number): void {
    const p = this.player;
    if (p.invulnTimer > 0 || p.defeated) return;

    const dir: 1 | -1 = p.x >= sourceX ? 1 : -1;
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.95;
    p.hitFlashTimer = 0.24;
    p.vx = dir * 320;
    p.vy = -270;
    this.comboCount = 0;

    soundSynth.playPlayerHurt();
    this.triggerHitstop(0.06, 12, dir, -0.2);
    this.spawnSparks(p.x, p.y - 34, '#fb7185', 16, 360);
    this.addFloatingText(p.x, p.y - 72, `-${dmg} HP`, '#fb7185', 1.2);

    if (p.hp <= 0) {
      p.defeated = true;
      p.defeatTimer = 0;
      this.stats.deaths += 1;

      // Dramatic Death / Defeat Burst with shattering mask shards
      this.triggerHitstop(0.11, 16, 0, 0.5);
      this.spawnSparks(p.x, p.y - 42, '#fecdd3', 28, 440);
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 140 + Math.random() * 220;
        this.particles.push({
          x: p.x,
          y: p.y - 52,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 110,
          size: 4 + Math.random() * 3,
          life: 0.9,
          maxLife: 0.9,
          color: '#f1f5f9',
          gravity: 540,
          isShard: true,
          rot: Math.random() * 6.28,
          vRot: (Math.random() - 0.5) * 14,
        });
      }
      this.rings.push({
        x: p.x,
        y: p.y - 34,
        radius: 12,
        maxRadius: 160,
        life: 0.45,
        maxLife: 0.45,
        color: '#fb7185',
        lineWidth: 4,
      });

      if (this.mode === 'ENDLESS') {
        recordEndlessScore(this.stats.score, this.endlessWave);
      } else {
        this.saveCurrentSlotProgress();
      }
      this.screen = 'GAME_OVER';
      this.syncMusicIntensity();
    }
    this.emitHud();
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const stageSpeed = this.mode === 'STORY' ? (this.getCurrentStageDef().enemySpeedScale ?? 1.0) : 1.0;
    const speedScale = (this.modifiers.fasterHex ? 1.32 : 1.0) * stageSpeed;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.animTime += dt * 7;
      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      if (e.cooldownTimer > 0) e.cooldownTimer = Math.max(0, e.cooldownTimer - dt);
      if (e.armorBrokenTimer > 0) {
        e.armorBrokenTimer = Math.max(0, e.armorBrokenTimer - dt);
        if (e.armorBrokenTimer === 0) e.poise = e.maxPoise;
      }

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy);
      if (e.aiState === 'CHASE' || e.aiState === 'PATROL') {
        e.facing = dx >= 0 ? 1 : -1;
      }

      if (e.aiState === 'RECOVER') {
        e.vx *= 0.86;
        if (!e.isBoss && e.kind !== 'WISP' && e.kind !== 'HEXER' && e.kind !== 'MIRROR_SPECTER') {
          e.vy = Math.min(1000, e.vy + GRAVITY * dt);
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.y >= GROUND_Y) {
          e.y = GROUND_Y;
          e.vy = 0;
        }
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.aiState = 'CHASE';
        }
        continue;
      }

      switch (e.kind) {
        case 'WISP': {
          const targetY = p.y - 34 + Math.sin(this.time * 4 + e.hoverOffset) * 26;
          if (e.aiState === 'CHASE') {
            const ang = Math.atan2(targetY - e.y, dx);
            e.vx += (Math.cos(ang) * 225 * speedScale - e.vx) * Math.min(1, dt * 4.5);
            e.vy += (Math.sin(ang) * 225 * speedScale - e.vy) * Math.min(1, dt * 4.5);
            if (dist < 210 && e.cooldownTimer <= 0) {
              e.aiState = 'WINDUP';
              e.stateTimer = 0.38 / speedScale;
              e.vx *= 0.2;
              e.vy *= 0.2;
              soundSynth.playTelegraph();
            }
          } else if (e.aiState === 'WINDUP') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              const ang = Math.atan2(p.y - 30 - e.y, dx);
              e.vx = Math.cos(ang) * 540 * speedScale;
              e.vy = Math.sin(ang) * 540 * speedScale;
              e.aiState = 'ATTACK';
              e.stateTimer = 0.34;
            }
          } else if (e.aiState === 'ATTACK') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.aiState = 'RECOVER';
              e.stateTimer = 0.38;
              e.cooldownTimer = 1.2 / speedScale;
            }
          }
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.y = Math.max(90, Math.min(GROUND_Y - 12, e.y));
          break;
        }

        case 'LANCER': {
          e.vy = Math.min(1000, e.vy + GRAVITY * dt);
          if (e.aiState === 'CHASE') {
            const desired = 195;
            const moveDir = Math.abs(dx) < desired - 25 ? -e.facing : Math.abs(dx) > desired + 35 ? e.facing : 0;
            e.vx += (moveDir * 190 * speedScale - e.vx) * Math.min(1, dt * 6);
            if (Math.abs(dx) < 280 && Math.abs(dy) < 75 && e.cooldownTimer <= 0) {
              e.aiState = 'WINDUP';
              e.stateTimer = 0.5 / speedScale;
              e.vx = 0;
              soundSynth.playTelegraph();
            }
          } else if (e.aiState === 'WINDUP') {
            e.vx *= 0.8;
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.aiState = 'ATTACK';
              e.stateTimer = 0.24;
              e.vx = e.facing * 720 * speedScale;
              soundSynth.playDash();
              this.spawnSparks(e.x, e.y - 32, '#38bdf8', 10, 260);
            }
          } else if (e.aiState === 'ATTACK') {
            e.stateTimer -= dt;
            if (Math.abs(p.x - e.x) < 48 && Math.abs(p.y - e.y) < 48) {
              this.damagePlayer(1, e.x);
            }
            if (e.stateTimer <= 0) {
              e.aiState = 'RECOVER';
              e.stateTimer = 0.58;
              e.cooldownTimer = 1.35 / speedScale;
            }
          }
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (e.y >= GROUND_Y) {
            e.y = GROUND_Y;
            e.vy = 0;
          }
          break;
        }

        case 'WARDEN_KNIGHT': {
          e.vy = Math.min(1000, e.vy + GRAVITY * dt);
          if (e.aiState === 'CHASE') {
            e.vx += (e.facing * 105 * speedScale - e.vx) * Math.min(1, dt * 5);
            if (Math.abs(dx) < 115 && Math.abs(dy) < 75 && e.cooldownTimer <= 0) {
              e.aiState = 'WINDUP';
              e.stateTimer = 0.58 / speedScale;
              e.vx = 0;
              soundSynth.playTelegraph();
            }
          } else if (e.aiState === 'WINDUP') {
            e.vx *= 0.85;
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.aiState = 'ATTACK';
              e.stateTimer = 0.28;
              e.vx = e.facing * 260 * speedScale;
              soundSynth.playHit(true);
              this.fireEnemyOrb(e.x + e.facing * 26, e.y - 38, p.x, p.y - 32, 370 * speedScale, '#cbd5e1');
            }
          } else if (e.aiState === 'ATTACK') {
            e.vx *= 0.88;
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.aiState = 'RECOVER';
              e.stateTimer = 0.6;
              e.cooldownTimer = 1.45 / speedScale;
            }
          }
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (e.y >= GROUND_Y) {
            e.y = GROUND_Y;
            e.vy = 0;
          }
          break;
        }

        case 'MIRROR_SPECTER': {
          const hoverY = Math.max(130, Math.min(GROUND_Y - 90, p.y - 95 + Math.sin(this.time * 2.5 + e.hoverOffset) * 30));
          if (e.aiState === 'CHASE') {
            e.vx += ((dx > 0 ? 110 : -110) * speedScale - e.vx) * Math.min(1, dt * 3);
            e.vy += ((hoverY - e.y) * 2.2 - e.vy) * Math.min(1, dt * 3);
            if (e.cooldownTimer <= 0) {
              e.aiState = 'TELEPORT_OUT';
              e.stateTimer = 0.24;
              this.spawnSparks(e.x, e.y - 36, '#67e8f9', 10, 220);
            }
          } else if (e.aiState === 'TELEPORT_OUT') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.x = Math.max(90, Math.min(WORLD_WIDTH - 90, p.x + (p.x > WORLD_WIDTH * 0.5 ? -260 : 260)));
              e.y = Math.max(150, Math.min(GROUND_Y - 85, p.y - 80));
              e.facing = p.x >= e.x ? 1 : -1;
              e.aiState = 'TELEPORT_IN';
              e.stateTimer = 0.24;
              soundSynth.playTelegraph();
            }
          } else if (e.aiState === 'TELEPORT_IN') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.aiState = 'WINDUP';
              e.stateTimer = 0.42 / speedScale;
            }
          } else if (e.aiState === 'WINDUP') {
            e.vx *= 0.85;
            e.vy *= 0.85;
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              // Fires 2 delayed shimmering rings!
              this.spawnDelayedRing(e.x - 24, e.y - 44, 410 * speedScale, 0.62 / speedScale);
              this.spawnDelayedRing(e.x + 24, e.y - 44, 410 * speedScale, 0.82 / speedScale);
              e.aiState = 'RECOVER';
              e.stateTimer = 0.45;
              e.cooldownTimer = 2.15 / speedScale;
            }
          }
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          break;
        }

        case 'BRUTE':
        case 'BOSS_TWIN_BRUTE': {
          const isTwin = e.kind === 'BOSS_TWIN_BRUTE';
          const walkSpeed = (isTwin ? 132 : 102) * speedScale;
          e.vy = Math.min(1000, e.vy + GRAVITY * dt);

          if (e.aiState === 'CHASE') {
            e.vx += (e.facing * walkSpeed - e.vx) * Math.min(1, dt * 5);
            if (Math.abs(dx) < 105 && Math.abs(dy) < 75 && e.cooldownTimer <= 0) {
              e.aiState = 'WINDUP';
              e.stateTimer = (isTwin ? 0.5 : 0.62) / speedScale;
              e.vx = 0;
              soundSynth.playTelegraph();
            }
          } else if (e.aiState === 'WINDUP') {
            e.vx *= 0.85;
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.aiState = 'ATTACK';
              e.stateTimer = 0.28;
              e.vx = e.facing * 180;
              soundSynth.playHit(true);
              this.triggerHitstop(0, 7, e.facing, 0.5);
              this.spawnGroundImpact(e.x + e.facing * 26, GROUND_Y, '#f43f5e', true, isTwin ? 320 : 250);
              if (Math.hypot(p.x - (e.x + e.facing * 26), p.y - e.y) < (isTwin ? 105 : 82)) {
                this.damagePlayer(isTwin ? 2 : 1, e.x);
              }
            }
          } else if (e.aiState === 'ATTACK') {
            e.vx *= 0.88;
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.aiState = 'RECOVER';
              e.stateTimer = isTwin ? 0.5 : 0.62;
              e.cooldownTimer = (isTwin ? 1.05 : 1.4) / speedScale;
            }
          }

          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (e.y >= GROUND_Y) {
            e.y = GROUND_Y;
            e.vy = 0;
          }
          break;
        }

        case 'HEXER': {
          const desiredDist = 315;
          const hoverY = Math.max(150, Math.min(GROUND_Y - 80, p.y - 75 + Math.sin(this.time * 2 + e.hoverOffset) * 35));
          if (e.aiState === 'CHASE') {
            const moveDir = Math.abs(dx) < desiredDist - 40 ? -e.facing : Math.abs(dx) > desiredDist + 60 ? e.facing : 0;
            e.vx += (moveDir * 155 * speedScale - e.vx) * Math.min(1, dt * 4);
            e.vy += ((hoverY - e.y) * 2.5 - e.vy) * Math.min(1, dt * 4);
            if (e.cooldownTimer <= 0) {
              e.aiState = 'WINDUP';
              e.stateTimer = 0.6 / speedScale;
              e.vx *= 0.3;
              soundSynth.playTelegraph();
            }
          } else if (e.aiState === 'WINDUP') {
            e.vx *= 0.9;
            e.vy *= 0.9;
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              this.fireEnemyOrb(e.x + e.facing * 18, e.y - 36, p.x, p.y - 32, 360 * speedScale, '#fb7185');
              e.aiState = 'RECOVER';
              e.stateTimer = 0.35;
              e.cooldownTimer = (this.chapterIdx >= 4 ? 1.7 : 2.15) / speedScale;
            }
          }
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          break;
        }

        case 'SHADE':
        case 'BOSS_TWIN_SHADE': {
          const isTwin = e.kind === 'BOSS_TWIN_SHADE';
          e.vy = Math.min(1000, e.vy + GRAVITY * dt);
          if (e.aiState === 'CHASE') {
            e.vx += (e.facing * 245 * speedScale - e.vx) * Math.min(1, dt * 6);
            if (e.cooldownTimer <= 0 && dist > 160) {
              e.aiState = 'TELEPORT_OUT';
              e.stateTimer = 0.24;
              this.spawnSparks(e.x, e.y - 28, '#a78bfa', 10, 200);
            } else if (dist < 90 && e.cooldownTimer <= 0) {
              e.aiState = 'WINDUP';
              e.stateTimer = 0.3 / speedScale;
              soundSynth.playTelegraph();
            }
          } else if (e.aiState === 'TELEPORT_OUT') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              const offset = (p.x > WORLD_WIDTH * 0.5 ? -1 : 1) * (85 + Math.random() * 45);
              e.x = Math.max(50, Math.min(WORLD_WIDTH - 50, p.x + offset));
              e.y = p.y;
              e.facing = p.x >= e.x ? 1 : -1;
              e.aiState = 'TELEPORT_IN';
              e.stateTimer = 0.24 / speedScale;
              this.spawnSparks(e.x, e.y - 28, '#c084fc', 12, 240);
              soundSynth.playTelegraph();
            }
          } else if (e.aiState === 'TELEPORT_IN') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.aiState = 'WINDUP';
              e.stateTimer = 0.22 / speedScale;
            }
          } else if (e.aiState === 'WINDUP') {
            e.vx = 0;
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.aiState = 'ATTACK';
              e.stateTimer = 0.22;
              e.vx = e.facing * (isTwin ? 560 : 450) * speedScale;
              soundSynth.playSlash('CRESCENT');
            }
          } else if (e.aiState === 'ATTACK') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.aiState = 'RECOVER';
              e.stateTimer = isTwin ? 0.42 : 0.5;
              e.cooldownTimer = (isTwin ? 1.2 : 1.7) / speedScale;
            }
          }

          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (e.y >= GROUND_Y) {
            e.y = GROUND_Y;
            e.vy = 0;
          }
          break;
        }

        case 'BOSS_PRELATE': {
          this.updatePrelateBoss(e, dt, speedScale);
          break;
        }

        case 'BOSS_ECLIPSE_WARDEN': {
          this.updateEclipseWardenBoss(e, dt, speedScale);
          break;
        }
      }

      e.x = Math.max(32, Math.min(WORLD_WIDTH - 32, e.x));

      if (e.aiState !== 'TELEPORT_OUT' && e.aiState !== 'RECOVER') {
        const hitW = e.width * 0.45 + p.width * 0.45;
        const hitH = e.height * 0.85;
        if (Math.abs(p.x - e.x) < hitW && p.y > e.y - hitH && p.y - p.height < e.y) {
          this.damagePlayer(1, e.x);
        }
      }
    }
  }

  private updatePrelateBoss(e: EnemyEntity, dt: number, speedScale: number): void {
    const p = this.player;
    const prevStage = e.phaseStage;
    e.phaseStage = e.hp / e.maxHp <= 0.55 ? 2 : 1;
    if (e.phaseStage > prevStage) {
      this.spawnGroundImpact(e.x, GROUND_Y, '#67e8f9', false, 0);
      this.addFloatingText(e.x, e.y - 135, 'PHASE II · SEISMIC HALBERD', '#67e8f9', 1.25);
      this.triggerHitstop(0.06, 9, 0, 0.3);
    }

    const rage = e.phaseStage === 2 ? 1.22 : 1.0;
    e.vy = Math.min(1000, e.vy + GRAVITY * dt);

    if (e.aiState === 'CHASE') {
      e.vx += (e.facing * 135 * speedScale * rage - e.vx) * Math.min(1, dt * 4);
      if (e.cooldownTimer <= 0) {
        e.aiState = 'WINDUP';
        e.stateTimer = 0.55 / (speedScale * rage);
        e.vx = 0;
        e.targetX = e.targetX === 1 ? 2 : 1;
        soundSynth.playTelegraph();
      }
    } else if (e.aiState === 'WINDUP') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        if (e.targetX === 1) {
          e.aiState = 'ATTACK';
          e.stateTimer = 0.35;
          e.vx = e.facing * 530 * speedScale * rage;
          soundSynth.playSlash('FULL');
          if (e.phaseStage === 2) {
            this.spawnGroundImpact(e.x + e.facing * 30, GROUND_Y, '#67e8f9', true, 320);
          }
        } else {
          const count = e.phaseStage === 2 ? 5 : 3;
          const baseAng = Math.atan2(p.y - 32 - (e.y - 70), p.x - e.x);
          for (let k = 0; k < count; k++) {
            const offset = (k - (count - 1) / 2) * 0.25;
            this.fireOrbAngle(e.x, e.y - 70, baseAng + offset, 355 * speedScale * rage, '#67e8f9');
          }
          e.aiState = 'RECOVER';
          e.stateTimer = 0.48;
          e.cooldownTimer = 1.45 / (speedScale * rage);
        }
      }
    } else if (e.aiState === 'ATTACK') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'RECOVER';
        e.stateTimer = 0.55;
        e.cooldownTimer = 1.2 / (speedScale * rage);
      }
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.y >= GROUND_Y) {
      e.y = GROUND_Y;
      e.vy = 0;
    }
  }

  private updateEclipseWardenBoss(e: EnemyEntity, dt: number, speedScale: number): void {
    const p = this.player;
    const hpPct = e.hp / e.maxHp;
    const prevStage = e.phaseStage;
    e.phaseStage = hpPct <= 0.3 ? 3 : hpPct <= 0.65 ? 2 : 1;
    if (e.phaseStage > prevStage) {
      soundSynth.playMoonBurst();
      this.triggerHitstop(0.08, 14, 0, -0.4);
      this.spawnGroundImpact(e.x, GROUND_Y, '#fbbf24', true, 340);
      this.addFloatingText(
        e.x,
        e.y - 140,
        e.phaseStage === 2 ? 'PHASE II · ECLIPSE BEAM' : 'PHASE III · UMBRAL FURY',
        '#fb7185',
        1.35
      );
    }

    const rage = e.phaseStage === 3 ? 1.32 : e.phaseStage === 2 ? 1.16 : 1.0;
    e.vy = Math.min(1000, e.vy + GRAVITY * dt);

    if (e.aiState === 'CHASE') {
      e.vx += (e.facing * 162 * speedScale * rage - e.vx) * Math.min(1, dt * 4);
      if (e.cooldownTimer <= 0) {
        const roll = Math.random();
        if (e.phaseStage >= 2 && roll < 0.34 && !this.eclipseBeam) {
          e.aiState = 'BEAM_WINDUP';
          e.stateTimer = 0.92 / speedScale;
          e.vx = 0;
          this.eclipseBeam = {
            active: false,
            x: p.x,
            width: e.phaseStage === 3 ? 120 : 92,
            timer: 0.92 / speedScale,
            telegraph: 0.92 / speedScale,
          };
          soundSynth.playTelegraph();
        } else if (roll < 0.68) {
          e.aiState = 'WINDUP';
          e.stateTimer = 0.52 / (speedScale * rage);
          e.targetX = 1;
          e.vx = 0;
          soundSynth.playTelegraph();
        } else {
          e.aiState = 'WINDUP';
          e.stateTimer = 0.46 / (speedScale * rage);
          e.targetX = 0;
          e.vx = 0;
          soundSynth.playTelegraph();
        }
      }
    } else if (e.aiState === 'WINDUP') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        if (e.targetX === 1) {
          const count = e.phaseStage === 3 ? 5 : 3;
          const spread = 0.25;
          const base = Math.atan2(p.y - 32 - (e.y - 76), p.x - e.x);
          for (let k = 0; k < count; k++) {
            const offset = (k - (count - 1) / 2) * spread;
            this.fireOrbAngle(e.x, e.y - 76, base + offset, 375 * speedScale * rage, '#fbbf24');
          }
          e.aiState = 'RECOVER';
          e.stateTimer = 0.42;
          e.cooldownTimer = 1.35 / (speedScale * rage);
        } else {
          e.aiState = 'ATTACK';
          e.stateTimer = 0.34;
          e.vx = e.facing * 620 * speedScale * rage;
          soundSynth.playSlash('FULL');
          this.spawnGroundImpact(e.x + e.facing * 28, GROUND_Y, '#fbbf24', true, 320);
        }
      }
    } else if (e.aiState === 'ATTACK') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'RECOVER';
        e.stateTimer = 0.45;
        e.cooldownTimer = 1.15 / (speedScale * rage);
      }
    } else if (e.aiState === 'BEAM_WINDUP') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.aiState = 'RECOVER';
        e.stateTimer = 0.48;
        e.cooldownTimer = 1.45 / (speedScale * rage);
      }
    }

    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.y >= GROUND_Y) {
      e.y = GROUND_Y;
      e.vy = 0;
    }
  }

  private spawnGroundImpact(x: number, y: number, color: string, hostile: boolean, speed: number): void {
    this.rings.push({
      x,
      y: y - 4,
      radius: 10,
      maxRadius: hostile ? 72 : 52,
      life: 0.28,
      maxLife: 0.28,
      color,
      lineWidth: 3,
    });
    this.spawnSparks(x, y - 6, color, 10, 240);
    if (hostile && speed > 0) {
      for (const dir of [-1, 1] as const) {
        this.groundShockwaves.push({
          x,
          y,
          dir,
          speed,
          width: 48,
          height: 20,
          life: 1.15,
          maxLife: 1.15,
          color,
          fromEnemy: true,
          damage: 1,
        });
      }
    }
  }

  private updateGroundShockwaves(dt: number): void {
    const p = this.player;
    for (let i = this.groundShockwaves.length - 1; i >= 0; i--) {
      const gw = this.groundShockwaves[i];
      gw.x += gw.dir * gw.speed * dt;
      gw.life -= dt;
      if (gw.life <= 0 || gw.x < -60 || gw.x > WORLD_WIDTH + 60) {
        this.groundShockwaves.splice(i, 1);
        continue;
      }
      if (gw.fromEnemy && !gw.hasHitPlayer) {
        if (Math.abs(p.x - gw.x) < gw.width * 0.45 && p.y >= GROUND_Y - gw.height - 6) {
          gw.hasHitPlayer = true;
          this.damagePlayer(gw.damage, gw.x);
        }
      } else if (!gw.fromEnemy) {
        for (const e of this.enemies) {
          if (e.aiState === 'TELEPORT_OUT') continue;
          if (Math.abs(e.x - gw.x) < gw.width * 0.5 + e.width * 0.4 && e.y >= GROUND_Y - 55) {
            this.damageEnemy(e, gw.damage, 180, 18, gw.dir, false, gw.x);
            gw.life = 0;
            break;
          }
        }
      }
    }
  }

  private updateHazards(dt: number): void {
    if (this.mode !== 'STORY') return;
    const p = this.player;

    // Smooth wind transition for Ash Squall
    this.windIntensity += (this.windTarget - this.windIntensity) * Math.min(1, dt * 2.5);

    this.hazardTimer -= dt;
    if (this.hazardTimer <= 0) {
      switch (this.activeHazardKind) {
        case 'ASH_SQUALL':
          this.hazardTimer = 9.0;
          this.windTarget = this.windTarget === 0 ? (Math.random() < 0.5 ? -0.9 : 0.9) : 0;
          if (this.windTarget !== 0) {
            this.addFloatingText(WORLD_WIDTH / 2, 160, 'ASH SQUALL', '#cbd5e1', 1.05);
          }
          break;
        case 'BELL_TOLL':
          this.hazardTimer = 10.5;
          soundSynth.playParry();
          this.addFloatingText(WORLD_WIDTH / 2, 140, 'BELFRY TOLL', '#c4b5fd', 1.1);
          this.spawnGroundImpact(WORLD_WIDTH / 2, GROUND_Y, '#c4b5fd', true, 310);
          break;
        case 'CURSED_SIGILS':
          this.hazardTimer = 7.5;
          for (const offset of [0, (Math.random() < 0.5 ? -1 : 1) * 180]) {
            this.hazards.push({
              id: this.nextEntityId++,
              kind: 'CURSED_SIGILS',
              x: Math.max(70, Math.min(WORLD_WIDTH - 70, p.x + offset)),
              y: GROUND_Y,
              vx: 0,
              vy: 0,
              width: 76,
              height: 190,
              telegraphTimer: 1.15,
              activeTimer: 0.35,
              maxTelegraph: 1.15,
              damage: 1,
            });
          }
          break;
        case 'DRIFTING_MIASMA':
          this.hazardTimer = 6.5;
          this.hazards.push({
            id: this.nextEntityId++,
            kind: 'DRIFTING_MIASMA',
            x: Math.random() < 0.5 ? 40 : WORLD_WIDTH - 40,
            y: GROUND_Y - 36 - Math.random() * 140,
            vx: 0,
            vy: 0,
            width: 115,
            height: 52,
            telegraphTimer: 0.75,
            activeTimer: 5.2,
            maxTelegraph: 0.75,
            damage: 1,
          });
          this.hazards[this.hazards.length - 1].vx =
            this.hazards[this.hazards.length - 1].x < 100 ? 185 : -185;
          break;
        case 'REFRACTION_BOLTS': {
          this.hazardTimer = 6.5;
          const laneY = Math.random() < 0.55 ? GROUND_Y - 30 : 350;
          const fromLeft = Math.random() < 0.5;
          this.hazards.push({
            id: this.nextEntityId++,
            kind: 'REFRACTION_BOLTS',
            x: fromLeft ? -30 : WORLD_WIDTH + 30,
            y: laneY,
            vx: fromLeft ? 1050 : -1050,
            vy: 0,
            width: 76,
            height: 16,
            telegraphTimer: 0.95,
            activeTimer: 1.4,
            maxTelegraph: 0.95,
            damage: 1,
          });
          soundSynth.playTelegraph();
          break;
        }
        case 'SPIRE_LIGHTNING':
          this.hazardTimer = 7.0;
          soundSynth.playTelegraph();
          for (const offset of [0, (Math.random() < 0.5 ? -1 : 1) * 210]) {
            this.hazards.push({
              id: this.nextEntityId++,
              kind: 'SPIRE_LIGHTNING',
              x: Math.max(80, Math.min(WORLD_WIDTH - 80, p.x + offset)),
              y: GROUND_Y,
              vx: 0,
              vy: 0,
              width: 72,
              height: GROUND_Y,
              telegraphTimer: 1.05,
              activeTimer: 0.3,
              maxTelegraph: 1.05,
              damage: 1,
            });
          }
          break;
        case 'ECLIPSE_METEORS': {
          this.hazardTimer = 5.8;
          const boss = this.enemies.find((e) => e.kind === 'BOSS_ECLIPSE_WARDEN');
          if (boss && boss.phaseStage >= 2) {
            soundSynth.playTelegraph();
            for (let k = 0; k < (boss.phaseStage === 3 ? 3 : 2); k++) {
              this.hazards.push({
                id: this.nextEntityId++,
                kind: 'ECLIPSE_METEORS',
                x: Math.max(90, Math.min(WORLD_WIDTH - 90, p.x + (k - 0.5) * 190)),
                y: GROUND_Y,
                vx: 0,
                vy: 0,
                width: 86,
                height: 90,
                telegraphTimer: 1.15,
                activeTimer: 0.32,
                maxTelegraph: 1.15,
                damage: 1,
              });
            }
          }
          break;
        }
      }
    }

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (h.telegraphTimer > 0) {
        h.telegraphTimer -= dt;
        if (h.telegraphTimer <= 0) {
          if (h.kind === 'ECLIPSE_METEORS') {
            this.spawnGroundImpact(h.x, GROUND_Y, '#fbbf24', true, 240);
            soundSynth.playHit(true);
          } else if (h.kind === 'SPIRE_LIGHTNING' || h.kind === 'CURSED_SIGILS') {
            soundSynth.playHit(true);
            this.spawnSparks(h.x, GROUND_Y - 24, '#fda4af', 12, 300);
          }
        }
      } else {
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.activeTimer -= dt;

        // Player overlap check
        if (!h.hitPlayer) {
          const overlapX = Math.abs(p.x - h.x) < h.width * 0.45 + 10;
          const topY = h.kind === 'SPIRE_LIGHTNING' ? 0 : h.y - h.height;
          const overlapY = p.y > topY && p.y - p.height < h.y;
          if (overlapX && overlapY) {
            h.hitPlayer = true;
            this.damagePlayer(h.damage, h.x);
          }
        }

        if (h.activeTimer <= 0) {
          this.hazards.splice(i, 1);
        }
      }
    }
  }

  private updateEclipseBeam(dt: number): void {
    if (!this.eclipseBeam) return;
    this.eclipseBeam.timer -= dt;
    if (!this.eclipseBeam.active && this.eclipseBeam.timer <= 0) {
      this.eclipseBeam.active = true;
      this.eclipseBeam.timer = 0.44;
      soundSynth.playMoonBurst();
      this.triggerHitstop(0, 11, 0, 0.4);
    } else if (this.eclipseBeam.active) {
      if (Math.abs(this.player.x - this.eclipseBeam.x) < this.eclipseBeam.width * 0.48) {
        this.damagePlayer(2, this.eclipseBeam.x);
      }
      if (this.eclipseBeam.timer <= 0) {
        this.eclipseBeam = null;
      }
    }
  }

  private spawnDelayedRing(ox: number, oy: number, speed: number, delaySec: number): void {
    this.projectiles.push({
      id: this.nextEntityId++,
      x: ox,
      y: oy,
      vx: 0,
      vy: 0,
      radius: 13,
      fromPlayer: false,
      parryable: true,
      damage: 1,
      life: 4.5,
      color: '#67e8f9',
      trail: [],
      deflectedCount: 0,
      isRing: true,
      delayedTimer: delaySec,
      pendingSpeed: speed,
    });
  }

  private fireEnemyOrb(ox: number, oy: number, tx: number, ty: number, speed: number, color: string): void {
    const ang = Math.atan2(ty - oy, tx - ox);
    this.fireOrbAngle(ox, oy, ang, speed, color);
  }

  private fireOrbAngle(ox: number, oy: number, angle: number, speed: number, color: string): void {
    this.projectiles.push({
      id: this.nextEntityId++,
      x: ox,
      y: oy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 9.5,
      fromPlayer: false,
      parryable: true,
      damage: 1,
      life: 4.5,
      color,
      trail: [],
      deflectedCount: 0,
    });
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];

      // Delayed ring hover before launching at player
      if (proj.delayedTimer && proj.delayedTimer > 0) {
        proj.delayedTimer -= dt;
        if (proj.delayedTimer <= 0) {
          const ang = Math.atan2(p.y - 32 - proj.y, p.x - proj.x);
          const spd = proj.pendingSpeed ?? 390;
          proj.vx = Math.cos(ang) * spd;
          proj.vy = Math.sin(ang) * spd;
          soundSynth.playSlash('CRESCENT');
        }
        continue;
      }

      proj.trail.push({ x: proj.x, y: proj.y });
      if (proj.trail.length > 7) proj.trail.shift();

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.life -= dt;

      if (proj.life <= 0 || proj.x < -40 || proj.x > WORLD_WIDTH + 40 || proj.y < -40 || proj.y > WORLD_HEIGHT + 40) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (proj.fromPlayer) {
        for (const e of this.enemies) {
          if (e.aiState === 'TELEPORT_OUT') continue;
          const d = Math.hypot(proj.x - e.x, proj.y - (e.y - e.height * 0.5));
          if (d < proj.radius + e.width * 0.55) {
            const isFireball = proj.color === '#fb923c';
            this.damageEnemy(
              e,
              proj.damage,
              isFireball ? 120 : 340,
              isFireball ? 12 : 50,
              proj.vx >= 0 ? 1 : -1,
              !isFireball,
              proj.x
            );
            this.triggerHitstop(isFireball ? 0.02 : 0.04, isFireball ? 3 : 6, proj.vx >= 0 ? 1 : -1, 0);
            this.projectiles.splice(i, 1);
            break;
          }
        }
      } else {
        const dPlayer = Math.hypot(proj.x - p.x, proj.y - (p.y - 32));
        if (proj.parryable && p.parryWindowTimer > 0 && dPlayer < 76) {
          this.deflectProjectile(proj);
          continue;
        }
        if (dPlayer < proj.radius + 14) {
          this.damagePlayer(proj.damage, proj.x);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateSpawningAndObjectives(dt: number): void {
    if (this.mode === 'ENDLESS') {
      if (this.endlessWaveKills >= this.endlessWaveTarget && this.enemies.length === 0) {
        this.endlessWave += 1;
        this.endlessWaveKills = 0;
        this.endlessWaveTarget = 8 + this.endlessWave * 2;
        if (!this.modifiers.noHeal && this.shrine) {
          this.shrine.used = false;
        }
        soundSynth.playChapterClear();
        this.addFloatingText(WORLD_WIDTH / 2, 220, `WAVE ${this.endlessWave}`, '#fde68a', 1.4);
        if (this.endlessWave % 5 === 0) {
          this.spawnEnemy(this.endlessWave % 10 === 0 ? 'BOSS_ECLIPSE_WARDEN' : 'BOSS_PRELATE');
        }
      }
      const maxC = Math.min(8, 3 + Math.floor(this.endlessWave * 0.7));
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.enemies.length < maxC && this.endlessWaveKills + this.enemies.length < this.endlessWaveTarget) {
        this.spawnTimer = Math.max(0.85, 2.0 - this.endlessWave * 0.08);
        this.spawnEnemy(pickWeightedEnemy(getEndlessWaveWeights(this.endlessWave)));
      }
      return;
    }

    const ch = CHAPTERS[this.chapterIdx];
    const st = this.getCurrentStageDef();

    if (st.objectiveType === 'SURVIVAL' || st.objectiveType === 'EVADE_SURVIVE') {
      this.survivalTimer = Math.max(0, this.survivalTimer - dt);
      if (this.survivalTimer <= 0) {
        this.completeChapter();
        return;
      }
    } else if (st.objectiveType === 'SCORE_TARGET') {
      if (this.stageScore >= (st.targetScore ?? 1200)) {
        this.completeChapter();
        return;
      }
    } else if (st.objectiveType === 'CLEAR_ENEMIES') {
      if (this.chapterKills >= st.targetKills && this.enemies.length === 0) {
        this.completeChapter();
        return;
      }
    } else if (st.objectiveType === 'PARRY_COUNT') {
      if (this.chapterParries >= st.targetParries && this.chapterKills >= st.targetKills && this.enemies.length === 0) {
        this.completeChapter();
        return;
      }
    } else if (st.objectiveType === 'MINIBOSS') {
      if (!this.miniBossSpawned && this.chapterKills >= st.targetKills) {
        this.miniBossSpawned = true;
        this.spawnBosses(st.miniBossKind ?? ['BOSS_PRELATE']);
      } else if (this.miniBossSpawned && !this.enemies.some((e) => e.isBoss)) {
        this.completeChapter();
        return;
      }
    }

    const stillNeedsKills =
      st.objectiveType === 'SURVIVAL' ||
      st.objectiveType === 'EVADE_SURVIVE' ||
      st.objectiveType === 'SCORE_TARGET' ||
      (st.objectiveType === 'FINAL_BOSS' && this.enemies.some((e) => e.isBoss)) ||
      (st.objectiveType === 'PARRY_COUNT' && (this.chapterParries < st.targetParries || this.chapterKills < st.targetKills)) ||
      (st.objectiveType === 'CLEAR_ENEMIES' && this.chapterKills + this.enemies.length < st.targetKills) ||
      (st.objectiveType === 'MINIBOSS' && !this.miniBossSpawned && this.chapterKills + this.enemies.length < st.targetKills);

    this.spawnTimer -= dt;
    if (stillNeedsKills && this.spawnTimer <= 0 && this.enemies.length < st.maxConcurrent) {
      this.spawnTimer = st.spawnInterval;
      let kind = pickWeightedEnemy(st.enemyWeights);
      if (
        st.objectiveType === 'PARRY_COUNT' &&
        this.chapterParries < st.targetParries &&
        !this.enemies.some((e) => e.kind === 'HEXER' || e.kind === 'MIRROR_SPECTER')
      ) {
        kind = ch.id >= 5 ? 'MIRROR_SPECTER' : 'HEXER';
      }
      this.spawnEnemy(kind);
    }
  }

  private spawnBosses(kinds: EnemyKind[]): void {
    soundSynth.playMoonBurst();
    for (let i = 0; i < kinds.length; i++) {
      const e = this.spawnEnemy(kinds[i]);
      e.x = i === 0 ? WORLD_WIDTH - 190 : 190;
    }
    this.addFloatingText(WORLD_WIDTH / 2, 210, 'WARDEN APPROACHES', '#fda4af', 1.4);
  }

  private spawnEnemy(kind: EnemyKind): EnemyEntity {
    const side = Math.random() < 0.5 ? 1 : -1;
    const x = side === 1 ? WORLD_WIDTH - 48 : 48;
    const scaleHp = this.mode === 'ENDLESS' ? 1 + (this.endlessWave - 1) * 0.14 : 1 + this.chapterIdx * 0.09;

    let hp = 42;
    let width = 34;
    let height = 56;
    let poise = 0;
    let isBoss = false;
    let name: string | undefined;

    switch (kind) {
      case 'WISP':
        hp = Math.round(32 * scaleHp);
        width = 28;
        height = 42;
        break;
      case 'LANCER':
        hp = Math.round(52 * scaleHp);
        width = 32;
        height = 58;
        break;
      case 'WARDEN_KNIGHT':
        hp = Math.round(92 * scaleHp);
        width = 44;
        height = 70;
        poise = 55;
        break;
      case 'MIRROR_SPECTER':
        hp = Math.round(54 * scaleHp);
        width = 36;
        height = 64;
        break;
      case 'BRUTE':
        hp = Math.round(94 * scaleHp);
        width = 48;
        height = 76;
        poise = 48;
        break;
      case 'HEXER':
        hp = Math.round(46 * scaleHp);
        width = 32;
        height = 64;
        break;
      case 'SHADE':
        hp = Math.round(50 * scaleHp);
        width = 30;
        height = 56;
        break;
      case 'BOSS_PRELATE':
        hp = Math.round(410 * scaleHp);
        width = 58;
        height = 114;
        isBoss = true;
        name = 'Hollow Prelate';
        break;
      case 'BOSS_TWIN_SHADE':
        hp = Math.round(310 * scaleHp);
        width = 42;
        height = 74;
        isBoss = true;
        name = 'Cinder Shade';
        break;
      case 'BOSS_TWIN_BRUTE':
        hp = Math.round(380 * scaleHp);
        width = 62;
        height = 98;
        poise = 75;
        isBoss = true;
        name = 'Iron Brute';
        break;
      case 'BOSS_ECLIPSE_WARDEN':
        hp = Math.round(780 * (this.isNgPlus ? 1.25 : 1.0));
        width = 66;
        height = 122;
        isBoss = true;
        name = 'Eclipse Warden';
        break;
    }

    const enemy: EnemyEntity = {
      id: this.nextEntityId++,
      kind,
      name,
      isBoss,
      x,
      y:
        kind === 'WISP' || kind === 'HEXER' || kind === 'MIRROR_SPECTER'
          ? GROUND_Y - 120 - Math.random() * 140
          : GROUND_Y,
      vx: 0,
      vy: 0,
      width,
      height,
      facing: this.player.x >= x ? 1 : -1,
      hp,
      maxHp: hp,
      poise,
      maxPoise: poise,
      aiState: 'CHASE',
      stateTimer: 0,
      cooldownTimer: 0.65 + Math.random() * 0.55,
      hitFlashTimer: 0,
      animTime: Math.random() * 10,
      phaseStage: 1,
      targetX: 0,
      targetY: 0,
      hoverOffset: Math.random() * 6.28,
      armorBrokenTimer: 0,
      shieldedFront: kind === 'WARDEN_KNIGHT',
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private completeChapter(): void {
    soundSynth.playChapterClear();
    if (this.mode === 'STORY') {
      const st = this.getCurrentStageDef();
      const firstClear = !this.activeSlot.completedStages[st.key];
      const earned = firstClear ? st.firstClearCoins : st.replayCoins;
      this.lastCoinsEarned = earned;
      this.activeSlot.coins = addCoins(this.activeSlot.coins, earned);
      this.activeSlot.completedStages[st.key] = true;
      // Chapters 3-11 remain locked in Step 3
      this.activeSlot.unlockedChapters = [1, 2];
      this.saveCurrentSlotProgress();
    }
    this.screen = 'CHAPTER_CLEAR';
    this.syncMusicIntensity();
    this.emitHud();
  }

  private completeStoryRun(): void {
    soundSynth.playChapterClear();
    const st = this.getCurrentStageDef();
    const firstClear = !this.activeSlot.completedStages[st.key];
    const earned = firstClear ? st.firstClearCoins : st.replayCoins;
    this.lastCoinsEarned = earned;
    this.activeSlot.coins = addCoins(this.activeSlot.coins, earned);
    this.activeSlot.completedStages[st.key] = true;
    this.saveCurrentSlotProgress();

    const ending = evaluateEnding(this.stats, this.player.hp);
    this.endingId = ending;
    recordEndingUnlock(ending);
    this.screen = 'ENDING_SUMMARY';
    this.syncMusicIntensity();
    this.emitHud();
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.rot !== undefined && pt.vRot !== undefined) {
        pt.rot += pt.vRot * dt;
      }
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const p = 1 - Math.max(0, r.life / r.maxLife);
      r.radius = r.maxRadius * p;
      if (r.life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    if (this.ultSlashLine) {
      this.ultSlashLine.life -= dt;
      if (this.ultSlashLine.life <= 0) this.ultSlashLine = null;
    }
  }

  private spawnMouthSmoke(x: number, y: number, facing: 1 | -1): void {
    for (let i = 0; i < 3; i++) {
      const life = 0.45 + Math.random() * 0.25;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 3,
        vx: facing * (28 + Math.random() * 26) + (Math.random() - 0.5) * 16,
        vy: -32 - Math.random() * 26,
        size: 3.4 + Math.random() * 2.8,
        life,
        maxLife: life,
        color: i % 2 === 0 ? '#e2e8f0' : '#94a3b8',
        gravity: -80,
      });
    }
  }

  private executeRoninUlt(): void {
    const p = this.player;
    const candidates = this.enemies.filter((e) => e.aiState !== 'TELEPORT_OUT' && e.hp > 0);
    let target: EnemyEntity | null = null;
    let bestExecuteDist = Infinity;

    // Auto-lock enemies at <= 15% HP (10-15% execution threshold) first
    for (const e of candidates) {
      if (e.hp / e.maxHp <= 0.15) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bestExecuteDist) {
          bestExecuteDist = d;
          target = e;
        }
      }
    }

    // Otherwise auto-lock nearest enemy for minor graze strike
    if (!target) {
      let bestDist = Infinity;
      for (const e of candidates) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bestDist) {
          bestDist = d;
          target = e;
        }
      }
    }

    const ox = p.x;
    const oy = p.y - 34;

    if (target) {
      const dir: 1 | -1 = target.x >= p.x ? 1 : -1;
      p.facing = dir;
      const endX = Math.max(36, Math.min(WORLD_WIDTH - 36, target.x - dir * 36));
      const endY = target.y >= GROUND_Y - 10 ? GROUND_Y : Math.min(GROUND_Y, target.y + 8);

      for (let s = 1; s <= 4; s++) {
        const t = s / 5;
        p.afterimages.push({
          x: ox + (endX - ox) * t,
          y: p.y + (endY - p.y) * t,
          facing: dir,
          alpha: 0.85,
          phase: 'FULL',
          poseTime: p.animTime,
          airborne: endY < GROUND_Y - 2,
        });
      }

      p.x = endX;
      p.y = endY;
      p.vx = dir * 180;
      p.vy = 0;
      p.invulnTimer = Math.max(p.invulnTimer, 0.28);

      const isExecute = target.hp / target.maxHp <= 0.15;
      this.ultSlashLine = {
        x1: ox,
        y1: oy,
        x2: target.x + dir * 28,
        y2: target.y - target.height * 0.5,
        life: 0.28,
        maxLife: 0.28,
        executed: isExecute,
      };

      if (isExecute) {
        soundSynth.playMoonBurst();
        this.triggerHitstop(0.085, 13, dir, -0.25);
        this.spawnSparks(target.x, target.y - target.height * 0.5, '#fbbf24', 28, 460);
        this.addFloatingText(target.x, target.y - target.height - 22, 'EXECUTION!', '#fbbf24', 1.35);
        this.damageEnemy(target, target.hp + 9999, 340, 999, dir, true, p.x);
      } else {
        const grazeDmg = MOON_PHASE_CONFIG.CRESCENT.damage + 4;
        soundSynth.playSlash('CRESCENT');
        this.triggerHitstop(0.032, 4, dir, 0);
        this.spawnSparks(target.x, target.y - target.height * 0.5, '#fde68a', 10, 240);
        this.addFloatingText(target.x, target.y - target.height - 18, 'GRAZE', '#cbd5e1', 0.95);
        this.damageEnemy(target, grazeDmg, 140, 12, dir, false, p.x);
      }
    } else {
      const endX = Math.max(36, Math.min(WORLD_WIDTH - 36, p.x + p.facing * 180));
      this.ultSlashLine = {
        x1: ox,
        y1: oy,
        x2: endX,
        y2: oy,
        life: 0.24,
        maxLife: 0.24,
        executed: false,
      };
      p.x = endX;
      soundSynth.playSlash('CRESCENT');
    }

    p.ultState = 'EXECUTE';
    p.ultTimer = 0.14;
    this.stats.moonBurstsUsed += 1;
    this.emitHud();
  }

  private executeFieldTempestAoE(): void {
    const p = this.player;
    p.ultCooldown = 20.0;
    p.invulnTimer = Math.max(p.invulnTimer, 0.35);
    const radius = 360;
    const dmgMult = this.modifiers.glassCrown ? 1.5 : 1.0;
    const aoeDmg = 64 * dmgMult;

    soundSynth.playMoonBurst();
    this.triggerHitstop(0.065, 11, p.facing, -0.2);

    this.rings.push({
      x: p.x,
      y: p.y - 32,
      radius: 18,
      maxRadius: radius,
      life: 0.38,
      maxLife: 0.38,
      color: '#fbbf24',
      lineWidth: 5.5,
    });
    this.rings.push({
      x: p.x,
      y: p.y - 32,
      radius: 10,
      maxRadius: radius * 0.72,
      life: 0.3,
      maxLife: 0.3,
      color: '#86efac',
      lineWidth: 3.5,
    });

    this.slashArcs.push(
      {
        x: p.x,
        y: p.y - 34,
        facing: 1,
        phase: 'HALF',
        life: 0.28,
        maxLife: 0.28,
        radius: 185,
        angleOffset: -0.1,
        isBurst: true,
      },
      {
        x: p.x,
        y: p.y - 34,
        facing: -1,
        phase: 'HALF',
        life: 0.28,
        maxLife: 0.28,
        radius: 185,
        angleOffset: 0.1,
        isBurst: true,
      }
    );

    if (p.grounded) {
      for (const dir of [-1, 1] as const) {
        this.groundShockwaves.push({
          x: p.x + dir * 24,
          y: GROUND_Y,
          dir,
          speed: 620,
          width: 72,
          height: 30,
          life: 0.48,
          maxLife: 0.48,
          color: '#fbbf24',
          fromEnemy: false,
          damage: 24,
        });
      }
    }

    this.spawnSparks(p.x, p.y - 34, '#fbbf24', 28, 420);
    this.spawnParticles(p.x, p.y - 30, '#86efac', 20, 290, true);
    this.addFloatingText(p.x, p.y - 84, 'FIELD TEMPEST!', '#fbbf24', 1.28);

    // Deflect parryable enemy projectiles within the tempest
    for (const proj of this.projectiles) {
      if (!proj.fromPlayer && proj.parryable) {
        const d = Math.hypot(proj.x - p.x, proj.y - (p.y - 32));
        if (d <= radius) {
          this.deflectProjectile(proj);
        }
      }
    }

    // Damage all enemies inside AoE radius at once
    for (const enemy of [...this.enemies]) {
      if (enemy.aiState === 'TELEPORT_OUT' || enemy.hp <= 0) continue;
      const d = Math.hypot(enemy.x - p.x, enemy.y - enemy.height * 0.5 - (p.y - 32));
      if (d <= radius + enemy.width * 0.45) {
        const dir: 1 | -1 = enemy.x >= p.x ? 1 : -1;
        this.damageEnemy(enemy, aoeDmg, 420, 55, dir, true, p.x);
      }
    }

    this.stats.moonBurstsUsed += 1;
    this.emitHud();
  }

  private castMageFireball(): void {
    const p = this.player;
    p.ultCooldown = 1.1;
    const speed = 680;
    const dmgMult = this.modifiers.glassCrown ? 1.5 : 1.0;
    const spawnX = p.x + p.facing * 24;
    const spawnY = p.y - 36;

    this.projectiles.push({
      id: this.nextEntityId++,
      x: spawnX,
      y: spawnY,
      vx: p.facing * speed,
      vy: 0,
      radius: 8,
      fromPlayer: true,
      parryable: false,
      damage: 18 * dmgMult,
      life: 1.45,
      color: '#fb923c',
      trail: [],
      deflectedCount: 0,
    });

    soundSynth.playSlash('CRESCENT');
    this.spawnSparks(spawnX, spawnY, '#fb923c', 7, 190);
    this.emitHud();
  }

  private summonMageMinion(): void {
    if (this.stageSummonsUsed >= 3 || this.summonCooldown > 0) return;
    const p = this.player;
    this.stageSummonsUsed += 1;
    this.summonCooldown = 1.5;

    const spawnX = Math.max(36, Math.min(WORLD_WIDTH - 36, p.x + p.facing * 42));
    this.minions.push({
      id: this.nextEntityId++,
      x: spawnX,
      y: p.y,
      vx: 0,
      facing: p.facing,
      attackCooldown: 0.35,
      attackTimer: 0,
      animTime: 0,
      life: 28,
      maxLife: 28,
    });

    soundSynth.playPhaseSwitch('FULL');
    this.spawnParticles(spawnX, p.y - 24, '#c084fc', 16, 200, true);
    this.addFloatingText(
      spawnX,
      p.y - 68,
      `MINION RAISED (${this.stageSummonsUsed}/3)`,
      '#d8b4fe',
      1.05
    );
    this.emitHud();
  }

  private updateMinions(dt: number): void {
    if (this.minions.length === 0) return;
    const p = this.player;
    const isEvadeTrial =
      this.mode === 'STORY' && this.getCurrentStageDef().objectiveType === 'EVADE_SURVIVE';
    const defaultDamage = MOON_PHASE_CONFIG[p.moonPhase].damage;
    const dmgMult = this.modifiers.glassCrown ? 1.5 : 1.0;
    const minionDamage = Math.max(1, Math.round(defaultDamage * 0.5 * dmgMult));

    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      m.life -= dt;
      m.animTime += dt * 7;
      if (m.attackCooldown > 0) m.attackCooldown = Math.max(0, m.attackCooldown - dt);
      if (m.attackTimer > 0) m.attackTimer = Math.max(0, m.attackTimer - dt);

      if (m.life <= 0) {
        this.spawnParticles(m.x, m.y - 20, '#a855f7', 10, 140, true);
        this.minions.splice(i, 1);
        continue;
      }

      // Find nearest active enemy
      let target: EnemyEntity | null = null;
      let bestDist = Infinity;
      for (const e of this.enemies) {
        if (e.aiState === 'TELEPORT_OUT' || e.hp <= 0) continue;
        const d = Math.hypot(e.x - m.x, e.y - m.y);
        if (d < bestDist) {
          bestDist = d;
          target = e;
        }
      }

      if (target) {
        const dx = target.x - m.x;
        m.facing = dx >= 0 ? 1 : -1;
        const absDx = Math.abs(dx);
        if (absDx > 38) {
          m.vx = m.facing * 245;
          m.x += m.vx * dt;
        } else {
          m.vx = 0;
          if (m.attackCooldown <= 0 && !isEvadeTrial) {
            m.attackCooldown = 0.9;
            m.attackTimer = 0.2;
            const d = Math.hypot(target.x - m.x, target.y - m.y);
            if (d <= 56 + target.width * 0.45) {
              this.damageEnemy(target, minionDamage, 140, 14, m.facing, false, m.x);
              this.spawnSparks(target.x, target.y - target.height * 0.5, '#c084fc', 6, 200);
            }
          }
        }
        m.y += (Math.min(GROUND_Y, target.y) - m.y) * Math.min(1, dt * 6);
      } else {
        const followX = Math.max(36, Math.min(WORLD_WIDTH - 36, p.x - p.facing * (44 + i * 24)));
        const dx = followX - m.x;
        if (Math.abs(dx) > 8) {
          m.facing = dx >= 0 ? 1 : -1;
          m.vx = Math.max(-220, Math.min(220, dx * 4.5));
          m.x += m.vx * dt;
        } else {
          m.vx = 0;
          m.facing = p.facing;
        }
        m.y += (p.y - m.y) * Math.min(1, dt * 7);
      }

      m.x = Math.max(24, Math.min(WORLD_WIDTH - 24, m.x));
    }
  }

  private updateMagePassive(dt: number): void {
    if (this.activeSlot.equippedSkin !== 'Violet Skull Mage') {
      this.mageHealTimer = 7.0;
      return;
    }
    const p = this.player;
    if (p.defeated || this.modifiers.noHeal || p.hp >= p.maxHp) {
      this.mageHealTimer = 7.0;
      return;
    }

    this.mageHealTimer -= dt;
    if (this.mageHealTimer <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + 1);
      this.mageHealTimer = 7.0;
      soundSynth.playHeal();
      this.spawnParticles(p.x, p.y - 34, '#c084fc', 12, 150, true);
      this.addFloatingText(p.x, p.y - 78, '+1 HP · SOUL MEND', '#d8b4fe', 1.05);
      this.emitHud();
    }
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed: number, glow = false): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      const life = 0.25 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 40,
        size: 2.2 + Math.random() * 2.5,
        life,
        maxLife: life,
        color,
        gravity: 340,
        glow,
      });
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.45 + Math.random() * 0.65);
      const life = 0.16 + Math.random() * 0.22;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        size: 2.2 + Math.random() * 1.4,
        life,
        maxLife: life,
        color,
        gravity: 220,
        glow: true,
        isSpark: true,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -36,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
      scale,
    });
  }

  private triggerHitstop(freezeSec: number, shakeIntensity: number, dirX = 0, dirY = 0): void {
    if (freezeSec > 0) this.hitstopTimer = Math.max(this.hitstopTimer, freezeSec);
    if (this.screenShakeEnabled && shakeIntensity > 0) {
      this.shakeTimer = 0.24;
      this.shakeIntensity = Math.max(this.shakeIntensity, shakeIntensity);
      this.shakeDirX = dirX;
      this.shakeDirY = dirY;
    }
  }

  public getHudSnapshot(): HudSnapshot {
    const ch = this.mode === 'ENDLESS' ? CHAPTERS[4] : CHAPTERS[this.chapterIdx];
    const st = this.mode === 'ENDLESS' ? CHAPTERS[4].stages[0] : this.getCurrentStageDef();
    let objectiveText = st.objectiveLabel;
    let objectiveProgress = 0;

    if (this.mode === 'ENDLESS') {
      objectiveText = `Wave ${this.endlessWave} · Slain ${this.endlessWaveKills}/${this.endlessWaveTarget}`;
      objectiveProgress = Math.min(1, this.endlessWaveKills / Math.max(1, this.endlessWaveTarget));
    } else if (st.objectiveType === 'CLEAR_ENEMIES') {
      objectiveText = `${st.objectiveLabel} (${Math.min(st.targetKills, this.chapterKills)}/${st.targetKills})`;
      objectiveProgress = Math.min(1, this.chapterKills / Math.max(1, st.targetKills));
    } else if (st.objectiveType === 'PARRY_COUNT') {
      objectiveText = `Parries ${Math.min(st.targetParries, this.chapterParries)}/${st.targetParries} · Foes ${Math.min(st.targetKills, this.chapterKills)}/${st.targetKills}`;
      objectiveProgress =
        (Math.min(1, this.chapterParries / Math.max(1, st.targetParries)) +
          Math.min(1, this.chapterKills / Math.max(1, st.targetKills))) *
        0.5;
    } else if (st.objectiveType === 'SURVIVAL' || st.objectiveType === 'EVADE_SURVIVE') {
      const rem = Math.ceil(this.survivalTimer);
      objectiveText = `${st.objectiveLabel} · ${rem}s remaining`;
      objectiveProgress = 1 - this.survivalTimer / Math.max(1, st.survivalDuration);
    } else if (st.objectiveType === 'SCORE_TARGET') {
      const tgt = st.targetScore ?? 1200;
      objectiveText = `Stage Score ${Math.min(tgt, this.stageScore)}/${tgt}`;
      objectiveProgress = Math.min(1, this.stageScore / Math.max(1, tgt));
    } else if (st.objectiveType === 'MINIBOSS') {
      if (!this.miniBossSpawned) {
        objectiveText = `Clear vanguard (${Math.min(st.targetKills, this.chapterKills)}/${st.targetKills})`;
        objectiveProgress = Math.min(0.6, (this.chapterKills / Math.max(1, st.targetKills)) * 0.6);
      } else {
        objectiveText = st.objectiveLabel;
        objectiveProgress = 0.75;
      }
    } else if (st.objectiveType === 'FINAL_BOSS') {
      objectiveText = st.objectiveLabel;
      objectiveProgress = 0;
    }

    const bosses = this.enemies.filter((e) => e.isBoss);
    const bossName = bosses.length > 0 ? bosses.map((b) => b.name).join(' & ') : null;
    const bossHp = bosses.reduce((acc, b) => acc + Math.max(0, b.hp), 0);
    const bossMaxHp = bosses.reduce((acc, b) => acc + b.maxHp, 0);

    let bossPhaseLabel: string | null = null;
    if (bosses.length > 0) {
      const mainBoss = bosses[0];
      if (mainBoss.kind === 'BOSS_ECLIPSE_WARDEN') {
        bossPhaseLabel =
          mainBoss.phaseStage === 3
            ? 'Phase III: Umbral Fury'
            : mainBoss.phaseStage === 2
              ? 'Phase II: Eclipse Beam'
              : 'Phase I: Gilded Scythe';
      } else if (mainBoss.kind === 'BOSS_PRELATE') {
        bossPhaseLabel =
          mainBoss.phaseStage === 2 ? 'Phase II: Seismic Halberd' : 'Phase I: Frost Halberd';
      } else {
        bossPhaseLabel = 'Twin Sentinels';
      }
    }

    const shrineNearby = Boolean(
      this.shrine &&
        !this.shrine.used &&
        Math.hypot(this.player.x - this.shrine.x, this.player.y - this.shrine.y) < 100
    );

    return {
      screen: this.screen,
      mode: this.mode,
      activeSlotId: this.activeSlot.slotId,
      chapter: ch.id,
      stage: st.stageId,
      stageTitle: this.mode === 'ENDLESS' ? 'Endless Arena' : `${st.key} · ${st.title}`,
      chapterTitle: this.mode === 'ENDLESS' ? 'Eclipse Endless' : `${ch.subtitle}: ${ch.title}`,
      terrainBracket: this.terrainBracket,
      objectiveText,
      objectiveProgress,
      hazardName: this.mode === 'ENDLESS' ? 'Refraction Bolts' : this.activeHazardName,
      coins: this.activeSlot.coins,
      lastCoinsEarned: this.lastCoinsEarned,
      allyRemainingSeconds: this.activeSlot.allyRemainingSeconds,
      storyChoice: this.activeSlot.storyChoice,
      equippedSkin: this.activeSlot.equippedSkin,
      ultCooldown: this.player.ultCooldown,
      summonCooldown: this.summonCooldown,
      summonsRemaining: Math.max(0, 3 - this.stageSummonsUsed),
      activeMinionCount: this.minions.length,
      passiveHealTimer: this.mageHealTimer,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      moonPhase: this.player.moonPhase,
      moonMeter: this.player.moonMeter,
      score: this.stats.score,
      stageScore: this.stageScore,
      targetScore: st.targetScore ?? 0,
      combo: this.comboCount,
      parries: this.stats.parries,
      kills: this.stats.kills,
      deaths: this.stats.deaths,
      elapsedSeconds: this.stats.elapsedSeconds,
      endlessWave: this.endlessWave,
      bossName,
      bossPhaseLabel,
      bossHp,
      bossMaxHp,
      shrineNearby,
      modifiers: { ...this.modifiers },
      isNgPlus: this.isNgPlus,
      endingId: this.endingId,
    };
  }

  public emitHud(): void {
    this.onHudUpdate(this.getHudSnapshot());
  }

  public getEndingDetails(): typeof ENDINGS[EndingId] | null {
    return this.endingId ? ENDINGS[this.endingId] : null;
  }
}
