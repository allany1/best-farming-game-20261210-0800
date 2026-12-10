// Sunpatch Farm — the crop catalogue: every crop the farm can grow, with its
// look, price and how many watered nights it needs to ripen. All art is drawn
// from these shapes at run time; no image files are used anywhere. The shop
// shelf is built from SHOP_ITEMS below: four seed rows, the field-row
// expansion, and hens for the yard.

export const CROPS = {
  wheat: {
    id: 'wheat', name: 'Wheat', short: 'WHT',
    seedPrice: 5, sellPrice: 12, nights: 2,
    blurb: 'Fast gold. Ripens in 2 watered nights.',
    sprout: '#7ed957', leaf: '#5da83c', ripe: '#e8b93b', ripeDark: '#c9931f',
  },
  tomato: {
    id: 'tomato', name: 'Tomato', short: 'TOM',
    seedPrice: 8, sellPrice: 20, nights: 3,
    blurb: 'Red and juicy. Ripens in 3 watered nights.',
    sprout: '#6fbf4a', leaf: '#3f8f2f', ripe: '#e23b2e', ripeDark: '#a91f16',
  },
  corn: {
    id: 'corn', name: 'Corn', short: 'CRN',
    seedPrice: 12, sellPrice: 30, nights: 4,
    blurb: 'Tall and golden. Ripens in 4 watered nights.',
    sprout: '#8ed35a', leaf: '#4c9a2e', ripe: '#f2c531', ripeDark: '#d89a12',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Pumpkin', short: 'PMK',
    seedPrice: 18, sellPrice: 45, nights: 5,
    blurb: 'Big and proud. Ripens in 5 watered nights.',
    sprout: '#7cc24e', leaf: '#3d7d2a', ripe: '#f07f13', ripeDark: '#b85a05',
  },
};

export const CROP_ORDER = ['wheat', 'tomato', 'corn', 'pumpkin'];

// One shop shelf row per crop, plus the farm's two upgrades.
export const SHOP_ITEMS = [
  { kind: 'seed', crop: 'wheat' },
  { kind: 'seed', crop: 'tomato' },
  { kind: 'seed', crop: 'corn' },
  { kind: 'seed', crop: 'pumpkin' },
  { kind: 'expand', id: 'expand', name: 'New field row', price: 150,
    blurb: 'Plough one extra row — 8 more plots. One time only.' },
  { kind: 'chicken', id: 'chicken', name: 'Hen', price: 40,
    blurb: 'A hen for the yard. Lays eggs you can sell.' },
];

export const EGG_SELL = 8;
export const GOAL_COINS = 500;
