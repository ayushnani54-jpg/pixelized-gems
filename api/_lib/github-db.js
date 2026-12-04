const { encryptJson, decryptJson } = require('./crypto');

const API_BASE = 'https://api.github.com';

function getRepoConfig() {
  const token = process.env.GITHUB_TOKEN;
  const branch = process.env.GITHUB_DB_BRANCH || 'db';
  let owner = process.env.GITHUB_OWNER || process.env.VERCEL_GIT_REPO_OWNER || '';
  let repo = process.env.GITHUB_REPO || process.env.VERCEL_GIT_REPO_SLUG || '';

  if (repo.includes('/')) {
    const [o, r] = repo.split('/');
    owner = owner || o;
    repo = r;
  }

  if (!token || !owner || !repo) {
    throw new Error(
      'Missing GitHub DB configuration. Set GITHUB_TOKEN, GITHUB_OWNER, and GITHUB_REPO in Vercel Environment Variables.'
    );
  }

  return { token, owner, repo, branch };
}

async function ghFetch(path, options = {}) {
  const { token } = getRepoConfig();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Pixelized-Gems-Server',
      ...(options.headers || {}),
    },
  });
  return res;
}

async function ensureDbBranch() {
  const { owner, repo, branch } = getRepoConfig();
  const refRes = await ghFetch(`/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`);
  if (refRes.ok) return;

  if (refRes.status !== 404) {
    const errText = await refRes.text();
    throw new Error(`GitHub branch check failed (${refRes.status}): ${errText}`);
  }

  const repoRes = await ghFetch(`/repos/${owner}/${repo}`);
  if (!repoRes.ok) {
    throw new Error(`Unable to inspect repository ${owner}/${repo} (${repoRes.status})`);
  }
  const repoInfo = await repoRes.json();
  const defaultBranch = repoInfo.default_branch || 'main';

  const baseRefRes = await ghFetch(
    `/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(defaultBranch)}`
  );
  if (!baseRefRes.ok) {
    throw new Error(`Unable to resolve base branch ${defaultBranch} (${baseRefRes.status})`);
  }
  const baseRef = await baseRefRes.json();

  const createRes = await ghFetch(`/repos/${owner}/${repo}/git/refs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ref: `refs/heads/${branch}`,
      sha: baseRef.object.sha,
    }),
  });

  if (!createRes.ok && createRes.status !== 422) {
    const errText = await createRes.text();
    throw new Error(`Failed to create '${branch}' branch (${createRes.status}): ${errText}`);
  }
}

async function readEncryptedFile(filePath) {
  const { owner, repo, branch } = getRepoConfig();
  const res = await ghFetch(
    `/repos/${owner}/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`
  );

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub read failed (${res.status}): ${errText}`);
  }

  const json = await res.json();
  const rawText = Buffer.from(json.content, 'base64').toString('utf8').trim();
  const data = decryptJson(rawText);
  return { data, sha: json.sha };
}

async function writeEncryptedFile(filePath, data, sha, commitMessage) {
  const { owner, repo, branch } = getRepoConfig();
  const encrypted = encryptJson(data);
  const contentB64 = Buffer.from(encrypted, 'utf8').toString('base64');

  const body = {
    message: `${commitMessage} [skip ci]`,
    content: contentB64,
    branch,
  };
  if (sha) body.sha = sha;

  const res = await ghFetch(`/repos/${owner}/${repo}/contents/${filePath}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (res.status === 409 || res.status === 422) {
    const err = new Error('GitHub write conflict');
    err.status = 409;
    throw err;
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub write failed (${res.status}): ${errText}`);
  }
  return res.json();
}

async function updateEncryptedFile(filePath, updaterFn, commitMessage, maxRetries = 3) {
  await ensureDbBranch();
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const existing = await readEncryptedFile(filePath);
    const nextData = await updaterFn(existing ? existing.data : null);
    try {
      await writeEncryptedFile(
        filePath,
        nextData,
        existing ? existing.sha : undefined,
        commitMessage
      );
      return nextData;
    } catch (err) {
      if (err.status === 409 && attempt < maxRetries - 1) {
        continue;
      }
      throw err;
    }
  }
  throw new Error('Exceeded max retries updating encrypted GitHub DB');
}

function userFilePath(usernameLower) {
  return `db/users/${usernameLower}.json`;
}

function promoFilePath(code) {
  return `db/promos/${code}.json`;
}

module.exports = {
  ensureDbBranch,
  readEncryptedFile,
  writeEncryptedFile,
  updateEncryptedFile,
  userFilePath,
  promoFilePath,
};
