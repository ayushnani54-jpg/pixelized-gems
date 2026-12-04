/**
 * Authoritative server-side diamond reward & promo drop config per game/site.
 * Never trust reward amounts from the client.
 */
const GAMES_CONFIG = {
  'dungeon-of-pokemon': {
    title: 'Dungeon of Pokémon',
    minDiamonds: 3,
    maxDiamonds: 6,
    cooldownMs: 30 * 1000,
    minPlayMs: 6 * 1000,
    promoChance: 0.08,
  },
  chaoss: {
    title: 'CHAOSS',
    minDiamonds: 2,
    maxDiamonds: 5,
    cooldownMs: 25 * 1000,
    minPlayMs: 5 * 1000,
    promoChance: 0.07,
  },
  'winter-2026-goodwills': {
    title: 'Winter 2026 · Christmas & New Year 2027',
    minDiamonds: 1,
    maxDiamonds: 3,
    cooldownMs: 45 * 1000,
    minPlayMs: 4 * 1000,
    promoChance: 0.05,
  },
};

function getGameConfig(gameId) {
  if (typeof gameId !== 'string') return null;
  return GAMES_CONFIG[gameId] || null;
}

module.exports = {
  GAMES_CONFIG,
  getGameConfig,
};
