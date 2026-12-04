const {
  SESSION_COOKIE,
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  parseCookies,
  setSessionCookie,
  clearSessionCookie,
} = require('./_lib/crypto');
const {
  ensureDbBranch,
  readEncryptedFile,
  writeEncryptedFile,
  userFilePath,
} = require('./_lib/github-db');

function sanitizeUser(user) {
  return {
    username: user.username,
    diamonds: Number(user.diamonds || 0),
    totalEarned: Number(user.totalEarned || 0),
    gamesCompleted: Number(user.gamesCompleted || 0),
    promoCodes: Array.isArray(user.promoCodes) ? user.promoCodes : [],
    mysteryBoxes: Array.isArray(user.mysteryBoxes) ? user.mysteryBoxes : [],
    createdAt: user.createdAt,
  };
}

function validateUsername(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{3,20}$/.test(trimmed)) return null;
  return trimmed;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'GET') {
      const cookies = parseCookies(req);
      const session = verifyToken(cookies[SESSION_COOKIE]);
      if (!session || !session.u) {
        return res.status(200).json({ authenticated: false, user: null });
      }

      const record = await readEncryptedFile(userFilePath(session.u));
      if (!record) {
        clearSessionCookie(req, res);
        return res.status(200).json({ authenticated: false, user: null });
      }

      return res.status(200).json({
        authenticated: true,
        user: sanitizeUser(record.data),
      });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const body = await readJsonBody(req);
    const action = body.action;

    if (action === 'logout') {
      clearSessionCookie(req, res);
      return res.status(200).json({ ok: true });
    }

    const username = validateUsername(body.username);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username) {
      return res.status(400).json({
        error: 'Username must be 3–20 characters (letters, numbers, _ or -).',
      });
    }
    if (password.length < 4 || password.length > 100) {
      return res.status(400).json({
        error: 'Password must be between 4 and 100 characters.',
      });
    }

    const usernameLower = username.toLowerCase();
    const path = userFilePath(usernameLower);
    await ensureDbBranch();

    if (action === 'signup') {
      const existing = await readEncryptedFile(path);
      if (existing) {
        return res.status(409).json({
          error: 'That username is already taken. Try logging in instead.',
        });
      }

      const newUser = {
        username,
        usernameLower,
        passwordHash: hashPassword(password),
        diamonds: 0,
        totalEarned: 0,
        gamesCompleted: 0,
        stats: {},
        promoCodes: [],
        mysteryBoxes: [],
        unlockedGames: [],
        createdAt: new Date().toISOString(),
      };

      await writeEncryptedFile(path, newUser, undefined, `Create user ${usernameLower}`);
      const token = signToken({ u: usernameLower, name: username });
      setSessionCookie(req, res, token);

      return res.status(201).json({
        authenticated: true,
        user: sanitizeUser(newUser),
      });
    }

    if (action === 'login') {
      const existing = await readEncryptedFile(path);
      if (!existing || !verifyPassword(password, existing.data.passwordHash)) {
        return res.status(401).json({ error: 'Invalid username or password.' });
      }

      const token = signToken({ u: usernameLower, name: existing.data.username });
      setSessionCookie(req, res, token);

      return res.status(200).json({
        authenticated: true,
        user: sanitizeUser(existing.data),
      });
    }

    return res.status(400).json({ error: 'Unknown auth action.' });
  } catch (err) {
    console.error('Auth API error:', err);
    return res.status(500).json({
      error: err.message || 'Server error while accessing Pixelized Gems database.',
    });
  }
};
