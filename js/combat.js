// 2.5D Isometric Action Roguelike Combat Engine
// Powered by modular tilemap worlds (js/tilemap.js) with exact grid + prop collisions and 2.5D depth sorting!
import { CHARACTERS, STAGES } from './data.js';
import {
  GRID_SIZE, WORLD_W, WORLD_H,
  isoToWorld, worldToIso, getGroundElev, buildStageMap, renderGroundToCanvas,
} from './tilemap.js';

export class CombatEngine {
  constructor(canvas, minimapCanvas, sprites, audio, storage, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimap = minimapCanvas;
    this.mctx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    this.sprites = sprites;
    this.audio = audio;
    this.storage = storage;
    this.cb = callbacks;

    this.running = false;
    this.paused = false;
    this.rafId = null;
    this.lastTime = 0;

    this.joyVec = { x: 0, y: 0 };
    this.keys = new Set();
    this.attackHeld = false;

    this.mapData = null;
    this.groundCanvas = null;
    this.structures = [];
    this.solidColliders = [];
    this.walkableCells = [];

    this.bindKeyboard();
  }

  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (!this.running || this.paused) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'j' || k === ' ') { e.preventDefault(); this.triggerBasicAttack(); }
      if (k === 'k' || k === '1') this.triggerSkill1();
      if (k === 'l' || k === '2') this.triggerSkill2();
      if (k === 'shift' || k === 'e') this.triggerDash();
      if (k === 'u' || k === 'r') this.triggerUltimate();
      if (k === 'q' || k === 'tab') { e.preventDefault(); this.triggerSwapOrAssist(); }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }

  setJoystick(x, y) {
    this.joyVec.x = x;
    this.joyVec.y = y;
  }

  // --- EXACT ISOMETRIC TILE + PROP COLLISION SOLVER ---
  initMap(stageId) {
    this.mapData = buildStageMap(stageId);
    this.groundCanvas = renderGroundToCanvas(this.mapData, this.sprites.envImages);
    this.structures = this.mapData.structures;
    this.solidColliders = this.structures.filter(s => s.solid && s.radius > 0);

    // Precompute list of open walkable tile centers for fast valid spawning
    this.walkableCells = [];
    const { grid } = this.mapData;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = grid[r][c];
        if (cell && cell.tile && !cell.solid) {
          const pos = isoToWorld(c, r);
          if (this.pointWalkable(pos.x, pos.y, true)) {
            this.walkableCells.push({ c, r, x: pos.x, y: pos.y });
          }
        }
      }
    }
  }

  pointWalkable(x, y, ignoreProps = false) {
    if (!this.mapData) return false;
    const { c, r } = worldToIso(x, y);
    const ci = Math.round(c);
    const ri = Math.round(r);
    if (ci < 0 || ci >= GRID_SIZE || ri < 0 || ri >= GRID_SIZE) return false;
    const cell = this.mapData.grid[ri][ci];
    if (!cell || !cell.tile || cell.solid) return false;

    // Check freestanding solid structure colliders (cannons, sandbags, palms, tables, flags, rocks)
    for (const s of this.solidColliders) {
      const dx = (x - s.x) / s.radius;
      const dy = (y - s.y) / (s.radius * 0.56);
      if (dx * dx + dy * dy < 1) return false;
    }

    // Check unbroken destructible barrels/crates
    if (!ignoreProps && this.props) {
      for (const p of this.props) {
        if (!p.solid || !p.radius) continue;
        const dx = (x - p.x) / p.radius;
        const dy = (y - p.y) / (p.radius * 0.56);
        if (dx * dx + dy * dy < 1) return false;
      }
    }
    return true;
  }

  isWalkable(x, y, ignoreProps = false) {
    // Center + compact isometric foot footprint so characters never clip water, walls, or props
    return this.pointWalkable(x, y, ignoreProps)
      && this.pointWalkable(x - 16, y, ignoreProps)
      && this.pointWalkable(x + 16, y, ignoreProps)
      && this.pointWalkable(x, y - 14, ignoreProps)
      && this.pointWalkable(x, y + 10, ignoreProps);
  }

  moveEntity(ent, dx, dy) {
    const nx = ent.x + dx;
    const ny = ent.y + dy;
    if (this.isWalkable(nx, ny)) {
      ent.x = nx;
      ent.y = ny;
      return true;
    }
    // Slide smoothly along the exact 2:1 isometric tile axes first!
    const step = Math.hypot(dx, dy);
    if (step > 0.05) {
      const isoDirs = [
        [0.8944, 0.4472], [-0.8944, -0.4472],
        [0.8944, -0.4472], [-0.8944, 0.4472],
        [1, 0], [-1, 0], [0, 1], [0, -1],
      ];
      let bestScore = 0.15;
      let bestMove = null;
      for (const [ux, uy] of isoDirs) {
        const dot = (dx * ux + dy * uy) / step;
        if (dot > bestScore) {
          const tx = ent.x + ux * step * dot * 0.9;
          const ty = ent.y + uy * step * dot * 0.9;
          if (this.isWalkable(tx, ty)) {
            bestScore = dot;
            bestMove = [tx, ty];
          }
        }
      }
      if (bestMove) {
        ent.x = bestMove[0];
        ent.y = bestMove[1];
        return true;
      }
    }
    return false;
  }

  stepMoveEntity(ent, totalDx, totalDy, steps = 8) {
    const sx = totalDx / steps;
    const sy = totalDy / steps;
    for (let i = 0; i < steps; i++) {
      if (!this.moveEntity(ent, sx, sy)) break;
    }
  }

  sampleWalkablePoint(refX, refY, minDist = 200, maxDist = 660) {
    // Prefer open walkable cells within combat engagement distance
    const candidates = this.walkableCells.filter(cell => {
      const d = Math.hypot(cell.x - refX, cell.y - refY);
      return d >= minDist && d <= maxDist && this.isWalkable(cell.x, cell.y);
    });
    if (candidates.length > 0) {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      return { x: pick.x, y: pick.y };
    }
    const fallback = this.walkableCells.filter(cell => Math.hypot(cell.x - refX, cell.y - refY) >= minDist * 0.6);
    if (fallback.length > 0) {
      const pick = fallback[Math.floor(Math.random() * fallback.length)];
      return { x: pick.x, y: pick.y };
    }
    return { x: refX, y: refY };
  }

  startRun(stageId) {
    const stage = STAGES.find(s => s.id === stageId) || STAGES[0];
    this.stage = stage;
    this.props = [];
    this.initMap(stageId);

    this.time = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.darkenOverlay = 0;
    this.cutin = null;

    const crewIds = this.storage.state.activeCrew.length ? [...this.storage.state.activeCrew] : ['luffy', 'zoro'];
    this.crewIds = crewIds;
    this.activeIdx = 0;
    const activeId = crewIds[0];
    const stats = this.storage.getCharStats(activeId);
    let sp = this.mapData.spawn;
    if (!this.isWalkable(sp.x, sp.y, true) && this.walkableCells.length) {
      let best = this.walkableCells[0], bestD = Infinity;
      for (const cell of this.walkableCells) {
        if (!this.isWalkable(cell.x, cell.y, true)) continue;
        const d = Math.hypot(cell.x - sp.x, cell.y - sp.y);
        if (d < bestD) { bestD = d; best = cell; }
      }
      sp = { x: best.x, y: best.y };
    }

    this.player = {
      id: activeId,
      def: CHARACTERS[activeId],
      x: sp.x,
      y: sp.y,
      z: 0,
      vz: 0,
      facing: 1,
      hp: stats.hp,
      maxHp: stats.hp,
      shield: Math.round(stats.hp * 0.15),
      maxShield: Math.round(stats.hp * 0.4),
      atk: stats.atk,
      defStat: stats.def,
      crit: stats.crit,
      baseSpd: 265 * stats.spd,
      anim: 'idle',
      animTime: 0,
      actionLock: 0,
      comboStep: 0,
      comboResetTimer: 0,
      invuln: 0,
      dashCd: 0,
      s1Cd: 0,
      s2Cd: 0,
      ultCharge: 45,
      ultActiveTimer: 0,
      assistCd: 0,
      hitFlash: 0,
      reviveUsed: false,
      reviveDRTimer: 0,
      hitCountForLightning: 0,
    };

    this.blessings = [];
    this.mods = {
      atkMult: 1,
      skillMult: 1,
      atkSpd: 1,
      moveSpd: 1,
      cdr: 1,
      critAdd: 0,
      critDmg: 1.75,
      lifesteal: 0,
      shockwaveStun: 0,
      revive: false,
      reviveDR: 0,
      critWindBlade: 0,
      burnDps: 0,
      chainLightning: 0,
      shieldPct: 0,
      defMult: 1,
      waveHeal: 0,
      ultCharge: 1,
      berryMult: 1,
      lootMagnet: 140,
    };

    this.wave = 1;
    this.maxWaves = stage.waves;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.runBerrys = 0;
    this.runKills = 0;
    this.waveTotalEnemies = 0;
    this.waveKilled = 0;
    this.enemies = [];
    this.corpses = [];
    this.projectiles = [];
    this.slashes = [];
    this.particles = [];
    this.popups = [];
    this.loots = [];
    this.assistUnit = null;
    this.ambientParticles = [];
    this.waveClearDelay = 0;
    this.bossRef = null;

    this.camera = { x: this.player.x, y: this.player.y };

    this.initAmbient();
    this.spawnProps();
    this.spawnWave(1);

    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    this.resize();
    this.emitHud(true);

    if (this.rafId) cancelAnimationFrame(this.rafId);
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      if (!this.paused) {
        this.update(dt);
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  setPaused(val) {
    this.paused = val;
    this.lastTime = performance.now();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(320, Math.round(rect.width * dpr));
    this.canvas.height = Math.max(480, Math.round(rect.height * dpr));
    this.viewW = rect.width;
    this.viewH = rect.height;
    this.dpr = dpr;
  }

  initAmbient() {
    this.ambientParticles = [];
    for (let i = 0; i < 48; i++) {
      this.ambientParticles.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        r: 3 + Math.random() * 9,
        vx: (Math.random() - 0.5) * 28,
        vy: this.stage.ambient === 'bubbles' ? -20 - Math.random() * 24 : 20 + Math.random() * 24,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  spawnProps() {
    // Respawn the stage's handcrafted destructible crates, barrels & TNT barrels (skipping any right on top of player)
    this.props = this.mapData.destructibles
      .filter(d => Math.hypot(d.x - this.player.x, d.y - this.player.y) > 70)
      .map(d => ({ ...d, hp: d.maxHp, hitFlash: 0 }));
  }

  spawnWave(waveNum) {
    this.wave = waveNum;
    this.enemies = [];
    this.bossRef = null;
    this.waveKilled = 0;
    this.waveClearDelay = 0;

    if (this.mods.shieldPct > 0) {
      this.player.shield = Math.min(this.player.maxShield, this.player.shield + Math.round(this.player.maxHp * this.mods.shieldPct));
    }
    if (waveNum > 1 && this.mods.waveHeal > 0) {
      this.healPlayer(this.mods.waveHeal);
    }

    const stageMult = this.stage.id === 'marineford' ? 1.0 : this.stage.id === 'sabaody' ? 1.25 : 1.5;
    const scale = stageMult * (1 + (waveNum - 1) * 0.22);

    const addEnemy = (kind) => {
      const pt = this.sampleWalkablePoint(this.player.x, this.player.y, 210, 650);
      const isBoss = kind === 'boss';
      const isCap = kind === 'captain';
      const spriteKey = isBoss
        ? (this.stage.bossSpriteKey || 'marine_swordsman')
        : isCap
          ? (this.stage.enemyStyle === 'marine' ? 'marine_swordsman' : 'pirate_swordsman')
          : kind;
      const isRanged = spriteKey === 'marine_rifleman' || spriteKey === 'pirate_pistol';
      const baseHp = isBoss ? 8800 : isCap ? 2150 : isRanged ? 900 : 1180;
      const baseAtk = isBoss ? 340 : isCap ? 190 : isRanged ? 150 : 125;

      const e = {
        id: Math.random().toString(36).slice(2),
        kind,
        spriteKey,
        bossAura: isBoss ? this.stage.bossAura : null,
        isRanged,
        stageStyle: this.stage.enemyStyle,
        x: pt.x, y: pt.y, z: 0, vx: 0, vy: 0,
        facing: pt.x > this.player.x ? -1 : 1,
        hp: Math.round(baseHp * scale),
        maxHp: Math.round(baseHp * scale),
        atk: Math.round(baseAtk * scale),
        spd: isBoss ? 132 : isCap ? 148 : isRanged ? 115 : 158,
        radius: isBoss ? 42 : isCap ? 28 : 22,
        state: 'move',
        animTime: Math.random() * 2,
        atkCd: 0.9 + Math.random() * 1.1,
        atkTimer: 0,
        windup: 0,
        hitFlash: 0,
        stunned: 0,
        burnTimer: 0,
        burnTick: 0,
        seed: Math.random() * 10,
      };
      this.enemies.push(e);
      if (isBoss) this.bossRef = e;
    };

    const isMarineStage = this.stage.enemyStyle === 'marine';
    const meleeMain = isMarineStage ? 'marine_swordsman' : 'pirate_swordsman';
    const meleeAlt  = isMarineStage ? 'pirate_swordsman' : 'marine_swordsman';
    const rangeMain = isMarineStage ? 'marine_rifleman'  : 'pirate_pistol';
    const rangeAlt  = isMarineStage ? 'pirate_pistol'    : 'marine_rifleman';

    if (waveNum === 1) {
      for (let i = 0; i < 3; i++) addEnemy(meleeMain);
      for (let i = 0; i < 2; i++) addEnemy(meleeAlt);
      for (let i = 0; i < 2; i++) addEnemy(rangeMain);
      addEnemy(rangeAlt);
    } else if (waveNum === 2) {
      for (let i = 0; i < 4; i++) addEnemy(meleeMain);
      for (let i = 0; i < 2; i++) addEnemy(meleeAlt);
      for (let i = 0; i < 2; i++) addEnemy(rangeMain);
      for (let i = 0; i < 2; i++) addEnemy(rangeAlt);
      addEnemy('captain');
    } else if (waveNum === 3) {
      this.cb.onAlert?.('ATTENTION : VAGUE ÉLITE !', 'elite');
      this.audio.warning();
      for (let i = 0; i < 3; i++) addEnemy(meleeMain);
      for (let i = 0; i < 2; i++) addEnemy(meleeAlt);
      for (let i = 0; i < 2; i++) addEnemy(rangeMain);
      addEnemy(rangeAlt);
      for (let i = 0; i < 3; i++) addEnemy('captain');
    } else if (waveNum === 4) {
      for (let i = 0; i < 4; i++) addEnemy(meleeMain);
      for (let i = 0; i < 3; i++) addEnemy(meleeAlt);
      for (let i = 0; i < 2; i++) addEnemy(rangeMain);
      for (let i = 0; i < 2; i++) addEnemy(rangeAlt);
      for (let i = 0; i < 3; i++) addEnemy('captain');
    } else {
      this.cb.onAlert?.(`BOSS : ${this.stage.bossName} !`, 'boss');
      this.audio.warning();
      addEnemy('boss');
      for (let i = 0; i < 2; i++) addEnemy(meleeMain);
      for (let i = 0; i < 2; i++) addEnemy(rangeAlt);
      for (let i = 0; i < 2; i++) addEnemy('captain');
    }

    this.waveTotalEnemies = this.enemies.length;
    this.emitHud(true);
  }

  applyBlessing(blessing) {
    this.blessings.push(blessing);
    const ef = blessing.effect;
    if (ef.atkMult) this.mods.atkMult += ef.atkMult;
    if (ef.skillMult) this.mods.skillMult += ef.skillMult;
    if (ef.atkSpd) this.mods.atkSpd += ef.atkSpd;
    if (ef.moveSpd) this.mods.moveSpd += ef.moveSpd;
    if (ef.cdr) this.mods.cdr = Math.max(0.45, this.mods.cdr - ef.cdr);
    if (ef.critAdd) this.mods.critAdd += ef.critAdd;
    if (ef.critDmg) this.mods.critDmg += ef.critDmg;
    if (ef.lifesteal) this.mods.lifesteal += ef.lifesteal;
    if (ef.shockwaveStun) this.mods.shockwaveStun = Math.max(this.mods.shockwaveStun, ef.shockwaveStun);
    if (ef.revive) { this.mods.revive = true; this.mods.reviveDR = ef.reviveDR; }
    if (ef.critWindBlade) this.mods.critWindBlade += ef.critWindBlade;
    if (ef.burnDps) this.mods.burnDps += ef.burnDps;
    if (ef.chainLightning) this.mods.chainLightning += ef.chainLightning;
    if (ef.shieldPct) this.mods.shieldPct += ef.shieldPct;
    if (ef.defMult) this.mods.defMult += ef.defMult;
    if (ef.waveHeal) this.mods.waveHeal += ef.waveHeal;
    if (ef.ultCharge) this.mods.ultCharge += ef.ultCharge;
    if (ef.berryMult) this.mods.berryMult += ef.berryMult;
    if (ef.lootMagnet) this.mods.lootMagnet += ef.lootMagnet;

    this.audio.levelUp();
    this.setPaused(false);
    this.spawnProps();
    this.spawnWave(this.wave + 1);
    this.emitHud(true);
  }

  // --- PLAYER ACTIONS ---
  faceNearestEnemy() {
    let best = null, bestD = 360;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (best) {
      this.player.facing = best.x >= this.player.x ? 1 : -1;
      return best;
    }
    return null;
  }

  triggerBasicAttack() {
    if (!this.running || this.paused) return;
    const p = this.player;
    if (p.actionLock > 0.04) return;

    const target = this.faceNearestEnemy();
    const isGear2 = p.def.spriteType === 'luffy' && (p.ultActiveTimer > 0 || p.def.alwaysGear2);
    const isSword = p.def.spriteType === 'zoro';

    p.comboStep = (p.comboStep + 1) % 4;
    p.comboResetTimer = 1.4;
    const spd = this.mods.atkSpd * (isGear2 ? 1.35 : 1);

    if (p.def.spriteType === 'luffy') {
      if (isGear2) {
        p.anim = p.comboStep === 3 ? 'g2_gatling' : 'g2_pistol';
        p.actionLock = 0.20 / spd;
        this.audio.punch(p.comboStep === 3);
      } else {
        p.anim = p.comboStep === 2 ? 'gatling' : p.comboStep === 3 ? 'bazooka' : 'attack';
        p.actionLock = (p.comboStep >= 2 ? 0.34 : 0.24) / spd;
        this.audio.punch(p.comboStep === 3);
      }
    } else {
      p.anim = p.comboStep === 3 ? 'poundho' : 'attack';
      p.actionLock = 0.25 / spd;
      this.audio.slash(p.comboStep === 3);
    }
    p.animTime = 0;

    const dx = target ? (target.x - p.x) : p.facing * 50;
    const dy = target ? (target.y - p.y) : 0;
    const dist = Math.hypot(dx, dy) || 1;
    this.stepMoveEntity(p, (dx / dist) * 16, (dy / dist) * 10, 3);

    const range = isGear2 ? 155 : p.comboStep >= 2 ? 135 : 112;
    const mult = (p.comboStep === 3 ? 1.45 : p.comboStep === 2 ? 1.2 : 1.0) * (isGear2 ? 1.35 : 1);
    const cx = p.x + p.facing * (range * 0.48);
    const cy = p.y;

    this.slashes.push({
      x: cx, y: cy - 24,
      facing: p.facing,
      kind: isSword ? 'sword' : isGear2 ? 'jet_punch' : (p.comboStep === 2 ? 'gatling' : 'punch'),
      radius: range * 0.65,
      color: isSword ? (p.def.tint || '#4ade80') : isGear2 ? '#fb7185' : '#fbbf24',
      life: 0.22, maxLife: 0.22,
    });

    this.dealAreaDamage(cx, cy, range * 0.72, mult, {
      knockback: p.comboStep === 3 ? 210 : 85,
      stun: this.mods.shockwaveStun > 0 ? this.mods.shockwaveStun : 0,
      isBasic: true,
    });

    if (this.mods.shockwaveStun > 0) {
      this.slashes.push({
        x: cx, y: cy - 10, facing: p.facing, kind: 'ring',
        radius: range * 0.8, color: '#a855f7', life: 0.28, maxLife: 0.28,
      });
    }
  }

  triggerSkill1() {
    if (!this.running || this.paused) return;
    const p = this.player;
    if (p.s1Cd > 0) return;

    const target = this.faceNearestEnemy();
    const s1 = p.def.skills.s1;
    p.s1Cd = (s1.cd || 5) * this.mods.cdr;
    p.actionLock = 0.36;
    p.animTime = 0;

    if (p.def.spriteType === 'zoro') {
      p.anim = 'tatsumaki';
      this.audio.slash(true);
      this.shake = Math.max(this.shake, 9);
      this.slashes.push({
        x: p.x, y: p.y - 20, facing: p.facing, kind: 'tornado',
        radius: 170, color: p.def.tint || '#22c55e', life: 0.65, maxLife: 0.65,
      });
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < 230) {
          this.stepMoveEntity(e, (p.x - e.x) * 0.42, (p.y - e.y) * 0.42, 4);
        }
      }
      this.dealAreaDamage(p.x, p.y, 180, 2.35 * this.mods.skillMult, { knockback: 50, stun: 0.8, isSkill: true });
      this.spawnPopText(p.x, p.y - 78, 'TATSUMAKI !', '#4ade80', true);
    } else {
      p.anim = (p.ultActiveTimer > 0 || p.def.alwaysGear2) ? 'g2_pistol' : 'attack';
      this.audio.punch(true);
      this.shake = Math.max(this.shake, 7);
      const ang = target ? Math.atan2(target.y - p.y, target.x - p.x) : (p.facing > 0 ? 0 : Math.PI);
      this.projectiles.push({
        fromPlayer: true,
        kind: 'jet_pistol',
        x: p.x + Math.cos(ang) * 28,
        y: p.y + Math.sin(ang) * 18,
        vx: Math.cos(ang) * 740,
        vy: Math.sin(ang) * 480,
        radius: 36,
        mult: 2.4 * this.mods.skillMult,
        pierce: true,
        hitSet: new Set(),
        color: '#f97316',
        life: 0.58,
      });
      this.spawnPopText(p.x, p.y - 78, 'JET PISTOL !', '#fb923c', true);
    }
    this.emitHud();
  }

  triggerSkill2() {
    if (!this.running || this.paused) return;
    const p = this.player;
    if (p.s2Cd > 0) return;

    const target = this.faceNearestEnemy();
    const s2 = p.def.skills.s2;
    p.s2Cd = (s2.cd || 7.5) * this.mods.cdr;
    p.actionLock = 0.45;
    p.animTime = 0;

    if (p.def.spriteType === 'zoro') {
      p.anim = 'poundho';
      this.audio.slash(true);
      this.shake = Math.max(this.shake, 10);
      const ang = target ? Math.atan2(target.y - p.y, target.x - p.x) : (p.facing > 0 ? 0 : Math.PI);
      this.projectiles.push({
        fromPlayer: true,
        kind: 'pound_ho',
        x: p.x + Math.cos(ang) * 26,
        y: p.y + Math.sin(ang) * 16,
        vx: Math.cos(ang) * 620,
        vy: Math.sin(ang) * 410,
        radius: 56,
        mult: 3.1 * this.mods.skillMult,
        pierce: true,
        hitSet: new Set(),
        color: p.def.tint || '#22c55e',
        life: 0.88,
      });
      this.spawnPopText(p.x, p.y - 80, '108 POUND HO !', '#4ade80', true);
    } else {
      p.anim = 'bazooka';
      this.audio.punch(true);
      this.shake = Math.max(this.shake, 15);
      this.hitstop = 0.045;
      const sx = p.x + p.facing * 80;
      const sy = p.y;
      this.slashes.push({
        x: sx, y: sy - 26, facing: p.facing, kind: 'gear3',
        radius: 190, color: '#ef4444', life: 0.55, maxLife: 0.55,
      });
      this.dealAreaDamage(sx, sy, 200, 3.3 * this.mods.skillMult, { knockback: 260, stun: 1.8, isSkill: true });
      this.spawnBurst(sx, sy - 10, '#f97316', 24);
      this.spawnPopText(sx, sy - 92, 'GEAR THIRD !', '#ef4444', true);
    }
    this.emitHud();
  }

  triggerDash() {
    if (!this.running || this.paused) return;
    const p = this.player;
    if (p.dashCd > 0) return;
    p.dashCd = 1.6 * this.mods.cdr;
    p.invuln = 0.42;
    this.audio.dash();

    const mv = this.getMoveVector();
    const dx = (mv.x || mv.y) ? mv.x : p.facing;
    const dy = (mv.x || mv.y) ? mv.y : 0;
    const len = Math.hypot(dx, dy) || 1;
    const dashDist = (p.ultActiveTimer > 0 || p.def.alwaysGear2) ? 190 : 145;

    const startX = p.x, startY = p.y;
    this.stepMoveEntity(p, (dx / len) * dashDist, (dy / len) * dashDist * 0.68, 10);

    for (let i = 0; i < 4; i++) {
      const f = i / 4;
      this.particles.push({
        x: startX + (p.x - startX) * f,
        y: startY + (p.y - startY) * f - 24,
        vx: 0, vy: -10, r: 12 - i * 2,
        color: (p.ultActiveTimer > 0 || p.def.alwaysGear2) ? '#fda4af' : '#bae6fd',
        life: 0.25, maxLife: 0.25,
      });
    }
    this.spawnPopText(p.x, p.y - 66, 'ESQUIVE', '#38bdf8', false);
    this.emitHud();
  }

  triggerUltimate() {
    if (!this.running || this.paused) return;
    const p = this.player;
    if (p.ultCharge < 100) return;
    p.ultCharge = 0;
    p.invuln = 1.4;
    p.actionLock = 0.65;
    p.animTime = 0;
    this.darkenOverlay = 0.72;
    this.shake = 18;
    this.hitstop = 0.06;

    if (p.def.spriteType === 'zoro') {
      p.anim = 'ult_dash';
      this.audio.ultimate('onigiri');
      this.cutin = { text: 'SANTORYU OUGI : ONI GIRI !', color: '#4ade80', sub: p.def.name, timer: 1.15 };

      const startX = p.x, startY = p.y;
      const target = this.enemies[0];
      const ang = target ? Math.atan2(target.y - p.y, target.x - p.x) : (p.facing > 0 ? 0 : Math.PI);
      p.facing = Math.cos(ang) >= 0 ? 1 : -1;
      this.stepMoveEntity(p, Math.cos(ang) * 280, Math.sin(ang) * 180, 12);

      this.slashes.push({
        x: (startX + p.x) / 2, y: (startY + p.y) / 2 - 24,
        facing: p.facing, kind: 'onigiri_x', radius: 240, color: '#4ade80', life: 0.75, maxLife: 0.75,
      });

      this.dealAreaDamage((startX + p.x) / 2, (startY + p.y) / 2, 310, 5.2 * this.mods.skillMult, {
        knockback: 200, stun: 2.0, forceCrit: true, isSkill: true,
      });
      this.spawnBurst(p.x, p.y - 20, '#a855f7', 30);
      this.spawnBurst(p.x, p.y - 20, '#4ade80', 22);
    } else {
      p.anim = 'g2_transform';
      p.ultActiveTimer = 12.0;
      this.audio.ultimate('gear2');
      this.cutin = { text: 'GEAR SECOND : JET GATLING !', color: '#fb7185', sub: p.def.name, timer: 1.2 };
      this.slashes.push({
        x: p.x, y: p.y - 20, facing: p.facing, kind: 'ring',
        radius: 280, color: '#fb7185', life: 0.65, maxLife: 0.65,
      });
      this.dealAreaDamage(p.x, p.y, 280, 4.4 * this.mods.skillMult, {
        knockback: 240, stun: 1.8, forceCrit: true, isSkill: true,
      });
      this.spawnBurst(p.x, p.y - 24, '#fda4af', 34);
    }
    this.emitHud(true);
  }

  triggerSwapOrAssist() {
    if (!this.running || this.paused) return;
    if (this.crewIds.length < 2) return;
    const p = this.player;
    if (p.assistCd > 0) return;

    const prevId = this.crewIds[this.activeIdx];
    this.activeIdx = (this.activeIdx + 1) % this.crewIds.length;
    const nextId = this.crewIds[this.activeIdx];
    const nextStats = this.storage.getCharStats(nextId);
    const hpRatio = p.hp / p.maxHp;

    const ax = this.isWalkable(p.x - p.facing * 52, p.y + 10) ? p.x - p.facing * 52 : p.x;
    const ay = this.isWalkable(p.x - p.facing * 52, p.y + 10) ? p.y + 10 : p.y;

    this.assistUnit = {
      id: prevId,
      def: CHARACTERS[prevId],
      x: ax, y: ay,
      facing: p.facing,
      anim: CHARACTERS[prevId].spriteType === 'zoro' ? 'tatsumaki' : 'gatling',
      animTime: 0,
      timer: 2.6,
      hitTick: 0.25,
    };

    p.id = nextId;
    p.def = CHARACTERS[nextId];
    p.maxHp = nextStats.hp;
    p.hp = Math.max(1, Math.round(nextStats.hp * hpRatio));
    p.atk = nextStats.atk;
    p.defStat = nextStats.def;
    p.crit = nextStats.crit;
    p.baseSpd = 265 * nextStats.spd;
    p.assistCd = 5.0;
    p.invuln = 0.6;
    p.anim = 'attack';
    p.animTime = 0;

    this.audio.dash();
    this.audio.slash(false);
    this.slashes.push({
      x: p.x, y: p.y - 16, facing: p.facing, kind: 'ring',
      radius: 140, color: p.def.accent, life: 0.35, maxLife: 0.35,
    });
    this.dealAreaDamage(p.x, p.y, 155, 1.8, { knockback: 130, stun: 0.6 });
    this.spawnPopText(p.x, p.y - 84, `RELAIS : ${(p.def.shortName || p.def.name).toUpperCase()} !`, p.def.accent, true);
    this.emitHud(true);
  }

  // --- COMBAT MATH ---
  dealAreaDamage(cx, cy, radius, mult, opts = {}) {
    let hitAny = false;
    const explodedBarrels = [];

    for (let i = this.props.length - 1; i >= 0; i--) {
      const pr = this.props[i];
      if (Math.hypot(pr.x - cx, pr.y - cy) <= radius + 28) {
        pr.hp -= 1;
        pr.hitFlash = 0.14;
        this.spawnBurst(pr.x, pr.y - 16, pr.explosive ? '#ef4444' : '#d97706', 7);
        if (pr.hp <= 0) {
          this.props.splice(i, 1);
          this.audio.punch(pr.explosive);
          if (pr.explosive) {
            explodedBarrels.push(pr);
          } else {
            this.dropLoot(pr.x, pr.y, true);
          }
        }
      }
    }

    // Trigger fiery TNT Barrel AoE explosions!
    for (const tnt of explodedBarrels) {
      this.shake = Math.max(this.shake, 16);
      this.slashes.push({ x: tnt.x, y: tnt.y - 18, kind: 'ring', radius: 225, color: '#f97316', life: 0.55, maxLife: 0.55 });
      this.spawnBurst(tnt.x, tnt.y - 20, '#ef4444', 28);
      this.spawnBurst(tnt.x, tnt.y - 20, '#fde047', 18);
      this.spawnPopText(tnt.x, tnt.y - 72, 'BOUM !', '#f97316', true);
      this.dropLoot(tnt.x, tnt.y, true, 2);
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const en = this.enemies[j];
        if (Math.hypot(en.x - tnt.x, (en.y - tnt.y) * 1.2) <= 220) {
          this.hitEnemy(en, 2.8, { knockback: 260, stun: 1.5, forceCrit: true });
        }
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const dist = Math.hypot(e.x - cx, (e.y - cy) * 1.35);
      if (dist <= radius + e.radius) {
        this.hitEnemy(e, mult, opts);
        hitAny = true;
      }
    }

    if (hitAny && this.mods.chainLightning > 0 && opts.isBasic) {
      this.player.hitCountForLightning += 1;
      if (this.player.hitCountForLightning >= 3) {
        this.player.hitCountForLightning = 0;
        const targets = this.enemies.slice(0, 3);
        targets.forEach(t => {
          this.slashes.push({ x: t.x, y: t.y - 25, kind: 'lightning', radius: 65, color: '#38bdf8', life: 0.24, maxLife: 0.24 });
          this.hitEnemy(t, this.mods.chainLightning, { knockback: 25, stun: 0.35, noChain: true });
        });
      }
    }
  }

  hitEnemy(e, mult, opts = {}) {
    const p = this.player;
    const comboBonus = 1 + Math.min(0.5, this.combo * 0.01);
    const critChance = p.crit + this.mods.critAdd;
    const isCrit = opts.forceCrit || (Math.random() * 100 < critChance);
    const variance = 0.92 + Math.random() * 0.16;
    let dmg = Math.round(p.atk * 1.85 * this.mods.atkMult * mult * comboBonus * variance * (isCrit ? this.mods.critDmg : 1));

    e.hp -= dmg;
    e.hitFlash = 0.14;
    if (opts.stun && e.kind !== 'boss') e.stunned = Math.max(e.stunned, opts.stun);
    else if (opts.stun && e.kind === 'boss') e.stunned = Math.max(e.stunned, opts.stun * 0.35);

    if (this.mods.burnDps > 0) e.burnTimer = 3.0;

    const ang = Math.atan2(e.y - p.y, e.x - p.x);
    const kb = (opts.knockback || 70) * (e.kind === 'boss' ? 0.15 : e.kind === 'captain' ? 0.45 : 1);
    e.vx += Math.cos(ang) * kb * 3.5;
    e.vy += Math.sin(ang) * kb * 2.4;
    if (kb > 60 && e.kind !== 'boss') { e.state = 'hit'; e.animTime = 0; }

    this.combo += 1;
    this.comboTimer = 2.6;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    p.ultCharge = Math.min(100, p.ultCharge + (isCrit ? 4.5 : 2.8) * this.mods.ultCharge);

    if (this.mods.lifesteal > 0) {
      this.healPlayer(Math.max(4, Math.round(dmg * this.mods.lifesteal * 0.12)));
    }

    if (isCrit && this.mods.critWindBlade > 0 && !opts.noWind) {
      this.slashes.push({ x: e.x, y: e.y - 20, facing: p.facing, kind: 'sword', radius: 95, color: '#67e8f9', life: 0.25, maxLife: 0.25 });
      for (const other of this.enemies) {
        if (other !== e && Math.hypot(other.x - e.x, other.y - e.y) < 120) {
          this.hitEnemy(other, this.mods.critWindBlade, { knockback: 35, noWind: true, noChain: true });
        }
      }
    }

    this.audio.hit(isCrit);
    this.spawnBurst(e.x, e.y - 26, isCrit ? '#fbbf24' : '#f8fafc', isCrit ? 11 : 6);
    if (isCrit) {
      this.shake = Math.max(this.shake, 5.5);
      this.spawnPopText(e.x + (Math.random() - 0.5) * 20, e.y - 62, `CRIT! ${dmg.toLocaleString('fr-FR')}`, '#fde047', true);
    } else {
      this.spawnPopText(e.x + (Math.random() - 0.5) * 18, e.y - 54, dmg.toLocaleString('fr-FR'), '#ffffff', false);
    }

    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) this.enemies.splice(idx, 1);
      if (e.spriteKey) {
        this.corpses.push({
          spriteKey: e.spriteKey,
          x: e.x, y: e.y,
          vx: Math.cos(ang) * 95,
          vy: Math.sin(ang) * 60,
          facing: e.facing,
          scale: e.kind === 'boss' ? 2.25 : e.kind === 'captain' ? 1.78 : 1.48,
          animTime: 0,
          life: 0.78,
        });
      }
      this.runKills += 1;
      this.waveKilled += 1;
      this.spawnBurst(e.x, e.y - 24, '#f97316', e.kind === 'boss' ? 40 : 14);
      this.dropLoot(e.x, e.y, false, e.kind === 'boss' ? 8 : e.kind === 'captain' ? 3 : 1);
      if (e === this.bossRef) this.bossRef = null;
      this.emitHud();
    }
  }

  hurtPlayer(rawDmg) {
    const p = this.player;
    if (p.invuln > 0) return;
    const dr = (p.reviveDRTimer > 0 ? this.mods.reviveDR : 0);
    const defMit = 100 / (100 + p.defStat * 0.45 * this.mods.defMult);
    let dmg = Math.max(18, Math.round(rawDmg * defMit * (1 - dr)));

    if (p.shield > 0) {
      const absorb = Math.min(p.shield, dmg);
      p.shield -= absorb;
      dmg -= absorb;
    }
    if (dmg > 0) {
      p.hp -= dmg;
      p.hitFlash = 0.2;
      p.invuln = 0.35;
      this.shake = Math.max(this.shake, 8);
      this.spawnPopText(p.x, p.y - 68, `-${dmg}`, '#f87171', false);
    }

    if (p.hp <= 0) {
      if (this.mods.revive && !p.reviveUsed) {
        p.reviveUsed = true;
        p.hp = Math.round(p.maxHp * 0.5);
        p.reviveDRTimer = 10.0;
        p.invuln = 2.0;
        this.audio.ultimate('gear2');
        this.cutin = { text: 'VOLONTÉ DU CHAPEAU DE PAILLE !', color: '#fbbf24', sub: 'RÉSURRECTION · +30% RÉD. DÉGÂTS', timer: 1.4 };
        this.slashes.push({ x: p.x, y: p.y - 20, kind: 'ring', radius: 220, color: '#fbbf24', life: 0.7, maxLife: 0.7 });
        this.dealAreaDamage(p.x, p.y, 210, 2.0, { knockback: 260, stun: 1.5 });
      } else {
        p.hp = 0;
        this.finishRun(false);
      }
    }
    this.emitHud();
  }

  healPlayer(amount) {
    const p = this.player;
    const prev = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    const gained = p.hp - prev;
    if (gained > 0) {
      this.spawnPopText(p.x, p.y - 68, `+${gained} PV`, '#4ade80', false);
    }
  }

  dropLoot(x, y, fromProp = false, count = 1) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 12 + Math.random() * 28;
      const tx = x + Math.cos(ang) * dist;
      const ty = y + Math.sin(ang) * dist * 0.6;
      const ok = this.isWalkable(tx, ty, true);
      const isMeat = fromProp ? (Math.random() < 0.55) : (Math.random() < 0.16);
      this.loots.push({
        x: ok ? tx : x, y: ok ? ty : y, z: 18,
        vz: 95 + Math.random() * 40,
        type: isMeat ? 'meat' : 'berry',
        value: isMeat ? Math.round(this.player.maxHp * 0.16) : Math.round((140 + this.wave * 65) * this.mods.berryMult),
        life: 14,
      });
    }
  }

  spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 55 + Math.random() * 170;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.7 - 30,
        r: 2.5 + Math.random() * 4.5,
        color,
        life: 0.25 + Math.random() * 0.3,
        maxLife: 0.55,
      });
    }
  }

  spawnPopText(x, y, text, color, big = false) {
    this.popups.push({ x, y, text, color, big, life: big ? 0.95 : 0.7, maxLife: big ? 0.95 : 0.7, vy: big ? -58 : -44 });
  }

  getMoveVector() {
    let x = this.joyVec.x;
    let y = this.joyVec.y;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    const mag = Math.hypot(x, y);
    if (mag > 1) { x /= mag; y /= mag; }
    return { x, y };
  }

  // --- MAIN UPDATE LOOP ---
  update(dt) {
    this.time += dt;
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 36);
    if (this.darkenOverlay > 0) this.darkenOverlay = Math.max(0, this.darkenOverlay - dt * 1.4);
    if (this.cutin) {
      this.cutin.timer -= dt;
      if (this.cutin.timer <= 0) this.cutin = null;
    }

    const p = this.player;
    p.animTime += dt;
    if (p.actionLock > 0) p.actionLock -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
    if (p.s1Cd > 0) p.s1Cd = Math.max(0, p.s1Cd - dt);
    if (p.s2Cd > 0) p.s2Cd = Math.max(0, p.s2Cd - dt);
    if (p.assistCd > 0) p.assistCd = Math.max(0, p.assistCd - dt);
    if (p.reviveDRTimer > 0) p.reviveDRTimer = Math.max(0, p.reviveDRTimer - dt);
    if (p.comboResetTimer > 0) {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0) p.comboStep = 0;
    }

    const isGear2 = p.def.spriteType === 'luffy' && (p.ultActiveTimer > 0 || p.def.alwaysGear2);
    if (p.ultActiveTimer > 0) p.ultActiveTimer = Math.max(0, p.ultActiveTimer - dt);

    if (isGear2 && Math.random() < 0.45) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 28,
        y: p.y - 26 + (Math.random() - 0.5) * 24,
        vx: (Math.random() - 0.5) * 20,
        vy: -45 - Math.random() * 35,
        r: 5 + Math.random() * 6,
        color: 'rgba(255,228,230,0.75)',
        life: 0.4, maxLife: 0.4,
      });
    }

    if (this.attackHeld && p.actionLock <= 0.04) {
      this.triggerBasicAttack();
    }

    const mv = this.getMoveVector();
    const moving = Math.hypot(mv.x, mv.y) > 0.08;
    const moveSpeed = p.baseSpd * this.mods.moveSpd * (isGear2 ? 1.35 : 1) * (p.actionLock > 0 ? 0.35 : 1);

    if (moving) {
      if (Math.abs(mv.x) > 0.1) p.facing = mv.x > 0 ? 1 : -1;
      this.moveEntity(p, mv.x * moveSpeed * dt, mv.y * moveSpeed * 0.72 * dt);
      if (p.actionLock <= 0) {
        p.anim = isGear2 ? 'g2_run' : 'run';
      }
    } else if (p.actionLock <= 0) {
      p.anim = isGear2 ? 'g2_run' : 'idle';
    }

    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Tag-team assist ally
    if (this.assistUnit) {
      const a = this.assistUnit;
      a.timer -= dt;
      a.animTime += dt;
      a.hitTick -= dt;
      const target = this.enemies[0];
      if (target) {
        const dx = target.x - a.x, dy = target.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        a.facing = dx >= 0 ? 1 : -1;
        if (d > 80) {
          this.moveEntity(a, (dx / d) * 260 * dt, (dy / d) * 185 * dt);
        } else if (a.hitTick <= 0) {
          a.hitTick = 0.45;
          this.slashes.push({ x: target.x, y: target.y - 20, facing: a.facing, kind: a.def.spriteType === 'zoro' ? 'sword' : 'gatling', radius: 90, color: a.def.accent, life: 0.22, maxLife: 0.22 });
          this.hitEnemy(target, 0.95, { knockback: 60 });
        }
      }
      if (a.timer <= 0) this.assistUnit = null;
    }

    // Enemy AI with exact tile & prop collision avoidance
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.animTime = (e.animTime || 0) + dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick -= dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.6;
          this.spawnBurst(e.x, e.y - 26, '#f97316', 4);
          this.hitEnemy(e, this.mods.burnDps, { knockback: 0, noChain: true, noWind: true });
          if (e.hp <= 0) continue;
        }
      }

      if (Math.hypot(e.vx, e.vy) > 4) {
        this.moveEntity(e, e.vx * dt, e.vy * dt);
        e.vx *= Math.pow(0.015, dt);
        e.vy *= Math.pow(0.015, dt);
      } else if (e.state === 'hit') {
        e.state = 'move';
        e.animTime = 0;
      }

      if (e.stunned > 0) {
        e.stunned -= dt;
        continue;
      }

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      e.facing = dx >= 0 ? 1 : -1;
      e.atkCd -= dt;

      const idealRange = e.isRanged ? 285 : e.kind === 'boss' ? 105 : 68;

      if (e.state === 'windup') {
        e.windup -= dt;
        if (e.windup <= 0) {
          e.state = 'attack';
          e.animTime = 0;
          e.atkTimer = 0.42;
          if (e.isRanged) {
            const ang = Math.atan2(dy, dx);
            const shots = e.kind === 'boss' ? [-0.22, 0, 0.22] : [0];
            for (const spread of shots) {
              this.projectiles.push({
                fromPlayer: false, kind: 'bullet',
                x: e.x + Math.cos(ang + spread) * 22, y: e.y - 28 + Math.sin(ang + spread) * 12,
                vx: Math.cos(ang + spread) * 380, vy: Math.sin(ang + spread) * 270,
                radius: 10, dmg: e.atk, color: '#fbbf24', life: 1.8,
              });
            }
          } else {
            if (dist < idealRange + 52) {
              this.hurtPlayer(e.atk);
            }
            if (e.kind === 'boss') {
              this.slashes.push({ x: e.x, y: e.y - 16, kind: 'ring', radius: 155, color: e.bossAura || '#ef4444', life: 0.38, maxLife: 0.38 });
              this.shake = Math.max(this.shake, 7);
            }
          }
          e.atkCd = e.kind === 'boss' ? 1.55 : e.isRanged ? 2.1 : 1.45;
        }
      } else if (e.state === 'attack') {
        e.atkTimer -= dt;
        if (e.atkTimer <= 0) {
          e.state = 'move';
          e.animTime = 0;
        }
      } else {
        let sx = 0, sy = 0;
        for (const other of this.enemies) {
          if (other === e) continue;
          const od = Math.hypot(e.x - other.x, e.y - other.y);
          if (od < 46 && od > 0.1) {
            sx += (e.x - other.x) / od;
            sy += (e.y - other.y) / od;
          }
        }
        if (dist > idealRange) {
          e.state = 'move';
          this.moveEntity(e, ((dx / dist) * e.spd + sx * 65) * dt, ((dy / dist) * e.spd * 0.72 + sy * 48) * dt);
        } else if (e.atkCd <= 0) {
          e.state = 'windup';
          e.animTime = 0;
          e.windup = e.kind === 'boss' ? 0.55 : e.isRanged ? 0.62 : 0.42;
        } else {
          e.state = 'idle';
        }
      }
    }

    // Update knocked-down enemy corpses
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      c.animTime += dt;
      c.life -= dt;
      this.moveEntity(c, c.vx * dt, c.vy * dt);
      c.vx *= Math.pow(0.03, dt);
      c.vy *= Math.pow(0.03, dt);
      if (c.life <= 0) this.corpses.splice(i, 1);
    }

    // Update projectiles (stop enemy bullets on solid fortress walls!)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      // Check solid fortress wall block for enemy bullets
      if (!pr.fromPlayer) {
        const { c, r } = worldToIso(pr.x, pr.y + 20);
        const ci = Math.round(c), ri = Math.round(r);
        if (ci >= 0 && ci < GRID_SIZE && ri >= 0 && ri < GRID_SIZE) {
          const cell = this.mapData.grid[ri][ci];
          if (cell && cell.tile && cell.solid) {
            this.spawnBurst(pr.x, pr.y, '#cbd5e1', 4);
            pr.life = 0;
          }
        }
      }

      if (pr.life > 0) {
        if (pr.fromPlayer) {
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (pr.hitSet.has(e.id)) continue;
            if (Math.hypot(e.x - pr.x, (e.y - pr.y) * 1.25) < pr.radius + e.radius) {
              pr.hitSet.add(e.id);
              this.hitEnemy(e, pr.mult, { knockback: 140, stun: 0.45, isSkill: true });
              if (!pr.pierce) { pr.life = 0; break; }
            }
          }
        } else {
          if (Math.hypot(p.x - pr.x, (p.y - 24 - pr.y) * 1.2) < pr.radius + 18) {
            this.hurtPlayer(pr.dmg);
            pr.life = 0;
          }
        }
      }
      if (pr.life <= 0) this.projectiles.splice(i, 1);
    }

    // Update loots
    for (let i = this.loots.length - 1; i >= 0; i--) {
      const l = this.loots[i];
      l.life -= dt;
      if (l.z > 0 || l.vz > 0) {
        l.z += l.vz * dt;
        l.vz -= 340 * dt;
        if (l.z < 0) { l.z = 0; l.vz = 0; }
      }
      const d = Math.hypot(p.x - l.x, p.y - l.y);
      if (d < this.mods.lootMagnet) {
        l.x += ((p.x - l.x) / (d || 1)) * 420 * dt;
        l.y += ((p.y - l.y) / (d || 1)) * 420 * dt;
      }
      if (d < 30) {
        if (l.type === 'berry') {
          this.runBerrys += l.value;
          this.audio.coin();
          this.spawnPopText(l.x, l.y - 36, `+${l.value} ฿`, '#fbbf24', false);
        } else {
          this.healPlayer(l.value);
          this.audio.heal();
        }
        this.loots.splice(i, 1);
        this.emitHud();
        continue;
      }
      if (l.life <= 0) this.loots.splice(i, 1);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pp = this.popups[i];
      pp.y += pp.vy * dt; pp.vy *= 0.94; pp.life -= dt;
      if (pp.life <= 0) this.popups.splice(i, 1);
    }
    for (const pr of this.props) if (pr.hitFlash > 0) pr.hitFlash -= dt;
    for (const a of this.ambientParticles) {
      a.x += (a.vx + Math.sin(this.time * 1.5 + a.phase) * 14) * dt;
      a.y += a.vy * dt;
      if (a.y < -20) a.y = WORLD_H + 15;
      if (a.y > WORLD_H + 20) a.y = -15;
      if (a.x < -20) a.x = WORLD_W + 15;
      if (a.x > WORLD_W + 20) a.x = -15;
    }

    if (this.enemies.length === 0) {
      this.waveClearDelay += dt;
      if (this.waveClearDelay > 0.75) {
        if (this.wave < this.maxWaves) {
          this.setPaused(true);
          this.cb.onWaveCleared?.({
            wave: this.wave,
            stage: this.stage,
            playerHp: p.hp,
            playerMaxHp: p.maxHp,
            runBerrys: this.runBerrys,
            blessings: this.blessings,
          });
        } else {
          this.finishRun(true);
        }
      }
    }

    const pElev = getGroundElev(this.mapData, p.x, p.y);
    this.camera.x += (p.x - this.camera.x) * Math.min(1, dt * 7.5);
    this.camera.y += ((p.y - pElev) - this.camera.y) * Math.min(1, dt * 7.5);

    if (Math.floor(this.time * 15) !== Math.floor((this.time - dt) * 15)) {
      this.emitHud();
    }
  }

  finishRun(won) {
    this.setPaused(true);
    const bonusBerrys = won ? this.stage.rewardBerrys : Math.round(this.stage.rewardBerrys * 0.25 * (this.wave / this.maxWaves));
    const bonusGems = won ? this.stage.rewardGems : Math.round(this.stage.rewardGems * 0.2);
    const totalBerrys = this.runBerrys + bonusBerrys;
    const exp = this.runKills * 18 + (won ? 450 : 120);

    this.storage.grantRunRewards({
      berrys: totalBerrys,
      gems: bonusGems,
      exp,
      kills: this.runKills,
      maxCombo: this.maxCombo,
      won,
    });

    if (won) this.audio.levelUp();
    this.cb.onRunEnd?.({
      won,
      stage: this.stage,
      waveReached: this.wave,
      kills: this.runKills,
      maxCombo: this.maxCombo,
      berrys: totalBerrys,
      gems: bonusGems,
      exp,
      blessings: this.blessings,
    });
  }

  emitHud(force = false) {
    const p = this.player;
    this.cb.onHudUpdate?.({
      charId: p.id,
      charName: p.def.shortName || p.def.name,
      avatar: p.def.avatar,
      partnerId: this.crewIds[(this.activeIdx + 1) % this.crewIds.length],
      level: this.storage.state.unlockedCrew[p.id]?.level || 40,
      hp: p.hp, maxHp: p.maxHp,
      shield: p.shield, maxShield: p.maxShield,
      ultCharge: p.ultCharge,
      ultActive: p.ultActiveTimer > 0 || !!p.def.alwaysGear2,
      s1Cd: p.s1Cd, s1Max: (p.def.skills.s1.cd || 5) * this.mods.cdr,
      s2Cd: p.s2Cd, s2Max: (p.def.skills.s2.cd || 7.5) * this.mods.cdr,
      dashCd: p.dashCd,
      assistCd: p.assistCd,
      skills: p.def.skills,
      wave: this.wave, maxWaves: this.maxWaves,
      stageName: this.stage.name,
      stageNum: this.stage.stageNum,
      remainingEnemies: this.enemies.length,
      totalEnemies: this.waveTotalEnemies,
      combo: this.combo,
      runBerrys: this.runBerrys,
      boss: this.bossRef ? { name: this.stage.bossName, hp: this.bossRef.hp, maxHp: this.bossRef.maxHp } : null,
      blessings: this.blessings,
      force,
    });
  }

  // --- RENDERING ---
  render() {
    const ctx = this.ctx;
    const w = this.viewW;
    const h = this.viewH;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = '#0a2947';
    ctx.fillRect(0, 0, w, h);

    const zoom = Math.max(0.76, Math.min(1.02, h / 860));
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;

    const halfW = (w / 2) / zoom;
    const halfH = (h / 2) / zoom;
    const camX = Math.max(halfW * 0.5, Math.min(WORLD_W - halfW * 0.5, this.camera.x));
    const camY = Math.max(halfH * 0.5, Math.min(WORLD_H - halfH * 0.5, this.camera.y));

    ctx.save();
    ctx.translate(w / 2 + sx, h / 2 + sy);
    ctx.scale(zoom, zoom);
    ctx.translate(-camX, -camY);

    // 1. Pre-rendered Tilemap Ground Layer (Ocean + Interlocking Isometric Floor Tiles)
    if (this.groundCanvas) {
      ctx.drawImage(this.groundCanvas, 0, 0);
    }

    // 2. Darken overlay for Ultimate cinematics
    if (this.darkenOverlay > 0.01) {
      ctx.fillStyle = `rgba(5, 8, 18, ${this.darkenOverlay * 0.75})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // 3. True 2.5D Y-Sorted Render Queue (Retaining Walls, Props, Heroes, Enemies with smooth Stair/Terrace Elevation!)
    const drawables = [];
    const viewMinX = camX - halfW - 220;
    const viewMaxX = camX + halfW + 220;
    const viewMinY = camY - halfH - 220;
    const viewMaxY = camY + halfH + 300;
    const elevAt = (x, y) => getGroundElev(this.mapData, x, y);

    for (const st of this.structures) {
      if (st.x < viewMinX || st.x > viewMaxX || st.y < viewMinY || st.y > viewMaxY) continue;
      drawables.push({ y: st.y + (st.zBias || 0), fn: () => this.sprites.drawEnvSprite(ctx, st) });
    }
    for (const pr of this.props) {
      if (pr.x < viewMinX || pr.x > viewMaxX || pr.y < viewMinY || pr.y > viewMaxY) continue;
      drawables.push({ y: pr.y, fn: () => this.sprites.drawEnvSprite(ctx, pr) });
    }
    for (const c of this.corpses) {
      const ez = elevAt(c.x, c.y);
      drawables.push({ y: c.y - 2, fn: () => this.sprites.drawDefeatedEnemy(ctx, ez ? { ...c, y: c.y - ez } : c) });
    }
    for (const l of this.loots) {
      const ez = elevAt(l.x, l.y);
      drawables.push({ y: l.y, fn: () => this.drawLoot(ctx, ez ? { ...l, y: l.y - ez } : l) });
    }
    for (const e of this.enemies) {
      const ez = elevAt(e.x, e.y);
      drawables.push({ y: e.y, fn: () => this.sprites.drawEnemy(ctx, ez ? { ...e, y: e.y - ez } : e, this.time) });
    }
    if (this.assistUnit) {
      const a = this.assistUnit;
      const ez = elevAt(a.x, a.y);
      drawables.push({
        y: a.y,
        fn: () => this.sprites.drawHero(ctx, a.def.spriteType, a.anim, a.animTime, a.x, a.y - ez, 0, a.facing, 1.48, a.def.accent, 0),
      });
    }

    const p = this.player;
    const pEz = elevAt(p.x, p.y);
    const pDrawY = p.y - pEz;
    const isGear2 = p.def.spriteType === 'luffy' && (p.ultActiveTimer > 0 || p.def.alwaysGear2);
    drawables.push({
      y: p.y,
      fn: () => {
        if (isGear2) {
          ctx.save();
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.78)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(p.x, pDrawY + 3, 32 + Math.sin(this.time * 12) * 4, 13, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        if (p.shield > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.fillStyle = 'rgba(56, 189, 248, 0.10)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, pDrawY - 36, 36, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        this.sprites.drawHero(ctx, p.def.spriteType, p.anim, p.animTime, p.x, pDrawY, p.z, p.facing, 1.56, isGear2 ? '#fb7185' : p.def.tint, p.hitFlash);
      },
    });

    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();

    // 4. Projectiles & Slash VFX
    this.renderSlashes(ctx);
    this.renderProjectiles(ctx);

    // 5. Combat Particles
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      const ez = elevAt(pt.x, pt.y);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - ez, pt.r * alpha + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Stage Ambient Particles
    this.renderAmbient(ctx);

    // 7. Floating Damage Popups
    for (const pp of this.popups) {
      const alpha = Math.min(1, (pp.life / pp.maxLife) * 1.4);
      const ez = elevAt(pp.x, pp.y);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = pp.big ? '900 23px "Trebuchet MS", sans-serif' : '800 16px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(pp.text, pp.x, pp.y - ez);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y - ez);
      ctx.restore();
    }

    ctx.restore();

    // 8. Ultimate Cut-In Banner
    if (this.cutin) {
      const alpha = Math.min(1, this.cutin.timer * 2.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      const by = h * 0.36;
      ctx.fillStyle = 'rgba(10, 14, 26, 0.88)';
      ctx.fillRect(0, by - 36, w, 72);
      ctx.fillStyle = this.cutin.color;
      ctx.fillRect(0, by - 36, w, 3);
      ctx.fillRect(0, by + 33, w, 3);
      ctx.font = '900 20px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.fillText(this.cutin.text, w / 2, by + 2);
      ctx.font = '700 11px sans-serif';
      ctx.fillStyle = this.cutin.color;
      ctx.fillText(this.cutin.sub.toUpperCase(), w / 2, by + 22);
      ctx.restore();
    }

    ctx.restore();
    this.renderMinimap();
  }

  drawLoot(ctx, l) {
    const icon = l.type === 'meat' ? this.sprites.images.icon_meat : this.sprites.images.icon_berry;
    const hover = Math.sin(this.time * 6 + l.x) * 3;
    ctx.save();
    ctx.fillStyle = l.type === 'meat' ? 'rgba(249,115,22,0.28)' : 'rgba(250,204,21,0.3)';
    ctx.beginPath();
    ctx.arc(l.x, l.y - l.z - 12 + hover, 16, 0, Math.PI * 2);
    ctx.fill();
    if (icon) {
      ctx.drawImage(icon, l.x - 14, l.y - l.z - 26 + hover, 28, 28);
    } else {
      ctx.fillStyle = l.type === 'meat' ? '#f97316' : '#facc15';
      ctx.beginPath();
      ctx.arc(l.x, l.y - l.z - 12 + hover, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderSlashes(ctx) {
    for (const s of this.slashes) {
      const p = 1 - s.life / s.maxLife;
      const alpha = Math.max(0, s.life / s.maxLife);
      const ez = getGroundElev(this.mapData, s.x, s.y);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(s.x, s.y - ez);

      if (s.kind === 'ring') {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 6 * alpha + 1;
        ctx.beginPath();
        ctx.ellipse(0, 12, s.radius * (0.35 + p * 0.65), s.radius * 0.45 * (0.35 + p * 0.65), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.kind === 'sword') {
        ctx.scale(s.facing || 1, 1);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 10 * alpha;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-10, 0, s.radius * (0.7 + p * 0.3), -1.1, 1.1);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4 * alpha;
        ctx.beginPath();
        ctx.arc(-10, 0, s.radius * (0.7 + p * 0.3), -0.9, 0.9);
        ctx.stroke();
      } else if (s.kind === 'tornado') {
        for (let k = 0; k < 4; k++) {
          ctx.strokeStyle = k % 2 === 0 ? s.color : '#bbf7d0';
          ctx.lineWidth = 5 * alpha;
          ctx.beginPath();
          const ry = -40 + k * 20;
          const rx = s.radius * (0.45 + k * 0.14) * (0.7 + p * 0.35);
          ctx.ellipse(0, ry, rx, rx * 0.34, this.time * 8 + k, 0, Math.PI * 1.65);
          ctx.stroke();
        }
      } else if (s.kind === 'gear3') {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, 14, s.radius * (0.4 + p * 0.6), s.radius * 0.48 * (0.4 + p * 0.6), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 7 * alpha;
        ctx.stroke();
        ctx.fillStyle = '#991b1b';
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -35 * (1 - p), 48 * (1 - p * 0.3), 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      } else if (s.kind === 'onigiri_x') {
        ctx.lineCap = 'round';
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 18;
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 14 * alpha;
        const r = s.radius * (0.65 + p * 0.45);
        ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.45); ctx.lineTo(r * 0.7, r * 0.45); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(r * 0.7, -r * 0.45); ctx.lineTo(-r * 0.7, r * 0.45); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5 * alpha;
        ctx.beginPath(); ctx.moveTo(-r * 0.65, -r * 0.42); ctx.lineTo(r * 0.65, r * 0.42); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(r * 0.65, -r * 0.42); ctx.lineTo(-r * 0.65, r * 0.42); ctx.stroke();
      } else if (s.kind === 'lightning') {
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, -85);
        ctx.lineTo(-10, -50); ctx.lineTo(12, -25); ctx.lineTo(0, 8);
        ctx.stroke();
      } else {
        const bursts = s.kind === 'gatling' || s.kind === 'jet_punch' ? 3 : 1;
        for (let k = 0; k < bursts; k++) {
          const ox = (k - 1) * 14 * (s.facing || 1);
          const oy = (k - 1) * 10;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(ox, oy, 14 + p * 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  renderProjectiles(ctx) {
    for (const pr of this.projectiles) {
      const ez = getGroundElev(this.mapData, pr.x, pr.y);
      ctx.save();
      ctx.translate(pr.x, pr.y - ez);
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.rotate(ang);
      if (pr.kind === 'pound_ho') {
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 14;
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(-14, 0, pr.radius * 0.85, -1.1, 1.1);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
      } else if (pr.kind === 'jet_pistol') {
        ctx.fillStyle = 'rgba(251,146,60,0.45)';
        ctx.fillRect(-70, -10, 70, 20);
        ctx.fillStyle = '#fed7aa';
        ctx.strokeStyle = '#9a3412';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(6, 0, 18, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      } else {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
  }

  renderAmbient(ctx) {
    for (const a of this.ambientParticles) {
      ctx.save();
      if (this.stage.ambient === 'bubbles') {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
        ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r + 3, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(a.x - a.r * 0.35, a.y - a.r * 0.35, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.stage.ambient === 'sakura') {
        ctx.translate(a.x, a.y);
        ctx.rotate(this.time * 2 + a.phase);
        ctx.fillStyle = 'rgba(249, 168, 212, 0.85)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(251, 146, 60, 0.65)';
        ctx.beginPath();
        ctx.arc(a.x, a.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  renderMinimap() {
    if (!this.mctx || !this.minimap || !this.mapData) return;
    const mc = this.mctx;
    const mw = this.minimap.width;
    const mh = this.minimap.height;
    mc.clearRect(0, 0, mw, mh);

    mc.fillStyle = 'rgba(10, 26, 48, 0.94)';
    mc.fillRect(0, 0, mw, mh);

    const sx = mw / WORLD_W, sy = mh / WORLD_H;

    // Draw exact isometric tile grid on minimap!
    const { grid } = this.mapData;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = grid[r][c];
        if (!cell || !cell.tile) continue;
        const pos = isoToWorld(c, r);
        if (cell.solid) {
          mc.fillStyle = 'rgba(251, 191, 36, 0.55)';
        } else if (cell.stairType) {
          mc.fillStyle = 'rgba(250, 204, 21, 0.45)';
        } else if (cell.elev >= 1) {
          mc.fillStyle = 'rgba(226, 232, 240, 0.52)';
        } else {
          mc.fillStyle = 'rgba(148, 163, 184, 0.34)';
        }
        mc.fillRect(pos.x * sx - 1.8, pos.y * sy - 1.2, 3.6, 2.4);
      }
    }

    // Destructible props (orange = crate/barrel, bright red = TNT)
    for (const pr of this.props) {
      mc.fillStyle = pr.explosive ? '#f97316' : '#d97706';
      mc.fillRect(pr.x * sx - 1.2, pr.y * sy - 1.2, 2.4, 2.4);
    }

    // Enemies
    for (const e of this.enemies) {
      mc.fillStyle = e.kind === 'boss' ? '#facc15' : e.kind === 'captain' ? '#fb923c' : '#ef4444';
      mc.beginPath();
      mc.arc(e.x * sx, e.y * sy, e.kind === 'boss' ? 3.8 : 2.1, 0, Math.PI * 2);
      mc.fill();
    }

    // Player
    mc.fillStyle = '#38bdf8';
    mc.beginPath();
    mc.arc(this.player.x * sx, this.player.y * sy, 3.3, 0, Math.PI * 2);
    mc.fill();
    mc.strokeStyle = '#ffffff';
    mc.lineWidth = 1.1;
    mc.stroke();
  }
}
