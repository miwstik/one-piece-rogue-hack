// One Piece: Grand Line Roguelike - Core Game Data & Coherent Map Collision Definitions

export const RARITIES = {
  SSR: { label: 'SSR', stars: 5, color: '#fbbf24', glow: 'rgba(251,191,36,0.65)', bg: 'linear-gradient(145deg,#78350f,#d97706,#fef08a)', border: '#fde047' },
  SR:  { label: 'SR',  stars: 4, color: '#c084fc', glow: 'rgba(192,132,252,0.55)', bg: 'linear-gradient(145deg,#3b0764,#7e22ce,#d8b4fe)', border: '#d8b4fe' },
  R:   { label: 'R',   stars: 3, color: '#60a5fa', glow: 'rgba(96,165,250,0.45)',  bg: 'linear-gradient(145deg,#1e3a8a,#2563eb,#93c5fd)', border: '#93c5fd' },
};

// Only real sprite-sheet backed characters (Luffy & Zoro variants) — zero fake procedural characters!
export const CHARACTERS = {
  luffy: {
    id: 'luffy',
    name: 'Monkey D. Luffy',
    shortName: 'Luffy',
    title: 'Chapeau de Paille',
    rarity: 'SSR',
    role: 'ATTAQUANT',
    element: 'CAOUTCHOUC (HAKI)',
    spriteType: 'luffy',
    portrait: 'assets/portraits/luffy.png',
    avatar: 'assets/portraits/luffy_avatar.png',
    accent: '#ef4444',
    baseStats: { hp: 2300, atk: 365, def: 145, crit: 24, spd: 1.06 },
    growth:    { hp: 112,  atk: 22,  def: 7 },
    bounty: '1 500 000 000',
    skills: {
      basic: { name: 'Gomu Gomu no Pistol', icon: 'assets/icons/act_attack.png', desc: 'Combo de coups élastiques à 3 temps + Gatling & Bazooka.' },
      s1:    { name: 'Jet Pistol', icon: 'assets/icons/act_skill1.png', cd: 4.5, desc: 'Poing élastique perforant à longue portée.' },
      s2:    { name: 'Gear Third', icon: 'assets/icons/act_skill2.png', cd: 8.0, desc: 'Poing géant écrasant une large zone avec étourdissement.' },
      ult:   { name: 'Gear Second', icon: 'assets/icons/act_ult.png', desc: 'Transformation vapeur (+40% vitesse, attaques Jet Gatling ultra-rapides).' },
    },
  },
  zoro: {
    id: 'zoro',
    name: 'Roronoa Zoro',
    shortName: 'Zoro',
    title: 'Chasseur de Pirates',
    rarity: 'SSR',
    role: 'TRANCHANT',
    element: 'VENT (HAKI)',
    spriteType: 'zoro',
    portrait: 'assets/portraits/zoro.png',
    avatar: 'assets/portraits/zoro_avatar.png',
    accent: '#22c55e',
    baseStats: { hp: 2150, atk: 395, def: 135, crit: 32, spd: 1.08 },
    growth:    { hp: 102,  atk: 24,  def: 7 },
    bounty: '1 111 000 000',
    skills: {
      basic: { name: 'Santoryu : Tranche', icon: 'assets/icons/sk_santoryu.png', desc: 'Enchaînement à trois sabres à haut taux de critique.' },
      s1:    { name: 'Tatsumaki', icon: 'assets/icons/perk_bladestorm.png', cd: 5.5, desc: 'Tornade tranchante attirant et lacérant les ennemis.' },
      s2:    { name: '108 Pound Ho', icon: 'assets/icons/sk_ryuo.png', cd: 7.0, desc: 'Onde de lame volante transperçant tous les ennemis.' },
      ult:   { name: 'Oni Giri', icon: 'assets/icons/sk_conqueror.png', desc: 'Dash éclair traversant les ennemis avec tranches démoniaques.' },
    },
  },
  zoro_wano: {
    id: 'zoro_wano',
    name: 'Roronoa Zoro (Wano)',
    shortName: 'Zoro (Wano)',
    title: 'Maître d\'Enma',
    rarity: 'SSR',
    role: 'TRANCHANT / ATTAQUANT',
    element: 'VENT (HAKI DES ROIS)',
    spriteType: 'zoro',
    tint: '#a855f7',
    portrait: 'assets/portraits/zoro_wano_poster.png',
    avatar: 'assets/portraits/zoro_avatar.png',
    accent: '#10b981',
    baseStats: { hp: 2380, atk: 435, def: 148, crit: 38, spd: 1.12 },
    growth:    { hp: 116,  atk: 27,  def: 8 },
    bounty: '1 111 000 000',
    skills: {
      basic: { name: 'Enma : Coupe Royale', icon: 'assets/icons/sk_santoryu.png', desc: 'Tranches infusées au Haki des Rois.' },
      s1:    { name: 'Kokujo O Tatsumaki', icon: 'assets/icons/perk_bladestorm.png', cd: 5.0, desc: 'Tornade pourpre dévastatrice aspirant les ennemis.' },
      s2:    { name: '1080 Pound Ho', icon: 'assets/icons/sk_ryuo.png', cd: 6.5, desc: 'Onde de lame d\'énergie déchirant le champ de bataille.' },
      ult:   { name: 'Rengoku Oni Giri', icon: 'assets/icons/sk_conqueror.png', desc: 'Coup ultime démoniaque d\'Enma avec onde de choc massive.' },
    },
  },
  luffy_g2: {
    id: 'luffy_g2',
    name: 'Monkey D. Luffy (Gear 2)',
    shortName: 'Luffy (Gear 2)',
    title: 'Vapeur Supersonique',
    rarity: 'SR',
    role: 'ATTAQUANT / VITESSE',
    element: 'VAPEUR (GEAR SECOND)',
    spriteType: 'luffy',
    alwaysGear2: true,
    tint: '#fb7185',
    portrait: 'assets/portraits/luffy.png',
    avatar: 'assets/portraits/luffy_avatar.png',
    accent: '#fb7185',
    baseStats: { hp: 2080, atk: 390, def: 128, crit: 30, spd: 1.24 },
    growth:    { hp: 98,   atk: 23,  def: 6 },
    bounty: '500 000 000',
    skills: {
      basic: { name: 'Jet Gatling', icon: 'assets/icons/act_attack.png', desc: 'Rafale ultra-rapide de coups de poing supersoniques.' },
      s1:    { name: 'Jet Pistol', icon: 'assets/icons/act_skill1.png', cd: 3.8, desc: 'Frappe éclair perforante à très courte recharge.' },
      s2:    { name: 'Jet Bazooka', icon: 'assets/icons/act_skill2.png', cd: 6.8, desc: 'Double paume propulsant et étourdissant la vague.' },
      ult:   { name: 'Red Hawk Overdrive', icon: 'assets/icons/act_ult.png', desc: 'Déchaîne la pleine puissance du Gear Second en zone.' },
    },
  },
};

