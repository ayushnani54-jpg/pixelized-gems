/**
 * Pixelized Gems — Account, Black Box Welcome Modal & Profile UI
 */
(async function initAccountUI() {
  const sdk = window.GemsSDK;
  if (!sdk) return;

  const DISMISS_KEY = 'pg_vault_dismissed_v1';

  const navAuthSlot = document.getElementById('nav-auth-slot');
  const vaultModal = document.getElementById('vault-modal');
  const profileModal = document.getElementById('profile-modal');

  const authForm = document.getElementById('auth-form');
  const authUsername = document.getElementById('auth-username');
  const authPassword = document.getElementById('auth-password');
  const authSubmit = document.getElementById('auth-submit');
  const authError = document.getElementById('auth-error');
  const authNote = document.getElementById('auth-password-note');
  const authTabs = Array.from(document.querySelectorAll('.auth-tab[data-auth-mode]'));

  let authMode = 'signup';
  let currentUser = null;

  function setAuthMode(mode) {
    authMode = mode;
    authTabs.forEach((tab) => {
      const active = tab.dataset.authMode === mode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if (authSubmit) {
      authSubmit.textContent = mode === 'signup' ? 'Create Account' : 'Log In';
    }
    if (authNote) {
      authNote.hidden = mode !== 'signup';
    }
    if (authPassword) {
      authPassword.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
    }
    if (authError) {
      authError.hidden = true;
      authError.textContent = '';
    }
  }

  function openVaultModal(mode = 'signup') {
    if (!vaultModal) return;
    setAuthMode(mode);
    vaultModal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (authUsername) authUsername.focus();
  }

  function closeVaultModal(rememberDismiss = false) {
    if (!vaultModal) return;
    vaultModal.hidden = true;
    document.body.style.overflow = '';
    if (rememberDismiss) {
      try {
        localStorage.setItem(DISMISS_KEY, '1');
      } catch {
        // ignore storage errors
      }
    }
  }

  function renderProfileModal(user) {
    if (!user) return;
    const nameEl = document.getElementById('profile-username-title');
    const diamondsEl = document.getElementById('profile-diamonds-val');
    const gamesEl = document.getElementById('profile-games-val');
    const promoListEl = document.getElementById('profile-promo-list');

    if (nameEl) nameEl.textContent = `@${user.username}`;
    if (diamondsEl) {
      diamondsEl.innerHTML = `${sdk.diamondSvg(22)} <span>${user.diamonds || 0}</span>`;
    }
    if (gamesEl) {
      gamesEl.textContent = String(user.gamesCompleted || 0);
    }
    if (promoListEl) {
      promoListEl.innerHTML = '';
      const promos = Array.isArray(user.promoCodes) ? user.promoCodes : [];
      if (promos.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'promo-empty';
        empty.textContent =
          'No mysterious Aeros Pay codes uncovered yet. Keep playing games and exploring sites — rare drops appear at random.';
        promoListEl.appendChild(empty);
      } else {
        promos.forEach((item) => {
          const row = document.createElement('div');
          row.className = 'promo-item';

          const codeEl = document.createElement('span');
          codeEl.className = 'promo-code-text';
          codeEl.textContent = item.code;

          const copyBtn = document.createElement('button');
          copyBtn.type = 'button';
          copyBtn.className = 'promo-copy-btn';
          copyBtn.textContent = 'Copy';
          copyBtn.addEventListener('click', () => {
            if (navigator.clipboard) {
              navigator.clipboard.writeText(item.code);
              copyBtn.textContent = 'Copied!';
              setTimeout(() => {
                copyBtn.textContent = 'Copy';
              }, 1600);
            }
          });

          row.appendChild(codeEl);
          row.appendChild(copyBtn);
          promoListEl.appendChild(row);
        });
      }
    }
  }

  function openProfileModal() {
    if (!profileModal || !currentUser) return;
    renderProfileModal(currentUser);
    profileModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeProfileModal() {
    if (!profileModal) return;
    profileModal.hidden = true;
    document.body.style.overflow = '';
  }

  function renderNavbarAuth(user) {
    currentUser = user;
    if (!navAuthSlot) return;
    navAuthSlot.innerHTML = '';

    if (user) {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'profile-pill-btn';
      pill.setAttribute('aria-label', 'Open your Pixelized Gems profile');
      pill.innerHTML = `${sdk.diamondSvg(16)} <span class="profile-diamond-count">${user.diamonds || 0}</span> <span class="profile-username">@${escapeHtml(user.username)}</span>`;
      pill.addEventListener('click', openProfileModal);
      navAuthSlot.appendChild(pill);
    } else {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vault-trigger-btn';
      btn.innerHTML = `${sdk.diamondSvg(15)} <span>Sign In</span>`;
      btn.addEventListener('click', () => openVaultModal('signup'));
      navAuthSlot.appendChild(btn);
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  authTabs.forEach((tab) => {
    tab.addEventListener('click', () => setAuthMode(tab.dataset.authMode));
  });

  if (vaultModal) {
    vaultModal.querySelectorAll('[data-vault-close]').forEach((el) => {
      el.addEventListener('click', () => closeVaultModal(true));
    });
  }
  if (profileModal) {
    profileModal.querySelectorAll('[data-profile-close]').forEach((el) => {
      el.addEventListener('click', closeProfileModal);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (vaultModal && !vaultModal.hidden) closeVaultModal(true);
      if (profileModal && !profileModal.hidden) closeProfileModal();
    }
  });

  if (authForm) {
    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (authError) {
        authError.hidden = true;
        authError.textContent = '';
      }
      const username = (authUsername?.value || '').trim();
      const password = authPassword?.value || '';

      if (authSubmit) {
        authSubmit.disabled = true;
        authSubmit.textContent = authMode === 'signup' ? 'Creating...' : 'Signing in...';
      }

      try {
        const result =
          authMode === 'signup'
            ? await sdk.signup(username, password)
            : await sdk.login(username, password);
        renderNavbarAuth(result.user);
        closeVaultModal(true);
        sdk.showToast(
          `<div style="display:flex;align-items:center;gap:10px;">
            ${sdk.diamondSvg(22)}
            <div><strong>Welcome, @${escapeHtml(result.user.username)}!</strong><div style="font-size:0.8rem;color:#cbd5e1;">Play games &amp; sites to collect Blue Diamonds.</div></div>
          </div>`
        );
      } catch (err) {
        if (authError) {
          authError.textContent = err.message || 'Authentication failed.';
          authError.hidden = false;
        }
      } finally {
        if (authSubmit) {
          authSubmit.disabled = false;
          authSubmit.textContent = authMode === 'signup' ? 'Create Account' : 'Log In';
        }
      }
    });
  }

  const logoutBtn = document.getElementById('profile-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await sdk.logout();
      renderNavbarAuth(null);
      closeProfileModal();
    });
  }

  const session = await sdk.getSession();
  renderNavbarAuth(session.authenticated ? session.user : null);

  if (!session.authenticated) {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      dismissed = false;
    }
    if (!dismissed) {
      setTimeout(() => openVaultModal('signup'), 650);
    }
  }
})();
