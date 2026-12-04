const crypto = require('crypto');
const {
  SESSION_COOKIE,
  signToken,
  verifyToken,
  parseCookies,
  generatePromoCode,
} = require('./_lib/crypto');
const {
  updateEncryptedFile,
  writeEncryptedFile,
  userFilePath,
  promoFilePath,
} = require('./_lib/github-db');
const { getGameConfig } = require('./_lib/games-config');

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const cookies = parseCookies(req);
    const session = verifyToken(cookies[SESSION_COOKIE]);
    if (!session || !session.u) {
      return res.status(200).json({ guest: true, awarded: 0 });
    }

    const body = await readJsonBody(req);
    const action = body.action;
    const gameId = body.gameId;
    const gameCfg = getGameConfig(gameId);

    if (!gameCfg) {
      return res.status(400).json({ error: 'Unknown game or site ID.' });
    }

    if (action === 'start') {
      const playToken = signToken(
        {
          kind: 'play',
          u: session.u,
          g: gameId,
          startedAt: Date.now(),
          nonce: crypto.randomBytes(8).toString('hex'),
        },
        60 * 60 * 4 // 4 hours max session
      );
      return res.status(200).json({ ok: true, playToken });
    }

    if (action === 'complete') {
      const playClaims = verifyToken(body.playToken);
      if (
        !playClaims ||
        playClaims.kind !== 'play' ||
        playClaims.u !== session.u ||
        playClaims.g !== gameId
      ) {
        return res.status(400).json({ error: 'Invalid or expired play session.' });
      }

      const elapsed = Date.now() - Number(playClaims.startedAt || 0);
      if (elapsed < gameCfg.minPlayMs) {
        return res.status(429).json({
          error: 'Finish playing a little longer before claiming diamonds.',
          cooldown: true,
        });
      }

      const now = Date.now();
      let awarded = 0;
      let promoDrop = null;
      let cooldownBlocked = false;

      const updatedUser = await updateEncryptedFile(
        userFilePath(session.u),
        (user) => {
          if (!user) throw new Error('User record not found');
          const stats = user.stats || {};
          const gameStat = stats[gameId] || { plays: 0, diamonds: 0, lastClaimAt: 0 };

          if (now - Number(gameStat.lastClaimAt || 0) < gameCfg.cooldownMs) {
            cooldownBlocked = true;
            return user;
          }

          awarded = crypto.randomInt(gameCfg.minDiamonds, gameCfg.maxDiamonds + 1);
          const roll = crypto.randomInt(0, 10000) / 10000;
          if (roll < gameCfg.promoChance) {
            promoDrop = {
              code: generatePromoCode(),
              source: gameId,
              sourceTitle: gameCfg.title,
              awardedAt: new Date(now).toISOString(),
              redeemed: false,
            };
          }

          const nextStats = {
            ...stats,
            [gameId]: {
              plays: Number(gameStat.plays || 0) + 1,
              diamonds: Number(gameStat.diamonds || 0) + awarded,
              lastClaimAt: now,
            },
          };

          const nextPromos = Array.isArray(user.promoCodes) ? [...user.promoCodes] : [];
          if (promoDrop) nextPromos.unshift(promoDrop);

          return {
            ...user,
            diamonds: Number(user.diamonds || 0) + awarded,
            totalEarned: Number(user.totalEarned || 0) + awarded,
            gamesCompleted: Number(user.gamesCompleted || 0) + 1,
            stats: nextStats,
            promoCodes: nextPromos,
          };
        },
        `Reward ${session.u} (${gameId})`
      );

      if (cooldownBlocked) {
        return res.status(200).json({
          ok: true,
          awarded: 0,
          cooldown: true,
          diamonds: Number(updatedUser.diamonds || 0),
          message: 'Cooldown active — play again shortly for more diamonds!',
        });
      }

      if (promoDrop) {
        await writeEncryptedFile(
          promoFilePath(promoDrop.code),
          {
            ...promoDrop,
            username: updatedUser.username,
            usernameLower: session.u,
          },
          undefined,
          `Issue Aeros Pay promo ${promoDrop.code}`
        );
      }

      return res.status(200).json({
        ok: true,
        awarded,
        diamonds: Number(updatedUser.diamonds || 0),
        totalEarned: Number(updatedUser.totalEarned || 0),
        gamesCompleted: Number(updatedUser.gamesCompleted || 0),
        promoDrop,
      });
    }

    return res.status(400).json({ error: 'Unknown play action.' });
  } catch (err) {
    console.error('Play API error:', err);
    return res.status(500).json({
      error: err.message || 'Server error recording diamonds.',
    });
  }
};
