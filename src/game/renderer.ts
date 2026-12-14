import {
  ActiveHazard,
  AllyEntity,
  ChapterPalette,
  CutsceneId,
  EnemyEntity,
  FloatingText,
  GroundShockwave,
  MoonPhase,
  MoonShrine,
  Particle,
  Platform,
  PlayerState,
  ProjectileEntity,
  ShockwaveRing,
  SlashArcEffect,
  SummonedMinion,
  TerrainBracket,
} from '../types/game';
import { GROUND_Y, MOON_PHASE_CONFIG, WORLD_HEIGHT, WORLD_WIDTH } from './chapters';

export interface RenderSceneState {
  time: number;
  chapter: number;
  terrainBracket: TerrainBracket;
  equippedSkin: string;
  palette: ChapterPalette;
  platforms: Platform[];
  shrine: MoonShrine | null;
  player: PlayerState;
  ally?: AllyEntity | null;
  minions?: SummonedMinion[];
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  particles: Particle[];
  slashArcs: SlashArcEffect[];
  rings: ShockwaveRing[];
  groundShockwaves: GroundShockwave[];
  hazards: ActiveHazard[];
  floatingTexts: FloatingText[];
  shakeX: number;
  shakeY: number;
  eclipseBeam: { active: boolean; x: number; width: number; telegraph: number } | null;
  ultSlashLine?: { x1: number; y1: number; x2: number; y2: number; life: number; maxLife: number; executed: boolean } | null;
  windIntensity: number;
  isTitleBackdrop?: boolean;
}

const STARS = Array.from({ length: 64 }, (_, i) => ({
  x: ((i * 197) % 1260) + 10,
  y: ((i * 113) % 380) + 16,
  r: i % 3 === 0 ? 1.8 : 1.0,
  twinkleOffset: i * 0.7,
}));

const ASH_MOTES = Array.from({ length: 34 }, (_, i) => ({
  seedX: (i * 173) % WORLD_WIDTH,
  seedY: (i * 97) % (GROUND_Y - 20),
  speedX: 18 + (i % 5) * 9,
  speedY: 12 + (i % 4) * 7,
  size: 1.4 + (i % 3) * 0.8,
  phase: i * 0.85,
}));

