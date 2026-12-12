// True 2.5D Isometric Tilemap Engine & 3 Handcrafted One Piece Arenas
// Seamless 30-variant HD Floor Tiles (IMG_7111) + Modular Walls, Gates & Props (IMG_7107, IMG_7110)

export const TILE_W = 148;
export const TILE_H = 85; // Exact 1.74:1 axonometric diamond ratio matching IMG_7111 seamless tiles!
export const GRID_SIZE = 20;
export const WORLD_W = 3360;
export const WORLD_H = 2120;
export const ORIGIN_X = 1680;
export const ORIGIN_Y = 230;

export function isoToWorld(c, r) {
  return {
    x: ORIGIN_X + (c - r) * (TILE_W / 2),
    y: ORIGIN_Y + (c + r) * (TILE_H / 2),
  };
}

export function worldToIso(x, y) {
  const dx = (x - ORIGIN_X) / (TILE_W / 2);
  const dy = (y - ORIGIN_Y) / (TILE_H / 2);
  return {
    c: (dx + dy) / 2,
    r: (dy - dx) / 2,
  };
}

// Deterministic hash for organic tile variation (zero flickering, natural look!)
function tileHash(c, r) {
  return Math.abs((c * 73856093) ^ (r * 19349663)) % 100;
}

export const ENV_SPRITE_LIST = [
  // 30 Seamless HD Floor Tiles (IMG_7111)
  'f_grass_1', 'f_grass_flowers', 'f_grass_path', 'f_dirt_grass', 'f_moss_earth',
  'f_sand_ripples', 'f_sand_shore', 'f_sand_grass', 'f_sand_planks', 'f_sand_dunes',
  'f_wood_light', 'f_wood_dark', 'f_wood_pier', 'f_wood_rings', 'f_wood_herringbone',
  'f_marine_marble', 'f_marine_anchor', 'f_marine_mosaic', 'f_marine_flagstone', 'f_marine_courtyard',
  'f_cobble_town', 'f_cobble_mosaic', 'f_brick_red', 'f_cobble_moss', 'f_stone_blocks',
  'f_ruins_carved', 'f_ruins_moss', 'f_rock_dark', 'f_rock_cracked', 'f_rock_cliff',
  // Special Shoreline/Dock accents from IMG_7107
  'tile_water_pier', 'tile_dock_rope',
  // Walls, Railings, Gates & Pillars
  'wall_wood_l', 'wall_wood_win_r', 'wall_wood_door_l', 'wall_wood_corner',
  'wall_marine_torch_r', 'wall_marine_l', 'wall_marine_anchor_l', 'wall_marine_corner',
  'wall_stone_l', 'wall_stone_r', 'rail_wood_l', 'rail_wood_r', 'wall_town_r', 'wall_town_l',
  'rail_rope', 'rail_iron_corner',
  'gate_marine', 'gate_saloon', 'arch_wood', 'door_stone', 'arch_stone', 'door_ship',
  'pillar_marine', 'pillar_stone', 'pillar_wood', 'pillar_fort', 'corner_marine', 'corner_stone', 'bollard_rope',
  // Props & Decorations
  'chest_wood', 'chest_gold_open', 'chest_iron', 'chest_pirate',
  'barrel_single', 'barrel_stack', 'barrel_keg', 'barrel_tnt',
  'crate_single', 'crate_stack', 'crate_oranges', 'crate_fish',
  'sacks', 'sandbags', 'cargo_pile', 'crate_meat',
  'cannon', 'cannonballs_rack', 'cannonballs_pile', 'anchor_1', 'anchor_2',
  'helm_wheel', 'lifebuoy', 'rope_coil', 'sword_barrel', 'weapon_rack', 'telescope',
  'flag_strawhat', 'flag_marine', 'wanted_board', 'wanted_post', 'sign_grandline', 'sign_port', 'street_lamp',
  'stall_red', 'stall_blue', 'table_rect', 'table_round', 'map_table', 'den_den_crate', 'hat_barrel',
  'palm_1', 'palm_2', 'fern', 'plant_1', 'plant_2', 'cactus', 'rock_1', 'rock_2',
];

