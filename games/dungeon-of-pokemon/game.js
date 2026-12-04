/* ==========================================================================
   DUNGEON OF POKÉMON — 60 FPS Engine with 4 Unique Phase Maps,
   Smart Aggressive Telegraphed Enemy AI, and Finite Ammo + Drops System
   ========================================================================== */

(function () {
  "use strict";

  const CFG = window.GAME_CONFIG;
  const ASSETS = window.GAME_ASSETS.createAll();
  const SOUND = ASSETS.sound;
  const VW = CFG.VIRTUAL_WIDTH;
  const VH = CFG.VIRTUAL_HEIGHT;
  const FIXED_DT = 1 / 60;

  /* ------------------------------------------------------------------------
     DOM REFERENCES
     ------------------------------------------------------------------------ */
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const ui = {
    hudBar: document.getElementById("hud-bar"),
    hpHearts: document.getElementById("hp-hearts"),
    phaseBadge: document.getElementById("phase-badge"),
    bossHud: document.getElementById("boss-hud"),
    bossBarFill: document.getElementById("boss-bar-fill"),
    weaponPills: Array.from(document.querySelectorAll(".weapon-pill")),
    btnMute: document.getElementById("btn-mute"),
    btnPause: document.getElementById("btn-pause"),
    saveToast: document.getElementById("save-toast"),
    phaseBanner: document.getElementById("phase-banner"),
    phaseBannerSub: document.getElementById("phase-banner-sub"),
    phaseBannerTitle: document.getElementById("phase-banner-title"),
    titleOverlay: document.getElementById("title-overlay"),
    btnContinue: document.getElementById("btn-continue"),
    continueMeta: document.getElementById("continue-meta"),
    btnNewGame: document.getElementById("btn-new-game"),
    btnResetSave: document.getElementById("btn-reset-save"),
    resetConfirm: document.getElementById("reset-confirm"),
    btnResetYes: document.getElementById("btn-reset-yes"),
    btnResetNo: document.getElementById("btn-reset-no"),
    introOverlay: document.getElementById("intro-overlay"),
    letterModal: document.getElementById("letter-modal"),
    letterBody: document.getElementById("letter-body"),
    introSpeaker: document.getElementById("intro-speaker"),
    introText: document.getElementById("intro-text"),
    btnIntroNext: document.getElementById("btn-intro-next"),
    btnIntroSkip: document.getElementById("btn-intro-skip"),
    dialogueOverlay: document.getElementById("dialogue-overlay"),
    portraitCanvas: document.getElementById("portrait-canvas"),
    dialogueSpeaker: document.getElementById("dialogue-speaker"),
    dialogueText: document.getElementById("dialogue-text"),
    btnDialogueNext: document.getElementById("btn-dialogue-next"),
    pauseOverlay: document.getElementById("pause-overlay"),
    btnResume: document.getElementById("btn-resume"),
    btnRetryCheckpoint: document.getElementById("btn-retry-checkpoint"),
    btnToTitle: document.getElementById("btn-to-title"),
    gameoverOverlay: document.getElementById("gameover-overlay"),
    btnGameoverRetry: document.getElementById("btn-gameover-retry"),
    btnGameoverTitle: document.getElementById("btn-gameover-title"),
    endingOverlay: document.getElementById("ending-overlay"),
    endingStory: document.getElementById("ending-story"),
    btnEndingTitle: document.getElementById("btn-ending-title"),
    btnEndingReplay: document.getElementById("btn-ending-replay"),
    desktopHints: document.getElementById("desktop-hints"),
    touchControls: document.getElementById("touch-controls"),
    btnTouchTalk: document.getElementById("btn-touch-talk"),
    btnTouchWeapon: document.getElementById("btn-touch-weapon"),
    touchAimPad: document.getElementById("touch-aim-pad"),
    aimPadKnob: document.getElementById("aim-pad-knob")
  };

  /* ------------------------------------------------------------------------
     ZERO-GC POOLS (Projectiles, Particles, Supply Pickups)
     ------------------------------------------------------------------------ */
  const MAX_PROJ = 80;
  const MAX_PARTICLES = 160;
  const MAX_PICKUPS = 24;

  const projectiles = Array.from({ length: MAX_PROJ }, () => ({
    active: false, fromEnemy: false, kind: "arrow",
    x: 0, y: 0, vx: 0, vy: 0, g: 0, dmg: 0, fuse: 0, bounces: 0, r: 6, life: 0,
    owner: null, returning: false, age: 0
  }));
  const particles = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: "#fff"
  }));
  const pickups = Array.from({ length: MAX_PICKUPS }, () => ({
    active: false, kind: "arrow", x: 0, y: 0, vy: 0, amount: 6, life: 18
  }));

  function spawnParticle(x, y, vx, vy, life, size, color) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x; p.y = y; p.vx = vx; p.vy = vy;
        p.life = life; p.maxLife = life; p.size = size; p.color = color;
        return;
      }
    }
  }

  function spawnBurst(x, y, count, color, speed, size) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const sp = speed * (0.45 + Math.random() * 0.7);
      spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 40, 0.28 + Math.random() * 0.35, size || 3, color);
    }
  }

  function spawnProjectile(opts) {
    for (let i = 0; i < MAX_PROJ; i++) {
      const pr = projectiles[i];
      if (!pr.active) {
        pr.active = true;
        pr.fromEnemy = !!opts.fromEnemy;
        pr.kind = opts.kind;
        pr.x = opts.x; pr.y = opts.y;
        pr.vx = opts.vx; pr.vy = opts.vy;
        pr.g = opts.g || 0;
        pr.dmg = opts.dmg || 12;
        pr.fuse = opts.fuse || 0;
        pr.bounces = 0;
        pr.r = opts.r || 6;
        pr.life = opts.life || 3.5;
        pr.owner = opts.owner || null;
        pr.returning = false;
        pr.age = 0;
        return pr;
      }
    }
    return null;
  }

  function spawnPickup(kind, x, y, amount) {
    for (let i = 0; i < MAX_PICKUPS; i++) {
      const pk = pickups[i];
      if (!pk.active) {
        pk.active = true;
        pk.kind = kind;
        pk.x = x; pk.y = y; pk.vy = -180;
        pk.amount = amount;
        pk.life = 22;
        return pk;
      }
    }
    return null;
  }

  function clearPools() {
    for (let i = 0; i < MAX_PROJ; i++) projectiles[i].active = false;
    for (let i = 0; i < MAX_PARTICLES; i++) particles[i].active = false;
    for (let i = 0; i < MAX_PICKUPS; i++) pickups[i].active = false;
  }

  /* ------------------------------------------------------------------------
     GAME STATE
     ------------------------------------------------------------------------ */
  const state = {
    mode: "TITLE",
    time: 0,
    phaseIndex: 0,
    introIndex: 0,
    shakeTime: 0,
    shakeMag: 0,
    saveToastTimer: 0,
    bannerTimer: 0,
    emptyArrowTimer: 0,
    isTouchDevice: false,

    unlockedWeapons: ["bow"],
    currentWeapon: "bow",
    ammo: {
      bow: CFG.WEAPONS.bow.startAmmo,
      bomb: 0,
      flintlock: 0
    },
    storyFlags: {},
    completedPart1: false,

    phase: null,
    geo: null,
    chestOpened: false,
    npcs: [],
    enemies: [],
    boss: null,
    gardevoirFreed: false,
    rescueTimer: 0,
    nearNpc: null,

    dialogueQueue: [],
    dialogueIndex: 0,
    dialogueOnDone: null,

    player: {
      x: 86, y: 264, w: 28, h: 52,
      vx: 0, vy: 0, facing: 1,
      hp: CFG.DIFFICULTY.playerMaxHp,
      maxHp: CFG.DIFFICULTY.playerMaxHp,
      onGround: false, onLadder: false,
      coyote: 0, jumpBuf: 0,
      invuln: 0, cooldown: 0,
      animTimer: 0,
      safeX: 86, safeY: 264
    },

    aim: {
      active: false,
      source: "none",
      angle: -0.35,
      power: 0.72,
      keyChargeDir: 1
    }
  };

  const keys = { left: false, right: false, up: false, down: false, jump: false, aimKey: false };
  let jumpJustPressed = false;
  let interactJustPressed = false;

  /* ------------------------------------------------------------------------
     SAVE / LOAD SYSTEM (localStorage — includes ammo!)
     ------------------------------------------------------------------------ */
  function loadSaveData() {
    try {
      const raw = localStorage.getItem(CFG.SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.phaseIndex !== "number") return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function writeSaveData(showToast) {
    try {
      const payload = {
        version: 3,
        phaseIndex: state.phaseIndex,
        hp: Math.max(1, state.player.hp),
        maxHp: state.player.maxHp,
        unlockedWeapons: state.unlockedWeapons.slice(),
        currentWeapon: state.currentWeapon,
        ammo: Object.assign({}, state.ammo),
        storyFlags: Object.assign({}, state.storyFlags),
        completedPart1: !!state.completedPart1,
        savedAt: Date.now()
      };
      localStorage.setItem(CFG.SAVE_KEY, JSON.stringify(payload));
      if (showToast) {
        state.saveToastTimer = 1.6;
        ui.saveToast.classList.remove("hidden");
      }
    } catch (_) {}
  }

  function clearSaveData() {
    try { localStorage.removeItem(CFG.SAVE_KEY); } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     UI HELPERS (Live Ammo Counters on Weapon Pills!)
     ------------------------------------------------------------------------ */
  function renderHearts() {
    ui.hpHearts.innerHTML = "";
    for (let i = 0; i < state.player.maxHp; i++) {
      const filled = i < state.player.hp;
      const span = document.createElement("span");
      span.className = "heart-icon";
      span.innerHTML = `<svg viewBox="0 0 16 14" aria-hidden="true"><path d="M4 1h3v2h2V1h3v1h2v3h-1v2h-1v2h-2v2H9v2H7v-2H6V9H4V7H3V5H2V2h2z" fill="${filled ? "#ff4d5a" : "#2b3542"}" stroke="#121820" stroke-width="1"/></svg>`;
      ui.hpHearts.appendChild(span);
    }
  }

  function renderWeaponHud() {
    for (const pill of ui.weaponPills) {
      const wId = pill.dataset.weapon;
      const wCfg = CFG.WEAPONS[wId];
      const unlocked = state.unlockedWeapons.includes(wId);
      pill.classList.toggle("hidden", !unlocked);
      pill.classList.toggle("active", state.currentWeapon === wId);
      const count = state.ammo[wId] || 0;
      const keyNum = wId === "bow" ? "1" : wId === "bomb" ? "2" : "3";
      pill.innerHTML = `<span class="pill-key">${keyNum}</span><span>${wCfg.shortName} ${count}</span>`;
      pill.style.borderColor = count === 0 && unlocked ? "#ff4d5a" : "";
    }
    const cur = CFG.WEAPONS[state.currentWeapon];
    ui.btnTouchWeapon.textContent = cur ? `${cur.shortName} ${state.ammo[cur.id] || 0}` : "BOW";
  }

  function selectWeapon(id) {
    if (!state.unlockedWeapons.includes(id)) return;
    state.currentWeapon = id;
    renderWeaponHud();
  }

  function cycleWeapon() {
    const idx = state.unlockedWeapons.indexOf(state.currentWeapon);
    const next = state.unlockedWeapons[(idx + 1) % state.unlockedWeapons.length];
    selectWeapon(next);
  }

  function showPhaseBanner(sub, title) {
    ui.phaseBannerSub.textContent = sub;
    ui.phaseBannerTitle.textContent = title;
    ui.phaseBanner.classList.remove("hidden");
    state.bannerTimer = 2.2;
  }

  function updateTitleButtons() {
    const save = loadSaveData();
    ui.resetConfirm.classList.add("hidden");
    if (save) {
      const pInfo = CFG.PHASES[Math.min(save.phaseIndex, CFG.PHASES.length - 1)];
      ui.continueMeta.textContent = `(Phase ${pInfo.phaseNumber})`;
      ui.btnContinue.classList.remove("hidden");
      ui.btnResetSave.classList.remove("hidden");
    } else {
      ui.btnContinue.classList.add("hidden");
      ui.btnResetSave.classList.add("hidden");
    }
  }

  function syncOverlays() {
    const playing = state.mode === "PLAYING" || state.mode === "DIALOGUE" || state.mode === "PAUSED";
    ui.hudBar.classList.toggle("hidden", !playing);
    ui.titleOverlay.classList.toggle("hidden", state.mode !== "TITLE");
    ui.introOverlay.classList.toggle("hidden", state.mode !== "INTRO");
    ui.dialogueOverlay.classList.toggle("hidden", state.mode !== "DIALOGUE");
    ui.pauseOverlay.classList.toggle("hidden", state.mode !== "PAUSED");
    ui.gameoverOverlay.classList.toggle("hidden", state.mode !== "GAMEOVER");
    ui.endingOverlay.classList.toggle("hidden", state.mode !== "ENDING");

    const showTouch = playing && (state.isTouchDevice || window.innerWidth <= 900);
    ui.touchControls.classList.toggle("hidden", !showTouch);
    ui.desktopHints.classList.toggle("hidden", !playing || showTouch);

    if (state.mode === "PLAYING" && state.boss && !state.boss.dead) {
      ui.bossHud.classList.remove("hidden");
      ui.bossBarFill.style.width = `${Math.max(0, (state.boss.hp / state.boss.maxHp) * 100)}%`;
    } else if (state.mode !== "DIALOGUE" && state.mode !== "PAUSED") {
      ui.bossHud.classList.add("hidden");
    }
  }

  /* ------------------------------------------------------------------------
     PHASE LOADING (Loads Unique Map & Exact Geometry Per Phase!)
     ------------------------------------------------------------------------ */
  function loadPhase(index) {
    clearPools();
    state.phaseIndex = Math.max(0, Math.min(CFG.PHASES.length - 1, index));
    const ph = CFG.PHASES[state.phaseIndex];
    state.phase = ph;
    state.geo = CFG.MAP_GEOMETRIES[ph.mapKey];
    state.chestOpened = false;
    state.boss = null;
    state.gardevoirFreed = false;
    state.rescueTimer = 0;
    state.emptyArrowTimer = 0;

    // Ensure arrows are never below 8 when entering a fresh phase
    state.ammo.bow = Math.max(state.ammo.bow, 12);
    if (ph.phaseNumber >= 3 && !state.unlockedWeapons.includes("bomb")) {
      state.unlockedWeapons.push("bomb");
      state.ammo.bomb = Math.max(state.ammo.bomb, CFG.WEAPONS.bomb.startAmmo);
    }
    if (ph.phaseNumber >= 4 && !state.unlockedWeapons.includes("flintlock")) {
      state.unlockedWeapons.push("flintlock");
      state.ammo.flintlock = Math.max(state.ammo.flintlock, CFG.WEAPONS.flintlock.startAmmo);
    }

    state.npcs = (ph.npcs || []).map((n) => ({
      id: n.id, x: n.x, y: n.y, w: 32, h: 58, talked: !!state.storyFlags["npc_" + n.id]
    }));

    state.enemies = (ph.enemies || []).map((e) => {
      const def = CFG.ENEMIES[e.type];
      const ent = {
        type: e.type, name: def.name,
        x: e.x, y: e.y, homeX: e.x, homeY: e.y,
        w: def.w, h: def.h,
        vx: 0, vy: 0,
        hp: def.hp, maxHp: def.hp,
        speed: def.speed,
        damage: Math.max(1, Math.round(def.damage * CFG.DIFFICULTY.enemyDamageScale)),
        behavior: def.behavior,
        facing: -1,
        aiState: "chase",     // chase | telegraph | attack | recover
        aiTimer: 0.7 + Math.random() * 0.8,
        attackType: "primary",
        targetX: e.x, targetY: e.y,
        timer: Math.random() * 2,
        hitFlash: 0, dead: false, onGround: false
      };
      if (def.behavior === "charizard") state.boss = ent;
      return ent;
    });

    const p = state.player;
    p.x = ph.spawn.x; p.y = ph.spawn.y;
    p.safeX = ph.spawn.x; p.safeY = ph.spawn.y;
    p.vx = 0; p.vy = 0;
    p.facing = 1;
    p.invuln = 0.6;
    p.onGround = false;
    p.onLadder = false;
    state.aim.active = false;

    ui.phaseBadge.textContent = `PHASE ${ph.phaseNumber} · ${ph.title}`;
    renderHearts();
    renderWeaponHud();
    showPhaseBanner(ph.subtitle, ph.title);
    SOUND.startBgm(ph.isBossRoom ? "boss" : "dungeon");
    writeSaveData(true);

    if (ph.isBossRoom && !state.storyFlags.bossIntroSeen) {
      state.storyFlags.bossIntroSeen = true;
      startDialogue(CFG.STORY.bossIntro, () => { SOUND.play("roar"); });
    }
  }

  /* ------------------------------------------------------------------------
     DIALOGUE & INTRO CONTROLLERS
     ------------------------------------------------------------------------ */
  function startDialogue(entries, onDone) {
    state.dialogueQueue = entries;
    state.dialogueIndex = 0;
    state.dialogueOnDone = onDone || null;
    state.mode = "DIALOGUE";
    state.aim.active = false;
    showDialogueLine();
    syncOverlays();
  }

  function showDialogueLine() {
    const item = state.dialogueQueue[state.dialogueIndex];
    if (!item) {
      state.mode = "PLAYING";
      const cb = state.dialogueOnDone;
      state.dialogueOnDone = null;
      syncOverlays();
      if (cb) cb();
      return;
    }
    ui.dialogueSpeaker.textContent = item.speaker;
    ui.dialogueText.textContent = item.text;
    ASSETS.drawPortrait(ui.portraitCanvas, item.portrait || "mira");
    SOUND.play("talk");
  }

  function advanceDialogue() {
    if (state.mode !== "DIALOGUE") return;
    state.dialogueIndex++;
    showDialogueLine();
  }

  function interactWithNpc(npc) {
    const data = CFG.STORY.npcs[npc.id];
    if (!data) return;
    const lines = !npc.talked ? data.lines : data.afterLines;
    const queue = lines.map((text) => ({ speaker: data.name, portrait: data.portrait, text }));

    startDialogue(queue, () => {
      npc.talked = true;
      state.storyFlags["npc_" + npc.id] = true;
      if (data.unlockWeapon && !state.unlockedWeapons.includes(data.unlockWeapon)) {
        state.unlockedWeapons.push(data.unlockWeapon);
        state.ammo[data.unlockWeapon] = CFG.WEAPONS[data.unlockWeapon].startAmmo;
        selectWeapon(data.unlockWeapon);
        SOUND.play("chest");
        showPhaseBanner("WEAPON UNLOCKED", CFG.WEAPONS[data.unlockWeapon].name.toUpperCase());
      }
      writeSaveData(true);
    });
  }

  function startIntro() {
    state.mode = "INTRO";
    state.introIndex = 0;
    SOUND.startBgm("story");
    renderIntroBeat();
    syncOverlays();
  }

  function renderIntroBeat() {
    const beat = CFG.STORY.introBeats[state.introIndex];
    if (!beat) { beginNewGameplay(); return; }
    ui.introSpeaker.textContent = beat.speaker;
    ui.introText.textContent = beat.text;
    if (beat.showLetter) {
      ui.letterBody.innerHTML = beat.letterLines.map((l) => `<p style="margin-bottom:6px;">${l}</p>`).join("");
      ui.letterModal.classList.remove("hidden");
    } else {
      ui.letterModal.classList.add("hidden");
    }
    SOUND.play(beat.scene === "portal" || beat.scene === "portal_flash" ? "portal" : "talk");
  }

  function advanceIntro() {
    if (state.mode !== "INTRO") return;
    state.introIndex++;
    renderIntroBeat();
  }

  function beginNewGameplay() {
    state.unlockedWeapons = ["bow"];
    state.currentWeapon = "bow";
    state.ammo = { bow: CFG.WEAPONS.bow.startAmmo, bomb: 0, flintlock: 0 };
    state.storyFlags = {};
    state.completedPart1 = false;
    state.player.hp = CFG.DIFFICULTY.playerMaxHp;
    state.player.maxHp = CFG.DIFFICULTY.playerMaxHp;
    state.mode = "PLAYING";
    loadPhase(0);
    syncOverlays();
  }

  function continueFromSave() {
    const save = loadSaveData();
    if (!save) { startIntro(); return; }
    state.unlockedWeapons = Array.isArray(save.unlockedWeapons) && save.unlockedWeapons.length ? save.unlockedWeapons : ["bow"];
    state.currentWeapon = state.unlockedWeapons.includes(save.currentWeapon) ? save.currentWeapon : "bow";
    state.ammo = Object.assign({ bow: CFG.WEAPONS.bow.startAmmo, bomb: 0, flintlock: 0 }, save.ammo || {});
    state.storyFlags = save.storyFlags || {};
    state.completedPart1 = !!save.completedPart1;
    state.player.maxHp = save.maxHp || CFG.DIFFICULTY.playerMaxHp;
    state.player.hp = Math.max(1, Math.min(state.player.maxHp, save.hp || state.player.maxHp));
    state.mode = "PLAYING";
    loadPhase(save.phaseIndex);
    syncOverlays();
  }

  function triggerPart1Ending() {
    state.completedPart1 = true;
    state.mode = "ENDING";
    SOUND.startBgm("story");
    SOUND.play("portal");
    ui.endingStory.innerHTML = CFG.STORY.endingParagraphs
      .map((p) => `<p style="margin-bottom:8px;">${p}</p>`)
      .join("");
    writeSaveData(false);
    syncOverlays();
  }

  /* ------------------------------------------------------------------------
     COLLISION AGAINST CURRENT PHASE'S UNIQUE GEOMETRY
     ------------------------------------------------------------------------ */
  function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function pointInSolid(px, py) {
    const solids = state.geo.solids;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (px >= s.x && px <= s.x + s.w && py >= s.y && py <= s.y + s.h) return true;
    }
    return false;
  }

  function moveEntity(ent, dt, usePlatforms) {
    const solids = state.geo.solids;
    const plats = state.geo.platforms;

    ent.x += ent.vx * dt;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (rectOverlap(ent.x, ent.y, ent.w, ent.h, s.x, s.y, s.w, s.h)) {
        if (ent.vx > 0) ent.x = s.x - ent.w - 0.01;
        else if (ent.vx < 0) ent.x = s.x + s.w + 0.01;
        ent.vx = 0;
      }
    }

    const prevBottom = ent.y + ent.h;
    ent.y += ent.vy * dt;
    ent.onGround = false;

    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (rectOverlap(ent.x, ent.y, ent.w, ent.h, s.x, s.y, s.w, s.h)) {
        if (ent.vy >= 0) { ent.y = s.y - ent.h; ent.vy = 0; ent.onGround = true; }
        else { ent.y = s.y + s.h; ent.vy = 0; }
      }
    }

    if (usePlatforms && ent.vy >= 0 && !(ent === state.player && keys.down)) {
      for (let i = 0; i < plats.length; i++) {
        const pl = plats[i];
        if (ent.x + ent.w > pl.x + 2 && ent.x < pl.x + pl.w - 2 && prevBottom <= pl.y + 10 && ent.y + ent.h >= pl.y) {
          ent.y = pl.y - ent.h;
          ent.vy = 0;
          ent.onGround = true;
        }
      }
    }
  }

  function hasFloorBelow(x, y) {
    const solids = state.geo.solids;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (x >= s.x && x <= s.x + s.w && y >= s.y - 4 && y <= s.y + 24) return true;
    }
    const plats = state.geo.platforms;
    for (let i = 0; i < plats.length; i++) {
      const pl = plats[i];
      if (x >= pl.x && x <= pl.x + pl.w && y >= pl.y - 4 && y <= pl.y + 24) return true;
    }
    return false;
  }

  /* ------------------------------------------------------------------------
     COMBAT: FINITE AMMO AIM-AND-RELEASE FIRING
     ------------------------------------------------------------------------ */
  function fireAimedWeapon() {
    const p = state.player;
    const w = CFG.WEAPONS[state.currentWeapon];
    if (!w || p.cooldown > 0) return;

    // Real finite ammo check!
    if ((state.ammo[w.id] || 0) <= 0) {
      SOUND.play("emptyClick");
      spawnBurst(p.x + p.w * 0.5, p.y + 8, 5, "#ff4d5a", 65, 2.5);
      return;
    }

    state.ammo[w.id]--;
    renderWeaponHud();

    const power = Math.max(0.35, Math.min(1, state.aim.power));
    const speed = w.minSpeed + (w.maxSpeed - w.minSpeed) * power;
    const vx = Math.cos(state.aim.angle) * speed;
    const vy = Math.sin(state.aim.angle) * speed;
    const ox = p.x + p.w * 0.5 + Math.cos(state.aim.angle) * 14;
    const oy = p.y + p.h * 0.42 + Math.sin(state.aim.angle) * 10;

    p.facing = Math.cos(state.aim.angle) >= 0 ? 1 : -1;
    p.cooldown = w.cooldown;

    if (w.id === "bow") {
      spawnProjectile({ kind: "arrow", x: ox, y: oy, vx, vy, g: w.gravity, dmg: w.damage, r: 6, life: 2.6 });
      SOUND.play("arrow");
    } else if (w.id === "bomb") {
      spawnProjectile({ kind: "bomb", x: ox, y: oy, vx, vy, g: w.gravity, dmg: w.damage, fuse: w.fuseTime, r: 9, life: 3.0 });
      SOUND.play("bombThrow");
    } else if (w.id === "flintlock") {
      spawnProjectile({ kind: "bullet", x: ox, y: oy, vx, vy, g: w.gravity, dmg: w.damage, r: 6, life: 1.8 });
      spawnBurst(ox, oy, 10, "#e2edf2", 95, 3);
      state.shakeTime = 0.09; state.shakeMag = 4;
      SOUND.play("flintlock");
    }
  }

  function explodeBomb(bx, by, dmg) {
    const rad = CFG.WEAPONS.bomb.blastRadius;
    const radSq = rad * rad;
    SOUND.play("explode");
    state.shakeTime = 0.24; state.shakeMag = 7;
    spawnBurst(bx, by, 22, "#ff9f43", 200, 5);
    spawnBurst(bx, by, 12, "#fff3b0", 125, 3);

    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.dead) continue;
      const dx = (e.x + e.w * 0.5) - bx;
      const dy = (e.y + e.h * 0.5) - by;
      if (dx * dx + dy * dy <= radSq) damageEnemy(e, dmg, dx >= 0 ? 1 : -1);
    }
  }

  function damageEnemy(e, dmg, dir) {
    if (e.dead) return;
    e.hp -= dmg;
    e.hitFlash = 0.16;
    if (e.behavior !== "charizard") e.vx = dir * 135;
    SOUND.play("hit");
    spawnBurst(e.x + e.w * 0.5, e.y + e.h * 0.5, 8, "#fff3b0", 130, 3);

    if (e.behavior === "charizard") {
      ui.bossBarFill.style.width = `${Math.max(0, (e.hp / e.maxHp) * 100)}%`;
    }

    if (e.hp <= 0) {
      e.dead = true;
      const cx = e.x + e.w * 0.5;
      const cy = e.y + e.h * 0.5;
      spawnBurst(cx, cy, e.behavior === "charizard" ? 36 : 16, "#00e5ff", 175, 4);
      if (e.behavior === "charizard") {
        ui.bossHud.classList.add("hidden");
        SOUND.play("roar");
        state.gardevoirFreed = true;
        state.rescueTimer = 2.2;
        showPhaseBanner("CHARIZARD DEFEATED", "GARDEVOIR IS FREE!");
      } else {
        SOUND.play("enemyDefeat");
        // Drop rewarding ammo / health pickups!
        spawnPickup("arrow", cx - 10, cy, 6);
        if (state.unlockedWeapons.includes("bomb") && Math.random() < 0.55) spawnPickup("bomb", cx + 10, cy, 2);
        else if (state.unlockedWeapons.includes("flintlock") && Math.random() < 0.5) spawnPickup("flintlock", cx + 10, cy, 2);
        else if (state.player.hp < state.player.maxHp && Math.random() < 0.45) spawnPickup("heart", cx + 10, cy, 1);
      }
    }
  }

  function damagePlayer(amount, knockDir, isHazard) {
    const p = state.player;
    if (p.invuln > 0) return;
    p.hp = Math.max(0, p.hp - amount);
    p.invuln = CFG.DIFFICULTY.invulnDuration;
    state.shakeTime = 0.2; state.shakeMag = 6;
    SOUND.play("hurt");
    renderHearts();
    spawnBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 12, "#ff4d5a", 150, 3);

    if (p.hp <= 0) {
      state.mode = "GAMEOVER";
      state.aim.active = false;
      syncOverlays();
      return;
    }

    if (isHazard) {
      p.x = p.safeX; p.y = p.safeY - 6;
      p.vx = 0; p.vy = -220;
    } else {
      p.vx = (knockDir || -p.facing) * 260;
      p.vy = -320;
    }
  }

  /* ------------------------------------------------------------------------
     SMART AGGRESSIVE TELEGRAPHED ENEMY AI (ZERO DUMB PASSIVE BOTS!)
     ------------------------------------------------------------------------ */
  function updateEnemies(dt) {
    const p = state.player;
    const px = p.x + p.w * 0.5;
    const py = p.y + p.h * 0.5;

    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.dead) continue;
      e.timer += dt;
      e.aiTimer -= dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      const ex = e.x + e.w * 0.5;
      const ey = e.y + e.h * 0.5;
      const dx = px - ex;
      const dy = py - ey;
      const dist = Math.hypot(dx, dy);
      const dirToPlayer = dx >= 0 ? 1 : -1;

      /* --- BUTTERFREE: Tracks Neon, Telegraphs, Fires Stun Spore Burst --- */
      if (e.behavior === "butterfree") {
        e.facing = dirToPlayer;
        if (e.aiState === "chase") {
          // Maintain tactical mid-range above Neon
          const goalX = px - dirToPlayer * 185;
          const goalY = Math.max(90, py - 95);
          e.vx += ((goalX - ex) * 1.4 - e.vx) * dt * 2.5;
          e.vy += ((goalY - ey) * 1.6 - e.vy) * dt * 2.5;
          e.x = Math.max(70, Math.min(VW - e.w - 70, e.x + e.vx * dt));
          e.y = Math.max(72, Math.min(340, e.y + e.vy * dt));
          if (e.aiTimer <= 0 && dist < 440) {
            e.aiState = "telegraph";
            e.aiTimer = 0.45;
            SOUND.play("telegraph");
          }
        } else if (e.aiState === "telegraph") {
          e.vx *= 0.85; e.vy *= 0.85;
          if (e.aiTimer <= 0) {
            const baseA = Math.atan2(dy, dx);
            for (let k = -1; k <= 1; k++) {
              spawnProjectile({
                fromEnemy: true, kind: "spore",
                x: ex, y: ey,
                vx: Math.cos(baseA + k * 0.24) * 210,
                vy: Math.sin(baseA + k * 0.24) * 210,
                g: 30, dmg: 1, r: 7, life: 2.3
              });
            }
            SOUND.play("shadowCast");
            e.aiState = "chase";
            e.aiTimer = 2.2;
          }
        }
      }

      /* --- ZUBAT: Actively Hunts -> Screech Telegraph -> High-Speed Dive --- */
      else if (e.behavior === "zubat") {
        if (e.aiState === "chase") {
          e.facing = dirToPlayer;
          const goalX = px - dirToPlayer * 130;
          const goalY = Math.max(85, py - 115);
          e.vx += ((goalX - ex) * 1.8 - e.vx) * dt * 2.8;
          e.vy += ((goalY - ey) * 2.0 - e.vy) * dt * 2.8;
          e.x = Math.max(66, Math.min(VW - e.w - 66, e.x + e.vx * dt));
          e.y = Math.max(72, Math.min(360, e.y + e.vy * dt));
          if (e.aiTimer <= 0 && dist < 460) {
            e.aiState = "telegraph";
            e.aiTimer = 0.42;
            e.targetX = px; e.targetY = py;
            SOUND.play("telegraph");
          }
        } else if (e.aiState === "telegraph") {
          e.facing = dirToPlayer;
          e.y -= 28 * dt; // Pull back before dive
          if (e.aiTimer <= 0) {
            const a = Math.atan2(e.targetY - ey, e.targetX - ex);
            e.vx = Math.cos(a) * 355;
            e.vy = Math.sin(a) * 355;
            e.aiState = "attack";
            e.aiTimer = 0.65;
            SOUND.play("bossSwoop");
          }
        } else {
          e.x = Math.max(64, Math.min(VW - e.w - 64, e.x + e.vx * dt));
          e.y = Math.max(70, Math.min(430, e.y + e.vy * dt));
          if (e.aiTimer <= 0) { e.aiState = "chase"; e.aiTimer = 1.65; }
        }
      }

      /* --- HAUNTER: Teleports Behind/Above Neon + Fires Aimed Shadow Ball --- */
      else if (e.behavior === "haunter") {
        e.facing = dirToPlayer;
        if (e.aiState === "chase") {
          e.x += Math.sin(e.timer * 2.6) * 55 * dt;
          e.y += Math.cos(e.timer * 3.1) * 38 * dt;
          if (e.aiTimer <= 0) {
            // Phase-teleport near Neon to flank!
            spawnBurst(ex, ey, 12, "#b56bff", 110, 3);
            const flankX = Math.max(80, Math.min(VW - 120, px + (Math.random() < 0.5 ? -170 : 170)));
            const flankY = Math.max(90, Math.min(260, py - 85));
            e.x = flankX; e.y = flankY;
            spawnBurst(e.x + e.w * 0.5, e.y + e.h * 0.5, 12, "#b56bff", 110, 3);
            e.aiState = "telegraph";
            e.aiTimer = 0.5;
            SOUND.play("telegraph");
          }
        } else if (e.aiState === "telegraph") {
          if (e.aiTimer <= 0) {
            const a = Math.atan2(dy, dx);
            SOUND.play("shadowCast");
            spawnProjectile({
              fromEnemy: true, kind: "shadow",
              x: ex, y: ey,
              vx: Math.cos(a) * 295, vy: Math.sin(a) * 295,
              g: 0, dmg: 1, r: 9, life: 2.6
            });
            e.aiState = "chase";
            e.aiTimer = 2.0;
          }
        }
      }

      /* --- CHARIZARD (FINAL BOSS): 3-Phase Smart Aggressive Boss AI --- */
      else if (e.behavior === "charizard") {
        const enraged = e.hp < e.maxHp * 0.5;
        e.facing = dirToPlayer;
        if (Math.random() < 0.28) {
          spawnParticle(e.x + (e.facing < 0 ? e.w - 14 : 14), e.y + e.h * 0.35, (Math.random() - 0.5) * 32, -60, 0.38, 3.5, "#ff9f43");
        }

        if (e.aiState === "chase") {
          // Actively stalk Neon from the opposite side of the arena
          const goalX = Math.max(110, Math.min(VW - e.w - 120, px + (px < VW * 0.5 ? 210 : -260)));
          const goalY = 125 + Math.sin(e.timer * (enraged ? 2.6 : 1.8)) * 48;
          e.x += (goalX - e.x) * dt * 2.5;
          e.y += (goalY - e.y) * dt * 2.5;

          if (e.aiTimer <= 0) {
            const roll = Math.random();
            e.attackType = enraged && roll < 0.36 ? "flamethrower" : (roll < 0.68 ? "fireballs" : "dive");
            e.targetX = px; e.targetY = py;
            e.aiState = "telegraph";
            e.aiTimer = enraged ? 0.45 : 0.6;
            SOUND.play("roar");
          }
        } else if (e.aiState === "telegraph") {
          // Hover & glow bright before unleashing attack
          e.y -= 18 * dt;
          if (e.aiTimer <= 0) {
            e.aiState = "attack";
            if (e.attackType === "fireballs") {
              const count = enraged ? 5 : 3;
              const baseA = Math.atan2(py - ey, px - ex);
              const mx = e.x + (e.facing < 0 ? 22 : e.w - 22);
              const my = e.y + 42;
              for (let k = 0; k < count; k++) {
                const spread = (k - (count - 1) / 2) * 0.2;
                spawnProjectile({
                  fromEnemy: true, kind: "fire",
                  x: mx, y: my,
                  vx: Math.cos(baseA + spread) * (enraged ? 355 : 295),
                  vy: Math.sin(baseA + spread) * (enraged ? 355 : 295),
                  g: 28, dmg: 1, r: 9, life: 3.0
                });
              }
              SOUND.play("fireball");
              e.aiTimer = 0.45;
            } else if (e.attackType === "dive") {
              const a = Math.atan2(e.targetY - ey, e.targetX - ex);
              e.vx = Math.cos(a) * (enraged ? 430 : 350);
              e.vy = Math.sin(a) * (enraged ? 430 : 350);
              SOUND.play("bossSwoop");
              e.aiTimer = 0.85;
            } else {
              // Enraged Low Flamethrower Sweep across battle floor!
              e.y = 326;
              SOUND.play("flamethrower");
              e.aiTimer = 1.15;
            }
          }
        } else if (e.aiState === "attack") {
          if (e.attackType === "dive") {
            e.x = Math.max(66, Math.min(VW - e.w - 66, e.x + e.vx * dt));
            e.y = Math.max(70, Math.min(334, e.y + e.vy * dt));
            if (Math.random() < 0.65) spawnParticle(ex, ey, -e.vx * 0.2, -40, 0.3, 4, "#ff6a00");
          } else if (e.attackType === "flamethrower") {
            if (Math.floor(e.timer * 14) !== Math.floor((e.timer - dt) * 14)) {
              const mx = e.x + (e.facing < 0 ? 18 : e.w - 18);
              spawnProjectile({
                fromEnemy: true, kind: "fire",
                x: mx, y: e.y + 46,
                vx: e.facing * 410,
                vy: (Math.random() - 0.5) * 45,
                g: 0, dmg: 1, r: 10, life: 1.4
              });
            }
          }
          if (e.aiTimer <= 0) {
            // Brief ground recover window so Neon can punish with Bombs/Flintlock!
            e.aiState = "recover";
            e.aiTimer = enraged ? 0.65 : 0.9;
          }
        } else {
          // Recover & lift back off
          e.y += (260 - e.y) * dt * 2.5;
          if (e.aiTimer <= 0) {
            e.aiState = "chase";
            e.aiTimer = enraged ? 1.1 : 1.5;
          }
        }
      }

      /* --- AGGRESSIVE GROUND HUNTERS (Rattata, Meowth, Marowak, Onix, Graveler, Houndoom) --- */
      else {
        e.vy = Math.min(720, e.vy + CFG.DIFFICULTY.gravity * dt);
        const prevX = e.x;
        e.facing = dirToPlayer;

        if (e.aiState === "telegraph") {
          e.vx *= 0.8;
          if (e.aiTimer <= 0) {
            e.aiState = "attack";
            if (e.behavior === "marowak") {
              // Returning Bonemerang!
              SOUND.play("boneThrow");
              spawnProjectile({
                fromEnemy: true, kind: "bonemerang",
                x: ex, y: ey - 6,
                vx: e.facing * 320, vy: -35,
                g: 0, dmg: 1, r: 9, life: 2.2, owner: e
              });
              e.aiTimer = 0.5;
            } else if (e.behavior === "houndoom") {
              // 3-Ember Flamethrower burst!
              SOUND.play("fireball");
              const baseA = Math.atan2(dy, dx);
              for (let k = -1; k <= 1; k++) {
                spawnProjectile({
                  fromEnemy: true, kind: "fire",
                  x: ex, y: ey - 8,
                  vx: Math.cos(baseA + k * 0.16) * 325,
                  vy: Math.sin(baseA + k * 0.16) * 325,
                  g: 35, dmg: 1, r: 8, life: 2.0
                });
              }
              e.aiTimer = 0.55;
            } else if (e.behavior === "meowth" || e.behavior === "rattata") {
              // High-speed pounce lunge straight at Neon!
              e.vx = e.facing * e.speed * 2.05;
              e.vy = -340;
              SOUND.play("jump");
              e.aiTimer = 0.55;
            } else if (e.behavior === "onix" || e.behavior === "graveler") {
              // Bull-rush / High-speed Rollout!
              e.vx = e.facing * e.speed * 2.5;
              state.shakeTime = 0.15; state.shakeMag = 3;
              SOUND.play("bossSwoop");
              e.aiTimer = 0.9;
            }
          }
        } else if (e.aiState === "attack") {
          if ((e.behavior === "onix" || e.behavior === "graveler") && Math.random() < 0.45) {
            spawnParticle(ex, e.y + e.h - 4, -e.vx * 0.2, -55, 0.25, 3, "#a8b2bd");
          }
          if (e.aiTimer <= 0) {
            e.aiState = "chase";
            e.aiTimer = e.behavior === "rattata" ? 1.1 : 1.5;
          }
        } else {
          // PATROL WHEN FAR, CHASE WHEN IN AGGRO RANGE
          if (dist > 400) {
            if (!e.patrolDir) e.patrolDir = 1;
            const aheadPatrolX = e.patrolDir > 0 ? e.x + e.w + 10 : e.x - 10;
            const floorAhead = hasFloorBelow(aheadPatrolX, e.y + e.h + 8);
            if (!floorAhead || e.x > e.homeX + 80) e.patrolDir = -1;
            else if (e.x < e.homeX - 80) e.patrolDir = 1;
            e.facing = e.patrolDir;
            e.vx += (e.patrolDir * e.speed * 0.55 - e.vx) * dt * 5;
          } else {
            const wantDist = (e.behavior === "marowak" || e.behavior === "houndoom") ? 210 : 32;
            if (Math.abs(dx) > wantDist) {
              e.vx += (e.facing * e.speed - e.vx) * dt * 6;
            } else {
              e.vx *= 0.85;
            }

            // Smart Ledge/Gap Jumping: Jump up if Neon is higher, or cross small gaps safely
            const aheadX = e.facing > 0 ? e.x + e.w + 14 : e.x - 14;
            const gapAhead = e.onGround && !hasFloorBelow(aheadX, e.y + e.h + 8);
            if (e.onGround && ((dy < -55 && Math.abs(dx) < 220) || (gapAhead && Math.abs(dx) > 48 && Math.abs(dx) < 180))) {
              e.vy = -515;
              e.vx = e.facing * e.speed * 1.2;
              e.onGround = false;
            }

            // Trigger Telegraphed Attack when in range
            const attackRange = (e.behavior === "marowak" || e.behavior === "houndoom") ? 400 : 240;
            if (e.aiTimer <= 0 && dist < attackRange) {
              e.aiState = "telegraph";
              e.aiTimer = 0.4;
              SOUND.play("telegraph");
            }
          }
        }

        moveEntity(e, dt, true);

        // Keep ground enemies from falling permanently into spiked pits
        if (e.y > 470) {
          e.x = e.homeX; e.y = e.homeY - 20; e.vx = 0; e.vy = 0;
        }
        if (Math.abs(e.x - prevX) < 0.1 && e.onGround && e.aiState === "attack") {
          e.aiState = "chase";
          e.aiTimer = 1.2;
        }
      }

      if (rectOverlap(p.x + 4, p.y + 6, p.w - 8, p.h - 8, e.x + 8, e.y + 8, e.w - 16, e.h - 16)) {
        damagePlayer(e.damage, p.x < e.x ? -1 : 1, false);
      }
    }
  }

  /* ------------------------------------------------------------------------
     UPDATE PLAYING, PROJECTILES, PICKUPS & PARTICLES
     ------------------------------------------------------------------------ */
  function updatePlaying(dt) {
    const p = state.player;
    const diff = CFG.DIFFICULTY;
    const geo = state.geo;

    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
    if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - dt);
    if (state.saveToastTimer > 0) {
      state.saveToastTimer -= dt;
      if (state.saveToastTimer <= 0) ui.saveToast.classList.add("hidden");
    }
    if (state.bannerTimer > 0) {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) ui.phaseBanner.classList.add("hidden");
    }

    // Anti-softlock supply drop if player completely runs out of ALL ammo
    const totalAmmo = (state.ammo.bow || 0) + (state.ammo.bomb || 0) + (state.ammo.flintlock || 0);
    if (totalAmmo === 0) {
      state.emptyArrowTimer += dt;
      if (state.emptyArrowTimer >= 3.5) {
        state.emptyArrowTimer = 0;
        spawnPickup("arrow", Math.max(120, Math.min(820, p.x + (p.facing * 80))), 240, 8);
        SOUND.play("pickup");
      }
    } else {
      state.emptyArrowTimer = 0;
    }

    if (state.gardevoirFreed) {
      state.rescueTimer -= dt;
      if (state.rescueTimer <= 0) {
        if (window.GemsSDK) window.GemsSDK.completeGame("dungeon-of-pokemon");
        triggerPart1Ending();
        return;
      }
    }

    if (state.aim.active && state.aim.source === "key") {
      if (keys.up) state.aim.angle -= 2.1 * dt * p.facing;
      if (keys.down) state.aim.angle += 2.1 * dt * p.facing;
      state.aim.power += state.aim.keyChargeDir * 0.75 * dt;
      if (state.aim.power >= 1) { state.aim.power = 1; state.aim.keyChargeDir = -1; }
      if (state.aim.power <= 0.42) { state.aim.power = 0.42; state.aim.keyChargeDir = 1; }
    }

    let touchingLadder = false;
    for (let i = 0; i < geo.ladders.length; i++) {
      const ld = geo.ladders[i];
      if (rectOverlap(p.x + 4, p.y, p.w - 8, p.h + 4, ld.x, ld.y, ld.w, ld.h)) {
        touchingLadder = true; break;
      }
    }
    if (touchingLadder && (keys.up || keys.down)) { p.onLadder = true; p.vy = 0; }
    else if (!touchingLadder) { p.onLadder = false; }

    const moveScale = state.aim.active ? 0.55 : 1.0;
    let moveDir = 0;
    if (keys.left) moveDir -= 1;
    if (keys.right) moveDir += 1;
    if (moveDir !== 0) {
      p.vx = moveDir * diff.playerSpeed * moveScale;
      if (!state.aim.active) p.facing = moveDir;
      p.animTimer += dt * 11;
    } else {
      p.vx *= 0.72;
      if (Math.abs(p.vx) < 8) p.vx = 0;
    }

    if (p.onLadder) {
      p.vy = 0;
      if (keys.up) p.vy = -diff.climbSpeed;
      if (keys.down) p.vy = diff.climbSpeed;
      if (jumpJustPressed) { p.onLadder = false; p.vy = -diff.jumpSpeed * 0.85; SOUND.play("jump"); }
      moveEntity(p, dt, false);
    } else {
      if (p.onGround) p.coyote = diff.coyoteTime;
      else p.coyote = Math.max(0, p.coyote - dt);
      if (jumpJustPressed) p.jumpBuf = diff.jumpBuffer;
      else p.jumpBuf = Math.max(0, p.jumpBuf - dt);

      if (p.jumpBuf > 0 && p.coyote > 0) {
        p.vy = -diff.jumpSpeed; p.onGround = false; p.coyote = 0; p.jumpBuf = 0;
        SOUND.play("jump");
      }
      if (!keys.jump && p.vy < -220) p.vy *= 0.86;
      p.vy = Math.min(780, p.vy + diff.gravity * dt);
      moveEntity(p, dt, true);
    }

    if (p.onGround) { p.safeX = p.x; p.safeY = p.y; }

    for (let i = 0; i < geo.hazards.length; i++) {
      const hz = geo.hazards[i];
      if (rectOverlap(p.x + 4, p.y + 8, p.w - 8, p.h - 8, hz.x, hz.y, hz.w, hz.h)) {
        damagePlayer(1, -p.facing, true);
        break;
      }
    }

    // Treasure Chest: Refills +2 HP AND +8 Arrows (+2 Bombs / +2 Flintlock if unlocked)
    if (!state.chestOpened && geo.chestPos && rectOverlap(p.x, p.y, p.w, p.h, geo.chestPos.x, geo.chestPos.y, geo.chestPos.w, geo.chestPos.h)) {
      const needsSupply = p.hp < p.maxHp || state.ammo.bow < CFG.WEAPONS.bow.maxAmmo;
      if (needsSupply) {
        state.chestOpened = true;
        p.hp = Math.min(p.maxHp, p.hp + 2);
        state.ammo.bow = Math.min(CFG.WEAPONS.bow.maxAmmo, state.ammo.bow + 8);
        if (state.unlockedWeapons.includes("bomb")) state.ammo.bomb = Math.min(CFG.WEAPONS.bomb.maxAmmo, state.ammo.bomb + 2);
        if (state.unlockedWeapons.includes("flintlock")) state.ammo.flintlock = Math.min(CFG.WEAPONS.flintlock.maxAmmo, state.ammo.flintlock + 2);
        renderHearts();
        renderWeaponHud();
        SOUND.play("chest");
        spawnBurst(geo.chestPos.x + 20, geo.chestPos.y + 8, 16, "#ffd166", 130, 3);
      }
    }

    // Helper NPC proximity & Talk
    state.nearNpc = null;
    for (let i = 0; i < state.npcs.length; i++) {
      const npc = state.npcs[i];
      if (Math.abs((p.x + p.w * 0.5) - (npc.x + npc.w * 0.5)) < 54 && Math.abs(p.y - npc.y) < 60) {
        state.nearNpc = npc;
        if (!npc.talked && Math.abs((p.x + p.w * 0.5) - (npc.x + npc.w * 0.5)) < 34) {
          interactWithNpc(npc);
          return;
        }
      }
    }
    ui.btnTouchTalk.classList.toggle("hidden", !state.nearNpc);
    if (interactJustPressed && state.nearNpc) { interactWithNpc(state.nearNpc); return; }

    // Exit Portal Doorway -> Next Phase (Unique Map!)
    if (!state.phase.isBossRoom && geo.exitDoor) {
      const d = geo.exitDoor;
      if (rectOverlap(p.x, p.y, p.w, p.h, d.x, d.y, d.w, d.h)) {
        if (state.phaseIndex + 1 < CFG.PHASES.length) {
          SOUND.play("portal");
          loadPhase(state.phaseIndex + 1);
          return;
        }
      }
    }

    if (Math.random() < 0.14 && geo.torches.length) {
      const t = geo.torches[Math.floor(Math.random() * geo.torches.length)];
      spawnParticle(t.x + (Math.random() - 0.5) * 10, t.y - 6, (Math.random() - 0.5) * 18, -45 - Math.random() * 30, 0.55, 2.5, "#ffb703");
    }

    updateEnemies(dt);
    updateProjectiles(dt);
    updatePickups(dt);
    updateParticles(dt);
  }

  function updateProjectiles(dt) {
    const p = state.player;
    for (let i = 0; i < MAX_PROJ; i++) {
      const pr = projectiles[i];
      if (!pr.active) continue;
      pr.life -= dt;
      pr.age += dt;
      if (pr.life <= 0) {
        if (pr.kind === "bomb") explodeBomb(pr.x, pr.y, pr.dmg);
        pr.active = false;
        continue;
      }

      // Returning Bonemerang curve!
      if (pr.kind === "bonemerang" && pr.age > 0.65 && pr.owner && !pr.owner.dead) {
        const tx = pr.owner.x + pr.owner.w * 0.5;
        const ty = pr.owner.y + pr.owner.h * 0.5;
        pr.vx += (tx - pr.x) * dt * 4.2;
        pr.vy += (ty - pr.y) * dt * 4.2;
        if (Math.hypot(tx - pr.x, ty - pr.y) < 22) { pr.active = false; continue; }
      }

      pr.vy += pr.g * dt;
      const nx = pr.x + pr.vx * dt;
      const ny = pr.y + pr.vy * dt;

      if (pr.kind === "bomb") {
        pr.fuse -= dt;
        if (Math.random() < 0.45) spawnParticle(pr.x, pr.y - 6, (Math.random() - 0.5) * 50, -65, 0.22, 3, "#ffd166");
        if (pr.fuse <= 0) { explodeBomb(pr.x, pr.y, pr.dmg); pr.active = false; continue; }
      } else if (pr.kind === "fire" && Math.random() < 0.5) {
        spawnParticle(pr.x, pr.y, (Math.random() - 0.5) * 36, -34, 0.2, 3, "#ff9f43");
      }

      if (pr.kind !== "bonemerang" && (nx < 0 || nx > VW || ny < 0 || ny > VH || pointInSolid(nx, ny))) {
        if (pr.kind === "bomb" && pr.bounces < 2) {
          pr.bounces++;
          if (pointInSolid(nx, pr.y)) pr.vx *= -0.55;
          else pr.vy *= -0.52;
          pr.vx *= 0.78;
          continue;
        }
        if (pr.kind === "bomb") explodeBomb(pr.x, pr.y, pr.dmg);
        else spawnBurst(pr.x, pr.y, 5, pr.kind === "fire" ? "#ff7b00" : "#c8d6de", 85, 2.5);
        pr.active = false;
        continue;
      }

      pr.x = nx; pr.y = ny;

      if (pr.fromEnemy) {
        if (rectOverlap(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, p.x, p.y, p.w, p.h)) {
          damagePlayer(pr.dmg, pr.vx >= 0 ? 1 : -1, false);
          pr.active = false;
        }
      } else {
        for (let j = 0; j < state.enemies.length; j++) {
          const e = state.enemies[j];
          if (e.dead) continue;
          if (rectOverlap(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, e.x, e.y, e.w, e.h)) {
            if (pr.kind === "bomb") explodeBomb(pr.x, pr.y, pr.dmg);
            else damageEnemy(e, pr.dmg, pr.vx >= 0 ? 1 : -1);
            pr.active = false;
            break;
          }
        }
      }
    }
  }

  function updatePickups(dt) {
    const p = state.player;
    for (let i = 0; i < MAX_PICKUPS; i++) {
      const pk = pickups[i];
      if (!pk.active) continue;
      pk.life -= dt;
      if (pk.life <= 0) { pk.active = false; continue; }
      pk.vy = Math.min(480, pk.vy + 900 * dt);
      pk.y += pk.vy * dt;
      if (pointInSolid(pk.x, pk.y + 10) || hasFloorBelow(pk.x, pk.y + 10)) {
        pk.vy = 0;
      }
      if (rectOverlap(p.x, p.y, p.w, p.h, pk.x - 12, pk.y - 12, 24, 24)) {
        if (pk.kind === "arrow") {
          state.ammo.bow = Math.min(CFG.WEAPONS.bow.maxAmmo, (state.ammo.bow || 0) + pk.amount);
        } else if (pk.kind === "bomb") {
          state.ammo.bomb = Math.min(CFG.WEAPONS.bomb.maxAmmo, (state.ammo.bomb || 0) + pk.amount);
        } else if (pk.kind === "flintlock") {
          state.ammo.flintlock = Math.min(CFG.WEAPONS.flintlock.maxAmmo, (state.ammo.flintlock || 0) + pk.amount);
        } else if (pk.kind === "heart") {
          p.hp = Math.min(p.maxHp, p.hp + pk.amount);
          renderHearts();
        }
        renderWeaponHud();
        SOUND.play("pickup");
        spawnBurst(pk.x, pk.y, 10, pk.kind === "heart" ? "#ff4d5a" : "#70f7ff", 95, 2.5);
        pk.active = false;
      }
    }
  }

  function updateParticles(dt) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = particles[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) { pt.active = false; continue; }
      pt.vy += 240 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  /* ------------------------------------------------------------------------
     RENDERING (4 UNIQUE PHASE MAPS + TELEGRAPH VISUALS + PICKUPS)
     ------------------------------------------------------------------------ */
  function drawSprite(holder, x, y, w, h, flipX, alpha) {
    if (!holder || !holder.ready || !holder.img) return;
    ctx.save();
    if (alpha !== undefined && alpha < 1) ctx.globalAlpha = alpha;
    if (flipX) {
      ctx.translate(Math.round(x + w), Math.round(y));
      ctx.scale(-1, 1);
      ctx.drawImage(holder.img, 0, 0, w, h);
    } else {
      ctx.drawImage(holder.img, Math.round(x), Math.round(y), w, h);
    }
    ctx.restore();
  }

  function drawTitleOrIntroScene() {
    if (state.mode === "INTRO") {
      const beat = CFG.STORY.introBeats[state.introIndex] || CFG.STORY.introBeats[0];
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, "#0b132b"); sky.addColorStop(0.65, "#1c2541"); sky.addColorStop(1, "#2a3b4c");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);

      ctx.fillStyle = "#e8f6ff";
      for (let i = 0; i < 36; i++) {
        const sx = (i * 97) % VW; const sy = (i * 53) % 210;
        if (Math.sin(state.time * 3 + i) > -0.3) ctx.fillRect(sx, sy, 3, 3);
      }

      ctx.fillStyle = "#182624"; ctx.fillRect(0, 350, VW, 190);
      ctx.fillStyle = "#2b211a"; ctx.fillRect(144, 248, 192, 120);
      ctx.fillStyle = "#4d3625";
      ctx.beginPath(); ctx.moveTo(120, 252); ctx.lineTo(240, 176); ctx.lineTo(360, 252); ctx.fill();
      ctx.fillStyle = "#ffb703"; ctx.fillRect(216, 288, 44, 36);
      ctx.fillStyle = "#4d3625"; ctx.fillRect(236, 288, 4, 36); ctx.fillRect(216, 304, 44, 4);

      drawSprite(ASSETS.sprites.neon, 412, 304, 36, 68, false);

      if (beat.scene === "portal" || beat.scene === "portal_flash") {
        const px = 620, py = 296;
        const r = beat.scene === "portal_flash" ? 115 + Math.sin(state.time * 12) * 14 : 68 + Math.sin(state.time * 8) * 10;
        ctx.drawImage(ASSETS.cyanGlow, px - r * 1.4, py - r * 1.4, r * 2.8, r * 2.8);
        ctx.strokeStyle = "#70f7ff"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(px, py, r * 0.55, r * 0.85, 0, 0, Math.PI * 2); ctx.stroke();
      }
      return;
    }

    const bg = ASSETS.maps.phase1;
    if (bg && bg.ready) ctx.drawImage(bg.img, 0, 0, VW, VH);
    else { ctx.fillStyle = "#0e1622"; ctx.fillRect(0, 0, VW, VH); }
    drawSprite(ASSETS.sprites.neon, 210, 264, 32, 58, false);
    if (state.mode === "ENDING") drawSprite(ASSETS.sprites.gardevoir, 260, 252, 40, 70, false);
  }

  function renderWorld() {
    let sx = 0, sy = 0;
    if (state.shakeTime > 0) {
      sx = Math.round((Math.random() - 0.5) * state.shakeMag * 2);
      sy = Math.round((Math.random() - 0.5) * state.shakeMag * 2);
    }

    ctx.save();
    ctx.translate(sx, sy);

    // 1. UNIQUE PHASE MAP IMAGE (Phase 1 / Phase 2 / Phase 3 / Boss!)
    const bgHolder = ASSETS.maps[state.phase.mapKey];
    if (bgHolder && bgHolder.ready) ctx.drawImage(bgHolder.img, 0, 0, VW, VH);
    else { ctx.fillStyle = "#0e1622"; ctx.fillRect(0, 0, VW, VH); }

    // 2. Flickering torch glow over this phase's exact torches
    const geo = state.geo;
    for (let i = 0; i < geo.torches.length; i++) {
      const t = geo.torches[i];
      ctx.globalAlpha = 0.5 + Math.sin(state.time * 12 + i * 2) * 0.15;
      ctx.drawImage(ASSETS.torchGlow, t.x - 55, t.y - 55);
    }
    ctx.globalAlpha = 1;

    // 3. Glowing Cyan Exit Portal Doorway (for Phases 1, 2, 3)
    if (!state.phase.isBossRoom && geo.exitDoor) {
      const d = geo.exitDoor;
      const cx = d.x + d.w * 0.5;
      const cy = d.y + d.h * 0.5;
      ctx.globalAlpha = 0.78 + Math.sin(state.time * 5) * 0.2;
      ctx.drawImage(ASSETS.cyanGlow, cx - 64, cy - 64, 128, 128);
      ctx.globalAlpha = 1;

      const bob = Math.sin(state.time * 4) * 3;
      ctx.fillStyle = "rgba(10, 18, 28, 0.9)";
      ctx.fillRect(d.x - 16, d.y - 26 + bob, 72, 19);
      ctx.strokeStyle = "#00e5ff"; ctx.lineWidth = 1.5;
      ctx.strokeRect(d.x - 16, d.y - 26 + bob, 72, 19);
      ctx.fillStyle = "#9df8ff"; ctx.font = "bold 11px monospace";
      ctx.fillText("PHASE ▶", d.x - 8, d.y - 13 + bob);
    }

    // 4. Gardevoir on Boss Shrine Pedestal
    if (state.phase.isBossRoom && state.phase.gardevoirPos) {
      const gp = state.phase.gardevoirPos;
      const bob = Math.sin(state.time * 3) * 2;
      drawSprite(ASSETS.sprites.gardevoir, gp.x, gp.y + bob, 40, 70, false);
      if (!state.gardevoirFreed) {
        ctx.drawImage(ASSETS.cyanGlow, gp.x - 42, gp.y - 30, 124, 124);
        ctx.strokeStyle = "rgba(0, 229, 255, 0.92)";
        ctx.fillStyle = "rgba(0, 229, 255, 0.16)";
        ctx.lineWidth = 2.5;
        ctx.fillRect(gp.x - 8, gp.y - 6, 56, 80);
        ctx.strokeRect(gp.x - 8, gp.y - 6, 56, 80);
      }
    }

    // 5. Helper NPCs
    for (let i = 0; i < state.npcs.length; i++) {
      const npc = state.npcs[i];
      ctx.fillStyle = "rgba(0,0,0,0.42)";
      ctx.beginPath(); ctx.ellipse(npc.x + npc.w * 0.5, npc.y + npc.h, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
      drawSprite(ASSETS.sprites["npc_" + npc.id], npc.x, npc.y, npc.w, npc.h, false);
      if (state.nearNpc === npc) {
        ctx.fillStyle = "rgba(10, 18, 28, 0.92)";
        ctx.fillRect(npc.x - 16, npc.y - 24, 64, 18);
        ctx.strokeStyle = "#ffb703"; ctx.lineWidth = 1.5;
        ctx.strokeRect(npc.x - 16, npc.y - 24, 64, 18);
        ctx.fillStyle = "#ffe28a"; ctx.font = "bold 11px monospace";
        ctx.fillText("E TALK", npc.x - 6, npc.y - 11);
      }
    }

    // 6. Dropped Ammo & Heart Pickups
    for (let i = 0; i < MAX_PICKUPS; i++) {
      const pk = pickups[i];
      if (!pk.active) continue;
      const bob = Math.sin(state.time * 6 + i) * 3;
      ctx.fillStyle = pk.kind === "heart" ? "#ff4d5a" : pk.kind === "bomb" ? "#ff9f43" : pk.kind === "flintlock" ? "#d9f6ff" : "#ffe28a";
      ctx.beginPath(); ctx.arc(pk.x, pk.y + bob, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#0b121c"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#0b121c"; ctx.font = "bold 9px monospace";
      const lbl = pk.kind === "heart" ? "+" : pk.kind === "bomb" ? "B" : pk.kind === "flintlock" ? "F" : "A";
      ctx.fillText(lbl, pk.x - 3, pk.y + 3 + bob);
    }

    // 7. Enemies + Clear Visual Attack Telegraph Glow!
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.dead) continue;
      const bob = (e.behavior === "butterfree" || e.behavior === "zubat" || e.behavior === "haunter" || e.behavior === "charizard")
        ? Math.sin(e.timer * 7) * 4
        : Math.abs(Math.sin(e.timer * 10)) * -3;

      if (e.aiState === "telegraph") {
        ctx.drawImage(ASSETS.telegraphGlow, e.x + e.w * 0.5 - 42, e.y + e.h * 0.5 - 42);
        ctx.fillStyle = "#ff4d5a";
        ctx.font = "bold 16px monospace";
        ctx.fillText("!", e.x + e.w * 0.5 - 4, e.y - 12);
      }

      drawSprite(ASSETS.sprites[e.type], e.x, e.y + bob, e.w, e.h, e.facing > 0, e.hitFlash > 0 ? 0.5 : 1);

      if (e.behavior !== "charizard" && e.hp < e.maxHp) {
        ctx.fillStyle = "#121820"; ctx.fillRect(e.x, e.y - 10, e.w, 5);
        ctx.fillStyle = "#ff4d5a"; ctx.fillRect(e.x, e.y - 10, Math.max(2, (e.hp / e.maxHp) * e.w), 5);
      }
    }

    // 8. Player (Neon)
    const p = state.player;
    const blink = p.invuln > 0 && (Math.floor(state.time * 18) & 1);
    if (!blink) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath(); ctx.ellipse(p.x + p.w * 0.5, p.y + p.h, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
      const runBob = p.onGround && Math.abs(p.vx) > 20 ? Math.abs(Math.sin(p.animTimer)) * -4 : 0;
      drawSprite(ASSETS.sprites.neon, p.x - 2, p.y - 2 + runBob, 32, 56, p.facing < 0);
    }

    // 9. Aim-and-Release Parabolic Trajectory Preview
    if (state.aim.active && state.mode === "PLAYING") {
      const w = CFG.WEAPONS[state.currentWeapon];
      const hasAmmo = (state.ammo[w.id] || 0) > 0;
      const power = Math.max(0.35, Math.min(1, state.aim.power));
      const speed = w.minSpeed + (w.maxSpeed - w.minSpeed) * power;
      const vx = Math.cos(state.aim.angle) * speed;
      const vy = Math.sin(state.aim.angle) * speed;
      const ox = p.x + p.w * 0.5 + Math.cos(state.aim.angle) * 14;
      const oy = p.y + p.h * 0.42 + Math.sin(state.aim.angle) * 10;

      for (let step = 1; step <= 12; step++) {
        const t = step * 0.045;
        const dx = ox + vx * t;
        const dy = oy + vy * t + 0.5 * w.gravity * t * t;
        if (pointInSolid(dx, dy)) break;
        ctx.fillStyle = !hasAmmo ? "#ff4d5a" : (step % 2 === 0 ? "#00e5ff" : w.color);
        ctx.globalAlpha = Math.max(0.28, 1 - step * 0.065);
        ctx.beginPath(); ctx.arc(dx, dy, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 10. Projectiles
    for (let i = 0; i < MAX_PROJ; i++) {
      const pr = projectiles[i];
      if (!pr.active) continue;
      if (pr.kind === "arrow") {
        ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = "#c98b49"; ctx.fillRect(-12, -2, 20, 4);
        ctx.fillStyle = "#eef6ff"; ctx.fillRect(6, -3.5, 6, 7);
        ctx.restore();
      } else if (pr.kind === "bomb") {
        ctx.fillStyle = "#1c222b"; ctx.beginPath(); ctx.arc(pr.x, pr.y, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#5c6b7a"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = "#ff9f43"; ctx.fillRect(pr.x - 2, pr.y - 12, 4, 5);
      } else if (pr.kind === "bullet") {
        ctx.fillStyle = "#ffffff"; ctx.fillRect(pr.x - 6, pr.y - 2.5, 12, 5);
      } else if (pr.kind === "bonemerang") {
        ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(state.time * 18);
        ctx.fillStyle = "#f2eee2"; ctx.fillRect(-11, -3, 22, 6);
        ctx.restore();
      } else if (pr.kind === "spore") {
        ctx.fillStyle = "#ffe066"; ctx.beginPath(); ctx.arc(pr.x, pr.y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#c77dff"; ctx.beginPath(); ctx.arc(pr.x, pr.y, 3, 0, Math.PI * 2); ctx.fill();
      } else if (pr.kind === "shadow") {
        ctx.fillStyle = "#b56bff"; ctx.beginPath(); ctx.arc(pr.x, pr.y, 8.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(pr.x, pr.y, 3.5, 0, Math.PI * 2); ctx.fill();
      } else if (pr.kind === "fire") {
        ctx.fillStyle = "#ff6a00"; ctx.beginPath(); ctx.arc(pr.x, pr.y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffe066"; ctx.beginPath(); ctx.arc(pr.x, pr.y, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 11. Particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = particles[i];
      if (!pt.active) continue;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     MAIN 60 FPS LOOP & INPUT BINDINGS
     ------------------------------------------------------------------------ */
  let lastTs = 0;
  let accum = 0;

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    state.time += rawDt;

    if (state.mode === "PLAYING") {
      accum += rawDt;
      while (accum >= FIXED_DT) {
        updatePlaying(FIXED_DT);
        jumpJustPressed = false;
        interactJustPressed = false;
        accum -= FIXED_DT;
      }
      renderWorld();
    } else if (state.mode === "DIALOGUE" || state.mode === "PAUSED" || state.mode === "GAMEOVER") {
      if (state.phase) renderWorld();
    } else {
      drawTitleOrIntroScene();
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) e.preventDefault();
    SOUND.ensure();

    if (state.mode === "INTRO") { if (code === "Space" || code === "Enter") advanceIntro(); return; }
    if (state.mode === "DIALOGUE") { if (code === "Space" || code === "Enter" || code === "KeyE") advanceDialogue(); return; }
    if (code === "Escape") {
      if (state.mode === "PLAYING") { state.mode = "PAUSED"; syncOverlays(); }
      else if (state.mode === "PAUSED") { state.mode = "PLAYING"; syncOverlays(); }
      return;
    }
    if (state.mode !== "PLAYING") return;

    if (code === "ArrowLeft" || code === "KeyA") keys.left = true;
    if (code === "ArrowRight" || code === "KeyD") keys.right = true;
    if (code === "ArrowUp" || code === "KeyW") { if (!keys.up) jumpJustPressed = true; keys.up = true; keys.jump = true; }
    if (code === "Space") { if (!keys.jump) jumpJustPressed = true; keys.jump = true; }
    if (code === "ArrowDown" || code === "KeyS") keys.down = true;
    if (code === "KeyE" || code === "KeyF") interactJustPressed = true;

    if (code === "Digit1") selectWeapon("bow");
    if (code === "Digit2") selectWeapon("bomb");
    if (code === "Digit3") selectWeapon("flintlock");
    if (code === "KeyQ") cycleWeapon();

    if ((code === "KeyJ" || code === "Enter") && !keys.aimKey) {
      keys.aimKey = true;
      state.aim.active = true;
      state.aim.source = "key";
      state.aim.angle = state.player.facing >= 0 ? -0.35 : Math.PI + 0.35;
      state.aim.power = 0.65;
      SOUND.play("bowDraw");
    }
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") keys.left = false;
    if (code === "ArrowRight" || code === "KeyD") keys.right = false;
    if (code === "ArrowUp" || code === "KeyW") { keys.up = false; keys.jump = false; }
    if (code === "Space") keys.jump = false;
    if (code === "ArrowDown" || code === "KeyS") keys.down = false;

    if ((code === "KeyJ" || code === "Enter") && keys.aimKey) {
      keys.aimKey = false;
      if (state.aim.active && state.aim.source === "key" && state.mode === "PLAYING") fireAimedWeapon();
      state.aim.active = false;
      state.aim.source = "none";
    }
  });

  function updateMouseAim(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * VW;
    const vy = ((clientY - rect.top) / rect.height) * VH;
    const ox = state.player.x + state.player.w * 0.5;
    const oy = state.player.y + state.player.h * 0.42;
    const dx = vx - ox;
    const dy = vy - oy;
    state.aim.angle = Math.atan2(dy, dx);
    state.aim.power = Math.max(0.38, Math.min(1, Math.hypot(dx, dy) / 260));
    state.player.facing = dx >= 0 ? 1 : -1;
  }

  canvas.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || state.mode !== "PLAYING") return;
    SOUND.ensure();
    state.aim.active = true;
    state.aim.source = "mouse";
    updateMouseAim(e.clientX, e.clientY);
    SOUND.play("bowDraw");
  });

  window.addEventListener("mousemove", (e) => {
    if (state.aim.active && state.aim.source === "mouse" && state.mode === "PLAYING") updateMouseAim(e.clientX, e.clientY);
  });

  window.addEventListener("mouseup", () => {
    if (state.aim.active && state.aim.source === "mouse") {
      if (state.mode === "PLAYING") fireAimedWeapon();
      state.aim.active = false;
      state.aim.source = "none";
    }
  });

  function bindTouchKey(btn, keyName) {
    const down = (ev) => {
      ev.preventDefault(); state.isTouchDevice = true; SOUND.ensure(); btn.classList.add("pressed");
      if (keyName === "jump") { if (!keys.jump) jumpJustPressed = true; keys.jump = true; }
      else { keys[keyName] = true; }
    };
    const up = (ev) => { ev.preventDefault(); btn.classList.remove("pressed"); keys[keyName] = false; };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("pointerleave", up);
  }

  document.querySelectorAll(".touch-btn[data-key]").forEach((btn) => bindTouchKey(btn, btn.dataset.key));

  let aimPointerId = null;
  function updateTouchAim(clientX, clientY) {
    const rect = ui.touchAimPad.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx; let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    ui.aimPadKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    if (dist > 6) {
      state.aim.angle = Math.atan2(dy, dx);
      state.aim.power = Math.max(0.4, Math.min(1, dist / maxR));
      state.player.facing = dx >= 0 ? 1 : -1;
    } else {
      state.aim.angle = state.player.facing >= 0 ? -0.3 : Math.PI + 0.3;
      state.aim.power = 0.65;
    }
  }

  ui.touchAimPad.addEventListener("pointerdown", (e) => {
    if (state.mode !== "PLAYING") return;
    e.preventDefault(); state.isTouchDevice = true; SOUND.ensure();
    aimPointerId = e.pointerId; ui.touchAimPad.setPointerCapture(aimPointerId);
    state.aim.active = true; state.aim.source = "touch";
    updateTouchAim(e.clientX, e.clientY); SOUND.play("bowDraw");
  });
  ui.touchAimPad.addEventListener("pointermove", (e) => {
    if (e.pointerId !== aimPointerId || !state.aim.active) return;
    e.preventDefault(); updateTouchAim(e.clientX, e.clientY);
  });
  const endTouchAim = (e) => {
    if (e.pointerId !== aimPointerId) return;
    e.preventDefault(); aimPointerId = null; ui.aimPadKnob.style.transform = "translate(0px, 0px)";
    if (state.aim.active && state.mode === "PLAYING") fireAimedWeapon();
    state.aim.active = false; state.aim.source = "none";
  };
  ui.touchAimPad.addEventListener("pointerup", endTouchAim);
  ui.touchAimPad.addEventListener("pointercancel", endTouchAim);

  ui.btnContinue.addEventListener("click", () => { SOUND.ensure(); continueFromSave(); });
  ui.btnNewGame.addEventListener("click", () => { SOUND.ensure(); startIntro(); });
  ui.btnResetSave.addEventListener("click", () => { ui.resetConfirm.classList.remove("hidden"); });
  ui.btnResetNo.addEventListener("click", () => { ui.resetConfirm.classList.add("hidden"); });
  ui.btnResetYes.addEventListener("click", () => { clearSaveData(); updateTitleButtons(); });

  ui.btnIntroNext.addEventListener("click", advanceIntro);
  ui.btnIntroSkip.addEventListener("click", beginNewGameplay);
  ui.btnDialogueNext.addEventListener("click", advanceDialogue);

  ui.btnMute.addEventListener("click", () => {
    const muted = SOUND.toggleMute();
    ui.btnMute.textContent = muted ? "SFX OFF" : "SFX ON";
  });
  ui.btnPause.addEventListener("click", () => {
    if (state.mode === "PLAYING") { state.mode = "PAUSED"; syncOverlays(); }
    else if (state.mode === "PAUSED") { state.mode = "PLAYING"; syncOverlays(); }
  });
  ui.btnResume.addEventListener("click", () => { state.mode = "PLAYING"; syncOverlays(); });
  ui.btnRetryCheckpoint.addEventListener("click", () => {
    state.player.hp = state.player.maxHp; state.mode = "PLAYING"; loadPhase(state.phaseIndex); syncOverlays();
  });
  ui.btnToTitle.addEventListener("click", () => { SOUND.stopBgm(); state.mode = "TITLE"; updateTitleButtons(); syncOverlays(); });
  ui.btnGameoverRetry.addEventListener("click", () => {
    state.player.hp = state.player.maxHp; state.mode = "PLAYING"; loadPhase(state.phaseIndex); syncOverlays();
  });
  ui.btnGameoverTitle.addEventListener("click", () => { SOUND.stopBgm(); state.mode = "TITLE"; updateTitleButtons(); syncOverlays(); });
  ui.btnEndingTitle.addEventListener("click", () => { SOUND.stopBgm(); state.mode = "TITLE"; updateTitleButtons(); syncOverlays(); });
  ui.btnEndingReplay.addEventListener("click", () => { startIntro(); });

  ui.weaponPills.forEach((pill) => pill.addEventListener("click", () => selectWeapon(pill.dataset.weapon)));
  ui.btnTouchWeapon.addEventListener("click", cycleWeapon);
  ui.btnTouchTalk.addEventListener("click", () => { if (state.nearNpc) interactWithNpc(state.nearNpc); });

  window.addEventListener("resize", syncOverlays);
  window.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") { state.isTouchDevice = true; syncOverlays(); }
  }, { passive: true });

  window.__GAME_QA__ = {
    getState: () => ({
      mode: state.mode,
      phaseIndex: state.phaseIndex,
      mapKey: state.phase ? state.phase.mapKey : null,
      hp: state.player.hp,
      ammo: Object.assign({}, state.ammo),
      weapons: state.unlockedWeapons.slice(),
      bossHp: state.boss ? state.boss.hp : null
    }),
    jumpToPhase: (idx) => {
      state.mode = "PLAYING";
      if (idx >= 1 && !state.unlockedWeapons.includes("bomb")) {
        state.unlockedWeapons.push("bomb");
        state.ammo.bomb = CFG.WEAPONS.bomb.startAmmo;
      }
      if (idx >= 2 && !state.unlockedWeapons.includes("flintlock")) {
        state.unlockedWeapons.push("flintlock");
        state.ammo.flintlock = CFG.WEAPONS.flintlock.startAmmo;
      }
      loadPhase(idx);
      syncOverlays();
    },
    walkToExitDoor: () => {
      if (state.geo && state.geo.exitDoor) {
        state.player.x = state.geo.exitDoor.x + 12;
        state.player.y = state.geo.exitDoor.y + 20;
      }
    },
    fireOnce: () => {
      state.aim.active = true;
      state.aim.angle = -0.25;
      state.aim.power = 0.75;
      fireAimedWeapon();
      state.aim.active = false;
    },
    defeatBossForQA: () => { if (state.boss) damageEnemy(state.boss, 9999, 1); }
  };

  updateTitleButtons();
  syncOverlays();
  requestAnimationFrame(frame);
})();
