(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // HUD & UI elements
  const scoreEl = document.getElementById('score-val');
  const speedEl = document.getElementById('speed-val');
  const bestEl = document.getElementById('best-val');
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
  const hexBtn = document.getElementById('hex-btn');
  const shapeButtons = Array.from(document.querySelectorAll('.shape-btn'));

  // Constants
  const W = canvas.width;
  const H = canvas.height;
  const CX = W / 2;
  const CY = H / 2;
  const HEX_UNLOCK_SCORE = 10;
  const BEST_KEY = 'oldbit_gap_click_best';

  const SHAPES = {
    circle: { label: 'CIRCLE', color: '#38bdf8', key: '1' },
    triangle: { label: 'TRIANGLE', color: '#fbbf24', key: '2' },
    square: { label: 'SQUARE', color: '#4ade80', key: '3' },
    hexagon: { label: 'HEXAGON', color: '#c084fc', key: '4' },
  };

  // Retro Web Audio synth (no external assets needed)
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

  function sfxPass(streak) {
    const base = 360 + Math.min(streak, 20) * 22;
    playTone(base, 0.09, 'triangle', 0.11, base * 1.35);
    playTone(base * 1.5, 0.11, 'sine', 0.07, base * 1.75, 0.045);
  }

  function sfxWrong() {
    playTone(170, 0.14, 'sawtooth', 0.09, 110);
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
  let tunnelOffset = 0;
  let shakeTime = 0;
  let shakeIntensity = 0;
  let wrongLockout = 0;
  let unlockBannerTimer = 0;
  let lastShape = null;

  // Active wall & passing walls
  let wall = null;
  let passingWalls = [];
  let particles = [];
  let floatTexts = [];

  // Player foreground morph indicator
  let playerShape = null;
  let playerFlash = 0;

  bestEl.textContent = best;

  function getAvailableShapes() {
    return hexUnlocked
      ? ['circle', 'triangle', 'square', 'hexagon']
      : ['circle', 'triangle', 'square'];
  }

  function getSpeedMultiplier() {
    // Smoothly ramps from 1.0x up to ~3.4x as score grows
    return 1 + Math.min(2.4, score * 0.065);
  }

  function getWallDuration() {
    // Starts at 2.35s, ramps down to 0.68s
    return Math.max(0.68, 2.35 / getSpeedMultiplier());
  }

  function spawnWall() {
    const pool = getAvailableShapes();
    // Slight preference to vary shape so it feels dynamic
    let next = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && next === lastShape && Math.random() < 0.65) {
      const others = pool.filter((s) => s !== lastShape);
      next = others[Math.floor(Math.random() * others.length)];
    }
    lastShape = next;

    wall = {
      shape: next,
      z: 0.06, // 0 = far horizon, 1 = player collision plane
      duration: getWallDuration(),
      elapsed: 0,
      cleared: false,
      color: SHAPES[next].color,
    };

    playerShape = null;
  }

  function addParticles(x, y, color, count = 18, speed = 220) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.8);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 3 + Math.random() * 4,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
      });
    }
  }

  function addFloatText(text, color, yOffset = -72) {
    floatTexts.push({
      text,
      color,
      x: CX,
      y: CY + yOffset,
      vy: -55,
      life: 0.65,
      maxLife: 0.65,
    });
  }

  function triggerShake(duration, intensity) {
    shakeTime = Math.max(shakeTime, duration);
    shakeIntensity = Math.max(shakeIntensity, intensity);
  }

  function updateHUD() {
    scoreEl.textContent = score;
    speedEl.textContent = `${getSpeedMultiplier().toFixed(1)}x`;
    bestEl.textContent = best;
  }

  function unlockHexagon() {
    if (hexUnlocked) return;
    hexUnlocked = true;
    hexBtn.classList.remove('locked');
    hexBtn.classList.add('just-unlocked');
    setTimeout(() => hexBtn.classList.remove('just-unlocked'), 750);

    unlockBanner.classList.remove('hidden');
    unlockBannerTimer = 2.4;
    sfxUnlock();
    addParticles(CX, CY, SHAPES.hexagon.color, 30, 300);
  }

  function startGame() {
    ensureAudio();
    state = 'playing';
    score = 0;
    hexUnlocked = false;
    lastShape = null;
    passingWalls = [];
    particles = [];
    floatTexts = [];
    wrongLockout = 0;
    shakeTime = 0;
    unlockBannerTimer = 0;
    unlockBanner.classList.add('hidden');
    hexBtn.classList.add('locked');

    overlay.classList.add('hidden');
    updateHUD();
    spawnWall();
  }

  function endGame(reason) {
    state = 'gameover';
    sfxCrash();
    triggerShake(0.35, 14);
    if (wall) {
      addParticles(CX, CY, '#fb7185', 34, 340);
    }

    if (score > best) {
      best = score;
      localStorage.setItem(BEST_KEY, String(best));
    }
    updateHUD();

    overlayKicker.textContent = reason || 'WALL IMPACT';
    overlayTitle.textContent = 'GAME OVER';
    overlayDesc.textContent =
      score >= HEX_UNLOCK_SCORE
        ? 'Nice run! You unlocked the Hexagon form.'
        : `Reach score ${HEX_UNLOCK_SCORE} to unlock the Hexagon form!`;
    finalScoreEl.textContent = score;
    finalBestEl.textContent = best;
    overlayScoreBox.classList.remove('hidden');
    startBtn.textContent = 'PLAY AGAIN';

    setTimeout(() => {
      if (state === 'gameover') {
        overlay.classList.remove('hidden');
      }
    }, 340);
  }

  function flashButton(shape, cls) {
    const btn = shapeButtons.find((b) => b.dataset.shape === shape);
    if (!btn) return;
    btn.classList.remove('correct-flash', 'wrong-flash');
    void btn.offsetWidth;
    btn.classList.add(cls);
    setTimeout(() => btn.classList.remove(cls), 240);
  }

  function handleShapeInput(shape) {
    if (state !== 'playing' || !wall) return;
    if (shape === 'hexagon' && !hexUnlocked) return;
    if (wrongLockout > 0) return;

    playerShape = shape;
    playerFlash = 0.22;

    if (shape === wall.shape) {
      // Matched! Zip through the wall!
      const fastReact = wall.z < 0.42;
      score += 1;
      if (score > best) {
        best = score;
        localStorage.setItem(BEST_KEY, String(best));
      }

      flashButton(shape, 'correct-flash');
      sfxPass(score);
      addParticles(CX, CY, wall.color, 20, 260);
      addFloatText(fastReact ? 'FAST FIT!' : 'FIT!', wall.color);

      // Push current wall into passingWalls so it whooshes past camera
      passingWalls.push({
        shape: wall.shape,
        z: wall.z,
        color: wall.color,
        alpha: 1,
      });

      if (score === HEX_UNLOCK_SCORE && !hexUnlocked) {
        unlockHexagon();
      }

      updateHUD();
      spawnWall();
    } else {
      // Wrong shape: brief stagger + warning (can still recover if wall hasn't hit)
      wrongLockout = 0.2;
      flashButton(shape, 'wrong-flash');
      sfxWrong();
      triggerShake(0.14, 6);
      addFloatText('WRONG!', '#fb7185', -62);
    }
  }

  // Geometry helpers
  function traceShapePath(c, shape, cx, cy, radius) {
    if (shape === 'circle') {
      c.moveTo(cx + radius, cy);
      c.arc(cx, cy, radius, 0, Math.PI * 2);
    } else if (shape === 'square') {
      const s = radius * 1.72;
      c.rect(cx - s / 2, cy - s / 2, s, s);
    } else if (shape === 'triangle') {
      const r = radius * 1.18;
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r + radius * 0.14;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    } else if (shape === 'hexagon') {
      const r = radius * 1.06;
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    }
  }

  function drawCorridor() {
    // Deep background gradient
    const bg = ctx.createRadialGradient(CX, CY, 16, CX, CY, W * 0.65);
    bg.addColorStop(0, '#12192e');
    bg.addColorStop(1, '#06080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Perspective corner lines
    ctx.strokeStyle = 'rgba(71, 95, 150, 0.28)';
    ctx.lineWidth = 1.5;
    const vanishW = W * 0.12;
    const vanishH = H * 0.12;

    const corners = [
      [0, 0, CX - vanishW / 2, CY - vanishH / 2],
      [W, 0, CX + vanishW / 2, CY - vanishH / 2],
      [0, H, CX - vanishW / 2, CY + vanishH / 2],
      [W, H, CX + vanishW / 2, CY + vanishH / 2],
    ];
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of corners) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();

    // Moving depth rings
    const ringCount = 7;
    for (let i = 0; i < ringCount; i++) {
      const t = ((i / ringCount) + tunnelOffset) % 1;
      const eased = t * t; // perspective acceleration
      const rw = vanishW + (W - vanishW) * eased;
      const rh = vanishH + (H - vanishH) * eased;
      ctx.strokeStyle = `rgba(82, 112, 180, ${0.06 + eased * 0.22})`;
      ctx.lineWidth = 1 + eased * 1.5;
      ctx.strokeRect(CX - rw / 2, CY - rh / 2, rw, rh);
    }
  }

  function drawWall(wObj, isPassing = false) {
    // Perspective scale from z (0..1.5)
    const scale = 0.14 + Math.pow(wObj.z, 1.55) * 0.88;
    const wallW = W * scale;
    const wallH = H * scale;
    const left = CX - wallW / 2;
    const top = CY - wallH / 2;
    const holeRadius = Math.min(wallW, wallH) * 0.26;

    ctx.save();
    if (isPassing) {
      ctx.globalAlpha = Math.max(0, wObj.alpha);
    }

    // Wall body with real cutout using evenodd fill rule
    ctx.beginPath();
    ctx.rect(left, top, wallW, wallH);
    traceShapePath(ctx, wObj.shape, CX, CY, holeRadius);

    const wallGrad = ctx.createLinearGradient(left, top, left, top + wallH);
    wallGrad.addColorStop(0, '#222d4a');
    wallGrad.addColorStop(1, '#141b30');
    ctx.fillStyle = wallGrad;
    ctx.fill('evenodd');

    // Outer wall rim
    ctx.strokeStyle = isPassing ? wObj.color : '#3f5282';
    ctx.lineWidth = Math.max(1.5, 3 * scale);
    ctx.strokeRect(left, top, wallW, wallH);

    // Glowing shape cutout outline
    ctx.beginPath();
    traceShapePath(ctx, wObj.shape, CX, CY, holeRadius);
    ctx.strokeStyle = wObj.color;
    ctx.lineWidth = Math.max(2, 5 * scale);
    ctx.shadowColor = wObj.color;
    ctx.shadowBlur = isPassing ? 24 : 14 * scale;
    ctx.stroke();

    // Danger tint when wall is very close and unmatched
    if (!isPassing && wObj.z > 0.72) {
      const danger = (wObj.z - 0.72) / 0.28;
      ctx.strokeStyle = `rgba(251, 113, 133, ${danger * 0.85})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(left, top, wallW, wallH);
    }

    ctx.restore();
  }

  function drawPlayerIndicator() {
    if (state !== 'playing') return;
    const radius = 34;

    ctx.save();
    if (playerShape) {
      const color = SHAPES[playerShape].color;
      ctx.beginPath();
      traceShapePath(ctx, playerShape, CX, CY, radius);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = color;
      ctx.shadowBlur = playerFlash > 0 ? 18 : 8;
      ctx.stroke();
    } else {
      // Subtle neutral crosshair dot at center
      ctx.beginPath();
      ctx.arc(CX, CY, 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(238, 242, 255, 0.35)';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawProgressBar() {
    if (state !== 'playing' || !wall) return;
    const barW = 220;
    const barH = 6;
    const x = CX - barW / 2;
    const y = H - 22;
    const pct = Math.min(1, Math.max(0, wall.z));

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(x, y, barW, barH);

    ctx.fillStyle = pct > 0.75 ? '#fb7185' : wall.color;
    ctx.fillRect(x, y, barW * pct, barH);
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

  // Main loop
  let lastTime = performance.now();

  function update(dt) {
    const speedFactor = state === 'playing' ? getSpeedMultiplier() : 0.45;
    tunnelOffset = (tunnelOffset + dt * 0.42 * speedFactor) % 1;

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
    }
    if (wrongLockout > 0) {
      wrongLockout = Math.max(0, wrongLockout - dt);
    }
    if (playerFlash > 0) {
      playerFlash = Math.max(0, playerFlash - dt);
    }
    if (unlockBannerTimer > 0) {
      unlockBannerTimer -= dt;
      if (unlockBannerTimer <= 0) {
        unlockBanner.classList.add('hidden');
      }
    }

    // Update active wall
    if (state === 'playing' && wall) {
      wall.elapsed += dt;
      wall.z = 0.06 + (wall.elapsed / wall.duration) * 0.94;
      if (wall.z >= 1) {
        wall.z = 1;
        endGame('TOO SLOW — WALL HIT!');
      }
    }

    // Update passing walls (whoosh past camera)
    for (let i = passingWalls.length - 1; i >= 0; i--) {
      const pw = passingWalls[i];
      pw.z += dt * 3.8;
      pw.alpha -= dt * 3.6;
      if (pw.alpha <= 0 || pw.z > 2.2) {
        passingWalls.splice(i, 1);
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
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

    drawCorridor();

    // Draw approaching wall first (further away)
    if (wall && state !== 'idle') {
      drawWall(wall, false);
    }

    // Draw walls currently flying past the camera on top
    for (const pw of passingWalls) {
      drawWall(pw, true);
    }

    drawPlayerIndicator();
    drawParticles();
    drawFloatTexts();
    drawProgressBar();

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

  shapeButtons.forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handleShapeInput(btn.dataset.shape);
    });
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (state !== 'playing' && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      startGame();
      return;
    }

    const map = {
      '1': 'circle',
      'a': 'circle',
      '2': 'triangle',
      's': 'triangle',
      '3': 'square',
      'd': 'square',
      '4': 'hexagon',
      'f': 'hexagon',
    };

    const shape = map[e.key.toLowerCase()];
    if (shape) {
      const btn = shapeButtons.find((b) => b.dataset.shape === shape);
      if (btn && !btn.classList.contains('locked')) {
        btn.classList.add('pressed');
        setTimeout(() => btn.classList.remove('pressed'), 110);
      }
      handleShapeInput(shape);
    }
  });

  requestAnimationFrame(loop);
})();