function createEmptyGrid() {
  return Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => ({ tile: null, solid: true }))
  );
}

function fillRectFn(grid, c0, r0, c1, r1, tileFn, solid = false) {
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) {
        const tile = typeof tileFn === 'function' ? tileFn(c, r) : tileFn;
        grid[r][c] = { tile, solid };
      }
    }
  }
}

function addProp(list, grid, c, r, sprite, opts = {}) {
  const pos = isoToWorld(c, r);
  const blockTile = opts.blockTile ?? false;
  if (blockTile && r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) {
    grid[r][c].solid = true;
  }
  list.push({
    c, r,
    x: pos.x + (opts.ox || 0),
    y: pos.y + (opts.oy || 0),
    sprite,
    scale: opts.scale || 1.0,
    solid: opts.solid ?? (!blockTile && (opts.radius || 0) > 0),
    radius: opts.radius || 0,
    oyDraw: opts.oyDraw || 14,
    zBias: opts.zBias || 0,
    destructible: !!opts.destructible,
    explosive: !!opts.explosive,
    hp: opts.destructible ? (opts.explosive ? 2 : 3) : 999,
    maxHp: opts.destructible ? (opts.explosive ? 2 : 3) : 999,
    hitFlash: 0,
  });
}

// =========================================================================
// MAP 1: FORT DE MARINEFORD (Seamless Marine Marble, Flagstones & Piers)
// =========================================================================
function buildMarineford() {
  const grid = createEmptyGrid();
  const structures = [];
  const destructibles = [];

  // Main Fortress Courtyard: Heavy Marine Flagstones & Courtyard Paving
  fillRectFn(grid, 2, 2, 15, 15, (c, r) => {
    const h = tileHash(c, r);
    if (c === 2 || r === 2 || c === 15 || r === 15) return 'f_marine_courtyard';
    return h < 36 ? 'f_marine_courtyard' : 'f_marine_flagstone';
  }, false);

  // Ceremonial White Marble Cross-Avenues with Royal Navy Mosaic Borders
  fillRectFn(grid, 7, 3, 10, 14, (c, r) => {
    if (c === 7 || c === 10) return (r % 2 === 0) ? 'f_marine_mosaic' : 'f_marine_marble';
    return 'f_marine_marble';
  }, false);
  fillRectFn(grid, 3, 7, 14, 10, (c, r) => {
    if (r === 7 || r === 10) return (c % 2 === 0) ? 'f_marine_mosaic' : 'f_marine_marble';
    return 'f_marine_marble';
  }, false);

  // Grand Marine Plaza Centerpiece (Royal Navy Mosaic Ring + Carved Anchor Emblems!)
  fillRectFn(grid, 6, 6, 11, 11, (c, r) => {
    const border = c === 6 || c === 11 || r === 6 || r === 11;
    if (border) return 'f_marine_mosaic';
    if ((c === 8 || c === 9) && (r === 8 || r === 9)) return 'f_marine_anchor';
    return 'f_marine_marble';
  }, false);

  // Naval Wooden Harbor Piers on South & East (Weathered Timber, Iron Rings & Stilts)
  fillRectFn(grid, 7, 16, 10, 17, (c, r) => (c === 7 || c === 10) ? 'f_wood_rings' : 'f_wood_dark', false);
  fillRectFn(grid, 7, 18, 10, 18, 'f_wood_pier', false);
  fillRectFn(grid, 16, 7, 17, 10, (c, r) => (r === 7 || r === 10) ? 'f_wood_rings' : 'f_wood_dark', false);
  fillRectFn(grid, 18, 7, 18, 10, 'f_wood_pier', false);

  // Decorative Water Jetties
  grid[16][6] = { tile: 'tile_water_pier', solid: true };
  grid[16][11] = { tile: 'tile_water_pier', solid: true };
  grid[6][16] = { tile: 'tile_water_pier', solid: true };
  grid[11][16] = { tile: 'tile_water_pier', solid: true };

  // Modular Marine Fortress Walls
  addProp(structures, grid, 2, 2, 'wall_marine_corner', { blockTile: true, scale: 0.94, oyDraw: 26 });
  for (let c = 3; c <= 14; c++) {
    addProp(structures, grid, c, 2, 'wall_marine_torch_r', { blockTile: true, scale: 0.94, oyDraw: 26 });
  }
  addProp(structures, grid, 15, 2, 'wall_marine_corner', { blockTile: true, scale: 0.94, oyDraw: 26 });

  for (let r = 3; r <= 14; r++) {
    if (r === 8) {
      addProp(structures, grid, 2, r, 'gate_marine', { blockTile: true, scale: 0.96, oyDraw: 30 });
    } else if (r === 7 || r === 9) {
      addProp(structures, grid, 2, r, 'wall_marine_anchor_l', { blockTile: true, scale: 0.94, oyDraw: 26 });
    } else {
      addProp(structures, grid, 2, r, 'wall_marine_l', { blockTile: true, scale: 0.94, oyDraw: 26 });
    }
  }
  addProp(structures, grid, 2, 15, 'corner_marine', { blockTile: true, scale: 0.96, oyDraw: 20 });
  addProp(structures, grid, 15, 15, 'corner_marine', { blockTile: true, scale: 0.96, oyDraw: 20 });

  // Harbor Railings (pier entrances stay open!)
  for (let c = 3; c <= 6; c++) addProp(structures, grid, c, 15, 'rail_wood_r', { blockTile: true, scale: 0.88, oyDraw: 18 });
  for (let c = 11; c <= 14; c++) addProp(structures, grid, c, 15, 'rail_wood_r', { blockTile: true, scale: 0.88, oyDraw: 18 });
  for (let r = 3; r <= 6; r++) addProp(structures, grid, 15, r, 'rail_wood_l', { blockTile: true, scale: 0.88, oyDraw: 18 });
  for (let r = 11; r <= 14; r++) addProp(structures, grid, 15, r, 'rail_wood_l', { blockTile: true, scale: 0.88, oyDraw: 18 });

  // Banners, Street Lamps, Cannons, Sandbags & Supplies
  addProp(structures, grid, 3, 6, 'flag_marine', { scale: 0.95, solid: true, radius: 22, oyDraw: 14 });
  addProp(structures, grid, 3, 10, 'flag_marine', { scale: 0.95, solid: true, radius: 22, oyDraw: 14 });
  addProp(structures, grid, 6, 3, 'flag_marine', { scale: 0.95, solid: true, radius: 22, oyDraw: 14 });
  addProp(structures, grid, 11, 3, 'flag_marine', { scale: 0.95, solid: true, radius: 22, oyDraw: 14 });
  addProp(structures, grid, 6, 14, 'street_lamp', { scale: 0.92, solid: true, radius: 20, oyDraw: 14 });
  addProp(structures, grid, 11, 14, 'street_lamp', { scale: 0.92, solid: true, radius: 20, oyDraw: 14 });

  addProp(structures, grid, 5, 13, 'cannon', { scale: 1.05, solid: true, radius: 36, oyDraw: 16 });
  addProp(structures, grid, 4, 13, 'cannonballs_rack', { scale: 0.9, solid: true, radius: 28, oyDraw: 14 });
  addProp(structures, grid, 13, 5, 'cannon', { scale: 1.05, solid: true, radius: 36, oyDraw: 16 });
  addProp(structures, grid, 13, 4, 'cannonballs_rack', { scale: 0.9, solid: true, radius: 28, oyDraw: 14 });
  addProp(structures, grid, 13, 13, 'cannon', { scale: 1.05, solid: true, radius: 36, oyDraw: 16 });

  addProp(structures, grid, 6, 6, 'sandbags', { scale: 1.05, solid: true, radius: 34, oyDraw: 16 });
  addProp(structures, grid, 11, 11, 'sandbags', { scale: 1.05, solid: true, radius: 34, oyDraw: 16 });
  addProp(structures, grid, 6, 11, 'pillar_marine', { scale: 0.92, solid: true, radius: 28, oyDraw: 18 });
  addProp(structures, grid, 11, 6, 'pillar_marine', { scale: 0.92, solid: true, radius: 28, oyDraw: 18 });

  addProp(structures, grid, 4, 4, 'weapon_rack', { scale: 0.95, solid: true, radius: 30, oyDraw: 14 });
  addProp(structures, grid, 5, 4, 'sword_barrel', { scale: 0.92, solid: true, radius: 24, oyDraw: 14 });
  addProp(structures, grid, 8, 3, 'wanted_board', { scale: 1.0, solid: true, radius: 32, oyDraw: 14 });
  addProp(structures, grid, 14, 12, 'crate_stack', { scale: 0.98, solid: true, radius: 34, oyDraw: 16 });
  addProp(structures, grid, 4, 11, 'chest_iron', { scale: 0.9, solid: true, radius: 28, oyDraw: 14 });
  addProp(structures, grid, 7, 17, 'anchor_1', { scale: 0.9, solid: true, radius: 26, oyDraw: 14 });
  addProp(structures, grid, 10, 17, 'lifebuoy', { scale: 0.8, solid: false, oyDraw: 12 });
  addProp(structures, grid, 17, 7, 'bollard_rope', { scale: 0.82, solid: true, radius: 26, oyDraw: 14 });

  const destList = [
    [5, 8, 'barrel_tnt', true], [12, 8, 'barrel_tnt', true], [8, 12, 'barrel_tnt', true],
    [8, 5, 'barrel_single', false], [10, 5, 'crate_single', false], [5, 10, 'crate_single', false],
    [12, 10, 'barrel_single', false], [9, 16, 'crate_meat', false], [16, 9, 'barrel_single', false], [4, 6, 'crate_single', false],
  ];
  for (const [c, r, sp, exp] of destList) {
    addProp(destructibles, grid, c, r, sp, {
      scale: exp ? 0.95 : 0.92, solid: true, radius: 24, oyDraw: 14, destructible: true, explosive: exp,
    });
  }

  return {
    oceanColors: ['#0d3b66', '#155b8a', '#0a2947'],
    grid,
    structures,
    destructibles,
    spawn: isoToWorld(8.5, 8.5),
  };
}