export const RELICS = [
  { id: 'strawhat',  name: 'Chapeau de Paille',     rarity: 'SSR', icon: 'assets/icons/rel_strawhat.png',  bonus: { hp: 850, atk: 120, crit: 6 }, desc: '+850 PV, +120 ATK, +6% CRIT. Symbole du futur Roi des Pirates.' },
  { id: 'bandana',   name: 'Bandeau Noir de Zoro',  rarity: 'SSR', icon: 'assets/icons/rel_bandana.png',   bonus: { atk: 185, crit: 12 },         desc: '+185 ATK, +12% CRIT. Déchaîne la concentration du sabreur.' },
  { id: 'logpose',   name: 'Log Pose Doré',         rarity: 'SR',  icon: 'assets/icons/rel_logpose.png',   bonus: { hp: 480, def: 65, crit: 5 },  desc: '+480 PV, +65 DEF, +5% CRIT. Guide vers les trésors de Grand Line.' },
  { id: 'goggles',   name: 'Lunettes de Sniper',    rarity: 'SR',  icon: 'assets/icons/rel_goggles.png',   bonus: { atk: 115, crit: 10 },         desc: '+115 ATK, +10% CRIT. Précision absolue sur les points faibles.' },
  { id: 'sanji_pan', name: 'Festin du Cuistot',     rarity: 'SR',  icon: 'assets/icons/rel_sanji_pan.png', bonus: { hp: 620, atk: 85, def: 45 },  desc: '+620 PV, +85 ATK, +45 DEF. Soigne légèrement après chaque vague.' },
  { id: 'medkit',    name: 'Trousse de Bord',       rarity: 'SR',  icon: 'assets/icons/rel_medkit.png',    bonus: { hp: 920, def: 80 },           desc: '+920 PV, +80 DEF. Régénération renforcée en combat.' },
  { id: 'cola',      name: 'Bouteille de Cola',     rarity: 'R',   icon: 'assets/icons/rel_cola.png',      bonus: { atk: 90, def: 35 },           desc: '+90 ATK, +35 DEF. Charge d\'Ultime +15% plus rapide.' },
  { id: 'book',      name: 'Livre d\'Ohara',        rarity: 'R',   icon: 'assets/icons/rel_book.png',      bonus: { hp: 380, atk: 75, crit: 4 },  desc: '+380 PV, +75 ATK, +4% CRIT. Augmente l\'EXP gagnée en run.' },
  { id: 'violin',    name: 'Violon des Mers',       rarity: 'R',   icon: 'assets/icons/rel_violin.png',    bonus: { atk: 80, crit: 8 },           desc: '+80 ATK, +8% CRIT. Booste la vitesse de déplacement.' },
];