export function renderGameScene(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
  const { palette, time } = scene;

  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 1. Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 2. Twinkling Starfield (0.01x parallax)
  const starShift = -(scene.player.x - WORLD_WIDTH / 2) * 0.01;
  for (const s of STARS) {
    const alpha = 0.22 + 0.58 * (0.5 + 0.5 * Math.sin(time * 1.5 + s.twinkleOffset));
    ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc((s.x + starShift + WORLD_WIDTH) % WORLD_WIDTH, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Camera shake offset for world geometry
  ctx.translate(scene.shakeX, scene.shakeY);

  // 3. Great Moon & Multi-Ring Halo
  drawBackgroundMoon(ctx, scene);

  // 4. Far Ruins Layer (0.03x parallax)
  drawFarRuins(ctx, palette, scene.player.x);

  // 5. Back Fog Bank (0.06x parallax)
  drawFogBank(ctx, palette.mistColor, time, scene.player.x, 0.06, GROUND_Y - 120, 3);

  // 6. Near Ruins Layer (0.11x parallax)
  drawNearRuins(ctx, palette, scene.player.x);

  // 6b. Terrain Bracket Architectural Details (Default / Hazard Terrain / Hybrid Arena)
  drawTerrainBracketDetails(ctx, scene.terrainBracket, palette, time, scene.player.x);

  // 7. Drifting Chapter Ash / Spores
  drawDriftingAsh(ctx, palette.ashColor, time, scene.player.x, scene.windIntensity);

  // 8. Front Low Mist (0.18x parallax)
  drawFogBank(ctx, palette.mistColor, time * 1.35, scene.player.x, 0.18, GROUND_Y - 28, 4);

  // 9. Platforms & Ground
  drawPlatforms(ctx, scene.platforms, palette);

  // 10. Moon Shrine
  if (scene.shrine) {
    drawShrine(ctx, scene.shrine, time, scene.player.x, scene.player.y);
  }

  // 11. Active Chapter Hazards (telegraphs & bursts)
  for (const h of scene.hazards) {
    drawHazard(ctx, h, time);
  }

  // 12. Eclipse Warden Beam Telegraph / Laser
  if (scene.eclipseBeam) {
    const b = scene.eclipseBeam;
    if (!b.active) {
      ctx.save();
      ctx.fillStyle = `rgba(251, 113, 133, ${(0.16 + 0.16 * Math.sin(time * 26)).toFixed(2)})`;
      ctx.fillRect(b.x - b.width / 2, 0, b.width, GROUND_Y);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(b.x, 0);
      ctx.lineTo(b.x, GROUND_Y);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      const grad = ctx.createLinearGradient(b.x - b.width / 2, 0, b.x + b.width / 2, 0);
      grad.addColorStop(0, 'rgba(245, 158, 11, 0)');
      grad.addColorStop(0.2, 'rgba(251, 113, 133, 0.88)');
      grad.addColorStop(0.5, '#fffbeb');
      grad.addColorStop(0.8, 'rgba(251, 113, 133, 0.88)');
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(b.x - b.width / 2, 0, b.width, GROUND_Y);
      ctx.restore();
    }
  }

  // 13. Enemies
  const isRonin = scene.equippedSkin === 'Ronin Straw Hat';
  for (const enemy of scene.enemies) {
    drawEnemy(ctx, enemy, time, isRonin);
  }

  // 14. Player Blade Motion Trail
  if (!scene.isTitleBackdrop && scene.player.bladeTrail.length > 1) {
    drawBladeTrail(ctx, scene.player.bladeTrail);
  }

  // 15. Player Afterimages (Dash trails)
  for (const ghost of scene.player.afterimages) {
    drawStickmanBody(ctx, {
      x: ghost.x,
      y: ghost.y,
      facing: ghost.facing,
      animTime: ghost.poseTime,
      vx: ghost.facing * 450,
      vy: 0,
      grounded: !ghost.airborne,
      squashX: 1.16,
      squashY: 0.88,
      attackProgress: -1,
      hitFlash: false,
      defeated: false,
      defeatTimer: 0,
      phase: ghost.phase,
      alpha: ghost.alpha * 0.55,
      isGhost: true,
      equippedSkin: scene.equippedSkin,
      ultState: 'NONE',
      time,
    });
  }

  // 15b. Pistol Ally Companion Gunner
  if (!scene.isTitleBackdrop && scene.ally) {
    drawPistolAlly(ctx, scene.ally, time);
  }

  // 15c. Violet Skull Mage Summoned Melee Minions
  if (!scene.isTitleBackdrop && scene.minions && scene.minions.length > 0) {
    for (const minion of scene.minions) {
      drawSummonedMinion(ctx, minion, time);
    }
  }

  // 16. Main Stickman Character OR 3-Character Title Showcase
  if (scene.isTitleBackdrop) {
    drawTitleShowcase(ctx, scene.equippedSkin, time);
  } else {
    drawPlayer(ctx, scene.player, time, scene.equippedSkin);
  }

  // 16b. Ronin Iaijutsu Execution Dash Streak
  if (scene.ultSlashLine) {
    const ul = scene.ultSlashLine;
    const p = Math.max(0, ul.life / ul.maxLife);
    ctx.save();
    ctx.globalAlpha = p;
    ctx.strokeStyle = ul.executed ? '#fbbf24' : '#cbd5e1';
    ctx.shadowBlur = ul.executed ? 22 : 8;
    ctx.shadowColor = ul.executed ? '#f59e0b' : '#94a3b8';
    ctx.lineWidth = ul.executed ? 6 * p + 2 : 3 * p + 1;
    ctx.beginPath();
    ctx.moveTo(ul.x1, ul.y1);
    ctx.lineTo(ul.x2, ul.y2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // 17. Crescent Slash Arcs with Glowing Inner Rims
  for (const arc of scene.slashArcs) {
    drawSlashArc(ctx, arc);
  }

  // 18. Ground Impact Shockwaves
  for (const gw of scene.groundShockwaves) {
    drawGroundShockwave(ctx, gw);
  }

  // 19. Projectiles & Delayed Rings
  for (const proj of scene.projectiles) {
    drawProjectile(ctx, proj, time);
  }

  // 20. Shockwave Rings
  for (const ring of scene.rings) {
    const p = 1 - ring.life / ring.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.lineWidth * (1 - p * 0.5);
    ctx.shadowBlur = 10;
    ctx.shadowColor = ring.color;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 21. Particles, Spark Bursts & Shards
  for (const pt of scene.particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (pt.glow) {
      ctx.shadowBlur = 12;
      ctx.shadowColor = pt.color;
    }

    if (pt.isSpark) {
      const ang = Math.atan2(pt.vy, pt.vx);
      const len = Math.max(6, Math.min(24, Math.hypot(pt.vx, pt.vy) * 0.045));
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.size * 0.75;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - Math.cos(ang) * len, pt.y - Math.sin(ang) * len);
      ctx.stroke();
    } else if (pt.isShard) {
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot ?? 0);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(0, -pt.size * 1.4);
      ctx.lineTo(pt.size, pt.size);
      ctx.lineTo(-pt.size * 0.9, pt.size * 0.6);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 22. Floating Callout Texts
  for (const ft of scene.floatingTexts) {
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${Math.round(16 * ft.scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#07090f';
    ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  ctx.restore();
}

function drawBackgroundMoon(ctx: CanvasRenderingContext2D, scene: RenderSceneState): void {
  const { palette, player, time } = scene;
  const moonX = 940 - (player.x - WORLD_WIDTH / 2) * 0.02;
  const moonY = 164;
  const moonR = palette.isEclipse ? 98 : 84;
  const pulse = 1 + Math.sin(time * 1.6) * 0.04;

  ctx.save();
  // Multi-ring halo
  const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 2.9 * pulse);
  halo.addColorStop(0, palette.moonGlow);
  halo.addColorStop(0.55, palette.moonGlow.replace(/[\d.]+\)$/, '0.07)'));
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 2.9 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Thin atmospheric outer halo ring
  ctx.strokeStyle = palette.moonGlow;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 1.42 * pulse, 0, Math.PI * 2);
  ctx.stroke();

  if (palette.isEclipse) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4.5 + Math.sin(time * 3.4) * 1.4;
    ctx.shadowBlur = 28;
    ctx.shadowColor = '#f59e0b';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR + 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#07050a';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = palette.moonColor;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.09)';
    ctx.beginPath();
    ctx.arc(moonX - 24, moonY - 18, 16, 0, Math.PI * 2);
    ctx.arc(moonX + 26, moonY + 20, 22, 0, Math.PI * 2);
    ctx.arc(moonX + 12, moonY - 34, 9, 0, Math.PI * 2);
    ctx.fill();

    if (player.moonPhase === 'CRESCENT') {
      ctx.fillStyle = palette.skyTop;
      ctx.beginPath();
      ctx.arc(moonX - 24, moonY - 6, moonR * 0.88, 0, Math.PI * 2);
      ctx.fill();
    } else if (player.moonPhase === 'HALF') {
      ctx.fillStyle = palette.skyTop;
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR + 1, Math.PI * 0.5, Math.PI * 1.5);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFarRuins(ctx: CanvasRenderingContext2D, palette: ChapterPalette, playerX: number): void {
  const shift = -(playerX - WORLD_WIDTH / 2) * 0.03;
  ctx.save();
  ctx.fillStyle = palette.farRuinSilhouette;

  const towers = [
    { x: 30, w: 70, h: 320 },
    { x: 240, w: 54, h: 240 },
    { x: 460, w: 92, h: 355 },
    { x: 690, w: 48, h: 220 },
    { x: 880, w: 80, h: 330 },
    { x: 1120, w: 88, h: 280 },
  ];

  for (const t of towers) {
    const tx = t.x + shift;
    ctx.beginPath();
    ctx.moveTo(tx, GROUND_Y);
    ctx.lineTo(tx + 6, GROUND_Y - t.h);
    ctx.lineTo(tx + t.w * 0.5, GROUND_Y - t.h - 32);
    ctx.lineTo(tx + t.w - 6, GROUND_Y - t.h + 10);
    ctx.lineTo(tx + t.w, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawFogBank(
  ctx: CanvasRenderingContext2D,
  color: string,
  time: number,
  playerX: number,
  parallax: number,
  baseY: number,
  count: number
): void {
  const shift = -(playerX - WORLD_WIDTH / 2) * parallax;
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const mx = ((time * (14 + i * 5) + i * 370 + shift) % (WORLD_WIDTH + 520) + WORLD_WIDTH + 520) % (WORLD_WIDTH + 520) - 260;
    const my = baseY - i * 16;
    ctx.beginPath();
    ctx.ellipse(mx, my, 270, 32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawNearRuins(ctx: CanvasRenderingContext2D, palette: ChapterPalette, playerX: number): void {
  const shift = -(playerX - WORLD_WIDTH / 2) * 0.11;
  ctx.save();
  ctx.fillStyle = palette.ruinSilhouette;

  const pillars = [
    { x: 60, w: 46, h: 250 },
    { x: 185, w: 32, h: 170 },
    { x: 340, w: 68, h: 290 },
    { x: 560, w: 40, h: 205 },
    { x: 760, w: 58, h: 265 },
    { x: 1020, w: 44, h: 230 },
    { x: 1170, w: 64, h: 310 },
  ];

  for (const p of pillars) {
    const px = p.x + shift;
    ctx.beginPath();
    ctx.moveTo(px, GROUND_Y);
    ctx.lineTo(px, GROUND_Y - p.h);
    ctx.lineTo(px + p.w * 0.45, GROUND_Y - p.h - 18);
    ctx.lineTo(px + p.w, GROUND_Y - p.h + 12);
    ctx.lineTo(px + p.w, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = palette.ruinSilhouette;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(410 + shift, GROUND_Y - 120, 95, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(900 + shift, GROUND_Y - 140, 110, Math.PI, Math.PI * 1.75);
  ctx.stroke();
  ctx.restore();
}

function drawTerrainBracketDetails(
  ctx: CanvasRenderingContext2D,
  bracket: TerrainBracket,
  palette: ChapterPalette,
  time: number,
  playerX: number
): void {
  const shift = -(playerX - WORLD_WIDTH / 2) * 0.12;
  ctx.save();

  if (bracket === 'HAZARD_TERRAIN') {
    // Hanging wind chains & jagged rampart battlements
    ctx.strokeStyle = palette.platformTop;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 2;
    for (const cx of [190, 480, 810, 1090]) {
      const sway = Math.sin(time * 2.2 + cx * 0.01) * 10;
      ctx.beginPath();
      ctx.moveTo(cx + shift, 0);
      ctx.quadraticCurveTo(cx + shift + sway, 140, cx + shift + sway * 1.6, 260);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = palette.ruinSilhouette;
    for (let x = 20; x < WORLD_WIDTH; x += 140) {
      ctx.fillRect(x + shift, GROUND_Y - 26, 44, 26);
    }
  } else if (bracket === 'HYBRID_ARENA') {
    // Grand cathedral arch & glowing stone braziers
    ctx.strokeStyle = palette.platformTop;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(WORLD_WIDTH / 2 + shift, GROUND_Y - 180, 190, Math.PI, 0);
    ctx.stroke();

    ctx.globalAlpha = 0.9;
    for (const bx of [160, 1120]) {
      const x = bx + shift;
      ctx.fillStyle = palette.platformBody;
      ctx.fillRect(x - 14, GROUND_Y - 42, 28, 42);
      ctx.fillStyle = palette.platformTop;
      ctx.fillRect(x - 18, GROUND_Y - 46, 36, 6);
      const flick = 10 + Math.sin(time * 9 + bx) * 3;
      ctx.fillStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.beginPath();
      ctx.moveTo(x - 10, GROUND_Y - 46);
      ctx.quadraticCurveTo(x, GROUND_Y - 46 - flick * 2.2, x + 10, GROUND_Y - 46);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawDriftingAsh(
  ctx: CanvasRenderingContext2D,
  ashColor: string,
  time: number,
  playerX: number,
  windIntensity: number
): void {
  const shift = -(playerX - WORLD_WIDTH / 2) * 0.14;
  ctx.save();
  ctx.fillStyle = ashColor;
  const windMult = 1 + Math.abs(windIntensity) * 2.2;
  for (const a of ASH_MOTES) {
    const x =
      ((a.seedX + time * a.speedX * windMult + Math.sin(time * 1.2 + a.phase) * 18 + shift) % WORLD_WIDTH +
        WORLD_WIDTH) %
      WORLD_WIDTH;
    const y = (a.seedY + time * a.speedY) % (GROUND_Y - 16);
    ctx.globalAlpha = 0.28 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2.4 + a.phase));
    ctx.beginPath();
    ctx.arc(x, y, a.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlatforms(ctx: CanvasRenderingContext2D, platforms: Platform[], palette: ChapterPalette): void {
  ctx.save();
  ctx.fillStyle = palette.platformBody;
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);
  ctx.fillStyle = palette.platformTop;
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 5);

  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1.5;
  for (let x = 40; x < WORLD_WIDTH; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 5);
    ctx.lineTo(x - 12, WORLD_HEIGHT);
    ctx.stroke();
  }

  for (const plat of platforms) {
    ctx.fillStyle = palette.platformBody;
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
    ctx.fillStyle = palette.platformTop;
    ctx.fillRect(plat.x, plat.y, plat.w, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(plat.x + 12, plat.y + plat.h, 8, 12);
    ctx.fillRect(plat.x + plat.w - 20, plat.y + plat.h, 8, 12);
  }
  ctx.restore();
}

function drawShrine(
  ctx: CanvasRenderingContext2D,
  shrine: MoonShrine,
  time: number,
  px: number,
  py: number
): void {
  const sx = shrine.x;
  const sy = shrine.y;
  const dist = Math.hypot(px - sx, py - sy);
  const pulse = 0.65 + 0.35 * Math.sin(time * 3.5);

  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(sx - 18, sy - 10, 36, 10);
  ctx.fillStyle = '#334155';
  ctx.fillRect(sx - 10, sy - 46, 20, 36);

  if (!shrine.used) {
    ctx.shadowBlur = 18;
    ctx.shadowColor = '#7dd3fc';
    ctx.fillStyle = `rgba(186, 230, 253, ${pulse})`;
    ctx.beginPath();
    ctx.arc(sx, sy - 64 + Math.sin(time * 3) * 4, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (dist < 90) {
      ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText('Moon Shrine · Auto-Heals on Touch', sx, sy - 86);
    }
  } else {
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(sx, sy - 60, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHazard(ctx: CanvasRenderingContext2D, h: ActiveHazard, time: number): void {
  const isTelegraph = h.telegraphTimer > 0;
  ctx.save();

  switch (h.kind) {
    case 'CURSED_SIGILS':
    case 'SPIRE_LIGHTNING': {
      const col = h.kind === 'SPIRE_LIGHTNING' ? '#fb7185' : '#5eead4';
      if (isTelegraph) {
        const blink = 0.22 + 0.25 * Math.sin(time * 26);
        ctx.fillStyle = h.kind === 'SPIRE_LIGHTNING' ? `rgba(251, 113, 133, ${blink})` : `rgba(94, 234, 212, ${blink})`;
        ctx.fillRect(h.x - h.width / 2, GROUND_Y - 12, h.width, 12);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(h.x - h.width / 2, GROUND_Y);
        ctx.lineTo(h.x - h.width / 2, h.kind === 'SPIRE_LIGHTNING' ? 0 : GROUND_Y - 180);
        ctx.moveTo(h.x + h.width / 2, GROUND_Y);
        ctx.lineTo(h.x + h.width / 2, h.kind === 'SPIRE_LIGHTNING' ? 0 : GROUND_Y - 180);
        ctx.stroke();
      } else {
        const topY = h.kind === 'SPIRE_LIGHTNING' ? 0 : GROUND_Y - h.height;
        const grad = ctx.createLinearGradient(h.x - h.width / 2, 0, h.x + h.width / 2, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, col);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(h.x - h.width / 2, topY, h.width, GROUND_Y - topY);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(h.x - 4, topY, 8, GROUND_Y - topY);
      }
      break;
    }

    case 'REFRACTION_BOLTS': {
      if (isTelegraph) {
        ctx.strokeStyle = `rgba(186, 230, 253, ${(0.35 + 0.35 * Math.sin(time * 28)).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.moveTo(0, h.y);
        ctx.lineTo(WORLD_WIDTH, h.y);
        ctx.stroke();
      } else {
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#7dd3fc';
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(h.x - 38, h.y - 5, 76, 10);
      }
      break;
    }

    case 'DRIFTING_MIASMA': {
      const alpha = isTelegraph ? 0.22 : 0.48;
      ctx.fillStyle = `rgba(192, 132, 252, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(h.x, h.y, h.width * 0.5, h.height * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!isTelegraph) {
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      break;
    }

    case 'ECLIPSE_METEORS': {
      if (isTelegraph) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(h.x, GROUND_Y - 4, h.width * 0.5, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Descending star indicator
        const pct = 1 - h.telegraphTimer / Math.max(0.01, h.maxTelegraph);
        const starY = -30 + pct * (GROUND_Y + 10);
        ctx.fillStyle = '#fbbf24';
        ctx.shadowBlur = 16;
        ctx.shadowColor = '#f59e0b';
        ctx.beginPath();
        ctx.arc(h.x, starY, 13, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.75)';
        ctx.beginPath();
        ctx.arc(h.x, GROUND_Y - 12, h.width * 0.55, Math.PI, 0);
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}

function drawGroundShockwave(ctx: CanvasRenderingContext2D, gw: GroundShockwave): void {
  const alpha = Math.max(0, gw.life / gw.maxLife);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowBlur = 12;
  ctx.shadowColor = gw.color;

  // Sharp rising crest wave
  ctx.fillStyle = gw.color;
  ctx.beginPath();
  ctx.moveTo(gw.x - gw.width * 0.5, gw.y);
  ctx.quadraticCurveTo(gw.x, gw.y - gw.height * 1.45, gw.x + gw.width * 0.5, gw.y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gw.x - gw.width * 0.42, gw.y - 2);
  ctx.quadraticCurveTo(gw.x, gw.y - gw.height * 1.3, gw.x + gw.width * 0.42, gw.y - 2);
  ctx.stroke();
  ctx.restore();
}

function drawBladeTrail(ctx: CanvasRenderingContext2D, trail: PlayerState['bladeTrail']): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const prev = trail[i - 1];
    const curr = trail[i];
    ctx.globalAlpha = curr.alpha * 0.7;
    ctx.strokeStyle = curr.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = curr.color;
    ctx.lineWidth = 2 + curr.alpha * 4;
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();
  }
  ctx.restore();
}

interface StickmanRenderParams {
  x: number;
  y: number;
  facing: 1 | -1;
  animTime: number;
  vx: number;
  vy: number;
  grounded: boolean;
  squashX: number;
  squashY: number;
  attackProgress: number;
  hitFlash: boolean;
  defeated: boolean;
  defeatTimer: number;
  phase: MoonPhase;
  alpha: number;
  isGhost: boolean;
  equippedSkin: string;
  ultState: 'NONE' | 'WINDUP' | 'EXECUTE';
  time: number;
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  time: number,
  equippedSkin: string
): void {
  if (player.invulnTimer > 0 && Math.floor(time * 24) % 2 === 0 && player.hitFlashTimer <= 0) {
    ctx.save();
    ctx.globalAlpha = 0.45;
  } else {
    ctx.save();
  }

  const phaseCfg = MOON_PHASE_CONFIG[player.moonPhase];
  const isRonin = equippedSkin === 'Ronin Straw Hat';
  const isMage = equippedSkin === 'Violet Skull Mage';

  // Character-Specific Power Auras
  if (isRonin && !player.defeated) {
    // Straw Hat: Golden Wind & Crop Aura
    ctx.save();
    const auraAlpha = player.ultState === 'WINDUP' ? 0.52 : 0.24;
    ctx.strokeStyle = `rgba(251, 191, 36, ${auraAlpha})`;
    ctx.lineWidth = player.ultState === 'WINDUP' ? 2.6 : 1.6;
    const rad = player.ultState === 'WINDUP' ? 38 + Math.sin(time * 16) * 4 : 32 + Math.sin(time * 3) * 2.5;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y - 4, rad, 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Swirling crop chaff / harvest leaf motes
    for (let i = 0; i < 5; i++) {
      const ang = time * 2.4 + i * ((Math.PI * 2) / 5);
      const lx = player.x + Math.cos(ang) * 28;
      const ly = player.y - 26 + Math.sin(ang * 1.4) * 14;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang + 0.6);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 191, 36, 0.72)' : 'rgba(134, 239, 172, 0.68)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  } else if (isMage && !player.defeated) {
    // Violet Skull Mage: Arcane Violet Sigil & Floating Wisps
    ctx.save();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y - 4, 30 + Math.sin(time * 3.2) * 2, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 4; i++) {
      const ang = time * 2.0 + i * (Math.PI * 0.5);
      const wx = player.x + Math.cos(ang) * 24;
      const wy = player.y - 34 + Math.sin(ang * 1.6) * 12;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(192, 132, 252, 0.65)' : 'rgba(248, 113, 113, 0.55)';
      ctx.beginPath();
      ctx.arc(wx, wy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 1. Multi-segment Spring Cloak with Glowing Rim Lighting
  if (player.cloak.length >= 2) {
    ctx.save();
    ctx.beginPath();
    const first = player.cloak[0];
    ctx.moveTo(first.x, first.y - 3);
    for (let i = 1; i < player.cloak.length; i++) {
      const n = player.cloak[i];
      ctx.lineTo(n.x, n.y - (3 + i * 1.35));
    }
    for (let i = player.cloak.length - 1; i >= 0; i--) {
      const n = player.cloak[i];
      ctx.lineTo(n.x, n.y + (5 + i * 2.1));
    }
    ctx.closePath();
    ctx.fillStyle =
      player.hitFlashTimer > 0
        ? '#ffffff'
        : isMage
          ? '#1e1035'
          : isRonin
            ? '#181410'
            : '#0b0f1a';
    ctx.fill();

    const rim =
      player.hitFlashTimer > 0
        ? '#fda4af'
        : isMage
          ? '#c084fc'
          : isRonin
            ? '#fbbf24'
            : phaseCfg.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = rim;
    ctx.strokeStyle = rim;
    ctx.globalAlpha *= 0.85;
    ctx.lineWidth = 1.9;
    ctx.stroke();
    ctx.restore();
  }

  // 2. Stickman Silhouette with Phase-Specific Pose & Character Details
  const attackProgress =
    player.attackTimer > 0 ? 1 - player.attackTimer / Math.max(0.01, player.attackDuration) : -1;

  drawStickmanBody(ctx, {
    x: player.x,
    y: player.y,
    facing: player.facing,
    animTime: player.animTime,
    vx: player.vx,
    vy: player.vy,
    grounded: player.grounded,
    squashX: player.squashX,
    squashY: player.squashY,
    attackProgress,
    hitFlash: player.hitFlashTimer > 0,
    defeated: player.defeated,
    defeatTimer: player.defeatTimer,
    phase: player.moonPhase,
    alpha: 1,
    isGhost: false,
    equippedSkin,
    ultState: player.ultState,
    time,
  });

  ctx.restore();
}

function drawStickmanBody(ctx: CanvasRenderingContext2D, p: StickmanRenderParams): void {
  const phaseCfg = MOON_PHASE_CONFIG[p.phase];
  const isRonin = p.equippedSkin === 'Ronin Straw Hat';
  const isMage = p.equippedSkin === 'Violet Skull Mage';
  const bodyColor = p.isGhost ? phaseCfg.color : p.hitFlash ? '#ffffff' : isMage ? '#120824' : '#06080e';
  const rimColor = p.isGhost
    ? phaseCfg.color
    : p.hitFlash
      ? '#fecdd3'
      : isMage
        ? '#c084fc'
        : isRonin
          ? '#fbbf24'
          : phaseCfg.color;

  ctx.save();
  ctx.globalAlpha *= p.alpha;
  ctx.translate(p.x, p.y);
  ctx.scale(p.squashX, p.squashY);

  if (p.defeated) {
    const slump = Math.min(1, p.defeatTimer * 1.8);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(-p.facing * 12, -4);
    ctx.lineTo(-p.facing * 20, -2);
    ctx.moveTo(0, -14);
    ctx.lineTo(p.facing * 8, -3);
    ctx.stroke();

    const headX = p.facing * (8 + slump * 10);
    const headY = -28 + slump * 10;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(headX * 0.7, headY + 6);
    ctx.stroke();

    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(headX * 0.5, headY + 10);
    ctx.lineTo(headX + p.facing * 6, -2);
    ctx.stroke();

    ctx.fillStyle = '#07090f';
    ctx.beginPath();
    ctx.arc(headX, headY, 9.5, 0, Math.PI * 2);
    ctx.fill();

    const maskX = p.facing * (18 + slump * 8);
    const maskY = -5;
    ctx.save();
    ctx.translate(maskX, maskY);
    ctx.rotate(p.facing * 0.45);
    drawSadMask(ctx, p.facing, true);
    ctx.restore();

    ctx.save();
    ctx.translate(maskX - p.facing * 6, maskY - 7);
    ctx.rotate(-p.facing * 0.5);
    if (isRonin) {
      drawStrawHat(ctx, p.facing);
    } else if (isMage) {
      drawFloatingSkull(ctx, p.time);
    } else {
      drawThinCrown(ctx, phaseCfg.color);
    }
    ctx.restore();

    ctx.restore();
    return;
  }

  const speed = Math.abs(p.vx);
  const running = p.grounded && speed > 25 && p.ultState === 'NONE';

  let phaseLeanBias = 0;
  let phaseHipDrop = 0;
  let phaseStanceWidth = 7;
  if (p.ultState === 'WINDUP') {
    phaseLeanBias = 0.22 * p.facing;
    phaseHipDrop = 6;
    phaseStanceWidth = 12;
  } else if (p.phase === 'CRESCENT') {
    phaseLeanBias = 0.14 * p.facing;
    phaseHipDrop = 2.5;
    phaseStanceWidth = 8;
  } else if (p.phase === 'HALF') {
    phaseLeanBias = 0.04 * p.facing;
    phaseHipDrop = 0;
    phaseStanceWidth = 7;
  } else {
    phaseLeanBias = -0.05 * p.facing;
    phaseHipDrop = 2;
    phaseStanceWidth = 11;
  }

  const lean =
    (p.grounded ? Math.min(0.24, speed / 1350) * p.facing : (p.vx / 1800) * 0.25) +
    (running ? phaseLeanBias * 0.5 : phaseLeanBias);

  const hipY =
    p.grounded
      ? -24 + phaseHipDrop - (p.ultState === 'WINDUP' ? 0 : Math.abs(Math.sin(p.animTime * 2)) * (running ? 2.6 : 0.6))
      : -25;
  const hipX = 0;
  const shoulderX = hipX + Math.sin(lean) * 24;
  const shoulderY = hipY - Math.cos(lean) * 24;
  const headX = shoulderX + Math.sin(lean) * 11;
  const headY = shoulderY - 11;

  let lFootX = -phaseStanceWidth;
  let lFootY = 0;
  let rFootX = phaseStanceWidth;
  let rFootY = 0;
  let lKneeX = -phaseStanceWidth * 0.5;
  let lKneeY = -12;
  let rKneeX = phaseStanceWidth * 0.5;
  let rKneeY = -12;

  if (!p.grounded) {
    const rise = p.vy < 0;
    lFootX = -p.facing * (rise ? 10 : 12);
    lFootY = rise ? -6 : -3;
    lKneeX = -p.facing * 2;
    lKneeY = -15;
    rFootX = p.facing * (rise ? 8 : 6);
    rFootY = rise ? -10 : -1;
    rKneeX = p.facing * 12;
    rKneeY = rise ? -19 : -12;
  } else if (running) {
    const t = p.animTime * 1.15;
    const stride = p.phase === 'CRESCENT' ? 16 : 14;
    lFootX = Math.sin(t) * stride;
    lFootY = Math.min(0, -Math.cos(t) * 7);
    rFootX = Math.sin(t + Math.PI) * stride;
    rFootY = Math.min(0, -Math.cos(t + Math.PI) * 7);
    lKneeX = (hipX + lFootX) * 0.5 + p.facing * 5;
    lKneeY = (hipY + lFootY) * 0.5 - 2;
    rKneeX = (hipX + rFootX) * 0.5 + p.facing * 5;
    rKneeY = (hipY + rFootY) * 0.5 - 2;
  } else {
    const breathe = Math.sin(p.animTime * 0.35) * 0.8;
    lKneeX = -phaseStanceWidth * 0.6 + p.facing * 2;
    rKneeX = phaseStanceWidth * 0.6 + p.facing * 2;
    lKneeY = -12 + breathe * 0.3;
    rKneeY = -12 + breathe * 0.3;
  }

  const drawLimb = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, w: number) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowBlur = p.isGhost ? 0 : 7;
    ctx.shadowColor = rimColor;
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = w + 2.3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
  };

  drawLimb(hipX, hipY, lKneeX, lKneeY, lFootX, lFootY, 3.6);
  drawLimb(hipX, hipY, rKneeX, rKneeY, rFootX, rFootY, 3.8);

  // Torso with glowing rim
  ctx.lineCap = 'round';
  ctx.shadowBlur = p.isGhost ? 0 : 7;
  ctx.shadowColor = rimColor;
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 6.6;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(shoulderX, shoulderY);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(shoulderX, shoulderY);
  ctx.stroke();

  // Katana Scabbard at hip for Default (Melancholic Blade) & Field Tempest (Straw Hat)
  if (!isMage && !p.isGhost) {
    ctx.save();
    ctx.strokeStyle = isRonin ? '#92400e' : '#334155';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(hipX - p.facing * 20, hipY + 8);
    ctx.lineTo(hipX + p.facing * 14, hipY - 4);
    ctx.stroke();
    ctx.strokeStyle = isRonin ? '#fbbf24' : '#cbd5e1';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(hipX + p.facing * 12, hipY - 3);
    ctx.lineTo(hipX + p.facing * 16, hipY - 5);
    ctx.stroke();
    ctx.restore();
  }

  // Arm & Weapon Stances
  let handX = shoulderX + p.facing * 12;
  let handY = shoulderY + 12;
  let elbowX = shoulderX + p.facing * 5;
  let elbowY = shoulderY + 8;
  let bladeAngle = p.facing === 1 ? 0.55 : Math.PI - 0.55;
  let offHandX = shoulderX - p.facing * 9;
  let offHandY = shoulderY + 11;

  if (p.ultState === 'WINDUP') {
    // Standing still gripping the katana scabbard & hilt
    offHandX = hipX + p.facing * 8;
    offHandY = hipY - 2;
    handX = hipX + p.facing * 14;
    handY = hipY - 4;
    elbowX = shoulderX + p.facing * 2;
    elbowY = shoulderY + 12;
  } else if (p.attackProgress >= 0) {
    const swing = -1.25 + p.attackProgress * 2.6;
    bladeAngle = p.facing === 1 ? swing : Math.PI - swing;
    handX = shoulderX + Math.cos(bladeAngle) * 16;
    handY = shoulderY + Math.sin(bladeAngle) * 16;
    elbowX = (shoulderX + handX) * 0.5;
    elbowY = (shoulderY + handY) * 0.5 - 2;
    if (p.phase === 'FULL') {
      offHandX = handX - p.facing * 3;
      offHandY = handY + 2;
    }
  } else if (isMage) {
    // Tongkat Staff poised forward/upright
    handX = shoulderX + p.facing * 12;
    handY = shoulderY + 5;
    elbowX = shoulderX + p.facing * 6;
    elbowY = shoulderY + 9;
    bladeAngle = p.facing === 1 ? -1.12 : Math.PI + 1.12;
    offHandX = shoulderX - p.facing * 8;
    offHandY = shoulderY + 8;
  } else if (running) {
    const armSwing = Math.cos(p.animTime * 1.15) * 8;
    handX = shoulderX - p.facing * 6 + armSwing * 0.35;
    handY = shoulderY + 13;
    elbowX = shoulderX - p.facing * 4;
    elbowY = shoulderY + 7;
    bladeAngle = p.facing === 1 ? 2.45 : Math.PI - 2.45;
  } else if (p.phase === 'CRESCENT') {
    handX = shoulderX - p.facing * 6;
    handY = shoulderY + 13;
    elbowX = shoulderX - p.facing * 4;
    elbowY = shoulderY + 7;
    bladeAngle = p.facing === 1 ? 2.55 : Math.PI - 2.55;
    offHandX = shoulderX + p.facing * 12;
    offHandY = shoulderY + 7;
  } else if (p.phase === 'HALF') {
    handX = shoulderX + p.facing * 14;
    handY = shoulderY + 6;
    elbowX = shoulderX + p.facing * 7;
    elbowY = shoulderY + 9;
    bladeAngle = p.facing === 1 ? -0.18 : Math.PI + 0.18;
    offHandX = shoulderX - p.facing * 10;
    offHandY = shoulderY + 8;
  } else {
    handX = shoulderX + p.facing * 7;
    handY = shoulderY - 4;
    elbowX = shoulderX + p.facing * 9;
    elbowY = shoulderY + 5;
    bladeAngle = p.facing === 1 ? -2.3 : Math.PI + 2.3;
    offHandX = handX - p.facing * 2;
    offHandY = handY + 3;
  }

  // Off-arm
  drawLimb(shoulderX, shoulderY, (shoulderX + offHandX) * 0.5, shoulderY + 6, offHandX, offHandY, 3.0);

  // Weapon: Tongkat Staff (Mage) OR Moon Blade (Default & Straw Hat)
  if (!p.isGhost) {
    if (isMage) {
      drawTongkatStaff(ctx, handX, handY, bladeAngle, p.attackProgress >= 0, p.time);
    } else if (p.ultState === 'WINDUP') {
      const glint = 0.5 + 0.5 * Math.sin(p.time * 28);
      ctx.save();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.globalAlpha = glint;
      ctx.beginPath();
      ctx.moveTo(handX - 7, handY);
      ctx.lineTo(handX + 7, handY);
      ctx.moveTo(handX, handY - 7);
      ctx.lineTo(handX, handY + 7);
      ctx.stroke();
      ctx.restore();
    } else {
      const bladeLen = p.phase === 'HALF' ? 40 : p.phase === 'FULL' ? 38 : 30;
      const tipX = handX + Math.cos(bladeAngle) * bladeLen;
      const tipY = handY + Math.sin(bladeAngle) * bladeLen;
      ctx.strokeStyle = isRonin ? '#fbbf24' : phaseCfg.color;
      ctx.lineWidth = p.phase === 'FULL' ? 3.8 : 2.5;
      ctx.shadowBlur = p.attackProgress >= 0 ? 14 : 7;
      ctx.shadowColor = isRonin ? '#f59e0b' : phaseCfg.color;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }

  // Weapon arm
  drawLimb(shoulderX, shoulderY, elbowX, elbowY, handX, handY, 3.2);

  // Head Silhouette
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(headX, headY, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!p.isGhost) {
    if (isMage) {
      // Violet Hood + Glowing Red Eyes + Floating Skull above head
      ctx.save();
      ctx.fillStyle = '#2e1065';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(headX - p.facing * 1.2, headY - 1, 10.6, Math.PI * 0.75, Math.PI * 2.25);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(headX + p.facing * 2.5, headY + 0.5);
      drawMageRedEyes(ctx, p.facing, p.time);
      ctx.restore();

      ctx.save();
      ctx.translate(headX - p.facing * 2, headY - 22 + Math.sin(p.time * 4.2) * 3.2);
      drawFloatingSkull(ctx, p.time);
      ctx.restore();
    } else if (isRonin) {
      // Calm, focused expression + Conical Straw Hat (Topi Sawah)
      ctx.save();
      ctx.translate(headX + p.facing * 2.5, headY + 0.5);
      drawCalmFocusedFace(ctx, p.facing);
      ctx.restore();

      ctx.save();
      ctx.translate(headX, headY - 7.5);
      ctx.rotate(lean * 0.65 + p.facing * 0.06);
      drawStrawHat(ctx, p.facing);
      ctx.restore();
    } else {
      // Default: Sad Porcelain Mask + Thin Crown
      ctx.save();
      ctx.translate(headX + p.facing * 2.5, headY + 0.5);
      drawSadMask(ctx, p.facing, false);
      ctx.restore();

      ctx.save();
      ctx.translate(headX, headY - 10.5);
      ctx.rotate(lean * 0.9 - p.facing * 0.08);
      drawThinCrown(ctx, phaseCfg.color);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawTongkatStaff(
  ctx: CanvasRenderingContext2D,
  handX: number,
  handY: number,
  angle: number,
  swinging: boolean,
  time: number
): void {
  const backX = handX - Math.cos(angle) * 16;
  const backY = handY - Math.sin(angle) * 16;
  const tipX = handX + Math.cos(angle) * 36;
  const tipY = handY + Math.sin(angle) * 36;

  ctx.save();
  // Dark carved wooden/obsidian shaft
  ctx.strokeStyle = '#581c87';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(backX, backY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(backX, backY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Ornate crescent prong + glowing crimson-violet crystal orb
  const pulse = 0.8 + 0.2 * Math.sin(time * 7);
  ctx.shadowBlur = swinging ? 18 : 12;
  ctx.shadowColor = '#a855f7';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(tipX, tipY, 6.5, angle - 1.3, angle + 1.3);
  ctx.stroke();

  ctx.fillStyle = '#e879f9';
  ctx.beginPath();
  ctx.arc(tipX, tipY, 4.4 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fecdd3';
  ctx.beginPath();
  ctx.arc(tipX, tipY, 2.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCalmFocusedFace(ctx: CanvasRenderingContext2D, facing: 1 | -1): void {
  // Calm, serene pale face with focused eyebrows & steady mouth
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.6, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const eyeOffset = facing * 1.4;
  // Calm horizontal level eyes
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3.4 + eyeOffset, -1.6);
  ctx.lineTo(-0.8 + eyeOffset, -1.6);
  ctx.moveTo(0.8 + eyeOffset, -1.6);
  ctx.lineTo(3.4 + eyeOffset, -1.6);
  ctx.stroke();

  // Sharp amber-slate pupils
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.arc(-2.0 + eyeOffset, -1.4, 0.9, 0, Math.PI * 2);
  ctx.arc(2.1 + eyeOffset, -1.4, 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Composed flat mouth
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-1.8 + eyeOffset, 4.0);
  ctx.lineTo(1.8 + eyeOffset, 4.0);
  ctx.stroke();
}

function drawMageRedEyes(ctx: CanvasRenderingContext2D, facing: 1 | -1, time: number): void {
  // Shadowed abyssal face with two piercing glowing red eyes
  ctx.fillStyle = '#090312';
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.5, 8.0, 0, 0, Math.PI * 2);
  ctx.fill();

  const eyeOffset = facing * 1.5;
  const glow = 0.8 + 0.2 * Math.sin(time * 8);
  ctx.save();
  ctx.shadowBlur = 10;
  ctx.shadowColor = '#ef4444';
  ctx.fillStyle = `rgba(248, 113, 113, ${glow.toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(-2.1 + eyeOffset, -1.2, 1.8, 1.1, -0.15, 0, Math.PI * 2);
  ctx.ellipse(2.2 + eyeOffset, -1.2, 1.8, 1.1, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-2.1 + eyeOffset, -1.2, 0.55, 0, Math.PI * 2);
  ctx.arc(2.2 + eyeOffset, -1.2, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFloatingSkull(ctx: CanvasRenderingContext2D, time: number): void {
  ctx.save();
  // Violet spectral aura around floating skull
  ctx.shadowBlur = 12;
  ctx.shadowColor = '#a855f7';
  ctx.fillStyle = 'rgba(168, 85, 247, 0.24)';
  ctx.beginPath();
  ctx.arc(0, 0, 10.5 + Math.sin(time * 5) * 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Bone cranium & jaw
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f3e8ff';
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, -1, 6.2, Math.PI * 0.85, Math.PI * 2.15);
  ctx.lineTo(3.5, 5.5);
  ctx.lineTo(-3.5, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hollow eye sockets with crimson sparks
  ctx.fillStyle = '#1e1035';
  ctx.beginPath();
  ctx.arc(-2.1, -0.8, 1.5, 0, Math.PI * 2);
  ctx.arc(2.1, -0.8, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(-2.1, -0.8, 0.75, 0, Math.PI * 2);
  ctx.arc(2.1, -0.8, 0.75, 0, Math.PI * 2);
  ctx.fill();

  // Jaw teeth ticks
  ctx.strokeStyle = '#4c1d95';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-1.5, 3.6);
  ctx.lineTo(-1.5, 5.4);
  ctx.moveTo(0, 3.6);
  ctx.lineTo(0, 5.4);
  ctx.moveTo(1.5, 3.6);
  ctx.lineTo(1.5, 5.4);
  ctx.stroke();
  ctx.restore();
}

function drawStrawHat(ctx: CanvasRenderingContext2D, facing: 1 | -1): void {
  // Conical woven rice straw hat (Topi Sawah / Ronin Kasa)
  ctx.save();
  // Chin cord hanging slightly behind
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-facing * 5, 4);
  ctx.lineTo(-facing * 8, 12);
  ctx.stroke();

  // Wide conical straw brim
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-22, 4);
  ctx.quadraticCurveTo(0, -17, 0, -16);
  ctx.quadraticCurveTo(0, -17, 22, 4);
  ctx.quadraticCurveTo(0, 7, -22, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Woven radial straw ribs
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1;
  for (const rx of [-14, -7, 0, 7, 14]) {
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(rx, 4.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSadMask(ctx: CanvasRenderingContext2D, facing: 1 | -1, cracked: boolean): void {
  ctx.fillStyle = '#f1f5f9';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.8, 8.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  const eyeOffset = facing * 1.4;
  ctx.beginPath();
  ctx.moveTo(-3.4 + eyeOffset, -1.8);
  ctx.quadraticCurveTo(-2 + eyeOffset, -0.2, -0.8 + eyeOffset, -2.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.8 + eyeOffset, -2.2);
  ctx.quadraticCurveTo(2.1 + eyeOffset, -0.2, 3.5 + eyeOffset, -1.8);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(100, 116, 139, 0.7)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-2.1 + eyeOffset, 0.2);
  ctx.lineTo(-2.3 + eyeOffset, 3.6);
  ctx.moveTo(2.2 + eyeOffset, 0.2);
  ctx.lineTo(2.4 + eyeOffset, 3.6);
  ctx.stroke();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(eyeOffset, 5.2, 2.1, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  if (cracked) {
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, -7);
    ctx.lineTo(1, -1);
    ctx.lineTo(-1, 4);
    ctx.stroke();
  }
}

function drawThinCrown(ctx: CanvasRenderingContext2D, accentColor: string): void {
  ctx.strokeStyle = '#fde68a';
  ctx.fillStyle = accentColor;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  ctx.moveTo(-7.5, 2);
  ctx.lineTo(-8.5, -5.5);
  ctx.lineTo(-3.5, -1);
  ctx.lineTo(0, -8.5);
  ctx.lineTo(3.5, -1);
  ctx.lineTo(8.5, -5.5);
  ctx.lineTo(7.5, 2);
  ctx.closePath();
  ctx.stroke();
}

function drawSlashArc(ctx: CanvasRenderingContext2D, arc: SlashArcEffect): void {
  const cfg = MOON_PHASE_CONFIG[arc.phase];
  const progress = 1 - arc.life / arc.maxLife;
  const alpha = Math.max(0, 1 - progress);

  ctx.save();
  ctx.translate(arc.x, arc.y);
  if (arc.facing === -1) {
    ctx.scale(-1, 1);
  }
  ctx.globalAlpha = alpha;
  const startAngle = -cfg.arcSpread * 0.56 + arc.angleOffset;
  const endAngle = cfg.arcSpread * 0.56 + arc.angleOffset;
  const innerRadius = arc.radius * (arc.phase === 'FULL' ? 0.64 : 0.76);

  // Outer glowing aura
  ctx.shadowBlur = arc.isBurst ? 34 : 22;
  ctx.shadowColor = cfg.color;
  ctx.fillStyle = cfg.color;
  ctx.beginPath();
  ctx.arc(0, 0, arc.radius, startAngle, endAngle);
  ctx.arc(-14, 0, innerRadius, endAngle, startAngle, true);
  ctx.closePath();
  ctx.fill();

  // Bright glowing inner rim
  ctx.strokeStyle = '#ffffff';
  ctx.shadowBlur = 12;
  ctx.shadowColor = '#ffffff';
  ctx.lineWidth = arc.isBurst ? 3.5 : 2.2;
  ctx.beginPath();
  ctx.arc(-14, 0, innerRadius, startAngle, endAngle);
  ctx.stroke();

  // Razor outer edge
  ctx.lineWidth = arc.isBurst ? 4.2 : 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, arc.radius, startAngle, endAngle);
  ctx.stroke();

  ctx.restore();
}

function drawProjectile(ctx: CanvasRenderingContext2D, proj: ProjectileEntity, time: number): void {
  ctx.save();
  for (let i = 0; i < proj.trail.length; i++) {
    const pt = proj.trail[i];
    const ratio = (i + 1) / (proj.trail.length + 1);
    ctx.globalAlpha = ratio * 0.45;
    ctx.fillStyle = proj.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, proj.radius * ratio * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  ctx.shadowBlur = 14;
  ctx.shadowColor = proj.color;

  // Parryable indicator ring on enemy projectiles
  if (!proj.fromPlayer && proj.parryable) {
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius + 4 + Math.sin(time * 20) * 1.6, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (proj.isRing) {
    // Mirror Specter hollow lunar ring
    const waiting = (proj.delayedTimer ?? 0) > 0;
    ctx.strokeStyle = proj.color;
    ctx.lineWidth = waiting ? 3.5 : 4.2;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius * (waiting ? 1.15 + Math.sin(time * 24) * 0.12 : 1), 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = proj.color;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGlowingEyes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  color: string,
  size = 2.6,
  spread = 4.5
): void {
  ctx.save();
  ctx.shadowBlur = 10;
  ctx.shadowColor = color;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x + facing * 2 - spread * 0.5, y, size, size * 0.6, -facing * 0.2, 0, Math.PI * 2);
  ctx.ellipse(x + facing * 2 + spread * 0.5, y, size, size * 0.6, -facing * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number, isRonin: boolean): void {
  const flash = e.hitFlashTimer > 0;
  const recovering = e.aiState === 'RECOVER';
  const windupGlow = e.aiState === 'WINDUP' || e.aiState === 'BEAM_WINDUP';
  const hpRatio = Math.max(0, e.hp / Math.max(1, e.maxHp));
  const execReady = isRonin && hpRatio <= 0.15 && e.hp > 0;

  ctx.save();
  ctx.translate(e.x, e.y);

  // Hit recoil stagger tilt when struck
  if (flash) {
    ctx.rotate(-e.facing * 0.1);
    ctx.scale(0.95, 1.06);
  }

  // Punish window ring when recovering
  if (recovering) {
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, -e.height * 0.5, e.width * 0.65, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Ronin Iaijutsu Execution Mark when enemy HP <= 15%
  if (execReady) {
    ctx.save();
    const pulse = 1 + Math.sin(time * 18) * 0.12;
    ctx.strokeStyle = '#fbbf24';
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#f59e0b';
    ctx.lineWidth = 2;
    const cy = -e.height * 0.55;
    ctx.beginPath();
    ctx.moveTo(-14 * pulse, cy);
    ctx.lineTo(0, cy - 14 * pulse);
    ctx.lineTo(14 * pulse, cy);
    ctx.lineTo(0, cy + 14 * pulse);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  if (!e.isBoss && e.hp < e.maxHp) {
    const bw = Math.max(32, e.width);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(-bw / 2, -e.height - 16, bw, 4.5);
    ctx.fillStyle = execReady ? '#fbbf24' : '#fb7185';
    ctx.fillRect(-bw / 2, -e.height - 16, bw * hpRatio, 4.5);
  }

  switch (e.kind) {
    case 'WISP': {
      const bob = Math.sin(time * 6 + e.hoverOffset) * 5;
      ctx.translate(0, -24 + bob);
      const trim = flash ? '#ffffff' : windupGlow ? '#fde047' : '#38bdf8';
      const wingSpread = windupGlow ? 19 : e.aiState === 'ATTACK' ? 8 : 13;

      // Tattered shroud tails
      ctx.fillStyle = flash ? '#ffffff' : '#08101c';
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.quadraticCurveTo(wingSpread, -6, 12, 12);
      ctx.lineTo(6, 22 + Math.sin(time * 14) * 4);
      ctx.lineTo(1, 14);
      ctx.lineTo(-5, 23 + Math.cos(time * 14) * 4);
      ctx.lineTo(-12, 12);
      ctx.quadraticCurveTo(-wingSpread, -6, 0, -20);
      ctx.fill();
      ctx.stroke();

      // Inner spirit cowl hood & wing fins
      ctx.fillStyle = flash ? '#ffffff' : '#0f1f36';
      ctx.beginPath();
      ctx.arc(0, -5, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawGlowingEyes(ctx, e.facing * 2, -5, e.facing, windupGlow ? '#fef08a' : '#7dd3fc', 2.4, 4.2);
      break;
    }

    case 'LANCER': {
      const stride = Math.sin(e.animTime * 1.4) * 7;
      const body = flash ? '#ffffff' : '#080b12';
      const trim = windupGlow ? '#fde047' : recovering ? '#fbbf24' : '#38bdf8';

      if (windupGlow) {
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(e.facing * 18, -32);
        ctx.lineTo(e.facing * 250, -32);
        ctx.stroke();
        ctx.restore();
      }

      // Trailing shoulder cloak
      ctx.fillStyle = flash ? '#ffffff' : '#0f172a';
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(e.facing * 3, -46);
      ctx.lineTo(-e.facing * (18 + Math.sin(e.animTime) * 3), -18);
      ctx.lineTo(-e.facing * 6, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Articulated legs & crouched torso
      ctx.strokeStyle = trim;
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(-e.facing * 4, -12);
      ctx.lineTo(-7 + stride, 0);
      ctx.moveTo(0, -24);
      ctx.lineTo(e.facing * 5, -12);
      ctx.lineTo(7 - stride, 0);
      ctx.moveTo(0, -24);
      ctx.lineTo(e.facing * 6, -48);
      ctx.stroke();

      // Horned visor helm
      ctx.fillStyle = body;
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.facing * 7, -55, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(e.facing * 4, -62);
      ctx.lineTo(-e.facing * 2, -71);
      ctx.stroke();

      drawGlowingEyes(ctx, e.facing * 8, -55, e.facing, windupGlow ? '#fef08a' : '#7dd3fc', 2.2, 3.8);

      // Articulated arm & Long Moon Lance with limb telegraphing
      const spearBack = windupGlow ? -e.facing * 22 : e.aiState === 'ATTACK' ? e.facing * 18 : 0;
      const thrustX = e.aiState === 'ATTACK' ? e.facing * 56 : windupGlow ? e.facing * 16 : e.facing * 38;
      ctx.strokeStyle = trim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(e.facing * 5, -45);
      ctx.lineTo(spearBack - e.facing * 8, -32);
      ctx.stroke();

      ctx.strokeStyle = windupGlow ? '#fef08a' : '#e2e8f0';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(spearBack - e.facing * 18, -32);
      ctx.lineTo(thrustX, -32);
      ctx.stroke();

      ctx.fillStyle = trim;
      ctx.beginPath();
      ctx.moveTo(thrustX + e.facing * 14, -32);
      ctx.lineTo(thrustX, -37);
      ctx.lineTo(thrustX, -27);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'WARDEN_KNIGHT': {
      const step = Math.sin(e.animTime * 0.85) * 4;
      const body = flash ? '#ffffff' : '#080b12';
      const trim = e.armorBrokenTimer > 0 ? '#fda4af' : windupGlow ? '#fde047' : '#cbd5e1';

      // Flowing tattered back cape
      ctx.fillStyle = flash ? '#ffffff' : '#181426';
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-e.facing * 10, -56);
      ctx.lineTo(-e.facing * 26, -8);
      ctx.lineTo(-e.facing * 12, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Greaves
      ctx.strokeStyle = trim;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, -24);
      ctx.lineTo(-9 + step, 0);
      ctx.moveTo(8, -24);
      ctx.lineTo(9 - step, 0);
      ctx.stroke();

      // Layered armor breastplate & spiked pauldrons
      ctx.fillStyle = body;
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-16, -24);
      ctx.lineTo(-20, -56);
      ctx.lineTo(20, -56);
      ctx.lineTo(16, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crested greathelm & glowing visor eyes
      ctx.beginPath();
      ctx.arc(e.facing * 2, -65, 9.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-3, -74);
      ctx.lineTo(0, -83);
      ctx.lineTo(4, -74);
      ctx.stroke();

      drawGlowingEyes(ctx, e.facing * 3, -65, e.facing, windupGlow ? '#fde047' : '#fb7185', 2.2, 4.4);

      // Flanged mace arm telegraphing overhead
      const armRot = windupGlow ? -1.45 : e.aiState === 'ATTACK' ? 0.55 : -0.15;
      ctx.save();
      ctx.translate(-e.facing * 6, -50);
      ctx.rotate(e.facing * armRot);
      ctx.strokeStyle = trim;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(e.facing * 22, -8);
      ctx.stroke();
      ctx.fillStyle = windupGlow ? '#fde047' : '#94a3b8';
      ctx.beginPath();
      ctx.arc(e.facing * 24, -9, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Layered Riveted Tower Shield in front
      const shieldIntact = e.poise > 0 && e.armorBrokenTimer <= 0;
      const sx = e.facing * 22;
      ctx.save();
      ctx.fillStyle = shieldIntact ? '#1e293b' : 'rgba(51, 65, 85, 0.35)';
      ctx.strokeStyle = shieldIntact ? (windupGlow ? '#fde047' : '#94a3b8') : '#fb7185';
      ctx.lineWidth = shieldIntact ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(sx - 7, -62);
      ctx.lineTo(sx + 7, -62);
      ctx.lineTo(sx + 9, -14);
      ctx.lineTo(sx, -4);
      ctx.lineTo(sx - 9, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'MIRROR_SPECTER': {
      const hover = Math.sin(time * 4.2 + e.hoverOffset) * 7;
      ctx.translate(0, -38 + hover);
      if (e.aiState === 'TELEPORT_OUT' || e.aiState === 'TELEPORT_IN') {
        ctx.globalAlpha = 0.35;
      }

      const trim = windupGlow ? '#fde047' : '#67e8f9';

      // Outer tattered cloak mantle
      ctx.fillStyle = flash ? '#ffffff' : '#090e1a';
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(20, 6);
      ctx.lineTo(10, 26);
      ctx.lineTo(0, 18);
      ctx.lineTo(-10, 26);
      ctx.lineTo(-20, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Articulated floating arms spread wide on windup
      const armSpread = windupGlow ? 28 : 16;
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(-armSpread, windupGlow ? -16 : 2);
      ctx.moveTo(10, -8);
      ctx.lineTo(armSpread, windupGlow ? -16 : 2);
      ctx.stroke();

      // Cracked Mirror Mask & Glowing Eyes
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(0, -14, 7.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawGlowingEyes(ctx, 0, -14, e.facing, windupGlow ? '#fde047' : '#06b6d4', 2.4, 4.6);

      // Orbiting bevelled mirror shards
      for (let m = 0; m < 2; m++) {
        const ang = time * 3.2 + m * Math.PI;
        const mx = Math.cos(ang) * 26;
        const my = Math.sin(ang) * 10 - 6;
        ctx.fillStyle = windupGlow ? '#fef08a' : '#bae6fd';
        ctx.beginPath();
        ctx.moveTo(mx, my - 6);
        ctx.lineTo(mx + 4.5, my);
        ctx.lineTo(mx, my + 6);
        ctx.lineTo(mx - 4.5, my);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'BRUTE':
    case 'BOSS_TWIN_BRUTE': {
      const scale = e.kind === 'BOSS_TWIN_BRUTE' ? 1.35 : 1.0;
      ctx.scale(scale, scale);
      const step = Math.sin(e.animTime * 0.9) * 5;
      const body = flash ? '#ffffff' : '#090b10';
      const trim = e.armorBrokenTimer > 0 ? '#fca5a5' : windupGlow ? '#fbbf24' : '#94a3b8';

      if (windupGlow) {
        // Floor slam warning reticle
        ctx.save();
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(e.facing * 26, -2, 42, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Tattered waist cape
      ctx.fillStyle = flash ? '#ffffff' : '#18141c';
      ctx.beginPath();
      ctx.moveTo(-e.facing * 12, -32);
      ctx.lineTo(-e.facing * 26, -2);
      ctx.lineTo(-e.facing * 8, -8);
      ctx.closePath();
      ctx.fill();

      // Heavy legs
      ctx.strokeStyle = trim;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, -24);
      ctx.lineTo(-11 + step, 0);
      ctx.moveTo(9, -24);
      ctx.lineTo(11 - step, 0);
      ctx.stroke();

      // Layered armor torso + spiked shoulder pauldrons
      ctx.fillStyle = body;
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-20, -24);
      ctx.lineTo(-26, -56);
      ctx.lineTo(26, -56);
      ctx.lineTo(20, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Horned Skull Helm + Glowing Eyes
      ctx.beginPath();
      ctx.arc(e.facing * 3, -64, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, -71);
      ctx.quadraticCurveTo(-15, -86, -20, -75);
      ctx.moveTo(8, -71);
      ctx.quadraticCurveTo(19, -86, 24, -75);
      ctx.stroke();

      drawGlowingEyes(ctx, e.facing * 4, -65, e.facing, windupGlow ? '#fde047' : '#f43f5e', 2.8, 5);

      // Articulated Maul Arm with full overhead wind-up
      const slamAngle = windupGlow ? -1.65 : e.aiState === 'ATTACK' ? 0.72 : 0.15;
      ctx.save();
      ctx.translate(e.facing * 16, -48);
      ctx.rotate(e.facing * slamAngle);
      ctx.strokeStyle = trim;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(e.facing * 26, 18);
      ctx.stroke();
      ctx.fillStyle = windupGlow ? '#fbbf24' : '#334155';
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.6;
      ctx.fillRect(e.facing * 20 - 7, 14, 14, 18);
      ctx.strokeRect(e.facing * 20 - 7, 14, 14, 18);
      ctx.restore();
      break;
    }

    case 'HEXER': {
      const hover = Math.sin(time * 3.8 + e.hoverOffset) * 6;
      ctx.translate(0, -34 + hover);
      const trim = windupGlow ? '#fde68a' : '#c084fc';

      // Layered jagged ritualist cloak
      ctx.fillStyle = flash ? '#ffffff' : '#0f0a1a';
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(17, 22);
      ctx.lineTo(6, 15);
      ctx.lineTo(0, 26);
      ctx.lineTo(-6, 15);
      ctx.lineTo(-17, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // High ritual collar & horned cowl hood
      ctx.beginPath();
      ctx.moveTo(-10, -22);
      ctx.lineTo(-14, -34);
      ctx.lineTo(0, -28);
      ctx.lineTo(14, -34);
      ctx.lineTo(10, -22);
      ctx.stroke();

      drawGlowingEyes(ctx, e.facing * 3, -15, e.facing, windupGlow ? '#fef08a' : '#fb7185', 2.4, 4);

      // Articulated casting arms
      const castRaise = windupGlow ? -14 : 2;
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(e.facing * 6, -4);
      ctx.lineTo(e.facing * 18, castRaise);
      ctx.stroke();

      if (windupGlow) {
        ctx.save();
        ctx.translate(e.facing * 22, -8);
        ctx.rotate(time * 7);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-10, -10, 20, 20);
        ctx.restore();
      }
      break;
    }

    case 'SHADE':
    case 'BOSS_TWIN_SHADE': {
      const scale = e.kind === 'BOSS_TWIN_SHADE' ? 1.32 : 1.0;
      ctx.scale(scale, scale);
      if (e.aiState === 'TELEPORT_OUT' || e.aiState === 'TELEPORT_IN') {
        ctx.globalAlpha = 0.35;
      }
      const stride = Math.sin(e.animTime * 1.6) * 8;
      const trim = windupGlow ? '#fda4af' : '#a78bfa';

      // Flowing multi-layered shadow scarf
      ctx.fillStyle = flash ? '#ffffff' : '#120b1f';
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(e.facing * 5, -45);
      ctx.quadraticCurveTo(-e.facing * 18, -42 + Math.sin(time * 9) * 5, -e.facing * 30, -28);
      ctx.lineTo(-e.facing * 10, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = trim;
      ctx.fillStyle = flash ? '#ffffff' : '#050509';
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(-8 + stride, 0);
      ctx.moveTo(0, -24);
      ctx.lineTo(8 - stride, 0);
      ctx.moveTo(0, -24);
      ctx.lineTo(e.facing * 8, -44);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(e.facing * 9, -52, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawGlowingEyes(ctx, e.facing * 10, -52, e.facing, windupGlow ? '#fde047' : '#f43f5e', 2.4, 3.8);

      // Dual curved assassin daggers pulled back on windup
      const backPull = windupGlow ? -e.facing * 16 : e.facing * 24;
      ctx.strokeStyle = windupGlow ? '#fde047' : '#f43f5e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(e.facing * 8, -40);
      ctx.lineTo(backPull, -32);
      ctx.moveTo(e.facing * 6, -36);
      ctx.lineTo(backPull - e.facing * 4, -46);
      ctx.stroke();
      break;
    }

    case 'BOSS_PRELATE': {
      const bob = Math.sin(time * 2.5) * 3;
      ctx.translate(0, bob);
      const trim = windupGlow ? '#fde047' : '#67e8f9';

      // Flowing frost mantle
      ctx.fillStyle = flash ? '#ffffff' : '#0d1b26';
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, -96);
      ctx.lineTo(-40, -10);
      ctx.lineTo(40, -10);
      ctx.lineTo(22, -96);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cathedral vestment chest armor
      ctx.fillStyle = flash ? '#ffffff' : '#070a10';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -110);
      ctx.lineTo(28, -68);
      ctx.lineTo(24, 0);
      ctx.lineTo(-24, 0);
      ctx.lineTo(-28, -68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Mitre crown & triple glowing eyes
      ctx.beginPath();
      ctx.moveTo(-12, -108);
      ctx.lineTo(0, -136);
      ctx.lineTo(12, -108);
      ctx.stroke();

      drawGlowingEyes(ctx, e.facing * 4, -95, e.facing, windupGlow ? '#fde047' : '#67e8f9', 2.8, 6);

      ctx.strokeStyle = 'rgba(103, 232, 249, 0.5)';
      ctx.beginPath();
      ctx.arc(0, -96, 26, 0, Math.PI * 2);
      ctx.stroke();

      const halberdRot = windupGlow ? -0.8 : e.aiState === 'ATTACK' ? 0.9 : 0.1;
      ctx.save();
      ctx.translate(e.facing * 20, -64);
      ctx.rotate(e.facing * halberdRot);
      ctx.strokeStyle = windupGlow ? '#fde047' : '#cbd5e1';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(0, 54);
      ctx.lineTo(e.facing * 12, -62);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'BOSS_ECLIPSE_WARDEN': {
      const hover = Math.sin(time * 2.8) * 6;
      ctx.translate(0, hover);
      const trim = windupGlow ? '#fde047' : e.phaseStage >= 2 ? '#fb7185' : '#fbbf24';

      ctx.save();
      ctx.translate(0, -82);
      ctx.rotate(time * 0.7);
      ctx.strokeStyle = e.phaseStage >= 2 ? '#fb7185' : '#f59e0b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
        ctx.lineTo(Math.cos(a) * 56, Math.sin(a) * 56);
        ctx.stroke();
      }
      ctx.restore();

      // Royal tattered cloak silhouette
      ctx.fillStyle = flash ? '#ffffff' : '#050408';
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, -116);
      ctx.lineTo(32, -70);
      ctx.lineTo(36, -4);
      ctx.lineTo(14, -14);
      ctx.lineTo(0, 0);
      ctx.lineTo(-14, -14);
      ctx.lineTo(-36, -4);
      ctx.lineTo(-32, -70);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(0, -96, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawGlowingEyes(ctx, 0, -96, e.facing, '#fbbf24', 2.6, 6);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, -102, 2.5, 0, Math.PI * 2);
      ctx.fill();

      const scytheRot = windupGlow ? -0.95 : e.aiState === 'ATTACK' ? 1.15 : 0.2;
      ctx.save();
      ctx.translate(e.facing * 20, -68);
      ctx.rotate(e.facing * scytheRot);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-8, 46);
      ctx.lineTo(12, -56);
      ctx.stroke();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(24, -48, 28, Math.PI * 0.85, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
      break;
    }
  }

  ctx.restore();
}

function drawPistolAlly(ctx: CanvasRenderingContext2D, ally: AllyEntity, time: number): void {
  ctx.save();
  const hover = Math.sin(time * 4.5) * 2.5;
  ctx.translate(ally.x, ally.y + hover);

  const stride = Math.abs(ally.vx) > 20 ? Math.sin(ally.animTime * 1.4) * 7 : 0;

  // Companion aura ring at feet
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, -1, 14, 4, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Flowing gunner duster coat
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-ally.facing * 3, -38);
  ctx.lineTo(-ally.facing * 17, -6);
  ctx.lineTo(ally.facing * 6, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Legs
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(-5 + stride, 0);
  ctx.moveTo(0, -20);
  ctx.lineTo(5 - stride, 0);
  // Torso
  ctx.moveTo(0, -20);
  ctx.lineTo(0, -40);
  ctx.stroke();

  // Head + Hunter Hood
  ctx.fillStyle = '#090d16';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -48, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing visor eye
  ctx.fillStyle = '#7dd3fc';
  ctx.shadowBlur = 8;
  ctx.shadowColor = '#38bdf8';
  ctx.fillRect(ally.facing > 0 ? 1 : -6, -50, 5, 2.5);
  ctx.shadowBlur = 0;

  // Extended Gun Arm & Revolver
  const kick = ally.recoilTimer > 0 ? -ally.facing * 0.35 : 0;
  ctx.save();
  ctx.translate(ally.facing * 4, -34);
  ctx.rotate(kick);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(ally.facing * 14, 0);
  ctx.stroke();

  // Pistol barrel
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(ally.facing > 0 ? 12 : -24, -3, 12, 3.8);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(ally.facing > 0 ? 12 : -15, 0, 3.5, 5);

  // Muzzle flash on recent shot
  if (ally.recoilTimer > 0.06) {
    ctx.fillStyle = '#fde047';
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#f59e0b';
    ctx.beginPath();
    ctx.arc(ally.facing * 27, -1, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

export function renderCutsceneScene(
  ctx: CanvasRenderingContext2D,
  cutsceneId: CutsceneId,
  frameIndex: number,
  time: number,
  equippedSkin: string
): void {
  const w = 640;
  const h = 280;
  const groundY = 232;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Backdrop sky
  const isCh2 = cutsceneId === 'CH2_CHILD_AND_WITCH';
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, isCh2 ? '#0b0718' : '#060912');
  sky.addColorStop(1, isCh2 ? '#23163d' : '#162033');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Moon & halo
  const moonX = cutsceneId === 'CH1_LOCKED_BOOK' ? 320 : 490;
  const moonY = 76;
  const halo = ctx.createRadialGradient(moonX, moonY, 16, moonX, moonY, 96);
  halo.addColorStop(0, isCh2 ? 'rgba(192, 132, 252, 0.3)' : 'rgba(147, 197, 253, 0.25)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 96, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isCh2 ? '#f3e8ff' : '#e2e8f0';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 34, 0, Math.PI * 2);
  ctx.fill();

  // Distant ruins silhouette
  ctx.fillStyle = isCh2 ? '#130d26' : '#0d1524';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(0, 170);
  ctx.lineTo(70, 170);
  ctx.lineTo(85, 130);
  ctx.lineTo(130, 130);
  ctx.lineTo(145, 180);
  ctx.lineTo(290, 180);
  ctx.lineTo(310, 120);
  ctx.lineTo(340, 120);
  ctx.lineTo(360, 180);
  ctx.lineTo(520, 180);
  ctx.lineTo(540, 110);
  ctx.lineTo(590, 110);
  ctx.lineTo(610, 165);
  ctx.lineTo(w, 165);
  ctx.lineTo(w, groundY);
  ctx.closePath();
  ctx.fill();

  // Ground plane
  ctx.fillStyle = '#070a12';
  ctx.fillRect(0, groundY, w, h - groundY);
  ctx.strokeStyle = isCh2 ? '#7c3aed' : '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(w, groundY);
  ctx.stroke();

  // Drifting mist motes
  for (let i = 0; i < 16; i++) {
    const mx = ((i * 89 + time * 24) % (w + 40)) - 20;
    const my = 80 + ((i * 53) % 140) + Math.sin(time * 2 + i) * 6;
    ctx.fillStyle = isCh2 ? 'rgba(216, 180, 254, 0.25)' : 'rgba(203, 213, 225, 0.22)';
    ctx.beginPath();
    ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawSimpleHero = (hx: number, hy: number, facing: 1 | -1, kneeling = false, bladeAura = false) => {
    const isRonin = equippedSkin === 'Ronin Straw Hat';
    const isMage = equippedSkin === 'Violet Skull Mage';
    ctx.save();
    ctx.translate(hx, hy);

    if (bladeAura) {
      const p = 0.4 + 0.35 * Math.sin(time * 5);
      ctx.strokeStyle = isMage
        ? `rgba(192, 132, 252, ${p.toFixed(2)})`
        : isRonin
          ? `rgba(251, 191, 36, ${p.toFixed(2)})`
          : `rgba(244, 63, 94, ${p.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -32, 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Cloak
    ctx.fillStyle = isMage ? '#1e1035' : '#0b101b';
    ctx.strokeStyle = isMage ? '#c084fc' : isRonin ? '#fbbf24' : '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-facing * 3, kneeling ? -26 : -44);
    ctx.lineTo(-facing * 26, -4);
    ctx.lineTo(facing * 4, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Limbs
    ctx.strokeStyle = isMage ? '#d8b4fe' : '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (kneeling) {
      ctx.moveTo(0, -14);
      ctx.lineTo(-10, 0);
      ctx.moveTo(0, -14);
      ctx.lineTo(10, -2);
      ctx.moveTo(0, -14);
      ctx.lineTo(facing * 4, -30);
    } else {
      ctx.moveTo(0, -22);
      ctx.lineTo(-8, 0);
      ctx.moveTo(0, -22);
      ctx.lineTo(8, 0);
      ctx.moveTo(0, -22);
      ctx.lineTo(0, -44);
    }
    ctx.stroke();

    // Head
    const headY = kneeling ? -38 : -53;
    ctx.fillStyle = isMage ? '#120824' : '#f1f5f9';
    ctx.beginPath();
    ctx.arc(facing * 2, headY, 8.5, 0, Math.PI * 2);
    ctx.fill();

    if (isMage) {
      ctx.save();
      ctx.translate(facing * 4, headY);
      drawMageRedEyes(ctx, facing, time);
      ctx.restore();

      ctx.save();
      ctx.translate(facing * 2, headY - 19 + Math.sin(time * 4) * 2.5);
      drawFloatingSkull(ctx, time);
      ctx.restore();
    } else if (isRonin) {
      ctx.save();
      ctx.translate(facing * 4, headY);
      drawCalmFocusedFace(ctx, facing);
      ctx.restore();

      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(facing * 2 - 20, headY - 3);
      ctx.lineTo(facing * 2, headY - 17);
      ctx.lineTo(facing * 2 + 20, headY - 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, headY - 8);
      ctx.lineTo(-7, headY - 14);
      ctx.lineTo(0, headY - 10);
      ctx.lineTo(7, headY - 14);
      ctx.lineTo(5, headY - 8);
      ctx.stroke();
    }

    // Weapon
    if (isMage) {
      drawTongkatStaff(ctx, facing * 10, kneeling ? -20 : -34, facing === 1 ? -0.9 : Math.PI + 0.9, false, time);
    } else {
      ctx.strokeStyle = bladeAura ? '#fb7185' : isRonin ? '#fbbf24' : '#cbd5e1';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      if (kneeling) {
        ctx.moveTo(facing * 12, -4);
        ctx.lineTo(facing * 46, -6);
      } else {
        ctx.moveTo(-facing * 8, -28);
        ctx.lineTo(facing * 32, -38);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  if (cutsceneId === 'OPENING_AWAKENING') {
    if (frameIndex === 0) {
      drawSimpleHero(220, groundY, 1, true, false);
      // Floating amnesia question shards
      ctx.fillStyle = 'rgba(226, 232, 240, 0.7)';
      ctx.font = '600 18px "Cinzel", serif';
      ctx.fillText('?', 214 + Math.sin(time * 2) * 3, groundY - 68);
      ctx.fillText('?', 244, groundY - 82 + Math.cos(time * 2.3) * 3);
    } else if (frameIndex === 1) {
      drawSimpleHero(260, groundY, 1, false, true);
      // Crimson katana gleam
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(292, groundY - 38);
      ctx.lineTo(292 + Math.sin(time * 8) * 14, groundY - 52);
      ctx.stroke();
    } else {
      drawSimpleHero(180 + Math.sin(time * 1.5) * 6, groundY, 1, false, true);
      // Courtyard iron archway on the right
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 4;
      ctx.strokeRect(470, groundY - 115, 72, 115);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.14)';
      ctx.fillRect(474, groundY - 111, 64, 111);
    }
  } else if (cutsceneId === 'CH1_LOCKED_BOOK') {
    const heroX = frameIndex === 0 ? 190 : 250;
    drawSimpleHero(heroX, groundY, 1, false, false);

    // Stone lectern + iron-clasped book
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.fillRect(380, groundY - 48, 42, 48);
    ctx.strokeRect(380, groundY - 48, 42, 48);

    // Book
    ctx.save();
    ctx.translate(401, groundY - 56 + Math.sin(time * 2.5) * 2);
    ctx.fillStyle = '#312e81';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.fillRect(-18, -12, 36, 22);
    ctx.strokeRect(-18, -12, 36, 22);
    // Keyhole glow
    const pulse = 0.55 + 0.45 * Math.sin(time * 5);
    ctx.fillStyle = `rgba(251, 191, 36, ${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, -3, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-1.5, -1, 3, 6);
    ctx.restore();
  } else {
    // CH2_CHILD_AND_WITCH
    if (frameIndex === 0) {
      drawSimpleHero(190, groundY, 1, false, false);
      // Small child silhouette running in
      const childX = 330 + Math.sin(time * 3) * 8;
      ctx.save();
      ctx.translate(childX, groundY);
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(-5, 0);
      ctx.moveTo(0, -12);
      ctx.lineTo(5, 0);
      ctx.moveTo(0, -12);
      ctx.lineTo(0, -25);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -31, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (frameIndex === 1) {
      drawSimpleHero(165, groundY, 1, false, true);
      // Witch descending with captive child in violet hex cage
      const wy = 112 + Math.sin(time * 4) * 6;
      ctx.save();
      ctx.translate(415, wy);
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(28, 22);
      ctx.lineTo(-28, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Pointed witch hat
      ctx.beginPath();
      ctx.moveTo(-18, -30);
      ctx.lineTo(2, -56);
      ctx.lineTo(16, -30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Violet hex cage holding child
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 42, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(0, 40, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      drawSimpleHero(320, groundY, 1, false, false);
      // Left emblem: Key
      ctx.save();
      ctx.translate(185, 145 + Math.sin(time * 2.5) * 4);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -8, 8, 0, Math.PI * 2);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 20);
      ctx.lineTo(7, 20);
      ctx.moveTo(0, 14);
      ctx.lineTo(5, 14);
      ctx.stroke();
      ctx.restore();

      // Right emblem: Child's glowing lantern
      ctx.save();
      ctx.translate(455, 145 + Math.cos(time * 2.5) * 4);
      ctx.strokeStyle = '#e879f9';
      ctx.fillStyle = 'rgba(232, 121, 249, 0.28)';
      ctx.lineWidth = 2;
      ctx.fillRect(-9, -8, 18, 24);
      ctx.strokeRect(-9, -8, 18, 24);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawSummonedMinion(
  ctx: CanvasRenderingContext2D,
  minion: SummonedMinion,
  time: number
): void {
  const bob = Math.sin(minion.animTime * 2 + minion.id) * 1.6;
  const stride = Math.abs(minion.vx) > 20 ? Math.sin(minion.animTime * 3) * 5.5 : 0;
  const lifeRatio = Math.max(0, Math.min(1, minion.life / Math.max(1, minion.maxLife)));

  ctx.save();
  ctx.translate(minion.x, minion.y + bob);
  ctx.globalAlpha = lifeRatio < 0.15 ? lifeRatio / 0.15 : 0.94;

  // Spectral ground sigil
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.42)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(0, -1, 13, 3.6, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Tattered violet shadow cloak
  ctx.fillStyle = '#1e1035';
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-minion.facing * 2, -33);
  ctx.lineTo(-minion.facing * 15, -5);
  ctx.lineTo(minion.facing * 5, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Legs & skeletal spine
  ctx.strokeStyle = '#d8b4fe';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(-4.5 + stride, 0);
  ctx.moveTo(0, -15);
  ctx.lineTo(4.5 - stride, 0);
  ctx.moveTo(0, -15);
  ctx.lineTo(0, -33);
  ctx.stroke();

  // Skull head with glowing crimson eyes
  ctx.fillStyle = '#f3e8ff';
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(minion.facing * 1.5, -40, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ef4444';
  ctx.shadowBlur = 6;
  ctx.shadowColor = '#ef4444';
  ctx.beginPath();
  ctx.arc(minion.facing * 3.8, -40.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Melee bone-violet saber arm
  const swinging = minion.attackTimer > 0;
  const swingAngle = swinging
    ? minion.facing === 1
      ? -0.8 + (1 - minion.attackTimer / 0.2) * 2.1
      : Math.PI + 0.8 - (1 - minion.attackTimer / 0.2) * 2.1
    : minion.facing === 1
      ? 0.35
      : Math.PI - 0.35;

  const handX = minion.facing * 6;
  const handY = -26;
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -29);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  const tipX = handX + Math.cos(swingAngle) * 24;
  const tipY = handY + Math.sin(swingAngle) * 24;
  ctx.strokeStyle = swinging ? '#fde047' : '#e879f9';
  ctx.shadowBlur = swinging ? 12 : 6;
  ctx.shadowColor = '#a855f7';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Subtle remaining duration bar above minion
  ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
  ctx.fillRect(-10, -52, 20, 2.5);
  ctx.fillStyle = '#c084fc';
  ctx.fillRect(-10, -52, 20 * lifeRatio, 2.5);

  ctx.restore();
  void time;
}

function drawTitleShowcase(
  ctx: CanvasRenderingContext2D,
  equippedSkin: string,
  time: number
): void {
  const heroes: Array<{
    id: string;
    x: number;
    y: number;
    facing: 1 | -1;
    phase: MoonPhase;
    color: string;
    label: string;
  }> = [
    {
      id: 'Porcelain Mask',
      x: 685,
      y: GROUND_Y,
      facing: -1,
      phase: 'CRESCENT',
      color: '#7dd3fc',
      label: 'MELANCHOLIC BLADE',
    },
    {
      id: 'Ronin Straw Hat',
      x: 895,
      y: GROUND_Y,
      facing: -1,
      phase: 'HALF',
      color: '#fbbf24',
      label: 'FIELD TEMPEST',
    },
    {
      id: 'Violet Skull Mage',
      x: 1105,
      y: GROUND_Y,
      facing: -1,
      phase: 'FULL',
      color: '#c084fc',
      label: 'VIOLET SKULL MAGE',
    },
  ];

  // Soft stage spot illumination across the 3-hero lineup
  ctx.save();
  const stageGlow = ctx.createRadialGradient(895, GROUND_Y - 35, 30, 895, GROUND_Y - 35, 340);
  stageGlow.addColorStop(0, 'rgba(148, 163, 184, 0.14)');
  stageGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = stageGlow;
  ctx.beginPath();
  ctx.ellipse(895, GROUND_Y - 8, 340, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  for (let i = 0; i < heroes.length; i++) {
    const hero = heroes[i];
    const isSelected = equippedSkin === hero.id;
    const isRonin = hero.id === 'Ronin Straw Hat';
    const isMage = hero.id === 'Violet Skull Mage';
    const scale = isSelected ? 1.24 : 1.04;
    const hoverPhase = time * 2.4 + i * 1.4;

    ctx.save();
    ctx.translate(hero.x, hero.y);
    ctx.scale(scale, scale);

    // Pedestal rune ring under each hero
    ctx.save();
    ctx.strokeStyle = hero.color;
    ctx.globalAlpha = isSelected ? 0.72 : 0.24;
    ctx.lineWidth = isSelected ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -2, isSelected ? 38 : 28, isSelected ? 9 : 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (isSelected) {
      const pulseR = 44 + Math.sin(time * 4) * 4;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.ellipse(0, -2, pulseR, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Character-specific background aura & orbiting motes
    ctx.save();
    ctx.globalAlpha = isSelected ? 1 : 0.68;
    if (isRonin) {
      for (let m = 0; m < 6; m++) {
        const ang = time * 2.1 + m * ((Math.PI * 2) / 6);
        const lx = Math.cos(ang) * 32;
        const ly = -30 + Math.sin(ang * 1.4) * 16;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang + 0.5);
        ctx.fillStyle = m % 2 === 0 ? 'rgba(251, 191, 36, 0.78)' : 'rgba(134, 239, 172, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.4, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (isMage) {
      for (let m = 0; m < 5; m++) {
        const ang = time * 1.9 + m * ((Math.PI * 2) / 5);
        const wx = Math.cos(ang) * 28;
        const wy = -38 + Math.sin(ang * 1.5) * 15;
        ctx.fillStyle = m % 2 === 0 ? 'rgba(192, 132, 252, 0.75)' : 'rgba(248, 113, 113, 0.65)';
        ctx.beginPath();
        ctx.arc(wx, wy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const arcR = 32 + Math.sin(hoverPhase) * 2;
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -34, arcR, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();
    }

    // Flowing spring-style cloak silhouette behind hero
    const wave = Math.sin(time * 3.1 + i * 1.3) * 8;
    ctx.fillStyle = isMage ? '#1e1035' : isRonin ? '#181410' : '#0b0f1a';
    ctx.strokeStyle = hero.color;
    ctx.lineWidth = isSelected ? 2.0 : 1.3;
    ctx.beginPath();
    ctx.moveTo(4, -46);
    ctx.quadraticCurveTo(22 + wave * 0.5, -30, 34 + wave, -6);
    ctx.lineTo(8, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dynamic combat silhouette body
    drawStickmanBody(ctx, {
      x: 0,
      y: 0,
      facing: hero.facing,
      animTime: time * 3.2 + i * 1.7,
      vx: 0,
      vy: 0,
      grounded: true,
      squashX: 1,
      squashY: 1,
      attackProgress: -1,
      hitFlash: false,
      defeated: false,
      defeatTimer: 0,
      phase: hero.phase,
      alpha: isSelected ? 1 : 0.76,
      isGhost: false,
      equippedSkin: hero.id,
      ultState: hero.id === 'Porcelain Mask' && Math.sin(time * 1.1) > 0.75 ? 'WINDUP' : 'NONE',
      time,
    });

    // Small companion spectral minion floating next to Violet Skull Mage on Title Screen
    if (isMage) {
      drawSummonedMinion(
        ctx,
        {
          id: 99,
          x: 42,
          y: 0,
          vx: 0,
          facing: -1,
          attackCooldown: 0,
          attackTimer: 0,
          animTime: time * 2,
          life: 20,
          maxLife: 20,
        },
        time
      );
    }

    // Character Nameplate below pedestal
    ctx.fillStyle = isSelected ? '#f8fafc' : 'rgba(203, 213, 225, 0.72)';
    ctx.font = `${isSelected ? '700' : '600'} 10px "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(hero.label, 0, 19);

    if (isSelected) {
      ctx.fillStyle = hero.color;
      ctx.font = '700 9px "Inter", sans-serif';
      ctx.fillText('ACTIVE HERO', 0, 32);
    }

    ctx.restore();
    ctx.restore();
  }
}