// =========================================================================
// MAP 2: ARCHIPEL DE SABAODY (Wildflower Grass, Foam Beach & Herringbone Deck)
// =========================================================================
function buildSabaody() {
  const grid = createEmptyGrid();
  const structures = [];
  const destructibles = [];

  // Lush Organic Tropical Island Grass (Wildflowers, Paths & Earth Blend!)
  fillRectFn(grid, 3, 3, 14, 13, (c, r) => {
    const h = tileHash(c, r);
    if (h < 30) return 'f_grass_flowers';
    if (h < 46) return 'f_grass_path';
    if (h < 56) return 'f_dirt_grass';
    return 'f_grass_1';
  }, false);

  // Seamless Grass-to-Sand Coastal Transition
  fillRectFn(grid, 3, 14, 14, 14, 'f_sand_grass', false);
  fillRectFn(grid, 15, 3, 15, 14, 'f_sand_grass', false);

  // Golden Sunny Beachfront with Ocean Foam, Seashells, Driftwood & Sand Dunes!
  fillRectFn(grid, 3, 15, 15, 15, (c, r) => {
    const h = tileHash(c, r);
    if (h < 45) return 'f_sand_shore';
    if (h < 70) return 'f_sand_ripples';
    return h < 85 ? 'f_sand_planks' : 'f_sand_dunes';
  }, false);
  fillRectFn(grid, 16, 4, 16, 15, (c, r) => {
    const h = tileHash(c, r);
    if (h < 42) return 'f_sand_shore';
    if (h < 72) return 'f_sand_dunes';
    return 'f_sand_ripples';
  }, false);

  // Colorful Coastal Town Cobblestone Market Square
  fillRectFn(grid, 6, 5, 12, 12, (c, r) => {
    const h = tileHash(c, r);
    return h < 55 ? 'f_cobble_mosaic' : 'f_cobble_town';
  }, false);

  // Inlaid Herringbone Tavern & Quarterdeck Center Plaza!
  fillRectFn(grid, 7, 7, 11, 10, (c, r) => {
    const edge = c === 7 || c === 11 || r === 7 || r === 10;
    return edge ? 'f_wood_light' : 'f_wood_herringbone';
  }, false);

  // Wooden Boardwalks & Stilted Piers over Turquoise Lagoon
  fillRectFn(grid, 8, 16, 10, 17, (c, r) => (c === 8 || c === 10) ? 'f_wood_rings' : 'f_wood_light', false);
  fillRectFn(grid, 8, 18, 10, 18, 'f_wood_pier', false);
  fillRectFn(grid, 17, 8, 18, 10, (c, r) => c === 18 ? 'f_wood_pier' : 'f_wood_light', false);
  grid[16][7] = { tile: 'tile_water_pier', solid: true };
  grid[16][11] = { tile: 'tile_water_pier', solid: true };

  // Mediterranean Pirate Town Walls
  for (let c = 4; c <= 13; c++) {
    if (c === 8 || c === 9) continue;
    addProp(structures, grid, c, 3, 'wall_town_r', { blockTile: true, scale: 0.94, oyDraw: 26 });
  }
  for (let r = 4; r <= 12; r++) {
    if (r === 8) addProp(structures, grid, 3, r, 'gate_saloon', { blockTile: true, scale: 0.92, oyDraw: 26 });
    else addProp(structures, grid, 3, r, 'wall_town_l', { blockTile: true, scale: 0.94, oyDraw: 26 });
  }
  addProp(structures, grid, 8, 3, 'arch_wood', { blockTile: false, scale: 0.96, oyDraw: 26 });

  // Market Stalls, Tables, Straw Hat Flag & Details
  addProp(structures, grid, 6, 5, 'stall_red', { blockTile: true, scale: 1.05, oyDraw: 22 });
  addProp(structures, grid, 11, 5, 'stall_blue', { blockTile: true, scale: 1.05, oyDraw: 22 });
  addProp(structures, grid, 6, 11, 'table_rect', { scale: 0.96, solid: true, radius: 34, oyDraw: 16 });
  addProp(structures, grid, 12, 11, 'table_round', { scale: 0.96, solid: true, radius: 32, oyDraw: 16 });
  addProp(structures, grid, 9, 5, 'wanted_board', { scale: 1.0, solid: true, radius: 32, oyDraw: 16 });
  addProp(structures, grid, 11, 13, 'sign_grandline', { scale: 0.95, solid: true, radius: 22, oyDraw: 14 });
  addProp(structures, grid, 7, 14, 'sign_port', { scale: 0.95, solid: true, radius: 22, oyDraw: 14 });

  addProp(structures, grid, 5, 7, 'flag_strawhat', { scale: 1.05, solid: true, radius: 24, oyDraw: 14 });
  addProp(structures, grid, 13, 6, 'chest_gold_open', { scale: 0.95, solid: true, radius: 30, oyDraw: 14 });
  addProp(structures, grid, 12, 7, 'den_den_crate', { scale: 0.92, solid: true, radius: 22, oyDraw: 14 });
  addProp(structures, grid, 7, 6, 'hat_barrel', { scale: 0.92, solid: true, radius: 22, oyDraw: 14 });
  addProp(structures, grid, 9, 17, 'helm_wheel', { scale: 0.88, solid: true, radius: 24, oyDraw: 14 });
  addProp(structures, grid, 17, 9, 'telescope', { scale: 0.9, solid: true, radius: 22, oyDraw: 14 });

  const palms = [[4, 4, 'palm_1'], [14, 4, 'palm_2'], [4, 13, 'palm_2'], [14, 13, 'palm_1'], [15, 6, 'palm_1'], [5, 15, 'palm_2']];
  for (const [c, r, sp] of palms) {
    addProp(structures, grid, c, r, sp, { scale: 1.15, solid: true, radius: 28, oyDraw: 16 });
  }
  addProp(structures, grid, 4, 10, 'fern', { scale: 0.85, solid: false, oyDraw: 12 });
  addProp(structures, grid, 14, 10, 'fern', { scale: 0.85, solid: false, oyDraw: 12 });
  addProp(structures, grid, 15, 14, 'rock_1', { scale: 1.0, solid: true, radius: 32, oyDraw: 16 });
  addProp(structures, grid, 4, 15, 'rock_2', { scale: 1.0, solid: true, radius: 32, oyDraw: 16 });
  addProp(structures, grid, 14, 15, 'anchor_2', { scale: 0.9, solid: true, radius: 26, oyDraw: 14 });

  const destList = [
    [8, 7, 'barrel_tnt', true], [11, 9, 'barrel_tnt', true],
    [7, 10, 'crate_oranges', false], [10, 12, 'crate_fish', false], [13, 9, 'crate_oranges', false],
    [5, 9, 'barrel_single', false], [10, 6, 'crate_meat', false], [8, 13, 'barrel_keg', false], [13, 12, 'sacks', false],
  ];
  for (const [c, r, sp, exp] of destList) {
    addProp(destructibles, grid, c, r, sp, {
      scale: 0.94, solid: true, radius: 24, oyDraw: 14, destructible: true, explosive: exp,
    });
  }

  return {
    oceanColors: ['#0e7490', '#22b8cf', '#085069'],
    grid,
    structures,
    destructibles,
    spawn: isoToWorld(9, 9),
  };
}

