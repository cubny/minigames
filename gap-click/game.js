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
  const modesBtn = document.getElementById('modes-btn');
  const muteBtn = document.getElementById('mute-btn');
  const stageWrap = document.getElementById('stage-wrap');
  const slowmoVignette = document.getElementById('slowmo-vignette');
  const overlay = document.getElementById('overlay');
  const overlayKicker = document.getElementById('overlay-kicker');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayDesc = document.getElementById('overlay-desc');
  const overlayScoreBox = document.getElementById('overlay-score-box');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');
  const overlayHint = document.getElementById('overlay-hint');
  const modeGrid = document.getElementById('mode-grid');
  const startBtn = document.getElementById('start-btn');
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

  // Canvas & Elevated 3D Camera constants (updated dynamically on resize; desktop stays 760x460)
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
      // Desktop & wide landscape: preserve exact 760x460 logical projection
      W = DESKTOP_W;
      H = DESKTOP_H;
      CX = W / 2;
      FOCAL = DESKTOP_FOCAL;
      HORIZON_Y = H * 0.21;
    } else {
      // Portrait / narrow mobile: match stage aspect ratio without distortion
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

  // Hexagon unlocks when score > 20 (at score 21) with slow-motion grace window
  const HEX_UNLOCK_AFTER = 20;
  const HEX_SLOW_DURATION = 2.9; // total seconds of slow-mo
  const HEX_SLOW_RAMP = 0.85;    // final seconds easing back to normal speed
  const HEX_SLOW_FACTOR = 0.35;  // 35% speed during slow-mo

  const MODE_META = {
    v2: {
      name: 'LANE STEER',
      difficulty: 'NORMAL',
      hint: 'Steer lanes: <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd> / <kbd>←</kbd> <kbd>→</kbd> or click buttons / track',
      touchHint: 'Tap lane buttons below or slide on the track to steer',
      trackW: 3.3,
      wallH: 0.82,
      wallSpacing: 7.4,
      baseSpeed: 4.3,
      clickableCanvas: true,
    },
    v3: {
      name: 'DUAL SHIFT',
      difficulty: 'HARD',
      hint: 'Steer: <kbd>←</kbd> <kbd>→</kbd> / <kbd>A</kbd> <kbd>D</kbd> (or click track) &nbsp;•&nbsp; Shape: <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd>',
      touchHint: 'Steer with arrows or track &nbsp;•&nbsp; Tap shapes below to morph',
      trackW: 3.3,
      wallH: 0.84,
      wallSpacing: 7.6,
      baseSpeed: 4.15,
      clickableCanvas: true,
    },
    v4: {
      name: 'MORPH RUN',
      difficulty: 'EASY',
      hint: 'Morph shape: <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd> (or <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>F</kbd>) or click buttons below',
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

  // Per-mode best score helpers
  function bestKey(mode) {
    return `oldbit_gap_click_best_${mode}`;
  }

  function loadBest(mode) {
    return Number(localStorage.getItem(bestKey(mode)) || 0);
  }

  function saveBest(mode, val) {
    localStorage.setItem(bestKey(mode), String(val));
  }

  function refreshModeCardBests() {
    for (const m of ['v2', 'v3', 'v4']) {
      const el = document.querySelector(`[data-mode-best="${m}"]`);
      if (el) el.textContent = loadBest(m);
    }
  }

  // Retro Web Audio synth
  let audioCtx = null;
  let muted = false;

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
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function sfxMove() {
    playTone(255, 0.05, 'triangle', 0.06, 335);
  }

  function sfxMorph() {
    playTone(420, 0.06, 'sine', 0.07, 560);
  }

  function sfxPass(streak) {
    const base = 360 + Math.min(streak, 24) * 18;
    playTone(base, 0.09, 'triangle', 0.1, base * 1.32);
    playTone(base * 1.5, 0.1, 'sine', 0.06, base * 1.7, 0.04);
  }

  function sfxShift() {
    playTone(520, 0.08, 'sine', 0.08, 660);
    playTone(660, 0.1, 'triangle', 0.08, 780, 0.06);
  }

  function sfxCrash() {
    playTone(140, 0.28, 'sawtooth', 0.14, 38);
    playTone(90, 0.34, 'square', 0.1, 30, 0.03);
  }

  function sfxUnlockSlowMo() {
    // Slow-mo drop + bright fanfare
    playTone(320, 0.35, 'sine', 0.09, 140, 0);
    playTone(440, 0.14, 'triangle', 0.11, null, 0.05);
    playTone(554.37, 0.14, 'triangle', 0.11, null, 0.17);
    playTone(659.25, 0.16, 'triangle', 0.11, null, 0.29);
    playTone(880, 0.32, 'triangle', 0.13, null, 0.42);
  }

  // Game State
  let currentMode = 'v4'; // 'v2' | 'v3' | 'v4'
  let state = 'idle'; // 'idle' | 'playing' | 'gameover'
  let score = 0;
  let best = loadBest(currentMode);
  let hexUnlocked = false;
  let hexSlowTimer = 0;

  // Player state
  let activeLaneCount = 1;
  let playerLane = 0;
  let playerX = 0;
  let playerShape = 'circle';
  let playerBounce = 0;
  let morphPulse = 0;
  let wallsUntilShift = 3; // used in v2

  // World state
  let walls = [];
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

  function getBaseSpeedMultiplier() {
    return 1 + Math.min(2.3, score * 0.048);
  }

  function getSlowMoScale() {
    if (hexSlowTimer <= 0) return 1;
    if (hexSlowTimer > HEX_SLOW_RAMP) return HEX_SLOW_FACTOR;
    const t = 1 - hexSlowTimer / HEX_SLOW_RAMP; // 0 -> 1
    return HEX_SLOW_FACTOR + (1 - HEX_SLOW_FACTOR) * (t * t);
  }

  function getEffectiveSpeedMultiplier() {
    return getBaseSpeedMultiplier() * getSlowMoScale();
  }

  function getWorldSpeed() {
    return meta().baseSpeed * getEffectiveSpeedMultiplier();
  }

  function createWall(zPos, forceShape = null) {
    if (currentMode === 'v2') {
      const pool = activeLaneCount === 4
        ? ['circle', 'triangle', 'square', 'hexagon']
        : ['circle', 'triangle', 'square'];
      return {
        z: zPos,
        laneCount: activeLaneCount,
        holes: shuffle(pool),
        passed: false,
        hit: false,
      };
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
      if (lane === lastWallLane && Math.random() < 0.6) {
        const others = [0, 1, 2].filter((l) => l !== lastWallLane);
        lane = others[Math.floor(Math.random() * others.length)];
      }
      lastWallLane = lane;
      return { z: zPos, lane, shape, passed: false, hit: false };
    }

    // v4: single-lane centered hole
    return { z: zPos, lane: 0, shape, passed: false, hit: false };
  }

  function showBanner(tag, name, color = '#c084fc', duration = 2.4) {
    bannerTag.textContent = tag;
    bannerName.textContent = name;
    bannerName.style.color = color;
    unlockBanner.style.borderColor = color;
    unlockBanner.classList.remove('hidden');
    bannerTimer = duration;
  }

  function initDemoForCurrentMode() {
    hexUnlocked = false;
    hexSlowTimer = 0;
    activeLaneCount = currentMode === 'v4' ? 1 : 3;
    playerLane = currentMode === 'v4' ? 0 : 1;
    playerX = laneCenterX(playerLane, activeLaneCount);
    playerShape = 'circle';
    lastWallLane = -1;
    lastWallShape = null;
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

    // Reset walls & player cleanly for the newly selected mode (fixes cross-mode wall mismatch crash)
    if (state !== 'playing') {
      state = 'idle';
      initDemoForCurrentMode();
    }
    updateHUD();
  }

  function updateHUD() {
    scoreEl.textContent = score;
    const effSpeed = getEffectiveSpeedMultiplier();
    speedEl.textContent = `${effSpeed.toFixed(1)}x`;
    speedEl.classList.toggle('slowmo-text', hexSlowTimer > 0);
    bestEl.textContent = best;

    const info = SHAPES[playerShape];
    hudShapeName.textContent = info.label;
    hudShapeName.style.color = info.color;
    hudShapeSvg.innerHTML = info.svg;
    hudShapeSvg.style.stroke = info.color;
    shapePill.style.borderColor = info.color;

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

  function pickNextPlayerShapeV2(forceHex = false) {
    if (forceHex) {
      playerShape = 'hexagon';
      return;
    }
    const pool = (activeLaneCount === 4
      ? ['circle', 'triangle', 'square', 'hexagon']
      : ['circle', 'triangle', 'square']
    ).filter((s) => s !== playerShape);
    playerShape = pool[Math.floor(Math.random() * pool.length)];
  }

  function unlockHexagon() {
    if (hexUnlocked) return;
    hexUnlocked = true;
    hexSlowTimer = HEX_SLOW_DURATION;
    slowmoVignette.classList.remove('hidden');

    if (currentMode === 'v2') {
      activeLaneCount = 4;
      lane4Btn.classList.remove('locked');
      lane4Btn.classList.add('just-unlocked');
      setTimeout(() => lane4Btn.classList.remove('just-unlocked'), 850);

      // Upgrade queued walls ahead to 4 lanes so Hexagon appears immediately
      for (const w of walls) {
        if (!w.passed && w.z > PLAYER_Z + 4.5 && w.laneCount === 3) {
          w.laneCount = 4;
          w.holes = shuffle(['circle', 'triangle', 'square', 'hexagon']);
        }
      }
      wallsUntilShift = 1;
      showBanner('HEXAGON UNLOCKED • SLOW-MO', 'HEXAGON + LANE 4', SHAPES.hexagon.color, HEX_SLOW_DURATION);
    } else {
      hexBtn.classList.remove('locked');
      hexBtn.classList.add('just-unlocked');
      setTimeout(() => hexBtn.classList.remove('just-unlocked'), 850);

      // Make the next approaching wall a Hexagon so the player experiences it during slow-mo!
      const nextWall = walls
        .filter((w) => !w.passed && w.z > PLAYER_Z + 3.0)
        .sort((a, b) => a.z - b.z)[0];
      if (nextWall) {
        nextWall.shape = 'hexagon';
      }
      showBanner('HEXAGON UNLOCKED • SLOW-MO', 'NEW FORM: HEXAGON', SHAPES.hexagon.color, HEX_SLOW_DURATION);
    }

    sfxUnlockSlowMo();
    const p = project(playerX, 0.38, PLAYER_Z);
    addParticles(p.x, p.y, SHAPES.hexagon.color, 30, 290);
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
      life: 0.7,
      maxLife: 0.7,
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
      sfxMorph();
      updateHUD();
    }
  }

  function openModeMenu() {
    state = 'idle';
    hexSlowTimer = 0;
    slowmoVignette.classList.add('hidden');
    unlockBanner.classList.add('hidden');
    overlayKicker.textContent = 'CHOOSE GAME TYPE';
    overlayTitle.textContent = 'GAP CLICK';
    overlayScoreBox.classList.add('hidden');
    overlayDesc.classList.add('hidden');
    modeGrid.classList.remove('hidden');
    chooseTypeBtn.classList.add('hidden');
    startBtn.textContent = 'PLAY';
    overlayHint.innerHTML = getModeHint();
    initDemoForCurrentMode();
    refreshModeCardBests();
    updateHUD();
    overlay.classList.remove('hidden');
  }

  function startGame() {
    ensureAudio();
    state = 'playing';
    score = 0;
    best = loadBest(currentMode);
    hexUnlocked = false;
    hexSlowTimer = 0;
    slowmoVignette.classList.add('hidden');

    activeLaneCount = currentMode === 'v4' ? 1 : 3;
    playerLane = currentMode === 'v4' ? 0 : 1;
    playerX = laneCenterX(playerLane, activeLaneCount);

    const startPool = ['circle', 'triangle', 'square'];
    playerShape = currentMode === 'v2'
      ? startPool[Math.floor(Math.random() * startPool.length)]
      : 'circle';
    wallsUntilShift = 3;
    playerBounce = 0;
    morphPulse = 0;
    lastWallLane = -1;
    lastWallShape = null;

    const spacing = meta().wallSpacing;
    walls = [
      createWall(11.2),
      createWall(11.2 + spacing),
      createWall(11.2 + spacing * 2),
      createWall(11.2 + spacing * 3),
    ];

    particles = [];
    floatTexts = [];
    shakeTime = 0;
    bannerTimer = 0;
    unlockBanner.classList.add('hidden');
    lane4Btn.classList.add('locked');
    hexBtn.classList.add('locked');
    overlay.classList.add('hidden');

    updateHUD();
  }

  function endGame(reasonText) {
    state = 'gameover';
    hexSlowTimer = 0;
    slowmoVignette.classList.add('hidden');
    sfxCrash();
    triggerShake(0.38, 14);
    const p = project(playerX, 0.38, PLAYER_Z);
    addParticles(p.x, p.y, '#fb7185', 36, 340);

    if (score > best) {
      best = score;
      saveBest(currentMode, best);
    }
    refreshModeCardBests();
    updateHUD();

    overlayKicker.textContent = `GAME OVER • ${meta().name} (${currentMode})`;
    overlayTitle.textContent = 'CRASHED!';
    overlayDesc.textContent = reasonText;
    overlayDesc.classList.remove('hidden');
    finalScoreEl.textContent = score;
    finalBestEl.textContent = best;
    overlayScoreBox.classList.remove('hidden');
    modeGrid.classList.add('hidden');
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

  // Drawing functions
  function drawBackgroundAndTrack() {
    const tw = meta().trackW;

    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 40);
    sky.addColorStop(0, '#070a14');
    sky.addColorStop(1, hexSlowTimer > 0 ? '#1d1638' : '#151e38');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON_Y + 40);

    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, HORIZON_Y + 40, W, H - HORIZON_Y);

    const glow = ctx.createLinearGradient(0, HORIZON_Y - 12, 0, HORIZON_Y + 18);
    const glowColor = hexSlowTimer > 0 ? 'rgba(192, 132, 252, 0.35)' : 'rgba(56, 189, 248, 0.25)';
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
    if (state === 'playing') {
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
    ctx.strokeStyle = 'rgba(100, 130, 200, 0.2)';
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
      ctx.strokeStyle = isEdge ? 'rgba(96, 165, 250, 0.58)' : 'rgba(120, 150, 220, 0.28)';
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

  function drawWall(wall) {
    const zFront = wall.z;
    const zBack = wall.z + WALL_DEPTH;
    if (zFront <= 0.6) return;

    const tw = meta().trackW;
    const wh = meta().wallH;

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
    topGrad.addColorStop(0, '#334470');
    topGrad.addColorStop(1, '#263459');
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
      // Multi-hole wall (v2)
      ctx.strokeStyle = 'rgba(130, 165, 240, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const holeP = project(0, wh * 0.44, zFront);
      const holeRadiusPx = Math.min((wallW / wall.laneCount) * 0.34, wallH * 0.34);

      ctx.beginPath();
      ctx.rect(fTL.x, fTL.y, wallW, wallH);
      for (let i = 0; i < wall.laneCount; i++) {
        const lx = laneCenterX(i, wall.laneCount);
        const center = project(lx, wh * 0.44, zFront);
        traceShapePath(ctx, wall.holes[i], center.x, holeP.y, holeRadiusPx);
      }

      const frontGrad = ctx.createLinearGradient(0, fTL.y, 0, fBL.y);
      frontGrad.addColorStop(0, '#222f52');
      frontGrad.addColorStop(1, '#141c33');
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

      ctx.strokeStyle = wall.hit ? '#fb7185' : '#4a6099';
      ctx.lineWidth = Math.max(1.2, 2.2 * (PLAYER_Z / zFront));
      ctx.strokeRect(fTL.x, fTL.y, wallW, wallH);

      for (let i = 0; i < wall.laneCount; i++) {
        const shape = wall.holes[i];
        const color = SHAPES[shape].color;
        const lx = laneCenterX(i, wall.laneCount);
        const center = project(lx, wh * 0.44, zFront);
        ctx.beginPath();
        traceShapePath(ctx, shape, center.x, holeP.y, holeRadiusPx);
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, Math.min(4.5, holeRadiusPx * 0.14));
        ctx.shadowColor = color;
        ctx.shadowBlur = zFront < 12 ? 12 : 5;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    } else {
      if (!wall.shape || !SHAPES[wall.shape]) {
        ctx.restore();
        return;
      }
      // Single-hole wall (v3: 3 lanes with 1 hole; v4: 1 lane with 1 centered hole)
      const holeColor = SHAPES[wall.shape].color;
      const lanes = currentMode === 'v3' ? 3 : 1;
      const laneW = tw / lanes;
      const hl1 = -tw / 2 + laneW * wall.lane;
      const hl2 = hl1 + laneW;
      const hbL = project(hl1, wh, zBack);
      const hbR = project(hl2, wh, zBack);
      const hfL = project(hl1, wh, zFront);
      const hfR = project(hl2, wh, zFront);

      ctx.fillStyle = holeColor;
      ctx.globalAlpha = alpha * 0.36;
      ctx.beginPath();
      ctx.moveTo(hbL.x, hbL.y);
      ctx.lineTo(hbR.x, hbR.y);
      ctx.lineTo(hfR.x, hfR.y);
      ctx.lineTo(hfL.x, hfL.y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = alpha;

      ctx.strokeStyle = currentMode === 'v4' ? holeColor : 'rgba(130, 165, 240, 0.35)';
      ctx.lineWidth = Math.max(1.2, 2 * (PLAYER_Z / zFront));
      ctx.beginPath();
      ctx.moveTo(bTL.x, bTL.y);
      ctx.lineTo(bTR.x, bTR.y);
      ctx.lineTo(fTR.x, fTR.y);
      ctx.lineTo(fTL.x, fTL.y);
      ctx.closePath();
      ctx.stroke();

      const holeCenter = project(laneCenterX(wall.lane, lanes), wh * 0.46, zFront);
      const holeRadiusPx = Math.min((wallW / lanes) * 0.33, wallH * 0.36);

      ctx.beginPath();
      ctx.rect(fTL.x, fTL.y, wallW, wallH);
      traceShapePath(ctx, wall.shape, holeCenter.x, holeCenter.y, holeRadiusPx);

      const frontGrad = ctx.createLinearGradient(0, fTL.y, 0, fBL.y);
      frontGrad.addColorStop(0, '#222f52');
      frontGrad.addColorStop(1, '#141c33');
      ctx.fillStyle = frontGrad;
      ctx.fill('evenodd');

      ctx.strokeStyle = wall.hit ? '#fb7185' : '#4a6099';
      ctx.lineWidth = Math.max(1.2, 2.3 * (PLAYER_Z / zFront));
      ctx.strokeRect(fTL.x, fTL.y, wallW, wallH);

      ctx.beginPath();
      traceShapePath(ctx, wall.shape, holeCenter.x, holeCenter.y, holeRadiusPx);
      ctx.strokeStyle = holeColor;
      ctx.lineWidth = Math.max(1.8, Math.min(5, holeRadiusPx * 0.14));
      ctx.shadowColor = holeColor;
      ctx.shadowBlur = zFront < 14 ? 14 : 6;
      ctx.stroke();
      ctx.shadowBlur = 0;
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

    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(pFloor.x, pFloor.y, r * 0.92, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    traceShapePath(ctx, playerShape, pObj.x, pObj.y + 6 * uiScale, r);
    ctx.fillStyle = 'rgba(10, 15, 28, 0.9)';
    ctx.fill();
    ctx.strokeStyle = info.color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = Math.max(1.5, 2 * uiScale);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.beginPath();
    traceShapePath(ctx, playerShape, pObj.x, pObj.y, r);
    ctx.fillStyle = 'rgba(17, 25, 45, 0.92)';
    ctx.fill();

    ctx.strokeStyle = info.color;
    ctx.lineWidth = Math.max(2.5, 4.5 * uiScale);
    ctx.shadowColor = info.color;
    ctx.shadowBlur = 18 + morphPulse * 14;
    ctx.stroke();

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

  function update(dt) {
    // Handle Hexagon slow-motion timer
    if (hexSlowTimer > 0) {
      hexSlowTimer = Math.max(0, hexSlowTimer - dt);
      if (hexSlowTimer === 0) {
        slowmoVignette.classList.add('hidden');
      }
      if (state === 'playing') {
        speedEl.textContent = `${getEffectiveSpeedMultiplier().toFixed(1)}x`;
        speedEl.classList.toggle('slowmo-text', hexSlowTimer > 0);
      }
    }

    const worldSpeed = state === 'playing' ? getWorldSpeed() : (state === 'idle' ? 3.2 : 0.8);
    trackScroll += worldSpeed * dt;
    playerBounce += dt * 5.2 * getSlowMoScale();

    if (morphPulse > 0) morphPulse = Math.max(0, morphPulse - dt * 6);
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

      // Auto-steer / auto-morph for the nearest upcoming wall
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

      for (const w of walls) {
        const prevZ = w.z;
        w.z -= worldSpeed * dt;

        if (!w.passed && prevZ >= PLAYER_Z && w.z <= PLAYER_Z) {
          w.passed = true;

          let matched = false;
          let failReason = '';

          if (currentMode === 'v2') {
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
            // v4
            matched = playerShape === w.shape;
            if (!matched) {
              failReason = `Your ${SHAPES[playerShape].label} didn't fit the ${SHAPES[w.shape].label} wall.`;
            }
          }

          if (matched) {
            score += 1;
            if (score > best) {
              best = score;
              saveBest(currentMode, best);
            }
            sfxPass(score);

            const p = project(playerX, 0.38, PLAYER_Z);
            addParticles(p.x, p.y, SHAPES[playerShape].color, 18, 240);
            addFloatText('FIT!', SHAPES[playerShape].color, p.x, p.y - 38);

            if (score > HEX_UNLOCK_AFTER && !hexUnlocked) {
              unlockHexagon();
            } else if (currentMode === 'v2') {
              wallsUntilShift -= 1;
              if (wallsUntilShift <= 0) {
                const forceHex = hexUnlocked && score === HEX_UNLOCK_AFTER + 2;
                pickNextPlayerShapeV2(forceHex);
                wallsUntilShift = 3;
                sfxShift();
                showBanner('SHAPE SHIFT', SHAPES[playerShape].label, SHAPES[playerShape].color, 1.3);
              }
            }

            updateHUD();
          } else {
            w.hit = true;
            endGame(failReason);
            return;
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

    const sorted = walls.slice().sort((a, b) => b.z - a.z);
    for (const w of sorted) {
      if (w.z > PLAYER_Z) drawWall(w);
    }

    drawPlayerObject();

    for (const w of sorted) {
      if (w.z <= PLAYER_Z) drawWall(w);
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

  modesBtn.addEventListener('click', openModeMenu);
  chooseTypeBtn.addEventListener('click', openModeMenu);
  startBtn.addEventListener('click', startGame);

  muteBtn.addEventListener('click', () => {
    muted = !muted;
    muteBtn.textContent = muted ? '🔇' : '🔊';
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

    const key = e.key.toLowerCase();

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
