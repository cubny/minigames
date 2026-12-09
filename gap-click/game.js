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
  const boostVignette = document.getElementById('boost-vignette');
  const phasePill = document.getElementById('phase-pill');
  const modPill = document.getElementById('mod-pill');
  const wavePill = document.getElementById('wave-pill');
  const streakPill = document.getElementById('streak-pill');
  const shieldPill = document.getElementById('shield-pill');
  const ghostPill = document.getElementById('ghost-pill');
  const magnetPill = document.getElementById('magnet-pill');
  const focusBtn = document.getElementById('focus-btn');
  const focusFill = document.getElementById('focus-fill');
  const burstBtn = document.getElementById('burst-btn');
  const boostBtn = document.getElementById('boost-btn');
  const runOptions = document.getElementById('run-options');
  const runOptionsHelp = document.getElementById('run-options-help');
  const missionsStrip = document.getElementById('missions-strip');
  const missionsDoneCount = document.getElementById('missions-done-count');
  const missionsList = document.getElementById('missions-list');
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
  const optionsBtn = document.getElementById('options-btn');
  const restartBtn = document.getElementById('restart-btn');
  const chooseTypeBtn = document.getElementById('choose-type-btn');
  const titleEmblem = document.getElementById('title-emblem');
  const nesCopyright = document.getElementById('nes-copyright');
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
  const actSelectButtons = Array.from(document.querySelectorAll('[data-start-act]'));
  const modToggleButtons = Array.from(document.querySelectorAll('[data-mod]'));
  const optRows = Array.from(document.querySelectorAll('[data-opt-row]'));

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
    W = Math.round(rect.width);
    H = Math.round(rect.height);
    CX = W / 2;

    const focalByW = (W * 0.84 * PLAYER_Z) / 3.3;
    const focalByH = (H * 0.72 * PLAYER_Z) / CAM_Y;
    FOCAL = Math.min(focalByW, focalByH);
    const floorDrop = CAM_Y * (FOCAL / PLAYER_Z);
    HORIZON_Y = Math.max(H * 0.17, Math.min(H * 0.34, H * 0.87 - floorDrop));

    uiScale = Math.max(0.85, FOCAL / DESKTOP_FOCAL);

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
  const BOOST_SPEED_FACTOR = 1.72;
  const SHIELD_STREAK_STEP = 20;
  const FEVER_STREAK_REQ = 10;
  const OVERDRIVE_STREAK_REQ = 25;
  const HYPER_STREAK_REQ = 45;
  const CLUTCH_WINDOW_SEC = 0.36;
  const GRACE_WINDOW_SEC = 0.068;
  const TUNNEL_DEPTH = 2.5;
  const MAGNET_DURATION = 10;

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
      color: '#3cbcfc',
      svg: '<circle cx="16" cy="16" r="10" />',
    },
    triangle: {
      label: 'TRIANGLE',
      color: '#f8b800',
      svg: '<polygon points="16,5 27,25 5,25" />',
    },
    square: {
      label: 'SQUARE',
      color: '#58f898',
      svg: '<rect x="7" y="7" width="18" height="18" />',
    },
    hexagon: {
      label: 'HEXAGON',
      color: '#f85898',
      svg: '<polygon points="16,5 25.5,10.5 25.5,21.5 16,27 6.5,21.5 6.5,10.5" />',
    },
  };

  // Seeded PRNG (mulberry32) for Daily Runs & reproducible seeds
  let rng = Math.random;

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function setRunSeed(seedStr) {
    rng = seedStr ? mulberry32(hashString(seedStr)) : Math.random;
  }

  // Persistence helpers
  function bestKey(mode, isDaily = false) {
    return isDaily
      ? `oldbit_gap_click_daily_${getTodayKey()}_${mode}`
      : `oldbit_gap_click_best_${mode}`;
  }

  function loadBest(mode, isDaily = false) {
    return Number(localStorage.getItem(bestKey(mode, isDaily)) || 0);
  }

  function saveBest(mode, val, isDaily = false) {
    localStorage.setItem(bestKey(mode, isDaily), String(val));
  }

  const MEDAL_ORDER = ['bronze', 'silver', 'gold', 'platinum'];
  const MEDAL_LABELS = { bronze: 'BRZ', silver: 'SLV', gold: 'GLD', platinum: 'PLT' };

  function loadBestMedal(mode) {
    return localStorage.getItem(`oldbit_gap_click_medal_${mode}`) || '';
  }

  function saveBestMedal(mode, cls) {
    if (!cls) return;
    const prev = loadBestMedal(mode);
    if (MEDAL_ORDER.indexOf(cls) > MEDAL_ORDER.indexOf(prev)) {
      localStorage.setItem(`oldbit_gap_click_medal_${mode}`, cls);
    }
  }

  function loadMaxAct(mode) {
    return Math.max(1, Math.min(5, Number(localStorage.getItem(`oldbit_gap_click_maxact_${mode}`) || 1)));
  }

  function saveMaxAct(mode, act) {
    const clamped = Math.max(1, Math.min(5, act));
    if (clamped > loadMaxAct(mode)) {
      localStorage.setItem(`oldbit_gap_click_maxact_${mode}`, String(clamped));
    }
  }

  // Run Missions system
  const MISSIONS_KEY = 'oldbit_gap_click_missions_v1';
  const MISSION_POOL = [
    { id: 'clutch4', label: 'Get 4 Clutch fits', event: 'clutch', target: 4 },
    { id: 'boost8', label: 'Pass 8 walls Boosting', event: 'boost_pass', target: 8 },
    { id: 'pickup4', label: 'Grab 4 Orbs / Rings', event: 'pickup', target: 4 },
    { id: 'tunnel2', label: 'Clear 2 Tunnels', event: 'tunnel', target: 2 },
    { id: 'burst1', label: 'Use Focus Burst', event: 'focus_burst', target: 1 },
    { id: 'fever1', label: 'Reach 2x Fever', event: 'fever2', target: 1 },
    { id: 'overdrive1', label: 'Reach 3x Overdrive', event: 'fever3', target: 1 },
    { id: 'anti3', label: 'Clear 3 Anti-Walls', event: 'anti_wall', target: 3 },
    { id: 'finale1', label: 'Clear an Act Finale', event: 'finale', target: 1 },
    { id: 'walls30', label: 'Clear 30 walls in 1 run', event: 'wall_run', target: 30 },
  ];

  function loadMissionState() {
    try {
      const raw = localStorage.getItem(MISSIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.active) && parsed.active.length === 3) return parsed;
      }
    } catch (_) {}
    return {
      completedCount: 0,
      active: MISSION_POOL.slice(0, 3).map((m) => ({ id: m.id, progress: 0, done: false })),
    };
  }

  let missionState = loadMissionState();

  function saveMissionState() {
    try {
      localStorage.setItem(MISSIONS_KEY, JSON.stringify(missionState));
    } catch (_) {}
  }

  function refillCompletedMissions() {
    const usedIds = new Set(missionState.active.filter((m) => !m.done).map((m) => m.id));
    let changed = false;
    missionState.active = missionState.active.map((slot) => {
      if (!slot.done) return slot;
      changed = true;
      const candidates = MISSION_POOL.filter((m) => !usedIds.has(m.id));
      const next = candidates.length
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : MISSION_POOL[Math.floor(Math.random() * MISSION_POOL.length)];
      usedIds.add(next.id);
      return { id: next.id, progress: 0, done: false };
    });
    if (changed) saveMissionState();
  }

  function renderMissionsUI() {
    if (!missionsList) return;
    missionsDoneCount.textContent = `${missionState.completedCount} DONE`;
    missionsList.innerHTML = missionState.active
      .map((slot) => {
        const def = MISSION_POOL.find((m) => m.id === slot.id) || MISSION_POOL[0];
        const progText = slot.done ? '✓' : `${Math.min(slot.progress, def.target)}/${def.target}`;
        return `<div class="mission-item${slot.done ? ' done' : ''}"><span>${def.label}</span><span class="mission-prog">${progText}</span></div>`;
      })
      .join('');
  }

  function recordMissionEvent(eventType, amount = 1) {
    if (state !== 'playing') return;
    let anyDone = false;
    for (const slot of missionState.active) {
      if (slot.done) continue;
      const def = MISSION_POOL.find((m) => m.id === slot.id);
      if (!def || def.event !== eventType) continue;
      if (eventType === 'wall_run') {
        slot.progress = Math.max(slot.progress, amount);
      } else {
        slot.progress += amount;
      }
      if (slot.progress >= def.target) {
        slot.progress = def.target;
        slot.done = true;
        missionState.completedCount += 1;
        anyDone = true;
        showBanner('MISSION COMPLETE!', def.label.toUpperCase(), '#4ade80', 2.0);
        sfxShieldGain();
      }
    }
    if (anyDone) {
      saveMissionState();
    }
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
      if (el) el.textContent = loadBest(m, mods.daily);
      const medalEl = document.querySelector(`[data-mode-medal="${m}"]`);
      if (medalEl) {
        const med = loadBestMedal(m);
        medalEl.textContent = med ? MEDAL_LABELS[med] : '';
        medalEl.className = med ? `mode-medal ${med}` : 'mode-medal';
      }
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

  function sfxFocusBurst() {
    playTone(220, 0.22, 'sawtooth', 0.11, 880, 0);
    playTone(660, 0.26, 'triangle', 0.09, 1320, 0.05);
    playTone(110, 0.3, 'square', 0.08, 45, 0.02);
  }

  function sfxPhaseSave() {
    playTone(520, 0.16, 'sine', 0.085, 920, 0);
    playTone(780, 0.2, 'triangle', 0.075, 1180, 0.05);
  }

  function sfxFinaleClear() {
    playTone(523.25, 0.1, 'triangle', 0.09, null, 0);
    playTone(659.25, 0.1, 'triangle', 0.09, null, 0.08);
    playTone(783.99, 0.12, 'triangle', 0.1, null, 0.16);
    playTone(1046.5, 0.24, 'sine', 0.1, null, 0.24);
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
  let optionsOpen = false;
  let optRowIndex = 0; // 0..4 in Options sub-screen
  let menuActionIndex = 0; // Keyboard cursor index across visible overlay action buttons
  let startAct = 1; // 1..5
  const mods = { daily: false, turbo: false, shadow: false, ironman: false };
  let state = 'idle'; // 'idle' | 'playing' | 'paused' | 'countdown' | 'gameover'
  let score = 0;
  let wallsCleared = 0;
  let wallsSpawned = 0;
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
  let boostHeld = false;
  let hasShield = false;
  let shieldProgress = 0; // clean walls toward next shield
  let shieldShards = 0;
  let phaseCharges = 0;
  let phaseAuraTimer = 0;
  let magnetTimer = 0;
  let feverActive = false;
  let feverTier = 1; // 1 | 2 | 3 | 4
  let autoSlowTimer = 0;
  let countdownTimer = 0;
  let lastCountdownInt = 0;
  let currentAct = 1;
  let announcedActs = new Set();
  let finaleStreak = 0;
  let activeTunnel = null;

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
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getModScoreBonus() {
    let bonus = 1;
    if (mods.turbo) bonus += 0.5;
    if (mods.shadow) bonus += 0.5;
    if (mods.ironman) bonus += 0.5;
    return bonus;
  }

  function isRankedRun() {
    return startAct === 1;
  }

  function getStreakTier(st) {
    if (st >= HYPER_STREAK_REQ) return 4;
    if (st >= OVERDRIVE_STREAK_REQ) return 3;
    if (st >= FEVER_STREAK_REQ) return 2;
    return 1;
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
    const turboOffset = mods.turbo ? 0.8 : 0;
    return 1 + turboOffset + Math.min(2.6, wallsCleared * 0.031);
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

  function getBoostScale() {
    if (state !== 'playing' || !boostHeld || focusActive || autoSlowTimer > 0) return 1;
    return BOOST_SPEED_FACTOR;
  }

  function getEffectiveSpeedMultiplier() {
    return getBaseSpeedMultiplier() * getSlowMoScale() * getBoostScale();
  }

  function getWorldSpeed() {
    return meta().baseSpeed * getEffectiveSpeedMultiplier();
  }

  function pickNextWaveForAct(act) {
    if (act < 3) return { type: 'normal', count: 0 };

    const pool = [];
    if (act >= 3) pool.push('burst', 'tunnel');
    if (act >= 4) {
      if (currentMode === 'v2') pool.push('shift', 'anti');
      else if (currentMode === 'v4') pool.push('morph', 'anti');
      else pool.push('shift', 'morph', 'anti');
    }
    if (act >= 5) pool.push('shadow');
    if (act >= 6) pool.push('shadow_burst');

    const picked = pool[waveHistoryIdx % pool.length];
    waveHistoryIdx += 1;

    if (picked === 'burst') return { type: 'burst', count: 4 };
    if (picked === 'tunnel') return { type: 'tunnel', count: 3 };
    if (picked === 'shift') return { type: 'shift', count: 5 };
    if (picked === 'morph') return { type: 'morph', count: 5 };
    if (picked === 'anti') return { type: 'anti', count: 4 };
    if (picked === 'shadow') return { type: 'shadow', count: 5 };
    if (picked === 'shadow_burst') return { type: 'shadow_burst', count: 4 };
    return { type: 'normal', count: 0 };
  }

  function getWaveLabel(type) {
    if (type === 'burst') return 'BURST WAVE';
    if (type === 'tunnel') return 'TUNNEL · HOLD';
    if (type === 'shift') return 'SHIFT WAVE';
    if (type === 'morph') return 'MORPH WAVE';
    if (type === 'anti') return 'ANTI-WALL';
    if (type === 'shadow') return 'SHADOW WAVE';
    if (type === 'shadow_burst') return 'SHADOW BURST';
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
    const isFinale = Boolean(opts.isFinale);
    const finaleIndex = opts.finaleIndex || 0;
    const isShadow = mods.shadow || wave === 'shadow' || wave === 'shadow_burst';
    const isTunnel = wave === 'tunnel' && !isFinale;
    const isAnti = wave === 'anti' && !isFinale;
    const allowWildcard =
      state === 'playing' &&
      !isFinale &&
      !isTunnel &&
      !isAnti &&
      wallsCleared >= ACT_THRESHOLDS.EXPANSION &&
      wave === 'normal' &&
      !forceShape &&
      rng() < (currentMode === 'v4' ? 0.1 : 0.08);

    if (currentMode === 'v2') {
      const pool = activeLaneCount === 4
        ? ['circle', 'triangle', 'square', 'hexagon']
        : ['circle', 'triangle', 'square'];
      const holes = shuffle(pool);
      const hazardLane = allowWildcard ? Math.floor(rng() * activeLaneCount) : -1;
      const wall = {
        z: zPos,
        laneCount: activeLaneCount,
        holes,
        passed: false,
        hit: false,
        wildcard: allowWildcard,
        hazardLane,
        shadow: isShadow,
        tunnel: isTunnel,
        tunnelDepth: isTunnel ? TUNNEL_DEPTH : 0,
        tunnelEntered: false,
        tunnelCleared: false,
        anti: isAnti,
        finale: isFinale,
        finaleIndex,
        graceTimer: 0,
        mutator: null,
      };
      if (wave === 'shift' && !allowWildcard && activeLaneCount >= 3) {
        const swapA = Math.floor(rng() * (activeLaneCount - 1));
        wall.mutator = 'shift';
        wall.swapA = swapA;
        wall.swapB = swapA + 1;
        wall.shiftProgress = 0;
        wall.swapped = false;
      }
      return wall;
    }

    const pool = getAvailableShapes();
    let shape = forceShape || pool[Math.floor(rng() * pool.length)];
    if (!forceShape && pool.length > 1 && shape === lastWallShape && rng() < 0.68) {
      const others = pool.filter((s) => s !== lastWallShape);
      shape = others[Math.floor(rng() * others.length)];
    }
    lastWallShape = shape;

    if (currentMode === 'v3') {
      let lane = Math.floor(rng() * 3);
      if (opts.tightPair && lastWallLane >= 0) {
        // Keep tight burst pairs at most 1 lane apart so Dual Shift stays fair
        const nearby = [0, 1, 2].filter((l) => Math.abs(l - lastWallLane) <= 1);
        lane = nearby[Math.floor(rng() * nearby.length)];
      } else if (lane === lastWallLane && rng() < 0.6) {
        const others = [0, 1, 2].filter((l) => l !== lastWallLane);
        lane = others[Math.floor(rng() * others.length)];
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
        hazardLane: -1,
        shadow: isShadow,
        tunnel: isTunnel,
        tunnelDepth: isTunnel ? TUNNEL_DEPTH : 0,
        tunnelEntered: false,
        tunnelCleared: false,
        anti: isAnti,
        finale: isFinale,
        finaleIndex,
        graceTimer: 0,
        mutator: null,
      };

      if (wave === 'shift' && !allowWildcard) {
        const dirs = [];
        if (lane > 0) dirs.push(-1);
        if (lane < 2) dirs.push(1);
        const dir = dirs[Math.floor(rng() * dirs.length)];
        wall.mutator = 'shift';
        wall.targetLane = lane + dir;
        wall.shiftDir = dir;
        wall.shiftProgress = 0;
        lastWallLane = wall.targetLane;
      } else if (wave === 'morph' && !allowWildcard && pool.length > 1) {
        const others = pool.filter((s) => s !== shape);
        wall.mutator = 'morph';
        wall.targetShape = others[Math.floor(rng() * others.length)];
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
      hazardLane: -1,
      shadow: isShadow,
      tunnel: isTunnel,
      tunnelDepth: isTunnel ? TUNNEL_DEPTH : 0,
      tunnelEntered: false,
      tunnelCleared: false,
      anti: isAnti,
      finale: isFinale,
      finaleIndex,
      graceTimer: 0,
      mutator: null,
    };

    if (wave === 'morph' && !allowWildcard && pool.length > 1) {
      const others = pool.filter((s) => s !== shape);
      wall.mutator = 'morph';
      wall.targetShape = others[Math.floor(rng() * others.length)];
      wall.morphed = false;
      lastWallShape = wall.targetShape;
    }

    return wall;
  }

  function rollPickupKind() {
    const r = rng();
    if (r < 0.52) return 'score';
    if (r < 0.68) return mods.ironman ? 'score' : 'phase';
    if (r < 0.84) return 'magnet';
    return mods.ironman ? 'score' : 'shard';
  }

  function maybeSpawnOrbBetween(prevZ, nextZ, nextWall) {
    if (state !== 'playing') return;
    if (wallsCleared < ACT_THRESHOLDS.EXPANSION) return;
    if (nextWall && nextWall.tunnel) return;
    if (nextZ - prevZ < meta().wallSpacing * 0.82) return;
    if (rng() > (currentMode === 'v4' ? 0.38 : 0.36)) return;

    if (currentMode === 'v4') {
      // Morph Run Pulse Ring: match a bonus shape mid-gap for score + Focus (or power-up)
      const pool = getAvailableShapes();
      const diff = pool.filter((s) => !nextWall || s !== nextWall.shape);
      const ringShape = diff.length ? diff[Math.floor(rng() * diff.length)] : pool[0];
      const kind = rng() < 0.32 ? rollPickupKind() : 'pulse';
      orbs.push({
        z: (prevZ + nextZ) * 0.5,
        lane: 0,
        laneCount: 1,
        kind: kind === 'score' ? 'pulse' : kind,
        shape: ringShape,
        collected: false,
        bobPhase: rng() * Math.PI * 2,
      });
      return;
    }

    const lanes = activeLaneCount;
    let lane = Math.floor(rng() * lanes);
    // Prefer an off-lane relative to the next wall's matching lane to create risk-reward
    if (currentMode === 'v3' && nextWall && lanes > 1) {
      const offLanes = [];
      for (let i = 0; i < lanes; i++) {
        if (i !== nextWall.lane) offLanes.push(i);
      }
      if (offLanes.length) lane = offLanes[Math.floor(rng() * offLanes.length)];
    }

    orbs.push({
      z: (prevZ + nextZ) * 0.5,
      lane,
      laneCount: lanes,
      kind: rollPickupKind(),
      shape: null,
      collected: false,
      bobPhase: rng() * Math.PI * 2,
    });
  }

  function spawnNextWall() {
    const baseSpacing = meta().wallSpacing;
    const farthestZ = walls.reduce((max, w) => Math.max(max, w.z + (w.tunnelDepth || 0)), 0);
    if (farthestZ >= SPAWN_Z - baseSpacing * 0.6) return;

    wallsSpawned += 1;
    // Check if this wall is part of a 3-wall Act Finale (walls 18-20, 38-40, 58-60, 78-80)
    const mod20 = wallsSpawned % 20;
    const isFinale = state === 'playing' && wallsSpawned <= 80 && (mod20 === 18 || mod20 === 19 || mod20 === 0);
    const finaleIndex = isFinale ? (mod20 === 18 ? 1 : mod20 === 19 ? 2 : 3) : 0;

    const wType = isFinale ? 'normal' : advanceWaveState();
    let spacing = baseSpacing;
    let tightPair = false;

    if (isFinale) {
      spacing = baseSpacing * (finaleIndex === 1 ? 1.05 : 0.78);
      tightPair = finaleIndex > 1;
    } else if (wType === 'burst' || wType === 'shadow_burst') {
      if (burstStep % 2 === 1) {
        spacing = baseSpacing * 0.64;
        tightPair = true;
      } else {
        spacing = baseSpacing * 1.24;
      }
      burstStep += 1;
    } else if (wType === 'tunnel') {
      spacing = baseSpacing * 1.18;
    } else if (wType === 'shift' || wType === 'morph' || wType === 'anti') {
      // Slight extra breathing room for mutated walls in Dual Shift
      spacing = currentMode === 'v3' ? baseSpacing * 1.12 : baseSpacing * 1.04;
    }

    const nextZ = farthestZ + spacing;
    const newWall = createWall(nextZ, { wave: wType, tightPair, isFinale, finaleIndex });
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
    return pool[Math.floor(rng() * pool.length)];
  }

  const ACT_DESCRIPTIONS = {
    1: '<strong>ACT 1 (Ranked):</strong> Start from Wall 1 with 3 shapes. Saves to your Best score &amp; medals.',
    2: '<strong>ACT 2 (Practice):</strong> Jump straight to Wall 21 (Hexagon, Wildcards, Orbs &amp; Pulse Rings). Unranked.',
    3: '<strong>ACT 3 (Practice):</strong> Jump straight to Wall 41 (Focus Slow-Mo, Burst &amp; Tunnel waves). Unranked.',
    4: '<strong>ACT 4 (Practice):</strong> Jump straight to Wall 61 (Shift, Morph &amp; Anti-Wall mutations). Unranked.',
    5: '<strong>ACT 5 (Practice):</strong> Jump straight to Wall 81 (Monochrome Shadow waves). Unranked.',
  };

  const MOD_DESCRIPTIONS = {
    daily: '<strong>DAILY:</strong> Same seeded wall sequence for everyone today, with a separate Daily Best.',
    turbo: '<strong>TURBO (+50% score):</strong> Start immediately at 1.8x speed.',
    shadow: '<strong>SHADOW (+50% score):</strong> All walls are monochrome — read shape geometry, not color.',
    ironman: '<strong>IRONMAN (+50% score):</strong> No Shields or Phase saves — one mistake ends the run.',
  };

  function getActiveRunSummaryHtml() {
    const parts = [];
    if (mods.daily) parts.push('<strong>DAILY</strong> (today’s shared seed)');
    else if (startAct > 1) parts.push(`<strong>PRACTICE ACT ${startAct}</strong> (unranked)`);
    else parts.push('<strong>ACT 1</strong> (ranked)');

    const bonusMods = [];
    if (mods.turbo) bonusMods.push('TURBO 1.8x');
    if (mods.shadow) bonusMods.push('SHADOW');
    if (mods.ironman) bonusMods.push('IRONMAN');

    if (bonusMods.length) {
      const mult = getModScoreBonus().toFixed(1);
      parts.push(`${bonusMods.join(' + ')} → <strong>${mult}x score</strong>`);
    } else if (!mods.daily && startAct === 1) {
      parts.push('Hover any button to see what it does');
    }
    return parts.join(' &nbsp;•&nbsp; ');
  }

  function setRunOptionsHelp(html) {
    if (runOptionsHelp) runOptionsHelp.innerHTML = html || getActiveRunSummaryHtml();
  }

  function getVisibleActionButtons() {
    return [startBtn, optionsBtn, restartBtn, chooseTypeBtn].filter(
      (b) => b && !b.classList.contains('hidden')
    );
  }

  function updateActionFocusUI() {
    const btns = getVisibleActionButtons();
    if (!btns.length) return;
    menuActionIndex = ((menuActionIndex % btns.length) + btns.length) % btns.length;
    [startBtn, optionsBtn, restartBtn, chooseTypeBtn].forEach((b) => {
      if (b) b.classList.remove('menu-action-focused');
    });
    btns[menuActionIndex].classList.add('menu-action-focused');
  }

  function updateOptionsCursorUI() {
    const keys = ['stage', 'daily', 'turbo', 'shadow', 'ironman'];
    optRowIndex = ((optRowIndex % keys.length) + keys.length) % keys.length;
    optRows.forEach((row, idx) => {
      row.classList.toggle('opt-focused', idx === optRowIndex);
    });
    const k = keys[optRowIndex];
    if (k === 'stage') {
      setRunOptionsHelp(ACT_DESCRIPTIONS[startAct]);
    } else {
      setRunOptionsHelp(MOD_DESCRIPTIONS[k]);
    }
  }

  function refreshRunOptionsUI() {
    const maxAct = loadMaxAct(currentMode);
    if (startAct > maxAct) startAct = 1;
    if (mods.daily) startAct = 1;

    actSelectButtons.forEach((btn) => {
      const actNum = Number(btn.dataset.startAct);
      const locked = actNum > maxAct || (mods.daily && actNum > 1);
      btn.classList.toggle('locked-act', locked);
      btn.classList.toggle('active', !locked && actNum === startAct);
      btn.setAttribute('aria-disabled', String(locked));
    });

    modToggleButtons.forEach((btn) => {
      const key = btn.dataset.mod;
      const isOn = Boolean(mods[key]);
      btn.classList.toggle('active', isOn);
      btn.textContent = isOn ? 'ON' : 'OFF';
    });

    if (optionsOpen) {
      updateOptionsCursorUI();
    } else {
      setRunOptionsHelp();
    }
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
    best = loadBest(currentMode, mods.daily);

    modeCards.forEach((card) => {
      const isSel = card.dataset.mode === mode;
      card.classList.toggle('selected', isSel);
      card.setAttribute('aria-checked', String(isSel));
    });

    controlsBar.classList.remove('mode-v2', 'mode-v3', 'mode-v4');
    controlsBar.classList.add(`mode-${mode}`);
    stageWrap.classList.toggle('clickable', meta().clickableCanvas);
    modesBtn.textContent = `${meta().name} · ${meta().difficulty}`;
    overlayHint.innerHTML = getModeHint();

    refreshRunOptionsUI();
    refreshModeCardBests();
    renderMissionsUI();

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
      shapePill.style.borderLeftColor = info.color;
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
    pauseBtn.textContent = state === 'paused' ? 'GO' : 'II';

    // Progressive Stage HUD Pills
    const inRun = state === 'playing' || state === 'paused' || state === 'countdown';
    if (inRun) {
      const actInfo = getActInfo(wallsCleared);
      phasePill.textContent = `ACT 0${actInfo.act} · ${String(wallsCleared).padStart(2, '0')}`;
      phasePill.classList.remove('hidden');

      const nearestSpecial = walls.find((w) => !w.passed && (w.finale || w.tunnel || w.anti || w.shadow || w.mutator));
      const activeWaveText = nearestSpecial
        ? (nearestSpecial.finale
          ? `FINALE ${nearestSpecial.finaleIndex}/3`
          : nearestSpecial.tunnel
            ? 'TUNNEL · HOLD'
            : nearestSpecial.anti
              ? 'ANTI-WALL'
              : nearestSpecial.shadow
                ? 'SHADOW'
                : (nearestSpecial.mutator === 'shift' ? 'SHIFT' : 'MORPH'))
        : (waveType !== 'normal' ? getWaveLabel(waveType) : '');
      wavePill.textContent = activeWaveText;
      wavePill.classList.toggle('hidden', !activeWaveText);

      // Active run modifiers / practice pill
      const modTags = [];
      if (mods.daily) modTags.push('DAILY');
      if (!isRankedRun()) modTags.push(`PRAC A${startAct}`);
      if (mods.turbo) modTags.push('TURBO');
      if (mods.shadow) modTags.push('SHADOW');
      if (mods.ironman) modTags.push('IRONMAN');
      modPill.textContent = modTags.join(' / ');
      modPill.classList.toggle('hidden', modTags.length === 0);

      streakPill.classList.remove('fever', 'overdrive', 'hyper');
      if (feverTier >= 4) {
        streakPill.textContent = `4X HYPER · ${streak}`;
        streakPill.classList.add('hyper');
        streakPill.classList.remove('hidden');
      } else if (feverTier === 3) {
        streakPill.textContent = `3X OVERDRIVE · ${streak}`;
        streakPill.classList.add('overdrive');
        streakPill.classList.remove('hidden');
      } else if (feverTier === 2) {
        streakPill.textContent = `2X FEVER · ${streak}`;
        streakPill.classList.add('fever');
        streakPill.classList.remove('hidden');
      } else if (streak >= 3) {
        streakPill.textContent = `STREAK ${streak}`;
        streakPill.classList.remove('hidden');
      } else {
        streakPill.classList.add('hidden');
      }

      shieldPill.textContent = hasShield ? 'SHIELD READY' : `SHARD ${shieldShards}/2`;
      shieldPill.classList.toggle('hidden', !hasShield && shieldShards === 0);

      ghostPill.textContent = phaseAuraTimer > 0
        ? `PHASE ${phaseAuraTimer.toFixed(1)}S`
        : `PHASE x${phaseCharges}`;
      ghostPill.classList.toggle('hidden', phaseCharges <= 0 && phaseAuraTimer <= 0);

      magnetPill.textContent = `MAGNET ${Math.ceil(magnetTimer)}S`;
      magnetPill.classList.toggle('hidden', magnetTimer <= 0);
    } else {
      phasePill.classList.add('hidden');
      modPill.classList.add('hidden');
      wavePill.classList.add('hidden');
      streakPill.classList.add('hidden');
      shieldPill.classList.add('hidden');
      ghostPill.classList.add('hidden');
      magnetPill.classList.add('hidden');
    }

    // Progressive Focus Bar (Act 3+), Focus Burst (100% Focus), and Boost button
    focusBtn.classList.toggle('hidden', !inRun || !focusUnlocked);
    if (inRun && focusUnlocked) {
      focusFill.style.width = `${Math.round(focusCharge)}%`;
      focusBtn.classList.toggle('ready', focusCharge >= FOCUS_MIN_ACTIVATE && !focusActive);
      focusBtn.classList.toggle('active', focusActive);
    }
    burstBtn.classList.toggle('hidden', !inRun || !focusUnlocked || focusCharge < 100);
    boostBtn.classList.toggle('hidden', !inRun);
    boostBtn.classList.toggle('active', inRun && getBoostScale() > 1);

    // Vignettes
    slowmoVignette.classList.toggle('hidden', !inRun || getSlowMoScale() >= 0.95);
    feverVignette.classList.toggle('hidden', !inRun || !feverActive);
    boostVignette.classList.toggle('hidden', !inRun || getBoostScale() <= 1);
    const hasApproachingShadow = inRun && (mods.shadow || walls.some((w) => !w.passed && w.shadow && w.z < 18));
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
    saveMaxAct(currentMode, Math.min(5, act));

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
        isTouchDevice() ? 'FOCUS SLOW-MO UNLOCKED' : 'FOCUS (SPACE) • BURST (Q)',
        '#c084fc',
        2.5,
        0
      );
      return;
    }

    if (act === 4 && !announcedActs.has(4)) {
      announcedActs.add(4);
      const label = currentMode === 'v2' ? 'SHIFT + ANTI-WALLS' : currentMode === 'v4' ? 'MORPH + ANTI-WALLS' : 'WALL MUTATIONS AHEAD';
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
      boostHeld = false;
      sfxFocusToggle(true);
      updateHUD();
    }
  }

  function triggerFocusBurst() {
    if (state !== 'playing' || !focusUnlocked || focusCharge < 100) return;
    focusCharge = 0;
    focusActive = false;
    phaseAuraTimer = Math.max(phaseAuraTimer, 2.2);
    sfxFocusBurst();
    triggerShake(0.28, 10);
    recordMissionEvent('focus_burst', 1);

    // Shatter the nearest upcoming wall immediately
    const target = walls
      .filter((w) => !w.passed && w.z > PLAYER_Z)
      .sort((a, b) => a.z - b.z)[0];

    if (target) {
      target.passed = true;
      target.tunnelCleared = true;
      target.shattered = true;
      const pts = Math.round(4 * feverTier * getModScoreBonus());
      score += pts;
      wallsCleared += 1;
      streak += 1;
      if (streak > bestStreak) bestStreak = streak;
      if (isRankedRun() && score > best) {
        best = score;
        saveBest(currentMode, best, mods.daily);
      }
      const p = project(0, meta().wallH * 0.5, target.z);
      addParticles(p.x, p.y, '#ff2a85', 34, 340);
      addFloatText(`BURST +${pts}`, '#ff2a85', p.x, p.y - 24);
      checkActTransitions();
    } else {
      addFloatText('PHASE BURST', '#ff2a85', CX, H * 0.5);
    }
    showBanner('FOCUS BURST', 'SHATTERED + PHASE', '#ff2a85', 1.4);
    updateHUD();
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

  function applyMenuSubScreen() {
    if (state !== 'idle') return;
    menuActionIndex = 0;
    if (optionsOpen) {
      overlayKicker.textContent = 'STAGE SELECT & MODS';
      overlayTitle.textContent = 'OPTIONS';
      titleEmblem.classList.add('hidden');
      modeGrid.classList.add('hidden');
      runOptions.classList.remove('hidden');
      missionsStrip.classList.remove('hidden');
      nesCopyright.classList.add('hidden');
      optionsBtn.textContent = '< BACK';
      overlayHint.innerHTML = '&uarr;&darr; ROW &middot; &larr;&rarr; CHANGE &middot; ESC BACK';
      updateOptionsCursorUI();
    } else {
      overlayKicker.textContent = '1-PLAYER ACTION';
      overlayTitle.textContent = 'GAP CLICK';
      titleEmblem.classList.remove('hidden');
      modeGrid.classList.remove('hidden');
      runOptions.classList.add('hidden');
      missionsStrip.classList.add('hidden');
      nesCopyright.classList.remove('hidden');
      optionsBtn.textContent = 'OPTIONS';
      overlayHint.innerHTML = '&uarr;&darr; MODE &middot; &larr;&rarr; MENU &middot; ENTER GO &middot; O OPTIONS &middot; M SFX';
    }
    updateActionFocusUI();
  }

  function openModeMenu() {
    state = 'idle';
    optionsOpen = false;
    autoSlowTimer = 0;
    focusActive = false;
    boostHeld = false;
    feverActive = false;
    feverTier = 1;
    activeTunnel = null;
    setRunSeed(null);
    refillCompletedMissions();
    countdownOverlay.classList.add('hidden');
    unlockBanner.classList.add('hidden');
    overlayBadges.classList.add('hidden');
    overlayScoreBox.classList.add('hidden');
    overlayDesc.classList.add('hidden');
    optionsBtn.classList.remove('hidden');
    restartBtn.classList.add('hidden');
    chooseTypeBtn.classList.add('hidden');
    startBtn.textContent = 'PRESS START';
    overlayHint.innerHTML = getModeHint();
    initDemoForCurrentMode();
    refreshRunOptionsUI();
    refreshModeCardBests();
    renderMissionsUI();
    applyMenuSubScreen();
    updateHUD();
    overlay.classList.remove('hidden');
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    optionsOpen = false;
    boostHeld = false;
    overlayKicker.textContent = `PAUSED · ${meta().name}`;
    overlayTitle.textContent = 'PAUSED';
    overlayDesc.textContent = `ACT ${currentAct} · WALLS ${wallsCleared} · SCORE ${score}`;
    overlayDesc.classList.remove('hidden');
    overlayBadges.classList.add('hidden');
    overlayScoreBox.classList.add('hidden');
    modeGrid.classList.add('hidden');
    runOptions.classList.add('hidden');
    missionsStrip.classList.add('hidden');
    titleEmblem.classList.add('hidden');
    nesCopyright.classList.add('hidden');
    optionsBtn.classList.add('hidden');
    restartBtn.classList.remove('hidden');
    chooseTypeBtn.classList.remove('hidden');
    startBtn.textContent = 'RESUME';
    menuActionIndex = 0;
    updateActionFocusUI();
    overlayHint.innerHTML = isTouchDevice()
      ? 'TAP RESUME TO CONTINUE'
      : '&larr;&rarr; SELECT &middot; ENTER CONFIRM &middot; ESC RESUME';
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
    refillCompletedMissions();
    setRunSeed(mods.daily ? `${getTodayKey()}_${currentMode}` : null);

    state = 'playing';
    score = 0;
    const startWallsMap = { 1: 0, 2: 21, 3: 41, 4: 61, 5: 81 };
    wallsCleared = startWallsMap[startAct] || 0;
    wallsSpawned = wallsCleared + 4;
    streak = 0;
    bestStreak = 0;
    maxSpeedReached = getBaseSpeedMultiplier();
    runTime = 0;
    lastPlayerActionAt = -10;
    best = loadBest(currentMode, mods.daily);
    bestAtRunStart = best;

    hexUnlocked = startAct >= 2;
    focusUnlocked = startAct >= 3;
    focusCharge = startAct >= 3 ? 65 : 0;
    focusActive = false;
    boostHeld = false;
    hasShield = false;
    shieldProgress = 0;
    shieldShards = 0;
    phaseCharges = 0;
    phaseAuraTimer = 0;
    magnetTimer = 0;
    feverActive = false;
    feverTier = 1;
    autoSlowTimer = 0;
    currentAct = startAct;
    announcedActs = new Set();
    for (let a = 1; a <= startAct; a++) announcedActs.add(a);
    finaleStreak = 0;
    activeTunnel = null;

    waveType = 'normal';
    waveRemaining = 0;
    breatherRemaining = 0;
    burstStep = 0;
    waveHistoryIdx = 0;
    musicStepAccum = 0;
    musicStepIndex = 0;

    activeLaneCount = currentMode === 'v4' ? 1 : (currentMode === 'v2' && hexUnlocked ? 4 : 3);
    playerLane = currentMode === 'v4' ? 0 : 1;
    playerX = laneCenterX(playerLane, activeLaneCount);

    const startPool = hexUnlocked ? ['circle', 'triangle', 'square', 'hexagon'] : ['circle', 'triangle', 'square'];
    playerShape = currentMode === 'v2'
      ? startPool[Math.floor(rng() * startPool.length)]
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
    lane4Btn.classList.toggle('locked', !hexUnlocked);
    hexBtn.classList.toggle('locked', !hexUnlocked);
    overlay.classList.add('hidden');

    if (mods.daily) {
      showBanner(`DAILY SEED • ${getTodayKey()}`, meta().name, '#fbbf24', 1.8);
    } else if (!isRankedRun()) {
      showBanner('PRACTICE MODE', `STARTING AT ACT ${startAct}`, '#38bdf8', 1.8);
    }

    updateHUD();
  }

  function getMedalForWalls(cleared) {
    if (cleared >= 100) return { label: 'PLATINUM', cls: 'platinum' };
    if (cleared >= 60) return { label: 'GOLD', cls: 'gold' };
    if (cleared >= 40) return { label: 'SILVER', cls: 'silver' };
    if (cleared >= 20) return { label: 'BRONZE', cls: 'bronze' };
    return null;
  }

  function endGame(reasonText) {
    state = 'gameover';
    autoSlowTimer = 0;
    focusActive = false;
    boostHeld = false;
    feverActive = false;
    feverTier = 1;
    activeTunnel = null;
    sfxCrash();
    triggerShake(0.38, 14);
    const p = project(playerX, 0.38, PLAYER_Z);
    addParticles(p.x, p.y, '#fb7185', 36, 340);

    const isNewBest = isRankedRun() && score > bestAtRunStart && score > 0;
    if (isRankedRun() && score > best) {
      best = score;
      saveBest(currentMode, best, mods.daily);
    }

    const medal = isRankedRun() ? getMedalForWalls(wallsCleared) : null;
    if (medal) saveBestMedal(currentMode, medal.cls);

    refreshModeCardBests();
    renderMissionsUI();
    updateHUD();

    overlayKicker.textContent = `GAME OVER • ${meta().name}${mods.daily ? ' • DAILY' : !isRankedRun() ? ' • PRACTICE' : ''}`;
    overlayTitle.textContent = 'CRASHED!';
    overlayDesc.textContent = reasonText;
    overlayDesc.classList.remove('hidden');

    // Medals & New Best badge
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
    runOptions.classList.add('hidden');
    missionsStrip.classList.remove('hidden');
    titleEmblem.classList.add('hidden');
    nesCopyright.classList.add('hidden');
    optionsBtn.classList.add('hidden');
    restartBtn.classList.add('hidden');
    chooseTypeBtn.classList.remove('hidden');
    startBtn.textContent = 'RETRY';
    menuActionIndex = 0;
    updateActionFocusUI();
    overlayHint.innerHTML = isTouchDevice()
      ? 'TAP RETRY OR TITLE'
      : '&larr;&rarr; SELECT &middot; ENTER CONFIRM &middot; ESC TITLE';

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
      if (currentMode === 'v2' && wall.hazardLane === playerLane) return false;
      return currentMode === 'v3' ? playerLane === wall.lane : true;
    }
    if (currentMode === 'v2') {
      if (!Array.isArray(wall.holes)) return false;
      const laneIdx = Math.min(wall.laneCount - 1, Math.max(0, playerLane));
      if (wall.hazardLane === laneIdx) return false;
      return wall.anti ? wall.holes[laneIdx] !== playerShape : wall.holes[laneIdx] === playerShape;
    }
    if (currentMode === 'v3') {
      const shapeOk = wall.anti ? playerShape !== wall.shape : playerShape === wall.shape;
      return playerLane === wall.lane && shapeOk;
    }
    return wall.anti ? playerShape !== wall.shape : playerShape === wall.shape;
  }

  // Geometry path helper (optional inverted orientation for Anti-Walls)
  function traceShapePath(c, shape, cx, cy, rx, ry = rx, inverted = false) {
    if (shape === 'circle') {
      c.moveTo(cx + rx, cy);
      c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    } else if (shape === 'square') {
      if (inverted) {
        // 45° rotated diamond orientation for Anti-Walls
        const rX = rx * 1.15;
        const rY = ry * 1.15;
        c.moveTo(cx, cy - rY);
        c.lineTo(cx + rX, cy);
        c.lineTo(cx, cy + rY);
        c.lineTo(cx - rX, cy);
        c.closePath();
      } else {
        const w = rx * 1.68;
        const h = ry * 1.68;
        c.rect(cx - w / 2, cy - h / 2, w, h);
      }
    } else if (shape === 'triangle') {
      const rX = rx * 1.16;
      const rY = ry * 1.16;
      const baseAngle = inverted ? Math.PI / 2 : -Math.PI / 2;
      const yOff = inverted ? -ry * 0.16 : ry * 0.16;
      for (let i = 0; i < 3; i++) {
        const a = baseAngle + (i * Math.PI * 2) / 3;
        const px = cx + Math.cos(a) * rX;
        const py = cy + Math.sin(a) * rY + yOff;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    } else if (shape === 'hexagon') {
      const rX = rx * 1.06;
      const rY = ry * 1.06;
      const baseAngle = inverted ? 0 : -Math.PI / 2;
      for (let i = 0; i < 6; i++) {
        const a = baseAngle + (i * Math.PI * 2) / 6;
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

    // Stark matte obsidian void
    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, W, H);

    // Subtle crisp horizon scanline
    ctx.fillStyle = isSlow
      ? 'rgba(255, 42, 133, 0.28)'
      : feverActive
        ? 'rgba(255, 176, 0, 0.25)'
        : 'rgba(242, 240, 234, 0.14)';
    ctx.fillRect(0, HORIZON_Y, W, 1);

    const nearL = project(-tw / 2, 0, 1.4);
    const nearR = project(tw / 2, 0, 1.4);
    const farL = project(-tw / 2, 0, SPAWN_Z);
    const farR = project(tw / 2, 0, SPAWN_Z);

    const trackGrad = ctx.createLinearGradient(0, farL.y, 0, nearL.y);
    trackGrad.addColorStop(0, '#0b0b0e');
    trackGrad.addColorStop(1, '#141418');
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
      ctx.globalAlpha = 0.08;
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
    ctx.strokeStyle = feverActive ? 'rgba(255, 176, 0, 0.2)' : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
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
        ? (feverActive ? 'rgba(255, 176, 0, 0.65)' : 'rgba(242, 240, 234, 0.32)')
        : 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = isEdge ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(pFar.x, pFar.y);
      ctx.lineTo(pNear.x, pNear.y);
      ctx.stroke();
    }

    // Painted lane numbers for v2
    if (currentMode === 'v2') {
      ctx.save();
      ctx.font = `700 ${Math.max(11, Math.round(14 * uiScale))}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < activeLaneCount; i++) {
        const cx = laneCenterX(i, activeLaneCount);
        const p = project(cx, 0, 2.15);
        ctx.fillStyle =
          i === playerLane && state === 'playing'
            ? SHAPES[playerShape].color
            : 'rgba(124, 123, 120, 0.45)';
        ctx.fillText(String(i + 1), p.x, p.y);
      }
      ctx.restore();
    }
  }

  function drawOrb(orb) {
    if (orb.collected || orb.z <= 0.8) return;
    const x = laneCenterX(orb.lane, orb.laneCount);
    const y = (orb.kind === 'pulse' ? 0.44 : 0.36) + Math.sin(runTime * 5 + orb.bobPhase) * 0.05;
    const p = project(x, y, orb.z);
    const pFloor = project(x, 0, orb.z);
    const r = Math.max(5, Math.min(26, (orb.kind === 'pulse' ? 0.24 : 0.15) * p.scale));

    let alpha = 1;
    if (orb.z > SPAWN_Z - 4) alpha = Math.max(0, (SPAWN_Z - orb.z) / 4);

    ctx.save();
    ctx.globalAlpha = alpha;

    // Shadow on track
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(pFloor.x, pFloor.y, r * 0.9, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    if (orb.kind === 'pulse' && orb.shape && SHAPES[orb.shape]) {
      // Morph Run Pulse Ring: bonus target shape floating mid-gap
      const col = SHAPES[orb.shape].color;
      ctx.shadowColor = col;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(2, r * 0.16);
      ctx.beginPath();
      traceShapePath(ctx, orb.shape, p.x, p.y, r);
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 1.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const palette = {
        score: { fill: '#ffb000', stroke: '#ffe08a', tag: '+' },
        phase: { fill: '#b794f4', stroke: '#ede9fe', tag: 'P' },
        magnet: { fill: '#00e676', stroke: '#bbf7d0', tag: 'M' },
        shard: { fill: '#00e0ff', stroke: '#cffafe', tag: 'S' },
      }[orb.kind] || { fill: '#ffb000', stroke: '#ffe08a', tag: '+' };

      ctx.fillStyle = '#0c0c0f';
      ctx.strokeStyle = palette.fill;
      ctx.lineWidth = Math.max(1.6, r * 0.16);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r * 1.15);
      ctx.lineTo(p.x + r * 0.9, p.y);
      ctx.lineTo(p.x, p.y + r * 1.15);
      ctx.lineTo(p.x - r * 0.9, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = palette.fill;
      ctx.font = `800 ${Math.max(9, Math.round(r * 0.9))}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(palette.tag, p.x, p.y + 0.5);
    }

    ctx.restore();
  }

  function drawWall(wall, isNearest) {
    if (wall.shattered) return;
    const zFront = wall.z;
    const depth = wall.tunnel ? wall.tunnelDepth : WALL_DEPTH;
    const zBack = wall.z + depth;
    if (zBack <= 0.65) return;

    const clampedFront = Math.max(0.65, zFront);
    const tw = meta().trackW;
    const wh = meta().wallH;
    const matched = isNearest && (state === 'playing' || state === 'paused' || state === 'countdown') && isPlayerMatchedToWall(wall);

    let alpha = 1;
    if (clampedFront > SPAWN_Z - 4) {
      alpha = Math.max(0, (SPAWN_Z - clampedFront) / 4);
    } else if (!wall.tunnel && clampedFront < PLAYER_Z - 0.3) {
      alpha = Math.max(0, (clampedFront - 0.7) / (PLAYER_Z - 1.0));
    } else if (wall.tunnel && zFront < PLAYER_Z && zBack > PLAYER_Z) {
      // Slightly translucent while player is traveling inside a tunnel
      alpha = 0.62;
    }

    const fBL = project(-tw / 2, 0, clampedFront);
    const fBR = project(tw / 2, 0, clampedFront);
    const fTL = project(-tw / 2, wh, clampedFront);
    const fTR = project(tw / 2, wh, clampedFront);

    const bTL = project(-tw / 2, wh, zBack);
    const bTR = project(tw / 2, wh, zBack);

    const wallW = fBR.x - fBL.x;
    const wallH = fBL.y - fTL.y;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. 3D Top roof face (matte charcoal / hardware palette)
    const topGrad = ctx.createLinearGradient(0, bTL.y, 0, fTL.y);
    if (wall.finale) {
      topGrad.addColorStop(0, '#3a2a0a');
      topGrad.addColorStop(1, '#241a06');
    } else if (wall.anti) {
      topGrad.addColorStop(0, '#361216');
      topGrad.addColorStop(1, '#1f0b0d');
    } else if (wall.tunnel) {
      topGrad.addColorStop(0, '#14262e');
      topGrad.addColorStop(1, '#0e191f');
    } else {
      topGrad.addColorStop(0, wall.shadow ? '#222226' : '#232329');
      topGrad.addColorStop(1, wall.shadow ? '#161619' : '#18181d');
    }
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
      ctx.strokeStyle = wall.finale
        ? '#fbbf24'
        : wall.anti
          ? '#fb7185'
          : wall.wildcard
            ? getRainbowColor()
            : 'rgba(130, 165, 240, 0.35)';
      ctx.lineWidth = wall.finale || wall.tunnel ? 2 : 1.2;
      ctx.stroke();

      const holeP = project(0, wh * 0.44, clampedFront);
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
        if (wall.hazardLane === i) continue;
        const lx = holeVisualX(i);
        const center = project(lx, wh * 0.44, clampedFront);
        traceShapePath(ctx, wall.holes[i], center.x, holeP.y, holeRadiusPx, holeRadiusPx, wall.anti);
      }

      const frontGrad = ctx.createLinearGradient(0, fTL.y, 0, fBL.y);
      frontGrad.addColorStop(0, wall.anti ? '#261014' : '#18181d');
      frontGrad.addColorStop(1, wall.anti ? '#14080a' : '#0f0f13');
      ctx.fillStyle = frontGrad;
      ctx.fill('evenodd');

      // Panel dividers
      const laneW = tw / wall.laneCount;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 1; i < wall.laneCount; i++) {
        const dx = -tw / 2 + laneW * i;
        const pT = project(dx, wh, clampedFront);
        const pB = project(dx, 0, clampedFront);
        ctx.beginPath();
        ctx.moveTo(pT.x, pT.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.stroke();
      }

      ctx.strokeStyle = wall.hit
        ? '#ff3333'
        : wall.finale
          ? '#ffb000'
          : wall.anti
            ? '#ff3333'
            : wall.wildcard
              ? getRainbowColor()
              : matched
                ? '#f2f0ea'
                : '#32323a';
      ctx.lineWidth = Math.max(1.2, (matched || wall.finale ? 3 : 2.2) * (PLAYER_Z / clampedFront));
      ctx.strokeRect(fTL.x, fTL.y, wallW, wallH);

      for (let i = 0; i < wall.laneCount; i++) {
        const lx = holeVisualX(i);
        const center = project(lx, wh * 0.44, clampedFront);
        if (wall.hazardLane === i) {
          // Red trap panel
          ctx.fillStyle = 'rgba(251, 113, 133, 0.24)';
          const panelW = wallW / wall.laneCount;
          ctx.fillRect(fTL.x + panelW * i + 2, fTL.y + 2, panelW - 4, wallH - 4);
          ctx.fillStyle = '#fb7185';
          ctx.font = `900 ${Math.max(10, Math.round(holeRadiusPx * 0.9))}px ui-monospace, monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✕', center.x, holeP.y);
          continue;
        }
        const shape = wall.holes[i];
        const color = wall.wildcard
          ? getRainbowColor(i * 60)
          : wall.anti
            ? '#fb7185'
            : wall.shadow
              ? '#e2e8f0'
              : SHAPES[shape].color;
        const isMatchedHole = matched && i === playerLane;

        ctx.beginPath();
        if (wall.anti) ctx.setLineDash([5, 3]);
        traceShapePath(ctx, shape, center.x, holeP.y, holeRadiusPx, holeRadiusPx, wall.anti);
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, Math.min(5.2, holeRadiusPx * (isMatchedHole ? 0.18 : 0.14)));
        ctx.shadowColor = color;
        ctx.shadowBlur = isMatchedHole ? 22 : (clampedFront < 12 ? 12 : 5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.shadowBlur = 0;

        if (wall.anti) {
          ctx.fillStyle = '#fecdd3';
          ctx.font = `900 ${Math.max(8, Math.round(holeRadiusPx * 0.55))}px ui-monospace, monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('≠', center.x, holeP.y);
        }
      }

      // Shift swap telegraph arrows for v2
      if (wall.mutator === 'shift' && wall.shiftProgress < 1) {
        const midX = (laneCenterX(wall.swapA, wall.laneCount) + laneCenterX(wall.swapB, wall.laneCount)) * 0.5;
        const pTop = project(midX, wh + 0.12, clampedFront);
        ctx.fillStyle = '#fbbf24';
        ctx.font = `900 ${Math.max(10, Math.round(14 * (PLAYER_Z / clampedFront) * 1.4))}px ui-monospace, monospace`;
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
        : wall.anti
          ? '#fb7185'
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
      const hfL = project(hl1, wh, clampedFront);
      const hfR = project(hl2, wh, clampedFront);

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

      ctx.strokeStyle = wall.finale
        ? '#fbbf24'
        : currentMode === 'v4'
          ? holeColor
          : (wall.wildcard ? holeColor : 'rgba(130, 165, 240, 0.35)');
      ctx.lineWidth = Math.max(1.2, 2 * (PLAYER_Z / clampedFront));
      ctx.beginPath();
      ctx.moveTo(bTL.x, bTL.y);
      ctx.lineTo(bTR.x, bTR.y);
      ctx.lineTo(fTR.x, fTR.y);
      ctx.lineTo(fTL.x, fTL.y);
      ctx.closePath();
      ctx.stroke();

      const holeWorldX = -tw / 2 + laneW * (renderLanePos + 0.5);
      const holeCenter = project(holeWorldX, wh * 0.46, clampedFront);
      const holeRadiusPx = Math.min((wallW / lanes) * 0.33, wallH * 0.36);

      ctx.beginPath();
      ctx.rect(fTL.x, fTL.y, wallW, wallH);
      traceShapePath(ctx, wall.shape, holeCenter.x, holeCenter.y, holeRadiusPx, holeRadiusPx, wall.anti);

      const frontGrad = ctx.createLinearGradient(0, fTL.y, 0, fBL.y);
      frontGrad.addColorStop(0, wall.anti ? '#261014' : '#18181d');
      frontGrad.addColorStop(1, wall.anti ? '#14080a' : '#0f0f13');
      ctx.fillStyle = frontGrad;
      ctx.fill('evenodd');

      ctx.strokeStyle = wall.hit
        ? '#ff3333'
        : wall.finale
          ? '#ffb000'
          : wall.wildcard
            ? holeColor
            : matched
              ? holeColor
              : '#32323a';
      ctx.lineWidth = Math.max(1.2, (matched || wall.finale ? 3.2 : 2.3) * (PLAYER_Z / clampedFront));
      ctx.strokeRect(fTL.x, fTL.y, wallW, wallH);

      ctx.beginPath();
      if (wall.anti) ctx.setLineDash([6, 4]);
      traceShapePath(ctx, wall.shape, holeCenter.x, holeCenter.y, holeRadiusPx, holeRadiusPx, wall.anti);
      ctx.strokeStyle = holeColor;
      ctx.lineWidth = Math.max(1.8, Math.min(5.6, holeRadiusPx * (matched ? 0.19 : 0.14)));
      ctx.shadowColor = holeColor;
      ctx.shadowBlur = matched ? 24 : (clampedFront < 14 ? 14 : 6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;

      // Wildcard "ANY" or Anti-Wall "≠" label
      if (wall.wildcard) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.max(8, Math.round(holeRadiusPx * 0.42))}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ANY', holeCenter.x, holeCenter.y);
      } else if (wall.anti) {
        ctx.fillStyle = '#fecdd3';
        ctx.font = `900 ${Math.max(10, Math.round(holeRadiusPx * 0.6))}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('≠', holeCenter.x, holeCenter.y);
      }

      // Shift telegraph arrow (v3)
      if (wall.mutator === 'shift' && wall.shiftProgress < 1) {
        const pTop = project(holeWorldX, wh + 0.14, clampedFront);
        ctx.fillStyle = '#fbbf24';
        ctx.font = `900 ${Math.max(11, Math.round(16 * (PLAYER_Z / clampedFront) * 1.4))}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wall.shiftDir > 0 ? '▶▶' : '◀◀', pTop.x, pTop.y);
      }

      // Morph telegraph badge (v4 / v3) before flip
      if (wall.mutator === 'morph' && !wall.morphed && wall.targetShape) {
        const targetInfo = SHAPES[wall.targetShape];
        const pTop = project(holeWorldX, wh + 0.16, clampedFront);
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

    // Tunnel / Act Finale top badge (only on the nearest upcoming wall so distant walls never overlap)
    if (isNearest && clampedFront < 18 && (wall.tunnel || wall.finale)) {
      const pTop = project(0, wh + 0.18, clampedFront);
      const fontSize = Math.max(10, Math.min(16, Math.round(12 * (PLAYER_Z / clampedFront) * 1.45)));
      const label = wall.finale ? `FINALE ${wall.finaleIndex}/3` : 'HOLD TUNNEL';
      const accent = wall.finale ? '#ffb000' : '#00e0ff';
      ctx.font = `800 ${fontSize}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const padX = Math.round(fontSize * 0.5);
      const padY = Math.round(fontSize * 0.28);
      const boxW = ctx.measureText(label).width + padX * 2;
      const boxH = fontSize + padY * 2;
      ctx.fillStyle = 'rgba(10, 10, 13, 0.92)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      ctx.fillRect(pTop.x - boxW / 2, pTop.y - boxH / 2, boxW, boxH);
      ctx.strokeRect(pTop.x - boxW / 2, pTop.y - boxH / 2, boxW, boxH);
      ctx.fillStyle = accent;
      ctx.fillText(label, pTop.x, pTop.y + 0.5);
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

    // Phase / Ghost aura ring
    if (phaseAuraTimer > 0 || phaseCharges > 0) {
      const ghostR = r * (1.52 + Math.sin(runTime * 7) * 0.05);
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      ctx.arc(pObj.x, pObj.y, ghostR, 0, Math.PI * 2);
      ctx.strokeStyle = '#c4b5fd';
      ctx.lineWidth = Math.max(1.8, 2.4 * uiScale);
      ctx.shadowColor = '#a78bfa';
      ctx.shadowBlur = 14;
      ctx.globalAlpha = phaseAuraTimer > 0 ? 0.9 : 0.55;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Magnet emerald ring
    if (magnetTimer > 0) {
      const magR = r * (1.68 + Math.sin(runTime * 9) * 0.06);
      ctx.save();
      ctx.beginPath();
      ctx.arc(pObj.x, pObj.y, magR, 0, Math.PI * 2);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = Math.max(1.5, 2 * uiScale);
      ctx.globalAlpha = 0.55;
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
      if (phaseAuraTimer > 0) phaseAuraTimer = Math.max(0, phaseAuraTimer - dt);
      if (magnetTimer > 0) magnetTimer = Math.max(0, magnetTimer - dt);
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

      // Update & collect bonus orbs / power-ups / Morph Run pulse rings
      for (const orb of orbs) {
        const prevZ = orb.z;
        orb.z -= worldSpeed * dt;
        if (!orb.collected && prevZ >= PLAYER_Z - 0.38 && orb.z <= PLAYER_Z + 0.38) {
          const orbX = laneCenterX(orb.lane, orb.laneCount);
          const laneW = meta().trackW / orb.laneCount;
          let canCollect = false;
          if (currentMode === 'v4') {
            if (orb.kind === 'pulse') {
              canCollect = playerShape === orb.shape || magnetTimer > 0;
            } else {
              // Power-up orb in Morph Run collects on matching shape OR magnet
              canCollect = !orb.shape || playerShape === orb.shape || magnetTimer > 0;
            }
          } else {
            canCollect = magnetTimer > 0 || playerLane === orb.lane || Math.abs(playerX - orbX) < laneW * 0.44;
          }

          if (canCollect) {
            orb.collected = true;
            recordMissionEvent('pickup', 1);
            const p = project(orbX, 0.42, PLAYER_Z);
            const modMult = getModScoreBonus();

            if (orb.kind === 'phase') {
              phaseCharges = Math.min(3, phaseCharges + 1);
              sfxPhaseSave();
              addParticles(p.x, p.y, '#b794f4', 18, 240);
              addFloatText('+1 PHASE', '#b794f4', p.x, p.y - 30);
            } else if (orb.kind === 'magnet') {
              magnetTimer = Math.max(magnetTimer, MAGNET_DURATION);
              sfxOrb();
              addParticles(p.x, p.y, '#00e676', 18, 240);
              addFloatText('MAGNET 10S', '#00e676', p.x, p.y - 30);
            } else if (orb.kind === 'shard') {
              if (hasShield) {
                const pts = Math.round(5 * feverTier * modMult);
                score += pts;
                sfxOrb();
                addParticles(p.x, p.y, '#00e0ff', 18, 240);
                addFloatText(`SHIELD +${pts}`, '#00e0ff', p.x, p.y - 30);
              } else {
                shieldShards += 1;
                if (shieldShards >= 2) {
                  shieldShards = 0;
                  hasShield = true;
                  shieldPulse = 1;
                  sfxShieldGain();
                  addParticles(p.x, p.y, '#00e0ff', 24, 260);
                  addFloatText('SHIELD READY', '#00e0ff', p.x, p.y - 32);
                } else {
                  sfxOrb();
                  addParticles(p.x, p.y, '#00e0ff', 16, 220);
                  addFloatText('SHARD 1/2', '#00e0ff', p.x, p.y - 30);
                }
              }
            } else {
              const pts = Math.round(3 * feverTier * modMult);
              score += pts;
              if (focusUnlocked) {
                focusCharge = Math.min(100, focusCharge + 22);
              }
              sfxOrb();
              const col = orb.kind === 'pulse' && orb.shape ? SHAPES[orb.shape].color : '#ffb000';
              addParticles(p.x, p.y, col, 18, 230);
              addFloatText(orb.kind === 'pulse' ? `PULSE +${pts}` : `ORB +${pts}`, col, p.x, p.y - 30);
            }

            if (isRankedRun() && score > best) {
              best = score;
              saveBest(currentMode, best, mods.daily);
            }
            updateHUD();
          }
        }
      }
      orbs = orbs.filter((o) => !o.collected && o.z > 0.7);

      const getWallFailReason = (w) => {
        if (w.wildcard) {
          if (currentMode === 'v2' && w.hazardLane === playerLane) {
            return 'Steered into the red hazard trap panel.';
          }
          return 'Steered into the solid wall instead of the wildcard gate.';
        }
        if (w.anti) {
          if (currentMode === 'v2') {
            return `Anti-Wall! Avoid the matching ${SHAPES[playerShape].label} hole.`;
          }
          if (currentMode === 'v3' && playerLane !== w.lane) {
            return 'Steered into the solid wall instead of the anti-wall gate.';
          }
          return `Anti-Wall! Needed any shape EXCEPT ${SHAPES[w.shape].label}.`;
        }
        if (currentMode === 'v2') {
          const laneIdx = Math.min(w.laneCount - 1, Math.max(0, playerLane));
          const holeShape = w.holes[laneIdx];
          return `Your ${SHAPES[playerShape].label} hit the ${SHAPES[holeShape].label} hole.`;
        }
        if (currentMode === 'v3') {
          const wrongLane = playerLane !== w.lane;
          const wrongShape = playerShape !== w.shape;
          if (wrongLane && wrongShape) return `Missed the hole and needed ${SHAPES[w.shape].label}.`;
          if (wrongLane) return 'Steered into the solid wall instead of the hole.';
          return `Right lane, but ${SHAPES[playerShape].label} didn't fit ${SHAPES[w.shape].label}.`;
        }
        return `Your ${SHAPES[playerShape].label} didn't fit the ${SHAPES[w.shape].label} wall.`;
      };

      const handleWallCrash = (w, reason) => {
        // 1. Phase / Ghost save (preserves streak & fever!)
        if (phaseAuraTimer > 0 || phaseCharges > 0) {
          if (phaseAuraTimer <= 0) phaseCharges -= 1;
          w.passed = true;
          w.tunnelCleared = true;
          sfxPhaseSave();
          const p = project(playerX, 0.38, PLAYER_Z);
          addParticles(p.x, p.y, '#b794f4', 24, 260);
          addFloatText('PHASED', '#b794f4', p.x, p.y - 42);
          updateHUD();
          return false;
        }
        // 2. Shield absorbs crash
        if (hasShield) {
          hasShield = false;
          shieldProgress = 0;
          streak = 0;
          feverActive = false;
          feverTier = 1;
          finaleStreak = 0;
          w.hit = true;
          w.passed = true;
          w.tunnelCleared = true;
          autoSlowTimer = Math.max(autoSlowTimer, 1.15);
          sfxShieldBreak();
          triggerShake(0.24, 9);
          const p = project(playerX, 0.38, PLAYER_Z);
          addParticles(p.x, p.y, '#22d3ee', 28, 290);
          addFloatText('SHIELD SAVED!', '#22d3ee', p.x, p.y - 42);
          updateHUD();
          return false;
        }
        // 3. Game over
        w.hit = true;
        endGame(reason);
        return true;
      };

      const handleWallPass = (w, wasGraceSaved = false) => {
        wallsCleared += 1;
        streak += 1;
        if (streak > bestStreak) bestStreak = streak;
        recordMissionEvent('wall_run', wallsCleared);

        // Tiered Fever / Overdrive / Hyper ladder
        const prevTier = feverTier;
        feverTier = getStreakTier(streak);
        feverActive = feverTier >= 2;
        if (feverTier > prevTier) {
          if (feverTier === 2) {
            showBanner('STREAK BONUS', 'FEVER 2x ACTIVE!', '#fbbf24', 1.5);
            recordMissionEvent('fever2', 1);
          } else if (feverTier === 3) {
            showBanner('STREAK BONUS', 'OVERDRIVE 3x!', '#fb923c', 1.6);
            recordMissionEvent('fever3', 1);
          } else if (feverTier === 4) {
            showBanner('MAX STREAK', 'HYPER 4x!', '#f472b6', 1.7);
          }
        }

        const isClutch = wasGraceSaved || (runTime - lastPlayerActionAt) <= CLUTCH_WINDOW_SEC;
        const isBoosting = getBoostScale() > 1;
        const modMult = getModScoreBonus();
        let basePts = 1;
        if (isClutch) {
          basePts += 1;
          recordMissionEvent('clutch', 1);
        }
        if (isBoosting) {
          basePts += 1;
          recordMissionEvent('boost_pass', 1);
        }
        if (w.wildcard) basePts += 2;
        if (w.anti) recordMissionEvent('anti_wall', 1);

        let gained = Math.round(basePts * feverTier * modMult);

        // Act Finale 3-wall clear tracking
        if (w.finale) {
          if (w.finaleIndex === 1) {
            finaleStreak = 1;
            showBanner(`ACT ${currentAct} FINALE`, 'CLEAR 3 WALLS!', '#fbbf24', 1.4);
          } else {
            finaleStreak += 1;
            if (w.finaleIndex === 3 && finaleStreak >= 3) {
              const finaleBonus = Math.round(5 * feverTier * modMult);
              gained += finaleBonus;
              finaleStreak = 0;
              sfxFinaleClear();
              recordMissionEvent('finale', 1);
              showBanner(`ACT ${currentAct} FINALE CLEAR!`, `+${finaleBonus} BONUS`, '#fbbf24', 1.6);
            }
          }
        } else {
          finaleStreak = 0;
        }

        score += gained;
        if (isRankedRun() && score > best) {
          best = score;
          saveBest(currentMode, best, mods.daily);
        }

        // Focus meter recharge (Act 3+)
        if (focusUnlocked && !focusActive) {
          const chargeGain = 10 + (isClutch ? 6 : 0) + (isBoosting ? 8 : 0) + (w.wildcard ? 14 : 0);
          focusCharge = Math.min(100, focusCharge + chargeGain);
        }

        // Shield recharge (skipped in Ironman mode)
        if (!mods.ironman && !hasShield) {
          shieldProgress += 1;
          if (shieldProgress >= SHIELD_STREAK_STEP) {
            hasShield = true;
            shieldProgress = 0;
            shieldPulse = 1;
            sfxShieldGain();
            addFloatText('SHIELD READY', '#00e0ff', CX, H * 0.44);
          }
        }

        sfxPass(streak, isClutch, w.wildcard);

        const p = project(playerX, 0.38, PLAYER_Z);
        const burstColor = w.wildcard ? getRainbowColor() : SHAPES[playerShape].color;
        addParticles(p.x, p.y, burstColor, w.wildcard ? 26 : 18, 240);

        if (w.wildcard) {
          addFloatText(`WILDCARD +${gained}`, '#ffb000', p.x, p.y - 40);
        } else if (isBoosting) {
          addFloatText(`RUSH +${gained}`, '#00e0ff', p.x, p.y - 40);
        } else if (isClutch) {
          addFloatText(`CLUTCH +${gained}`, '#ffb000', p.x, p.y - 40);
        } else {
          addFloatText(gained > 1 ? `FIT +${gained}` : 'FIT', SHAPES[playerShape].color, p.x, p.y - 38);
        }

        const prevHex = hexUnlocked;
        checkActTransitions();

        // v2 automatic shape shift (skip immediate shift on the exact wall Hexagon unlocked or inside a tunnel)
        if (currentMode === 'v2' && !(hexUnlocked && !prevHex) && !w.tunnel) {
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
      };

      for (const w of walls) {
        if (w.shattered) continue;
        const prevZ = w.z;
        w.z -= worldSpeed * dt;
        updateWallMutators(w);

        // Ongoing Tunnel sustained check
        if (w.tunnel && w.tunnelEntered && !w.tunnelCleared) {
          const zBack = w.z + w.tunnelDepth;
          if (zBack <= PLAYER_Z) {
            w.tunnelCleared = true;
            activeTunnel = null;
            const bonus = Math.round(2 * feverTier * getModScoreBonus());
            score += bonus;
            if (isRankedRun() && score > best) {
              best = score;
              saveBest(currentMode, best, mods.daily);
            }
            recordMissionEvent('tunnel', 1);
            const p = project(playerX, 0.38, PLAYER_Z);
            addParticles(p.x, p.y, '#7dd3fc', 20, 240);
            addFloatText(`TUNNEL +${bonus}`, '#7dd3fc', p.x, p.y - 44);
            updateHUD();
          } else if (!isPlayerMatchedToWall(w)) {
            w.graceTimer += dt;
            if (w.graceTimer >= GRACE_WINDOW_SEC) {
              if (handleWallCrash(w, 'Broke formation inside a Tunnel!')) return;
            }
          } else {
            w.graceTimer = 0;
          }
          continue;
        }

        // Front crossing or active grace window
        const crossedNow = !w.passed && prevZ >= PLAYER_Z && w.z <= PLAYER_Z;
        const inGrace = !w.passed && w.graceTimer > 0;

        if (crossedNow || inGrace) {
          if (isPlayerMatchedToWall(w)) {
            const wasGrace = inGrace;
            w.passed = true;
            w.graceTimer = 0;
            if (w.tunnel) {
              w.tunnelEntered = true;
              activeTunnel = w;
            }
            handleWallPass(w, wasGrace);
          } else {
            w.graceTimer += dt;
            if (w.graceTimer >= GRACE_WINDOW_SEC) {
              w.passed = true;
              w.graceTimer = 0;
              if (handleWallCrash(w, getWallFailReason(w))) return;
            }
          }
        }
      }

      walls = walls.filter((w) => !w.shattered && (w.z + (w.tunnelDepth || 0)) > 0.65);
      spawnNextWall();

      // Keep Focus, Boost, Magnet, Phase & speed readout live
      if (focusUnlocked || autoSlowTimer > 0 || magnetTimer > 0 || phaseAuraTimer > 0 || boostHeld) {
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

  optionsBtn.addEventListener('click', () => {
    if (state !== 'idle') return;
    optionsOpen = !optionsOpen;
    sfxMove();
    applyMenuSubScreen();
  });

  focusBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ensureAudio();
    toggleFocus();
  });

  burstBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ensureAudio();
    triggerFocusBurst();
  });

  const setBoost = (active) => {
    if (state !== 'playing') {
      boostHeld = false;
      return;
    }
    if (boostHeld !== active) {
      boostHeld = active;
      if (active && focusActive) {
        focusActive = false;
        sfxFocusToggle(false);
      }
      updateHUD();
    }
  };

  boostBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ensureAudio();
    setBoost(true);
  });
  boostBtn.addEventListener('pointerup', () => setBoost(false));
  boostBtn.addEventListener('pointercancel', () => setBoost(false));
  boostBtn.addEventListener('pointerleave', () => setBoost(false));

  actSelectButtons.forEach((btn) => {
    const actNum = Number(btn.dataset.startAct);
    const showActHelp = () => {
      const maxAct = loadMaxAct(currentMode);
      if (mods.daily && actNum > 1) {
        setRunOptionsHelp(`<strong>ACT ${actNum} locked in Daily:</strong> Daily Runs always start at Act 1.`);
      } else if (actNum > maxAct) {
        setRunOptionsHelp(`<strong>ACT ${actNum} locked:</strong> Reach Act ${actNum} in ${meta().name} to unlock practice start.`);
      } else {
        setRunOptionsHelp(ACT_DESCRIPTIONS[actNum]);
      }
    };
    btn.addEventListener('mouseenter', showActHelp);
    btn.addEventListener('focus', showActHelp);
    btn.addEventListener('mouseleave', () => setRunOptionsHelp());
    btn.addEventListener('blur', () => setRunOptionsHelp());
    btn.addEventListener('click', () => {
      if (actNum <= loadMaxAct(currentMode) && !(mods.daily && actNum > 1)) {
        startAct = actNum;
        refreshRunOptionsUI();
        setRunOptionsHelp(ACT_DESCRIPTIONS[actNum]);
      } else {
        showActHelp();
      }
    });
  });

  modToggleButtons.forEach((btn) => {
    const key = btn.dataset.mod;
    const showModHelp = () => setRunOptionsHelp(MOD_DESCRIPTIONS[key]);
    btn.addEventListener('mouseenter', showModHelp);
    btn.addEventListener('focus', showModHelp);
    btn.addEventListener('mouseleave', () => setRunOptionsHelp());
    btn.addEventListener('blur', () => setRunOptionsHelp());
    btn.addEventListener('click', () => {
      if (!(key in mods)) return;
      mods[key] = !mods[key];
      if (mods.daily) startAct = 1;
      best = loadBest(currentMode, mods.daily);
      refreshRunOptionsUI();
      setRunOptionsHelp(MOD_DESCRIPTIONS[key]);
      refreshModeCardBests();
      updateHUD();
    });
  });

  window.addEventListener('blur', () => {
    boostHeld = false;
  });

  muteBtn.addEventListener('click', () => {
    muted = !muted;
    muteBtn.textContent = muted ? 'OFF' : 'SFX';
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

  // Keyboard controls (100% keyboard-operable across Title, Options, Pause, Game Over, and Gameplay)
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const key = e.key.toLowerCase();

    // Global SFX Mute toggle (M)
    if (key === 'm') {
      e.preventDefault();
      muted = !muted;
      muteBtn.textContent = muted ? 'OFF' : 'SFX';
      return;
    }

    if (state === 'playing' && (e.key === 'Escape' || key === 'p')) {
      e.preventDefault();
      pauseGame();
      return;
    }

    if (state === 'paused') {
      if (e.key === 'Escape' || key === 'p') {
        e.preventDefault();
        resumeWithCountdown();
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || key === 'a' || key === 'w') {
        e.preventDefault();
        menuActionIndex -= 1;
        sfxMove();
        updateActionFocusUI();
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || key === 'd' || key === 's') {
        e.preventDefault();
        menuActionIndex += 1;
        sfxMove();
        updateActionFocusUI();
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        const btns = getVisibleActionButtons();
        if (btns[menuActionIndex]) btns[menuActionIndex].click();
        return;
      }
      return;
    }

    if (state === 'countdown') return;

    if (state === 'idle') {
      if (optionsOpen) {
        if (e.key === 'Escape' || e.key === 'Backspace' || key === 'o') {
          e.preventDefault();
          optionsOpen = false;
          sfxMove();
          applyMenuSubScreen();
          return;
        }
        if (e.key === 'ArrowUp' || key === 'w') {
          e.preventDefault();
          optRowIndex -= 1;
          sfxMove();
          updateOptionsCursorUI();
          return;
        }
        if (e.key === 'ArrowDown' || key === 's') {
          e.preventDefault();
          optRowIndex += 1;
          sfxMove();
          updateOptionsCursorUI();
          return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || key === 'a' || key === 'd' || e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          const dir = (e.key === 'ArrowLeft' || key === 'a') ? -1 : 1;
          const keys = ['stage', 'daily', 'turbo', 'shadow', 'ironman'];
          const activeKey = keys[optRowIndex];
          if (activeKey === 'stage') {
            const maxAct = mods.daily ? 1 : loadMaxAct(currentMode);
            if (maxAct > 1) {
              startAct = ((startAct - 1 + dir + maxAct) % maxAct) + 1;
              sfxMove();
              refreshRunOptionsUI();
            }
          } else {
            mods[activeKey] = !mods[activeKey];
            if (mods.daily) startAct = 1;
            best = loadBest(currentMode, mods.daily);
            sfxMorph();
            refreshRunOptionsUI();
            refreshModeCardBests();
            updateHUD();
          }
          return;
        }
        return;
      }

      // Main NES Title Screen
      if (e.key === 'ArrowUp' || key === 'w') {
        e.preventDefault();
        const order = ['v4', 'v2', 'v3'];
        const idx = order.indexOf(currentMode);
        sfxMove();
        selectMode(order[(idx + order.length - 1) % order.length]);
        return;
      }
      if (e.key === 'ArrowDown' || key === 's') {
        e.preventDefault();
        const order = ['v4', 'v2', 'v3'];
        const idx = order.indexOf(currentMode);
        sfxMove();
        selectMode(order[(idx + 1) % order.length]);
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || key === 'a' || key === 'd') {
        e.preventDefault();
        menuActionIndex += (e.key === 'ArrowLeft' || key === 'a') ? -1 : 1;
        sfxMove();
        updateActionFocusUI();
        return;
      }
      if (key === 'o') {
        e.preventDefault();
        optionsOpen = true;
        sfxMove();
        applyMenuSubScreen();
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        const btns = getVisibleActionButtons();
        if (btns[menuActionIndex]) btns[menuActionIndex].click();
        return;
      }
      return;
    }

    if (state === 'gameover') {
      if (e.key === 'Escape') {
        e.preventDefault();
        openModeMenu();
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || key === 'a' || key === 'w') {
        e.preventDefault();
        menuActionIndex -= 1;
        sfxMove();
        updateActionFocusUI();
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || key === 'd' || key === 's') {
        e.preventDefault();
        menuActionIndex += 1;
        sfxMove();
        updateActionFocusUI();
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        const btns = getVisibleActionButtons();
        if (btns[menuActionIndex]) btns[menuActionIndex].click();
        return;
      }
      return;
    }

    if (state !== 'playing') return;

    // Focus slow-mo toggle (Space or Shift)
    if (e.key === ' ' || e.key === 'Shift') {
      e.preventDefault();
      toggleFocus();
      return;
    }

    // Focus Burst wall shatter (Q)
    if (key === 'q') {
      e.preventDefault();
      triggerFocusBurst();
      return;
    }

    // Boost / Rush hold (ArrowUp or W)
    if (e.key === 'ArrowUp' || key === 'w') {
      e.preventDefault();
      setBoost(true);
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

  window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    if (e.key === 'ArrowUp' || key === 'w') {
      setBoost(false);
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
  applyMenuSubScreen();
  resizeCanvas();
  requestAnimationFrame(loop);
})();
