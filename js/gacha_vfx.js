// High-FPS 60fps Canvas Visual Effects Engine for Gacha Cinematics & Living Base Menus
// Zero external dependencies — silky smooth mobile portrait performance!

function fitCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

// =========================================================================
// 1. LIVING THOUSAND SUNNY DECK AMBIENT CANVAS (Sunlit sea spray + glints + tap rings)
// =========================================================================
export class SunnyAmbientCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.running = false;
    this.raf = null;
    this.t = 0;
    this.motes = Array.from({ length: 24 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.2 + Math.random() * 2.4,
      vx: 0.008 + Math.random() * 0.015,
      vy: -0.012 - Math.random() * 0.02,
      phase: Math.random() * Math.PI * 2,
      gold: Math.random() < 0.55,
    }));
    this.glints = Array.from({ length: 14 }, () => ({
      x: 0.05 + Math.random() * 0.9,
      y: 0.58 + Math.random() * 0.36,
      phase: Math.random() * Math.PI * 2,
      spd: 1.8 + Math.random() * 2.4,
      len: 10 + Math.random() * 18,
    }));
    this.rings = [];
  }

  start() {
    if (this.running || !this.canvas) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.t += dt;
      this.draw(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  spawnTapBurst(clientX, clientY, color = '#fde047') {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    this.rings.push({ x, y, r: 8, maxR: 52, life: 0.45, maxLife: 0.45, color });
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.3;
      const spd = 40 + Math.random() * 65;
      this.rings.push({
        spark: true, x, y,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 15,
        r: 2.4 + Math.random() * 1.8, life: 0.5, maxLife: 0.5, color,
      });
    }
  }

  draw(dt) {
    const { ctx, w, h } = fitCanvas(this.canvas);
    ctx.clearRect(0, 0, w, h);

    // Subtle shimmering sunlit glints on the water
    for (const g of this.glints) {
      const a = Math.max(0, Math.sin(this.t * g.spd + g.phase)) * 0.45;
      if (a < 0.04) continue;
      const gx = g.x * w;
      const gy = g.y * h;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx - g.len / 2, gy);
      ctx.lineTo(gx + g.len / 2, gy);
      ctx.stroke();
      ctx.restore();
    }

    // Floating sunlit sea-breeze particles
    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x > 1.05) m.x = -0.05;
      if (m.y < -0.05) { m.y = 1.05; m.x = Math.random(); }
      const alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(this.t * 3 + m.phase));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = m.gold ? '#fef08a' : '#e0f2fe';
      ctx.shadowColor = m.gold ? '#f59e0b' : '#38bdf8';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Interactive tap rings & sparks
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      const p = 1 - r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      if (r.spark) {
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += 90 * dt;
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r * (1 - p * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.5 * (1 - p) + 0.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r + (r.maxR - r.r) * p, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

// =========================================================================
// 2. GACHA SHOWCASE AMBIENT CANVAS (Rotating Grand Line Compass + Haki Lightning)
// =========================================================================
export class GachaAmbientCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.running = false;
    this.raf = null;
    this.t = 0;
    this.theme = 'event'; // 'event' (gold/crimson/purple) | 'standard' (azure/gold)
    this.embers = Array.from({ length: 34 }, () => this.makeEmber(true));
    this.bolts = [];
    this.boltTimer = 0.6;
  }

  makeEmber(init = false) {
    return {
      x: Math.random(),
      y: init ? Math.random() : 1.05,
      r: 1.3 + Math.random() * 2.6,
      vx: (Math.random() - 0.5) * 0.04,
      vy: -0.05 - Math.random() * 0.11,
      phase: Math.random() * Math.PI * 2,
      kind: Math.random() < 0.7 ? 0 : 1,
    };
  }

  setTheme(theme) {
    this.theme = theme;
  }

  start() {
    if (this.running || !this.canvas) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.t += dt;
      this.draw(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  spawnBolt(w, h) {
    const cx = w * 0.5;
    const cy = h * 0.48;
    const angle = Math.random() * Math.PI * 2;
    const pts = [];
    let x = cx + Math.cos(angle) * 35;
    let y = cy + Math.sin(angle) * 35;
    pts.push({ x, y });
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const dist = 35 + i * 26;
      const jitter = (Math.random() - 0.5) * 28;
      x = cx + Math.cos(angle) * dist + Math.cos(angle + Math.PI / 2) * jitter;
      y = cy + Math.sin(angle) * dist + Math.sin(angle + Math.PI / 2) * jitter;
      pts.push({ x, y });
    }
    this.bolts.push({ pts, life: 0.22, maxLife: 0.22 });
  }

  draw(dt) {
    const { ctx, w, h } = fitCanvas(this.canvas);
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.48;
    const isEvent = this.theme === 'event';
    const primary = isEvent ? '#fbbf24' : '#38bdf8';
    const secondary = isEvent ? '#c084fc' : '#fde047';

    // Rotating Grand Line Compass Rose / Arcane Summon Circle
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.t * 0.22);
    ctx.strokeStyle = isEvent ? 'rgba(251, 191, 36, 0.22)' : 'rgba(56, 189, 248, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(w, h) * 0.41, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(w, h) * 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 8 compass spikes
    const rad = Math.min(w, h) * 0.44;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (rad * 0.72), Math.sin(a) * (rad * 0.72));
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      ctx.stroke();
    }
    ctx.restore();

    // Counter-rotating inner ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-this.t * 0.35);
    ctx.strokeStyle = isEvent ? 'rgba(192, 132, 252, 0.22)' : 'rgba(253, 224, 71, 0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(w, h) * 0.29, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Rising Haki embers
    for (const e of this.embers) {
      e.x += e.vx * dt + Math.sin(this.t * 2.5 + e.phase) * 0.012 * dt;
      e.y += e.vy * dt;
      if (e.y < -0.05) Object.assign(e, this.makeEmber(false));
      const a = Math.min(1, (1 - Math.abs(e.y - 0.5) * 1.6)) * 0.75;
      if (a <= 0) continue;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = e.kind === 0 ? primary : secondary;
      ctx.shadowColor = e.kind === 0 ? primary : secondary;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(e.x * w, e.y * h, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Occasional Conqueror's Haki lightning sparks
    this.boltTimer -= dt;
    if (this.boltTimer <= 0) {
      this.spawnBolt(w, h);
      this.boltTimer = 0.55 + Math.random() * 1.05;
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) { this.bolts.splice(i, 1); continue; }
      const alpha = b.life / b.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = isEvent ? '#ef4444' : '#38bdf8';
      ctx.shadowColor = isEvent ? '#f59e0b' : '#7dd3fc';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3;
      ctx.beginPath();
      b.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }
}

