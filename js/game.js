// Main Game Controller & State Machine for One Piece: Grand Line Roguelike
import { CHARACTERS, RARITIES, RELICS, BANNERS, BLESSINGS, STAGES, SHOP_ITEMS } from './data.js';
import { GameStorage } from './storage.js';
import { SoundFX } from './audio.js?v=5';
import { SpriteManager } from './sprites.js';
import { CombatEngine } from './combat.js';
import { SunnyAmbientCanvas, GachaAmbientCanvas, SummonCinematicCanvas } from './gacha_vfx.js?v=5';

const fmt = (n) => Math.round(n).toLocaleString('fr-FR');

class GrandLineApp {
  constructor() {
    this.storage = new GameStorage();
    this.audio = new SoundFX();
    this.audio.enabled = this.storage.state.soundEnabled !== false;
    this.sprites = new SpriteManager();

    this.currentScreen = 'hub';
    this.selectedBannerIdx = 0;
    this.selectedCrewId = 'luffy';
    this.relicPickCtx = null; // { charId, slotIdx }
    this.kitchenSnackUsed = false;

    // Animated counter cache
    this._numCache = {};
    this._numRafs = {};

    // Summon cinematic timers & live crew sprite preview loop
    this._summonTimers = [];
    this._crewAnimRaf = null;
    this._crewPreviewState = { anim: 'idle', time: 0, burstTimer: 0 };

    // Ambient & cinematic canvas engines
    this.sunnyFx = new SunnyAmbientCanvas(document.getElementById('sunny-fx-canvas'));
    this.gachaFx = new GachaAmbientCanvas(document.getElementById('gacha-bg-canvas'));
    this.summonFx = new SummonCinematicCanvas(document.getElementById('summon-vfx-canvas'));

    // Blessing selection state
    this.offeredBlessings = [];
    this.selectedBlessingIdx = 0;

    this.combat = new CombatEngine(
      document.getElementById('combat-canvas'),
      document.getElementById('minimap-canvas'),
      this.sprites,
      this.audio,
      this.storage,
      {
        onHudUpdate: (data) => this.updateCombatHud(data),
        onAlert: (text) => this.showWaveAlert(text),
        onWaveCleared: (info) => this.openBlessingOverlay(info),
        onRunEnd: (summary) => this.showRunSummary(summary),
      }
    );

    this.bindUI();
    this.bindCombatControls();
    this.init();
  }

  async init() {
    this.renderAllMeta();
    this.sunnyFx.start();
    await this.sprites.loadAll();
    this.renderAllMeta();
    window.addEventListener('resize', () => {
      if (this.currentScreen === 'combat') this.combat.resize();
    });
  }

  toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
  }

  spawnFloatGain(container, xPct, yPct, text, color = '#fef08a') {
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'float-gain';
    el.textContent = text;
    el.style.left = `${xPct}%`;
    el.style.top = `${yPct}%`;
    el.style.color = color;
    container.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  animateNumber(elId, target, pillEl = null) {
    const el = document.getElementById(elId);
    if (!el) return;
    const prev = this._numCache[elId];
    this._numCache[elId] = target;
    if (prev == null || prev === target) {
      el.textContent = fmt(target);
      return;
    }
    if (pillEl) {
      pillEl.classList.remove('curr-pop');
      void pillEl.offsetWidth;
      pillEl.classList.add('curr-pop');
    }
    if (this._numRafs[elId]) cancelAnimationFrame(this._numRafs[elId]);
    const start = performance.now();
    const dur = 360;
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(prev + (target - prev) * ease);
      if (p < 1) this._numRafs[elId] = requestAnimationFrame(step);
    };
    this._numRafs[elId] = requestAnimationFrame(step);
  }

  switchScreen(name) {
    if (name !== this.currentScreen) this.audio.tabSwitch();
    else this.audio.click();
    this.currentScreen = name;

    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.getElementById(`screen-${name}`);
    if (target) target.classList.add('active');

    const isCombat = name === 'combat';
    const isGacha = name === 'gacha';
    document.getElementById('hub-topbar').classList.toggle('hidden', isCombat || isGacha);
    document.getElementById('bottom-nav').classList.toggle('hidden', isCombat);

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.nav === name);
    });

    // Manage ambient canvas & live sprite loops cleanly so zero CPU is wasted off-screen
    if (name === 'hub') this.sunnyFx.start();
    else this.sunnyFx.stop();

    if (name === 'gacha') this.gachaFx.start();
    else this.gachaFx.stop();

    if (name !== 'crew') this.stopCrewSpriteLoop();

    if (name === 'hub') this.renderHub();
    if (name === 'gacha') this.renderGacha(false);
    if (name === 'crew') this.renderCrew();
    if (name === 'bag') this.renderBag();
    if (name === 'shop') this.renderShop();
    if (name === 'combat') this.combat.resize();
  }

  renderAllMeta() {
    this.renderTopBar();
    this.renderHub();
    this.renderGacha(false);
    if (this.currentScreen === 'crew') this.renderCrew();
  }

  renderTopBar() {
    const st = this.storage.state;
    document.getElementById('top-level').textContent = st.playerLevel;
    const powerEl = document.querySelector('.profile-power');
    this.animateNumber('top-power', this.storage.getTeamPower(), powerEl);

    const stamEl = document.getElementById('top-stamina');
    const newStam = `${st.stamina}/${st.maxStamina}`;
    if (stamEl.textContent && stamEl.textContent !== newStam) {
      const pill = stamEl.closest('.curr-pill');
      pill?.classList.remove('curr-pop');
      void pill?.offsetWidth;
      pill?.classList.add('curr-pop');
    }
    stamEl.textContent = newStam;

    this.animateNumber('top-gems', st.gems, document.getElementById('top-gems')?.closest('.curr-pill'));
    this.animateNumber('top-berrys', st.berrys, document.getElementById('top-berrys')?.closest('.curr-pill'));
    document.getElementById('btn-sound').textContent = this.audio.enabled ? '🔊' : '🔇';
  }

  // ==================== STATE 1: HUB (THOUSAND SUNNY) ====================
  renderHub() {
    this.renderTopBar();
    const st = this.storage.state;
    const grid = document.getElementById('hub-active-crew');
    grid.innerHTML = st.activeCrew.map((id, idx) => {
      const def = CHARACTERS[id];
      const prog = st.unlockedCrew[id];
      if (!def || !prog) return '';
      const starsStr = '★'.repeat(Math.min(5, prog.stars || 3));
      const relicIcons = (prog.relics || []).filter(Boolean).map(rid => {
        const rel = RELICS.find(r => r.id === rid);
        return rel ? `<div class="cc-relic-dot"><img src="${rel.icon}" alt="${rel.name}" /></div>` : '';
      }).join('');
      return `
        <div class="crew-card rarity-${def.rarity}" style="--stagger:${idx}" data-open-crew="${id}">
          <span class="cc-stars">${starsStr}</span>
          <img class="portrait" src="${def.portrait}" alt="${def.name}" />
          <div class="cc-relics">${relicIcons}</div>
          <div class="crew-card-overlay">
            <div class="cc-tier">${def.rarity} · NIV. ${prog.level}</div>
            <div class="cc-role">${def.role}</div>
          </div>
        </div>
      `;
    }).join('') + (st.activeCrew.length < 3 ? `
      <div class="crew-card" style="--stagger:${st.activeCrew.length};border-style:dashed;border-color:#94a3b8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:8px;text-align:center;" data-goto-gacha="1">
        <div style="font-size:24px;color:#fde047;">+</div>
        <div style="font-size:10px;font-weight:900;color:#cbd5e1;">RECRUTER<br/>UN PIRATE</div>
      </div>
    ` : '');

    grid.querySelectorAll('[data-open-crew]').forEach(el => {
      el.addEventListener('click', () => {
        this.selectedCrewId = el.dataset.openCrew;
        this.switchScreen('crew');
      });
    });
    grid.querySelectorAll('[data-goto-gacha]').forEach(el => {
      el.addEventListener('click', () => this.switchScreen('gacha'));
    });

    const stage = STAGES.find(s => s.id === st.selectedStage) || STAGES[0];
    document.getElementById('hub-stage-sub').textContent = `${stage.chapter} : ${stage.shortName.toUpperCase()} · COÛT : ${stage.cost} 🍖`;
  }

  showSpeech(text) {
    const bubble = document.getElementById('sunny-speech');
    bubble.textContent = text;
    bubble.classList.remove('hidden');
    bubble.style.animation = 'none';
    void bubble.offsetWidth;
    bubble.style.animation = '';
    clearTimeout(this._speechTimer);
    this._speechTimer = setTimeout(() => bubble.classList.add('hidden'), 2700);
  }

  // ==================== STATE 2: GACHA ====================
  renderGacha(animateSwap = false) {
    const st = this.storage.state;
    this.animateNumber('gacha-gems', st.gems, document.getElementById('gacha-gems-pill'));
    this.animateNumber('gacha-berrys', st.berrys, document.getElementById('gacha-berrys-pill'));

    const isStandard = this.selectedBannerIdx === 1;
    document.getElementById('screen-gacha').classList.toggle('theme-standard', isStandard);
    this.gachaFx.setTheme(isStandard ? 'standard' : 'event');

    const tabs = document.getElementById('gacha-banner-tabs');
    tabs.innerHTML = BANNERS.map((b, i) => `
      <button class="banner-tab ${i === this.selectedBannerIdx ? 'active' : ''}" data-banner="${i}">
        ${i === 0 ? '🔥 ÉVÉNEMENT CHAPEAU DE PAILLE' : '⚓ STANDARD GRAND LINE'}
      </button>
    `).join('');
    tabs.querySelectorAll('[data-banner]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextIdx = Number(btn.dataset.banner);
        if (nextIdx === this.selectedBannerIdx) return;
        this.audio.tabSwitch();
        this.selectedBannerIdx = nextIdx;
        this.renderGacha(true);
      });
    });

    const banner = BANNERS[this.selectedBannerIdx];
    const feat = CHARACTERS[banner.featuredId];
    const frame = document.getElementById('gacha-wanted-frame');
    if (animateSwap && frame) {
      frame.classList.remove('banner-swap');
      void frame.offsetWidth;
      frame.classList.add('banner-swap');
      setTimeout(() => frame.classList.remove('banner-swap'), 420);
    }

    document.getElementById('gacha-wanted-tag').textContent = this.selectedBannerIdx === 0
      ? '🔥 ÉVÉNEMENT · TAUX x2 !'
      : '⚓ RECRUTEMENT GRAND LINE';
    document.getElementById('gacha-featured-bounty').textContent = `PRIME : ${feat.bounty} ฿`;
    document.getElementById('gacha-featured-img').src = feat.portrait;
    document.getElementById('gacha-featured-rarity').textContent = `${feat.rarity} ★★★★★`;
    document.getElementById('gacha-featured-name').textContent = feat.name.toUpperCase();
    document.getElementById('gacha-featured-meta').textContent = `CLASSE : ${feat.role} · ${feat.element}`;

    document.getElementById('pity-text').textContent = `${st.pity} / ${st.maxPity}`;
    document.getElementById('pity-bar-fill').style.width = `${Math.min(100, (st.pity / st.maxPity) * 100)}%`;
    document.getElementById('pity-box')?.classList.toggle('hot', st.pity >= 70);
  }

  performGachaPull(count) {
    const cost = count === 10 ? 2700 : 300;
    const st = this.storage.state;
    if (st.gems < cost) {
      this.toast('Pas assez de Gemmes Arc-en-ciel !');
      return;
    }
    st.gems -= cost;
    st.stats.totalPulls += count;

    const banner = BANNERS[this.selectedBannerIdx];
    const results = [];
    let gotSRorHigher = false;

    for (let i = 0; i < count; i++) {
      st.pity += 1;
      let rarity = 'R';
      const roll = Math.random();
      if (st.pity >= st.maxPity || roll < 0.085) {
        rarity = 'SSR';
        st.pity = 0;
      } else if (roll < 0.34 || (count === 10 && i === 9 && !gotSRorHigher)) {
        rarity = 'SR';
      }
      if (rarity !== 'R') gotSRorHigher = true;

      const pool = rarity === 'SSR' ? banner.ssrPool : rarity === 'SR' ? banner.srPool : banner.rPool;
      let charId;
      if (rarity === 'SSR' && Math.random() < 0.55) {
        charId = banner.featuredId;
      } else {
        charId = pool[Math.floor(Math.random() * pool.length)];
      }
      const isNew = this.storage.addCharacterPull(charId);
      results.push({ charId, def: CHARACTERS[charId], isNew });
    }
    this.storage.save();
    this.renderTopBar();
    this.renderGacha(false);
    this.playSummonCinematic(results, count);
  }

  clearSummonTimers() {
    this._summonTimers.forEach(id => clearTimeout(id));
    this._summonTimers = [];
  }

  triggerSummonFlash(isHaki = false) {
    const fl = document.getElementById('summon-flash');
    if (!fl) return;
    fl.classList.remove('active', 'haki');
    void fl.offsetWidth;
    fl.classList.add(isHaki ? 'haki' : 'active');
  }

  playSummonCinematic(results, pullCount = 1) {
    this.clearSummonTimers();
    const overlay = document.getElementById('overlay-summon');
    const stage = document.getElementById('summon-stage');
    const skipBtn = document.getElementById('btn-summon-skip');

    // Pick best pull to spotlight
    const rankOrder = { SSR: 3, SR: 2, R: 1 };
    const best = [...results].sort((a, b) => rankOrder[b.def.rarity] - rankOrder[a.def.rarity])[0];
    const bestRarity = best.def.rarity;
    const isSSR = bestRarity === 'SSR';

    overlay.classList.remove('hidden', 'rarity-SSR', 'rarity-SR', 'rarity-R', 'shake-hard');
    overlay.classList.add(`rarity-${bestRarity}`);
    skipBtn.classList.remove('hidden');

    this.summonFx.start(bestRarity);
    this.audio.summonCharge(isSSR);

    let revealed = false;

    const showRevealPhase = (skipped = false) => {
      if (revealed) return;
      revealed = true;
      this.clearSummonTimers();
      overlay.classList.remove('shake-hard');
      skipBtn.classList.add('hidden');

      this.summonFx.setPhase('reveal');
      if (!skipped) this.triggerSummonFlash(false);
      this.audio.summonReveal(bestRarity);

      const renderSpotlight = (item, playAnim = true) => {
        const stats = this.storage.getCharStats(item.charId);
        const starCount = RARITIES[item.def.rarity].stars;
        const starsHtml = Array.from({ length: starCount }, (_, i) =>
          `<span class="reveal-star ${playAnim ? '' : 'lit'}" data-star-idx="${i}">★</span>`
        ).join('');

        return `
          <div class="summon-reveal-card rarity-${item.def.rarity} ${playAnim && !skipped ? 'silhouette' : ''}" id="summon-reveal-card">
            <div class="wanted-foil"></div>
            <div class="reveal-stamp">${item.isNew ? '★ NOUVEAU !' : '+20 FRAGMENTS !'}</div>
            <div class="wanted-bounty-ribbon">PRIME : ${item.def.bounty} ฿</div>
            <img class="reveal-portrait" src="${item.def.portrait}" alt="${item.def.name}" />
            <div class="wanted-info">
              <div class="reveal-stars-row">
                <span class="reveal-rarity-pill">${item.def.rarity}</span>
                ${starsHtml}
              </div>
              <div class="wanted-name">${item.def.name.toUpperCase()}</div>
              <div class="wanted-meta">
                CLASSE : ${item.def.role} · ${item.def.element}<br/>
                PUISSANCE : <b id="reveal-power-val" style="color:#fde047;">${playAnim && !skipped ? '0' : fmt(stats.power)}</b> ⚔️
              </div>
            </div>
          </div>
        `;
      };

      const gridHtml = results.length > 1 ? `
        <div class="summon-grid-10" id="summon-grid-10">
          ${results.map((r, idx) => `
            <div class="s10-tile ${r.def.rarity} ${r === best ? 'selected-tile' : ''} ${skipped ? 'flipped' : ''}" data-s10-idx="${idx}">
              ${r.isNew ? '<span class="s10-new-dot">NEW</span>' : ''}
              <img src="${r.def.portrait}" alt="${r.def.name}" />
              <span>${r.def.rarity} ${(r.def.shortName || r.def.name).replace(' (Gear 2)', ' G2').replace(' (Wano)', ' Wano')}</span>
            </div>
          `).join('')}
        </div>
      ` : '';

      const cost = pullCount === 10 ? 2700 : 300;
      stage.innerHTML = `
        <div id="summon-spotlight-wrap" style="width:100%;">${renderSpotlight(best, !skipped)}</div>
        ${gridHtml}
        <div class="summon-btns">
          <button class="btn-blue-sm" id="btn-summon-share">🔗 PARTAGER</button>
          <button class="btn-gold-sm" id="btn-summon-again">⚡ x${pullCount} (${fmt(cost)}💎)</button>
          <button class="btn-confirm-gold btn-sheen" id="btn-summon-continue">CONTINUER</button>
        </div>
      `;

      // Animate Silhouette -> Full Color + Sequential Star Drop + Power Roll-up
      if (!skipped) {
        const card = document.getElementById('summon-reveal-card');
        this._summonTimers.push(setTimeout(() => {
          card?.classList.remove('silhouette');
          this.summonFx.burstCenter(bestRarity === 'SSR' ? '#fde047' : bestRarity === 'SR' ? '#c084fc' : '#38bdf8', 24);
        }, 230));

        const stars = stage.querySelectorAll('.reveal-star');
        stars.forEach((stEl, idx) => {
          this._summonTimers.push(setTimeout(() => {
            stEl.classList.add('lit');
            this.audio.summonStar(idx);
            if (idx === stars.length - 1 && isSSR) {
              this.summonFx.burstCenter('#fef08a', 26);
            }
          }, 300 + idx * 105));
        });

        // Smooth power counter roll-up
        const bestStats = this.storage.getCharStats(best.charId);
        const pwEl = document.getElementById('reveal-power-val');
        const pwStart = performance.now();
        const rollPw = (now) => {
          if (!document.body.contains(pwEl)) return;
          const p = Math.min(1, (now - pwStart) / 650);
          pwEl.textContent = fmt(bestStats.power * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(rollPw);
        };
        requestAnimationFrame(rollPw);

        // Staggered 3D-Flip reveal for all 10 tiles
        const tiles = stage.querySelectorAll('.s10-tile');
        tiles.forEach((tile, idx) => {
          this._summonTimers.push(setTimeout(() => {
            tile.classList.add('flipped');
            const isTileSSR = results[idx].def.rarity === 'SSR';
            this.audio.cardFlip(isTileSSR);
            if (isTileSSR) this.summonFx.burstCenter('#fde047', 12);
          }, 420 + idx * 75));
        });
      }

      // Click any tile in the x10 grid to inspect that pirate in the spotlight!
      stage.querySelectorAll('.s10-tile').forEach(tile => {
        tile.addEventListener('click', () => {
          const idx = Number(tile.dataset.s10Idx);
          const picked = results[idx];
          if (!picked) return;
          this.audio.cardFlip(picked.def.rarity === 'SSR');
          stage.querySelectorAll('.s10-tile').forEach(t => t.classList.remove('selected-tile'));
          tile.classList.add('selected-tile');
          document.getElementById('summon-spotlight-wrap').innerHTML = renderSpotlight(picked, false);
          this.summonFx.burstCenter(picked.def.rarity === 'SSR' ? '#fde047' : '#c084fc', 16);
        });
      });

      document.getElementById('btn-summon-share').addEventListener('click', () => {
        this.audio.click();
        this.toast(`Affiche WANTED de ${best.def.name} partagée !`);
      });
      document.getElementById('btn-summon-again').addEventListener('click', () => {
        this.audio.click();
        this.performGachaPull(pullCount);
      });
      document.getElementById('btn-summon-continue').addEventListener('click', () => {
        this.audio.click();
        this.clearSummonTimers();
        this.summonFx.stop();
        overlay.classList.add('hidden');
        this.renderAllMeta();
      });
    };

    skipBtn.onclick = () => {
      this.audio.click();
      showRevealPhase(true);
    };

    // Phase 1: Physical 2-Half Tearing WANTED Poster
    const posterContent = `
      <div class="wt-wanted-hd">WANTED</div>
      <div class="wt-emblem">${isSSR ? '👑' : '☠️'}</div>
      <div class="wt-dead-alive">DEAD OR ALIVE</div>
    `;
    stage.innerHTML = `
      <div class="wanted-tear-wrap charging" id="wanted-tear-wrap">
        <div class="wt-half wt-top">${posterContent}</div>
        <div class="wt-half wt-bot">${posterContent}</div>
        <div class="wt-crack"></div>
      </div>
      <div class="summon-phase-caption" id="summon-caption">⚡ INVOCATION SUR GRAND LINE...</div>
    `;

    const triggerTear = () => {
      if (revealed) return;
      const wrap = document.getElementById('wanted-tear-wrap');
      if (!wrap || wrap.classList.contains('tearing')) return;
      wrap.classList.remove('charging');
      wrap.classList.add('tearing');
      overlay.classList.add('shake-hard');
      this.summonFx.setPhase('tear');
      this.triggerSummonFlash(false);
      this.audio.summonTear(isSSR);
      const cap = document.getElementById('summon-caption');
      if (cap) cap.textContent = '💥 DÉCHIRURE DE L\'AFFICHE WANTED !';

      this._summonTimers.push(setTimeout(() => showRevealPhase(false), 480));
    };

    // Allow player to tap the poster to rip it early!
    document.getElementById('wanted-tear-wrap')?.addEventListener('click', () => {
      this.clearSummonTimers();
      triggerTear();
    });

    if (isSSR) {
      // Phase 2 (SSR Exclusive): Conqueror's Haki Surge & Crimson Lightning!
      this._summonTimers.push(setTimeout(() => {
        if (revealed) return;
        overlay.classList.add('shake-hard');
        document.getElementById('wanted-tear-wrap')?.classList.add('haki-glow');
        const cap = document.getElementById('summon-caption');
        if (cap) {
          cap.className = 'summon-phase-caption haki';
          cap.textContent = '⚡ HAKI DES ROIS DÉTECTÉ !! SSR GARANTI ! ⚡';
        }
        this.summonFx.setPhase('haki');
        this.triggerSummonFlash(true);
        this.audio.summonHakiCrack();
      }, 520));

      // Phase 3: Rip Poster Apart!
      this._summonTimers.push(setTimeout(triggerTear, 1180));
    } else {
      // SR / R: Swift dramatic tear
      this._summonTimers.push(setTimeout(triggerTear, 720));
    }
  }

  // ==================== STATE 3: CREW MANAGEMENT ====================
  stopCrewSpriteLoop() {
    if (this._crewAnimRaf) cancelAnimationFrame(this._crewAnimRaf);
    this._crewAnimRaf = null;
  }

  startCrewSpriteLoop(def) {
    this.stopCrewSpriteLoop();
    const canvas = document.getElementById('crew-sprite-canvas');
    if (!canvas) return;
    let last = performance.now();
    const state = this._crewPreviewState;

    const loop = (now) => {
      if (this.currentScreen !== 'crew' || !document.body.contains(canvas)) {
        this._crewAnimRaf = null;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      state.time += dt;
      if (state.burstTimer > 0) {
        state.burstTimer -= dt;
        if (state.burstTimer <= 0) {
          state.anim = 'idle';
          state.time = 0;
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = 96;
      const h = 112;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Rotating Haki pedestal aura under the pirate
      const pulse = Math.sin(now * 0.005) * 3;
      ctx.save();
      ctx.strokeStyle = def.rarity === 'SSR' ? 'rgba(251, 191, 36, 0.55)' : 'rgba(192, 132, 252, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(w / 2, h - 18, 28 + pulse, 10 + pulse * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Golden burst ring on level-up / tap flex!
      if (state.burstTimer > 0) {
        const bp = 1 - Math.min(1, state.burstTimer / 1.15);
        ctx.strokeStyle = `rgba(254, 240, 138, ${Math.max(0, 1 - bp)})`;
        ctx.lineWidth = 3.5 * (1 - bp) + 1;
        ctx.beginPath();
        ctx.arc(w / 2, h - 42, 14 + bp * 44, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Draw real HD sprite live!
      if (this.sprites.ready) {
        const tint = def.alwaysGear2 ? '#fb7185' : (def.tint || null);
        this.sprites.drawHero(ctx, def.spriteType, state.anim, state.time, w / 2, h - 18, 0, 1, 1.38, tint, 0);
      }
      this._crewAnimRaf = requestAnimationFrame(loop);
    };
    this._crewAnimRaf = requestAnimationFrame(loop);
  }

  renderCrew(justLeveled = false) {
    this.renderTopBar();
    const st = this.storage.state;
    const allIds = Object.keys(CHARACTERS);
    const unlockedCount = Object.keys(st.unlockedCrew).length;
    document.getElementById('crew-count-badge').textContent = `${unlockedCount} / ${allIds.length} Débloqués`;

    if (!st.unlockedCrew[this.selectedCrewId]) {
      this.selectedCrewId = st.activeCrew[0] || 'luffy';
    }

    const cid = this.selectedCrewId;
    const def = CHARACTERS[cid];
    const prog = st.unlockedCrew[cid];
    const stats = this.storage.getCharStats(cid);
    const isActive = st.activeCrew.includes(cid);
    const lvCost = prog.level * 1200;

    const relicHtml = [0, 1].map(slotIdx => {
      const rid = prog.relics?.[slotIdx];
      const rel = rid ? RELICS.find(r => r.id === rid) : null;
      return `
        <button class="relic-slot-btn ${rel ? 'filled' : ''}" data-relic-slot="${slotIdx}">
          ${rel ? `<img src="${rel.icon}" alt="" /><span>${rel.name}</span>` : `<span>+ Relique ${slotIdx + 1}</span>`}
        </button>
      `;
    }).join('');

    const hpPct = Math.min(100, (stats.hp / 12000) * 100);
    const atkPct = Math.min(100, (stats.atk / 2200) * 100);
    const defPct = Math.min(100, (stats.def / 700) * 100);
    const critPct = Math.min(100, (stats.crit / 75) * 100);

    const detailEl = document.getElementById('crew-detail-card');
    detailEl.innerHTML = `
      <div class="cd-top">
        <div class="cd-sprite-stage rarity-${def.rarity}" id="crew-sprite-stage" title="Toucher pour animer">
          <canvas id="crew-sprite-canvas"></canvas>
          <span class="cd-tap-hint">⚡ TOUCHER</span>
        </div>
        <div class="cd-info">
          <div class="cd-name">${def.name}</div>
          <div class="cd-sub">${def.rarity} ${'★'.repeat(Math.min(6, prog.stars))} · NIV. ${prog.level} · ${def.role}</div>
          <div class="cd-stats-grid">
            <div class="stat-chip"><div class="stat-chip-row"><span>PV</span><b>${fmt(stats.hp)}</b></div><div class="stat-bar-bg"><div class="stat-bar-fill hp" style="width:${hpPct}%"></div></div></div>
            <div class="stat-chip"><div class="stat-chip-row"><span>ATK</span><b>${fmt(stats.atk)}</b></div><div class="stat-bar-bg"><div class="stat-bar-fill atk" style="width:${atkPct}%"></div></div></div>
            <div class="stat-chip"><div class="stat-chip-row"><span>DEF</span><b>${fmt(stats.def)}</b></div><div class="stat-bar-bg"><div class="stat-bar-fill def" style="width:${defPct}%"></div></div></div>
            <div class="stat-chip"><div class="stat-chip-row"><span>CRIT</span><b>${stats.crit}%</b></div><div class="stat-bar-bg"><div class="stat-bar-fill crit" style="width:${critPct}%"></div></div></div>
          </div>
          <div style="font-size:10px;color:#93c5fd;margin-top:5px;">
            ⚡ Ultime : <b>${def.skills.ult.name}</b> · Puissance : <b style="color:#fde047;">${fmt(stats.power)}</b>
          </div>
        </div>
      </div>
      <div class="cd-relic-row">${relicHtml}</div>
      <div class="cd-actions">
        <button class="btn-gold-sm btn-sheen" id="btn-crew-lvup">⬆ NIV. +1 (${fmt(lvCost)} ฿)</button>
        <button class="${isActive ? 'btn-blue-sm' : 'btn-emerald-sm'}" id="btn-crew-toggle">
          ${isActive ? '✓ DANS L\'ÉQUIPE ACTIF' : '+ METTRE EN ÉQUIPE'}
        </button>
      </div>
    `;

    if (justLeveled) {
      detailEl.classList.remove('cd-lvup-flash');
      void detailEl.offsetWidth;
      detailEl.classList.add('cd-lvup-flash');
      this._crewPreviewState = { anim: 'victory', time: 0, burstTimer: 1.15 };
      this.spawnFloatGain(detailEl, 24, 24, `⬆ NIV. ${prog.level} !`, '#fde047');
      this.spawnFloatGain(detailEl, 66, 36, `+${def.growth.hp} PV  +${def.growth.atk} ATK`, '#4ade80');
    } else {
      this._crewPreviewState = { anim: 'idle', time: 0, burstTimer: 0 };
    }
    this.startCrewSpriteLoop(def);

    document.getElementById('crew-sprite-stage')?.addEventListener('click', () => {
      const anims = ['attack', 'heavy', 'victory'];
      const pick = anims[Math.floor(Math.random() * anims.length)];
      this._crewPreviewState = { anim: pick, time: 0, burstTimer: 0.95 };
      if (def.spriteType === 'zoro') this.audio.slash(false);
      else this.audio.punch(false);
    });

    document.getElementById('btn-crew-lvup').addEventListener('click', () => {
      const res = this.storage.levelUpCharacter(cid);
      if (res.ok) {
        this.audio.levelUp();
        this.toast(`${def.name} passe Niveau ${res.newLevel} !`);
        this.renderCrew(true);
      } else {
        this.toast(res.reason);
      }
    });

    document.getElementById('btn-crew-toggle').addEventListener('click', () => {
      this.audio.click();
      this.storage.toggleActiveCrew(cid);
      this.renderCrew(false);
      this.renderHub();
    });

    document.querySelectorAll('[data-relic-slot]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.audio.click();
        this.openRelicPicker(cid, Number(btn.dataset.relicSlot));
      });
    });

    // Roster Grid with staggered animations
    const grid = document.getElementById('crew-roster-grid');
    grid.innerHTML = allIds.map((id, idx) => {
      const c = CHARACTERS[id];
      const p = st.unlockedCrew[id];
      const active = st.activeCrew.includes(id);
      return `
        <div class="roster-tile ${id === cid ? 'selected' : ''} ${p ? '' : 'locked'}" style="--stagger:${idx}" data-select-crew="${id}">
          ${active ? '<span class="rt-active-pill">ACTIF</span>' : ''}
          <img src="${c.portrait}" alt="${c.name}" />
          <div class="rt-name">${c.shortName || c.name.split(' ').pop()}</div>
          <div class="rt-lv">${p ? `${c.rarity} · N.${p.level}` : '🔒 Invocation'}</div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-select-crew]').forEach(tile => {
      tile.addEventListener('click', () => {
        const id = tile.dataset.selectCrew;
        if (!st.unlockedCrew[id]) {
          this.toast('Recrutez ce pirate via le menu Invocation !');
          return;
        }
        this.audio.click();
        this.selectedCrewId = id;
        this.renderCrew(false);
      });
    });
  }

  openRelicPicker(charId, slotIdx) {
    this.relicPickCtx = { charId, slotIdx };
    const overlay = document.getElementById('overlay-relics');
    const list = document.getElementById('relic-picker-list');
    const st = this.storage.state;
    const currentId = st.unlockedCrew[charId]?.relics?.[slotIdx];

    list.innerHTML = `
      ${currentId ? '<button class="btn-blue-sm" data-pick-relic="">Retirer la relique équipée</button>' : ''}
      ${st.ownedRelics.map((rid, idx) => {
        const r = RELICS.find(x => x.id === rid);
        if (!r) return '';
        const eq = rid === currentId;
        return `
          <div class="item-row-card" style="--stagger:${idx};cursor:pointer;${eq ? 'border-color:#fde047;' : ''}" data-pick-relic="${r.id}">
            <img src="${r.icon}" alt="${r.name}" />
            <div class="item-row-info">
              <div class="item-row-title">${r.name} <span style="color:#fde047">[${r.rarity}]</span></div>
              <div class="item-row-desc">${r.desc}</div>
            </div>
          </div>
        `;
      }).join('')}
    `;

    list.querySelectorAll('[data-pick-relic]').forEach(el => {
      el.addEventListener('click', () => {
        const rid = el.dataset.pickRelic || null;
        this.storage.equipRelic(charId, slotIdx, rid);
        this.audio.coin();
        overlay.classList.add('hidden');
        this.renderCrew(false);
        this.toast(rid ? 'Relique équipée !' : 'Relique retirée.');
      });
    });
    overlay.classList.remove('hidden');
  }

  // ==================== FORGE / SAC & BOUTIQUE ====================
  showForgeCeremony(relic) {
    const overlay = document.getElementById('overlay-summary');
    document.getElementById('summary-content').innerHTML = `
      <div class="forge-reveal-box">
        <div class="summary-title" style="font-size:19px;">⚒️ RELIQUE FORGÉE !</div>
        <div class="forge-icon-halo">
          <img src="${relic.icon}" alt="${relic.name}" />
        </div>
        <div style="font-size:16px;font-weight:900;color:#fff;margin-top:4px;">${relic.name}</div>
        <div style="font-size:11px;font-weight:900;color:#fde047;margin:2px 0 6px;">RARETÉ : ${relic.rarity}</div>
        <div style="font-size:11px;color:#cbd5e1;margin-bottom:12px;">${relic.desc}</div>
        <button class="btn-confirm-gold btn-sheen" id="btn-forge-ok" style="width:100%;">RÉCUPÉRER</button>
      </div>
    `;
    document.getElementById('btn-forge-ok').addEventListener('click', () => {
      this.audio.click();
      overlay.classList.add('hidden');
    });
    overlay.classList.remove('hidden');
  }

  renderBag() {
    this.renderTopBar();
    const st = this.storage.state;
    const lockedRelics = RELICS.filter(r => !st.ownedRelics.includes(r.id));
    document.getElementById('bag-content').innerHTML = `
      <div class="item-row-card" style="--stagger:0">
        <img src="assets/icons/chest_epic.png" alt="Forge" />
        <div class="item-row-info">
          <div class="item-row-title">FORGE D'USOPP : CRÉER UNE RELIQUE</div>
          <div class="item-row-desc">${lockedRelics.length ? `${lockedRelics.length} relique(s) encore à forger !` : 'Toutes les reliques sont déjà forgées !'}</div>
        </div>
        <button class="btn-gold-sm btn-sheen" id="btn-forge-relic" ${lockedRelics.length ? '' : 'disabled'}>25 000 ฿</button>
      </div>
      <div class="item-row-card" style="--stagger:1">
        <img src="assets/icons/fruit_gomu.png" alt="Fruits" />
        <div class="item-row-info">
          <div class="item-row-title">Parchemins d'Entraînement · x${st.inventory.xpScrolls}</div>
          <div class="item-row-desc">Utilisés pour renforcer vos pirates dans l'onglet Équipage.</div>
        </div>
      </div>
      <div class="item-row-card" style="--stagger:2">
        <img src="assets/icons/chest_legend.png" alt="Stats" />
        <div class="item-row-info">
          <div class="item-row-title">Journal de Bord · ${st.stats.runsCompleted} Expéditions</div>
          <div class="item-row-desc">Marines vaincus : ${fmt(st.stats.enemiesDefeated)} · Record Combo : ${st.stats.highestCombo}</div>
        </div>
      </div>
      <h3 style="font-size:12px;color:#fde047;margin-top:4px;">RELIQUES POSSÉDÉES (${st.ownedRelics.length}/${RELICS.length})</h3>
      ${st.ownedRelics.map((rid, idx) => {
        const r = RELICS.find(x => x.id === rid);
        return r ? `
          <div class="item-row-card" style="--stagger:${idx + 3}">
            <img src="${r.icon}" alt="${r.name}" />
            <div class="item-row-info">
              <div class="item-row-title">${r.name} <span style="color:#fde047">[${r.rarity}]</span></div>
              <div class="item-row-desc">${r.desc}</div>
            </div>
          </div>
        ` : '';
      }).join('')}
      <button class="btn-blue-sm" id="btn-reset-save" style="margin-top:8px;opacity:0.75;">Réinitialiser la sauvegarde</button>
    `;

    document.getElementById('btn-forge-relic')?.addEventListener('click', () => {
      if (st.berrys < 25000) { this.toast('Pas assez de Berrys (25 000 requis)'); return; }
      if (!lockedRelics.length) return;
      st.berrys -= 25000;
      const newRel = lockedRelics[Math.floor(Math.random() * lockedRelics.length)];
      st.ownedRelics.push(newRel.id);
      this.storage.save();
      this.audio.forgeAnvil();
      this.renderBag();
      this.showForgeCeremony(newRel);
    });

    document.getElementById('btn-reset-save')?.addEventListener('click', () => {
      this.storage.reset();
      this.toast('Sauvegarde réinitialisée !');
      this.renderAllMeta();
      this.renderBag();
    });
  }

  renderShop() {
    this.renderTopBar();
    document.getElementById('shop-content').innerHTML = SHOP_ITEMS.map((item, idx) => `
      <div class="item-row-card" style="--stagger:${idx};position:relative;">
        <img src="${item.icon}" alt="${item.name}" />
        <div class="item-row-info">
          <div class="item-row-title">${item.name}</div>
          <div class="item-row-desc">${item.desc}</div>
        </div>
        <button class="btn-gold-sm" data-buy="${item.id}">
          ${fmt(item.price)} ${item.currency === 'gems' ? '💎' : '฿'}
        </button>
      </div>
    `).join('');

    document.querySelectorAll('[data-buy]').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = SHOP_ITEMS.find(x => x.id === btn.dataset.buy);
        const st = this.storage.state;
        if (!item) return;
        if (item.currency === 'gems' && st.gems < item.price) { this.toast('Pas assez de Gemmes !'); return; }
        if (item.currency === 'berrys' && st.berrys < item.price) { this.toast('Pas assez de Berrys !'); return; }
        if (item.currency === 'gems') st.gems -= item.price;
        else st.berrys -= item.price;

        let gainLabel = '✓ ACHETÉ !';
        if (item.type === 'stamina') {
          st.stamina = Math.min(st.maxStamina, st.stamina + item.amount);
          gainLabel = `+${item.amount} 🍖`;
        }
        if (item.type === 'berrys') {
          st.berrys += item.amount;
          gainLabel = `+${fmt(item.amount)} ฿`;
        }
        if (item.type === 'gems') {
          st.gems += item.amount;
          gainLabel = `+${fmt(item.amount)} 💎`;
        }
        if (item.type === 'xp_scroll') {
          st.inventory.xpScrolls += item.amount;
          gainLabel = `+${item.amount} 📜`;
        }
        if (item.type === 'relic_box') {
          const locked = RELICS.filter(r => !st.ownedRelics.includes(r.id));
          if (locked.length) {
            const pick = locked[Math.floor(Math.random() * locked.length)];
            st.ownedRelics.push(pick.id);
            this.audio.forgeAnvil();
            this.showForgeCeremony(pick);
          } else {
            st.berrys += 30000;
            gainLabel = '+30 000 ฿';
            this.toast('Toutes reliques obtenues : +30 000 Berrys !');
          }
        } else {
          this.toast(`Acheté : ${item.name}`);
        }
        const card = btn.closest('.item-row-card');
        this.spawnFloatGain(card, 72, 25, gainLabel, '#4ade80');
        this.storage.save();
        this.audio.coin();
        this.renderTopBar();
      });
    });
  }

  // ==================== STAGE SELECT & LAUNCH COMBAT ====================
  openStageSelect() {
    this.audio.click();
    const overlay = document.getElementById('overlay-stages');
    const list = document.getElementById('stage-list');
    const st = this.storage.state;

    list.innerHTML = STAGES.map((s, idx) => `
      <div class="stage-card ${st.selectedStage === s.id ? 'selected' : ''}" style="--stagger:${idx}" data-launch-stage="${s.id}">
        <img class="stage-card-img" src="${s.mapImg}" alt="${s.name}" />
        <div class="stage-card-body">
          <div class="sc-top">
            <span class="sc-title">${s.chapter} · ${s.name}</span>
            <span class="sc-cost">🍖 ${s.cost}</span>
          </div>
          <div class="sc-desc">${s.desc}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:10px;color:#fde68a;">Boss : <b>${s.bossName}</b> · +${fmt(s.rewardBerrys)} ฿</span>
            <button class="btn-gold-sm btn-sheen" data-start-now="${s.id}">COMBATTRE ⚔️</button>
          </div>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-launch-stage]').forEach(card => {
      card.addEventListener('click', () => {
        st.selectedStage = card.dataset.launchStage;
        this.storage.save();
        this.launchCombat(st.selectedStage);
      });
    });

    overlay.classList.remove('hidden');
  }

  launchCombat(stageId) {
    const stage = STAGES.find(s => s.id === stageId) || STAGES[0];
    const st = this.storage.state;
    if (st.stamina < stage.cost) {
      this.toast('Endurance insuffisante ! Achetez de la viande ou visitez la Cuisine de Sanji.');
      return;
    }
    st.stamina -= stage.cost;
    this.storage.save();
    document.getElementById('overlay-stages').classList.add('hidden');
    document.getElementById('overlay-summary').classList.add('hidden');
    this.switchScreen('combat');
    this.combat.startRun(stageId);
  }

  // ==================== STATE 4: COMBAT HUD & TOUCH CONTROLS ====================
  updateCombatHud(d) {
    document.getElementById('chud-avatar').src = d.avatar;
    document.getElementById('chud-name').textContent = d.charName.split(' ').pop().toUpperCase();
    document.getElementById('chud-lv').textContent = d.level;

    const hpPct = Math.max(0, Math.min(100, (d.hp / d.maxHp) * 100));
    document.getElementById('chud-hp-fill').style.width = `${hpPct}%`;
    document.getElementById('chud-hp-text').textContent = `${fmt(d.hp)} / ${fmt(d.maxHp)}`;

    const shPct = Math.max(0, Math.min(100, (d.shield / Math.max(1, d.maxShield)) * 100));
    document.getElementById('chud-shield-fill').style.width = `${shPct}%`;
    document.getElementById('chud-ult-fill').style.width = `${Math.min(100, d.ultCharge)}%`;

    // Partner button
    const partnerDef = CHARACTERS[d.partnerId];
    if (partnerDef) {
      document.getElementById('partner-avatar').src = partnerDef.avatar;
      document.getElementById('partner-cd-text').textContent = d.assistCd > 0 ? `${Math.ceil(d.assistCd)}s` : partnerDef.name.split(' ').pop().toUpperCase();
    }

    // Stage progress
    document.getElementById('chud-stage-title').textContent = `VAGUE ${d.wave}/${d.maxWaves} · ${d.stageName}`;
    document.getElementById('chud-wave-nodes').innerHTML = Array.from({ length: d.maxWaves }, (_, i) => {
      const wn = i + 1;
      const cls = wn < d.wave ? 'done' : wn === d.wave ? 'current' : '';
      const icon = wn === d.maxWaves ? '👹' : wn === 3 ? '💀' : '⚔️';
      return `<div class="wave-node ${cls} ${wn === d.maxWaves ? 'boss' : ''}">${icon}</div>`;
    }).join('');

    document.getElementById('chud-berrys').textContent = fmt(d.runBerrys);
    document.getElementById('chud-enemies').textContent = `${d.remainingEnemies}/${d.totalEnemies}`;

    // Active blessings mini icons
    document.getElementById('chud-buffs').innerHTML = d.blessings.map(b => `
      <div class="buff-mini" title="${b.name}"><img src="${b.icon}" alt="" /></div>
    `).join('');

    // Boss bar
    const bossWrap = document.getElementById('chud-boss-bar');
    if (d.boss) {
      bossWrap.classList.remove('hidden');
      document.getElementById('chud-boss-name').textContent = `☠️ ${d.boss.name}`;
      document.getElementById('chud-boss-fill').style.width = `${Math.max(0, (d.boss.hp / d.boss.maxHp) * 100)}%`;
    } else {
      bossWrap.classList.add('hidden');
    }

    // Combo display
    const comboEl = document.getElementById('chud-combo');
    if (d.combo >= 2) {
      comboEl.classList.remove('hidden');
      document.getElementById('chud-combo-num').textContent = d.combo;
      const rank = d.combo >= 50 ? 'LÉGENDAIRE !' : d.combo >= 25 ? 'SPECTACULAIRE' : d.combo >= 10 ? 'SUPERBE !' : 'ENCHAÎNEMENT';
      document.getElementById('chud-combo-rank').textContent = rank;
    } else {
      comboEl.classList.add('hidden');
    }

    // Skill icons & cooldowns
    document.getElementById('ico-atk').src = d.skills.basic.icon;
    document.getElementById('ico-s1').src = d.skills.s1.icon;
    document.getElementById('lbl-s1').textContent = d.skills.s1.name.toUpperCase();
    document.getElementById('ico-s2').src = d.skills.s2.icon;
    document.getElementById('lbl-s2').textContent = d.skills.s2.name.toUpperCase();
    document.getElementById('ico-ult').src = d.skills.ult.icon;
    document.getElementById('lbl-ult').textContent = d.ultActive ? 'GEAR 2 ACTIF!' : d.skills.ult.name.toUpperCase();

    const setCd = (id, cd) => {
      const el = document.getElementById(id);
      if (cd > 0.05) {
        el.classList.remove('hidden');
        el.textContent = `${Math.ceil(cd)}s`;
      } else {
        el.classList.add('hidden');
      }
    };
    setCd('cd-s1', d.s1Cd);
    setCd('cd-s2', d.s2Cd);
    setCd('cd-dash', d.dashCd);

    const ultBtn = document.getElementById('btn-act-ult');
    const ultReady = d.ultCharge >= 100;
    ultBtn.classList.toggle('ready', ultReady);
    document.getElementById('txt-ult-pct').textContent = ultReady ? 'PRÊT!' : `${Math.floor(d.ultCharge)}%`;
  }

  showWaveAlert(text) {
    const el = document.getElementById('chud-wave-alert');
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(this._alertTimer);
    this._alertTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  // ==================== STATE 5: BLESSING SELECTION ====================
  openBlessingOverlay(info) {
    const overlay = document.getElementById('overlay-blessing');
    document.getElementById('bless-stage-lbl').textContent = `VAGUE ${info.wave} TERMINÉE · ${info.stage.name}`;
    const hpPct = Math.max(0, Math.min(100, (info.playerHp / info.playerMaxHp) * 100));
    document.getElementById('bless-hp-fill').style.width = `${hpPct}%`;
    document.getElementById('bless-hp-text').textContent = `HP : ${fmt(info.playerHp)} / ${fmt(info.playerMaxHp)}`;
    document.getElementById('bless-berrys').textContent = fmt(this.storage.state.berrys + info.runBerrys);

    const activeNames = info.blessings.length ? info.blessings.map(b => b.name).join(' · ') : 'Aucune';
    document.getElementById('blessing-active-list').textContent = `BÉNÉDICTIONS ACTIVES [${info.blessings.length}/12] : ${activeNames}`;

    // Wave 1 always features the exact 3 signature blessings requested!
    if (info.wave === 1) {
      this.offeredBlessings = BLESSINGS.filter(b => b.featured);
    } else {
      this.rollRandomBlessings(info.blessings);
    }
    this.selectedBlessingIdx = 0;
    this.renderBlessingCards();
    overlay.classList.remove('hidden');
  }

  rollRandomBlessings(existing = []) {
    const ownedIds = new Set(existing.map(b => b.id));
    const pool = BLESSINGS.filter(b => !ownedIds.has(b.id));
    const source = pool.length >= 3 ? [...pool] : [...BLESSINGS];
    const picks = [];
    while (picks.length < 3 && source.length) {
      const idx = Math.floor(Math.random() * source.length);
      picks.push(source.splice(idx, 1)[0]);
    }
    this.offeredBlessings = picks;
  }

  renderBlessingCards() {
    const wrap = document.getElementById('blessing-cards');
    wrap.innerHTML = this.offeredBlessings.map((b, i) => `
      <div class="bless-card ${b.tierClass} ${i === this.selectedBlessingIdx ? 'selected' : ''}" data-bidx="${i}">
        <div class="bc-tier-pill">${b.rarity}</div>
        <div class="bc-title">${b.name}</div>
        <div class="bc-body">
          <img class="bc-icon" src="${b.icon}" alt="${b.name}" />
          <div class="bc-desc">${b.desc}</div>
        </div>
        <div class="bc-tag">${b.tag}</div>
      </div>
    `).join('');

    wrap.querySelectorAll('[data-bidx]').forEach(el => {
      el.addEventListener('click', () => {
        this.audio.click();
        this.selectedBlessingIdx = Number(el.dataset.bidx);
        this.renderBlessingCards();
      });
    });
  }

  // ==================== PAUSE & RUN SUMMARY ====================
  openPauseModal() {
    this.combat.setPaused(true);
    const overlay = document.getElementById('overlay-summary');
    document.getElementById('summary-content').innerHTML = `
      <div class="summary-title">PAUSE</div>
      <p style="font-size:12px;color:#cbd5e1;">Vague ${this.combat.wave}/${this.combat.maxWaves} · ${this.combat.stage.name}</p>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:6px;">
        <button class="btn-confirm-gold" id="btn-resume-run">▶ REPRENDRE LE COMBAT</button>
        <button class="btn-blue-sm" id="btn-quit-run" style="padding:10px;">⚓ RETOURNER AU THOUSAND SUNNY</button>
      </div>
    `;
    document.getElementById('btn-resume-run').addEventListener('click', () => {
      this.audio.click();
      overlay.classList.add('hidden');
      this.combat.setPaused(false);
    });
    document.getElementById('btn-quit-run').addEventListener('click', () => {
      this.audio.click();
      overlay.classList.add('hidden');
      this.combat.stop();
      this.switchScreen('hub');
    });
    overlay.classList.remove('hidden');
  }

  showRunSummary(sum) {
    const overlay = document.getElementById('overlay-summary');
    document.getElementById('summary-content').innerHTML = `
      <div class="summary-title ${sum.won ? '' : 'defeat'}">${sum.won ? '🏆 VICTOIRE !' : '☠️ DÉFAITE'}</div>
      <p style="font-size:11.5px;color:#fde68a;">${sum.stage.name} · Vague ${sum.waveReached}/${sum.stage.waves}</p>
      <div class="summary-grid">
        <div class="sum-stat">Marines Vaincus<b>${sum.kills}</b></div>
        <div class="sum-stat">Combo Max<b>${sum.maxCombo}</b></div>
        <div class="sum-stat">Berrys Gagnés<b>+${fmt(sum.berrys)} ฿</b></div>
        <div class="sum-stat">Gemmes &amp; EXP<b>+${sum.gems} 💎 · +${sum.exp} XP</b></div>
      </div>
      <div style="font-size:10px;color:#cbd5e1;">
        Bénédictions : ${sum.blessings.length ? sum.blessings.map(b => b.name).join(', ') : 'Aucune'}
      </div>
      <div style="display:flex;gap:8px;margin-top:6px;">
        <button class="btn-blue-sm" id="btn-sum-hub" style="flex:1;padding:10px;">THOUSAND SUNNY</button>
        <button class="btn-confirm-gold" id="btn-sum-retry" style="flex:1;">REJOUER ⚓</button>
      </div>
    `;
    document.getElementById('btn-sum-hub').addEventListener('click', () => {
      this.audio.click();
      overlay.classList.add('hidden');
      this.combat.stop();
      this.switchScreen('hub');
    });
    document.getElementById('btn-sum-retry').addEventListener('click', () => {
      this.audio.click();
      overlay.classList.add('hidden');
      this.launchCombat(sum.stage.id);
    });
    overlay.classList.remove('hidden');
  }

  // ==================== EVENT BINDINGS ====================
  bindUI() {
    // Bottom nav & back buttons
    document.querySelectorAll('[data-nav]').forEach(btn => {
      btn.addEventListener('click', () => this.switchScreen(btn.dataset.nav));
    });

    // Sound toggle
    document.getElementById('btn-sound').addEventListener('click', () => {
      this.audio.enabled = !this.audio.enabled;
      this.storage.state.soundEnabled = this.audio.enabled;
      this.storage.save();
      this.renderTopBar();
      if (this.audio.enabled) this.audio.click();
    });

    // Hub buttons
    document.getElementById('btn-edit-crew').addEventListener('click', () => this.switchScreen('crew'));
    document.getElementById('btn-launch-adventure').addEventListener('click', () => this.openStageSelect());
    document.getElementById('btn-close-stages').addEventListener('click', () => {
      document.getElementById('overlay-stages').classList.add('hidden');
    });
    document.getElementById('btn-close-relics').addEventListener('click', () => {
      document.getElementById('overlay-relics').classList.add('hidden');
    });

    // Interactive Thousand Sunny Deck Hotspots & Tap Sparkles
    const sunnyVp = document.getElementById('sunny-viewport');
    sunnyVp?.addEventListener('pointerdown', (e) => {
      this.sunnyFx.spawnTapBurst(e.clientX, e.clientY, '#fef08a');
    });

    document.querySelectorAll('[data-spot]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const spot = btn.dataset.spot;
        this.sunnyFx.spawnTapBurst(e.clientX, e.clientY, '#fde047');
        if (spot === 'kitchen') {
          if (!this.kitchenSnackUsed) {
            this.kitchenSnackUsed = true;
            this.storage.state.stamina = Math.min(this.storage.state.maxStamina, this.storage.state.stamina + 10);
            this.storage.save();
            this.audio.heal();
            this.renderTopBar();
            this.spawnFloatGain(sunnyVp, 35, 28, '+10 🍖 ENDURANCE !', '#4ade80');
            this.showSpeech('🍖 Cuisine : « Festin de pirate servi ! +10 Endurance ! »');
          } else {
            this.audio.click();
            this.showSpeech('🍽️ Cuisine : « L\'équipage a déjà fait le plein ! Cap sur Grand Line ! »');
          }
        } else if (spot === 'workshop') {
          this.switchScreen('bag');
        } else if (spot === 'training') {
          this.switchScreen('crew');
        }
      });
    });

    const quotes = {
      luffy: '👒 Luffy : « Je serai le Roi des Pirates ! En avant vers Marineford ! »',
      zoro: '⚔️ Zoro : « Santoryu... Mes sabres ont soif de combat ! »',
      chopper: '🩺 Pont du Sunny : « Toutes les voiles sont hissées, capitaine ! »',
    };
    document.querySelectorAll('[data-crew-talk]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.audio.click();
        this.sunnyFx.spawnTapBurst(e.clientX, e.clientY, btn.dataset.crewTalk === 'zoro' ? '#4ade80' : '#fb7185');
        this.showSpeech(quotes[btn.dataset.crewTalk] || 'À l\'abordage !');
      });
    });

    // Backdrop click closes Stage Select & Relic Picker cleanly
    ['overlay-stages', 'overlay-relics'].forEach(id => {
      const ov = document.getElementById(id);
      ov?.addEventListener('click', (e) => {
        if (e.target === ov) {
          this.audio.click();
          ov.classList.add('hidden');
        }
      });
    });

    // Gacha Pull Buttons
    document.getElementById('btn-pull-1').addEventListener('click', () => this.performGachaPull(1));
    document.getElementById('btn-pull-10').addEventListener('click', () => this.performGachaPull(10));

    // Blessing Buttons
    document.getElementById('btn-reroll-blessing').addEventListener('click', () => {
      const totalB = this.storage.state.berrys + this.combat.runBerrys;
      if (totalB < 100) { this.toast('Pas assez de Berrys !'); return; }
      if (this.combat.runBerrys >= 100) this.combat.runBerrys -= 100;
      else { this.storage.state.berrys -= 100; this.storage.save(); }
      this.audio.coin();
      this.rollRandomBlessings(this.combat.blessings);
      this.selectedBlessingIdx = 0;
      this.renderBlessingCards();
      document.getElementById('bless-berrys').textContent = fmt(this.storage.state.berrys + this.combat.runBerrys);
    });

    document.getElementById('btn-confirm-blessing').addEventListener('click', () => {
      const chosen = this.offeredBlessings[this.selectedBlessingIdx];
      if (!chosen) return;
      document.getElementById('overlay-blessing').classList.add('hidden');
      this.combat.applyBlessing(chosen);
    });
  }

  bindCombatControls() {
    // Pause & Swap
    document.getElementById('btn-combat-pause').addEventListener('click', () => this.openPauseModal());
    document.getElementById('btn-swap-partner').addEventListener('click', () => this.combat.triggerSwapOrAssist());

    // Action Buttons (pointerdown for instant mobile zero-delay response!)
    const atkBtn = document.getElementById('btn-act-attack');
    atkBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.combat.attackHeld = true;
      this.combat.triggerBasicAttack();
    });
    const releaseAtk = () => { this.combat.attackHeld = false; };
    atkBtn.addEventListener('pointerup', releaseAtk);
    atkBtn.addEventListener('pointercancel', releaseAtk);
    atkBtn.addEventListener('pointerleave', releaseAtk);

    document.getElementById('btn-act-s1').addEventListener('pointerdown', (e) => { e.preventDefault(); this.combat.triggerSkill1(); });
    document.getElementById('btn-act-s2').addEventListener('pointerdown', (e) => { e.preventDefault(); this.combat.triggerSkill2(); });
    document.getElementById('btn-act-dash').addEventListener('pointerdown', (e) => { e.preventDefault(); this.combat.triggerDash(); });
    document.getElementById('btn-act-ult').addEventListener('pointerdown', (e) => { e.preventDefault(); this.combat.triggerUltimate(); });

    // Virtual Joystick (touch + mouse pointer events)
    const zone = document.getElementById('joystick-zone');
    const base = document.getElementById('joystick-base');
    const knob = document.getElementById('joystick-knob');
    let activePid = null;
    const maxR = 36;

    const updateStick = (clientX, clientY) => {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.combat.setJoystick(dx / maxR, dy / maxR);
    };

    const resetStick = () => {
      activePid = null;
      knob.style.transform = 'translate(0px, 0px)';
      this.combat.setJoystick(0, 0);
    };

    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      activePid = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePid) return;
      updateStick(e.clientX, e.clientY);
    });
    zone.addEventListener('pointerup', (e) => {
      if (e.pointerId === activePid) resetStick();
    });
    zone.addEventListener('pointercancel', resetStick);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__grandLineApp = new GrandLineApp();
});
