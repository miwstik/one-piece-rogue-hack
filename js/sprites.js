// Sprite Atlas Loader & Cel-Shaded Procedural Character/Enemy Renderer

export class SpriteManager {
  constructor() {
    this.atlases = {};
    this.images = {};
    this.ready = false;
  }

  async loadAll() {
    if (this.ready) return;
    const imgList = {
      luffy_sheet: 'assets/sprites/luffy.png',
      zoro_sheet: 'assets/sprites/zoro.png',
      enemies_sheet: 'assets/sprites/enemies.png',
      map_marineford: 'assets/maps/marineford.png',
      map_sabaody: 'assets/maps/sabaody.png',
      map_wano: 'assets/maps/wano.png',
      icon_berry: 'assets/icons/berry_coin.png',
      icon_meat: 'assets/icons/meat_small.png',
      icon_chest: 'assets/icons/chest_epic.png',
      icon_gem: 'assets/icons/gem_1.png',
      // Preload all combat skill, blessing, and shop icons so they never miss
      sk_armament: 'assets/icons/sk_armament.png',
      sk_conqueror: 'assets/icons/sk_conqueror.png',
      sk_observation: 'assets/icons/sk_observation.png',
      sk_ryuo: 'assets/icons/sk_ryuo.png',
      sk_gomu: 'assets/icons/sk_gomu.png',
      sk_santoryu: 'assets/icons/sk_santoryu.png',
      sk_diable: 'assets/icons/sk_diable.png',
      sk_clima: 'assets/icons/sk_clima.png',
      perk_bladestorm: 'assets/icons/perk_bladestorm.png',
      perk_firefist: 'assets/icons/perk_firefist.png',
      perk_lightning: 'assets/icons/perk_lightning.png',
      perk_lifesteal: 'assets/icons/perk_lifesteal.png',
      perk_shield: 'assets/icons/perk_shield.png',
      perk_cooldown: 'assets/icons/perk_cooldown.png',
      perk_berry: 'assets/icons/perk_berry.png',
      perk_swift: 'assets/icons/perk_swift.png',
      perk_heavy: 'assets/icons/perk_heavy.png',
      perk_pierce: 'assets/icons/perk_pierce.png',
      perk_rage: 'assets/icons/perk_rage.png',
      rel_medkit: 'assets/icons/rel_medkit.png',
      rel_cola: 'assets/icons/rel_cola.png',
      rel_book: 'assets/icons/rel_book.png',
      meat_feast: 'assets/icons/meat_feast.png',
      berry_chest: 'assets/icons/berry_chest.png',
      fruit_gomu: 'assets/icons/fruit_gomu.png',
      chest_legend: 'assets/icons/chest_legend.png',
    };

    const loadImg = (src) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

    const [luffyMeta, zoroMeta, enemiesMeta] = await Promise.all([
      fetch('assets/sprites/luffy.json').then(r => r.json()).catch(() => null),
      fetch('assets/sprites/zoro.json').then(r => r.json()).catch(() => null),
      fetch('assets/sprites/enemies.json').then(r => r.json()).catch(() => null),
    ]);

    const entries = Object.entries(imgList);
    const loaded = await Promise.all(entries.map(([, src]) => loadImg(src)));
    entries.forEach(([k], i) => { this.images[k] = loaded[i]; });

    if (luffyMeta && this.images.luffy_sheet) {
      this.atlases.luffy = { img: this.images.luffy_sheet, meta: luffyMeta };
    }
    if (zoroMeta && this.images.zoro_sheet) {
      this.atlases.zoro = { img: this.images.zoro_sheet, meta: zoroMeta };
    }
    if (enemiesMeta && this.images.enemies_sheet) {
      this.atlases.enemies = { img: this.images.enemies_sheet, meta: enemiesMeta };
    }
    this.ready = true;
  }

  drawHero(ctx, spriteType, animName, animTime, x, y, z, facing, scale = 1.45, tint = null, flash = 0) {
    // Ground shadow
    ctx.save();
    ctx.fillStyle = 'rgba(10, 15, 25, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 22 * (scale / 1.45), 9 * (scale / 1.45), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const atlas = this.atlases[spriteType];
    if (atlas) {
      const anim = atlas.meta.animations[animName] || atlas.meta.animations.idle;
      const totalFrames = anim.frames;
      const rawFrame = Math.floor(animTime * anim.fps);
      const frame = anim.loop ? (rawFrame % totalFrames) : Math.min(totalFrames - 1, rawFrame);
      const cw = atlas.meta.cellW;
      const ch = atlas.meta.cellH;
      const sx = frame * cw;
      const sy = anim.row * ch;
      const dw = cw * scale;
      const dh = ch * scale;

      ctx.save();
      ctx.translate(x, y - z);
      if (facing < 0) ctx.scale(-1, 1);
      if (flash > 0) {
        ctx.filter = 'brightness(2.2) saturate(0.3)';
      } else if (tint) {
        ctx.shadowColor = tint;
        ctx.shadowBlur = 12;
      }
      ctx.drawImage(atlas.img, sx, sy, cw, ch, -dw / 2, -dh + 8, dw, dh);
      ctx.restore();
      return;
    }

    // Stylized cel-shaded fallback for Sanji, Nami, Chopper
    this.drawStylizedCrew(ctx, spriteType, animName, animTime, x, y - z, facing, scale, flash);
  }