// =========================================================================
// MAP 3: CITADELLE DE WANO (Ancient Ruins, Red Brick, Basalt Canal & Bridges)
// =========================================================================
function buildWano() {
  const grid = createEmptyGrid();
  const structures = [];
  const destructibles = [];

  // Upper Citadel Courtyard: Ancient Flagstones, Mossy Ruins & Carved Poneglyph Center!
  fillRectFn(grid, 2, 2, 16, 8, (c, r) => {
    if (r === 8) return 'f_rock_dark'; // Basalt canal retaining edge
    const h = tileHash(c, r);
    if (h < 35) return 'f_ruins_moss';
    if (h < 68) return 'f_stone_blocks';
    return 'f_rock_cracked';
  }, false);
  fillRectFn(grid, 6, 4, 12, 7, (c, r) => {
    if (c >= 8 && c <= 10 && r >= 4 && r <= 6) return 'f_ruins_carved';
    return 'f_brick_red';
  }, false);

  // Lower Outer Bastion Courtyard: Red Brick Ceremonial Square + Cracked Sandstone & Mossy Cobble!
  fillRectFn(grid, 2, 11, 16, 17, (c, r) => {
    if (r === 11) return 'f_rock_dark'; // Basalt canal retaining edge
    const h = tileHash(c, r);
    if (h < 36) return 'f_cobble_moss';
    if (h < 72) return 'f_rock_cracked';
    return 'f_stone_blocks';
  }, false);
  fillRectFn(grid, 6, 12, 12, 15, (c, r) => {
    if (c === 9 && (r === 13 || r === 14)) return 'f_ruins_carved';
    return 'f_brick_red';
  }, false);

  // Twin Fortified Wooden Bridges spanning the Water Canal (r = 9..10)
  fillRectFn(grid, 5, 9, 6, 10, (c, r) => (r === 9 ? 'f_wood_rings' : 'f_wood_dark'), false);
  fillRectFn(grid, 12, 9, 13, 10, (c, r) => (r === 9 ? 'f_wood_rings' : 'f_wood_dark'), false);

  // Stone Bridge Pillars
  addProp(structures, grid, 5, 8, 'pillar_stone', { scale: 0.95, solid: true, radius: 24, oyDraw: 16 });
  addProp(structures, grid, 7, 8, 'pillar_stone', { scale: 0.95, solid: true, radius: 24, oyDraw: 16 });
  addProp(structures, grid, 11, 8, 'pillar_stone', { scale: 0.95, solid: true, radius: 24, oyDraw: 16 });
  addProp(structures, grid, 14, 8, 'pillar_stone', { scale: 0.95, solid: true, radius: 24, oyDraw: 16 });

  // Citadel Walls & Parapets
  addProp(structures, grid, 2, 2, 'corner_stone', { blockTile: true, scale: 0.96, oyDraw: 20 });
  for (let c = 3; c <= 15; c++) {
    const sp = (c >= 7 && c <= 11) ? 'wall_wood_win_r' : 'wall_stone_r';
    addProp(structures, grid, c, 2, sp, { blockTile: true, scale: 0.94, oyDraw: 26 });
  }
  addProp(structures, grid, 16, 2, 'pillar_fort', { blockTile: true, scale: 0.96, oyDraw: 22 });

  for (let r = 3; r <= 7; r++) {
    const sp = (r === 5) ? 'arch_stone' : 'wall_stone_l';
    addProp(structures, grid, 2, r, sp, { blockTile: true, scale: 0.94, oyDraw: 26 });
  }
  for (let r = 12; r <= 16; r++) {
    const sp = (r === 14) ? 'wall_wood_door_l' : 'wall_wood_l';
    addProp(structures, grid, 2, r, sp, { blockTile: true, scale: 0.94, oyDraw: 26 });
  }

  for (let c = 3; c <= 15; c++) {
    if (c === 9) continue;
    if (c % 3 === 0) addProp(structures, grid, c, 17, 'pillar_wood', { blockTile: true, scale: 0.92, oyDraw: 18 });
    else addProp(structures, grid, c, 17, 'rail_wood_r', { blockTile: true, scale: 0.88, oyDraw: 18 });
  }
  for (let r = 3; r <= 7; r++) addProp(structures, grid, 16, r, 'rail_wood_l', { blockTile: true, scale: 0.88, oyDraw: 18 });
  for (let r = 12; r <= 16; r++) addProp(structures, grid, 16, r, 'rail_wood_l', { blockTile: true, scale: 0.88, oyDraw: 18 });

  // Citadel Props
  addProp(structures, grid, 9, 4, 'map_table', { scale: 1.05, solid: true, radius: 38, oyDraw: 16 });
  addProp(structures, grid, 8, 3, 'chest_pirate', { scale: 0.94, solid: true, radius: 28, oyDraw: 14 });
  addProp(structures, grid, 10, 3, 'chest_gold_open', { scale: 0.94, solid: true, radius: 28, oyDraw: 14 });
  addProp(structures, grid, 4, 4, 'flag_strawhat', { scale: 1.05, solid: true, radius: 24, oyDraw: 14 });
  addProp(structures, grid, 14, 4, 'flag_strawhat', { scale: 1.05, solid: true, radius: 24, oyDraw: 14 });
  addProp(structures, grid, 4, 6, 'weapon_rack', { scale: 0.95, solid: true, radius: 28, oyDraw: 14 });
  addProp(structures, grid, 14, 6, 'sword_barrel', { scale: 0.95, solid: true, radius: 24, oyDraw: 14 });
  addProp(structures, grid, 9, 13, 'cannon', { scale: 1.05, solid: true, radius: 36, oyDraw: 16 });
  addProp(structures, grid, 9, 14, 'cannonballs_pile', { scale: 0.9, solid: true, radius: 24, oyDraw: 14 });
  addProp(structures, grid, 4, 12, 'street_lamp', { scale: 0.94, solid: true, radius: 20, oyDraw: 14 });
  addProp(structures, grid, 14, 12, 'street_lamp', { scale: 0.94, solid: true, radius: 20, oyDraw: 14 });
  addProp(structures, grid, 15, 15, 'rock_1', { scale: 1.0, solid: true, radius: 32, oyDraw: 16 });
  addProp(structures, grid, 3, 16, 'palm_2', { scale: 1.1, solid: true, radius: 26, oyDraw: 16 });
  addProp(structures, grid, 15, 3, 'palm_1', { scale: 1.1, solid: true, radius: 26, oyDraw: 16 });
  addProp(structures, grid, 14, 16, 'cactus', { scale: 0.95, solid: true, radius: 24, oyDraw: 14 });

  const destList = [
    [6, 7, 'barrel_tnt', true], [12, 7, 'barrel_tnt', true], [6, 12, 'barrel_tnt', true], [12, 12, 'barrel_tnt', true],
    [8, 6, 'barrel_stack', false], [10, 6, 'crate_single', false], [7, 15, 'crate_meat', false],
    [11, 15, 'barrel_single', false], [4, 14, 'cargo_pile', false], [14, 14, 'crate_single', false],
  ];
  for (const [c, r, sp, exp] of destList) {
    addProp(destructibles, grid, c, r, sp, {
      scale: 0.94, solid: true, radius: 24, oyDraw: 14, destructible: true, explosive: exp,
    });
  }

  return {
    oceanColors: ['#172554', '#1e3a5f', '#0f172a'],
    grid,
    structures,
    destructibles,
    spawn: isoToWorld(9, 13.8),
  };
}