export const BANNERS = [
  {
    id: 'strawhat_event',
    name: 'ÉVÉNEMENT : ÉQUIPAGE DU CHAPEAU DE PAILLE',
    subtitle: 'Taux augmenté : Roronoa Zoro (Wano) & Luffy Gear 2',
    featuredId: 'zoro_wano',
    bannerColor: 'linear-gradient(135deg,#78350f,#b45309,#451a03)',
    ssrPool: ['zoro_wano', 'luffy', 'zoro'],
    srPool: ['luffy_g2'],
    rPool: ['luffy_g2', 'luffy', 'zoro'],
  },
  {
    id: 'standard',
    name: 'RECRUTEMENT STANDARD : GRAND LINE',
    subtitle: 'Monkey D. Luffy & Roronoa Zoro (Éveil & Fragments)',
    featuredId: 'luffy',
    bannerColor: 'linear-gradient(135deg,#0f172a,#1e40af,#0c4a6e)',
    ssrPool: ['luffy', 'zoro', 'zoro_wano'],
    srPool: ['luffy_g2'],
    rPool: ['luffy_g2', 'zoro', 'luffy'],
  },
];

export const BLESSINGS = [
  {
    id: 'haki_armement',
    rarity: 'ÉPIQUE',
    tierClass: 'epic',
    name: 'HAKI DE L\'ARMEMENT AVANCÉ',
    tag: 'COMBAT · IMPACT',
    icon: 'assets/icons/sk_armament.png',
    desc: '+25% Dégâts d\'Attaque. Les attaques normales créent des ondes de choc qui étourdissent les ennemis pendant 1.5s.',
    effect: { atkMult: 0.25, shockwaveStun: 1.5 },
    featured: true,
  },
  {
    id: 'volonte_chapeau',
    rarity: 'LÉGENDAIRE',
    tierClass: 'legendary',
    name: 'VOLONTÉ DU CHAPEAU DE PAILLE',
    tag: 'SURVIE · SPÉCIAL',
    icon: 'assets/icons/rel_strawhat.png',
    desc: 'RÉSURRECTION UNIQUE : Récupère 50% HP à la mort. +30% de réduction de dégâts pendant 10s après la résurrection.',
    effect: { revive: true, reviveDR: 0.30 },
    featured: true,
  },
  {
    id: 'santoryu_coupevent',
    rarity: 'RARE',
    tierClass: 'rare',
    name: 'SANTORYU : COUPE-VENT',
    tag: 'VITESSE · TRANCHANT',
    icon: 'assets/icons/sk_santoryu.png',
    desc: '+15% Vitesse d\'attaque. Chaque coup critique génère une lame de vent infligeant 40% de dégâts de zone.',
    effect: { atkSpd: 0.15, critWindBlade: 0.40 },
    featured: true,
  },
  {
    id: 'poing_de_feu',
    rarity: 'ÉPIQUE',
    tierClass: 'epic',
    name: 'POING DE FEU : RED HAWK',
    tag: 'FEU · BRÛLURE',
    icon: 'assets/icons/perk_firefist.png',
    desc: '+20% Dégâts de compétences. Toutes vos attaques enflamment les ennemis (brûlure pendant 3s).',
    effect: { skillMult: 0.20, burnDps: 0.35 },
  },
  {
    id: 'eclair_dechaine',
    rarity: 'ÉPIQUE',
    tierClass: 'epic',
    name: 'ÉCLAIR DÉCHAÎNÉ',
    tag: 'FOUDRE · CHAÎNE',
    icon: 'assets/icons/perk_lightning.png',
    desc: 'Chaque 3e coup libère un éclair en chaîne frappant jusqu\'à 3 ennemis proches pour 65% d\'ATK.',
    effect: { chainLightning: 0.65 },
  },
  {
    id: 'sang_combattant',
    rarity: 'RARE',
    tierClass: 'rare',
    name: 'SANG DU COMBATTANT',
    tag: 'SOIN · VOL DE VIE',
    icon: 'assets/icons/perk_lifesteal.png',
    desc: 'Vol de vie +6% sur toutes les attaques et +150 PV restaurés par vague terminée.',
    effect: { lifesteal: 0.06, waveHeal: 150 },
  },
  {
    id: 'peau_endurcie',
    rarity: 'RARE',
    tierClass: 'rare',
    name: 'PEAU ENDURCIE : TEKKAI',
    tag: 'BOUCLIER · DÉFENSE',
    icon: 'assets/icons/perk_shield.png',
    desc: 'Gagne un bouclier de +25% PV Max au début de chaque vague et +20% Défense.',
    effect: { shieldPct: 0.25, defMult: 0.20 },
  },
  {
    id: 'reduction_cd',
    rarity: 'RARE',
    tierClass: 'rare',
    name: 'HAKI DE L\'OBSERVATION',
    tag: 'TEMPO · COOLDOWN',
    icon: 'assets/icons/perk_cooldown.png',
    desc: '-25% temps de recharge des compétences et +15% vitesse de déplacement.',
    effect: { cdr: 0.25, moveSpd: 0.15 },
  },
  {
    id: 'haki_conquerant',
    rarity: 'LÉGENDAIRE',
    tierClass: 'legendary',
    name: 'HAKI DES ROIS SUPRÊME',
    tag: 'CRIT · ULTIME',
    icon: 'assets/icons/sk_conqueror.png',
    desc: '+18% Taux de Critique, +45% Dégâts Critiques et charge d\'Ultime +35% plus rapide.',
    effect: { critAdd: 18, critDmg: 0.45, ultCharge: 0.35 },
  },
  {
    id: 'bonus_berrys',
    rarity: 'RARE',
    tierClass: 'rare',
    name: 'TRÉSOR DE GRAND LINE',
    tag: 'BUTIN · BERRYS',
    icon: 'assets/icons/perk_berry.png',
    desc: '+60% Berrys collectés durant la run et aimant à butin étendu.',
    effect: { berryMult: 0.60, lootMagnet: 120 },
  },
];

