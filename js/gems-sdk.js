/**
 * Pixelized Gems — Client SDK
 * Handles session state, game start/complete diamond rewards, and pixelized reward toasts.
 */
window.GemsSDK = (function () {
  const playTokens = {};
  let toastContainer = null;

  function diamondSvg(size = 18) {
    return (
      `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" aria-hidden="true" style="display:inline-block;vertical-align:middle;shape-rendering:crispEdges">` +
      `<rect x="4" y="2" width="8" height="2" fill="#60a5fa"/>` +
      `<rect x="2" y="4" width="12" height="2" fill="#3b82f6"/>` +
      `<rect x="4" y="4" width="3" height="2" fill="#bfdbfe"/>` +
      `<rect x="2" y="6" width="12" height="2" fill="#2563eb"/>` +
      `<rect x="5" y="6" width="2" height="2" fill="#93c5fd"/>` +
      `<rect x="4" y="8" width="8" height="2" fill="#1d4ed8"/>` +
      `<rect x="6" y="10" width="4" height="2" fill="#1e40af"/>` +
      `<rect x="7" y="12" width="2" height="2" fill="#1e3a8a"/>` +
      `</svg>`
    );
  }

  function ensureToastContainer() {
    if (toastContainer && document.body.contains(toastContainer)) return toastContainer;
    toastContainer = document.createElement('div');
    toastContainer.id = 'pg-toast-stack';
    toastContainer.setAttribute(
      'style',
      'position:fixed;bottom:20px;right:20px;z-index:99999;display:flex;flex-direction:column;gap:10px;max-width:340px;pointer-events:none;font-family:Inter,system-ui,sans-serif;'
    );
    document.body.appendChild(toastContainer);
    return toastContainer;
  }

  function showToast(html, borderColor = 'rgba(59,130,246,0.55)', durationMs = 5200) {
    const stack = ensureToastContainer();
    const card = document.createElement('div');
    card.setAttribute(
      'style',
      `pointer-events:auto;background:rgba(15,23,42,0.96);color:#f8fafc;border:1px solid ${borderColor};border-radius:12px;padding:12px 14px;box-shadow:0 16px 40px rgba(0,0,0,0.5);font-size:0.9rem;line-height:1.4;backdrop-filter:blur(10px);transition:opacity 220ms ease,transform 220ms ease;`
    );
    card.innerHTML = html;
    stack.appendChild(card);

    setTimeout(() => {
      card.style.opacity = '0';
      card.style.transform = 'translateY(8px)';
      setTimeout(() => card.remove(), 240);
    }, durationMs);
  }

  async function apiJson(url, options = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function getSession() {
    try {
      return await apiJson('/api/auth', { method: 'GET' });
    } catch {
      return { authenticated: false, user: null };
    }
  }

  async function signup(username, password) {
    return apiJson('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'signup', username, password }),
    });
  }

  async function login(username, password) {
    return apiJson('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'login', username, password }),
    });
  }

  async function logout() {
    return apiJson('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'logout' }),
    });
  }

  async function startGame(gameId) {
    try {
      const data = await apiJson('/api/play', {
        method: 'POST',
        body: JSON.stringify({ action: 'start', gameId }),
      });
      if (data.playToken) {
        playTokens[gameId] = data.playToken;
      }
      return data;
    } catch {
      return null;
    }
  }

  async function completeGame(gameId) {
    const playToken = playTokens[gameId];
    if (!playToken) return null;

    try {
      const data = await apiJson('/api/play', {
        method: 'POST',
        body: JSON.stringify({ action: 'complete', gameId, playToken }),
      });
      delete playTokens[gameId];

      // Issue a fresh playToken so replaying in the same tab works seamlessly
      startGame(gameId);

      if (data.awarded > 0) {
        showToast(
          `<div style="display:flex;align-items:center;gap:10px;">
            ${diamondSvg(24)}
            <div>
              <div style="font-weight:700;color:#93c5fd;">+${data.awarded} Blue Diamond${data.awarded === 1 ? '' : 's'}!</div>
              <div style="font-size:0.8rem;color:#cbd5e1;">Vault balance: <strong>${data.diamonds}</strong></div>
            </div>
          </div>`
        );
      }

      if (data.promoDrop && data.promoDrop.code) {
        const code = data.promoDrop.code;
        showToast(
          `<div>
            <div style="font-weight:700;color:#fde047;margin-bottom:4px;">Mysterious Aeros Pay Drop!</div>
            <div style="font-size:0.82rem;color:#e2e8f0;margin-bottom:6px;">You uncovered a rare crossover code:</div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:rgba(2,6,23,0.7);padding:6px 10px;border-radius:8px;border:1px solid rgba(250,204,21,0.35);">
              <code style="font-family:monospace;font-weight:700;color:#fef08a;letter-spacing:0.04em;">${code}</code>
              <button type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText('${code}');this.textContent='Copied';" style="background:#eab308;color:#0f172a;border:none;border-radius:6px;padding:3px 8px;font-size:0.75rem;font-weight:700;cursor:pointer;">Copy</button>
            </div>
          </div>`,
          'rgba(250,204,21,0.6)',
          9500
        );
      }

      return data;
    } catch {
      return null;
    }
  }

  return {
    diamondSvg,
    showToast,
    getSession,
    signup,
    login,
    logout,
    startGame,
    completeGame,
  };
})();