export function buildStageMap(stageId) {
  if (stageId === 'sabaody') return buildSabaody();
  if (stageId === 'wano') return buildWano();
  return buildMarineford();
}

export function renderGroundToCanvas(mapData, envImages) {
  const off = document.createElement('canvas');
  off.width = WORLD_W;
  off.height = WORLD_H;
  const ctx = off.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Rich Grand Line Ocean Backdrop
  const [c1, c2, c3] = mapData.oceanColors;
  const grad = ctx.createRadialGradient(WORLD_W * 0.5, WORLD_H * 0.48, 120, WORLD_W * 0.5, WORLD_H * 0.5, WORLD_W * 0.55);
  grad.addColorStop(0, c2);
  grad.addColorStop(0.6, c1);
  grad.addColorStop(1, c3);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Subtle stylized ocean wave ripples
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.lineWidth = 2.5;
  for (let y = 60; y < WORLD_H; y += 68) {
    for (let x = ((y * 7) % 180); x < WORLD_W; x += 210) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 22, y - 6, x + 44, y);
      ctx.quadraticCurveTo(x + 66, y + 6, x + 88, y);
      ctx.stroke();
    }
  }

  // 2. Render Seamless Isometric Floor Tiles Back-to-Front (exact 148x85 diamond interlocking!)
  const { grid } = mapData;
  for (let sum = 0; sum <= (GRID_SIZE - 1) * 2; sum++) {
    for (let r = 0; r < GRID_SIZE; r++) {
      const c = sum - r;
      if (c < 0 || c >= GRID_SIZE) continue;
      const cell = grid[r][c];
      if (!cell || !cell.tile) continue;
      const img = envImages[cell.tile];
      if (!img) continue;
      const pos = isoToWorld(c, r);
      const dw = TILE_W + 3;
      const dh = dw * (img.height / img.width);
      ctx.drawImage(img, pos.x - dw / 2, pos.y - TILE_H / 2 - 2, dw, dh);
    }
  }

  return off;
}