// World size is 2688 x 1512 (enlarged 2.625x isometric battlefields!)
// walkPolys and obstacles use normalized 0..100 percentages matching the actual floor/bridges/walls of each map.
export const STAGES = [
  {
    id: 'marineford',
    chapter: 'CHAPITRE 5',
    name: 'FORT DE MARINEFORD',
    shortName: 'Marineford',
    mapImg: 'assets/maps/marineford.png',
    cost: 10,
    recommendedPower: 45000,
    waves: 5,
    stageNum: '14 / 20',
    ambient: 'embers',
    enemyStyle: 'marine',
    bossName: 'COMMANDANT DE LA MARINE',
    bossSpriteKey: 'marine_swordsman',
    bossAura: '#ef4444',
    rewardBerrys: 12500,
    rewardGems: 180,
    spawn: [47, 53],
    walkPolys: [
      // Central Stone Fortress Plaza (strictly clear of the inner water canal)
      [[31,48], [42,41], [48,46], [53,51], [65,60], [60,68], [49,66], [37,58]],
      // Central Grand Stairs
      [[48,47], [53,41], [57,44], [52,51]],
      // Upper Marine Courtyard (in front of MARINE gate, strictly clear of moat dropoff)
      [[49,36], [56,30], [72,41], [67,46], [54,41]],
      // Upper-Right Stone Terrace
      [[69,38], [80,34], [84,39], [74,46]],
      // Wooden Arch Bridge
      [[38,29], [46,24], [49,28], [41,34]],
      // Upper-Left Dock Courtyard
      [[21,36], [32,27], [41,33], [30,42]],
      // Right Rampart Stairs
      [[74,44], [81,43], [84,54], [77,56]],
      // Lower-Right Dirt Path & Bridge
      [[65,68], [80,55], [87,60], [73,74], [62,73]],
      // Lower-Center Stairs to Dirt Path
      [[62,62], [68,61], [70,68], [65,71]],
      // Main Front Iron Gate Passage
      [[32,57], [38,61], [34,66], [29,62]],
      // Harbor Stone Quay (strictly inside pier, clear of water/boats)
      [[22,63], [31,59], [43,73], [35,80]],
    ],
    obstacles: [
      { x: 42.5, y: 49.5, r: 2.3 }, // Sandbag bunker NW
      { x: 51.5, y: 57.5, r: 2.4 }, // Sandbag bunker SE
    ],
    desc: 'Infiltrez la forteresse de la Marine entre docks, ponts et remparts glacés.',
  },
  {
    id: 'sabaody',
    chapter: 'CHAPITRE 6',
    name: 'ARCHIPEL DE SABAODY',
    shortName: 'Sabaody',
    mapImg: 'assets/maps/sabaody.png',
    cost: 10,
    recommendedPower: 65000,
    waves: 5,
    stageNum: '8 / 20',
    ambient: 'bubbles',
    enemyStyle: 'sabaody',
    bossName: 'CAPITAINE FUSILIER ÉLITE',
    bossSpriteKey: 'marine_rifleman',
    bossAura: '#f59e0b',
    rewardBerrys: 16800,
    rewardGems: 240,
    spawn: [44, 52],
    walkPolys: [
      // Center Tavern Wooden Deck & Courtyard
      [[30,49], [44,41], [63,51], [61,60], [42,62], [29,54]],
      // North Stairs to Fairground
      [[48,38], [56,27], [60,30], [52,41]],
      // North Fairground Plaza
      [[52,20], [66,15], [73,23], [60,29]],
      // East Suspension Bridge
      [[60,48], [72,39], [76,43], [65,52]],
      // Upper-Right Mangrove Clearing
      [[69,29], [86,28], [91,37], [76,43], [69,36]],
      // Lower East Bridge
      [[59,60], [72,66], [69,71], [57,64]],
      // South-East Mangrove Clearing
      [[68,69], [85,62], [93,68], [76,80], [66,76]],
      // East Connecting Stairs
      [[82,45], [87,44], [89,55], [83,56]],
      // East-Mid Landing
      [[82,55], [92,57], [90,65], [81,63]],
      // Root Ramp down to SW Boardwalk
      [[31,60], [38,59], [35,74], [26,74]],
      // SW Boardwalk
      [[14,75], [37,72], [40,82], [17,85]],
      // South Wooden Boardwalk Bridge
      [[38,81], [70,79], [69,87], [40,87]],
    ],
    obstacles: [
      { x: 41.5, y: 41.5, r: 4.8 }, // Main Tavern Building
      { x: 55.5, y: 45.0, r: 3.4 }, // Side Cottage
      { x: 48.5, y: 55.5, r: 1.7 }, // Bubble Machine
    ],
    desc: 'Traversez les racines de mangroves, pontons et ponts suspendus sous les bulles.',
  },
  {
    id: 'wano',
    chapter: 'CHAPITRE 7',
    name: 'FORTERESSE DE WANO KUNI',
    shortName: 'Wano Kuni',
    mapImg: 'assets/maps/wano.png',
    cost: 10,
    recommendedPower: 82000,
    waves: 5,
    stageNum: '18 / 20',
    ambient: 'sakura',
    enemyStyle: 'wano',
    bossName: 'CAPITAINE PIRATE LÉGENDAIRE',
    bossSpriteKey: 'pirate_swordsman',
    bossAura: '#a855f7',
    rewardBerrys: 24000,
    rewardGems: 320,
    spawn: [50, 56],
    walkPolys: [
      // Lower Village Road (clear of roofs)
      [[13,86], [26,76], [36,86], [22,93]],
      // 3 Red Wooden Bridges across River
      [[13,62], [20,58], [22,62], [16,66]],
      [[25,74], [33,70], [36,74], [28,79]],
      [[37,86], [44,82], [47,86], [40,91]],
      // Riverbank Lower Road
      [[17,64], [38,56], [56,74], [47,85], [32,74]],
      // Central Grand Processional Road (through both Red Torii Gates)
      [[35,62], [68,36], [73,41], [41,68]],
      // Middle-Left Training Courtyard
      [[24,45], [46,29], [56,37], [37,55], [27,50]],
      // Left Stairs down to Riverbank
      [[25,51], [31,48], [33,53], [28,57]],
      // Middle-Right Courtyard (inside wooden palisades)
      [[49,61], [64,51], [82,58], [66,72], [53,65]],
      // Upper Pagoda Grand Stone Plaza
      [[59,29], [77,17], [88,28], [74,39]],
      // Upper-Left Garden Path
      [[55,22], [69,15], [73,20], [60,27]],
    ],
    obstacles: [
      { x: 74.5, y: 21.5, r: 2.1 }, // Brazier N
      { x: 84.5, y: 29.0, r: 2.1 }, // Brazier E
      { x: 74.5, y: 37.5, r: 2.1 }, // Brazier S
      { x: 46.0, y: 44.0, r: 3.1 }, // Hay & Wooden Wall Barrier
    ],
    desc: 'Franchissez les ponts rouges et les portes torii sous une pluie de sakura.',
  },
];

