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
  const muteBtn = document.getElementById('mute-btn');
  const overlay = document.getElementById('overlay');
  const overlayKicker = document.getElementById('overlay-kicker');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayDesc = document.getElementById('overlay-desc');
  const overlayScoreBox = document.getElementById('overlay-score-box');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');
  const startBtn = document.getElementById('start-btn');
  const unlockBanner = document.getElementById('unlock-banner');
  const bannerTag = document.getElementById('banner-tag');
  const bannerName = document.getElementById('banner-name');
  const hexBtn = document.getElementById('hex-btn');
  const steerLeftBtn = document.getElementById('steer-left');
  const steerRightBtn = document.getElementById('steer-right');
  const shapeButtons = Array.from(document.querySelectorAll('.shape-btn'));

  // Canvas & Elevated 3D Camera constants
  const W = canvas.width;
  const H = canvas.height;
  const CX = W / 2;
  const HORIZON_Y = H * 0.22; // Elevated camera looking down the track
  const CAM_Y = 2.15;
  const FOCAL = 420;
  const LANE_COUNT = 3;
  const TRACK_W = 3.3;
  const WALL_H = 0.84;
  const WALL_DEPTH = 0.28;
  const PLAYER_Z = 2.65;
  const SPAWN_Z = 26.0;
  const WALL_SPACING = 7.6;

  // Hexagon unlocks when score > 20 (at score 21)
  const HEX_UNLOCK_AFTER = 20;
  const BEST_KEY = 'oldbit_gap_click_v3_best';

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
    playTone(250, 0.05, 'triangle', 0.06, 330);
  }

  function sfxMorph() {
    playTone(420, 0.06, 'sine', 0.07, 560);
  }

  function sfxPass(streak) {
    const base = 360 + Math.min(streak, 24) * 18;
    playTone(base, 0.09, 'triangle', 0.1, base * 1.32);
    playTone(base * 1.5, 0.1, 'sine', 0.06, base * 1.7, 0.04);
  }

  function sfxCrash() {
    playTone(140, 0.28, 'sawtooth', 0.14, 38);
    playTone(90, 0.34, 'square', 0.1, 30, 0.03);
  }

  function sfxUnlock() {
    playTone(440, 0.12, 'triangle', 0.11, null, 0);
    playTone(554.37, 0.12, 'triangle', 0.11, null, 0.1);
    playTone(659.25, 0.14, 'triangle', 0.11, null, 0.2);
    playTone(880, 0.26, 'triangle', 0.13, null, 0.3);
  }

  // Game State
  let state = 'idle'; // 'idle' | 'playing' | 'gameover'
  let score = 0;
  let best = Number(localStorage.getItem(BEST_KEY) || 0);
  let hexUnlocked = false;

  // Player state
  let playerLane = 1; // 0 = left, 1 = center, 2 = right
  let playerX = 0; // smooth world X
  let playerShape = 'circle';
  let playerBounce = 0;
  let morphPulse = 0;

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

  bestEl.textContent = best;

  // 3D Projection helpers
  function project(x, y, z) {
    const safeZ = Math.max(0.2, z);
    const scale = FOCAL / safeZ;
    return {
      x: CX + x * scale,
      y: HORIZON_Y - (y - CAM_Y) * scale,
      scale,
    };
  }

  function laneCenterX(laneIndex) {
    const laneW = TRACK_W / LANE_COUNT;
    return -TRACK_W / 2 + laneW * (laneIndex + 0.5);
  }

  function getSpeedMultiplier() {
    return 1 + Math.min(2.2, score * 0.045);
  }

  function getWorldSpeed() {
    return 4.2 * getSpeedMultiplier();
  }

  function getAvailableShapes() {
    return hexUnlocked
      ? ['circle', 'triangle', 'square', 'hexagon']
      : ['circle', 'triangle', 'square'];
  }

  function createWall(zPos, forceShape = null) {
    const pool = getAvailableShapes();

    // Pick a single hole shape (slightly favor variety)
    let shape = forceShape || pool[Math.floor(Math.random() * pool.length)];
    if (!forceShape && pool.length > 1 && shape === lastWallShape && Math.random() < 0.6) {
      const others = pool.filter((s) => s !== lastWallShape);
      shape = others[Math.floor(Math.random() * others.length)];
    }

    // Pick a single lane for the hole (0, 1, or 2)
    let lane = Math.floor(Math.random() * LANE_COUNT);
    if (lane === lastWallLane && Math.random() < 0.6) {
      const otherLanes = [0, 1, 2].filter((l) => l !== lastWallLane);
      lane = otherLanes[Math.floor(Math.random() * otherLanes.length)];
    }

    lastWallShape = shape;
    lastWallLane = lane;

    return {
      z: zPos,
      lane,
      shape,
      passed: false,
      hit: false,
    };
  }

  function showBanner(tag, name, color = '#c084fc', duration = 2.4) {
    bannerTag.textContent = tag;
    bannerName.textContent = name;
    bannerName.style.color = color;
    unlockBanner.style.borderColor = color;
    unlockBanner.classList.remove('hidden');
    bannerTimer = duration;
  }

  function updateHUD() {
    scoreEl.textContent = score;
    speedEl.textContent = `${getSpeedMultiplier().toFixed(1)}x`;
    bestEl.textContent = best;

    const info = SHAPES[playerShape];
    hudShapeName.textContent = info.label;
    hudShapeName.style.color = info.color;
    hudShapeSvg.innerHTML = info.svg;
    hudShapeSvg.style.stroke = info.color;
    shapePill.style.borderColor = info.color;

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

    hexBtn.classList.remove('locked');
    hexBtn.classList.add('just-unlocked');
    setTimeout(() => hexBtn.classList.remove('just-unlocked'), 800);

    // Make the farthest queued wall a Hexagon so the player sees it right away
    const farthest = walls.reduce((bestW, w) => (!bestW || w.z > bestW.z ? w : bestW), null);
    if (farthest && farthest.z > PLAYER_Z + 8) {
      farthest.shape = 'hexagon';
    }

    showBanner('NEW FORM UNLOCKED', 'HEXAGON', SHAPES.hexagon.color, 2.6);
    sfxUnlock();
    const p = project(playerX, 0.35, PLAYER_Z);
    addParticles(p.x, p.y, SHAPES.hexagon.color, 28, 280);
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
    const clamped = Math.max(0, Math.min(LANE_COUNT - 1, laneIdx));
    if (clamped !== playerLane) {
      playerLane = clamped;
      sfxMove();
    }
  }

  function setPlayerShape(shape) {
    if (shape === 'hexagon' && !hexUnlocked) return;
    if (playerShape !== shape) {
      playerShape = shape;
      morphPulse = 1;
      sfxMorph();
      updateHUD();
    }
  }

  function startGame() {
    ensureAudio();
    state = 'playing';
    score = 0;
    hexUnlocked = false;
    playerLane = 1;
    playerX = laneCenterX(playerLane);
    playerShape = 'circle';
    playerBounce = 0;
    morphPulse = 0;
    lastWallLane = -1;
    lastWallShape = null;

    walls = [
      createWall(11.5),
      createWall(11.5 + WALL_SPACING),
      createWall(11.5 + WALL_SPACING * 2),
    ];
    particles = [];
    floatTexts = [];
    shakeTime = 0;
    bannerTimer = 0;
    unlockBanner.classList.add('hidden');
    hexBtn.classList.add('locked');
    overlay.classList.add('hidden');

    updateHUD();
  }

  function endGame(wall) {
    state = 'gameover';
    sfxCrash();
    triggerShake(0.38, 14);
    const p = project(playerX, 0.35, PLAYER_Z);
    addParticles(p.x, p.y, '#fb7185', 36, 340);

    if (score > best) {
      best = score;
      localStorage.setItem(BEST_KEY, String(best));
    }
    updateHUD();

    const wrongLane = playerLane !== wall.lane;
    const wrongShape = playerShape !== wall.shape;
    let reason = 'WALL IMPACT!';
    if (wrongLane && wrongShape) {
      reason = `Missed the hole and needed ${SHAPES[wall.shape].label}.`;
    } else if (wrongLane) {
      reason = 'Steered into the solid wall instead of the hole.';
    } else if (wrongShape) {
      reason = `Right lane, but your ${SHAPES[playerShape].label} didn't fit the ${SHAPES[wall.shape].label} hole.`;
    }

    overlayKicker.textContent = 'CRASHED!';
    overlayTitle.textContent = 'GAME OVER';
    overlayDesc.textContent =
      reason +
      (score > HEX_UNLOCK_AFTER
        ? ' Great run unlocking Hexagon!'
        : ` Reach score > ${HEX_UNLOCK_AFTER} to unlock Hexagon.`);
    finalScoreEl.textContent = score;
    finalBestEl.textContent = best;
    overlayScoreBox.classList.remove('hidden');
    startBtn.textContent = 'PLAY AGAIN';

    setTimeout(() => {
      if (state === 'gameover') {
        overlay.classList.remove('hidden');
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
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 40);
    sky.addColorStop(0, '#070a14');
    sky.addColorStop(1, '#151e38');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON_Y + 40);

    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, HORIZON_Y + 40, W, H - HORIZON_Y);

    const glow = ctx.createLinearGradient(0, HORIZON_Y - 12, 0, HORIZON_Y + 18);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0)');
    glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.25)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HORIZON_Y - 12, W, 30);

    // Track floor polygon
    const nearL = project(-TRACK_W / 2, 0, 1.4);
    const nearR = project(TRACK_W / 2, 0, 1.4);
    const farL = project(-TRACK_W / 2, 0, SPAWN_Z);
    const farR = project(TRACK_W / 2, 0, SPAWN_Z);

    const trackGrad = ctx.createLinearGradient(0, farL.y, 0, nearL.y);
    trackGrad.addColorStop(0, '#0e1426');
    trackGrad.addColorStop(1, '#1a233d');
    ctx.fillStyle = trackGrad;
    ctx.beginPath();
    ctx.moveTo(farL.x, farL.y);
    ctx.lineTo(farR.x, farR.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(nearL.x, nearL.y);
    ctx.closePath();
    ctx.fill();

    // Active player lane highlight strip
    if (state === 'playing') {
      const laneW = TRACK_W / LANE_COUNT;
      const lx1 = -TRACK_W / 2 + laneW * playerLane;
      const lx2 = lx1 + laneW;
      const f1 = project(lx1, 0, SPAWN_Z);
      const f2 = project(lx2, 0, SPAWN_Z);
      const n1 = project(lx1, 0, 1.5);
      const n2 = project(lx2, 0, 1.5);

      ctx.save();
      ctx.globalAlpha = 0.12;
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
    ctx.strokeStyle = 'rgba(100, 130, 200, 0.18)';
    ctx.lineWidth = 1.2;
    const gridSpacing = 2.4;
    const offset = trackScroll % gridSpacing;
    for (let z = 1.8 + (gridSpacing - offset); z < SPAWN_Z; z += gridSpacing) {
      const pL = project(-TRACK_W / 2, 0, z);
      const pR = project(TRACK_W / 2, 0, z);
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.stroke();
    }

    // Lane divider lines
    const laneW = TRACK_W / LANE_COUNT;
    for (let i = 0; i <= LANE_COUNT; i++) {
      const x = -TRACK_W / 2 + laneW * i;
      const pFar = project(x, 0, SPAWN_Z);
      const pNear = project(x, 0, 1.4);
      const isEdge = i === 0 || i === LANE_COUNT;
      ctx.strokeStyle = isEdge ? 'rgba(96, 165, 250, 0.55)' : 'rgba(120, 150, 220, 0.28)';
      ctx.lineWidth = isEdge ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(pFar.x, pFar.y);
      ctx.lineTo(pNear.x, pNear.y);
      ctx.stroke();
    }
  }

  function drawWall(wall) {
    const zFront = wall.z;
    const zBack = wall.z + WALL_DEPTH;
    if (zFront <= 0.6) return;

    let alpha = 1;
    if (zFront > SPAWN_Z - 4) {
      alpha = Math.max(0, (SPAWN_Z - zFront) / 4);
    } else if (zFront < PLAYER_Z - 0.3) {
      alpha = Math.max(0, (zFront - 0.7) / (PLAYER_Z - 1.0));
    }

    const fBL = project(-TRACK_W / 2, 0, zFront);
    const fBR = project(TRACK_W / 2, 0, zFront);
    const fTL = project(-TRACK_W / 2, WALL_H, zFront);
    const fTR = project(TRACK_W / 2, WALL_H, zFront);

    const bTL = project(-TRACK_W / 2, WALL_H, zBack);
    const bTR = project(TRACK_W / 2, WALL_H, zBack);

    const wallW = fBR.x - fBL.x;
    const wallH = fBL.y - fTL.y;
    const holeColor = SHAPES[wall.shape].color;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. 3D Top roof face (visible thanks to elevated camera)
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

    // Accent bar on top edge above the single hole so upcoming walls are super easy to read!
    const laneW = TRACK_W / LANE_COUNT;
    const hl1 = -TRACK_W / 2 + laneW * wall.lane;
    const hl2 = hl1 + laneW;
    const hbL = project(hl1, WALL_H, zBack);
    const hbR = project(hl2, WALL_H, zBack);
    const hfL = project(hl1, WALL_H, zFront);
    const hfR = project(hl2, WALL_H, zFront);

    ctx.fillStyle = holeColor;
    ctx.globalAlpha = alpha * 0.42;
    ctx.beginPath();
    ctx.moveTo(hbL.x, hbL.y);
    ctx.lineTo(hbR.x, hbR.y);
    ctx.lineTo(hfR.x, hfR.y);
    ctx.lineTo(hfL.x, hfL.y);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = alpha;

    ctx.strokeStyle = 'rgba(130, 165, 240, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bTL.x, bTL.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.lineTo(fTR.x, fTR.y);
    ctx.lineTo(fTL.x, fTL.y);
    ctx.closePath();
    ctx.stroke();

    // 2. Front wall face with ONLY ONE geometric cutout (evenodd)
    const holeCenterYWorld = WALL_H * 0.45;
    const holeCenter = project(laneCenterX(wall.lane), holeCenterYWorld, zFront);
    const holeRadiusPx = Math.min((wallW / LANE_COUNT) * 0.34, wallH * 0.35);

    ctx.beginPath();
    ctx.rect(fTL.x, fTL.y, wallW, wallH);
    traceShapePath(ctx, wall.shape, holeCenter.x, holeCenter.y, holeRadiusPx);

    const frontGrad = ctx.createLinearGradient(0, fTL.y, 0, fBL.y);
    frontGrad.addColorStop(0, '#222f52');
    frontGrad.addColorStop(1, '#141c33');
    ctx.fillStyle = frontGrad;
    ctx.fill('evenodd');

    // Outer rim of front face
    ctx.strokeStyle = wall.hit ? '#fb7185' : '#4a6099';
    ctx.lineWidth = Math.max(1.2, 2.2 * (PLAYER_Z / zFront));
    ctx.strokeRect(fTL.x, fTL.y, wallW, wallH);

    // 3. Glowing colored outline around the single shape hole
    ctx.beginPath();
    traceShapePath(ctx, wall.shape, holeCenter.x, holeCenter.y, holeRadiusPx);
    ctx.strokeStyle = holeColor;
    ctx.lineWidth = Math.max(1.8, Math.min(4.8, holeRadiusPx * 0.14));
    ctx.shadowColor = holeColor;
    ctx.shadowBlur = zFront < 14 ? 14 : 6;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  function drawPlayerObject() {
    if (state === 'idle') return;

    const info = SHAPES[playerShape];
    const hoverY = 0.34 + Math.sin(playerBounce) * 0.035;
    const pFloor = project(playerX, 0, PLAYER_Z);
    const pObj = project(playerX, hoverY, PLAYER_Z);
    const r = 30 * (1 + morphPulse * 0.18);

    ctx.save();

    // Soft cast shadow on track floor
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(pFloor.x, pFloor.y, r * 0.9, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3D depth extrusion silhouette
    ctx.beginPath();
    traceShapePath(ctx, playerShape, pObj.x, pObj.y + 6, r);
    ctx.fillStyle = 'rgba(10, 15, 28, 0.9)';
    ctx.fill();
    ctx.strokeStyle = info.color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Main glowing front body
    ctx.globalAlpha = 1;
    ctx.beginPath();
    traceShapePath(ctx, playerShape, pObj.x, pObj.y, r);
    ctx.fillStyle = 'rgba(17, 25, 45, 0.92)';
    ctx.fill();

    ctx.strokeStyle = info.color;
    ctx.lineWidth = 4.5;
    ctx.shadowColor = info.color;
    ctx.shadowBlur = 18 + morphPulse * 14;
    ctx.stroke();

    // Inner core accent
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
    for (const ft of floatTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 18px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 10;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  // Main update & render loop
  let lastTime = performance.now();

  function update(dt) {
    const worldSpeed = state === 'playing' ? getWorldSpeed() : 2.0;
    trackScroll += worldSpeed * dt;
    playerBounce += dt * 5.2;

    if (morphPulse > 0) morphPulse = Math.max(0, morphPulse - dt * 6);
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) unlockBanner.classList.add('hidden');
    }

    if (state === 'playing') {
      // Smoothly glide player X toward target lane center
      const targetX = laneCenterX(playerLane);
      const lerpFactor = 1 - Math.exp(-22 * dt);
      playerX += (targetX - playerX) * lerpFactor;

      // Move all walls forward
      for (const w of walls) {
        const prevZ = w.z;
        w.z -= worldSpeed * dt;

        if (!w.passed && prevZ >= PLAYER_Z && w.z <= PLAYER_Z) {
          w.passed = true;

          if (playerLane === w.lane && playerShape === w.shape) {
            score += 1;
            if (score > best) {
              best = score;
              localStorage.setItem(BEST_KEY, String(best));
            }
            sfxPass(score);

            const p = project(playerX, 0.35, PLAYER_Z);
            addParticles(p.x, p.y, SHAPES[playerShape].color, 18, 240);
            addFloatText('FIT!', SHAPES[playerShape].color, p.x, p.y - 36);

            if (score > HEX_UNLOCK_AFTER && !hexUnlocked) {
              unlockHexagon();
            }

            updateHUD();
          } else {
            w.hit = true;
            endGame(w);
            return;
          }
        }
      }

      // Despawn walls behind camera & spawn new ones at horizon
      walls = walls.filter((w) => w.z > 0.65);

      const farthestZ = walls.reduce((max, w) => Math.max(max, w.z), 0);
      if (farthestZ < SPAWN_Z - WALL_SPACING) {
        walls.push(createWall(farthestZ + WALL_SPACING));
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update float texts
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

    // 1. Walls ahead of player
    for (const w of sorted) {
      if (w.z > PLAYER_Z) drawWall(w);
    }

    // 2. Player steerable object
    drawPlayerObject();

    // 3. Walls that just passed in front of player
    for (const w of sorted) {
      if (w.z <= PLAYER_Z) drawWall(w);
    }

    drawParticles();
    drawFloatTexts();

    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Event listeners
  startBtn.addEventListener('click', startGame);

  muteBtn.addEventListener('click', () => {
    muted = !muted;
    muteBtn.textContent = muted ? '🔇' : '🔊';
  });

  // Steer buttons
  steerLeftBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (state !== 'playing') return;
    setPlayerLane(playerLane - 1);
  });

  steerRightBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (state !== 'playing') return;
    setPlayerLane(playerLane + 1);
  });

  // Direct lane click/tap on canvas
  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const targetLane = Math.min(LANE_COUNT - 1, Math.max(0, Math.floor(relX * LANE_COUNT)));
    setPlayerLane(targetLane);
  });

  // Shape morph buttons
  shapeButtons.forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state !== 'playing') return;
      setPlayerShape(btn.dataset.shape);
    });
  });

  // Keyboard controls
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;

    if (state !== 'playing' && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      startGame();
      return;
    }

    if (state !== 'playing') return;

    const key = e.key.toLowerCase();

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

    const shapeMap = {
      '1': 'circle',
      '2': 'triangle',
      '3': 'square',
      '4': 'hexagon',
    };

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

  updateHUD();
  requestAnimationFrame(loop);
})();