  drawStylizedCrew(ctx, type, animName, t, x, y, facing, scale, flash) {
    const s = scale * 0.72;
    const bob = animName === 'run' ? Math.abs(Math.sin(t * 14)) * 6 : Math.sin(t * 5) * 2;
    const attacking = animName !== 'idle' && animName !== 'run';
    ctx.save();
    ctx.translate(x, y - bob);
    if (facing < 0) ctx.scale(-1, 1);
    if (flash > 0) ctx.filter = 'brightness(2.2)';

    const colors = {
      sanji:   { suit: '#1e293b', shirt: '#eab308', hair: '#facc15', accent: '#38bdf8' },
      nami:    { suit: '#0ea5e9', shirt: '#f97316', hair: '#fb923c', accent: '#fde047' },
      chopper: { suit: '#b45309', shirt: '#ec4899', hair: '#92400e', accent: '#f472b6' },
    }[type] || { suit: '#1e293b', shirt: '#ef4444', hair: '#facc15', accent: '#38bdf8' };

    // Legs
    const legSwing = animName === 'run' ? Math.sin(t * 14) * 10 : 0;
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#0f172a';
    ctx.fillStyle = colors.suit;
    // Back leg
    ctx.beginPath();
    ctx.roundRect(-9 * s, -22 * s, 8 * s, 22 * s, 3);
    ctx.fill(); ctx.stroke();
    // Front leg (kicks out for Sanji!)
    ctx.save();
    ctx.translate(4 * s, -20 * s);
    ctx.rotate(attacking && type === 'sanji' ? -1.25 : legSwing * 0.05);
    ctx.beginPath();
    ctx.roundRect(-4 * s, 0, 8 * s, 23 * s, 3);
    ctx.fill(); ctx.stroke();
    if (attacking && type === 'sanji') {
      // Diable Jambe blue-orange flame around leg
      ctx.fillStyle = 'rgba(56, 189, 248, 0.8)';
      ctx.beginPath();
      ctx.arc(0, 18 * s, 12 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Torso
    ctx.fillStyle = colors.suit;
    ctx.beginPath();
    ctx.roundRect(-13 * s, -48 * s, 26 * s, 28 * s, 6);
    ctx.fill(); ctx.stroke();
    // Tie / shirt V
    ctx.fillStyle = colors.shirt;
    ctx.beginPath();
    ctx.moveTo(-4 * s, -48 * s);
    ctx.lineTo(4 * s, -48 * s);
    ctx.lineTo(0, -34 * s);
    ctx.closePath();
    ctx.fill();

    // Head
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -58 * s, 12 * s, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Hair / Hat
    ctx.fillStyle = colors.hair;
    ctx.beginPath();
    ctx.arc(0, -61 * s, 12.5 * s, Math.PI * 0.95, Math.PI * 2.15);
    ctx.fill(); ctx.stroke();
    if (type === 'chopper') {
      // Chopper pink hat
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.roundRect(-13 * s, -77 * s, 26 * s, 15 * s, 6);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillRect(-3 * s, -73 * s, 6 * s, 2 * s);
      ctx.fillRect(-1 * s, -75 * s, 2 * s, 6 * s);
    }

    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(3 * s, -60 * s, 3 * s, 3 * s);
    ctx.restore();
  }

  drawDefeatedEnemy(ctx, c) {
    const atlas = this.atlases.enemies;
    if (!atlas) return;
    const def = atlas.meta.enemies[c.spriteKey];
    if (!def) return;
    const anim = def.defeat || def.hit;
    const rawFrame = Math.floor(c.animTime * anim.fps);
    const frame = anim.start + Math.min(anim.frames - 1, rawFrame);
    const cw = atlas.meta.cellW;
    const ch = atlas.meta.cellH;
    const dw = cw * c.scale;
    const dh = ch * c.scale;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life * 2.2));
    ctx.translate(c.x, c.y);
    if (c.facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(atlas.img, frame * cw, anim.row * ch, cw, ch, -dw / 2, -dh + 10, dw, dh);
    ctx.restore();
  }

  drawEnemy(ctx, e, t) {
    const { x, y, z = 0, facing = 1, kind = 'swordsman', state = 'move', hitFlash = 0, stunned = 0 } = e;
    const isBoss = kind === 'boss';
    const isCaptain = kind === 'captain';
    const sc = isBoss ? 1.55 : isCaptain ? 1.28 : 1.0;

    // Ground shadow
    ctx.save();
    ctx.fillStyle = isBoss ? 'rgba(185, 28, 28, 0.35)' : 'rgba(10, 15, 25, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 20 * sc, 8 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isCaptain) {
      // Gold elite aura ring under captains
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 26, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Use real extracted sprite atlas for Marine Swordsman, Marine Rifleman, Pirate Swordsman, Pirate Pistol, and Captains!
    const atlas = this.atlases.enemies;
    const spriteKey = e.spriteKey;
    if (!isBoss && atlas && spriteKey && atlas.meta.enemies[spriteKey]) {
      const def = atlas.meta.enemies[spriteKey];
      const anim = def[state] || def.move || def.idle;
      const animT = e.animTime != null ? e.animTime : t + (e.seed || 0);
      const rawFrame = Math.floor(animT * anim.fps);
      const offset = anim.loop ? (rawFrame % anim.frames) : Math.min(anim.frames - 1, rawFrame);
      const frame = anim.start + offset;
      const cw = atlas.meta.cellW;
      const ch = atlas.meta.cellH;
      const scale = isCaptain ? 1.72 : 1.44;
      const dw = cw * scale;
      const dh = ch * scale;

      ctx.save();
      ctx.translate(x, y - z);
      if (facing < 0) ctx.scale(-1, 1);
      if (hitFlash > 0) {
        ctx.filter = 'brightness(2.4) saturate(0.25)';
      } else if (isCaptain) {
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 10;
      }
      ctx.drawImage(atlas.img, frame * cw, anim.row * ch, cw, ch, -dw / 2, -dh + 10, dw, dh);
      ctx.restore();

      // Telegraph exclamation mark above head
      if (state === 'windup') {
        ctx.save();
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.font = `900 ${Math.round(18 * sc)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeText('!', x, y - z - 66 * sc);
        ctx.fillText('!', x, y - z - 66 * sc);
        ctx.restore();
      }

      // Stun stars
      if (stunned > 0) {
        ctx.save();
        ctx.translate(x, y - z - 68 * sc);
        for (let i = 0; i < 3; i++) {
          const a = t * 6 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 14, Math.sin(a) * 5, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Mini HP bar
      if (e.hp < e.maxHp || isCaptain) {
        const bw = 36 * sc;
        const bx = x - bw / 2;
        const by = y - z - 66 * sc;
        ctx.fillStyle = 'rgba(15,23,42,0.85)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
        ctx.fillStyle = isCaptain ? '#f59e0b' : '#ef4444';
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
      return;
    }

    const bob = state === 'move' ? Math.abs(Math.sin(t * 10 + e.seed)) * 5 : Math.sin(t * 4 + e.seed) * 1.5;
    const knockTilt = state === 'hit' ? -0.35 : 0;

    ctx.save();
    ctx.translate(x, y - z - bob);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.rotate(knockTilt);
    if (hitFlash > 0) ctx.filter = 'brightness(2.5) saturate(0.2)';

    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#0f172a';

    // Flowing White Justice Cape for Captains & Bosses (matches IMG_7090!)
    if (isCaptain || isBoss) {
      const wave = Math.sin(t * 8 + e.seed) * 5;
      ctx.fillStyle = isBoss && e.stageStyle === 'wano' ? '#4c1d95' : '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-12 * sc, -44 * sc);
      ctx.quadraticCurveTo(-26 * sc, -24 * sc + wave, -24 * sc, -4 * sc);
      ctx.lineTo(14 * sc, -6 * sc);
      ctx.quadraticCurveTo(18 * sc, -24 * sc, 12 * sc, -44 * sc);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Gold epaulets
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-15 * sc, -46 * sc, 7 * sc, 5 * sc);
      ctx.fillRect(8 * sc, -46 * sc, 7 * sc, 5 * sc);
    }

    // Legs
    const stride = state === 'move' ? Math.sin(t * 10 + e.seed) * 6 : 0;
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.roundRect((-9 + stride * 0.4) * sc, -20 * sc, 7 * sc, 20 * sc, 3);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.roundRect((2 - stride * 0.4) * sc, -20 * sc, 7 * sc, 20 * sc, 3);
    ctx.fill(); ctx.stroke();

    // Torso
    if (isBoss) {
      ctx.fillStyle = e.stageStyle === 'marine' ? '#b91c1c' : e.stageStyle === 'sabaody' ? '#334155' : '#581c87';
    } else if (e.stageStyle === 'wano') {
      ctx.fillStyle = isCaptain ? '#991b1b' : '#475569';
    } else {
      ctx.fillStyle = '#f1f5f9'; // Classic Marine white tunic
    }
    ctx.beginPath();
    ctx.roundRect(-12 * sc, -44 * sc, 24 * sc, 26 * sc, 5);
    ctx.fill(); ctx.stroke();

    // Blue Marine neckerchief
    if (!isBoss && e.stageStyle !== 'wano') {
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.moveTo(-8 * sc, -43 * sc);
      ctx.lineTo(8 * sc, -43 * sc);
      ctx.lineTo(0, -34 * sc);
      ctx.closePath();
      ctx.fill();
    }

    // Head
    ctx.fillStyle = isBoss && e.stageStyle === 'sabaody' ? '#94a3b8' : '#fdba74';
    ctx.beginPath();
    ctx.arc(0, -53 * sc, 10.5 * sc, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Marine Cap / Boss Horns / Samurai Helmet
    if (isBoss && e.stageStyle === 'wano') {
      // Kaido horns
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(-8 * sc, -60 * sc); ctx.lineTo(-18 * sc, -76 * sc); ctx.lineTo(-3 * sc, -63 * sc); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(8 * sc, -60 * sc); ctx.lineTo(18 * sc, -76 * sc); ctx.lineTo(3 * sc, -63 * sc); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = isBoss && e.stageStyle === 'marine' ? '#dc2626' : '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -57 * sc, 11 * sc, Math.PI, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      // Cap visor
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(-4 * sc, -58 * sc, 16 * sc, 3.5 * sc);
    }

    // Angry eyes
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(2 * sc, -54 * sc, 3 * sc, 2.5 * sc);

    // Weapon!
    const atkSwing = state === 'attack' ? Math.sin((e.atkTimer || 0) * 18) * 1.4 : 0;
    ctx.save();
    ctx.translate(10 * sc, -34 * sc);
    ctx.rotate(atkSwing);
    if (kind === 'rifleman') {
      // Musket rifle
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-4 * sc, -2 * sc, 16 * sc, 5 * sc);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(10 * sc, -2 * sc, 16 * sc, 3.5 * sc);
      ctx.strokeRect(-4 * sc, -2 * sc, 30 * sc, 4.5 * sc);
    } else if (isBoss) {
      // Magma Fist / Kanabo / Laser Arm
      ctx.fillStyle = e.stageStyle === 'marine' ? '#f97316' : e.stageStyle === 'sabaody' ? '#facc15' : '#312e81';
      ctx.beginPath();
      ctx.roundRect(0, -16 * sc, 11 * sc, 32 * sc, 4);
      ctx.fill(); ctx.stroke();
    } else {
      // Marine Cutlass sword
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(2 * sc, 0);
      ctx.lineTo(24 * sc, -14 * sc);
      ctx.lineTo(20 * sc, -4 * sc);
      ctx.lineTo(2 * sc, 4 * sc);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-2 * sc, -2 * sc, 5 * sc, 7 * sc);
    }
    ctx.restore();

    // Telegraph exclamation mark
    if (state === 'windup') {
      ctx.fillStyle = '#ef4444';
      ctx.font = `900 ${Math.round(18 * sc)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, -72 * sc);
    }
    ctx.restore();

    // Stun stars above head
    if (stunned > 0) {
      ctx.save();
      ctx.translate(x, y - z - 74 * sc);
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 14, Math.sin(a) * 5, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Mini HP bar above enemy
    if (!isBoss && e.hp < e.maxHp) {
      const bw = 34 * sc;
      const bx = x - bw / 2;
      const by = y - z - 72 * sc;
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = isCaptain ? '#f59e0b' : '#ef4444';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
    }
  }

  drawProp(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    // Shadow
    ctx.fillStyle = 'rgba(10,15,25,0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.hitFlash > 0) ctx.filter = 'brightness(2)';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1c1917';

    if (p.type === 'barrel') {
      // Pirate wooden barrel
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.ellipse(0, -14, 15, 19, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      // Iron bands
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(-14, -20); ctx.lineTo(14, -20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(14, -8); ctx.stroke();
      // Top lid
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, -29, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    } else {
      // Supply crate (isometric diamond box)
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.roundRect(-16, -32, 32, 32, 3);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-14, -30); ctx.lineTo(14, -2);
      ctx.moveTo(14, -30); ctx.lineTo(-14, -2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
