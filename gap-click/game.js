(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // HUD & UI elements
  const scoreEl = document.getElementById('score-val');
  const speedEl = document.getElementById('speed-val');
  const bestEl = document.getElementById('best-val');
  const hudShapeSvg = document.getElementById('hud-shape-svg');
  const hudShapeName = document.getElementById('hud-shape-name');
  const shapePill = document.getElementById('shape-pill');
  const shiftPreview = document.getElementById('shift-preview');
  const shiftDots = Array.from(document.querySelectorAll('#shift-dots .shift-dot'));
  const nextShapeSvg = document.getElementById('next-shape-svg');
  const modesBtn = document.getElementById('modes-btn');
  const pauseBtn = document.getElementById('pause-btn');
  const muteBtn = document.getElementById('mute-btn');
  const stageWrap = document.getElementById('stage-wrap');
  const slowmoVignette = document.getElementById('slowmo-vignette');
  const feverVignette = document.getElementById('fever-vignette');
  const shadowVignette = document.getElementById('shadow-vignette');
  const phasePill = document.getElementById('phase-pill');
  const wavePill = document.getElementById('wave-pill');
  const streakPill = document.getElementById('streak-pill');
  const shieldPill = document.getElementById('shield-pill');
  const focusBtn = document.getElementById('focus-btn');
  const focusFill = document.getElementById('focus-fill');
  const countdownOverlay = document.getElementById('countdown-overlay');
  const countdownNum = document.getElementById('countdown-num');
  const overlay = document.getElementById('overlay');
  const overlayKicker = document.getElementById('overlay-kicker');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayDesc = document.getElementById('overlay-desc');
  const overlayBadges = document.getElementById('overlay-badges');
  const newBestBadge = document.getElementById('new-best-badge');
  const medalBadge = document.getElementById('medal-badge');
  const overlayScoreBox = document.getElementById('overlay-score-box');
  const finalScoreEl = document.getElementById('final-score');
  const finalWallsEl = document.getElementById('final-walls');
  const finalStreakEl = document.getElementById('final-streak');
  const finalSpeedEl = document.getElementById('final-speed');
  const finalBestEl = document.getElementById('final-best');
  const overlayHint = document.getElementById('overlay-hint');
  const modeGrid = document.getElementById('mode-grid');
  const startBtn = document.getElementById('start-btn');
  const restartBtn = document.getElementById('restart-btn');
  const chooseTypeBtn = document.getElementById('choose-type-btn');
  const unlockBanner = document.getElementById('unlock-banner');
  const bannerTag = document.getElementById('banner-tag');
  const bannerName = document.getElementById('banner-name');
  const controlsBar = document.getElementById('controls-bar');
  const lane4Btn = document.getElementById('lane4-btn');
  const hexBtn = document.getElementById('hex-btn');
  const steerLeftBtn = document.getElementById('steer-left');
  const steerRightBtn = document.getElementById('steer-right');

  const modeCards = Array.from(document.querySelectorAll('.mode-card'));
  const laneButtons = Array.from(document.querySelectorAll('.lane-btn'));
  const shapeButtons = Array.from(document.querySelectorAll('.shape-btn'));

  // Canvas & Elevated 3D Camera constants
  const DESKTOP_W = 760;
  const DESKTOP_H = 460;
  const DESKTOP_FOCAL = 430;
  let W = DESKTOP_W;
  let H = DESKTOP_H;
  let CX = W / 2;
  let HORIZON_Y = H * 0.21;
  const CAM_Y = 2.15;
  let FOCAL = DESKTOP_FOCAL;
  let uiScale = 1;
  const WALL_DEPTH = 0.28;
  const PLAYER_Z = 2.65;
  const SPAWN_Z = 26.5;

  function isTouchDevice() {
    return window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  }

  function resizeCanvas() {
    const rect = stageWrap.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const aspect = rect.width / rect.height;

    if (aspect >= 1.35) {
      W = DESKTOP_W;
      H = DESKTOP_H;
      CX = W / 2;
      FOCAL = DESKTOP_FOCAL;
      HORIZON_Y = H * 0.21;
    } else {
      W = Math.round(rect.width);
      H = Math.round(rect.height);
      CX = W / 2;
      const focalByW = (W * 0.86 * PLAYER_Z) / 3.3;
      const focalByH = (H * 0.72 * PLAYER_Z) / CAM_Y;
      FOCAL = Math.min(focalByW, focalByH);
      const floorDrop = CAM_Y * (FOCAL / PLAYER_Z);
      HORIZON_Y = Math.max(H * 0.18, Math.min(H * 0.36, H * 0.88 - floorDrop));
    }

    uiScale = FOCAL / DESKTOP_FOCAL;

    const targetW = Math.round(W * dpr);
    const targetH = Math.round(H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // 20-Wall Act Thresholds
  const ACT_THRESHOLDS = {
    EXPANSION: 21, // Act 2: 21–40 (Hexagon, Orbs/Wildcards, Shield)
    AGENCY: 41,    // Act 3: 41–60 (Focus Slow-Mo, Burst pairs, Fever 2x)
    MUTATIONS: 61, // Act 4: 61–80 (Shifting holes / Morphing walls)
    SHADOW: 81,    // Act 5: 81–100 (Monochrome / Shadow waves)
    ENDLESS: 101,  // Act 6: 101+ (Endless Mastery)
  };

  const AUTO_SLOW_RAMP = 0.75;
  const AUTO_SLOW_FACTOR = 0.36;
  const FOCUS_SLOW_FACTOR = 0.42;
  const FOCUS_MIN_ACTIVATE = 35;
  const FOCUS_DRAIN_PER_SEC = 36;
  const SHIELD_STREAK_STEP = 20;
  const FEVER_STREAK_REQ = 10;
  const CLUTCH_WINDOW_SEC = 0.36;

  const MODE_META = {
    v2: {
      name: 'LANE STEER',
      difficulty: 'NORMAL',
      hint: 'Steer: <kbd>1</kbd>–<kbd>4</kbd> / <kbd>←</kbd> <kbd>→</kbd> or click track &nbsp;•&nbsp; Pause: <kbd>P</kbd> / <kbd>Esc</kbd>',
      touchHint: 'Tap lane buttons or slide on track to steer',
      trackW: 3.3,
      wallH: 0.82,
      wallSpacing: 7.4,
      baseSpeed: 4.3,
      clickableCanvas: true,
    },
    v3: {
      name: 'DUAL SHIFT',
      difficulty: 'HARD',
      hint: 'Steer: <kbd>←</kbd> <kbd>→</kbd> / <kbd>A</kbd> <kbd>D</kbd> &nbsp;•&nbsp; Shape: <kbd>1</kbd>–<kbd>4</kbd> &nbsp;•&nbsp; Pause: <kbd>P</kbd>',
      touchHint: 'Steer with arrows or track &nbsp;•&nbsp; Tap shapes below to morph',
      trackW: 3.3,
      wallH: 0.84,
      wallSpacing: 7.7,
      baseSpeed: 4.15,
      clickableCanvas: true,
    },
    v4: {
      name: 'MORPH RUN',
      difficulty: 'EASY',
      hint: 'Morph: <kbd>1</kbd>–<kbd>4</kbd> (or <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>F</kbd>) &nbsp;•&nbsp; Pause: <kbd>P</kbd> / <kbd>Esc</kbd>',
      touchHint: 'Tap the shape buttons below to morph in time',
      trackW: 1.55,
      wallH: 1.05,
      wallSpacing: 6.8,
      baseSpeed: 4.5,
      clickableCanvas: false,
    },
  };

  function getModeHint() {
    return isTouchDevice() ? meta().touchHint : meta().hint;
  }

  const SHAPES = {
    circle: {
      label: 'CIRCLE',
      color: '#38bdf8',
      svg: '<circle cx="16" cy="16" r="10" />',
    },
    triangle: {
      label: 'TRIANGLE',
      color: '#fbbf24',
      svg: '<polygon points="16,5 27,25 5,25" />',
    },
    square: {
      label: 'SQUARE',
      color: '#4ade80',
      svg: '<rect x="7" y="7" width="18" height="18" rx="1.5" />',
    },
    hexagon: {
      label: 'HEXAGON',
      color: '#c084fc',
      svg: '<polygon points="16,5 25.5,10.5 25.5,21.5 16,27 6.5,21.5 6.5,10.5" />',
    },
  };

  // Persistence helpers
  function bestKey(mode) {
    return `oldbit_gap_click_best_${mode}`;
  }

  function loadBest(mode) {
    return Number(localStorage.getItem(bestKey(mode)) || 0);
  }

  function saveBest(mode, val) {
    localStorage.setItem(bestKey(mode), String(val));
  }

  const SEEN_MILESTONES_KEY = 'oldbit_gap_click_seen_milestones';

  function loadSeenMilestones() {
    try {
      const raw = localStorage.getItem(SEEN_MILESTONES_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  let seenMilestones = loadSeenMilestones();

  function hasSeenMilestone(id) {
    return Boolean(seenMilestones[id]);
  }

  function markMilestoneSeen(id) {
    seenMilestones[id] = true;
    try {
      localStorage.setItem(SEEN_MILESTONES_KEY, JSON.stringify(seenMilestones));
    } catch (_) {}
  }

  function refreshModeCardBests() {
    for (const m of ['v2', 'v3', 'v4']) {
      const el = document.querySelector(`[data-mode-best="${m}"]`);
      if (el) el.textContent = loadBest(m);
    }
  }

  // Retro Web Audio synth + adaptive background music
  let audioCtx = null;
  let muted = false;
  let musicStepAccum = 0;
  let musicStepIndex = 0;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freq, duration, type = 'square', gainVal = 0.08, endFreq = null, delay = 0) {
    if (muted) return;
    ensureAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function sfxMove() {
    playTone(255, 0.05, 'triangle', 0.055, 335);
  }

  function sfxMorph() {
    playTone(420, 0.06, 'sine', 0.065, 560);
  }

  function sfxPass(streakCount, isClutch = false, isWildcard = false) {
    const base = 360 + Math.min(streakCount, 24) * 16;
    playTone(base, 0.09, 'triangle', 0.09, base * 1.32);
    playTone(base * 1.5, 0.1, 'sine', 0.055, base * 1.7, 0.04);
    if (isClutch) {
      playTone(base * 2, 0.12, 'sine', 0.06, base * 2.3, 0.06);
    }
    if (isWildcard) {
      playTone(587.33, 0.11, 'triangle', 0.08, 880, 0.02);
      playTone(880, 0.16, 'sine', 0.07, 1174.66, 0.09);
    }
  }

  function sfxOrb() {
    playTone(660, 0.08, 'sine', 0.075, 880, 0);
    playTone(990, 0.11, 'triangle', 0.065, 1320, 0.05);
  }

  function sfxShift() {
    playTone(520, 0.08, 'sine', 0.075, 660);
    playTone(660, 0.1, 'triangle', 0.075, 780, 0.06);
  }

  function sfxWallMutate() {
    playTone(280, 0.07, 'sine', 0.045, 440);
  }

  function sfxShieldGain() {
    playTone(392, 0.1, 'sine', 0.08, 523.25, 0);
    playTone(523.25, 0.16, 'triangle', 0.08, 783.99, 0.08);
  }

  function sfxShieldBreak() {
    playTone(520, 0.18, 'sawtooth', 0.1, 160, 0);
    playTone(320, 0.25, 'triangle', 0.09, 110, 0.05);
  }

  function sfxFocusToggle(on) {
    if (on) {
      playTone(460, 0.2, 'sine', 0.07, 210);
    } else {
      playTone(240, 0.14, 'sine', 0.06, 460);
    }
  }

  function sfxCountdown(finalGo = false) {
    if (finalGo) {
      playTone(660, 0.14, 'triangle', 0.09, 880);
    } else {
      playTone(440, 0.08, 'triangle', 0.07);
    }
  }

  function sfxCrash() {
    playTone(140, 0.28, 'sawtooth', 0.13, 38);
    playTone(90, 0.34, 'square', 0.09, 30, 0.03);
  }

  function sfxMilestone() {
    playTone(320, 0.3, 'sine', 0.08, 150, 0);
    playTone(440, 0.13, 'triangle', 0.1, null, 0.05);
    playTone(554.37, 0.13, 'triangle', 0.1, null, 0.16);
    playTone(659.25, 0.15, 'triangle', 0.1, null, 0.27);
    playTone(880, 0.28, 'triangle', 0.11, null, 0.39);
  }

  const BASS_PATTERN = [110, 110, 130.81, 110, 146.83, 130.81, 98, 110];
  const LEAD_PATTERN = [220, 0, 261.63, 329.63, 293.66, 0, 261.63, 196.0, 220, 0, 329.63, 392.0, 329.63, 293.66, 261.63, 0];
  const FEVER_ARP = [440, 523.25, 659.25, 783.99, 659.25, 523.25, 587.33, 659.25];

  function playFilteredNote(freq, duration, type, gainVal, cutoffHz, endFreq = null) {
    if (muted) return;
    ensureAudio();
    if (!audioCtx || audioCtx.state !== 'running') return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, now);
    filter.Q.setValueAtTime(1.8, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function updateAdaptiveMusic(dt) {
    if (state !== 'playing' || muted) return;
    ensureAudio();
    if (!audioCtx || audioCtx.state !== 'running') return;

    const eff = getEffectiveSpeedMultiplier();
    const slowScale = getSlowMoScale();
    const isSlow = slowScale < 0.8;

    // 8th-note steps scaled smoothly with world speed
    const bpm = 114 * (0.68 + 0.32 * eff);
    const stepSec = 60 / bpm / 2;
    musicStepAccum += dt;
    if (musicStepAccum >= stepSec) {
      musicStepAccum -= stepSec;
      const step8 = musicStepIndex % 8;
      const step16 = musicStepIndex % 16;
      const pitchMult = isSlow ? 0.75 : 1;
      const bassCutoff = isSlow ? 360 : (feverActive ? 1400 : 900);
      const leadCutoff = isSlow ? 700 : (feverActive ? 2600 : 1800);

      // Driving filtered sawtooth synth bass (audible harmonics on all speakers)
      const bassFreq = BASS_PATTERN[step8] * pitchMult;
      playFilteredNote(
        bassFreq,
        stepSec * (step8 % 2 === 0 ? 0.85 : 0.55),
        'sawtooth',
        step8 % 2 === 0 ? 0.065 : 0.042,
        bassCutoff,
        bassFreq * 0.98
      );

      // Crisp retro pulse lead melody
      const leadFreq = LEAD_PATTERN[step16];
      if (leadFreq > 0) {
        playFilteredNote(
          leadFreq * pitchMult,
          stepSec * 0.72,
          'square',
          isSlow ? 0.025 : 0.038,
          leadCutoff
        );
      }

      // Soft kick thump on beats 0 & 4
      if (step8 === 0 || step8 === 4) {
        playTone(135 * pitchMult, 0.09, 'sine', 0.075, 42);
      }

      // Fever bright arpeggio layer
      if (feverActive && !isSlow) {
        const arpFreq = FEVER_ARP[step8];
        playFilteredNote(arpFreq, stepSec * 0.58, 'triangle', 0.045, 3200);
      }

      musicStepIndex += 1;
    }
  }

  // Game State
  let currentMode = 'v4'; // 'v2' | 'v3' | 'v4'
  let state = 'idle'; // 'idle' | 'playing' | 'paused' | 'countdown' | 'gameover'
  let score = 0;
  let wallsCleared = 0;
  let best = loadBest(currentMode);
  let bestAtRunStart = best;
  let streak = 0;
  let bestStreak = 0;
  let maxSpeedReached = 1.0;
  let runTime = 0;
  let lastPlayerActionAt = -10;

  // Progression & Abilities State
  let hexUnlocked = false;
  let focusUnlocked = false;
  let focusCharge = 0; // 0..100
  let focusActive = false;
  let hasShield = false;
  let shieldProgress = 0; // clean walls toward next shield
  let feverActive = false;
  let autoSlowTimer = 0;
  let countdownTimer = 0;
  let lastCountdownInt = 0;
  let currentAct = 1;
  let announcedActs = new Set();

  // Wave & Mutator State
  let waveType = 'normal'; // 'normal' | 'burst' | 'shift' | 'morph' | 'shadow' | 'shadow_burst'
  let waveRemaining = 0;
  let breatherRemaining = 0;
  let burstStep = 0; // 0 = tight lead-in, 1 = tight follow-up
  let waveHistoryIdx = 0;

  // Player state
  let activeLaneCount = 1;
  let playerLane = 0;
  let playerX = 0;
  let playerShape = 'circle';
  let nextPlayerShapeV2 = 'triangle';
  let playerBounce = 0;
  let morphPulse = 0;
  let shieldPulse = 0;
  let wallsUntilShift = 3; // used in v2

  // World state
  let walls = [];
  let orbs = [];
  let particles = [];
  let floatTexts = [];
  let trackScroll = 0;
  let shakeTime = 0;
  let shakeIntensity = 0;
  let bannerTimer = 0;
  let lastWallLane = -1;
  let lastWallShape = null;

  // Helpers
  function meta() {
    return MODE_META[currentMode];
  }

  function project(x, y, z) {
    const safeZ = Math.max(0.2, z);
    const scale = FOCAL / safeZ;
    return {
      x: CX + x * scale,
      y: HORIZON_Y - (y - CAM_Y) * scale,
      scale,
    };
  }

  function laneCenterX(laneIndex, laneCount) {
    if (laneCount <= 1) return 0;
    const tw = meta().trackW;
    const laneW = tw / laneCount;
    return -tw / 2 + laneW * (laneIndex + 0.5);
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getAvailableShapes() {
    return hexUnlocked
      ? ['circle', 'triangle', 'square', 'hexagon']
      : ['circle', 'triangle', 'square'];
  }

  function getActInfo(cleared) {
    if (cleared >= ACT_THRESHOLDS.ENDLESS) return { act: 6, label: 'ACT 6 • ENDLESS' };
    if (cleared >= ACT_THRESHOLDS.SHADOW) return { act: 5, label: 'ACT 5 • SHADOW WAVES' };
    if (cleared >= ACT_THRESHOLDS.MUTATIONS) return { act: 4, label: 'ACT 4 • MUTATIONS' };
    if (cleared >= ACT_THRESHOLDS.AGENCY) return { act: 3, label: 'ACT 3 • TEMPO & FOCUS' };
    if (cleared >= ACT_THRESHOLDS.EXPANSION) return { act: 2, label: 'ACT 2 • EXPANSION' };
    return { act: 1, label: 'ACT 1 • CORE FLOW' };
  }

  function getBaseSpeedMultiplier() {
    // Stretched smoothly across 100 walls (caps at 3.6x around wall 85)
    return 1 + Math.min(2.6, wallsCleared * 0.031);
  }

  function getAutoSlowScale() {
    if (autoSlowTimer <= 0) return 1;
    if (autoSlowTimer > AUTO_SLOW_RAMP) return AUTO_SLOW_FACTOR;
    const t = 1 - autoSlowTimer / AUTO_SLOW_RAMP;
    return AUTO_SLOW_FACTOR + (1 - AUTO_SLOW_FACTOR) * (t * t);
  }

  function getSlowMoScale() {
    const autoScale = getAutoSlowScale();
    const manualScale = focusActive ? FOCUS_SLOW_FACTOR : 1;
    return Math.min(autoScale, manualScale);
  }

  function getEffectiveSpeedMultiplier() {
    return getBaseSpeedMultiplier() * getSlowMoScale();
  }

  function getWorldSpeed() {
    return meta().baseSpeed * getEffectiveSpeedMultiplier();
  }

  function pickNextWaveForAct(act) {
    if (act < 3) return { type: 'normal', count: 0 };

    const pool = [];
    if (act >= 3) pool.push('burst');
    if (act >= 4) {
      if (currentMode === 'v2') pool.push('shift');
      else if (currentMode === 'v4') pool.push('morph');
      else pool.push('shift', 'morph');
    }
    if (act >= 5) pool.push('shadow');
    if (act >= 6) pool.push('shadow_burst');

    const picked = pool[waveHistoryIdx % pool.length];
    waveHistoryIdx += 1;

    if (picked === 'burst') return { type: 'burst', count: 4 };
    if (picked === 'shift') return { type: 'shift', count: 5 };
    if (picked === 'morph') return { type: 'morph', count: 5 };
    if (picked === 'shadow') return { type: 'shadow', count: 5 };
    if (picked === 'shadow_burst') return { type: 'shadow_burst', count: 4 };
    return { type: 'normal', count: 0 };
  }

  function getWaveLabel(type) {
    if (type === 'burst') return '⚡ BURST WAVE';
    if (type === 'shift') return '⇄ SHIFT WAVE';
    if (type === 'morph') return '◈ MORPH WAVE';
    if (type === 'shadow') return '◐ SHADOW WAVE';
    if (type === 'shadow_burst') return '◐⚡ SHADOW BURST';
    return '';
  }

  function advanceWaveState() {
    if (state !== 'playing') return 'normal';
    const act = getActInfo(wallsCleared).act;
    if (act < 3) {
      waveType = 'normal';
      waveRemaining = 0;
      return 'normal';
    }

    if (breatherRemaining > 0) {
      breatherRemaining -= 1;
      waveType = 'normal';
      return 'normal';
    }

    if (waveRemaining <= 0) {
      const next = pickNextWaveForAct(act);
      waveType = next.type;
      waveRemaining = next.count;
      burstStep = 0;
    }

    const activeType = waveType;
    waveRemaining -= 1;
    if (waveRemaining <= 0) {
      breatherRemaining = act >= 6 ? 2 : 3;
    }
    return activeType;
  }

  function createWall(zPos, opts = {}) {
    const forceShape = opts.forceShape || null;
    const wave = opts.wave || 'normal';
    const isShadow = wave === 'shadow' || wave === 'shadow_burst';
    const allowWildcard =
      state === 'playing' &&
      wallsCleared >= ACT_THRESHOLDS.EXPANSION &&
      wave === 'normal' &&
      !forceShape &&
      Math.random() < (currentMode === 'v4' ? 0.1 : 0.06);

    if (currentMode === 'v2') {
      const pool = activeLaneCount === 4
        ? ['circle', 'triangle', 'square', 'hexagon']
        : ['circle', 'triangle', 'square'];
      const holes = shuffle(pool);
      const wall = {
        z: zPos,
        laneCount: activeLaneCount,
        holes,
        passed: false,
        hit: false,
        wildcard: allowWildcard,
        shadow: isShadow,
        mutator: null,
      };
      if (wave === 'shift' && !allowWildcard && activeLaneCount >= 3) {
        const swapA = Math.floor(Math.random() * (activeLaneCount - 1));
        wall.mutator = 'shift';
        wall.swapA = swapA;
        wall.swapB = swapA + 1;
        wall.shiftProgress = 0;
        wall.swapped = false;
      }
      return wall;
    }

    const pool = getAvailableShapes();
    let shape = forceShape || pool[Math.floor(Math.random() * pool.length)];
    if (!forceShape && pool.length > 1 && shape === lastWallShape && Math.random() < 0.68) {
      const others = pool.filter((s) => s !== lastWallShape);
      shape = others[Math.floor(Math.random() * others.length)];
    }
    lastWallShape = shape;

    if (currentMode === 'v3') {
      let lane = Math.floor(Math.random() * 3);
      if (opts.tightPair && lastWallLane >= 0) {
        // Keep tight burst pairs at most 1 lane apart so Dual Shift stays fair
        const nearby = [0, 1, 2].filter((l) => Math.abs(l - lastWallLane) <= 1);
        lane = nearby[Math.floor(Math.random() * nearby.length)];
      } else if (lane === lastWallLane && Math.random() < 0.6) {
        const others = [0, 1, 2].filter((l) => l !== lastWallLane);
        lane = others[Math.floor(Math.random() * others.length)];
      }
      lastWallLane = lane;

      const wall = {
        z: zPos,
        lane,
        startLane: lane,
        targetLane: lane,
        renderLane: lane,
        shape,
        passed: false,
        hit: false,
        wildcard: allowWildcard,
        shadow: isShadow,
        mutator: null,
      };

      if (wave === 'shift' && !allowWildcard) {
        const dirs = [];
        if (lane > 0) dirs.push(-1);
        if (lane < 2) dirs.push(1);
        const dir = dirs[Math.floor(Math.random() * dirs.length)];
        wall.mutator = 'shift';
        wall.targetLane = lane + dir;
        wall.shiftDir = dir;
        wall.shiftProgress = 0;
        lastWallLane = wall.targetLane;
      } else if (wave === 'morph' && !allowWildcard && pool.length > 1) {
        const others = pool.filter((s) => s !== shape);
        wall.mutator = 'morph';
        wall.targetShape = others[Math.floor(Math.random() * others.length)];
        wall.morphed = false;
        lastWallShape = wall.targetShape;
      }

      return wall;
    }

    // v4: single-lane centered hole
    const wall = {
      z: zPos,
      lane: 0,
      renderLane: 0,
      shape,
      passed: false,
      hit: false,
      wildcard: allowWildcard,
      shadow: isShadow,
      mutator: null,
    };

    if (wave === 'morph' && !allowWildcard && pool.length > 1) {
      const others = pool.filter((s) => s !== shape);
      wall.mutator = 'morph';
      wall.targetShape = others[Math.floor(Math.random() * others.length)];
      wall.morphed = false;
      lastWallShape = wall.targetShape;
    }

    return wall;
  }

  function maybeSpawnOrbBetween(prevZ, nextZ, nextWall) {
    if (state !== 'playing') return;
    if (currentMode === 'v4') return;
    if (wallsCleared < ACT_THRESHOLDS.EXPANSION) return;
    if (nextZ - prevZ < meta().wallSpacing * 0.85) return;
    if (Math.random() > 0.34) return;

    const lanes = activeLaneCount;
    let lane = Math.floor(Math.random() * lanes);
    // Prefer an off-lane relative to the next wall's matching lane to create risk-reward
    if (currentMode === 'v3' && nextWall && lanes > 1) {
      const offLanes = [];
      for (let i = 0; i < lanes; i++) {
        if (i !== nextWall.lane) offLanes.push(i);
      }
      if (offLanes.length) lane = offLanes[Math.floor(Math.random() * offLanes.length)];
    }

    orbs.push({
      z: (prevZ + nextZ) * 0.5,
      lane,
      laneCount: lanes,
      collected: false,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  function spawnNextWall() {
    const baseSpacing = meta().wallSpacing;
    const farthestZ = walls.reduce((max, w) => Math.max(max, w.z), 0);
    if (farthestZ >= SPAWN_Z - baseSpacing * 0.6) return;

    const wType = advanceWaveState();
    let spacing = baseSpacing;
    let tightPair = false;

    if (wType === 'burst' || wType === 'shadow_burst') {
      if (burstStep % 2 === 1) {
        spacing = baseSpacing * 0.64;
        tightPair = true;
      } else {
        spacing = baseSpacing * 1.24;
      }
      burstStep += 1;
    } else if (wType === 'shift' || wType === 'morph') {
      // Slight extra breathing room for mutated walls in Dual Shift
      spacing = currentMode === 'v3' ? baseSpacing * 1.12 : baseSpacing * 1.04;
    }

    const nextZ = farthestZ + spacing;
    const newWall = createWall(nextZ, { wave: wType, tightPair });
    walls.push(newWall);
    maybeSpawnOrbBetween(farthestZ, nextZ, newWall);
  }

  function showBanner(tag, name, color = '#c084fc', duration = 2.4) {
    bannerTag.textContent = tag;
    bannerName.textContent = name;
    bannerName.style.color = color;
    unlockBanner.style.borderColor = color;
    unlockBanner.classList.remove('hidden');
    bannerTimer = duration;
  }

  function triggerMilestone(id, tag, name, color, firstSlowSec = 2.8, repeatSlowSec = 0) {
    const isFirst = !hasSeenMilestone(id);
    if (isFirst) markMilestoneSeen(id);

    const slowSec = isFirst ? firstSlowSec : repeatSlowSec;
    if (slowSec > 0) {
      autoSlowTimer = Math.max(autoSlowTimer, slowSec);
      slowmoVignette.classList.remove('hidden');
    }

    const fullTag = isFirst && slowSec > 0 ? `${tag} • SLOW-MO` : tag;
    showBanner(fullTag, name, color, Math.max(2.1, slowSec));
    sfxMilestone();
  }

  function rollNextShapeV2(excludeShape, forceHex = false) {
    if (forceHex) return 'hexagon';
    const pool = (activeLaneCount === 4
      ? ['circle', 'triangle', 'square', 'hexagon']
      : ['circle', 'triangle', 'square']
    ).filter((s) => s !== excludeShape);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function initDemoForCurrentMode() {
    hexUnlocked = false;
    focusUnlocked = false;
    focusActive = false;
    focusCharge = 0;
    hasShield = false;
    feverActive = false;
    autoSlowTimer = 0;
    activeLaneCount = currentMode === 'v4' ? 1 : 3;
    playerLane = currentMode === 'v4' ? 0 : 1;
    playerX = laneCenterX(playerLane, activeLaneCount);
    playerShape = 'circle';
    nextPlayerShapeV2 = 'triangle';
    lastWallLane = -1;
    lastWallShape = null;
    wallsCleared = 0;
    waveType = 'normal';
    waveRemaining = 0;
    breatherRemaining = 0;
    orbs = [];
    particles = [];
    floatTexts = [];

    const spacing = meta().wallSpacing;
    walls = [
      createWall(10.5),
      createWall(10.5 + spacing),
      createWall(10.5 + spacing * 2),
      createWall(10.5 + spacing * 3),
    ];
  }

  function selectMode(mode) {
    if (!MODE_META[mode]) return;
    currentMode = mode;
    best = loadBest(currentMode);

    modeCards.forEach((card) => {
      const isSel = card.dataset.mode === mode;
      card.classList.toggle('selected', isSel);
      card.setAttribute('aria-checked', String(isSel));
    });

    controlsBar.classList.remove('mode-v2', 'mode-v3', 'mode-v4');
    controlsBar.classList.add(`mode-${mode}`);
    stageWrap.classList.toggle('clickable', meta().clickableCanvas);
    modesBtn.textContent = `${meta().name} (${meta().difficulty})`;
    overlayHint.innerHTML = getModeHint();

    if (state !== 'playing' && state !== 'paused' && state !== 'countdown') {
      state = 'idle';
      initDemoForCurrentMode();
    }
    updateHUD();
  }

  function updateHUD() {
    scoreEl.textContent = score;
    const effSpeed = getEffectiveSpeedMultiplier();
    speedEl.textContent = `${effSpeed.toFixed(1)}x`;
    speedEl.classList.toggle('slowmo-text', getSlowMoScale() < 0.95);
    bestEl.textContent = best;

    const info = SHAPES[playerShape];
    if (hudShapeSvg.dataset.shape !== playerShape) {
      hudShapeSvg.dataset.shape = playerShape;
      hudShapeName.textContent = info.label;
      hudShapeName.style.color = info.color;
      hudShapeSvg.innerHTML = info.svg;
      hudShapeSvg.style.stroke = info.color;
      shapePill.style.borderColor = info.color;
    }

    // v2 Shift countdown dots + next shape preview
    const showShiftPreview = currentMode === 'v2' && (state === 'playing' || state === 'paused' || state === 'countdown');
    shiftPreview.classList.toggle('hidden', !showShiftPreview);
    if (showShiftPreview) {
      const filledCount = Math.max(1, Math.min(3, 4 - wallsUntilShift));
      const urgent = wallsUntilShift === 1;
      shiftDots.forEach((dot, i) => {
        dot.classList.toggle('filled', i < filledCount && !urgent);
        dot.classList.toggle('urgent', urgent);
      });
      if (nextShapeSvg.dataset.shape !== nextPlayerShapeV2) {
        nextShapeSvg.dataset.shape = nextPlayerShapeV2;
        const nextInfo = SHAPES[nextPlayerShapeV2] || SHAPES.triangle;
        nextShapeSvg.innerHTML = nextInfo.svg;
        nextShapeSvg.style.stroke = nextInfo.color;
      }
    }

    // Pause button visibility
    pauseBtn.classList.toggle('hidden', state !== 'playing' && state !== 'paused');
    pauseBtn.textContent = state === 'paused' ? '▶' : '⏸';

    // Progressive Stage HUD Pills
    const inRun = state === 'playing' || state === 'paused' || state === 'countdown';
    if (inRun) {
      const actInfo = getActInfo(wallsCleared);
      phasePill.textContent = `${actInfo.label} (${wallsCleared})`;
      phasePill.classList.remove('hidden');

      const nearestSpecial = walls.find((w) => !w.passed && (w.shadow || w.mutator));
      const activeWaveText = nearestSpecial
        ? (nearestSpecial.shadow ? '◐ SHADOW WAVE' : (nearestSpecial.mutator === 'shift' ? '⇄ SHIFT WAVE' : '◈ MORPH WAVE'))
        : (waveType !== 'normal' ? getWaveLabel(waveType) : '');
      wavePill.textContent = activeWaveText;
      wavePill.classList.toggle('hidden', !activeWaveText);

      if (feverActive) {
        streakPill.textContent = `🔥 FEVER 2x • ${streak}`;
        streakPill.classList.add('fever');
        streakPill.classList.remove('hidden');
      } else if (streak >= 3) {
        streakPill.textContent = `STREAK ${streak}`;
        streakPill.classList.remove('fever');
        streakPill.classList.remove('hidden');
      } else {
        streakPill.classList.add('hidden');
      }

      shieldPill.classList.toggle('hidden', !hasShield);
    } else {
      phasePill.classList.add('hidden');
      wavePill.classList.add('hidden');
      streakPill.classList.add('hidden');
      shieldPill.classList.add('hidden');
    }

    // Progressive Focus Bar (Act 3+)
    focusBtn.classList.toggle('hidden', !inRun || !focusUnlocked);
    if (inRun && focusUnlocked) {
      focusFill.style.width = `${Math.round(focusCharge)}%`;
      focusBtn.classList.toggle('ready', focusCharge >= FOCUS_MIN_ACTIVATE && !focusActive);
      focusBtn.classList.toggle('active', focusActive);
    }

    // Vignettes
    slowmoVignette.classList.toggle('hidden', !inRun || getSlowMoScale() >= 0.95);
    feverVignette.classList.toggle('hidden', !inRun || !feverActive);
    const hasApproachingShadow = inRun && walls.some((w) => !w.passed && w.shadow && w.z < 18);
    shadowVignette.classList.toggle('hidden', !hasApproachingShadow);

    // Controls active/locked state
    laneButtons.forEach((btn) => {
      const idx = Number(btn.dataset.lane);
      const isLocked = idx === 3 && !hexUnlocked;
      btn.classList.toggle('locked', isLocked);
      btn.classList.toggle('active', !isLocked && idx === playerLane);
      btn.style.setProperty('--active-color', info.color);
    });

    shapeButtons.forEach((btn) => {
      const s = btn.dataset.shape;
      const isLocked = s === 'hexagon' && !hexUnlocked;
      btn.classList.toggle('locked', isLocked);
      btn.classList.toggle('active', !isLocked && s === playerShape);
    });
  }

  function unlockHexagon() {
    if (hexUnlocked) return;
    hexUnlocked = true;

    if (currentMode === 'v2') {
      activeLaneCount = 4;
      lane4Btn.classList.remove('locked');
      lane4Btn.classList.add('just-unlocked');
      setTimeout(() => lane4Btn.classList.remove('just-unlocked'), 850);

      for (const w of walls) {
        if (!w.passed && w.z > PLAYER_Z + 4.5 && w.laneCount === 3) {
          w.laneCount = 4;
          w.holes = shuffle(['circle', 'triangle', 'square', 'hexagon']);
        }
      }
      wallsUntilShift = 1;
      nextPlayerShapeV2 = 'hexagon';
      triggerMilestone('hexagon', 'ACT 2 • EXPANSION', 'HEXAGON + LANE 4', SHAPES.hexagon.color, 2.9, 0.95);
    } else {
      hexBtn.classList.remove('locked');
      hexBtn.classList.add('just-unlocked');
      setTimeout(() => hexBtn.classList.remove('just-unlocked'), 850);

      const nextWall = walls
        .filter((w) => !w.passed && w.z > PLAYER_Z + 3.0)
        .sort((a, b) => a.z - b.z)[0];
      if (nextWall) {
        nextWall.shape = 'hexagon';
        nextWall.wildcard = false;
      }
      triggerMilestone('hexagon', 'ACT 2 • EXPANSION', 'NEW FORM: HEXAGON', SHAPES.hexagon.color, 2.9, 0.95);
    }

    const p = project(playerX, 0.38, PLAYER_Z);
    addParticles(p.x, p.y, SHAPES.hexagon.color, 30, 290);
    updateHUD();
  }

  function checkActTransitions() {
    const act = getActInfo(wallsCleared).act;
    if (act === currentAct) return;
    currentAct = act;

    if (act === 2 && !hexUnlocked) {
      unlockHexagon();
      return;
    }

    if (act === 3 && !focusUnlocked) {
      focusUnlocked = true;
      focusCharge = 65; // Ready to try immediately
      triggerMilestone(
        'focus',
        'ACT 3 • TEMPO & FOCUS',
        isTouchDevice() ? 'FOCUS SLOW-MO UNLOCKED' : 'FOCUS UNLOCKED (SPACE)',
        '#c084fc',
        2.5,
        0
      );
      return;
    }

    if (act === 4 && !announcedActs.has(4)) {
      announcedActs.add(4);
      const label = currentMode === 'v2' ? 'SHIFTING HOLES AHEAD' : currentMode === 'v4' ? 'MORPHING WALLS AHEAD' : 'WALL MUTATIONS AHEAD';
      triggerMilestone('mutations', 'ACT 4 • MUTATIONS', label, '#f59e0b', 2.4, 0);
      return;
    }

    if (act === 5 && !announcedActs.has(5)) {
      announcedActs.add(5);
      triggerMilestone('shadow', 'ACT 5 • SHADOW WAVES', 'READ THE GEOMETRY!', '#e2e8f0', 2.4, 0);
      return;
    }

    if (act === 6 && !announcedActs.has(6)) {
      announcedActs.add(6);
      triggerMilestone('endless', 'ACT 6 • ENDLESS', 'MASTERY MODE', '#38bdf8', 0, 0);
    }
  }

  function toggleFocus() {
    if (state !== 'playing' || !focusUnlocked) return;
    if (focusActive) {
      focusActive = false;
      sfxFocusToggle(false);
      updateHUD();
    } else if (focusCharge >= FOCUS_MIN_ACTIVATE) {
      focusActive = true;
      sfxFocusToggle(true);
      updateHUD();
    }
  }

  function addParticles(x, y, color, count = 18, speed = 220) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.8);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 40,
        size: 3 + Math.random() * 4,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
      });
    }
  }

  function addFloatText(text, color, x = CX, y = H * 0.62) {
    floatTexts.push({
      text,
      color,
      x,
      y,
      vy: -60,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  function triggerShake(duration, intensity) {
    shakeTime = Math.max(shakeTime, duration);
    shakeIntensity = Math.max(shakeIntensity, intensity);
  }

  function setPlayerLane(laneIdx) {
    if (currentMode === 'v4') return;
    const clamped = Math.max(0, Math.min(activeLaneCount - 1, laneIdx));
    if (clamped !== playerLane) {
      playerLane = clamped;
      lastPlayerActionAt = runTime;
      sfxMove();
      updateHUD();
    }
  }

  function setPlayerShape(shape) {
    if (currentMode === 'v2') return;
    if (shape === 'hexagon' && !hexUnlocked) return;
    if (playerShape !== shape) {
      playerShape = shape;
      morphPulse = 1;
      lastPlayerActionAt = runTime;
      sfxMorph();
      updateHUD();
    }
  }

  function openModeMenu() {
    state = 'idle';
    autoSlowTimer = 0;
    focusActive = false;
    feverActive = false;
    countdownOverlay.classList.add('hidden');
    unlockBanner.classList.add('hidden');
    overlayKicker.textContent = 'CHOOSE GAME TYPE';
    overlayTitle.textContent = 'GAP CLICK';
    overlayBadges.classList.add('hidden');
    overlayScoreBox.classList.add('hidden');
    overlayDesc.classList.add('hidden');
    modeGrid.classList.remove('hidden');
    restartBtn.classList.add('hidden');
    chooseTypeBtn.classList.add('hidden');
    startBtn.textContent = 'PLAY';
    overlayHint.innerHTML = getModeHint();
    initDemoForCurrentMode();
    refreshModeCardBests();
    updateHUD();
    overlay.classList.remove('hidden');
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    overlayKicker.textContent = `PAUSED • ${meta().name}`;
    overlayTitle.textContent = 'PAUSED';
    overlayDesc.textContent = `Act ${currentAct} • ${wallsCleared} walls cleared • Score ${score}`;
    overlayDesc.classList.remove('hidden');
    overlayBadges.classList.add('hidden');
    overlayScoreBox.classList.add('hidden');
    modeGrid.classList.add('hidden');
    restartBtn.classList.remove('hidden');
    chooseTypeBtn.classList.remove('hidden');
    startBtn.textContent = 'RESUME';
    overlayHint.innerHTML = isTouchDevice()
      ? 'Tap RESUME to continue after a 3-2-1 countdown'
      : 'Press <kbd>Space</kbd> / <kbd>Esc</kbd> / <kbd>P</kbd> to resume';
    overlay.classList.remove('hidden');
    updateHUD();
  }

  function resumeWithCountdown() {
    if (state !== 'paused') return;
    state = 'countdown';
    countdownTimer = 2.1;
    lastCountdownInt = 4;
    overlay.classList.add('hidden');
    countdownOverlay.classList.remove('hidden');
    updateHUD();
  }

  function startGame() {
    ensureAudio();
    state = 'playing';
    score = 0;
    wallsCleared = 0;
    streak = 0;
    bestStreak = 0;
    maxSpeedReached = 1.0;
    runTime = 0;
    lastPlayerActionAt = -10;
    best = loadBest(currentMode);
    bestAtRunStart = best;

    hexUnlocked = false;
    focusUnlocked = false;
    focusCharge = 0;
    focusActive = false;
    hasShield = false;
    shieldProgress = 0;
    feverActive = false;
    autoSlowTimer = 0;
    currentAct = 1;
    announcedActs = new Set();

    waveType = 'normal';
    waveRemaining = 0;
    breatherRemaining = 0;
    burstStep = 0;
    waveHistoryIdx = 0;
    musicStepAccum = 0;
    musicStepIndex = 0;

    activeLaneCount = currentMode === 'v4' ? 1 : 3;
    playerLane = currentMode === 'v4' ? 0 : 1;
    playerX = laneCenterX(playerLane, activeLaneCount);

    const startPool = ['circle', 'triangle', 'square'];
    playerShape = currentMode === 'v2'
      ? startPool[Math.floor(Math.random() * startPool.length)]
      : 'circle';
    nextPlayerShapeV2 = rollNextShapeV2(playerShape);
    wallsUntilShift = 3;
    playerBounce = 0;
    morphPulse = 0;
    shieldPulse = 0;
    lastWallLane = -1;
    lastWallShape = null;

    const spacing = meta().wallSpacing;
    walls = [
      createWall(11.2),
      createWall(11.2 + spacing),
      createWall(11.2 + spacing * 2),
      createWall(11.2 + spacing * 3),
    ];

    orbs = [];
    particles = [];
    floatTexts = [];
    shakeTime = 0;
    bannerTimer = 0;
    unlockBanner.classList.add('hidden');
    countdownOverlay.classList.add('hidden');
    lane4Btn.classList.add('locked');
    hexBtn.classList.add('locked');
    overlay.classList.add('hidden');

    updateHUD();
  }

  function getMedalForWalls(cleared) {
    if (cleared >= 100) return { label: '◆ PLATINUM', cls: 'platinum' };
    if (cleared >= 60) return { label: '★ GOLD', cls: 'gold' };
    if (cleared >= 40) return { label: '● SILVER', cls: 'silver' };
    if (cleared >= 20) return { label: '● BRONZE', cls: 'bronze' };
    return null;
  }

  function endGame(reasonText) {
    state = 'gameover';
    autoSlowTimer = 0;
    focusActive = false;
    feverActive = false;
    sfxCrash();
    triggerShake(0.38, 14);
    const p = project(playerX, 0.38, PLAYER_Z);
    addParticles(p.x, p.y, '#fb7185', 36, 340);

    const isNewBest = score > bestAtRunStart && score > 0;
    if (score > best) {
      best = score;
      saveBest(currentMode, best);
    }
    refreshModeCardBests();
    updateHUD();

    overlayKicker.textContent = `GAME OVER • ${meta().name}`;
    overlayTitle.textContent = 'CRASHED!';
    overlayDesc.textContent = reasonText;
    overlayDesc.classList.remove('hidden');

    // Medals & New Best badge
    const medal = getMedalForWalls(wallsCleared);
    newBestBadge.classList.toggle('hidden', !isNewBest);
    if (medal) {
      medalBadge.textContent = medal.label;
      medalBadge.className = `medal-badge ${medal.cls}`;
    } else {
      medalBadge.className = 'medal-badge hidden';
    }
    overlayBadges.classList.toggle('hidden', !isNewBest && !medal);

    finalScoreEl.textContent = score;
    finalWallsEl.textContent = wallsCleared;
    finalStreakEl.textContent = bestStreak;
    finalSpeedEl.textContent = `${maxSpeedReached.toFixed(1)}x`;
    finalBestEl.textContent = best;
    overlayScoreBox.classList.remove('hidden');
    modeGrid.classList.add('hidden');
    restartBtn.classList.add('hidden');
    chooseTypeBtn.classList.remove('hidden');
    startBtn.textContent = 'RETRY';
    overlayHint.innerHTML = isTouchDevice()
      ? 'Tap RETRY to play again or CHOOSE TYPE to switch mode'
      : 'Press <kbd>Space</kbd> / <kbd>Enter</kbd> to retry &nbsp;•&nbsp; <kbd>Esc</kbd> to choose type';

    setTimeout(() => {
      if (state === 'gameover') {
        overlay.classList.remove('hidden');
        if (!isTouchDevice()) startBtn.focus();
      }
    }, 360);
  }

  function isPlayerMatchedToWall(wall) {
    if (!wall) return false;
    if (wall.wildcard) {
      return currentMode === 'v3' ? playerLane === wall.lane : true;
    }
    if (currentMode === 'v2') {
      if (!Array.isArray(wall.holes)) return false;
      const laneIdx = Math.min(wall.laneCount - 1, Math.max(0, playerLane));
      return wall.holes[laneIdx] === playerShape;
    }
    if (currentMode === 'v3') {
      return playerLane === wall.lane && playerShape === wall.shape;
    }
    return playerShape === wall.shape;
  }

  // Geometry path helper
  function traceShapePath(c, shape, cx, cy, rx, ry = rx) {
    if (shape === 'circle') {
      c.moveTo(cx + rx, cy);
      c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    } else if (shape === 'square') {
      const w = rx * 1.68;
      const h = ry * 1.68;
      c.rect(cx - w / 2, cy - h / 2, w, h);
    } else if (shape === 'triangle') {
      const rX = rx * 1.16;
      const rY = ry * 1.16;
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
        const px = cx + Math.cos(a) * rX;
        const py = cy + Math.sin(a) * rY + ry * 0.16;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    } else if (shape === 'hexagon') {
      const rX = rx * 1.06;
      const rY = ry * 1.06;
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
        const px = cx + Math.cos(a) * rX;
        const py = cy + Math.sin(a) * rY;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    }
  }

  function getRainbowColor(offset = 0) {
    const hue = ((performance.now() * 0.18 + offset) % 360 + 360) % 360;
    return `hsl(${hue}, 92%, 68%)`;
  }

  // Drawing functions
  function drawBackgroundAndTrack() {
    const tw = meta().trackW;
    const isSlow = getSlowMoScale() < 0.92;

    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 40);
    sky.addColorStop(0, '#070a14');
    sky.addColorStop(1, isSlow ? '#1d1638' : feverActive ? '#261c14' : '#151e38');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON_Y + 40);

    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, HORIZON_Y + 40, W, H - HORIZON_Y);

    const glow = ctx.createLinearGradient(0, HORIZON_Y - 12, 0, HORIZON_Y + 18);
    const glowColor = isSlow
      ? 'rgba(192, 132, 252, 0.35)'
      : feverActive
        ? 'rgba(251, 191, 36, 0.35)'
        : 'rgba(56, 189, 248, 0.25)';
    glow.addColorStop(0, 'rgba(56, 189, 248, 0)');
    glow.addColorStop(0.5, glowColor);
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HORIZON_Y - 12, W, 30);

    const nearL = project(-tw / 2, 0, 1.4);
    const nearR = project(tw / 2, 0, 1.4);
    const farL = project(-tw / 2, 0, SPAWN_Z);
    const farR = project(tw / 2, 0, SPAWN_Z);

    const trackGrad = ctx.createLinearGradient(0, farL.y, 0, nearL.y);
    trackGrad.addColorStop(0, '#0e1426');
    trackGrad.addColorStop(1, '#1a2440');
    ctx.fillStyle = trackGrad;
    ctx.beginPath();
    ctx.moveTo(farL.x, farL.y);
    ctx.lineTo(farR.x, farR.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(nearL.x, nearL.y);
    ctx.closePath();
    ctx.fill();

    // Active lane highlight strip
    if (state === 'playing' || state === 'paused' || state === 'countdown') {
      const laneW = tw / activeLaneCount;
      const lx1 = -tw / 2 + laneW * playerLane;
      const lx2 = lx1 + laneW;
      const f1 = project(lx1, 0, SPAWN_Z);
      const f2 = project(lx2, 0, SPAWN_Z);
      const n1 = project(lx1, 0, 1.5);
      const n2 = project(lx2, 0, 1.5);

      ctx.save();
      ctx.globalAlpha = 0.11;
      ctx.fillStyle = SHAPES[playerShape].color;
      ctx.beginPath();
      ctx.moveTo(f1.x, f1.y);
      ctx.lineTo(f2.x, f2.y);
      ctx.lineTo(n2.x, n2.y);
      ctx.lineTo(n1.x, n1.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Scrolling horizontal grid lines
    ctx.strokeStyle = feverActive ? 'rgba(251, 191, 36, 0.22)' : 'rgba(100, 130, 200, 0.2)';
    ctx.lineWidth = 1.25;
    const gridSpacing = 2.3;
    const offset = trackScroll % gridSpacing;
    for (let z = 1.7 + (gridSpacing - offset); z < SPAWN_Z; z += gridSpacing) {
      const pL = project(-tw / 2, 0, z);
      const pR = project(tw / 2, 0, z);
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.stroke();
    }

    // Track side rails & lane dividers
    const laneW = tw / activeLaneCount;
    for (let i = 0; i <= activeLaneCount; i++) {
      const x = -tw / 2 + laneW * i;
      const pFar = project(x, 0, SPAWN_Z);
      const pNear = project(x, 0, 1.4);
      const isEdge = i === 0 || i === activeLaneCount;
      ctx.strokeStyle = isEdge
        ? (feverActive ? 'rgba(251, 191, 36, 0.78)' : 'rgba(96, 165, 250, 0.58)')
        : 'rgba(120, 150, 220, 0.28)';
      ctx.lineWidth = isEdge ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(pFar.x, pFar.y);
      ctx.lineTo(pNear.x, pNear.y);
      ctx.stroke();
    }

    // Painted lane numbers for v2
    if (currentMode === 'v2') {
      ctx.save();
      ctx.font = `800 ${Math.max(11, Math.round(15 * uiScale))}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < activeLaneCount; i++) {
        const cx = laneCenterX(i, activeLaneCount);
        const p = project(cx, 0, 2.15);
        ctx.fillStyle =
          i === playerLane && state === 'playing'
            ? SHAPES[playerShape].color
            : 'rgba(148, 163, 204, 0.45)';
        ctx.fillText(String(i + 1), p.x, p.y);
      }
      ctx.restore();
    }
  }

  function drawOrb(orb) {
    if (orb.collected || orb.z <= 0.8) return;
    const x = laneCenterX(orb.lane, orb.laneCount);
    const y = 0.36 + Math.sin(runTime * 5 + orb.bobPhase) * 0.06;
    const p = project(x, y, orb.z);
    const pFloor = project(x, 0, orb.z);
    const r = Math.max(4, Math.min(20, 0.14 * p.scale));

    let alpha = 1;
    if (orb.z > SPAWN_Z - 4) alpha = Math.max(0, (SPAWN_Z - orb.z) / 4);

    ctx.save();
    ctx.globalAlpha = alpha;

    // Shadow on track
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(pFloor.x, pFloor.y, r * 0.9, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing golden diamond/orb
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r * 1.15);
    ctx.lineTo(p.x + r * 0.9, p.y);
    ctx.lineTo(p.x, p.y + r * 1.15);
    ctx.lineTo(p.x - r * 0.9, p.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.32, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawWall(wall, isNearest) {
    const zFront = wall.z;
    const zBack = wall.z + WALL_DEPTH;
    if (zFront <= 0.6) return;

    const tw = meta().trackW;
    const wh = meta().wallH;
    const matched = isNearest && (state === 'playing' || state === 'paused' || state === 'countdown') && isPlayerMatchedToWall(wall);

    let alpha = 1;
    if (zFront > SPAWN_Z - 4) {
      alpha = Math.max(0, (SPAWN_Z - zFront) / 4);
    } else if (zFront < PLAYER_Z - 0.3) {
      alpha = Math.max(0, (zFront - 0.7) / (PLAYER_Z - 1.0));
    }

    const fBL = project(-tw / 2, 0, zFront);
    const fBR = project(tw / 2, 0, zFront);
    const fTL = project(-tw / 2, wh, zFront);
    const fTR = project(tw / 2, wh, zFront);

    const bTL = project(-tw / 2, wh, zBack);
    const bTR = project(tw / 2, wh, zBack);

    const wallW = fBR.x - fBL.x;
    const wallH = fBL.y - fTL.y;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. 3D Top roof face
    const topGrad = ctx.createLinearGradient(0, bTL.y, 0, fTL.y);
    topGrad.addColorStop(0, wall.shadow ? '#2b3245' : '#334470');
    topGrad.addColorStop(1, wall.shadow ? '#1b2030' : '#263459');
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.moveTo(bTL.x, bTL.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.lineTo(fTR.x, fTR.y);
    ctx.lineTo(fTL.x, fTL.y);
    ctx.closePath();
    ctx.fill();

    if (currentMode === 'v2') {
      if (!Array.isArray(wall.holes)) {
        ctx.restore();
        return;
      }
      ctx.strokeStyle = wall.wildcard ? getRainbowColor() : 'rgba(130, 165, 240, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const holeP = project(0, wh * 0.44, zFront);
      const holeRadiusPx = Math.min((wallW / wall.laneCount) * 0.34, wallH * 0.34);

      const holeVisualX = (i) => {
        let lanePos = i;
        if (wall.mutator === 'shift' && wall.shiftProgress > 0 && wall.shiftProgress < 1) {
          if (i === wall.swapA) lanePos = wall.swapA + wall.shiftProgress;
          else if (i === wall.swapB) lanePos = wall.swapB - wall.shiftProgress;
        }
        const laneW = tw / wall.laneCount;
        return -tw / 2 + laneW * (lanePos + 0.5);
      };

      ctx.beginPath();
      ctx.rect(fTL.x, fTL.y, wallW, wallH);
      for (let i = 0; i < wall.laneCount; i++) {
        const lx = holeVisualX(i);
        const center = project(lx, wh * 0.44, zFront);
        traceShapePath(ctx, wall.holes[i], center.x, holeP.y, holeRadiusPx);
      }

      const frontGrad = ctx.createLinearGradient(0, fTL.y, 0, fBL.y);
      frontGrad.addColorStop(0, wall.shadow ? '#1a1f2e' : '#222f52');
      frontGrad.addColorStop(1, wall.shadow ? '#0f131f' : '#141c33');
      ctx.fillStyle = frontGrad;
      ctx.fill('evenodd');

      // Panel dividers
      const laneW = tw / wall.laneCount;
      ctx.strokeStyle = 'rgba(100, 130, 200, 0.28)';
      ctx.lineWidth = 1;
      for (let i = 1; i < wall.laneCount; i++) {
        const dx = -tw / 2 + laneW * i;
        const pT = project(dx, wh, zFront);
        const pB = project(dx, 0, zFront);
        ctx.beginPath();
        ctx.moveTo(pT.x, pT.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
      }

      ctx.strokeStyle = wall.hit
        ? '#fb7185'
        : wall.wildcard
          ? getRainbowColor()
          : matched
            ? '#93c5fd'
            : '#4a6099';
      ctx.lineWidth = Math.max(1.2, (matched ? 3 : 2.2) * (PLAYER_Z / zFront));
      ctx.strokeRect(fTL.x, fTL.y, wallW, wallH);

      for (let i = 0; i < wall.laneCount; i++) {
        const shape = wall.holes[i];
        const color = wall.wildcard
          ? getRainbowColor(i * 60)
          : wall.shadow
            ? '#e2e8f0'
            : SHAPES[shape].color;
        const lx = holeVisualX(i);
        const center = project(lx, wh * 0.44, zFront);
        const isMatchedHole = matched && i === playerLane;

        ctx.beginPath();
        traceShapePath(ctx, shape, center.x, holeP.y, holeRadiusPx);
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, Math.min(5.2, holeRadiusPx * (isMatchedHole ? 0.18 : 0.14)));
        ctx.shadowColor = color;
        ctx.shadowBlur = isMatchedHole ? 22 : (zFront < 12 ? 12 : 5);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Shift swap telegraph arrows for v2
      if (wall.mutator === 'shift' && wall.shiftProgress < 1) {
        const midX = (laneCenterX(wall.swapA, wall.laneCount) + laneCenterX(wall.swapB, wall.laneCount)) * 0.5;
        const pTop = project(midX, wh + 0.12, zFront);
        ctx.fillStyle = '#fbbf24';
        ctx.font = `900 ${Math.max(10, Math.round(14 * (PLAYER_Z / zFront) * 1.4))}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⇄', pTop.x, pTop.y);
      }
    } else {
      if (!wall.shape || !SHAPES[wall.shape]) {
        ctx.restore();
        return;
      }
      const holeColor = wall.wildcard
        ? getRainbowColor()
        : wall.shadow
          ? '#e2e8f0'
          : SHAPES[wall.shape].color;
      const lanes = currentMode === 'v3' ? 3 : 1;
      const laneW = tw / lanes;
      const renderLanePos = typeof wall.renderLane === 'number' ? wall.renderLane : wall.lane;
      const hl1 = -tw / 2 + laneW * renderLanePos;
      const hl2 = hl1 + laneW;
      const hbL = project(hl1, wh, zBack);
      const hbR = project(hl2, wh, zBack);
      const hfL = project(hl1, wh, zFront);
      const hfR = project(hl2, wh, zFront);

      ctx.fillStyle = holeColor;
      ctx.globalAlpha = alpha * (wall.shadow ? 0.2 : 0.36);
      ctx.beginPath();
      ctx.moveTo(hbL.x, hbL.y);
      ctx.lineTo(hbR.x, hbR.y);
      ctx.lineTo(hfR.x, hfR.y);
      ctx.lineTo(hfL.x, hfL.y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = alpha;

      ctx.strokeStyle = currentMode === 'v4' ? holeColor : (wall.wildcard ? holeColor : 'rgba(130, 165, 240, 0.35)');
      ctx.lineWidth = Math.max(1.2, 2 * (PLAYER_Z / zFront));
      ctx.beginPath();
      ctx.moveTo(bTL.x, bTL.y);
      ctx.lineTo(bTR.x, bTR.y);
      ctx.lineTo(fTR.x, fTR.y);
      ctx.lineTo(fTL.x, fTL.y);
      ctx.closePath();
      ctx.stroke();

      const holeWorldX = -tw / 2 + laneW * (renderLanePos + 0.5);
      const holeCenter = project(holeWorldX, wh * 0.46, zFront);
      const holeRadiusPx = Math.min((wallW / lanes) * 0.33, wallH * 0.36);

      ctx.beginPath();
      ctx.rect(fTL.x, fTL.y, wallW, wallH);
      traceShapePath(ctx, wall.shape, holeCenter.x, holeCenter.y, holeRadiusPx);

      const frontGrad = ctx.createLinearGradient(0, fTL.y, 0, fBL.y);
      frontGrad.addColorStop(0, wall.shadow ? '#1a1f2e' : '#222f52');
      frontGrad.addColorStop(1, wall.shadow ? '#0f131f' : '#141c33');
      ctx.fillStyle = frontGrad;
      ctx.fill('evenodd');

      ctx.strokeStyle = wall.hit
        ? '#fb7185'
        : wall.wildcard
          ? holeColor
          : matched
            ? holeColor
            : '#4a6099';
      ctx.lineWidth = Math.max(1.2, (matched ? 3.2 : 2.3) * (PLAYER_Z / zFront));
      ctx.strokeRect(fTL.x, fTL.y, wallW, wallH);

      ctx.beginPath();
      traceShapePath(ctx, wall.shape, holeCenter.x, holeCenter.y, holeRadiusPx);
      ctx.strokeStyle = holeColor;
      ctx.lineWidth = Math.max(1.8, Math.min(5.6, holeRadiusPx * (matched ? 0.19 : 0.14)));
      ctx.shadowColor = holeColor;
      ctx.shadowBlur = matched ? 24 : (zFront < 14 ? 14 : 6);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Wildcard "ANY" label
      if (wall.wildcard) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.max(8, Math.round(holeRadiusPx * 0.42))}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ANY', holeCenter.x, holeCenter.y);
      }

      // Shift telegraph arrow (v3)
      if (wall.mutator === 'shift' && wall.shiftProgress < 1) {
        const pTop = project(holeWorldX, wh + 0.14, zFront);
        ctx.fillStyle = '#fbbf24';
        ctx.font = `900 ${Math.max(11, Math.round(16 * (PLAYER_Z / zFront) * 1.4))}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wall.shiftDir > 0 ? '▶▶' : '◀◀', pTop.x, pTop.y);
      }

      // Morph telegraph badge (v4 / v3) before flip
      if (wall.mutator === 'morph' && !wall.morphed && wall.targetShape) {
        const targetInfo = SHAPES[wall.targetShape];
        const pTop = project(holeWorldX, wh + 0.16, zFront);
        const badgeR = Math.max(6, Math.min(16, holeRadiusPx * 0.36));
        ctx.save();
        ctx.strokeStyle = wall.shadow ? '#e2e8f0' : targetInfo.color;
        ctx.lineWidth = Math.max(1.5, badgeR * 0.22);
        ctx.shadowColor = targetInfo.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        traceShapePath(ctx, wall.targetShape, pTop.x, pTop.y, badgeR);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function drawPlayerObject() {
    const info = SHAPES[playerShape];
    if (!info) return;
    const baseHover = currentMode === 'v4' ? 0.42 : 0.34;
    const hoverY = baseHover + Math.sin(playerBounce) * 0.035;
    const pFloor = project(playerX, 0, PLAYER_Z);
    const pObj = project(playerX, hoverY, PLAYER_Z);
    const baseR = (currentMode === 'v4' ? 34 : 30) * uiScale;
    const r = baseR * (1 + morphPulse * 0.18);

    ctx.save();

    // Floor shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(pFloor.x, pFloor.y, r * 0.92, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shield halo ring
    if (hasShield) {
      const haloR = r * (1.36 + Math.sin(runTime * 5) * 0.04 + shieldPulse * 0.25);
      ctx.save();
      ctx.beginPath();
      ctx.arc(pObj.x, pObj.y, haloR, 0, Math.PI * 2);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = Math.max(2, 2.8 * uiScale);
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 16;
      ctx.globalAlpha = 0.78;
      ctx.stroke();
      ctx.restore();
    }

    // 3D drop extrusion
    ctx.beginPath();
    traceShapePath(ctx, playerShape, pObj.x, pObj.y + 6 * uiScale, r);
    ctx.fillStyle = 'rgba(10, 15, 28, 0.9)';
    ctx.fill();
    ctx.strokeStyle = info.color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = Math.max(1.5, 2 * uiScale);
    ctx.stroke();

    // Main player shape
    ctx.globalAlpha = 1;
    ctx.beginPath();
    traceShapePath(ctx, playerShape, pObj.x, pObj.y, r);
    ctx.fillStyle = 'rgba(17, 25, 45, 0.92)';
    ctx.fill();

    ctx.strokeStyle = info.color;
    ctx.lineWidth = Math.max(2.5, 4.5 * uiScale);
    ctx.shadowColor = feverActive ? '#fbbf24' : info.color;
    ctx.shadowBlur = 18 + morphPulse * 14 + (feverActive ? 8 : 0);
    ctx.stroke();

    // Inner core
    ctx.shadowBlur = 0;
    ctx.beginPath();
    traceShapePath(ctx, playerShape, pObj.x, pObj.y, r * 0.48);
    ctx.fillStyle = info.color;
    ctx.globalAlpha = 0.28 + morphPulse * 0.25;
    ctx.fill();

    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.restore();
    }
  }

  function drawFloatTexts() {
    const fontSize = Math.max(13, Math.round(18 * uiScale));
    for (const ft of floatTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${fontSize}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 10;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  // Main loop
  let lastTime = performance.now();

  function updateWallMutators(w) {
    if (w.passed) return;
    if (w.mutator === 'shift') {
      const startZ = 14.5;
      const endZ = 9.2;
      if (w.z <= startZ) {
        const raw = Math.max(0, Math.min(1, (startZ - w.z) / (startZ - endZ)));
        // Smoothstep easing
        const t = raw * raw * (3 - 2 * raw);
        w.shiftProgress = t;
        if (currentMode === 'v3') {
          w.renderLane = w.startLane + (w.targetLane - w.startLane) * t;
          if (t >= 0.5 && w.lane !== w.targetLane) {
            w.lane = w.targetLane;
            sfxWallMutate();
          }
        } else if (currentMode === 'v2' && t >= 1 && !w.swapped) {
          w.swapped = true;
          const tmp = w.holes[w.swapA];
          w.holes[w.swapA] = w.holes[w.swapB];
          w.holes[w.swapB] = tmp;
          sfxWallMutate();
        }
      }
    } else if (w.mutator === 'morph' && !w.morphed && w.z <= 11.4) {
      w.morphed = true;
      w.shape = w.targetShape;
      sfxWallMutate();
      const lanes = currentMode === 'v3' ? 3 : 1;
      const p = project(laneCenterX(w.lane, lanes), meta().wallH * 0.46, w.z);
      addParticles(p.x, p.y, SHAPES[w.shape].color, 10, 140);
    }
  }

  function update(dt) {
    // Handle Resume Countdown
    if (state === 'countdown') {
      countdownTimer -= dt;
      const secInt = Math.ceil(countdownTimer / 0.7);
      if (secInt !== lastCountdownInt && secInt >= 1) {
        lastCountdownInt = secInt;
        countdownNum.textContent = String(secInt);
        countdownNum.style.animation = 'none';
        void countdownNum.offsetWidth;
        countdownNum.style.animation = '';
        sfxCountdown(false);
      }
      if (countdownTimer <= 0) {
        countdownOverlay.classList.add('hidden');
        state = 'playing';
        sfxCountdown(true);
        updateHUD();
      }
      return;
    }

    if (state === 'paused') return;

    // Timers
    if (autoSlowTimer > 0) {
      autoSlowTimer = Math.max(0, autoSlowTimer - dt);
    }

    if (state === 'playing' && focusActive) {
      focusCharge = Math.max(0, focusCharge - FOCUS_DRAIN_PER_SEC * dt);
      if (focusCharge <= 0) {
        focusActive = false;
        sfxFocusToggle(false);
      }
    }

    if (state === 'playing') {
      runTime += dt;
      const baseSpd = getBaseSpeedMultiplier();
      if (baseSpd > maxSpeedReached) maxSpeedReached = baseSpd;
      updateAdaptiveMusic(dt);
    }

    const worldSpeed = state === 'playing' ? getWorldSpeed() : (state === 'idle' ? 3.2 : 0.8);
    trackScroll += worldSpeed * dt;
    playerBounce += dt * 5.2 * getSlowMoScale();

    if (morphPulse > 0) morphPulse = Math.max(0, morphPulse - dt * 6);
    if (shieldPulse > 0) shieldPulse = Math.max(0, shieldPulse - dt * 3);
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) unlockBanner.classList.add('hidden');
    }

    // Live auto-playing demo while on the mode select screen
    if (state === 'idle') {
      const targetX = laneCenterX(playerLane, activeLaneCount);
      playerX += (targetX - playerX) * (1 - Math.exp(-14 * dt));

      for (const w of walls) {
        w.z -= worldSpeed * dt;
      }

      const nextWall = walls
        .filter((w) => w.z > PLAYER_Z + 0.2)
        .sort((a, b) => a.z - b.z)[0];

      if (nextWall && nextWall.z < 8.2) {
        if (currentMode === 'v2' && Array.isArray(nextWall.holes)) {
          const matchLane = nextWall.holes.indexOf(playerShape);
          if (matchLane !== -1) playerLane = matchLane;
        } else if (currentMode === 'v3' && nextWall.shape) {
          playerLane = nextWall.lane;
          if (playerShape !== nextWall.shape) {
            playerShape = nextWall.shape;
            morphPulse = 0.8;
          }
        } else if (currentMode === 'v4' && nextWall.shape) {
          if (playerShape !== nextWall.shape) {
            playerShape = nextWall.shape;
            morphPulse = 0.8;
          }
        }
      }

      walls = walls.filter((w) => w.z > 0.65);
      const spacing = meta().wallSpacing;
      const farthestZ = walls.reduce((max, w) => Math.max(max, w.z), 0);
      if (farthestZ < SPAWN_Z - spacing) {
        walls.push(createWall(farthestZ + spacing));
      }
    }

    if (state === 'playing') {
      const targetX = laneCenterX(playerLane, activeLaneCount);
      const lerpFactor = 1 - Math.exp(-22 * dt);
      playerX += (targetX - playerX) * lerpFactor;

      // Update & collect bonus orbs
      for (const orb of orbs) {
        const prevZ = orb.z;
        orb.z -= worldSpeed * dt;
        if (!orb.collected && prevZ >= PLAYER_Z - 0.35 && orb.z <= PLAYER_Z + 0.35) {
          const orbX = laneCenterX(orb.lane, orb.laneCount);
          const laneW = meta().trackW / orb.laneCount;
          if (playerLane === orb.lane || Math.abs(playerX - orbX) < laneW * 0.42) {
            orb.collected = true;
            const pts = feverActive ? 6 : 3;
            score += pts;
            if (score > best) {
              best = score;
              saveBest(currentMode, best);
            }
            if (focusUnlocked) {
              focusCharge = Math.min(100, focusCharge + 22);
            }
            sfxOrb();
            const p = project(orbX, 0.42, PLAYER_Z);
            addParticles(p.x, p.y, '#fde047', 16, 220);
            addFloatText(`+${pts} ORB!`, '#fde047', p.x, p.y - 30);
            updateHUD();
          }
        }
      }
      orbs = orbs.filter((o) => !o.collected && o.z > 0.7);

      for (const w of walls) {
        const prevZ = w.z;
        w.z -= worldSpeed * dt;
        updateWallMutators(w);

        if (!w.passed && prevZ >= PLAYER_Z && w.z <= PLAYER_Z) {
          w.passed = true;

          let matched = false;
          let failReason = '';

          if (w.wildcard) {
            if (currentMode === 'v3') {
              matched = playerLane === w.lane;
              if (!matched) failReason = 'Steered into the solid wall instead of the wildcard gate.';
            } else {
              matched = true;
            }
          } else if (currentMode === 'v2') {
            const laneIdx = Math.min(w.laneCount - 1, Math.max(0, playerLane));
            const holeShape = w.holes[laneIdx];
            matched = holeShape === playerShape;
            if (!matched) {
              failReason = `Your ${SHAPES[playerShape].label} hit the ${SHAPES[holeShape].label} hole.`;
            }
          } else if (currentMode === 'v3') {
            const wrongLane = playerLane !== w.lane;
            const wrongShape = playerShape !== w.shape;
            matched = !wrongLane && !wrongShape;
            if (!matched) {
              if (wrongLane && wrongShape) {
                failReason = `Missed the hole and needed ${SHAPES[w.shape].label}.`;
              } else if (wrongLane) {
                failReason = 'Steered into the solid wall instead of the hole.';
              } else {
                failReason = `Right lane, but ${SHAPES[playerShape].label} didn't fit ${SHAPES[w.shape].label}.`;
              }
            }
          } else {
            matched = playerShape === w.shape;
            if (!matched) {
              failReason = `Your ${SHAPES[playerShape].label} didn't fit the ${SHAPES[w.shape].label} wall.`;
            }
          }

          if (matched) {
            wallsCleared += 1;
            streak += 1;
            if (streak > bestStreak) bestStreak = streak;

            // Fever activates in Act 3+ at streak >= 10
            const justEnteredFever = !feverActive && wallsCleared >= ACT_THRESHOLDS.AGENCY && streak >= FEVER_STREAK_REQ;
            if (justEnteredFever) {
              feverActive = true;
              showBanner('STREAK BONUS', 'FEVER 2x ACTIVE!', '#fbbf24', 1.6);
            }

            const isClutch = (runTime - lastPlayerActionAt) <= CLUTCH_WINDOW_SEC;
            const mult = feverActive ? 2 : 1;
            let gained = 1 * mult;
            if (isClutch) gained += 1 * mult;
            if (w.wildcard) gained += 2 * mult;

            score += gained;
            if (score > best) {
              best = score;
              saveBest(currentMode, best);
            }

            // Focus meter recharge (Act 3+)
            if (focusUnlocked && !focusActive) {
              const chargeGain = 10 + (isClutch ? 6 : 0) + (w.wildcard ? 14 : 0);
              focusCharge = Math.min(100, focusCharge + chargeGain);
            }

            // Shield recharge (earns at 20 clean walls -> first shield arrives at Act 2!)
            if (!hasShield) {
              shieldProgress += 1;
              if (shieldProgress >= SHIELD_STREAK_STEP) {
                hasShield = true;
                shieldProgress = 0;
                shieldPulse = 1;
                sfxShieldGain();
                addFloatText('🛡 SHIELD READY!', '#22d3ee', CX, H * 0.44);
              }
            }

            sfxPass(streak, isClutch, w.wildcard);

            const p = project(playerX, 0.38, PLAYER_Z);
            const burstColor = w.wildcard ? getRainbowColor() : SHAPES[playerShape].color;
            addParticles(p.x, p.y, burstColor, w.wildcard ? 26 : 18, 240);

            if (w.wildcard) {
              addFloatText(`WILDCARD +${gained}`, '#fde047', p.x, p.y - 40);
            } else if (isClutch) {
              addFloatText(`CLUTCH +${gained}`, '#fbbf24', p.x, p.y - 40);
            } else {
              addFloatText(mult > 1 ? `FIT! +${gained}` : 'FIT!', SHAPES[playerShape].color, p.x, p.y - 38);
            }

            const prevHex = hexUnlocked;
            checkActTransitions();

            // v2 automatic shape shift (skip immediate shift on the exact wall Hexagon unlocked)
            if (currentMode === 'v2' && !(hexUnlocked && !prevHex)) {
              wallsUntilShift -= 1;
              if (wallsUntilShift <= 0) {
                playerShape = nextPlayerShapeV2;
                nextPlayerShapeV2 = rollNextShapeV2(playerShape);
                wallsUntilShift = 3;
                sfxShift();
                showBanner('SHAPE SHIFT', SHAPES[playerShape].label, SHAPES[playerShape].color, 1.25);
              }
            }

            updateHUD();
          } else if (hasShield) {
            // Shield absorbs the crash!
            hasShield = false;
            shieldProgress = 0;
            streak = 0;
            feverActive = false;
            w.hit = true;
            autoSlowTimer = Math.max(autoSlowTimer, 1.15);
            sfxShieldBreak();
            triggerShake(0.24, 9);
            const p = project(playerX, 0.38, PLAYER_Z);
            addParticles(p.x, p.y, '#22d3ee', 28, 290);
            addFloatText('SHIELD SAVED!', '#22d3ee', p.x, p.y - 42);
            updateHUD();
          } else {
            w.hit = true;
            endGame(failReason);
            return;
          }
        }
      }

      walls = walls.filter((w) => w.z > 0.65);
      spawnNextWall();

      // Keep Focus & speed readout live during active slow-mo
      if (focusUnlocked || autoSlowTimer > 0) {
        updateHUD();
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      const dx = (Math.random() - 0.5) * shakeIntensity * 2;
      const dy = (Math.random() - 0.5) * shakeIntensity * 2;
      ctx.translate(dx, dy);
    }

    drawBackgroundAndTrack();

    // Find nearest upcoming wall for matched-wall glow
    let nearestWall = null;
    for (const w of walls) {
      if (!w.passed && w.z > PLAYER_Z) {
        if (!nearestWall || w.z < nearestWall.z) nearestWall = w;
      }
    }

    // Depth-sort walls and orbs behind player
    const backDrawables = [];
    for (const w of walls) {
      if (w.z > PLAYER_Z) backDrawables.push({ type: 'wall', z: w.z, obj: w });
    }
    for (const o of orbs) {
      if (!o.collected && o.z > PLAYER_Z) backDrawables.push({ type: 'orb', z: o.z, obj: o });
    }
    backDrawables.sort((a, b) => b.z - a.z);

    for (const item of backDrawables) {
      if (item.type === 'wall') drawWall(item.obj, item.obj === nearestWall);
      else drawOrb(item.obj);
    }

    drawPlayerObject();

    // Walls & orbs passing in front of player
    const frontWalls = walls.filter((w) => w.z <= PLAYER_Z).sort((a, b) => b.z - a.z);
    for (const w of frontWalls) {
      drawWall(w, false);
    }

    drawParticles();
    drawFloatTexts();

    ctx.restore();
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
  }

  // Event listeners
  modeCards.forEach((card) => {
    card.addEventListener('click', () => {
      selectMode(card.dataset.mode);
    });
  });

  modesBtn.addEventListener('click', () => {
    if (state === 'playing') {
      pauseGame();
    } else if (state !== 'countdown') {
      openModeMenu();
    }
  });

  pauseBtn.addEventListener('click', () => {
    if (state === 'playing') pauseGame();
    else if (state === 'paused') resumeWithCountdown();
  });

  chooseTypeBtn.addEventListener('click', openModeMenu);
  restartBtn.addEventListener('click', startGame);

  startBtn.addEventListener('click', () => {
    if (state === 'paused') resumeWithCountdown();
    else startGame();
  });

  focusBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ensureAudio();
    toggleFocus();
  });

  muteBtn.addEventListener('click', () => {
    muted = !muted;
    muteBtn.textContent = muted ? '🔇' : '🔊';
  });

  // Auto-pause when switching browser tabs during a run
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') {
      pauseGame();
    }
  });

  function flashPressed(el) {
    el.classList.add('pressed');
    setTimeout(() => el.classList.remove('pressed'), 100);
  }

  // Lane buttons (v2)
  laneButtons.forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      ensureAudio();
      if (state !== 'playing' || currentMode !== 'v2') return;
      const lane = Number(btn.dataset.lane);
      if (lane === 3 && !hexUnlocked) return;
      flashPressed(btn);
      setPlayerLane(lane);
    });
  });

  // Steer buttons (v3)
  steerLeftBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ensureAudio();
    if (state !== 'playing' || currentMode !== 'v3') return;
    flashPressed(steerLeftBtn);
    setPlayerLane(playerLane - 1);
  });

  steerRightBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ensureAudio();
    if (state !== 'playing' || currentMode !== 'v3') return;
    flashPressed(steerRightBtn);
    setPlayerLane(playerLane + 1);
  });

  // Direct lane click/tap & slide on canvas (v2 & v3)
  let activeCanvasPointerId = null;

  function steerToCanvasClientX(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const relX = (clientX - rect.left) / rect.width;
    const targetLane = Math.min(activeLaneCount - 1, Math.max(0, Math.floor(relX * activeLaneCount)));
    setPlayerLane(targetLane);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing' || !meta().clickableCanvas) return;
    e.preventDefault();
    ensureAudio();
    activeCanvasPointerId = e.pointerId;
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    }
    steerToCanvasClientX(e.clientX);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (activeCanvasPointerId !== e.pointerId) return;
    if (state !== 'playing' || !meta().clickableCanvas) return;
    e.preventDefault();
    steerToCanvasClientX(e.clientX);
  });

  function releaseCanvasPointer(e) {
    if (activeCanvasPointerId === e.pointerId) {
      activeCanvasPointerId = null;
    }
  }
  canvas.addEventListener('pointerup', releaseCanvasPointer);
  canvas.addEventListener('pointercancel', releaseCanvasPointer);

  // Shape morph buttons (v3 & v4)
  shapeButtons.forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      ensureAudio();
      if (state !== 'playing' || currentMode === 'v2') return;
      if (btn.classList.contains('locked')) return;
      flashPressed(btn);
      setPlayerShape(btn.dataset.shape);
    });
  });

  // Keyboard controls
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const key = e.key.toLowerCase();

    if (state === 'playing' && (e.key === 'Escape' || key === 'p')) {
      e.preventDefault();
      pauseGame();
      return;
    }

    if (state === 'paused') {
      if (e.key === 'Escape' || key === 'p' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        resumeWithCountdown();
      }
      return;
    }

    if (state === 'countdown') return;

    if (state === 'gameover' && e.key === 'Escape') {
      e.preventDefault();
      openModeMenu();
      return;
    }

    if (state !== 'playing' && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      startGame();
      return;
    }

    if (state !== 'playing') return;

    // Focus slow-mo toggle (Space or Shift)
    if (e.key === ' ' || e.key === 'Shift') {
      e.preventDefault();
      toggleFocus();
      return;
    }

    if (currentMode === 'v2') {
      const directLane = { '1': 0, 'a': 0, '2': 1, 's': 1, '3': 2, 'd': 2, '4': 3, 'f': 3 };
      if (key in directLane) {
        const target = directLane[key];
        if (target < activeLaneCount) {
          const btn = laneButtons[target];
          btn.classList.add('pressed');
          setTimeout(() => btn.classList.remove('pressed'), 100);
          setPlayerLane(target);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPlayerLane(playerLane - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPlayerLane(playerLane + 1);
      }
      return;
    }

    if (currentMode === 'v3') {
      if (e.key === 'ArrowLeft' || key === 'a') {
        e.preventDefault();
        steerLeftBtn.classList.add('pressed');
        setTimeout(() => steerLeftBtn.classList.remove('pressed'), 100);
        setPlayerLane(playerLane - 1);
        return;
      }
      if (e.key === 'ArrowRight' || key === 'd') {
        e.preventDefault();
        steerRightBtn.classList.add('pressed');
        setTimeout(() => steerRightBtn.classList.remove('pressed'), 100);
        setPlayerLane(playerLane + 1);
        return;
      }
    }

    // Shape morph keys (v3 uses 1-4; v4 uses 1-4 or A/S/D/F)
    const shapeMap = currentMode === 'v4'
      ? { '1': 'circle', 'a': 'circle', '2': 'triangle', 's': 'triangle', '3': 'square', 'd': 'square', '4': 'hexagon', 'f': 'hexagon' }
      : { '1': 'circle', '2': 'triangle', '3': 'square', '4': 'hexagon' };

    if (key in shapeMap) {
      const targetShape = shapeMap[key];
      const btn = shapeButtons.find((b) => b.dataset.shape === targetShape);
      if (btn && !btn.classList.contains('locked')) {
        btn.classList.add('pressed');
        setTimeout(() => btn.classList.remove('pressed'), 100);
        setPlayerShape(targetShape);
      }
    }
  });

  // Responsive canvas sizing
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => resizeCanvas());
    ro.observe(stageWrap);
  }
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 60));

  // Init
  refreshModeCardBests();
  selectMode('v4');
  resizeCanvas();
  requestAnimationFrame(loop);
})();