export const SHOP_ITEMS = [
  { id: 'meat_pack',   name: 'Festin de Viande (+50 Endurance)', icon: 'assets/icons/meat_feast.png',   currency: 'gems',   price: 120,  type: 'stamina', amount: 50,    desc: 'Restaure 50 points d\'endurance pour relancer l\'aventure.' },
  { id: 'berry_chest', name: 'Coffre de Berrys (+50 000)',       icon: 'assets/icons/berry_chest.png',  currency: 'gems',   price: 200,  type: 'berrys',  amount: 50000, desc: 'Un coffre rempli de Berrys pour améliorer votre équipage.' },
  { id: 'gomu_fruit',  name: 'Fruit Gomu Gomu (+5 Parchemins)',  icon: 'assets/icons/fruit_gomu.png',   currency: 'berrys', price: 15000, type: 'xp_scroll', amount: 5,   desc: 'Accorde 5 Parchemins d\'Entraînement Pirate.' },
  { id: 'mera_fruit',  name: 'Fruit Mera Mera (+300 Gemmes)',    icon: 'assets/icons/fruit_mera.png',   currency: 'berrys', price: 45000, type: 'gems',    amount: 300,   desc: 'Échangez votre trésor contre 300 Gemmes Arc-en-ciel.' },
  { id: 'gacha_chest', name: 'Coffre Légendaire (Relique)',      icon: 'assets/icons/chest_legend.png', currency: 'gems',   price: 450,  type: 'relic_box', amount: 1,   desc: 'Débloque une relique pirate aléatoire pour votre équipage.' },
];
