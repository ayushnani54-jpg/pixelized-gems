const crypto = require('crypto');
const {
  signToken,
  verifyToken,
  parseCookies,
} = require('./_lib/crypto');
const {
  ensureDbBranch,
  readEncryptedFile,
  updateEncryptedFile,
  writeEncryptedFile,
  promoFilePath,
} = require('./_lib/github-db');
const { GAMES_CONFIG } = require('./_lib/games-config');

const CONTROL_COOKIE = 'pg_cr_session';
// SHA-256 of the canonical 8-digit Control Room security code
const DEFAULT_CODE_HASH =
  '84d16ab510b6c37fb7322b941e6a71bd40ea534bb5363c6148277411b8c4e5d7';

const ADMIN_PROMOS_PATH = 'db/admin-promos.json';
const MYSTERY_BOXES_PATH = 'db/mystery-boxes.json';

function sha256Hex(val) {
  return crypto.createHash('sha256').update(String(val)).digest('hex');
}

function isValidSecurityCode(rawInput) {
  if (typeof rawInput !== 'string') return false;
  const normalized = rawInput.trim().toUpperCase();
  if (normalized.length !== 8) return false;

  const expectedHash = process.env.CONTROL_ROOM_CODE
    ? sha256Hex(process.env.CONTROL_ROOM_CODE.trim().toUpperCase())
    : process.env.CONTROL_ROOM_CODE_HASH || DEFAULT_CODE_HASH;

  const actualBuf = Buffer.from(sha256Hex(normalized), 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function setControlCookie(req, res, token) {
  const isSecure = Boolean(process.env.VERCEL || req.headers?.['x-forwarded-proto'] === 'https');
  const parts = [
    `${CONTROL_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${60 * 60 * 12}`,
  ];
  if (isSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearControlCookie(req, res) {
  const isSecure = Boolean(process.env.VERCEL || req.headers?.['x-forwarded-proto'] === 'https');
  const parts = [
    `${CONTROL_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isAuthorized(req) {
  const headerCode = req.headers?.['x-aeros-control-code'];
  if (typeof headerCode === 'string' && isValidSecurityCode(headerCode)) {
    return true;
  }
  const cookies = parseCookies(req);
  const session = verifyToken(cookies[CONTROL_COOKIE]);
  return Boolean(session && session.kind === 'control_room');
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

async function listDbPaths() {
  const token = process.env.GITHUB_TOKEN;
  const branch = process.env.GITHUB_DB_BRANCH || 'db';
  let owner = process.env.GITHUB_OWNER || process.env.VERCEL_GIT_REPO_OWNER || '';
  let repo = process.env.GITHUB_REPO || process.env.VERCEL_GIT_REPO_SLUG || '';
  if (repo.includes('/')) {
    const [o, r] = repo.split('/');
    owner = owner || o;
    repo = r;
  }
  if (!token || !owner || !repo) return { users: [], promos: [] };

  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'Pixelized-Gems-Control-Room',
      },
    }
  );
  if (!res.ok) return { users: [], promos: [] };
  const json = await res.json();
  const tree = Array.isArray(json.tree) ? json.tree : [];
  return {
    users: tree
      .filter((t) => t.type === 'blob' && t.path.startsWith('db/users/') && t.path.endsWith('.json'))
      .map((t) => t.path),
    promos: tree
      .filter((t) => t.type === 'blob' && t.path.startsWith('db/promos/') && t.path.endsWith('.json'))
      .map((t) => t.path),
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      if (body.action === 'verify') {
        if (!isValidSecurityCode(body.code)) {
          return res.status(401).json({ error: 'Invalid 8-digit Control Room security code.' });
        }
        const token = signToken({ kind: 'control_room' }, 60 * 60 * 12);
        setControlCookie(req, res, token);
        return res.status(200).json({ ok: true });
      }

      if (body.action === 'logout') {
        clearControlCookie(req, res);
        return res.status(200).json({ ok: true });
      }
    }

    if (!isAuthorized(req)) {
      return res.status(401).json({ error: 'Control Room authorization required.' });
    }

    await ensureDbBranch();

    if (req.method === 'GET') {
      const [paths, adminPromosRec, boxesRec] = await Promise.all([
        listDbPaths(),
        readEncryptedFile(ADMIN_PROMOS_PATH),
        readEncryptedFile(MYSTERY_BOXES_PATH),
      ]);

      const userRecords = await Promise.all(
        paths.users.slice(0, 100).map((p) => readEncryptedFile(p).catch(() => null))
      );
      const users = userRecords
        .filter((r) => r && r.data)
        .map((r) => ({
          username: r.data.username,
          diamonds: Number(r.data.diamonds || 0),
          totalEarned: Number(r.data.totalEarned || 0),
          gamesCompleted: Number(r.data.gamesCompleted || 0),
          createdAt: r.data.createdAt,
        }));

      const adminPromos = Array.isArray(adminPromosRec?.data) ? adminPromosRec.data : [];
      const individualPromos = await Promise.all(
        paths.promos.slice(0, 100).map((p) => readEncryptedFile(p).catch(() => null))
      );

      const seenCodes = new Set(adminPromos.map((p) => p.code));
      const mergedPromos = [...adminPromos];
      for (const rec of individualPromos) {
        if (!rec?.data?.code || seenCodes.has(rec.data.code)) continue;
        seenCodes.add(rec.data.code);
        mergedPromos.push({
          code: rec.data.code,
          gameId: rec.data.source || 'all',
          rewardType: 'aeros',
          diamondsAmount: Number(rec.data.diamondsAmount || 0),
          aerosAmount: Number(rec.data.aerosAmount || 0),
          maxUses: Number(rec.data.maxUses || 1),
          usedCount: rec.data.redeemed ? 1 : Number(rec.data.usedCount || 0),
          active: rec.data.active !== false,
          expiresAt: rec.data.expiresAt || null,
          createdAt: rec.data.awardedAt || rec.data.createdAt || new Date().toISOString(),
          username: rec.data.username,
          redeemed: Boolean(rec.data.redeemed),
        });
      }

      const mysteryBoxes = Array.isArray(boxesRec?.data) ? boxesRec.data : [];

      return res.status(200).json({
        ok: true,
        userCount: paths.users.length,
        users,
        games: Object.entries(GAMES_CONFIG).map(([id, cfg]) => ({
          id,
          title: cfg.title,
          minDiamonds: cfg.minDiamonds,
          maxDiamonds: cfg.maxDiamonds,
        })),
        promos: mergedPromos,
        mysteryBoxes,
      });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const body = await readJsonBody(req);

    if (body.action === 'create-promo') {
      const code = String(body.code || '').trim().toUpperCase();
      if (!/^[A-Z0-9_-]{4,64}$/.test(code)) {
        return res.status(400).json({ error: 'Invalid promo code format.' });
      }
      const expirationDays = Math.max(1, Math.trunc(Number(body.expirationDays || 3)));
      const maxUses = Math.max(1, Math.trunc(Number(body.maxUses || 50)));
      const now = Date.now();
      const promo = {
        code,
        gameId: String(body.gameId || 'all'),
        rewardType: ['diamonds', 'aeros', 'both'].includes(body.rewardType)
          ? body.rewardType
          : 'diamonds',
        diamondsAmount: Math.max(0, Math.trunc(Number(body.diamondsAmount || 0))),
        aerosAmount: Math.max(0, Math.trunc(Number(body.aerosAmount || 0))),
        maxUses,
        usedCount: 0,
        active: true,
        expiresAt: new Date(now + expirationDays * 24 * 60 * 60 * 1000).toISOString(),
        createdAt: new Date(now).toISOString(),
        createdBy: String(body.createdBy || 'government'),
        note: String(body.note || ''),
      };

      await updateEncryptedFile(
        ADMIN_PROMOS_PATH,
        (existing) => {
          const list = Array.isArray(existing) ? existing : [];
          return [promo, ...list.filter((p) => p.code !== code)];
        },
        `Control Room: create promo ${code}`
      );

      await writeEncryptedFile(
        promoFilePath(code),
        promo,
        undefined,
        `Control Room: register promo ${code}`
      ).catch(() => undefined);

      return res.status(201).json({ ok: true, promo });
    }

    if (body.action === 'toggle-promo') {
      const code = String(body.code || '').trim().toUpperCase();
      const active = Boolean(body.active);
      await updateEncryptedFile(
        ADMIN_PROMOS_PATH,
        (existing) => {
          const list = Array.isArray(existing) ? existing : [];
          return list.map((p) => (p.code === code ? { ...p, active } : p));
        },
        `Control Room: ${active ? 'activate' : 'pause'} promo ${code}`
      );
      return res.status(200).json({ ok: true });
    }

    if (body.action === 'upsert-mystery-box') {
      const id =
        String(body.id || '').trim() ||
        `box-${Date.now().toString(36)}`;
      const box = {
        id,
        name: String(body.name || 'Mystery Box').trim(),
        tier: String(body.tier || 'Standard').trim(),
        diamondCost: Math.max(1, Math.trunc(Number(body.diamondCost || 25))),
        minDiamonds: Math.max(0, Math.trunc(Number(body.minDiamonds || 0))),
        maxDiamonds: Math.max(0, Math.trunc(Number(body.maxDiamonds || 0))),
        minAeros: Math.max(0, Math.trunc(Number(body.minAeros || 0))),
        maxAeros: Math.max(0, Math.trunc(Number(body.maxAeros || 0))),
        active: Boolean(body.active),
        updatedAt: new Date().toISOString(),
      };

      await updateEncryptedFile(
        MYSTERY_BOXES_PATH,
        (existing) => {
          const list = Array.isArray(existing) ? existing : [];
          return [box, ...list.filter((b) => b.id !== id)];
        },
        `Control Room: save mystery box ${box.name}`
      );
      return res.status(200).json({ ok: true, box });
    }

    return res.status(400).json({ error: 'Unknown control room action.' });
  } catch (err) {
    console.error('Control Room API error:', err);
    return res.status(500).json({
      error: err.message || 'Control Room server error.',
    });
  }
};
