// Persistent localStorage State Manager for One Piece: Grand Line Roguelike
import { CHARACTERS, RELICS } from './data.js';

const SAVE_KEY = 'op_grand_line_roguelike_v2';

export function createDefaultState() {
  return {
    playerLevel: 42,
    playerExp: 640,
    playerExpNext: 1000,
    stamina: 145,
    maxStamina: 160,
    gems: 14280,
    berrys: 420500,
    pity: 72,
    maxPity: 90,
    selectedStage: 'marineford',
    activeCrew: ['luffy', 'zoro'],
    unlockedCrew: {
      luffy: { level: 42, stars: 5, shards: 15, relics: ['strawhat', 'logpose'] },
      zoro:  { level: 40, stars: 5, shards: 10, relics: ['bandana', null] },
    },
    ownedRelics: ['strawhat', 'bandana', 'logpose', 'goggles', 'sanji_pan', 'medkit', 'cola'],
    inventory: {
      xpScrolls: 14,
      whetstones: 8,
      devilFruits: 2,
      summonTickets: 3,
    },
    stats: {
      runsCompleted: 12,
      enemiesDefeated: 842,
      highestCombo: 68,
      totalPulls: 72,
    },
    gachaHistory: [],
    soundEnabled: true,
  };
}

export class GameStorage {
  constructor() {
    this.state = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const def = createDefaultState();
      // Filter out any legacy/invalid character IDs not in CHARACTERS
      const cleanedUnlocked = {};
      for (const [k, v] of Object.entries({ ...def.unlockedCrew, ...(parsed.unlockedCrew || {}) })) {
        if (CHARACTERS[k]) cleanedUnlocked[k] = v;
      }
      const cleanedActive = (parsed.activeCrew || def.activeCrew).filter(id => CHARACTERS[id] && cleanedUnlocked[id]);
      return {
        ...def,
        ...parsed,
        activeCrew: cleanedActive.length ? cleanedActive : ['luffy', 'zoro'],
        unlockedCrew: cleanedUnlocked,
        inventory: { ...def.inventory, ...(parsed.inventory || {}) },
        stats: { ...def.stats, ...(parsed.stats || {}) },
      };
    } catch {
      return createDefaultState();
    }
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore quota errors
    }
  }

  reset() {
    this.state = createDefaultState();
    this.save();
    return this.state;
  }

  getCharStats(charId) {
    const def = CHARACTERS[charId];
    const prog = this.state.unlockedCrew[charId];
    if (!def || !prog) return null;
    const lv = prog.level;
    let hp = def.baseStats.hp + (lv - 1) * def.growth.hp;
    let atk = def.baseStats.atk + (lv - 1) * def.growth.atk;
    let defStat = def.baseStats.def + (lv - 1) * def.growth.def;
    let crit = def.baseStats.crit;
    let spd = def.baseStats.spd;

    const starMult = 1 + Math.max(0, (prog.stars || 3) - 3) * 0.08;
    hp = Math.round(hp * starMult);
    atk = Math.round(atk * starMult);
    defStat = Math.round(defStat * starMult);

    for (const rid of (prog.relics || [])) {
      if (!rid) continue;
      const relic = RELICS.find(r => r.id === rid);
      if (!relic) continue;
      hp += relic.bonus.hp || 0;
      atk += relic.bonus.atk || 0;
      defStat += relic.bonus.def || 0;
      crit += relic.bonus.crit || 0;
    }

    const power = Math.round(hp * 1.48 + atk * 14.5 + defStat * 9.8 + crit * 65);
    return { hp, atk, def: defStat, crit: Math.min(95, crit), spd, power, level: lv, stars: prog.stars };
  }

  getTeamPower() {
    let total = 0;
    for (const id of this.state.activeCrew) {
      const st = this.getCharStats(id);
      if (st) total += st.power;
    }
    return total;
  }

  levelUpCharacter(charId) {
    const prog = this.state.unlockedCrew[charId];
    if (!prog) return { ok: false, reason: 'Pirate non débloqué' };
    const costBerrys = prog.level * 1200;
    if (this.state.berrys < costBerrys) {
      return { ok: false, reason: `Besoin de ${costBerrys.toLocaleString('fr-FR')} Berrys` };
    }
    this.state.berrys -= costBerrys;
    prog.level += 1;
    if (this.state.inventory.xpScrolls > 0) {
      this.state.inventory.xpScrolls -= 1;
    }
    this.save();
    return { ok: true, newLevel: prog.level, costBerrys };
  }

  equipRelic(charId, slotIndex, relicId) {
    const prog = this.state.unlockedCrew[charId];
    if (!prog) return false;
    if (relicId) {
      for (const [, cprog] of Object.entries(this.state.unlockedCrew)) {
        if (!cprog.relics) continue;
        cprog.relics = cprog.relics.map(r => (r === relicId ? null : r));
      }
    }
    if (!prog.relics) prog.relics = [null, null];
    prog.relics[slotIndex] = relicId;
    this.save();
    return true;
  }

  toggleActiveCrew(charId) {
    const idx = this.state.activeCrew.indexOf(charId);
    if (idx !== -1) {
      if (this.state.activeCrew.length <= 1) return false;
      this.state.activeCrew.splice(idx, 1);
    } else {
      if (this.state.activeCrew.length >= 3) {
        this.state.activeCrew[2] = charId;
      } else {
        this.state.activeCrew.push(charId);
      }
    }
    this.save();
    return true;
  }

  addCharacterPull(charId) {
    const def = CHARACTERS[charId];
    const isNew = !this.state.unlockedCrew[charId];
    if (isNew) {
      const initStars = def.rarity === 'SSR' ? 5 : def.rarity === 'SR' ? 4 : 3;
      this.state.unlockedCrew[charId] = {
        level: 32,
        stars: initStars,
        shards: 0,
        relics: [null, null],
      };
    } else {
      this.state.unlockedCrew[charId].shards = (this.state.unlockedCrew[charId].shards || 0) + 20;
      if (this.state.unlockedCrew[charId].stars < 6 && this.state.unlockedCrew[charId].shards >= 40) {
        this.state.unlockedCrew[charId].shards -= 40;
        this.state.unlockedCrew[charId].stars += 1;
      }
    }
    this.state.gachaHistory.unshift({ id: charId, rarity: def.rarity, time: Date.now(), isNew });
    if (this.state.gachaHistory.length > 30) this.state.gachaHistory.pop();
    this.save();
    return isNew;
  }

  grantRunRewards({ berrys = 0, gems = 0, exp = 0, kills = 0, maxCombo = 0, won = false }) {
    this.state.berrys += Math.round(berrys);
    this.state.gems += Math.round(gems);
    this.state.playerExp += Math.round(exp);
    while (this.state.playerExp >= this.state.playerExpNext) {
      this.state.playerExp -= this.state.playerExpNext;
      this.state.playerLevel += 1;
      this.state.playerExpNext = Math.round(this.state.playerExpNext * 1.15);
      this.state.stamina = Math.min(this.state.maxStamina, this.state.stamina + 30);
    }
    this.state.stats.enemiesDefeated += kills;
    if (maxCombo > this.state.stats.highestCombo) this.state.stats.highestCombo = maxCombo;
    if (won) {
      this.state.stats.runsCompleted += 1;
      this.state.inventory.xpScrolls += 3;
    }
    this.save();
  }
}
