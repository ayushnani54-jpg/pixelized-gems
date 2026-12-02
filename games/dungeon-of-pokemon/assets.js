/* ==========================================================================
   DUNGEON OF POKÉMON — 4 Unique Phase Maps, 15 16-Bit Sprites & Audio Engine
   ========================================================================== */

window.GAME_ASSETS = (function () {
  "use strict";

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

  function buildGlowSprite(size, innerColor, midColor) {
    const { c, ctx } = makeCanvas(size, size);
    const half = size * 0.5;
    const g = ctx.createRadialGradient(half, half, 4, half, half, half);
    g.addColorStop(0, innerColor);
    if (midColor) g.addColorStop(0.5, midColor);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  function loadImageAsset(key, fallbackPath) {
    const holder = { img: null, ready: false };
    const img = new Image();
    img.onload = () => { holder.img = img; holder.ready = true; };
    const embedded = window.__EMBEDDED_ASSETS__ && window.__EMBEDDED_ASSETS__[key];
    img.src = embedded || fallbackPath;
    return holder;
  }

  function drawPortrait(canvas, who, assets) {
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bg.addColorStop(0, "#1d2d40");
    bg.addColorStop(1, "#0b121c");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const map = {
      neon: assets.sprites.neon,
      gardevoir: assets.sprites.gardevoir,
      mira: assets.sprites.npc_mira,
      bram: assets.sprites.npc_bram,
      orin: assets.sprites.npc_orin
    };
    const holder = map[who] || assets.sprites.npc_mira;
    if (holder && holder.ready && holder.img) {
      const im = holder.img;
      const srcH = Math.min(im.height, Math.round(im.width * 1.15));
      const scale = Math.min((canvas.width - 8) / im.width, (canvas.height - 6) / srcH);
      const dw = im.width * scale;
      const dh = srcH * scale;
      ctx.drawImage(im, 0, 0, im.width, srcH, (canvas.width - dw) * 0.5, 4, dw, dh);
    }
  }

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.bgmTimer = null;
      this.bgmMode = "none";
      this.step = 0;
    }

    ensure() {
      if (this.muted) return false;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
      }
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return true;
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted) this.stopBgm();
      else { this.ensure(); if (this.bgmMode !== "none") this.startBgm(this.bgmMode); }
      return this.muted;
    }

    tone(freq, dur, type, vol, slideTo) {
      if (!this.ensure()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || "square";
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol || 0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.01);
    }

    filteredNoise(dur, vol, filterType, freqStart, freqEnd) {
      if (!this.ensure()) return;
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 0.7);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType || "bandpass";
      filter.frequency.setValueAtTime(freqStart || 900, t);
      if (freqEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), t + dur);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
    }

    play(sfx) {
      if (this.muted) return;
      switch (sfx) {
        case "jump":         this.tone(240, 0.12, "square", 0.06, 480); break;
        case "bowDraw":      this.tone(160, 0.07, "triangle", 0.04, 240); break;
        case "emptyClick":   this.tone(130, 0.05, "square", 0.06, 95); break;
        case "arrow":        this.tone(520, 0.09, "triangle", 0.09, 195); this.filteredNoise(0.09, 0.08, "highpass", 2200, 900); break;
        case "bombThrow":    this.tone(230, 0.12, "triangle", 0.08, 125); break;
        case "explode":      this.filteredNoise(0.38, 0.22, "lowpass", 1100, 120); this.tone(115, 0.32, "sawtooth", 0.13, 34); break;
        case "flintlock":    this.filteredNoise(0.18, 0.22, "bandpass", 1800, 260); this.tone(420, 0.1, "square", 0.11, 82); break;
        case "fireball":     this.filteredNoise(0.28, 0.18, "bandpass", 1400, 320); this.tone(190, 0.22, "sawtooth", 0.09, 95); break;
        case "flamethrower": this.filteredNoise(0.45, 0.2, "bandpass", 1200, 240); this.tone(130, 0.38, "sawtooth", 0.08, 70); break;
        case "bossSwoop":    this.filteredNoise(0.32, 0.16, "bandpass", 420, 960); this.tone(150, 0.24, "triangle", 0.08, 72); break;
        case "boneThrow":    this.tone(360, 0.11, "square", 0.06, 520); break;
        case "shadowCast":   this.tone(480, 0.18, "sine", 0.08, 210); this.tone(320, 0.18, "triangle", 0.05, 590); break;
        case "telegraph":    this.tone(620, 0.08, "square", 0.05, 880); break;
        case "pickup":       this.tone(520, 0.07, "triangle", 0.08, 780); break;
        case "hit":          this.tone(210, 0.08, "square", 0.09, 90); this.filteredNoise(0.06, 0.08, "highpass", 1200, 500); break;
        case "enemyDefeat":  this.tone(330, 0.08, "triangle", 0.08, 440); setTimeout(() => this.tone(520, 0.12, "triangle", 0.08, 660), 65); break;
        case "hurt":         this.tone(175, 0.19, "sawtooth", 0.11, 70); break;
        case "chest":        this.tone(440, 0.09, "triangle", 0.08); setTimeout(() => this.tone(660, 0.14, "triangle", 0.08), 80); break;
        case "talk":         this.tone(520, 0.04, "triangle", 0.04); break;
        case "portal":       this.tone(220, 0.45, "sine", 0.08, 660); break;
        case "roar":         this.filteredNoise(0.38, 0.19, "bandpass", 680, 180); this.tone(155, 0.36, "sawtooth", 0.13, 58); break;
      }
    }

    startBgm(mode) {
      this.bgmMode = mode;
      this.stopBgm();
      if (this.muted || mode === "none") return;
      const melodies = {
        dungeon: [220, 0, 261.6, 293.7, 329.6, 0, 293.7, 246.9, 220, 0, 196, 220, 261.6, 0, 196, 164.8],
        boss:    [146.8, 146.8, 220, 174.6, 164.8, 146.8, 261.6, 220, 146.8, 174.6, 220, 293.7, 261.6, 220, 196, 164.8],
        story:   [261.6, 0, 329.6, 392, 440, 0, 392, 329.6, 293.7, 0, 329.6, 392, 523.2, 0, 392, 329.6]
      };
      const notes = melodies[mode] || melodies.dungeon;
      const tempo = mode === "boss" ? 170 : 270;
      this.step = 0;
      this.bgmTimer = setInterval(() => {
        if (this.muted || !this.ctx || this.ctx.state !== "running") return;
        const n = notes[this.step % notes.length];
        if (n > 0) this.tone(n, (tempo / 1000) * 0.78, "triangle", mode === "boss" ? 0.045 : 0.032);
        if (this.step % 4 === 0) this.tone(n ? n / 2 : 110, 0.22, "sine", 0.03);
        this.step++;
      }, tempo);
    }

    stopBgm() {
      if (this.bgmTimer) { clearInterval(this.bgmTimer); this.bgmTimer = null; }
    }
  }

  function createAll() {
    const names = [
      "neon", "gardevoir", "npc_mira", "npc_bram", "npc_orin",
      "butterfree", "zubat", "rattata", "marowak", "meowth",
      "onix", "haunter", "graveler", "houndoom", "charizard"
    ];
    const sprites = {};
    for (const n of names) {
      sprites[n] = loadImageAsset(`sprite_${n}`, `assets/sprites/${n}.png`);
    }

    const maps = {
      phase1: loadImageAsset("bg_phase1", "assets/bg/map_phase1.jpg"),
      phase2: loadImageAsset("bg_phase2", "assets/bg/map_phase2.jpg"),
      phase3: loadImageAsset("bg_phase3", "assets/bg/map_phase3.jpg"),
      boss:   loadImageAsset("bg_boss",   "assets/bg/map_boss.jpg")
    };

    const bundle = {
      maps,
      sprites,
      cyanGlow: buildGlowSprite(128, "rgba(0,229,255,0.48)", "rgba(0,229,255,0.14)"),
      torchGlow: buildGlowSprite(110, "rgba(255,183,3,0.28)", "rgba(255,106,0,0.08)"),
      telegraphGlow: buildGlowSprite(84, "rgba(255,70,70,0.52)", "rgba(255,180,30,0.16)"),
      sound: new SoundEngine(),
      drawPortrait: (canvas, who) => drawPortrait(canvas, who, bundle)
    };
    return bundle;
  }

  return { createAll };
})();