// =========================================================================
// 3. FULLSCREEN SUMMON CINEMATIC CANVAS (Vortex, Haki Lightning, Tear Shreds, God Rays)
// =========================================================================
export class SummonCinematicCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.running = false;
    this.raf = null;
    this.t = 0;
    this.phase = 'idle'; // 'charge' | 'haki' | 'tear' | 'reveal'
    this.rarity = 'R';
    this.particles = [];
    this.bolts = [];
    this.shockwaves = [];
    this.shreds = [];
    this.speedlines = Array.from({ length: 38 }, () => ({
      angle: Math.random() * Math.PI * 2,
      len: 0.25 + Math.random() * 0.35,
      dist: Math.random(),
      spd: 1.6 + Math.random() * 2.2,
      w: 1 + Math.random() * 2.2,
    }));
  }

  palette() {
    if (this.rarity === 'SSR') return { main: '#fbbf24', hi: '#fef9c3', accent: '#ef4444', haki: '#dc2626' };
    if (this.rarity === 'SR') return { main: '#c084fc', hi: '#f3e8ff', accent: '#a855f7', haki: '#9333ea' };
    return { main: '#38bdf8', hi: '#e0f2fe', accent: '#2563eb', haki: '#3b82f6' };
  }

  start(rarity = 'R') {
    this.rarity = rarity;
    this.phase = 'charge';
    this.t = 0;
    this.particles = [];
    this.bolts = [];
    this.shockwaves = [];
    this.shreds = [];
    if (this.running || !this.canvas) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.t += dt;
      this.draw(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  setPhase(phase) {
    this.phase = phase;
    const rect = this.canvas?.getBoundingClientRect();
    const w = rect?.width || 390;
    const h = rect?.height || 780;
    const cx = w * 0.5;
    const cy = h * 0.45;
    const pal = this.palette();

    if (phase === 'haki') {
      // Conqueror's Haki crimson-black shockwaves & jagged lightning bolts!
      this.shockwaves.push({ x: cx, y: cy, r: 10, maxR: Math.max(w, h) * 0.72, life: 0.55, maxLife: 0.55, color: '#dc2626', lw: 10 });
      this.shockwaves.push({ x: cx, y: cy, r: 6, maxR: Math.max(w, h) * 0.58, life: 0.42, maxLife: 0.42, color: '#fde047', lw: 5 });
      for (let k = 0; k < 10; k++) this.spawnLightning(cx, cy, w, h, true);
      this.burst(cx, cy, '#ef4444', 32);
      this.burst(cx, cy, '#fef08a', 26);
    } else if (phase === 'tear') {
      // Explosive paper tear shreds + radial shockwave + golden star burst!
      this.shockwaves.push({ x: cx, y: cy, r: 14, maxR: Math.max(w, h) * 0.8, life: 0.52, maxLife: 0.52, color: pal.hi, lw: 12 });
      this.shockwaves.push({ x: cx, y: cy, r: 8, maxR: Math.max(w, h) * 0.65, life: 0.62, maxLife: 0.62, color: pal.main, lw: 6 });
      this.burst(cx, cy, pal.main, 46);
      this.burst(cx, cy, pal.hi, 34);
      // Fluttering torn WANTED parchment shreds
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 120 + Math.random() * 320;
        this.shreds.push({
          x: cx + (Math.random() - 0.5) * 90,
          y: cy + (Math.random() - 0.5) * 90,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 90,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 14,
          w: 8 + Math.random() * 14,
          h: 5 + Math.random() * 10,
          life: 1.1 + Math.random() * 0.6,
          maxLife: 1.6,
          col: Math.random() < 0.7 ? '#f3e2be' : '#d4b078',
        });
      }
    } else if (phase === 'reveal') {
      this.burst(cx, cy, pal.main, 38);
      this.burst(cx, cy, '#ffffff', 20);
      this.shockwaves.push({ x: cx, y: cy, r: 20, maxR: Math.max(w, h) * 0.65, life: 0.5, maxLife: 0.5, color: pal.main, lw: 6 });
    }
  }

  burst(x, y, color, count = 20) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 290;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 4.2,
        life: 0.55 + Math.random() * 0.65,
        maxLife: 1.2,
        color,
        star: Math.random() < 0.45,
      });
    }
  }

  burstCenter(color = '#fde047', count = 18) {
    const rect = this.canvas?.getBoundingClientRect();
    if (!rect) return;
    this.burst(rect.width * 0.5, rect.height * 0.44, color, count);
  }

  spawnLightning(cx, cy, w, h, haki = false) {
    const a = Math.random() * Math.PI * 2;
    const pts = [{ x: cx, y: cy }];
    const steps = 8;
    const maxD = Math.max(w, h) * 0.58;
    for (let i = 1; i <= steps; i++) {
      const d = (maxD * i) / steps;
      const jit = (Math.random() - 0.5) * 44;
      pts.push({
        x: cx + Math.cos(a) * d + Math.cos(a + Math.PI / 2) * jit,
        y: cy + Math.sin(a) * d + Math.sin(a + Math.PI / 2) * jit,
      });
    }
    this.bolts.push({ pts, life: 0.28 + Math.random() * 0.16, maxLife: 0.4, haki });
  }

  drawStar(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.35;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      else ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  }

  draw(dt) {
    const { ctx, w, h } = fitCanvas(this.canvas);
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.45;
    const pal = this.palette();

    // 1. Rotating God-Rays / Sunburst behind everything
    const rayCount = this.rarity === 'SSR' ? 16 : 12;
    const rayAlpha = this.phase === 'charge' ? 0.18 : this.phase === 'haki' ? 0.32 : 0.26;
    const raySpeed = this.phase === 'charge' ? 0.9 : this.phase === 'haki' ? 1.8 : 0.38;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.t * raySpeed);
    const maxR = Math.max(w, h) * 0.9;
    for (let i = 0; i < rayCount; i++) {
      const a0 = (i * Math.PI * 2) / rayCount;
      const a1 = a0 + (Math.PI / rayCount) * 0.72;
      const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, maxR);
      grad.addColorStop(0, this.phase === 'haki' ? `rgba(220, 38, 38, ${rayAlpha * 1.4})` : `rgba(255, 255, 255, ${rayAlpha * 1.2})`);
      grad.addColorStop(0.45, this.rarity === 'SSR' ? `rgba(251, 191, 36, ${rayAlpha})` : this.rarity === 'SR' ? `rgba(192, 132, 252, ${rayAlpha})` : `rgba(56, 189, 248, ${rayAlpha})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, maxR, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 2. Converging anime speedlines during charge/haki/tear
    if (this.phase === 'charge' || this.phase === 'haki' || this.phase === 'tear') {
      ctx.save();
      ctx.translate(cx, cy);
      for (const s of this.speedlines) {
        s.dist += s.spd * dt * (this.phase === 'haki' ? 1.8 : 1.0);
        if (s.dist > 1) s.dist -= 1;
        const r0 = (1 - s.dist) * maxR * 0.85 + 25;
        const r1 = r0 + s.len * 130;
        ctx.strokeStyle = this.phase === 'haki' ? 'rgba(254, 202, 202, 0.55)' : 'rgba(254, 249, 195, 0.45)';
        ctx.lineWidth = s.w;
        ctx.beginPath();
        ctx.moveTo(Math.cos(s.angle) * r0, Math.sin(s.angle) * r0);
        ctx.lineTo(Math.cos(s.angle) * r1, Math.sin(s.angle) * r1);
        ctx.stroke();
      }
      ctx.restore();

      // Continuous Haki lightning during haki phase
      if (this.phase === 'haki' && Math.random() < 0.45) {
        this.spawnLightning(cx, cy, w, h, true);
      }
    }

    // 3. Ambient shimmering petals/stars during reveal
    if (this.phase === 'reveal' && Math.random() < 0.35) {
      this.particles.push({
        x: Math.random() * w,
        y: h + 10,
        vx: (Math.random() - 0.5) * 35,
        vy: -50 - Math.random() * 75,
        r: 2 + Math.random() * 3.2,
        life: 1.8,
        maxLife: 1.8,
        color: Math.random() < 0.65 ? pal.main : pal.hi,
        star: true,
      });
    }

    // 4. Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) { this.shockwaves.splice(i, 1); continue; }
      const p = 1 - sw.life / sw.maxLife;
      const ease = 1 - Math.pow(1 - p, 3);
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lw * (1 - p) + 1;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r + (sw.maxR - sw.r) * ease, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Lightning Bolts (Black-rimmed Crimson Conqueror's Haki!)
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) { this.bolts.splice(i, 1); continue; }
      const a = b.life / b.maxLife;
      ctx.save();
      ctx.globalAlpha = a;
      if (b.haki) {
        ctx.strokeStyle = '#090705';
        ctx.lineWidth = 7;
        ctx.beginPath();
        b.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
      }
      ctx.strokeStyle = b.haki ? '#ef4444' : pal.main;
      ctx.shadowColor = b.haki ? '#dc2626' : pal.hi;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      b.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    // 6. Torn parchment shreds
    for (let i = this.shreds.length - 1; i >= 0; i--) {
      const sh = this.shreds[i];
      sh.life -= dt;
      if (sh.life <= 0) { this.shreds.splice(i, 1); continue; }
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.vy += 260 * dt;
      sh.vx *= 0.985;
      sh.rot += sh.vrot * dt;
      ctx.save();
      ctx.globalAlpha = Math.min(1, sh.life * 2);
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = sh.col;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1;
      ctx.fillRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
      ctx.strokeRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
      ctx.restore();
    }

    // 7. Sparks & Stars
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { this.particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife * 1.4));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.shadowColor = pt.color;
      ctx.shadowBlur = 8;
      if (pt.star) this.drawStar(ctx, pt.x, pt.y, pt.r * 1.6);
      else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
