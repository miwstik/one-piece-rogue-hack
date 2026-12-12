// HD Sprite Atlas Loader & Renderer (Luffy, Zoro, and 4 Animated Marine/Pirate Enemies)
// Zero fake procedural characters — every entity renders from crisp 2x HD extracted atlases!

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
      // Preload all combat skill, blessing, and shop icons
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

  drawHero(ctx, spriteType, animName, animTime, x, y, z, facing, scale = 1.55, tint = null, flash = 0) {
    // Ground contact shadow
    ctx.save();
    ctx.fillStyle = 'rgba(10, 15, 25, 0.44)';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, 24 * (scale / 1.55), 10 * (scale / 1.55), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const atlas = this.atlases[spriteType] || this.atlases.luffy;
    if (!atlas) return;

    const anim = atlas.meta.animations[animName] || atlas.meta.animations.idle;
    const totalFrames = anim.frames;
    const rawFrame = Math.floor(animTime * anim.fps);
    const frame = anim.loop ? (rawFrame % totalFrames) : Math.min(totalFrames - 1, rawFrame);
    const cw = atlas.meta.cellW;
    const ch = atlas.meta.cellH;
    const hd = atlas.meta.hdScale || 1;
    const dw = (cw / hd) * scale;
    const dh = (ch / hd) * scale;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(x, y - z);
    if (facing < 0) ctx.scale(-1, 1);
    if (flash > 0) {
      ctx.filter = 'brightness(2.2) saturate(0.3)';
    } else if (tint) {
      ctx.shadowColor = tint;
      ctx.shadowBlur = 14;
    }
    ctx.drawImage(atlas.img, frame * cw, anim.row * ch, cw, ch, -dw / 2, -dh + 10, dw, dh);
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
    const hd = atlas.meta.hdScale || 1;
    const dw = (cw / hd) * c.scale;
    const dh = (ch / hd) * c.scale;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life * 2.2));
    ctx.translate(c.x, c.y);
    if (c.facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(atlas.img, frame * cw, anim.row * ch, cw, ch, -dw / 2, -dh + 10, dw, dh);
    ctx.restore();
  }

  drawEnemy(ctx, e, t) {
    const { x, y, z = 0, facing = 1, kind = 'marine_swordsman', state = 'move', hitFlash = 0, stunned = 0 } = e;
    const isBoss = kind === 'boss';
    const isCaptain = kind === 'captain';
    const sc = isBoss ? 1.62 : isCaptain ? 1.26 : 1.0;

    // Ground shadow + Elite/Boss Haki Aura rings
    ctx.save();
    ctx.fillStyle = isBoss ? 'rgba(185, 28, 28, 0.42)' : 'rgba(10, 15, 25, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, 22 * sc, 9 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isCaptain || isBoss) {
      const auraColor = isBoss ? (e.bossAura || '#ef4444') : '#fbbf24';
      const pulse = Math.sin(t * 8 + (e.seed || 0)) * 4;
      ctx.strokeStyle = auraColor;
      ctx.lineWidth = isBoss ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.ellipse(x, y + 3, 28 * sc + pulse, 11 * sc + pulse * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    const atlas = this.atlases.enemies;
    if (!atlas) return;
    const spriteKey = e.spriteKey || 'marine_swordsman';
    const def = atlas.meta.enemies[spriteKey] || atlas.meta.enemies.marine_swordsman;
    const anim = def[state] || def.move || def.idle;
    const animT = e.animTime != null ? e.animTime : t + (e.seed || 0);
    const rawFrame = Math.floor(animT * anim.fps);
    const offset = anim.loop ? (rawFrame % anim.frames) : Math.min(anim.frames - 1, rawFrame);
    const frame = anim.start + offset;

    const cw = atlas.meta.cellW;
    const ch = atlas.meta.cellH;
    const hd = atlas.meta.hdScale || 1;
    const scale = isBoss ? 2.25 : isCaptain ? 1.78 : 1.48;
    const dw = (cw / hd) * scale;
    const dh = (ch / hd) * scale;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(x, y - z);
    if (facing < 0) ctx.scale(-1, 1);
    if (hitFlash > 0) {
      ctx.filter = 'brightness(2.3) saturate(0.25)';
    } else if (isBoss) {
      ctx.shadowColor = e.bossAura || '#ef4444';
      ctx.shadowBlur = 18;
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
      ctx.strokeText('!', x, y - z - 68 * sc);
      ctx.fillText('!', x, y - z - 68 * sc);
      ctx.restore();
    }

    // Stun stars
    if (stunned > 0) {
      ctx.save();
      ctx.translate(x, y - z - 70 * sc);
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 14, Math.sin(a) * 5, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Mini HP bar above normal & captain enemies (Boss has top HUD bar)
    if (!isBoss && (e.hp < e.maxHp || isCaptain)) {
      const bw = 38 * sc;
      const bx = x - bw / 2;
      const by = y - z - 68 * sc;
      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = isCaptain ? '#f59e0b' : '#ef4444';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
    }
  }

  drawProp(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(10,15,25,0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.hitFlash > 0) ctx.filter = 'brightness(2)';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1c1917';

    if (p.type === 'barrel') {
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.ellipse(0, -14, 15, 19, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(-14, -20); ctx.lineTo(14, -20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(14, -8); ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, -29, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    } else {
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
