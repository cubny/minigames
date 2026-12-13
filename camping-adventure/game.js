(() => {
  'use strict';

  // =========================================================================
  // Canvas & DOM Setup
  // =========================================================================
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent || '');

  const VIEW_W = 960;
  const VIEW_H = 540;
  let currentDpr = 1;
  let lastTime = performance.now();
  let accum = 0;
  const STEP = 1 / 60;
  let rafId = 0;
  let forceRender = true;
  let editorPaused = false;
  let editorActiveUntil = 0;
  let lastEditorRenderTime = 0;
  let loopInitialized = false;

  function resizeCanvas() {
    // 1.5x on Safari keeps Retina crispness while cutting pixel fill work ~44% vs 2x
    const dpr = isSafari ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 1.75);
    currentDpr = dpr;
    canvas.width = Math.round(VIEW_W * dpr);
    canvas.height = Math.round(VIEW_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (loopInitialized) requestRender();
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  const ui = {
    levelText: document.getElementById('level-text'),
    heartsDisplay: document.getElementById('hearts-display'),
    carrotsText: document.getElementById('carrots-text'),
    hudCarrots: document.getElementById('hud-carrots'),
    hudCarrotImg: document.getElementById('hud-carrot-img'),
    hudStarImg: document.getElementById('hud-star-img'),
    starsText: document.getElementById('stars-text'),
    btnMute: document.getElementById('btn-mute'),
    btnRestart: document.getElementById('btn-restart'),
    overlay: document.getElementById('overlay'),
    overlayBadge: document.getElementById('overlay-badge'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayDesc: document.getElementById('overlay-desc'),
    controlsLegend: document.getElementById('controls-legend'),
    overlayStats: document.getElementById('overlay-stats'),
    btnPrimary: document.getElementById('btn-primary'),
    btnSecondary: document.getElementById('btn-secondary'),
    btnTrails: document.getElementById('btn-trails'),
    overlayStory: document.getElementById('overlay-story'),
    trailsModal: document.getElementById('trails-modal'),
    trailsMapStage: document.getElementById('trails-map-stage'),
    trailsClose: document.getElementById('trails-close'),
    trailsSummary: document.getElementById('trails-summary'),
    mapInspChapter: document.getElementById('map-insp-chapter'),
    mapInspTitle: document.getElementById('map-insp-title'),
    mapInspSub: document.getElementById('map-insp-sub'),
    mapInspStars: document.getElementById('map-insp-stars'),
    mapInspPlay: document.getElementById('map-insp-play'),
    touchLeft: document.getElementById('touch-left'),
    touchRight: document.getElementById('touch-right'),
    touchJump: document.getElementById('touch-jump'),
    touchThrow: document.getElementById('touch-throw'),
  };

  // =========================================================================
  // Procedural Web Audio (Cozy Woodland Synth)
  // =========================================================================
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone(freq, dur, type = 'triangle', vol = 0.14, slideTo = null, delay = 0) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    jump() {
      this.tone(240, 0.13, 'triangle', 0.14, 490);
    }

    bounce() {
      this.tone(190, 0.18, 'sine', 0.18, 620);
      this.tone(320, 0.14, 'triangle', 0.1, 760, 0.04);
    }

    land() {
      this.tone(110, 0.07, 'sine', 0.08, 65);
    }

    carrot() {
      this.tone(587, 0.09, 'triangle', 0.13, 660);
      this.tone(880, 0.12, 'sine', 0.12, 960, 0.055);
    }

    star() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => this.tone(n, 0.16, 'triangle', 0.14, n * 1.02, i * 0.065));
    }

    checkpoint() {
      this.tone(440, 0.15, 'sine', 0.14);
      this.tone(554.37, 0.15, 'sine', 0.14, null, 0.08);
      this.tone(659.25, 0.25, 'triangle', 0.16, null, 0.16);
    }

    stomp() {
      this.tone(220, 0.09, 'square', 0.09, 110);
      this.tone(420, 0.12, 'triangle', 0.13, 620, 0.04);
    }

    throw() {
      this.tone(360, 0.09, 'triangle', 0.12, 190);
      this.tone(520, 0.07, 'sine', 0.08, 300, 0.02);
    }

    heart() {
      this.tone(523.25, 0.12, 'sine', 0.14);
      this.tone(659.25, 0.14, 'triangle', 0.15, null, 0.07);
      this.tone(783.99, 0.22, 'sine', 0.16, null, 0.14);
    }

    hurt() {
      this.tone(220, 0.18, 'sawtooth', 0.12, 95);
      this.tone(140, 0.22, 'triangle', 0.12, 70, 0.06);
    }

    victory() {
      const melody = [523.25, 659.25, 783.99, 659.25, 1046.5];
      const delays = [0, 0.1, 0.2, 0.31, 0.42];
      melody.forEach((f, i) => this.tone(f, i === 4 ? 0.45 : 0.14, 'triangle', 0.16, null, delays[i]));
    }

    place() {
      this.tone(420, 0.06, 'triangle', 0.1, 560);
    }

    erase() {
      this.tone(260, 0.07, 'sine', 0.09, 140);
    }

    uiClick() {
      this.tone(520, 0.045, 'triangle', 0.08, 620);
    }

    crumble() {
      this.tone(185, 0.12, 'sawtooth', 0.08, 95);
      this.tone(130, 0.14, 'triangle', 0.09, 65, 0.05);
    }

    bell() {
      this.tone(783.99, 0.22, 'sine', 0.15);
      this.tone(1174.66, 0.28, 'triangle', 0.13, null, 0.04);
      this.tone(1567.98, 0.35, 'sine', 0.1, null, 0.09);
    }

    boost() {
      this.tone(440, 0.11, 'sine', 0.14, 660);
      this.tone(659.25, 0.14, 'triangle', 0.14, 987.77, 0.045);
      this.tone(880, 0.18, 'sine', 0.11, 1318.5, 0.09);
    }

    clink() {
      this.tone(920, 0.08, 'square', 0.08, 1280);
      this.tone(680, 0.1, 'triangle', 0.1, 480, 0.03);
    }

    pinecone() {
      this.tone(410, 0.14, 'triangle', 0.09, 210);
    }

    story() {
      this.tone(523.25, 0.11, 'sine', 0.08);
      this.tone(659.25, 0.15, 'sine', 0.08, null, 0.07);
    }

    locked() {
      this.tone(180, 0.09, 'triangle', 0.1, 130);
      this.tone(140, 0.1, 'sine', 0.09, 105, 0.06);
    }
  }

  const sfx = new SoundFX();

  // =========================================================================
  // Spritesheet Asset (8 cols x 2 rows, 264x340 per cell)
  // =========================================================================
  function bakeSpritesheet(img, cols, rows, drawW, drawH, onReady) {
    // Pre-scale huge PNGs into a crisp 2x Retina immutable ImageBitmap (avoids Safari canvas-to-canvas flushes!)
    const scale = 2;
    const cw = Math.round(drawW * scale);
    const ch = Math.round(drawH * scale);
    const c = document.createElement('canvas');
    c.width = cw * cols;
    c.height = ch * rows;
    const cctx = c.getContext('2d');
    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = 'high';
    cctx.drawImage(img, 0, 0, c.width, c.height);
    if (typeof createImageBitmap === 'function') {
      createImageBitmap(c)
        .then((bitmap) => onReady({ source: bitmap, cellW: cw, cellH: ch }))
        .catch(() => onReady({ source: img, cellW: img.naturalWidth / cols, cellH: img.naturalHeight / rows }));
    } else {
      const bakedImg = new Image();
      bakedImg.onload = () => onReady({ source: bakedImg, cellW: cw, cellH: ch });
      bakedImg.src = c.toDataURL('image/png');
    }
  }

  const SPRITE = {
    img: new Image(),
    loaded: false,
    baked: null,
    cellW: 264,
    cellH: 340,
    cols: 8,
    rows: 2,
    drawW: 72,
    drawH: Math.round(72 * (340 / 264)), // 93px tall
  };
  SPRITE.img.onload = () => {
    SPRITE.loaded = true;
    requestRender();
    bakeSpritesheet(SPRITE.img, SPRITE.cols, SPRITE.rows, SPRITE.drawW, SPRITE.drawH, (res) => {
      SPRITE.baked = res;
      requestRender();
    });
  };
  SPRITE.img.src = './assets/camper-sheet.png';

  const THROW_SPRITE = {
    img: new Image(),
    loaded: false,
    baked: null,
    cellW: 308,
    cellH: 340,
    cols: 8,
    drawH: 101,
    drawW: Math.round(101 * (308 / 340)), // 91px wide, matching camper-sheet body scale
  };
  THROW_SPRITE.img.onload = () => {
    THROW_SPRITE.loaded = true;
    requestRender();
    bakeSpritesheet(THROW_SPRITE.img, THROW_SPRITE.cols, 1, THROW_SPRITE.drawW, THROW_SPRITE.drawH, (res) => {
      THROW_SPRITE.baked = res;
      requestRender();
    });
  };
  THROW_SPRITE.img.src = './assets/camper-throw.png';

  const IDLE_SPRITE = {
    img: new Image(),
    loaded: false,
    baked: null,
    cellW: 264,
    cellH: 340,
    cols: 4,
    drawW: 72,
    drawH: Math.round(72 * (340 / 264)), // Exact match with SPRITE (camper-sheet.png)
  };
  IDLE_SPRITE.img.onload = () => {
    IDLE_SPRITE.loaded = true;
    requestRender();
    bakeSpritesheet(IDLE_SPRITE.img, IDLE_SPRITE.cols, 1, IDLE_SPRITE.drawW, IDLE_SPRITE.drawH, (res) => {
      IDLE_SPRITE.baked = res;
      requestRender();
    });
  };
  IDLE_SPRITE.img.src = './assets/camper-idle.png';

  const IDLE_ACTIONS_SPRITE = {
    img: new Image(),
    loaded: false,
    baked: null,
    cellW: 304,
    cellH: 340,
    cols: 4,
    rows: 2,
    drawH: SPRITE.drawH, // 93px tall, exact match with SPRITE & IDLE_SPRITE
    drawW: Math.round(SPRITE.drawH * (304 / 340)), // 83px wide
  };
  IDLE_ACTIONS_SPRITE.img.onload = () => {
    IDLE_ACTIONS_SPRITE.loaded = true;
    requestRender();
    bakeSpritesheet(
      IDLE_ACTIONS_SPRITE.img,
      IDLE_ACTIONS_SPRITE.cols,
      IDLE_ACTIONS_SPRITE.rows,
      IDLE_ACTIONS_SPRITE.drawW,
      IDLE_ACTIONS_SPRITE.drawH,
      (res) => {
        IDLE_ACTIONS_SPRITE.baked = res;
        requestRender();
      }
    );
  };
  IDLE_ACTIONS_SPRITE.img.src = './assets/camper-idle-actions.png';

  const BRIDGE_SPRITE = {
    img: new Image(),
    loaded: false,
    bitmap: null,
    // Exact stitched seam fractions for 3-slice rendering (left cap | repeating middle | right cap)
    leftFrac: 0.118,
    rightFrac: 0.881,
  };
  BRIDGE_SPRITE.img.onload = () => {
    BRIDGE_SPRITE.loaded = true;
    requestRender();
    if (typeof createImageBitmap === 'function') {
      createImageBitmap(BRIDGE_SPRITE.img)
        .then((bm) => {
          BRIDGE_SPRITE.bitmap = bm;
          requestRender();
        })
        .catch(() => {});
    }
  };
  BRIDGE_SPRITE.img.src = './assets/bridge-sheet.png';

  const MUSHROOM_SPRITE = {
    img: new Image(),
    loaded: false,
    bitmap: null,
    cols: 6,
    cellW: 141,
    cellH: 230,
    drawW: 54,
    drawH: Math.round(54 * (230 / 141)), // 88px cell -> ~52x62px resting, ~86px stretched
  };
  MUSHROOM_SPRITE.img.onload = () => {
    MUSHROOM_SPRITE.loaded = true;
    requestRender();
    if (typeof createImageBitmap === 'function') {
      createImageBitmap(MUSHROOM_SPRITE.img)
        .then((bm) => {
          MUSHROOM_SPRITE.bitmap = bm;
          requestRender();
        })
        .catch(() => {});
    }
  };
  MUSHROOM_SPRITE.img.src = './assets/mushroom-sheet.png';

  const TENT_SPRITE = {
    img: new Image(),
    loaded: false,
    bitmap: null,
    drawW: 168,
    drawH: Math.round(168 * (280 / 380)), // 124px tall
  };
  TENT_SPRITE.img.onload = () => {
    TENT_SPRITE.loaded = true;
    requestRender();
    if (typeof createImageBitmap === 'function') {
      createImageBitmap(TENT_SPRITE.img)
        .then((bm) => {
          TENT_SPRITE.bitmap = bm;
          requestRender();
        })
        .catch(() => {});
    }
  };
  TENT_SPRITE.img.src = './assets/tent.png';

  const CAMPFIRE_SPRITE = {
    img: new Image(),
    loaded: false,
    bitmap: null,
    cols: 6,
    drawW: 50,
    drawH: Math.round(50 * (247 / 140)), // 88px tall
  };
  CAMPFIRE_SPRITE.img.onload = () => {
    CAMPFIRE_SPRITE.loaded = true;
    requestRender();
    if (typeof createImageBitmap === 'function') {
      createImageBitmap(CAMPFIRE_SPRITE.img)
        .then((bm) => {
          CAMPFIRE_SPRITE.bitmap = bm;
          requestRender();
        })
        .catch(() => {});
    }
  };
  CAMPFIRE_SPRITE.img.src = './assets/campfire-sheet.png';

  const SIGN_SPRITE = {
    img: new Image(),
    loaded: false,
    bitmap: null,
    drawW: 96,
    drawH: Math.round(96 * (159 / 240)), // 64px tall
  };
  SIGN_SPRITE.img.onload = () => {
    SIGN_SPRITE.loaded = true;
    requestRender();
    if (typeof createImageBitmap === 'function') {
      createImageBitmap(SIGN_SPRITE.img)
        .then((bm) => {
          SIGN_SPRITE.bitmap = bm;
          requestRender();
        })
        .catch(() => {});
    }
  };
  SIGN_SPRITE.img.src = './assets/signpost.png';

  const BRAMBLE_SPRITE = {
    img: new Image(),
    loaded: false,
    bitmap: null,
    drawH: 30,
  };
  BRAMBLE_SPRITE.img.onload = () => {
    BRAMBLE_SPRITE.loaded = true;
    requestRender();
    if (typeof createImageBitmap === 'function') {
      createImageBitmap(BRAMBLE_SPRITE.img)
        .then((bm) => {
          BRAMBLE_SPRITE.bitmap = bm;
          requestRender();
        })
        .catch(() => {});
    }
  };
  BRAMBLE_SPRITE.img.src = './assets/bramble.png';

  const LANTERN_SPRITE = {
    img: new Image(),
    loaded: false,
    bitmap: null,
    unlitBitmap: null,
    drawH: 78,
    drawW: Math.round(78 * (95 / 220)), // 34px wide
  };
  LANTERN_SPRITE.img.onload = () => {
    LANTERN_SPRITE.loaded = true;
    requestRender();
    if (typeof createImageBitmap === 'function') {
      createImageBitmap(LANTERN_SPRITE.img)
        .then((bm) => {
          LANTERN_SPRITE.bitmap = bm;
          requestRender();
        })
        .catch(() => {});
    }
    // Pre-bake a cooler, dimmer unlit variant so lighting a checkpoint feels super rewarding!
    bakeAtmosphericBackdrop(
      LANTERN_SPRITE.img,
      { filter: 'saturate(0.45) brightness(0.72)', washColor: '#3a4a58', washAlpha: 0.28, preserveAlpha: true },
      (bm) => {
        LANTERN_SPRITE.unlitBitmap = bm;
        requestRender();
      }
    );
  };
  LANTERN_SPRITE.img.src = './assets/lantern-post.png';

  const HEART_SPRITE = {
    img: new Image(),
    loaded: false,
    bitmap: null,
    drawW: 32,
    drawH: Math.round(32 * (84 / 96)), // 28px tall
  };
  HEART_SPRITE.img.onload = () => {
    HEART_SPRITE.loaded = true;
    requestRender();
    if (typeof createImageBitmap === 'function') {
      createImageBitmap(HEART_SPRITE.img)
        .then((bm) => {
          HEART_SPRITE.bitmap = bm;
          requestRender();
        })
        .catch(() => {});
    }
  };
  HEART_SPRITE.img.src = './assets/heart.png';

  function loadSimpleSprite(src, extra = {}) {
    const entry = { img: new Image(), loaded: false, bitmap: null, ...extra };
    entry.img.onload = () => {
      entry.loaded = true;
      requestRender();
      if (typeof createImageBitmap === 'function') {
        createImageBitmap(entry.img)
          .then((bm) => {
            entry.bitmap = bm;
            requestRender();
          })
          .catch(() => {});
      }
      if (extra.unlitTint) {
        bakeAtmosphericBackdrop(
          entry.img,
          extra.unlitTint,
          (bm) => {
            entry.unlitBitmap = bm;
            requestRender();
          }
        );
      }
    };
    entry.img.src = src;
    return entry;
  }

  const FROG_SPRITE = loadSimpleSprite('./assets/enemy-frog-sheet.png', {
    cols: 4,
    drawW: 54,
    drawH: Math.round(54 * (116 / 160)),
  });
  const OWL_SPRITE = loadSimpleSprite('./assets/enemy-owl-sheet.png', {
    cols: 4,
    drawW: 56,
    drawH: Math.round(56 * (143 / 160)),
  });
  const BEETLE_SPRITE = loadSimpleSprite('./assets/enemy-beetle-sheet.png', {
    cols: 4,
    drawW: 50,
    drawH: Math.round(50 * (148 / 160)),
  });
  const CRUMBLE_BRIDGE_SPRITE = loadSimpleSprite('./assets/crumble-bridge.png');
  const ROPE_BRIDGE_SPRITE = loadSimpleSprite('./assets/rope-bridge.png');
  const BELL_SWITCH_SPRITE = loadSimpleSprite('./assets/bell-switch.png', {
    drawH: 76,
    drawW: Math.round(76 * (144 / 200)),
    unlitBitmap: null,
    unlitTint: { filter: 'saturate(0.75) brightness(0.84)', washColor: '#3a4a58', washAlpha: 0.16, preserveAlpha: true },
  });
  const PINE_GATE_SPRITE = loadSimpleSprite('./assets/pine-gate.png');
  const BOOST_RING_SPRITE = loadSimpleSprite('./assets/boost-ring.png');
  const PINECONE_SPRITE = loadSimpleSprite('./assets/pinecone.png', {
    drawH: 40,
    drawW: Math.round(40 * (109 / 140)),
  });
  const THOUGHT_CLOUD_SPRITE = loadSimpleSprite('./assets/thought-cloud.png');
  const THOUGHT_DOT_LG_SPRITE = loadSimpleSprite('./assets/thought-dot-lg.png');
  const THOUGHT_DOT_SM_SPRITE = loadSimpleSprite('./assets/thought-dot-sm.png');

  const WATER_SPRITE = {
    img: new Image(),
    loaded: false,
    bitmap: null,
    sunsetBitmap: null,
    nightBitmap: null,
  };
  WATER_SPRITE.img.onload = () => {
    WATER_SPRITE.loaded = true;
    requestRender();
    if (typeof createImageBitmap === 'function') {
      createImageBitmap(WATER_SPRITE.img)
        .then((bm) => {
          WATER_SPRITE.bitmap = bm;
          requestRender();
        })
        .catch(() => {});
    }
    bakeAtmosphericBackdrop(
      WATER_SPRITE.img,
      { filter: 'saturate(0.92) brightness(0.95)', washColor: '#c97852', washAlpha: 0.24, preserveAlpha: true },
      (bm) => {
        WATER_SPRITE.sunsetBitmap = bm;
        requestRender();
      }
    );
    bakeAtmosphericBackdrop(
      WATER_SPRITE.img,
      { filter: 'saturate(0.76) brightness(0.68)', washColor: '#102442', washAlpha: 0.34, preserveAlpha: true },
      (bm) => {
        WATER_SPRITE.nightBitmap = bm;
        requestRender();
      }
    );
  };
  WATER_SPRITE.img.src = './assets/water-stream.png';

  function loadGroundLayer(src) {
    const entry = { img: new Image(), loaded: false, bitmap: null, nightBitmap: null };
    entry.img.onload = () => {
      entry.loaded = true;
      requestRender();
      if (typeof createImageBitmap === 'function') {
        createImageBitmap(entry.img)
          .then((bm) => {
            entry.bitmap = bm;
            requestRender();
          })
          .catch(() => {});
      }
      // Subtle moonlit tint baked once for Starlight Night theme
      bakeAtmosphericBackdrop(
        entry.img,
        { filter: 'saturate(0.72) brightness(0.76)', washColor: '#16294a', washAlpha: 0.24, preserveAlpha: true },
        (bm) => {
          entry.nightBitmap = bm;
          requestRender();
        }
      );
    };
    entry.img.src = src;
    return entry;
  }

  const GROUND_SPRITE = loadGroundLayer('./assets/ground.png');

  function bakeAtmosphericBackdrop(img, opts, onReady) {
    // Bake gentle depth-of-field blur, desaturation & atmospheric mist ONCE into an immutable ImageBitmap
    // so foreground gameplay sprites pop cleanly with zero per-frame Safari cost!
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const cctx = c.getContext('2d');
    if ('filter' in cctx && opts.filter) {
      cctx.filter = opts.filter;
    }
    cctx.drawImage(img, 0, 0, w, h);
    if ('filter' in cctx) cctx.filter = 'none';

    if (opts.washColor && opts.washAlpha > 0) {
      cctx.globalCompositeOperation = opts.preserveAlpha ? 'source-atop' : 'source-over';
      cctx.globalAlpha = opts.washAlpha;
      cctx.fillStyle = opts.washColor;
      cctx.fillRect(0, 0, w, h);
      cctx.globalAlpha = 1;
      cctx.globalCompositeOperation = 'source-over';
    }

    if (typeof createImageBitmap === 'function') {
      createImageBitmap(c)
        .then((bm) => onReady(bm))
        .catch(() => onReady(img));
    } else {
      const out = new Image();
      out.onload = () => onReady(out);
      out.src = c.toDataURL(opts.preserveAlpha ? 'image/png' : 'image/jpeg', 0.88);
    }
  }

  function loadBgBitmap(src, opts) {
    const entry = { img: new Image(), loaded: false, bitmap: null };
    entry.img.onload = () => {
      entry.loaded = true;
      requestRender();
      bakeAtmosphericBackdrop(entry.img, opts, (bm) => {
        entry.bitmap = bm;
        requestRender();
      });
    };
    entry.img.src = src;
    return entry;
  }

  const BG_BACKDROPS = {
    morning: loadBgBitmap('./assets/bg-morning.jpg', {
      filter: 'blur(1.2px) saturate(0.75)',
      washColor: '#cfe6f2',
      washAlpha: 0.24,
      preserveAlpha: false,
    }),
    sunset: loadBgBitmap('./assets/bg-sunset.jpg', {
      filter: 'blur(1.2px) saturate(0.78)',
      washColor: '#f2c8a8',
      washAlpha: 0.22,
      preserveAlpha: false,
    }),
    night: loadBgBitmap('./assets/bg-night.jpg', {
      filter: 'blur(1.2px) saturate(0.75)',
      washColor: '#13223b',
      washAlpha: 0.28,
      preserveAlpha: false,
    }),
  };

  // Per-theme atmospheric pine forest layers (baked once on load so foreground objects pop!)
  const BG_PINES_RAW = { img: new Image(), loaded: false, variants: {} };
  BG_PINES_RAW.img.onload = () => {
    BG_PINES_RAW.loaded = true;
    requestRender();
    const pineConfigs = {
      morning: { filter: 'blur(1.8px) saturate(0.55) brightness(1.06)', washColor: '#b9d8e4', washAlpha: 0.42, preserveAlpha: true },
      sunset: { filter: 'blur(1.8px) saturate(0.58) brightness(0.96)', washColor: '#d9a48a', washAlpha: 0.42, preserveAlpha: true },
      night: { filter: 'blur(1.8px) saturate(0.45) brightness(0.68)', washColor: '#142642', washAlpha: 0.52, preserveAlpha: true },
    };
    for (const key of Object.keys(pineConfigs)) {
      bakeAtmosphericBackdrop(BG_PINES_RAW.img, pineConfigs[key], (bm) => {
        BG_PINES_RAW.variants[key] = bm;
        requestRender();
      });
    }
  };
  BG_PINES_RAW.img.src = './assets/bg-pines.png';

  // =========================================================================
  // Custom Object Types & Spritesheet Cache / Renderer
  // =========================================================================
  const CUSTOM_TYPE_META = {
    enemy: {
      label: 'Enemy',
      icon: '👾',
      desc: 'Patrols, hops, or hovers. Hurts the camper on touch; can be stomped or hit by carrots.',
      defaultColor: '#d95d4a',
      defaultW: 52,
      defaultH: 52,
      defaults: {
        movement: 'patrol', // patrol | hop | hover
        patrolRange: 140,
        speed: 78,
        hopPower: 380,
        hopInterval: 1.8,
        hp: 1,
        stompable: true,
        carrotDefeatable: true,
      },
    },
    collectible: {
      label: 'Collectible',
      icon: '💎',
      desc: 'Floating pickup that awards carrots, golden stars, or restores a heart.',
      defaultColor: '#f2b84b',
      defaultW: 40,
      defaultH: 40,
      defaults: {
        effect: 'carrot', // carrot | star | heart
        amount: 3,
        bobAmp: 6,
        bobSpeed: 3.4,
        glow: true,
        glowColor: '#ffe270',
      },
    },
    bouncer: {
      label: 'Bouncer',
      icon: '🍄',
      desc: 'Launches the camper sky-high when jumped on from above.',
      defaultColor: '#e05a47',
      defaultW: 56,
      defaultH: 44,
      defaults: {
        power: 720,
      },
    },
    hazard: {
      label: 'Hazard',
      icon: '🔥',
      desc: 'Damages the camper on contact. Can stay fixed or move along a path.',
      defaultColor: '#c9413b',
      defaultW: 52,
      defaultH: 44,
      defaults: {
        moving: false,
        dx: 0,
        dy: -80,
        speed: 1.5,
      },
    },
    platform: {
      label: 'Platform',
      icon: '🪵',
      desc: 'Solid or one-way ledge that can optionally glide horizontally or vertically.',
      defaultColor: '#7c5636',
      defaultW: 120,
      defaultH: 32,
      defaults: {
        oneWay: true,
        moving: false,
        dx: 160,
        dy: 0,
        speed: 1.4,
      },
    },
    decoration: {
      label: 'Decoration',
      icon: '🌲',
      desc: 'Non-colliding prop, NPC, or signpost with optional floating text and warm glow.',
      defaultColor: '#5c9466',
      defaultW: 64,
      defaultH: 64,
      defaults: {
        layer: 'back', // back | front
        text: '',
        glow: false,
        glowColor: '#ffd873',
      },
    },
  };

  const customImageCache = new Map();
  const customMipCache = new Map();

  function stepDownscaleToCanvas(img, targetW, targetH) {
    let cur = img;
    let cw = img.naturalWidth || img.width;
    let ch = img.naturalHeight || img.height;
    // Progressive 0.5x halving eliminates Safari/Canvas 2D mipmap aliasing & jaggedness
    while (cw * 0.5 >= targetW * 1.15 && ch * 0.5 >= targetH * 1.15) {
      const nw = Math.max(targetW, Math.round(cw * 0.5));
      const nh = Math.max(targetH, Math.round(ch * 0.5));
      const step = document.createElement('canvas');
      step.width = nw;
      step.height = nh;
      const sctx = step.getContext('2d');
      sctx.imageSmoothingEnabled = true;
      sctx.imageSmoothingQuality = 'high';
      sctx.drawImage(cur, 0, 0, cw, ch, 0, 0, nw, nh);
      cur = step;
      cw = nw;
      ch = nh;
    }
    const out = document.createElement('canvas');
    out.width = targetW;
    out.height = targetH;
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(cur, 0, 0, cw, ch, 0, 0, targetW, targetH);
    return out;
  }

  function getCustomMipSource(imgEntry, src, cols, rows, drawW, drawH) {
    const natW = imgEntry.img.naturalWidth;
    const natH = imgEntry.img.naturalHeight;
    const srcCellW = natW / cols;
    const srcCellH = natH / rows;
    // Only bake a mipmap if source cell is significantly larger than 2x drawn size
    if (srcCellW <= drawW * 2.4 && srcCellH <= drawH * 2.4) {
      return { source: imgEntry.img, cellW: srcCellW, cellH: srcCellH };
    }
    // Quantize target cell size to multiples of 8px so slightly different scales share one crisp 2x mip
    const tCellW = Math.min(Math.round(srcCellW), Math.max(16, Math.ceil((drawW * 2) / 8) * 8));
    const tCellH = Math.min(Math.round(srcCellH), Math.max(16, Math.ceil((drawH * 2) / 8) * 8));
    const key = `${src.length}:${src.slice(-32)}|${cols}x${rows}|${tCellW}x${tCellH}`;
    let mip = customMipCache.get(key);
    if (!mip) {
      mip = { source: imgEntry.img, cellW: srcCellW, cellH: srcCellH, ready: false };
      customMipCache.set(key, mip);
      const baked = stepDownscaleToCanvas(imgEntry.img, tCellW * cols, tCellH * rows);
      if (typeof createImageBitmap === 'function') {
        createImageBitmap(baked)
          .then((bm) => {
            mip.source = bm;
            mip.cellW = tCellW;
            mip.cellH = tCellH;
            mip.ready = true;
            requestRender();
          })
          .catch(() => {});
      } else {
        const im = new Image();
        im.onload = () => {
          mip.source = im;
          mip.cellW = tCellW;
          mip.cellH = tCellH;
          mip.ready = true;
          requestRender();
        };
        im.src = baked.toDataURL('image/png');
      }
    }
    return mip;
  }

  function getCustomImage(src) {
    if (!src) return null;
    let entry = customImageCache.get(src);
    if (!entry) {
      const img = new Image();
      entry = { img, loaded: false, error: false };
      img.onload = () => {
        entry.loaded = true;
        requestRender();
      };
      img.onerror = () => {
        entry.error = true;
      };
      img.src = src;
      customImageCache.set(src, entry);
    }
    return entry;
  }

  function computeCustomSpriteFrame(sp, timeSec, useAction = false, actionProgress = null) {
    const cols = Math.max(1, Math.floor(Number(sp.cols) || 1));
    const rows = Math.max(1, Math.floor(Number(sp.rows) || 1));
    const fps = Math.max(0.5, Number(sp.fps) || 8);
    const loopMode = sp.loopMode || 'loop';
    const frameLimit = Math.max(0, Math.floor(Number(sp.frameCount) || 0));

    if (useAction && rows > 1 && sp.actionRow !== undefined && sp.actionRow !== sp.idleRow) {
      const row = Math.max(0, Math.min(rows - 1, Math.floor(Number(sp.actionRow) || 0)));
      const total = frameLimit > 0 ? Math.min(cols, frameLimit) : cols;
      let col = 0;
      if (actionProgress !== null && actionProgress !== undefined) {
        col = Math.min(total - 1, Math.max(0, Math.floor(actionProgress * total)));
      } else {
        col = Math.floor(Math.max(0, timeSec) * fps) % total;
      }
      return { col, row, cols, rows, total };
    }

    if (loopMode === 'all_rows') {
      const maxTotal = cols * rows;
      const total = frameLimit > 0 ? Math.min(maxTotal, frameLimit) : maxTotal;
      const idx = Math.floor(Math.max(0, timeSec) * fps) % total;
      return { col: idx % cols, row: Math.floor(idx / cols), cols, rows, total };
    }

    const row = Math.max(0, Math.min(rows - 1, Math.floor(Number(sp.idleRow) || 0)));
    const total = frameLimit > 0 ? Math.min(cols, frameLimit) : cols;
    let col = 0;
    if (loopMode === 'pingpong' && total > 1) {
      const cycle = (total - 1) * 2;
      const step = Math.floor(Math.max(0, timeSec) * fps) % cycle;
      col = step < total ? step : cycle - step;
    } else {
      col = Math.floor(Math.max(0, timeSec) * fps) % total;
    }
    return { col, row, cols, rows, total };
  }

  function drawCustomSprite(targetCtx, typeDef, opts = {}) {
    const sp = (typeDef && typeDef.sprite) || {};
    const drawW = opts.w || sp.drawW || 48;
    const drawH = opts.h || sp.drawH || 48;
    const x = opts.x || 0;
    const y = opts.y || 0;
    const facing = opts.facing !== undefined ? opts.facing : 1;
    const defaultFacing = sp.defaultFacing === -1 ? -1 : 1;
    const flipX = facing * defaultFacing < 0 ? -1 : 1;
    const squashX = opts.squashX !== undefined ? opts.squashX : 1;
    const squashY = opts.squashY !== undefined ? opts.squashY : 1;
    const alpha = opts.alpha !== undefined ? opts.alpha : 1;
    const timeSec = opts.time !== undefined ? opts.time : state.time;
    const anchor = opts.anchor || 'bottom'; // 'bottom' | 'center'

    targetCtx.save();
    targetCtx.globalAlpha *= alpha;
    if (anchor === 'center') {
      targetCtx.translate(x + drawW / 2, y + drawH / 2);
      targetCtx.scale(flipX * squashX, squashY);
    } else {
      targetCtx.translate(x + drawW / 2, y + drawH);
      targetCtx.scale(flipX * squashX, squashY);
    }

    const imgEntry = sp.src ? getCustomImage(sp.src) : null;
    const dx = -drawW / 2;
    const dy = anchor === 'center' ? -drawH / 2 : -drawH;

    if (imgEntry && imgEntry.loaded && imgEntry.img.naturalWidth > 0) {
      if (sp.mode === 'spritesheet') {
        const fr = computeCustomSpriteFrame(sp, timeSec, !!opts.useAction, opts.actionProgress);
        const mip = getCustomMipSource(imgEntry, sp.src, fr.cols, fr.rows, drawW, drawH);
        targetCtx.drawImage(
          mip.source,
          fr.col * mip.cellW,
          fr.row * mip.cellH,
          mip.cellW,
          mip.cellH,
          Math.round(dx),
          Math.round(dy),
          drawW,
          drawH
        );
      } else {
        const mip = getCustomMipSource(imgEntry, sp.src, 1, 1, drawW, drawH);
        targetCtx.drawImage(mip.source, Math.round(dx), Math.round(dy), drawW, drawH);
      }
    } else {
      // Cozy styled fallback shape when no image is set yet
      const meta = CUSTOM_TYPE_META[(typeDef && typeDef.kind) || 'decoration'] || CUSTOM_TYPE_META.decoration;
      targetCtx.fillStyle = sp.tint || meta.defaultColor;
      roundRect(targetCtx, dx + 2, dy + 2, drawW - 4, drawH - 4, Math.min(12, Math.min(drawW, drawH) * 0.28));
      targetCtx.fill();
      targetCtx.strokeStyle = 'rgba(20, 28, 22, 0.72)';
      targetCtx.lineWidth = 2;
      targetCtx.stroke();

      targetCtx.fillStyle = '#fff8ea';
      targetCtx.font = `bold ${Math.max(14, Math.round(Math.min(drawW, drawH) * 0.48))}px "Trebuchet MS", sans-serif`;
      targetCtx.textAlign = 'center';
      targetCtx.textBaseline = 'middle';
      targetCtx.fillText(sp.icon || meta.icon, 0, anchor === 'center' ? 1 : -drawH / 2 + 1);
    }

    targetCtx.restore();
  }

  // =========================================================================
  // Level Definitions (13 Cozy Camping Trails — synced with data/campaign.json)
  // =========================================================================
  const LEVELS = [
    {
      "name": "Pine Trailhead",
      "subtitle": "Golden Morning Hike",
      "theme": "morning",
      "width": 3150,
      "spawn": {
        "x": 100,
        "y": 340
      },
      "goal": {
        "x": 2940,
        "y": 420
      },
      "signs": [
        {
          "x": 220,
          "y": 420,
          "text": "CAMP ->"
        },
        {
          "x": 1120,
          "y": 420,
          "text": "BOUNCE!"
        },
        {
          "x": 1850,
          "y": 420,
          "text": "LANTERN"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 420,
          "w": 540,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 615,
          "y": 390,
          "w": 145,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 830,
          "y": 420,
          "w": 460,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 1320,
          "y": 275,
          "w": 260,
          "h": 36,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 1340,
          "y": 420,
          "w": 320,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 1740,
          "y": 420,
          "w": 480,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 2285,
          "y": 355,
          "w": 150,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 2495,
          "y": 295,
          "w": 150,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 2700,
          "y": 420,
          "w": 450,
          "h": 160,
          "style": "ground"
        }
      ],
      "movingPlatforms": [],
      "mushrooms": [
        {
          "x": 1215,
          "y": 420,
          "power": 710
        },
        {
          "x": 2150,
          "y": 420,
          "power": 650
        }
      ],
      "hazards": [
        {
          "x": 1000,
          "y": 420,
          "w": 66
        },
        {
          "x": 2010,
          "y": 420,
          "w": 66
        }
      ],
      "checkpoints": [
        {
          "x": 1825,
          "y": 420
        }
      ],
      "enemies": [
        {
          "x": 1440,
          "y": 420,
          "minX": 1365,
          "maxX": 1615,
          "speed": 68
        },
        {
          "x": 2780,
          "y": 420,
          "minX": 2720,
          "maxX": 2865,
          "speed": 62
        }
      ],
      "carrots": [
        {
          "x": 310,
          "y": 375
        },
        {
          "x": 365,
          "y": 375
        },
        {
          "x": 420,
          "y": 375
        },
        {
          "x": 685,
          "y": 340
        },
        {
          "x": 920,
          "y": 375
        },
        {
          "x": 1033,
          "y": 335
        },
        {
          "x": 1410,
          "y": 230
        },
        {
          "x": 1485,
          "y": 230
        },
        {
          "x": 1510,
          "y": 375
        },
        {
          "x": 1920,
          "y": 375
        },
        {
          "x": 2355,
          "y": 305
        },
        {
          "x": 2565,
          "y": 245
        },
        {
          "x": 2790,
          "y": 375
        }
      ],
      "stars": [
        {
          "x": 685,
          "y": 270
        },
        {
          "x": 1450,
          "y": 175
        },
        {
          "x": 2565,
          "y": 185
        }
      ],
      "hearts": [
        {
          "x": 1965,
          "y": 365
        }
      ],
      "customObjects": [],
      "chapter": "Chapter 1: The Valley Trail",
      "storyIntro": "“What a sunny morning! Time to start my hike to Aurora Peak.” — Pip",
      "storyOutro": "“Camp one done! The trail goes up into the sunset woods next.” — Pip",
      "storyBeats": [
        {
          "x": 140,
          "text": "Time to hike! Let’s follow the lanterns!"
        },
        {
          "x": 1120,
          "text": "Ooh, a bouncy red mushroom!"
        },
        {
          "x": 1830,
          "text": "A lantern! Now my spot is saved."
        }
      ]
    },
    {
      "name": "Whispering Woods",
      "subtitle": "Sunset Ridge Crossing",
      "theme": "sunset",
      "width": 3650,
      "spawn": {
        "x": 90,
        "y": 340
      },
      "goal": {
        "x": 3440,
        "y": 380
      },
      "signs": [
        {
          "x": 210,
          "y": 420,
          "text": "SUNSET TRAIL"
        },
        {
          "x": 1480,
          "y": 390,
          "text": "LOG LIFT ->"
        },
        {
          "x": 2490,
          "y": 390,
          "text": "ALMOST THERE"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 420,
          "w": 420,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 495,
          "y": 370,
          "w": 140,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 705,
          "y": 315,
          "w": 160,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 940,
          "y": 390,
          "w": 390,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 1020,
          "y": 220,
          "w": 220,
          "h": 26,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 1410,
          "y": 390,
          "w": 240,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 2110,
          "y": 390,
          "w": 440,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 2630,
          "y": 350,
          "w": 130,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 2835,
          "y": 260,
          "w": 160,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 3060,
          "y": 330,
          "w": 140,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 3260,
          "y": 380,
          "w": 390,
          "h": 200,
          "style": "ground"
        }
      ],
      "movingPlatforms": [
        {
          "x": 1710,
          "y": 360,
          "w": 140,
          "h": 24,
          "dx": 220,
          "dy": 0,
          "speed": 1.35
        }
      ],
      "mushrooms": [
        {
          "x": 985,
          "y": 390,
          "power": 730
        },
        {
          "x": 2695,
          "y": 350,
          "power": 680
        }
      ],
      "hazards": [
        {
          "x": 1120,
          "y": 390,
          "w": 72
        },
        {
          "x": 2300,
          "y": 390,
          "w": 72
        }
      ],
      "checkpoints": [
        {
          "x": 1490,
          "y": 390
        },
        {
          "x": 2180,
          "y": 390
        }
      ],
      "enemies": [
        {
          "x": 1230,
          "y": 390,
          "minX": 1200,
          "maxX": 1305,
          "speed": 65
        },
        {
          "x": 2420,
          "y": 390,
          "minX": 2385,
          "maxX": 2525,
          "speed": 82
        },
        {
          "x": 2900,
          "y": 260,
          "minX": 2845,
          "maxX": 2980,
          "speed": 62
        }
      ],
      "carrots": [
        {
          "x": 280,
          "y": 375
        },
        {
          "x": 335,
          "y": 375
        },
        {
          "x": 560,
          "y": 325
        },
        {
          "x": 785,
          "y": 270
        },
        {
          "x": 1080,
          "y": 175
        },
        {
          "x": 1140,
          "y": 175
        },
        {
          "x": 1200,
          "y": 175
        },
        {
          "x": 1790,
          "y": 305
        },
        {
          "x": 1860,
          "y": 305
        },
        {
          "x": 1930,
          "y": 305
        },
        {
          "x": 2240,
          "y": 345
        },
        {
          "x": 2440,
          "y": 345
        },
        {
          "x": 2915,
          "y": 210
        },
        {
          "x": 3130,
          "y": 285
        }
      ],
      "stars": [
        {
          "x": 1130,
          "y": 125
        },
        {
          "x": 1890,
          "y": 235
        },
        {
          "x": 2915,
          "y": 145
        }
      ],
      "hearts": [
        {
          "x": 1215,
          "y": 170
        },
        {
          "x": 2350,
          "y": 315
        }
      ],
      "chapter": "Chapter 1: The Valley Trail",
      "storyIntro": "“The sky is turning orange. These woods look so cozy!” — Pip",
      "storyOutro": "“The stars are coming out! Next stop: Starlight Summit.” — Pip",
      "storyBeats": [
        {
          "x": 160,
          "text": "Sunset already! Better keep moving."
        },
        {
          "x": 1460,
          "text": "A moving log lift! Let’s hop on."
        },
        {
          "x": 2480,
          "text": "Almost at the next camp!"
        }
      ]
    },
    {
      "name": "Starlight Summit",
      "subtitle": "Basecamp Under the Stars",
      "theme": "night",
      "width": 4050,
      "spawn": {
        "x": 90,
        "y": 350
      },
      "goal": {
        "x": 3820,
        "y": 360
      },
      "signs": [
        {
          "x": 210,
          "y": 430,
          "text": "SUMMIT ->"
        },
        {
          "x": 1960,
          "y": 390,
          "text": "FINAL PUSH!"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 430,
          "w": 380,
          "h": 150,
          "style": "ground"
        },
        {
          "x": 465,
          "y": 385,
          "w": 140,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 690,
          "y": 330,
          "w": 140,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 910,
          "y": 390,
          "w": 360,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 1530,
          "y": 265,
          "w": 240,
          "h": 28,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 1850,
          "y": 390,
          "w": 420,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 2360,
          "y": 410,
          "w": 160,
          "h": 170,
          "style": "ground"
        },
        {
          "x": 2610,
          "y": 255,
          "w": 175,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 2875,
          "y": 355,
          "w": 220,
          "h": 225,
          "style": "ground"
        },
        {
          "x": 3560,
          "y": 360,
          "w": 490,
          "h": 220,
          "style": "ground"
        }
      ],
      "movingPlatforms": [
        {
          "x": 1330,
          "y": 375,
          "w": 130,
          "h": 24,
          "dx": 0,
          "dy": -135,
          "speed": 1.5
        },
        {
          "x": 3175,
          "y": 350,
          "w": 145,
          "h": 24,
          "dx": 215,
          "dy": -20,
          "speed": 1.45
        }
      ],
      "mushrooms": [
        {
          "x": 2440,
          "y": 410,
          "power": 750
        },
        {
          "x": 3030,
          "y": 355,
          "power": 650
        }
      ],
      "hazards": [
        {
          "x": 1030,
          "y": 390,
          "w": 72
        },
        {
          "x": 2050,
          "y": 390,
          "w": 72
        },
        {
          "x": 2925,
          "y": 355,
          "w": 66
        }
      ],
      "checkpoints": [
        {
          "x": 955,
          "y": 390
        },
        {
          "x": 1915,
          "y": 390
        }
      ],
      "enemies": [
        {
          "x": 1160,
          "y": 390,
          "minX": 1115,
          "maxX": 1250,
          "speed": 84
        },
        {
          "x": 1610,
          "y": 265,
          "minX": 1545,
          "maxX": 1745,
          "speed": 72
        },
        {
          "x": 2190,
          "y": 390,
          "minX": 2135,
          "maxX": 2250,
          "speed": 86
        },
        {
          "x": 3640,
          "y": 360,
          "minX": 3585,
          "maxX": 3725,
          "speed": 78
        }
      ],
      "carrots": [
        {
          "x": 270,
          "y": 385
        },
        {
          "x": 535,
          "y": 340
        },
        {
          "x": 760,
          "y": 285
        },
        {
          "x": 1140,
          "y": 345
        },
        {
          "x": 1395,
          "y": 245
        },
        {
          "x": 1645,
          "y": 220
        },
        {
          "x": 2010,
          "y": 345
        },
        {
          "x": 2170,
          "y": 345
        },
        {
          "x": 2665,
          "y": 210
        },
        {
          "x": 2725,
          "y": 210
        },
        {
          "x": 3290,
          "y": 285
        },
        {
          "x": 3360,
          "y": 275
        },
        {
          "x": 3430,
          "y": 265
        },
        {
          "x": 3660,
          "y": 315
        }
      ],
      "stars": [
        {
          "x": 760,
          "y": 210
        },
        {
          "x": 1650,
          "y": 155
        },
        {
          "x": 2695,
          "y": 140
        }
      ],
      "hearts": [
        {
          "x": 1585,
          "y": 215
        },
        {
          "x": 2985,
          "y": 295
        }
      ],
      "chapter": "Chapter 1: The Valley Trail",
      "storyIntro": "“It’s night time! Good thing the fireflies are glowing.” — Pip",
      "storyOutro": "“I can see Timber Gorge from here! I’ll cross it in the morning.” — Pip",
      "storyBeats": [
        {
          "x": 150,
          "text": "Whoa, so many bright stars tonight!"
        },
        {
          "x": 1930,
          "text": "Almost at the top of this hill!"
        }
      ]
    },
    {
      "name": "Rickety Ravine",
      "subtitle": "Crumbling Timber Crossings",
      "chapter": "Chapter 2: The Timber Gorge",
      "theme": "morning",
      "width": 3650,
      "spawn": {
        "x": 90,
        "y": 340
      },
      "goal": {
        "x": 3440,
        "y": 390
      },
      "storyIntro": "“Morning again! Those old wooden bridges look a bit shaky.” — Pip",
      "storyOutro": "“Phew, I made it across! I can feel a warm breeze up ahead.” — Pip",
      "storyBeats": [
        {
          "x": 150,
          "text": "That bridge looks shaky! Better run fast!"
        },
        {
          "x": 1560,
          "text": "Whoa, the broken planks grow back!"
        }
      ],
      "signs": [
        {
          "x": 210,
          "y": 420,
          "text": "KEEP MOVING!"
        },
        {
          "x": 1620,
          "y": 400,
          "text": "CRUMBLE RUN"
        },
        {
          "x": 2680,
          "y": 390,
          "text": "CAMP AHEAD"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 420,
          "w": 390,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 640,
          "y": 420,
          "w": 300,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 1090,
          "y": 245,
          "w": 210,
          "h": 26,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 1510,
          "y": 400,
          "w": 360,
          "h": 180,
          "style": "ground"
        },
        {
          "x": 2290,
          "y": 410,
          "w": 220,
          "h": 170,
          "style": "ground"
        },
        {
          "x": 2600,
          "y": 250,
          "w": 170,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 2610,
          "y": 390,
          "w": 250,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 3240,
          "y": 390,
          "w": 410,
          "h": 190,
          "style": "ground"
        }
      ],
      "crumblePlatforms": [
        {
          "x": 455,
          "y": 400,
          "w": 125,
          "h": 24
        },
        {
          "x": 1005,
          "y": 395,
          "w": 120,
          "h": 24
        },
        {
          "x": 1185,
          "y": 375,
          "w": 120,
          "h": 24
        },
        {
          "x": 1365,
          "y": 395,
          "w": 110,
          "h": 24
        },
        {
          "x": 1935,
          "y": 370,
          "w": 120,
          "h": 24
        },
        {
          "x": 2115,
          "y": 335,
          "w": 120,
          "h": 24
        },
        {
          "x": 2925,
          "y": 365,
          "w": 120,
          "h": 24
        },
        {
          "x": 3095,
          "y": 345,
          "w": 110,
          "h": 24
        }
      ],
      "movingPlatforms": [],
      "mushrooms": [
        {
          "x": 900,
          "y": 420,
          "power": 740
        },
        {
          "x": 2440,
          "y": 410,
          "power": 730
        }
      ],
      "hazards": [
        {
          "x": 755,
          "y": 420,
          "w": 66
        },
        {
          "x": 1715,
          "y": 400,
          "w": 66
        }
      ],
      "checkpoints": [
        {
          "x": 1580,
          "y": 400
        }
      ],
      "enemies": [
        {
          "x": 1140,
          "y": 245,
          "minX": 1100,
          "maxX": 1285,
          "speed": 65,
          "kind": "hedgehog"
        },
        {
          "x": 2320,
          "y": 410,
          "minX": 2300,
          "maxX": 2410,
          "speed": 68,
          "kind": "hedgehog"
        },
        {
          "x": 3290,
          "y": 390,
          "minX": 3260,
          "maxX": 3390,
          "speed": 74,
          "kind": "hedgehog"
        }
      ],
      "carrots": [
        {
          "x": 280,
          "y": 375
        },
        {
          "x": 330,
          "y": 375
        },
        {
          "x": 515,
          "y": 355
        },
        {
          "x": 1065,
          "y": 345
        },
        {
          "x": 1245,
          "y": 325
        },
        {
          "x": 1420,
          "y": 345
        },
        {
          "x": 1150,
          "y": 200
        },
        {
          "x": 1220,
          "y": 200
        },
        {
          "x": 1995,
          "y": 320
        },
        {
          "x": 2175,
          "y": 285
        },
        {
          "x": 2685,
          "y": 205
        },
        {
          "x": 2985,
          "y": 315
        },
        {
          "x": 3150,
          "y": 295
        }
      ],
      "stars": [
        {
          "x": 1195,
          "y": 155
        },
        {
          "x": 2175,
          "y": 225
        },
        {
          "x": 2685,
          "y": 160
        }
      ],
      "hearts": [
        {
          "x": 1815,
          "y": 345
        }
      ]
    },
    {
      "name": "Breezy Bluff",
      "subtitle": "Soaring Canyon Thermals",
      "chapter": "Chapter 2: The Timber Gorge",
      "theme": "morning",
      "width": 3900,
      "spawn": {
        "x": 90,
        "y": 350
      },
      "goal": {
        "x": 3690,
        "y": 360
      },
      "storyIntro": "“It’s so windy here! Maybe the wind can help me jump higher.” — Pip",
      "storyOutro": "“Flying in the wind was fun! I hear bells ringing up ahead.” — Pip",
      "storyBeats": [
        {
          "x": 160,
          "text": "Hold Jump to float up in the wind!"
        },
        {
          "x": 1120,
          "text": "Whoa, a jumpy frog! Watch out!"
        },
        {
          "x": 2240,
          "text": "This big wind goes super high!"
        }
      ],
      "signs": [
        {
          "x": 260,
          "y": 430,
          "text": "HOLD JUMP!"
        },
        {
          "x": 1980,
          "y": 380,
          "text": "HIGH THERMAL"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 430,
          "w": 380,
          "h": 150,
          "style": "ground"
        },
        {
          "x": 560,
          "y": 285,
          "w": 280,
          "h": 28,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 560,
          "y": 430,
          "w": 320,
          "h": 150,
          "style": "ground"
        },
        {
          "x": 1060,
          "y": 390,
          "w": 460,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 1890,
          "y": 380,
          "w": 340,
          "h": 200,
          "style": "ground"
        },
        {
          "x": 2340,
          "y": 195,
          "w": 220,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 2640,
          "y": 390,
          "w": 360,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 3080,
          "y": 350,
          "w": 135,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 3480,
          "y": 360,
          "w": 420,
          "h": 220,
          "style": "ground"
        }
      ],
      "windZones": [
        {
          "x": 400,
          "y": 170,
          "w": 140,
          "h": 310,
          "fx": 0,
          "fy": -1500
        },
        {
          "x": 1575,
          "y": 150,
          "w": 145,
          "h": 350,
          "fx": 45,
          "fy": -1520
        },
        {
          "x": 1735,
          "y": 180,
          "w": 130,
          "h": 320,
          "fx": 45,
          "fy": -1480
        },
        {
          "x": 2255,
          "y": 110,
          "w": 150,
          "h": 390,
          "fx": 25,
          "fy": -1620
        },
        {
          "x": 3255,
          "y": 140,
          "w": 195,
          "h": 360,
          "fx": 60,
          "fy": -1540
        }
      ],
      "crumblePlatforms": [
        {
          "x": 915,
          "y": 390,
          "w": 105,
          "h": 24
        }
      ],
      "movingPlatforms": [],
      "mushrooms": [
        {
          "x": 2945,
          "y": 390,
          "power": 680
        }
      ],
      "hazards": [
        {
          "x": 680,
          "y": 430,
          "w": 72
        },
        {
          "x": 2770,
          "y": 390,
          "w": 72
        }
      ],
      "checkpoints": [
        {
          "x": 1960,
          "y": 380
        }
      ],
      "enemies": [
        {
          "x": 1190,
          "y": 390,
          "minX": 1100,
          "maxX": 1320,
          "speed": 62,
          "kind": "hopper",
          "hopPower": 410,
          "hopInterval": 1.5
        },
        {
          "x": 1380,
          "y": 390,
          "minX": 1320,
          "maxX": 1495,
          "speed": 70,
          "kind": "hedgehog"
        },
        {
          "x": 2680,
          "y": 390,
          "minX": 2655,
          "maxX": 2760,
          "speed": 60,
          "kind": "hopper",
          "hopPower": 400,
          "hopInterval": 1.6
        },
        {
          "x": 3530,
          "y": 360,
          "minX": 3500,
          "maxX": 3630,
          "speed": 68,
          "kind": "hopper",
          "hopPower": 390,
          "hopInterval": 1.55
        }
      ],
      "carrots": [
        {
          "x": 470,
          "y": 310
        },
        {
          "x": 470,
          "y": 245
        },
        {
          "x": 650,
          "y": 240
        },
        {
          "x": 720,
          "y": 240
        },
        {
          "x": 1220,
          "y": 335
        },
        {
          "x": 1340,
          "y": 335
        },
        {
          "x": 1650,
          "y": 260
        },
        {
          "x": 1790,
          "y": 260
        },
        {
          "x": 2330,
          "y": 250
        },
        {
          "x": 2450,
          "y": 150
        },
        {
          "x": 2850,
          "y": 335
        },
        {
          "x": 3350,
          "y": 250
        },
        {
          "x": 3410,
          "y": 235
        }
      ],
      "stars": [
        {
          "x": 700,
          "y": 175
        },
        {
          "x": 2450,
          "y": 125
        },
        {
          "x": 3355,
          "y": 165
        }
      ],
      "hearts": [
        {
          "x": 2050,
          "y": 325
        },
        {
          "x": 2890,
          "y": 330
        }
      ]
    },
    {
      "name": "Belltower Creek",
      "subtitle": "Signal Bells & Drawbridges",
      "chapter": "Chapter 2: The Timber Gorge",
      "theme": "sunset",
      "width": 4000,
      "spawn": {
        "x": 90,
        "y": 350
      },
      "goal": {
        "x": 3780,
        "y": 370
      },
      "storyIntro": "“The bridges are up! I bet I can ring those bells with a carrot.” — Pip",
      "storyOutro": "“That worked! Now the trail goes into the tall dark trees.” — Pip",
      "storyBeats": [
        {
          "x": 160,
          "text": "Press F to throw a carrot at that bell!"
        },
        {
          "x": 1020,
          "text": "Spiky beetle! Better throw a carrot!"
        },
        {
          "x": 2620,
          "text": "Maybe that high bell opens the gate!"
        }
      ],
      "signs": [
        {
          "x": 240,
          "y": 420,
          "text": "THROW AT BELL!"
        },
        {
          "x": 1860,
          "y": 390,
          "text": "RING TO CROSS"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 420,
          "w": 390,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 640,
          "y": 420,
          "w": 340,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 1050,
          "y": 390,
          "w": 460,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 1180,
          "y": 245,
          "w": 200,
          "h": 24,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 1790,
          "y": 390,
          "w": 340,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 2560,
          "y": 390,
          "w": 450,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 2630,
          "y": 235,
          "w": 290,
          "h": 26,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 3090,
          "y": 390,
          "w": 220,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 3560,
          "y": 370,
          "w": 440,
          "h": 210,
          "style": "ground"
        }
      ],
      "switches": [
        {
          "id": "b1",
          "x": 685,
          "y": 420,
          "label": "Drawbridge Lowered!"
        },
        {
          "id": "b2",
          "x": 1340,
          "y": 245,
          "label": "Creek Bridge Extended!"
        },
        {
          "id": "b3",
          "x": 2680,
          "y": 235,
          "label": "Pine Gate Opened!"
        },
        {
          "id": "b4",
          "x": 3610,
          "y": 370,
          "label": "Camp Bridge Extended!"
        }
      ],
      "gates": [
        {
          "switchId": "b1",
          "x": 400,
          "y": 412,
          "w": 230,
          "h": 22,
          "kind": "bridge"
        },
        {
          "switchId": "b2",
          "x": 1520,
          "y": 384,
          "w": 260,
          "h": 22,
          "kind": "bridge"
        },
        {
          "switchId": "b3",
          "x": 2810,
          "y": 120,
          "w": 26,
          "h": 115,
          "kind": "door"
        },
        {
          "switchId": "b4",
          "x": 3320,
          "y": 378,
          "w": 230,
          "h": 22,
          "kind": "bridge"
        }
      ],
      "movingPlatforms": [
        {
          "x": 2200,
          "y": 365,
          "w": 145,
          "h": 24,
          "dx": 185,
          "dy": 0,
          "speed": 1.35
        }
      ],
      "mushrooms": [
        {
          "x": 1095,
          "y": 390,
          "power": 710
        },
        {
          "x": 2595,
          "y": 390,
          "power": 710
        }
      ],
      "hazards": [
        {
          "x": 800,
          "y": 420,
          "w": 66
        },
        {
          "x": 2740,
          "y": 390,
          "w": 72
        }
      ],
      "checkpoints": [
        {
          "x": 1890,
          "y": 390
        }
      ],
      "enemies": [
        {
          "x": 1210,
          "y": 390,
          "minX": 1140,
          "maxX": 1470,
          "speed": 70,
          "kind": "armored"
        },
        {
          "x": 2860,
          "y": 390,
          "minX": 2825,
          "maxX": 2990,
          "speed": 74,
          "kind": "armored"
        },
        {
          "x": 3140,
          "y": 390,
          "minX": 3105,
          "maxX": 3285,
          "speed": 68,
          "kind": "hopper",
          "hopPower": 380,
          "hopInterval": 1.55
        }
      ],
      "carrots": [
        {
          "x": 290,
          "y": 375
        },
        {
          "x": 340,
          "y": 375
        },
        {
          "x": 515,
          "y": 365
        },
        {
          "x": 1240,
          "y": 195
        },
        {
          "x": 1295,
          "y": 195
        },
        {
          "x": 1650,
          "y": 335
        },
        {
          "x": 2290,
          "y": 310
        },
        {
          "x": 2360,
          "y": 310
        },
        {
          "x": 2750,
          "y": 185
        },
        {
          "x": 2875,
          "y": 185
        },
        {
          "x": 3435,
          "y": 325
        }
      ],
      "stars": [
        {
          "x": 1265,
          "y": 145
        },
        {
          "x": 2885,
          "y": 175
        },
        {
          "x": 3435,
          "y": 265
        }
      ],
      "hearts": [
        {
          "x": 1975,
          "y": 335
        },
        {
          "x": 3210,
          "y": 335
        }
      ]
    },
    {
      "name": "Owl's Perch",
      "subtitle": "Moonlit Redwood Canopy",
      "chapter": "Chapter 3: The Whispering Canopy",
      "theme": "night",
      "width": 4100,
      "spawn": {
        "x": 90,
        "y": 350
      },
      "goal": {
        "x": 3890,
        "y": 350
      },
      "storyIntro": "“These trees are huge! And those owls look pretty grumpy.” — Pip",
      "storyOutro": "“Look at all the fireflies ahead! I’ll follow them.” — Pip",
      "storyBeats": [
        {
          "x": 160,
          "text": "Grumpy owls! I can bounce on them!"
        },
        {
          "x": 2020,
          "text": "Up into the treetops we go!"
        }
      ],
      "signs": [
        {
          "x": 220,
          "y": 420,
          "text": "WATCH ABOVE!"
        },
        {
          "x": 2000,
          "y": 390,
          "text": "CANOPY TRAIL"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 420,
          "w": 380,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 470,
          "y": 375,
          "w": 170,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 740,
          "y": 390,
          "w": 360,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 1220,
          "y": 205,
          "w": 185,
          "h": 24,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 1580,
          "y": 390,
          "w": 280,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 1940,
          "y": 390,
          "w": 350,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 2520,
          "y": 240,
          "w": 230,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 2840,
          "y": 370,
          "w": 280,
          "h": 210,
          "style": "ground"
        },
        {
          "x": 3670,
          "y": 350,
          "w": 430,
          "h": 230,
          "style": "ground"
        }
      ],
      "crumblePlatforms": [
        {
          "x": 1170,
          "y": 370,
          "w": 120,
          "h": 24
        },
        {
          "x": 1365,
          "y": 370,
          "w": 120,
          "h": 24
        },
        {
          "x": 3190,
          "y": 345,
          "w": 115,
          "h": 24
        },
        {
          "x": 3365,
          "y": 325,
          "w": 115,
          "h": 24
        },
        {
          "x": 3530,
          "y": 345,
          "w": 105,
          "h": 24
        }
      ],
      "windZones": [
        {
          "x": 2335,
          "y": 125,
          "w": 150,
          "h": 375,
          "fx": 30,
          "fy": -1580
        }
      ],
      "movingPlatforms": [],
      "mushrooms": [
        {
          "x": 1030,
          "y": 390,
          "power": 750
        },
        {
          "x": 3045,
          "y": 370,
          "power": 700
        }
      ],
      "hazards": [
        {
          "x": 870,
          "y": 390,
          "w": 66
        },
        {
          "x": 2120,
          "y": 390,
          "w": 66
        }
      ],
      "checkpoints": [
        {
          "x": 2030,
          "y": 390
        }
      ],
      "enemies": [
        {
          "x": 540,
          "y": 285,
          "minX": 460,
          "maxX": 720,
          "speed": 78,
          "kind": "swooper",
          "swoopAmp": 22,
          "swoopSpeed": 2.6
        },
        {
          "x": 1280,
          "y": 295,
          "minX": 1160,
          "maxX": 1490,
          "speed": 86,
          "kind": "swooper",
          "swoopAmp": 26,
          "swoopSpeed": 2.8
        },
        {
          "x": 1640,
          "y": 390,
          "minX": 1600,
          "maxX": 1830,
          "speed": 74,
          "kind": "hedgehog"
        },
        {
          "x": 2620,
          "y": 175,
          "minX": 2510,
          "maxX": 2770,
          "speed": 82,
          "kind": "swooper",
          "swoopAmp": 20,
          "swoopSpeed": 3
        },
        {
          "x": 2890,
          "y": 370,
          "minX": 2855,
          "maxX": 3000,
          "speed": 68,
          "kind": "armored"
        },
        {
          "x": 3340,
          "y": 255,
          "minX": 3200,
          "maxX": 3560,
          "speed": 90,
          "kind": "swooper",
          "swoopAmp": 24,
          "swoopSpeed": 2.9
        }
      ],
      "carrots": [
        {
          "x": 310,
          "y": 375
        },
        {
          "x": 555,
          "y": 330
        },
        {
          "x": 1295,
          "y": 160
        },
        {
          "x": 1350,
          "y": 160
        },
        {
          "x": 1425,
          "y": 320
        },
        {
          "x": 2410,
          "y": 240
        },
        {
          "x": 2635,
          "y": 195
        },
        {
          "x": 3245,
          "y": 295
        },
        {
          "x": 3420,
          "y": 275
        },
        {
          "x": 3580,
          "y": 295
        }
      ],
      "stars": [
        {
          "x": 1310,
          "y": 135
        },
        {
          "x": 2640,
          "y": 140
        },
        {
          "x": 3425,
          "y": 200
        }
      ],
      "hearts": [
        {
          "x": 1765,
          "y": 335
        },
        {
          "x": 2965,
          "y": 315
        }
      ]
    },
    {
      "name": "Firefly Hollow",
      "subtitle": "Starlit Aerial Chains",
      "chapter": "Chapter 3: The Whispering Canopy",
      "theme": "night",
      "width": 4250,
      "spawn": {
        "x": 90,
        "y": 350
      },
      "goal": {
        "x": 4030,
        "y": 350
      },
      "storyIntro": "“The fireflies made glowing vine wreaths in the air!” — Pip",
      "storyOutro": "“That was like flying! Time to climb up Pinecone Pass.” — Pip",
      "storyBeats": [
        {
          "x": 160,
          "text": "Jump through the firefly wreath to fly!"
        },
        {
          "x": 2020,
          "text": "Three wreaths in a row! Here I go!"
        }
      ],
      "signs": [
        {
          "x": 230,
          "y": 420,
          "text": "FLY THROUGH!"
        },
        {
          "x": 2000,
          "y": 390,
          "text": "RING CHAIN ->"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 420,
          "w": 380,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 660,
          "y": 390,
          "w": 310,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 1470,
          "y": 380,
          "w": 360,
          "h": 200,
          "style": "ground"
        },
        {
          "x": 1930,
          "y": 390,
          "w": 340,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 2490,
          "y": 245,
          "w": 220,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 2800,
          "y": 390,
          "w": 350,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 3810,
          "y": 350,
          "w": 440,
          "h": 230,
          "style": "ground"
        }
      ],
      "boostRings": [
        {
          "x": 505,
          "y": 335,
          "radius": 34,
          "vx": 265,
          "vy": -540
        },
        {
          "x": 1090,
          "y": 320,
          "radius": 34,
          "vx": 270,
          "vy": -560
        },
        {
          "x": 1320,
          "y": 275,
          "radius": 34,
          "vx": 265,
          "vy": -510
        },
        {
          "x": 2350,
          "y": 245,
          "radius": 34,
          "vx": 260,
          "vy": -460
        },
        {
          "x": 3260,
          "y": 315,
          "radius": 36,
          "vx": 275,
          "vy": -580
        },
        {
          "x": 3475,
          "y": 265,
          "radius": 36,
          "vx": 275,
          "vy": -580
        },
        {
          "x": 3690,
          "y": 245,
          "radius": 36,
          "vx": 255,
          "vy": -480
        }
      ],
      "movingPlatforms": [],
      "mushrooms": [
        {
          "x": 2205,
          "y": 390,
          "power": 730
        }
      ],
      "hazards": [
        {
          "x": 790,
          "y": 390,
          "w": 66
        },
        {
          "x": 2945,
          "y": 390,
          "w": 72
        }
      ],
      "checkpoints": [
        {
          "x": 2010,
          "y": 390
        }
      ],
      "enemies": [
        {
          "x": 1540,
          "y": 380,
          "minX": 1490,
          "maxX": 1790,
          "speed": 74,
          "kind": "hopper",
          "hopPower": 400,
          "hopInterval": 1.45
        },
        {
          "x": 2550,
          "y": 175,
          "minX": 2480,
          "maxX": 2720,
          "speed": 80,
          "kind": "swooper",
          "swoopAmp": 20,
          "swoopSpeed": 2.8
        },
        {
          "x": 2840,
          "y": 390,
          "minX": 2815,
          "maxX": 2930,
          "speed": 68,
          "kind": "hedgehog"
        },
        {
          "x": 3870,
          "y": 350,
          "minX": 3830,
          "maxX": 3960,
          "speed": 72,
          "kind": "armored"
        }
      ],
      "carrots": [
        {
          "x": 505,
          "y": 265
        },
        {
          "x": 585,
          "y": 275
        },
        {
          "x": 1205,
          "y": 235
        },
        {
          "x": 1395,
          "y": 235
        },
        {
          "x": 1640,
          "y": 330
        },
        {
          "x": 2600,
          "y": 200
        },
        {
          "x": 3365,
          "y": 215
        },
        {
          "x": 3580,
          "y": 185
        },
        {
          "x": 3750,
          "y": 225
        }
      ],
      "stars": [
        {
          "x": 1210,
          "y": 195
        },
        {
          "x": 2600,
          "y": 135
        },
        {
          "x": 3585,
          "y": 145
        }
      ],
      "hearts": [
        {
          "x": 1735,
          "y": 325
        },
        {
          "x": 3060,
          "y": 335
        }
      ]
    },
    {
      "name": "Pinecone Pass",
      "subtitle": "Timberfall Ridge",
      "chapter": "Chapter 3: The Whispering Canopy",
      "theme": "sunset",
      "width": 4300,
      "spawn": {
        "x": 90,
        "y": 350
      },
      "goal": {
        "x": 4080,
        "y": 360
      },
      "storyIntro": "“Watch out above! Giant pinecones are shaking loose!” — Pip",
      "storyOutro": "“Made it past the pinecones! I can see the sunlit clouds now.” — Pip",
      "storyBeats": [
        {
          "x": 170,
          "text": "Falling pinecones! Wait or run past!"
        },
        {
          "x": 1960,
          "text": "I’ll throw a carrot from the log lift!"
        }
      ],
      "signs": [
        {
          "x": 230,
          "y": 420,
          "text": "FALLING CONES!"
        },
        {
          "x": 1970,
          "y": 390,
          "text": "RIDE & RING!"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 420,
          "w": 460,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 540,
          "y": 390,
          "w": 420,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 1040,
          "y": 240,
          "w": 200,
          "h": 24,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 1040,
          "y": 400,
          "w": 360,
          "h": 180,
          "style": "ground"
        },
        {
          "x": 1850,
          "y": 390,
          "w": 320,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 2740,
          "y": 380,
          "w": 420,
          "h": 200,
          "style": "ground"
        },
        {
          "x": 3340,
          "y": 235,
          "w": 180,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 3860,
          "y": 360,
          "w": 440,
          "h": 220,
          "style": "ground"
        }
      ],
      "fallingHazards": [
        {
          "x": 360,
          "y": 155,
          "triggerDist": 95
        },
        {
          "x": 640,
          "y": 145,
          "triggerDist": 90
        },
        {
          "x": 760,
          "y": 145,
          "triggerDist": 90
        },
        {
          "x": 880,
          "y": 145,
          "triggerDist": 90
        },
        {
          "x": 2870,
          "y": 140,
          "triggerDist": 95
        },
        {
          "x": 3030,
          "y": 140,
          "triggerDist": 95
        },
        {
          "x": 3620,
          "y": 125,
          "triggerDist": 90
        }
      ],
      "switches": [
        {
          "id": "p1",
          "x": 2785,
          "y": 380,
          "label": "Pass Drawbridge Lowered!"
        }
      ],
      "gates": [
        {
          "switchId": "p1",
          "x": 2515,
          "y": 374,
          "w": 215,
          "h": 22,
          "kind": "bridge"
        }
      ],
      "movingPlatforms": [
        {
          "x": 1470,
          "y": 385,
          "w": 140,
          "h": 24,
          "dx": 180,
          "dy": -20,
          "speed": 1.4
        },
        {
          "x": 2235,
          "y": 370,
          "w": 135,
          "h": 24,
          "dx": 145,
          "dy": 0,
          "speed": 1.35
        }
      ],
      "boostRings": [
        {
          "x": 3240,
          "y": 295,
          "radius": 34,
          "vx": 250,
          "vy": -530
        },
        {
          "x": 3640,
          "y": 295,
          "radius": 34,
          "vx": 265,
          "vy": -520
        }
      ],
      "mushrooms": [
        {
          "x": 920,
          "y": 390,
          "power": 730
        }
      ],
      "hazards": [
        {
          "x": 1200,
          "y": 400,
          "w": 66
        }
      ],
      "checkpoints": [
        {
          "x": 1930,
          "y": 390
        }
      ],
      "enemies": [
        {
          "x": 1090,
          "y": 400,
          "minX": 1060,
          "maxX": 1185,
          "speed": 68,
          "kind": "hedgehog"
        },
        {
          "x": 2910,
          "y": 380,
          "minX": 2820,
          "maxX": 3120,
          "speed": 74,
          "kind": "armored"
        },
        {
          "x": 3920,
          "y": 360,
          "minX": 3880,
          "maxX": 4020,
          "speed": 72,
          "kind": "hopper",
          "hopPower": 400,
          "hopInterval": 1.45
        }
      ],
      "carrots": [
        {
          "x": 290,
          "y": 375
        },
        {
          "x": 700,
          "y": 345
        },
        {
          "x": 820,
          "y": 345
        },
        {
          "x": 1140,
          "y": 195
        },
        {
          "x": 1560,
          "y": 320
        },
        {
          "x": 2330,
          "y": 315
        },
        {
          "x": 2620,
          "y": 325
        },
        {
          "x": 2950,
          "y": 330
        },
        {
          "x": 3430,
          "y": 190
        },
        {
          "x": 3720,
          "y": 250
        }
      ],
      "stars": [
        {
          "x": 1140,
          "y": 145
        },
        {
          "x": 2955,
          "y": 265
        },
        {
          "x": 3430,
          "y": 140
        }
      ],
      "hearts": [
        {
          "x": 2040,
          "y": 335
        },
        {
          "x": 3110,
          "y": 325
        }
      ]
    },
    {
      "name": "Canopy Crossroads",
      "subtitle": "Above the Sunlit Clouds",
      "chapter": "Chapter 3: The Whispering Canopy",
      "theme": "morning",
      "width": 4500,
      "spawn": {
        "x": 90,
        "y": 350
      },
      "goal": {
        "x": 4280,
        "y": 340
      },
      "storyIntro": "“I’m way up above the clouds! I can see Aurora Peak!” — Pip",
      "storyOutro": "“Aurora Peak is so close now! Just three more trails to go.” — Pip",
      "storyBeats": [
        {
          "x": 160,
          "text": "Look! I can go high or stay low!"
        },
        {
          "x": 2210,
          "text": "Two bells! Let’s ring them both!"
        }
      ],
      "signs": [
        {
          "x": 230,
          "y": 420,
          "text": "HIGH OR LOW!"
        },
        {
          "x": 2150,
          "y": 390,
          "text": "TWIN BELLS"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 420,
          "w": 370,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 560,
          "y": 215,
          "w": 240,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 1140,
          "y": 225,
          "w": 220,
          "h": 24,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 560,
          "y": 410,
          "w": 340,
          "h": 170,
          "style": "ground"
        },
        {
          "x": 1120,
          "y": 410,
          "w": 320,
          "h": 170,
          "style": "ground"
        },
        {
          "x": 2070,
          "y": 390,
          "w": 380,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 2540,
          "y": 215,
          "w": 240,
          "h": 24,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 2800,
          "y": 390,
          "w": 320,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 3560,
          "y": 360,
          "w": 240,
          "h": 220,
          "style": "ground"
        },
        {
          "x": 4060,
          "y": 340,
          "w": 440,
          "h": 240,
          "style": "ground"
        }
      ],
      "windZones": [
        {
          "x": 390,
          "y": 120,
          "w": 145,
          "h": 370,
          "fx": 25,
          "fy": -1580
        },
        {
          "x": 3175,
          "y": 145,
          "w": 340,
          "h": 345,
          "fx": 135,
          "fy": -1520
        }
      ],
      "crumblePlatforms": [
        {
          "x": 870,
          "y": 215,
          "w": 115,
          "h": 24
        },
        {
          "x": 1005,
          "y": 215,
          "w": 115,
          "h": 24
        },
        {
          "x": 960,
          "y": 400,
          "w": 115,
          "h": 24
        },
        {
          "x": 1505,
          "y": 380,
          "w": 115,
          "h": 24
        },
        {
          "x": 1680,
          "y": 355,
          "w": 115,
          "h": 24
        }
      ],
      "switches": [
        {
          "id": "c1",
          "x": 2410,
          "y": 390,
          "label": "Crossroads Bridge Lowered!"
        },
        {
          "id": "c2",
          "x": 2580,
          "y": 215,
          "label": "Sky Vault Unlocked!"
        }
      ],
      "gates": [
        {
          "switchId": "c1",
          "x": 2465,
          "y": 384,
          "w": 325,
          "h": 22,
          "kind": "bridge"
        },
        {
          "switchId": "c2",
          "x": 2685,
          "y": 100,
          "w": 26,
          "h": 115,
          "kind": "door"
        }
      ],
      "boostRings": [
        {
          "x": 1890,
          "y": 300,
          "radius": 34,
          "vx": 265,
          "vy": -520
        },
        {
          "x": 3890,
          "y": 270,
          "radius": 36,
          "vx": 270,
          "vy": -540
        }
      ],
      "mushrooms": [
        {
          "x": 2350,
          "y": 390,
          "power": 750
        },
        {
          "x": 3735,
          "y": 360,
          "power": 710
        }
      ],
      "hazards": [
        {
          "x": 700,
          "y": 410,
          "w": 66
        },
        {
          "x": 2920,
          "y": 390,
          "w": 66
        }
      ],
      "checkpoints": [
        {
          "x": 2145,
          "y": 390
        }
      ],
      "enemies": [
        {
          "x": 640,
          "y": 160,
          "minX": 560,
          "maxX": 830,
          "speed": 84,
          "kind": "swooper",
          "swoopAmp": 18,
          "swoopSpeed": 2.8
        },
        {
          "x": 1200,
          "y": 410,
          "minX": 1140,
          "maxX": 1410,
          "speed": 74,
          "kind": "armored"
        },
        {
          "x": 2850,
          "y": 390,
          "minX": 2815,
          "maxX": 2910,
          "speed": 66,
          "kind": "hopper",
          "hopPower": 400,
          "hopInterval": 1.45
        },
        {
          "x": 3610,
          "y": 360,
          "minX": 3580,
          "maxX": 3710,
          "speed": 70,
          "kind": "hedgehog"
        },
        {
          "x": 4120,
          "y": 340,
          "minX": 4080,
          "maxX": 4215,
          "speed": 78,
          "kind": "armored"
        }
      ],
      "carrots": [
        {
          "x": 465,
          "y": 260
        },
        {
          "x": 680,
          "y": 170
        },
        {
          "x": 925,
          "y": 170
        },
        {
          "x": 1250,
          "y": 180
        },
        {
          "x": 1560,
          "y": 330
        },
        {
          "x": 1735,
          "y": 305
        },
        {
          "x": 2610,
          "y": 335
        },
        {
          "x": 2720,
          "y": 335
        },
        {
          "x": 3340,
          "y": 250
        },
        {
          "x": 3420,
          "y": 230
        },
        {
          "x": 3960,
          "y": 215
        }
      ],
      "stars": [
        {
          "x": 1250,
          "y": 135
        },
        {
          "x": 2740,
          "y": 160
        },
        {
          "x": 3890,
          "y": 165
        }
      ],
      "hearts": [
        {
          "x": 1365,
          "y": 355
        },
        {
          "x": 3040,
          "y": 335
        }
      ]
    },
    {
      "name": "Gale Ridge",
      "subtitle": "Winds of Aurora Peak",
      "chapter": "Chapter 4: Ascent to Aurora Peak",
      "theme": "sunset",
      "width": 4450,
      "spawn": {
        "x": 90,
        "y": 350
      },
      "goal": {
        "x": 4230,
        "y": 340
      },
      "storyIntro": "“The mountain wind is strong up here! Let’s ride it!” — Pip",
      "storyOutro": "“What a wild wind! Now to climb the cliffs to the top.” — Pip",
      "storyBeats": [
        {
          "x": 150,
          "text": "Whoa, this wind pushes me forward!"
        },
        {
          "x": 2140,
          "text": "Almost at the mountain cliffs!"
        }
      ],
      "signs": [
        {
          "x": 220,
          "y": 420,
          "text": "TAILWIND ->"
        },
        {
          "x": 2110,
          "y": 390,
          "text": "HOLD STEADY!"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 420,
          "w": 360,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 740,
          "y": 390,
          "w": 340,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 1320,
          "y": 340,
          "w": 390,
          "h": 240,
          "style": "ground"
        },
        {
          "x": 2040,
          "y": 390,
          "w": 340,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 2630,
          "y": 210,
          "w": 220,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 2920,
          "y": 380,
          "w": 320,
          "h": 200,
          "style": "ground"
        },
        {
          "x": 3680,
          "y": 370,
          "w": 220,
          "h": 210,
          "style": "ground"
        },
        {
          "x": 4030,
          "y": 340,
          "w": 420,
          "h": 240,
          "style": "ground"
        }
      ],
      "windZones": [
        {
          "x": 370,
          "y": 170,
          "w": 350,
          "h": 310,
          "fx": 220,
          "fy": -1380
        },
        {
          "x": 1120,
          "y": 150,
          "w": 160,
          "h": 350,
          "fx": 40,
          "fy": -1560
        },
        {
          "x": 2425,
          "y": 105,
          "w": 175,
          "h": 395,
          "fx": 40,
          "fy": -1620
        },
        {
          "x": 3885,
          "y": 130,
          "w": 135,
          "h": 350,
          "fx": 50,
          "fy": -1580
        }
      ],
      "crumblePlatforms": [
        {
          "x": 1765,
          "y": 350,
          "w": 115,
          "h": 24
        },
        {
          "x": 1905,
          "y": 375,
          "w": 105,
          "h": 24
        }
      ],
      "boostRings": [
        {
          "x": 3340,
          "y": 295,
          "radius": 36,
          "vx": 280,
          "vy": -560
        },
        {
          "x": 3560,
          "y": 265,
          "radius": 36,
          "vx": 260,
          "vy": -490
        }
      ],
      "fallingHazards": [
        {
          "x": 1450,
          "y": 120,
          "triggerDist": 90
        },
        {
          "x": 1600,
          "y": 120,
          "triggerDist": 90
        },
        {
          "x": 3030,
          "y": 135,
          "triggerDist": 90
        },
        {
          "x": 3450,
          "y": 115,
          "triggerDist": 90
        }
      ],
      "movingPlatforms": [],
      "mushrooms": [
        {
          "x": 1020,
          "y": 390,
          "power": 680
        }
      ],
      "hazards": [
        {
          "x": 860,
          "y": 390,
          "w": 66
        },
        {
          "x": 2200,
          "y": 390,
          "w": 66
        }
      ],
      "checkpoints": [
        {
          "x": 2120,
          "y": 390
        }
      ],
      "enemies": [
        {
          "x": 1390,
          "y": 340,
          "minX": 1340,
          "maxX": 1680,
          "speed": 78,
          "kind": "armored"
        },
        {
          "x": 2680,
          "y": 150,
          "minX": 2560,
          "maxX": 2880,
          "speed": 88,
          "kind": "swooper",
          "swoopAmp": 22,
          "swoopSpeed": 3
        },
        {
          "x": 2960,
          "y": 380,
          "minX": 2940,
          "maxX": 3190,
          "speed": 76,
          "kind": "hopper",
          "hopPower": 420,
          "hopInterval": 1.4
        },
        {
          "x": 3720,
          "y": 370,
          "minX": 3695,
          "maxX": 3865,
          "speed": 74,
          "kind": "armored"
        }
      ],
      "carrots": [
        {
          "x": 520,
          "y": 295
        },
        {
          "x": 600,
          "y": 295
        },
        {
          "x": 1200,
          "y": 245
        },
        {
          "x": 1510,
          "y": 290
        },
        {
          "x": 1820,
          "y": 300
        },
        {
          "x": 2510,
          "y": 220
        },
        {
          "x": 2740,
          "y": 165
        },
        {
          "x": 3450,
          "y": 215
        },
        {
          "x": 3950,
          "y": 220
        }
      ],
      "stars": [
        {
          "x": 1525,
          "y": 220
        },
        {
          "x": 2740,
          "y": 125
        },
        {
          "x": 3950,
          "y": 150
        }
      ],
      "hearts": [
        {
          "x": 2295,
          "y": 335
        },
        {
          "x": 3160,
          "y": 325
        }
      ]
    },
    {
      "name": "Lantern Ascent",
      "subtitle": "Climbing the Starlit Cliffs",
      "chapter": "Chapter 4: Ascent to Aurora Peak",
      "theme": "night",
      "width": 4550,
      "spawn": {
        "x": 90,
        "y": 360
      },
      "goal": {
        "x": 4330,
        "y": 260
      },
      "storyIntro": "“The lanterns go all the way up the cliff. Let’s climb!” — Pip",
      "storyOutro": "“One last trail! Aurora Peak is right in front of me!” — Pip",
      "storyBeats": [
        {
          "x": 160,
          "text": "Time to climb all the way up!"
        },
        {
          "x": 2220,
          "text": "Halfway up! Almost at the peak!"
        }
      ],
      "signs": [
        {
          "x": 220,
          "y": 430,
          "text": "CLIMB HIGH!"
        },
        {
          "x": 2190,
          "y": 380,
          "text": "SUMMIT NEAR!"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 430,
          "w": 360,
          "h": 150,
          "style": "ground"
        },
        {
          "x": 450,
          "y": 370,
          "w": 140,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 670,
          "y": 300,
          "w": 150,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 900,
          "y": 380,
          "w": 320,
          "h": 200,
          "style": "ground"
        },
        {
          "x": 1480,
          "y": 245,
          "w": 260,
          "h": 26,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 1810,
          "y": 380,
          "w": 240,
          "h": 200,
          "style": "ground"
        },
        {
          "x": 2120,
          "y": 380,
          "w": 360,
          "h": 200,
          "style": "ground"
        },
        {
          "x": 2940,
          "y": 235,
          "w": 230,
          "h": 24,
          "style": "bridge",
          "oneWay": true
        },
        {
          "x": 3240,
          "y": 360,
          "w": 330,
          "h": 220,
          "style": "ground"
        },
        {
          "x": 4110,
          "y": 260,
          "w": 440,
          "h": 320,
          "style": "ground"
        }
      ],
      "movingPlatforms": [
        {
          "x": 1280,
          "y": 370,
          "w": 135,
          "h": 24,
          "dx": 0,
          "dy": -130,
          "speed": 1.5
        },
        {
          "x": 3640,
          "y": 345,
          "w": 140,
          "h": 24,
          "dx": 150,
          "dy": -45,
          "speed": 1.45
        }
      ],
      "windZones": [
        {
          "x": 2530,
          "y": 120,
          "w": 155,
          "h": 380,
          "fx": 30,
          "fy": -1600
        }
      ],
      "boostRings": [
        {
          "x": 2795,
          "y": 225,
          "radius": 34,
          "vx": 255,
          "vy": -480
        },
        {
          "x": 3960,
          "y": 250,
          "radius": 36,
          "vx": 255,
          "vy": -520
        }
      ],
      "switches": [
        {
          "id": "l1",
          "x": 1860,
          "y": 380,
          "label": "Cliff Bridge Extended!"
        }
      ],
      "gates": [
        {
          "switchId": "l1",
          "x": 1750,
          "y": 255,
          "w": 130,
          "h": 22,
          "kind": "bridge"
        }
      ],
      "crumblePlatforms": [
        {
          "x": 1965,
          "y": 380,
          "w": 115,
          "h": 24
        }
      ],
      "fallingHazards": [
        {
          "x": 2990,
          "y": 105,
          "triggerDist": 90
        },
        {
          "x": 3110,
          "y": 105,
          "triggerDist": 90
        }
      ],
      "mushrooms": [
        {
          "x": 1155,
          "y": 380,
          "power": 710
        },
        {
          "x": 3510,
          "y": 360,
          "power": 700
        }
      ],
      "hazards": [
        {
          "x": 1005,
          "y": 380,
          "w": 66
        },
        {
          "x": 2295,
          "y": 380,
          "w": 66
        }
      ],
      "checkpoints": [
        {
          "x": 2180,
          "y": 380
        }
      ],
      "enemies": [
        {
          "x": 1530,
          "y": 245,
          "minX": 1495,
          "maxX": 1720,
          "speed": 74,
          "kind": "armored"
        },
        {
          "x": 2640,
          "y": 170,
          "minX": 2530,
          "maxX": 2850,
          "speed": 86,
          "kind": "swooper",
          "swoopAmp": 22,
          "swoopSpeed": 2.9
        },
        {
          "x": 3290,
          "y": 360,
          "minX": 3260,
          "maxX": 3470,
          "speed": 74,
          "kind": "hopper",
          "hopPower": 420,
          "hopInterval": 1.4
        },
        {
          "x": 4160,
          "y": 260,
          "minX": 4130,
          "maxX": 4265,
          "speed": 76,
          "kind": "armored"
        }
      ],
      "carrots": [
        {
          "x": 520,
          "y": 325
        },
        {
          "x": 745,
          "y": 255
        },
        {
          "x": 1345,
          "y": 245
        },
        {
          "x": 1610,
          "y": 200
        },
        {
          "x": 2610,
          "y": 230
        },
        {
          "x": 2860,
          "y": 190
        },
        {
          "x": 3380,
          "y": 310
        },
        {
          "x": 3740,
          "y": 270
        },
        {
          "x": 4030,
          "y": 195
        }
      ],
      "stars": [
        {
          "x": 1610,
          "y": 145
        },
        {
          "x": 2865,
          "y": 145
        },
        {
          "x": 3960,
          "y": 145
        }
      ],
      "hearts": [
        {
          "x": 2400,
          "y": 325
        },
        {
          "x": 3450,
          "y": 305
        }
      ]
    },
    {
      "name": "Aurora Peak",
      "subtitle": "Relight the Grand Hearth",
      "chapter": "Chapter 4: Ascent to Aurora Peak",
      "theme": "night",
      "width": 4950,
      "spawn": {
        "x": 90,
        "y": 350
      },
      "goal": {
        "x": 4720,
        "y": 290
      },
      "storyIntro": "“This is it—Aurora Peak! Let’s reach the big summit campfire!” — Pip",
      "storyOutro": "“I made it all the way to the top! Best camping trip ever!” — Pip",
      "storyBeats": [
        {
          "x": 150,
          "text": "Aurora Peak! One last big hike!"
        },
        {
          "x": 1710,
          "text": "Ride the wind and ring the bell!"
        },
        {
          "x": 3240,
          "text": "I see the big campfire! Almost there!"
        }
      ],
      "signs": [
        {
          "x": 220,
          "y": 420,
          "text": "AURORA PEAK!"
        },
        {
          "x": 1700,
          "y": 390,
          "text": "RING THE BELL!"
        },
        {
          "x": 3230,
          "y": 380,
          "text": "GRAND HEARTH ->"
        }
      ],
      "platforms": [
        {
          "x": 0,
          "y": 420,
          "w": 360,
          "h": 160,
          "style": "ground"
        },
        {
          "x": 970,
          "y": 380,
          "w": 420,
          "h": 200,
          "style": "ground"
        },
        {
          "x": 1620,
          "y": 390,
          "w": 340,
          "h": 190,
          "style": "ground"
        },
        {
          "x": 2330,
          "y": 235,
          "w": 280,
          "h": 26,
          "style": "wood",
          "oneWay": true
        },
        {
          "x": 2860,
          "y": 380,
          "w": 280,
          "h": 200,
          "style": "ground"
        },
        {
          "x": 3180,
          "y": 380,
          "w": 320,
          "h": 200,
          "style": "ground"
        },
        {
          "x": 3780,
          "y": 350,
          "w": 240,
          "h": 230,
          "style": "ground"
        },
        {
          "x": 4510,
          "y": 290,
          "w": 440,
          "h": 290,
          "style": "ground"
        }
      ],
      "crumblePlatforms": [
        {
          "x": 425,
          "y": 395,
          "w": 115,
          "h": 24
        },
        {
          "x": 595,
          "y": 370,
          "w": 115,
          "h": 24
        }
      ],
      "boostRings": [
        {
          "x": 830,
          "y": 310,
          "radius": 34,
          "vx": 265,
          "vy": -520
        },
        {
          "x": 4100,
          "y": 280,
          "radius": 36,
          "vx": 270,
          "vy": -560
        },
        {
          "x": 4285,
          "y": 230,
          "radius": 36,
          "vx": 265,
          "vy": -540
        },
        {
          "x": 4455,
          "y": 205,
          "radius": 36,
          "vx": 240,
          "vy": -440
        }
      ],
      "windZones": [
        {
          "x": 2015,
          "y": 115,
          "w": 170,
          "h": 385,
          "fx": 55,
          "fy": -1620
        },
        {
          "x": 2195,
          "y": 140,
          "w": 120,
          "h": 350,
          "fx": 45,
          "fy": -1520
        }
      ],
      "switches": [
        {
          "id": "a1",
          "x": 2390,
          "y": 235,
          "label": "Golden Summit Bridge Extended!"
        },
        {
          "id": "a2",
          "x": 2450,
          "y": 235,
          "label": "Aurora Vault Opened!"
        }
      ],
      "gates": [
        {
          "switchId": "a1",
          "x": 2620,
          "y": 372,
          "w": 230,
          "h": 22,
          "kind": "bridge"
        },
        {
          "switchId": "a2",
          "x": 2515,
          "y": 120,
          "w": 26,
          "h": 115,
          "kind": "door"
        }
      ],
      "movingPlatforms": [
        {
          "x": 1435,
          "y": 375,
          "w": 130,
          "h": 24,
          "dx": 70,
          "dy": 0,
          "speed": 1.45
        },
        {
          "x": 3550,
          "y": 365,
          "w": 135,
          "h": 24,
          "dx": 110,
          "dy": -20,
          "speed": 1.5
        }
      ],
      "fallingHazards": [
        {
          "x": 1120,
          "y": 130,
          "triggerDist": 90
        },
        {
          "x": 1270,
          "y": 130,
          "triggerDist": 90
        },
        {
          "x": 3860,
          "y": 115,
          "triggerDist": 90
        }
      ],
      "mushrooms": [
        {
          "x": 3945,
          "y": 350,
          "power": 710
        }
      ],
      "hazards": [
        {
          "x": 1775,
          "y": 390,
          "w": 66
        },
        {
          "x": 2955,
          "y": 380,
          "w": 66
        }
      ],
      "checkpoints": [
        {
          "x": 1690,
          "y": 390
        },
        {
          "x": 3255,
          "y": 380
        }
      ],
      "enemies": [
        {
          "x": 1030,
          "y": 380,
          "minX": 990,
          "maxX": 1180,
          "speed": 74,
          "kind": "hopper",
          "hopPower": 410,
          "hopInterval": 1.45
        },
        {
          "x": 1230,
          "y": 380,
          "minX": 1190,
          "maxX": 1365,
          "speed": 78,
          "kind": "armored"
        },
        {
          "x": 2900,
          "y": 380,
          "minX": 2875,
          "maxX": 2945,
          "speed": 70,
          "kind": "hedgehog"
        },
        {
          "x": 3620,
          "y": 245,
          "minX": 3520,
          "maxX": 3820,
          "speed": 88,
          "kind": "swooper",
          "swoopAmp": 22,
          "swoopSpeed": 2.9
        },
        {
          "x": 3820,
          "y": 350,
          "minX": 3795,
          "maxX": 3920,
          "speed": 76,
          "kind": "armored"
        }
      ],
      "carrots": [
        {
          "x": 480,
          "y": 345
        },
        {
          "x": 650,
          "y": 320
        },
        {
          "x": 895,
          "y": 260
        },
        {
          "x": 1190,
          "y": 330
        },
        {
          "x": 2100,
          "y": 230
        },
        {
          "x": 2735,
          "y": 325
        },
        {
          "x": 3640,
          "y": 290
        },
        {
          "x": 4195,
          "y": 195
        },
        {
          "x": 4370,
          "y": 155
        },
        {
          "x": 4580,
          "y": 245
        }
      ],
      "stars": [
        {
          "x": 1190,
          "y": 255
        },
        {
          "x": 2570,
          "y": 175
        },
        {
          "x": 4370,
          "y": 120
        }
      ],
      "hearts": [
        {
          "x": 1875,
          "y": 335
        },
        {
          "x": 3360,
          "y": 325
        }
      ]
    }
  ];

  // =========================================================================
  // Theme Palettes
  // =========================================================================
  const THEMES = {
    morning: {
      key: 'morning',
      skyTop: '#5ca9d6',
      skyMid: '#9fd4e8',
      skyBot: '#f8dfad',
      sunColor: '#fff3c4',
      sunGlow: 'rgba(255, 232, 160, 0.38)',
      farMountain: '#6c9ab0',
      midHill: '#4a7a63',
      pineBack: '#35604b',
      pineFront: '#284c3a',
      grassTop: '#64a348',
      grassEdge: '#477b34',
      dirt: '#6c4d36',
      dirtDark: '#523927',
      water: '#3d8cb8',
      waterFoam: '#9be0f7',
      ambientType: 'leaf',
      isNight: false,
    },
    sunset: {
      key: 'sunset',
      skyTop: '#4c3f6e',
      skyMid: '#c26b6e',
      skyBot: '#f5b578',
      sunColor: '#ffe0a3',
      sunGlow: 'rgba(255, 174, 102, 0.42)',
      farMountain: '#6b4d6d',
      midHill: '#4e4154',
      pineBack: '#383747',
      pineFront: '#262d36',
      grassTop: '#769141',
      grassEdge: '#536b2c',
      dirt: '#614132',
      dirtDark: '#472d22',
      water: '#4e6f8c',
      waterFoam: '#f5c396',
      ambientType: 'leaf',
      isNight: false,
    },
    night: {
      key: 'night',
      skyTop: '#0d1629',
      skyMid: '#182b47',
      skyBot: '#294563',
      sunColor: '#f6f2d8',
      sunGlow: 'rgba(235, 240, 210, 0.22)',
      farMountain: '#1b2e47',
      midHill: '#172b36',
      pineBack: '#12262b',
      pineFront: '#0d1d21',
      grassTop: '#3e7356',
      grassEdge: '#2a523e',
      dirt: '#47362c',
      dirtDark: '#33251e',
      water: '#1e4263',
      waterFoam: '#79b2d6',
      ambientType: 'firefly',
      isNight: true,
    },
  };

  // =========================================================================
  // Input Handling (Keyboard + Touch)
  // =========================================================================
  const keys = {
    left: false,
    right: false,
    jumpHeld: false,
    jumpPressed: false,
    throwPressed: false,
  };

  function onKeyDown(e) {
    // Ignore game hotkeys when typing in an input/textarea or in editor mode
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (state.mode === 'editor') return;

    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key)) {
      e.preventDefault();
    }
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = true;
    if (k === 'arrowright' || k === 'd') keys.right = true;
    if (k === ' ' || k === 'arrowup' || k === 'w') {
      if (!keys.jumpHeld) keys.jumpPressed = true;
      keys.jumpHeld = true;
    }
    if (k === 'f' || k === 'e' || k === 'x' || k === 'j' || k === 'shift') {
      keys.throwPressed = true;
    }
    if (k === 'r' && state.mode === 'playing') {
      if (state.customDef) loadLevelDef(state.customDef, true);
      else loadLevel(state.levelIndex, true, true);
    }
    if (k === 'm') {
      toggleMute();
    }
    if ((k === 'escape' || k === 'tab') && state.isPlaytesting && state.onExitPlaytest) {
      e.preventDefault();
      state.onExitPlaytest();
      return;
    }
    if ((k === 'enter' || k === ' ') && state.mode !== 'playing') {
      if (!ui.overlay.classList.contains('hidden')) {
        ui.btnPrimary.click();
      }
    }
  }

  function onKeyUp(e) {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = false;
    if (k === 'arrowright' || k === 'd') keys.right = false;
    if (k === ' ' || k === 'arrowup' || k === 'w') keys.jumpHeld = false;
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);

  function bindTouch(el, onDown, onUp) {
    const start = (e) => {
      e.preventDefault();
      el.classList.add('pressed');
      onDown();
    };
    const end = (e) => {
      e.preventDefault();
      el.classList.remove('pressed');
      onUp();
    };
    el.addEventListener('pointerdown', start);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', end);
  }

  bindTouch(ui.touchLeft, () => { keys.left = true; }, () => { keys.left = false; });
  bindTouch(ui.touchRight, () => { keys.right = true; }, () => { keys.right = false; });
  bindTouch(
    ui.touchJump,
    () => {
      if (!keys.jumpHeld) keys.jumpPressed = true;
      keys.jumpHeld = true;
    },
    () => { keys.jumpHeld = false; }
  );
  if (ui.touchThrow) {
    bindTouch(
      ui.touchThrow,
      () => { keys.throwPressed = true; },
      () => {}
    );
  }

  // =========================================================================
  // Game State
  // =========================================================================
  const state = {
    mode: 'title', // title | playing | level_clear | game_over | victory | editor
    levelIndex: 0,
    customDef: null,
    isPlaytesting: false,
    onExitPlaytest: null,
    playtestTrail: [],
    trailTimer: 0,
    editorRenderHook: null,
    time: 0,
    totalCarrots: 0,
    totalStars: 0,
    levelCarrots: 0,
    levelStars: 0,
    carrotAmmo: 0,
    levelStartAmmo: 0,
    emptyCarrotCooldown: 0,
    bellRegrowTimer: 0,
    cameraX: 0,
    shakeTime: 0,
    shakeMag: 0,
    bannerText: '',
    bannerTimer: 0,
    storyBeat: null,
    storyBeatQueue: [],
    armoredHintShown: false,
    level: null,
    player: null,
    projectiles: [],
    particles: [],
    ambient: [],
    starsSky: [],
    clouds: [],
  };

  // Pre-generate decorative sky elements
  for (let i = 0; i < 65; i++) {
    state.starsSky.push({
      x: Math.random() * VIEW_W,
      y: 18 + Math.random() * 230,
      r: 1 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 7; i++) {
    state.clouds.push({
      x: i * 180 + Math.random() * 60,
      y: 45 + Math.random() * 105,
      scale: 0.7 + Math.random() * 0.65,
      speed: 8 + Math.random() * 10,
    });
  }

  function createPlayer(spawn) {
    return {
      x: spawn.x,
      y: spawn.y,
      w: 36,
      h: 64,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      ridingPlatform: null,
      coyoteTimer: 0,
      jumpBuffer: 0,
      landTimer: 0,
      walkPhase: 0,
      idleTime: 0,
      throwTimer: 0,
      throwDuration: 0.36,
      throwSpawned: false,
      invulnTimer: 0,
      hp: 3,
      maxHp: 3,
      squashX: 1,
      squashY: 1,
      respawnX: spawn.x,
      respawnY: spawn.y,
    };
  }

  const campaign = {
    version: 1,
    builtinOverrides: {},
    customTypes: [],
    levels: LEVELS,
    loaded: false,
  };

  function applyCampaignData(data) {
    if (!data || !Array.isArray(data.levels) || !data.levels.length) return false;
    LEVELS.splice(0, LEVELS.length, ...data.levels.map((l) => JSON.parse(JSON.stringify(l))));
    campaign.version = data.version || 1;
    campaign.builtinOverrides = data.builtinOverrides ? JSON.parse(JSON.stringify(data.builtinOverrides)) : {};
    campaign.customTypes = Array.isArray(data.customTypes) ? JSON.parse(JSON.stringify(data.customTypes)) : [];
    campaign.levels = LEVELS;
    campaign.loaded = true;
    if (state.levelIndex >= LEVELS.length) state.levelIndex = 0;
    if (state.mode === 'title') {
      loadLevel(0, false);
    } else if (state.mode === 'playing' && !state.customDef) {
      updateHUD();
    }
    window.dispatchEvent(new CustomEvent('camping:campaign-loaded', { detail: campaign }));
    return true;
  }

  function cloneTypeDef(t) {
    if (!t || typeof t !== 'object') return t;
    return {
      ...t,
      sprite: t.sprite ? { ...t.sprite } : undefined,
      config: t.config ? { ...t.config } : undefined,
    };
  }

  function cloneBuiltinOverrides(map) {
    const out = {};
    if (!map) return out;
    for (const k of Object.keys(map)) {
      out[k] = cloneTypeDef(map[k]);
    }
    return out;
  }

  function buildRuntimeLevel(def) {
    const mergedBuiltins = {
      ...(campaign.builtinOverrides || {}),
      ...(def.builtinOverrides || {}),
    };
    const mergedCustomTypes = [];
    const seenTypeIds = new Set();
    for (const t of (def.customTypes || [])) {
      mergedCustomTypes.push(cloneTypeDef(t));
      seenTypeIds.add(t.id);
    }
    for (const t of (campaign.customTypes || [])) {
      if (!seenTypeIds.has(t.id)) {
        mergedCustomTypes.push(cloneTypeDef(t));
        seenTypeIds.add(t.id);
      }
    }
    const clonedBuiltins = cloneBuiltinOverrides(mergedBuiltins);
    const hydratedDef = {
      ...def,
      customTypes: mergedCustomTypes,
      builtinOverrides: clonedBuiltins,
    };
    return {
      ...hydratedDef,
      signs: (def.signs || []).map((s) => ({ ...s })),
      platforms: (def.platforms || []).map((p) => ({ ...p })),
      crumblePlatforms: (def.crumblePlatforms || []).map((c) => ({
        ...c,
        h: c.h || 24,
        oneWay: true,
        state: 'idle', // idle | shaking | fallen
        timer: 0,
        shakePhase: 0,
      })),
      windZones: (def.windZones || []).map((w) => ({
        ...w,
        fx: Number(w.fx) || 0,
        fy: Number(w.fy) || 0,
        phase: Math.random() * Math.PI * 2,
      })),
      switches: (def.switches || []).map((sw) => ({
        ...sw,
        active: false,
        ringAnim: 0,
        timer: 0,
        duration: Number(sw.duration) || 0,
      })),
      gates: (def.gates || []).map((g) => ({
        ...g,
        kind: g.kind || 'bridge', // bridge | door
        oneWay: g.kind === 'door' ? false : g.oneWay !== false,
        open: !!g.initiallyOpen,
        progress: g.initiallyOpen ? 1 : 0,
      })),
      boostRings: (def.boostRings || []).map((r) => ({
        ...r,
        radius: Number(r.radius) || 34,
        vx: Number(r.vx) || 0,
        vy: Number(r.vy) || -660,
        cooldown: 0,
        pulse: 0,
        phase: Math.random() * Math.PI * 2,
      })),
      fallingHazards: (def.fallingHazards || []).map((f) => ({
        ...f,
        baseX: f.x,
        baseY: f.y,
        triggerDist: Number(f.triggerDist) || 95,
        state: 'hanging', // hanging | shaking | falling | respawning
        timer: 0,
        vy: 0,
      })),
      storyBeats: (def.storyBeats || []).map((b) => ({
        ...b,
        triggered: false,
      })),
      movingPlatforms: (def.movingPlatforms || []).map((m) => ({
        ...m,
        baseX: m.x,
        baseY: m.y,
        prevX: m.x,
        prevY: m.y,
        phase: 0,
      })),
      mushrooms: (def.mushrooms || []).map((m) => ({ ...m, bounceAnim: 0 })),
      hazards: (def.hazards || []).map((h) => ({ ...h })),
      checkpoints: (def.checkpoints || []).map((c) => ({ ...c, active: false })),
      enemies: (def.enemies || []).map((e) => {
        const kind = e.kind || 'hedgehog';
        return {
          ...e,
          kind,
          baseY: e.y,
          vy: 0,
          hopTimer: 0.7 + Math.random() * 0.7,
          phase: (e.x * 0.02) % (Math.PI * 2),
          w: kind === 'swooper' ? 44 : 38,
          h: kind === 'swooper' ? 30 : 28,
          dir: 1,
          alive: true,
          squishTimer: 0,
          clinkTimer: 0,
        };
      }),
      carrots: (def.carrots || []).map((c) => ({ ...c, collected: false, bob: Math.random() * Math.PI * 2 })),
      stars: (def.stars || []).map((s) => ({ ...s, collected: false, bob: Math.random() * Math.PI * 2 })),
      hearts: (def.hearts || []).map((h) => ({ ...h, collected: false, bob: Math.random() * Math.PI * 2 })),
      customTypes: mergedCustomTypes,
      customObjects: buildRuntimeCustomObjects(hydratedDef),
      builtinOverrides: clonedBuiltins,
    };
  }

  function buildRuntimeCustomObjects(def) {
    const typeMap = new Map();
    for (const t of (def.customTypes || [])) {
      typeMap.set(t.id, t);
    }
    const list = [];
    for (const inst of (def.customObjects || [])) {
      const typeDef = typeMap.get(inst.typeId);
      if (!typeDef) continue;
      const meta = CUSTOM_TYPE_META[typeDef.kind] || CUSTOM_TYPE_META.decoration;
      const cfg = { ...meta.defaults, ...(typeDef.config || {}), ...(inst.config || {}) };
      const sp = typeDef.sprite || {};
      const w = Math.max(16, Number(inst.w || sp.drawW || meta.defaultW));
      const h = Math.max(16, Number(inst.h || sp.drawH || meta.defaultH));
      const range = Math.max(20, Number(cfg.patrolRange) || 140);
      const minX = inst.minX !== undefined ? inst.minX : Math.max(0, inst.x - range * 0.5);
      const rawMaxX = inst.maxX !== undefined ? inst.maxX : Math.min(def.width || 3200, inst.x + w + range * 0.5);
      const maxX = Math.max(minX + w, rawMaxX);
      list.push({
        id: inst.id,
        typeId: inst.typeId,
        typeDef,
        kind: typeDef.kind,
        x: inst.x,
        y: inst.y,
        baseX: inst.x,
        baseY: inst.y,
        prevX: inst.x,
        prevY: inst.y,
        w,
        h,
        cfg,
        dir: 1,
        vy: 0,
        minX,
        maxX,
        phase: (inst.x * 0.017) % (Math.PI * 2),
        alive: true,
        collected: false,
        hp: Math.max(1, Number(cfg.hp) || 1),
        maxHp: Math.max(1, Number(cfg.hp) || 1),
        hurtTimer: 0,
        squishTimer: 0,
        bounceAnim: 0,
        actionTimer: 0,
        hopTimer: Math.max(0.5, Number(cfg.hopInterval) || 1.8) * 0.6,
        isCustom: true,
      });
    }
    return list;
  }

  function loadLevelDef(def, isCustom = false, resetAmmo = false) {
    state.customDef = isCustom ? def : null;
    state.levelCarrots = 0;
    state.levelStars = 0;
    if (isCustom || resetAmmo) {
      state.carrotAmmo = isCustom ? 0 : state.levelStartAmmo;
    } else {
      state.levelStartAmmo = state.carrotAmmo;
    }
    state.emptyCarrotCooldown = 0;
    state.bellRegrowTimer = 0;
    state.level = buildRuntimeLevel(def);
    state.player = createPlayer(def.spawn);
    state.cameraX = Math.max(0, Math.min((def.width || VIEW_W) - VIEW_W, def.spawn.x - VIEW_W * 0.35));
    state.projectiles = [];
    state.particles = [];
    state.ambient = [];
    if (state.isPlaytesting) {
      state.playtestTrail = [];
      state.trailTimer = 0;
    }

    const theme = THEMES[def.theme] || THEMES.morning;
    const count = theme.ambientType === 'firefly' ? 32 : 18;
    for (let i = 0; i < count; i++) {
      state.ambient.push({
        x: Math.random() * def.width,
        y: 60 + Math.random() * 340,
        vx: theme.ambientType === 'firefly' ? (Math.random() - 0.5) * 20 : -15 - Math.random() * 20,
        vy: theme.ambientType === 'firefly' ? (Math.random() - 0.5) * 14 : 12 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        size: 2.5 + Math.random() * 3,
      });
    }

    state.bannerText = isCustom ? (def.name || 'Custom Trail') : `Trail ${state.levelIndex + 1}: ${def.name}`;
    state.bannerTimer = 2.4;
    state.storyBeat = null;
    state.storyBeatQueue = [];
    updateHUD();
  }

  function loadLevel(index, keepTotals = true, isRetry = false) {
    const def = LEVELS[index];
    state.levelIndex = index;
    state.isPlaytesting = false;
    if (!keepTotals && index === 0) {
      state.totalCarrots = 0;
      state.totalStars = 0;
      state.carrotAmmo = 0;
      state.levelStartAmmo = 0;
    }
    loadLevelDef(def, false, isRetry);
  }

  function updateHUD() {
    const p = state.player;
    ui.levelText.textContent = state.customDef ? 'Custom' : `${state.levelIndex + 1} / ${LEVELS.length}`;
    ui.carrotsText.textContent = String(state.carrotAmmo);
    if (ui.hudCarrots) {
      ui.hudCarrots.classList.toggle('is-empty', state.carrotAmmo <= 0);
    }
    if (ui.touchThrow) {
      ui.touchThrow.classList.toggle('is-empty', state.carrotAmmo <= 0);
    }
    const customStarsCount = state.level
      ? (state.level.customObjects || []).filter((o) => o.kind === 'collectible' && o.cfg.effect === 'star').length
      : 0;
    ui.starsText.textContent = `${state.levelStars} / ${state.level ? state.level.stars.length + customStarsCount : 3}`;

    const overrides = (state.level && state.level.builtinOverrides) || campaign.builtinOverrides || {};
    const carrotOv = overrides.carrot;
    if (ui.hudCarrotImg && carrotOv && carrotOv.sprite && carrotOv.sprite.src) {
      ui.hudCarrotImg.src = carrotOv.sprite.src;
    }
    const starOv = overrides.star;
    if (ui.hudStarImg && starOv && starOv.sprite && starOv.sprite.src) {
      ui.hudStarImg.src = starOv.sprite.src;
    }
    const heartOv = overrides.heart;
    const heartSrc = (heartOv && heartOv.sprite && heartOv.sprite.src) || './assets/heart.png';

    if (p) {
      let html = '';
      for (let i = 0; i < p.maxHp; i++) {
        html += `<img class="hud-heart-img ${i < p.hp ? 'heart-full' : 'heart-empty'}" src="${heartSrc}" alt="" aria-hidden="true" />`;
      }
      ui.heartsDisplay.innerHTML = html;
    }
  }

  // =========================================================================
  // Particles & Juice
  // =========================================================================
  function spawnParticles(x, y, count, color, speed = 120, life = 0.45, gravity = 320, size = 4) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        life,
        maxLife: life,
        color,
        gravity,
        size: size * (0.65 + Math.random() * 0.6),
      });
    }
  }

  function addShake(mag, dur = 0.18) {
    state.shakeMag = Math.max(state.shakeMag, mag);
    state.shakeTime = Math.max(state.shakeTime, dur);
  }

  // =========================================================================
  // Expedition Progress & Story Helpers
  // =========================================================================
  const PROGRESS_KEY = 'camping_adventure_progress_v1';

  function loadProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            cleared: parsed.cleared && typeof parsed.cleared === 'object' ? parsed.cleared : {},
          };
        }
      }
    } catch (_) {}
    return { cleared: {} };
  }

  const progress = loadProgress();

  function saveProgress() {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch (_) {}
  }

  function recordLevelClear(index, stars, maxStars, carrots) {
    const prev = progress.cleared[index] || { stars: 0, maxStars, carrots: 0 };
    progress.cleared[index] = {
      stars: Math.max(prev.stars || 0, stars),
      maxStars,
      carrots: Math.max(prev.carrots || 0, carrots),
    };
    saveProgress();
  }

  function triggerStoryBeat(beat) {
    if (!beat || !beat.text) return;
    const item = {
      text: beat.text,
      timer: beat.duration || 3.8,
      maxTimer: beat.duration || 3.8,
    };
    if (!state.storyBeat) {
      state.storyBeat = item;
      sfx.story();
    } else {
      state.storyBeatQueue.push(item);
    }
  }

  function isTrailUnlocked(idx) {
    if (idx <= 0) return true;
    return Boolean(progress.cleared[idx - 1] || progress.cleared[idx]);
  }

  // Hand-placed scenic coordinates along the winding Pinewood National Park expedition map (820 x 410)
  const MAP_NODE_COORDS = [
    // Chapter 1: The Valley Trail (bottom-left green meadow)
    { x: 76, y: 318 },   // 1. Pine Trailhead
    { x: 182, y: 292 },  // 2. Whispering Woods
    { x: 282, y: 326 },  // 3. Starlight Summit
    // Chapter 2: The Timber Gorge (creek & bluffs)
    { x: 392, y: 304 },  // 4. Rickety Ravine
    { x: 500, y: 274 },  // 5. Breezy Bluff
    { x: 614, y: 310 },  // 6. Belltower Creek
    // Chapter 3: The Whispering Canopy (twilight redwoods)
    { x: 726, y: 248 },  // 7. Owl's Perch
    { x: 616, y: 184 },  // 8. Firefly Hollow
    { x: 482, y: 180 },  // 9. Pinecone Pass
    { x: 344, y: 192 },  // 10. Canopy Crossroads
    // Chapter 4: Ascent to Aurora Peak (northern lights ridge)
    { x: 218, y: 122 },  // 11. Gale Ridge
    { x: 438, y: 102 },  // 12. Lantern Ascent
    { x: 696, y: 80 },   // 13. Aurora Peak (Grand Hearth)
  ];

  function getMapNodePos(idx, total) {
    if (idx < MAP_NODE_COORDS.length) return MAP_NODE_COORDS[idx];
    // Graceful fallback if extra custom trails are added to campaign.json
    const extra = idx - MAP_NODE_COORDS.length + 1;
    return {
      x: Math.max(70, Math.min(760, 696 - extra * 75)),
      y: Math.max(48, 80 + (extra % 2) * 32),
    };
  }

  function escapeSvgText(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function getHudSpriteSrc(key, fallback) {
    const overrides = (state.level && state.level.builtinOverrides) || campaign.builtinOverrides || {};
    const ov = overrides[key];
    return (ov && ov.sprite && ov.sprite.src) || fallback;
  }

  function hudIconHtml(key) {
    if (key === 'carrot') {
      const src = getHudSpriteSrc('carrot', './assets/default-carrot.png');
      return `<img class="hud-sprite-icon hud-carrot-icon" src="${src}" alt="" aria-hidden="true" />`;
    }
    const src = getHudSpriteSrc('star', './assets/default-star.png');
    return `<img class="hud-sprite-icon hud-star-icon" src="${src}" alt="" aria-hidden="true" />`;
  }

  function openTrailsModal() {
    if (!ui.trailsModal || !ui.trailsMapStage) return;
    sfx.uiClick();

    const totalCleared = Object.keys(progress.cleared).filter((k) => Number(k) < LEVELS.length).length;
    const totalStarsEarned = LEVELS.reduce((acc, _, idx) => acc + ((progress.cleared[idx] && progress.cleared[idx].stars) || 0), 0);
    const totalStarsMax = LEVELS.reduce((acc, l) => acc + (l.stars ? l.stars.length : 0), 0);
    if (ui.trailsSummary) {
      ui.trailsSummary.innerHTML = `${totalCleared} / ${LEVELS.length} Trails Cleared &nbsp;&bull;&nbsp; ${hudIconHtml('star')} ${totalStarsEarned} / ${totalStarsMax} Marshmallows`;
    }

    // Determine active trail focus (current trail if unlocked, otherwise highest unlocked trail)
    let highestUnlocked = 0;
    for (let i = 0; i < LEVELS.length; i++) {
      if (isTrailUnlocked(i)) highestUnlocked = i;
    }
    let selectedIdx = (!state.customDef && isTrailUnlocked(state.levelIndex)) ? state.levelIndex : highestUnlocked;

    const coords = LEVELS.map((_, i) => getMapNodePos(i, LEVELS.length));

    // Build smooth quadratic path segments between consecutive trails
    let pathSegmentsSvg = '';
    for (let i = 0; i < coords.length - 1; i++) {
      const a = coords[i];
      const b = coords[i + 1];
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5 + (i % 2 === 0 ? -16 : 16);
      const segUnlocked = isTrailUnlocked(i + 1);
      const d = `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
      if (segUnlocked) {
        pathSegmentsSvg += `
          <path d="${d}" fill="none" stroke="rgba(242, 184, 87, 0.28)" stroke-width="10" stroke-linecap="round" />
          <path d="${d}" fill="none" stroke="#f2b857" stroke-width="3.6" stroke-dasharray="8 6" stroke-linecap="round" />
        `;
      } else {
        pathSegmentsSvg += `
          <path d="${d}" fill="none" stroke="rgba(195, 210, 198, 0.24)" stroke-width="3" stroke-dasharray="5 7" stroke-linecap="round" />
        `;
      }
    }

    // Decorative mini pines across the map regions
    const pineSpots = [
      [36, 376, 0.9], [124, 368, 0.85], [225, 372, 0.95], [336, 366, 0.8],
      [130, 275, 0.75], [248, 286, 0.7], [442, 355, 0.85], [556, 365, 0.9],
      [674, 358, 0.85], [765, 326, 0.95], [770, 224, 0.8], [678, 228, 0.78],
      [554, 232, 0.82], [412, 236, 0.78], [282, 238, 0.85], [156, 202, 0.82],
      [96, 250, 0.9], [54, 178, 0.75], [312, 146, 0.72], [546, 134, 0.72],
    ];
    const pinesSvg = pineSpots.map(([px, py, s]) => `
      <g transform="translate(${px},${py}) scale(${s})" opacity="0.58">
        <polygon points="0,-20 -10,-4 -5,-4 -13,8 13,8 5,-4 10,-4" fill="#183428" />
        <rect x="-2" y="8" width="4" height="5" fill="#3a281d" />
      </g>
    `).join('');

    // Build interactive node pins
    const nodesSvg = LEVELS.map((lvl, idx) => {
      const pos = coords[idx];
      const rec = progress.cleared[idx];
      const unlocked = isTrailUnlocked(idx);
      const isCurrent = idx === selectedIdx;
      const isNextTarget = unlocked && !rec;
      const starMax = lvl.stars ? lvl.stars.length : 3;
      const earned = rec ? rec.stars : 0;
      const labelAbove = idx === 2 || idx === 5 || idx === 12;
      const labelY = labelAbove ? -26 : 31;
      const starsY = labelAbove ? 26 : 44;

      const fill = rec ? '#3d7c52' : unlocked ? '#d9862b' : '#2b3933';
      const stroke = rec ? '#ffd97a' : unlocked ? '#fff0ba' : 'rgba(205, 220, 210, 0.35)';
      const textFill = unlocked ? '#fff8e8' : 'rgba(215, 226, 218, 0.55)';
      const shortName = lvl.name.length > 17 ? `${lvl.name.slice(0, 16)}…` : lvl.name;

      return `
        <g class="map-node ${rec ? 'cleared' : ''} ${unlocked ? 'unlocked' : 'locked'} ${isCurrent ? 'selected' : ''}"
           data-trail-idx="${idx}" tabindex="${unlocked ? '0' : '-1'}" role="button"
           aria-label="Trail ${idx + 1}: ${escapeSvgText(lvl.name)}${unlocked ? '' : ' (Locked)'}"
           transform="translate(${pos.x}, ${pos.y})">
          ${(isNextTarget || isCurrent) && unlocked ? `<circle class="map-pulse-ring" r="21" fill="none" stroke="#ffd873" stroke-width="2.5" />` : ''}
          ${idx === LEVELS.length - 1 ? `<circle r="27" fill="rgba(122, 232, 185, 0.16)" />` : ''}
          <g class="node-ring">
            <circle r="17" fill="${fill}" stroke="${stroke}" stroke-width="${isCurrent ? 3.2 : 2.2}" />
            ${unlocked
              ? `<text y="1" text-anchor="middle" dominant-baseline="middle" font-size="13" font-weight="800" fill="${textFill}">${idx + 1}</text>`
              : `<text y="1" text-anchor="middle" dominant-baseline="middle" font-size="13" fill="${textFill}">🔒</text>`
            }
          </g>
          ${isCurrent && unlocked ? `
            <g transform="translate(16, -16)">
              <g class="map-pip-marker">
                <circle r="10" fill="#203126" stroke="#ffd873" stroke-width="1.6" />
                <text y="1" text-anchor="middle" dominant-baseline="middle" font-size="11">🎒</text>
              </g>
            </g>
          ` : ''}
          <rect x="-52" y="${labelY - 9}" width="104" height="15" rx="7" fill="rgba(14, 22, 18, 0.78)" />
          <text y="${labelY + 1}" text-anchor="middle" dominant-baseline="middle" font-size="9.5" font-weight="700" fill="${unlocked ? '#f7efe0' : '#96a69c'}">${escapeSvgText(shortName)}</text>
          ${unlocked ? `
            <text y="${starsY}" text-anchor="middle" dominant-baseline="middle" font-size="9.5" letter-spacing="1" fill="#ffe270">${'★'.repeat(earned)}${'☆'.repeat(Math.max(0, starMax - earned))}</text>
          ` : ''}
        </g>
      `;
    }).join('');

    ui.trailsMapStage.innerHTML = `
      <svg class="trails-map-svg" viewBox="0 0 820 410" preserveAspectRatio="xMidYMid meet" aria-label="Pinewood National Park Trail Map">
        <defs>
          <linearGradient id="mapBgGrad" x1="0" y1="1" x2="0.8" y2="0">
            <stop offset="0%" stop-color="#233b2c" />
            <stop offset="48%" stop-color="#1e312c" />
            <stop offset="80%" stop-color="#192838" />
            <stop offset="100%" stop-color="#141e33" />
          </linearGradient>
          <linearGradient id="auroraGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#4be3a8" stop-opacity="0" />
            <stop offset="35%" stop-color="#56ebb2" stop-opacity="0.34" />
            <stop offset="68%" stop-color="#9e87ff" stop-opacity="0.28" />
            <stop offset="100%" stop-color="#ffe27a" stop-opacity="0" />
          </linearGradient>
          <linearGradient id="riverGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#2c6f94" stop-opacity="0.72" />
            <stop offset="100%" stop-color="#205270" stop-opacity="0.55" />
          </linearGradient>
        </defs>

        <!-- Base Topographic Map Terrain -->
        <rect width="820" height="410" fill="url(#mapBgGrad)" />

        <!-- Subtle Elevation Contours -->
        <path d="M -20 390 Q 170 330 350 375 T 840 330 L 840 420 L -20 420 Z" fill="rgba(76, 134, 82, 0.16)" />
        <path d="M -20 260 Q 220 215 440 250 T 840 215" fill="none" stroke="rgba(247, 239, 224, 0.08)" stroke-width="1.5" />
        <path d="M -20 175 Q 240 130 480 160 T 840 120" fill="none" stroke="rgba(247, 239, 224, 0.08)" stroke-width="1.5" />

        <!-- Northern Lights Aurora over Aurora Peak -->
        <path d="M 350 42 Q 490 5 610 38 T 810 18 L 810 66 Q 660 85 550 56 T 350 76 Z" fill="url(#auroraGrad)" />

        <!-- Mountain Peaks Silhouette (Chapter 4 Ridge) -->
        <polygon points="150,152 218,86 286,152" fill="#23374a" opacity="0.75" />
        <polygon points="218,86 200,108 216,104 234,109" fill="#dceaf5" opacity="0.55" />
        <polygon points="365,142 440,64 515,142" fill="#22354a" opacity="0.82" />
        <polygon points="440,64 418,90 438,85 460,92" fill="#e2eff8" opacity="0.6" />
        <polygon points="602,135 696,28 790,135" fill="#263c54" opacity="0.88" />
        <polygon points="696,28 666,64 694,56 724,65" fill="#eef6fc" opacity="0.72" />

        <!-- Twinkling Summit Stars -->
        <g fill="#fff6d4" opacity="0.75">
          <circle cx="95" cy="48" r="1.4" /><circle cx="164" cy="34" r="1.7" />
          <circle cx="305" cy="40" r="1.3" /><circle cx="524" cy="36" r="1.8" />
          <circle cx="615" cy="24" r="1.4" /><circle cx="775" cy="46" r="1.9" />
          <circle cx="752" cy="74" r="1.2" /><circle cx="272" cy="64" r="1.2" />
        </g>

        <!-- Winding Timber Gorge Creek -->
        <path d="M 332 412 C 345 352, 438 358, 456 305 C 474 252, 565 268, 632 308 C 675 334, 718 355, 760 412"
              fill="none" stroke="url(#riverGrad)" stroke-width="18" stroke-linecap="round" />
        <path d="M 332 412 C 345 352, 438 358, 456 305 C 474 252, 565 268, 632 308 C 675 334, 718 355, 760 412"
              fill="none" stroke="rgba(182, 232, 255, 0.25)" stroke-width="2" stroke-dasharray="10 10" />

        <!-- Pine Clusters -->
        ${pinesSvg}

        <!-- Region Labels -->
        <text x="52" y="395" font-size="10.5" font-weight="800" letter-spacing="1.4" fill="rgba(184, 224, 176, 0.58)">CH. 1 • VALLEY TRAIL</text>
        <text x="415" y="395" font-size="10.5" font-weight="800" letter-spacing="1.4" fill="rgba(242, 198, 134, 0.62)">CH. 2 • TIMBER GORGE</text>
        <text x="515" y="152" font-size="10.5" font-weight="800" letter-spacing="1.4" fill="rgba(184, 212, 242, 0.58)">CH. 3 • WHISPERING CANOPY</text>
        <text x="615" y="22" font-size="10.5" font-weight="800" letter-spacing="1.4" fill="rgba(148, 245, 206, 0.78)">CH. 4 • AURORA PEAK</text>

        <!-- Compass Rose -->
        <g transform="translate(56, 56)" opacity="0.58">
          <circle r="22" fill="rgba(15, 24, 20, 0.55)" stroke="rgba(242, 184, 87, 0.5)" stroke-width="1.4" />
          <polygon points="0,-16 4,-3 0,-6 -4,-3" fill="#f2b857" />
          <polygon points="0,16 4,3 0,6 -4,3" fill="#c7bda8" />
          <polygon points="16,0 3,4 6,0 3,-4" fill="#c7bda8" />
          <polygon points="-16,0 -3,4 -6,0 -3,-4" fill="#c7bda8" />
          <text y="-25" text-anchor="middle" font-size="9" font-weight="800" fill="#f2b857">N</text>
        </g>

        <!-- Trail Path Segments -->
        ${pathSegmentsSvg}

        <!-- Interactive Trail Nodes -->
        ${nodesSvg}
      </svg>
    `;

    function updateMapInspector(idx) {
      const lvl = LEVELS[idx];
      if (!lvl) return;
      const unlocked = isTrailUnlocked(idx);
      const rec = progress.cleared[idx];
      const starMax = lvl.stars ? lvl.stars.length : 3;
      const earned = rec ? rec.stars : 0;
      const themeIcon = lvl.theme === 'night' ? '🌙' : lvl.theme === 'sunset' ? '🌇' : '☀️';

      if (ui.mapInspChapter) ui.mapInspChapter.textContent = lvl.chapter || 'Pinewood Expedition';
      if (ui.mapInspTitle) ui.mapInspTitle.textContent = `${themeIcon} Trail ${idx + 1}: ${lvl.name}`;
      if (ui.mapInspSub) {
        if (unlocked) {
          ui.mapInspSub.textContent = lvl.subtitle || '';
        } else {
          const prev = LEVELS[idx - 1];
          ui.mapInspSub.textContent = `🔒 Locked — Clear Trail ${idx} (${prev ? prev.name : 'previous trail'}) to unlock`;
        }
      }
      if (ui.mapInspStars) {
        if (unlocked) {
          const starSrc = getHudSpriteSrc('star', './assets/default-star.png');
          let sHtml = '';
          for (let s = 0; s < starMax; s++) {
            sHtml += `<img class="hud-sprite-icon hud-star-icon ${s < earned ? '' : 'is-unearned'}" src="${starSrc}" alt="" aria-hidden="true" />`;
          }
          ui.mapInspStars.innerHTML = sHtml;
        } else {
          ui.mapInspStars.textContent = '🔒';
        }
      }
      if (ui.mapInspPlay) {
        ui.mapInspPlay.disabled = !unlocked;
        ui.mapInspPlay.textContent = unlocked ? (rec ? 'Replay Trail →' : 'Hike Trail →') : 'Locked';
        ui.mapInspPlay.onclick = () => {
          if (!unlocked) return;
          launchTrailFromMap(idx);
        };
      }

      ui.trailsMapStage.querySelectorAll('.map-node').forEach((el) => {
        el.classList.toggle('selected', Number(el.getAttribute('data-trail-idx')) === idx);
      });
    }

    function launchTrailFromMap(idx) {
      if (!isTrailUnlocked(idx) || !LEVELS[idx]) return;
      sfx.ensure();
      sfx.uiClick();
      closeTrailsModal();
      loadLevel(idx, false);
      state.mode = 'playing';
      hideOverlay();
      ensureLoopRunning();
    }

    ui.trailsMapStage.querySelectorAll('.map-node').forEach((nodeEl) => {
      const idx = Number(nodeEl.getAttribute('data-trail-idx'));
      nodeEl.addEventListener('mouseenter', () => {
        selectedIdx = idx;
        updateMapInspector(idx);
      });
      nodeEl.addEventListener('focus', () => {
        selectedIdx = idx;
        updateMapInspector(idx);
      });
      nodeEl.addEventListener('click', () => {
        selectedIdx = idx;
        updateMapInspector(idx);
        if (isTrailUnlocked(idx)) {
          launchTrailFromMap(idx);
        } else {
          sfx.ensure();
          sfx.locked();
          nodeEl.classList.remove('shake');
          void nodeEl.offsetWidth;
          nodeEl.classList.add('shake');
        }
      });
      nodeEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (isTrailUnlocked(idx)) launchTrailFromMap(idx);
        }
      });
    });

    updateMapInspector(selectedIdx);
    ui.trailsModal.classList.remove('hidden');
  }

  function closeTrailsModal() {
    if (ui.trailsModal) ui.trailsModal.classList.add('hidden');
  }

  if (ui.btnTrails) {
    ui.btnTrails.addEventListener('click', () => {
      if (state.mode === 'editor') return;
      openTrailsModal();
    });
  }
  if (ui.trailsClose) {
    ui.trailsClose.addEventListener('click', closeTrailsModal);
  }
  if (ui.trailsModal) {
    ui.trailsModal.addEventListener('click', (e) => {
      if (e.target === ui.trailsModal) closeTrailsModal();
    });
  }

  // =========================================================================
  // Overlays & Controls
  // =========================================================================
  function showOverlay({ badge, title, desc, story = '', primaryLabel, onPrimary, secondaryLabel, onSecondary, showLegend = false, stats = null }) {
    ui.overlayBadge.textContent = badge;
    ui.overlayTitle.textContent = title;
    ui.overlayDesc.textContent = desc;
    if (ui.overlayStory) {
      if (story) {
        ui.overlayStory.textContent = story;
        ui.overlayStory.classList.remove('hidden');
      } else {
        ui.overlayStory.textContent = '';
        ui.overlayStory.classList.add('hidden');
      }
    }
    ui.controlsLegend.classList.toggle('hidden', !showLegend);

    if (stats && stats.length) {
      ui.overlayStats.innerHTML = stats.map((s) => `<div class="stat-chip">${s}</div>`).join('');
      ui.overlayStats.classList.remove('hidden');
    } else {
      ui.overlayStats.classList.add('hidden');
    }

    ui.btnPrimary.textContent = primaryLabel;
    ui.btnPrimary.onclick = () => {
      sfx.ensure();
      onPrimary();
    };

    if (secondaryLabel && onSecondary) {
      ui.btnSecondary.textContent = secondaryLabel;
      ui.btnSecondary.classList.remove('hidden');
      ui.btnSecondary.onclick = () => {
        sfx.ensure();
        onSecondary();
      };
    } else {
      ui.btnSecondary.classList.add('hidden');
    }

    ui.overlay.classList.remove('hidden');
    requestRender();
  }

  function hideOverlay() {
    ui.overlay.classList.add('hidden');
    ensureLoopRunning();
  }

  function startNewGame() {
    state.totalCarrots = 0;
    state.totalStars = 0;
    state.carrotAmmo = 0;
    state.levelStartAmmo = 0;
    loadLevel(0, false);
    state.mode = 'playing';
    hideOverlay();
    ensureLoopRunning();
  }

  function toggleMute() {
    sfx.muted = !sfx.muted;
    ui.btnMute.innerHTML = sfx.muted ? '&#128263;' : '&#128266;';
  }

  ui.btnMute.addEventListener('click', toggleMute);
  ui.btnRestart.addEventListener('click', () => {
    if (state.mode === 'playing') {
      if (state.customDef) loadLevelDef(state.customDef, true);
      else loadLevel(state.levelIndex, true, true);
    } else if (state.mode !== 'editor') {
      startNewGame();
    }
  });

  // Initial Title Screen
  loadLevel(0, false);
  showOverlay({
    badge: '13 WOODLAND TRAILS',
    title: 'Camping Adventure',
    desc: 'The big wind blew away the campfire sparks! Help Pip hike through 13 cozy trails, collect carrots and golden marshmallows, and light the big campfire on Aurora Peak.',
    story: '“Time to pack my backpack and head for Aurora Peak!” — Pip',
    primaryLabel: 'Start Hiking',
    onPrimary: startNewGame,
    secondaryLabel: 'Trail Map',
    onSecondary: openTrailsModal,
    showLegend: true,
  });

  // =========================================================================
  // Physics & Update Loop (Fixed 60Hz Step)
  // =========================================================================
  const GRAVITY = 1580;
  const MOVE_ACCEL = 2200;
  const AIR_ACCEL = 1550;
  const MAX_SPEED = 275;
  const FRICTION = 1950;
  const JUMP_VEL = 595;

  function hurtPlayer(knockDir = 0) {
    const p = state.player;
    if (p.invulnTimer > 0) return;
    p.hp -= 1;
    p.invulnTimer = 1.35;
    p.vx = knockDir !== 0 ? knockDir * 240 : -p.facing * 200;
    p.vy = -340;
    p.grounded = false;
    sfx.hurt();
    addShake(7, 0.22);
    spawnParticles(p.x + p.w / 2, p.y + p.h / 2, 14, '#f26a4f', 160, 0.5);
    updateHUD();

    if (p.hp <= 0) {
      state.mode = 'game_over';
      if (state.isPlaytesting && state.onExitPlaytest) {
        showOverlay({
          badge: 'PLAYTEST ENDED',
          title: 'Out of Energy!',
          desc: 'Jump back into the editor to tweak your trail, or try the run again.',
          primaryLabel: 'Back to Editor',
          onPrimary: () => {
            hideOverlay();
            state.onExitPlaytest();
          },
          secondaryLabel: 'Retry Playtest',
          onSecondary: () => {
            loadLevelDef(state.customDef, true);
            state.mode = 'playing';
            hideOverlay();
          },
        });
        return;
      }
      showOverlay({
        badge: 'OUT OF ENERGY',
        title: 'Time for a Trail Nap!',
        desc: 'Those forest hazards packed a punch. Dust off your backpack and give the trail another go!',
        primaryLabel: 'Retry Trail',
        onPrimary: () => {
          if (state.customDef) loadLevelDef(state.customDef, true);
          else loadLevel(state.levelIndex, true, true);
          state.mode = 'playing';
          hideOverlay();
        },
        secondaryLabel: state.customDef ? 'Open in Editor' : 'Restart From Trail 1',
        onSecondary: () => {
          if (state.customDef && window.CampingEditor) {
            hideOverlay();
            window.CampingEditor.openWithDef(state.customDef);
          } else {
            startNewGame();
          }
        },
      });
    }
  }

  function respawnAtCheckpoint() {
    const p = state.player;
    p.hp -= 1;
    sfx.hurt();
    addShake(6, 0.2);
    updateHUD();

    if (p.hp <= 0) {
      state.mode = 'game_over';
      if (state.isPlaytesting && state.onExitPlaytest) {
        showOverlay({
          badge: 'PLAYTEST ENDED',
          title: 'Splash! Backpack Soaked!',
          desc: 'Want to adjust that jump in the editor or retry the playtest?',
          primaryLabel: 'Back to Editor',
          onPrimary: () => {
            hideOverlay();
            state.onExitPlaytest();
          },
          secondaryLabel: 'Retry Playtest',
          onSecondary: () => {
            loadLevelDef(state.customDef, true);
            state.mode = 'playing';
            hideOverlay();
          },
        });
        return;
      }
      showOverlay({
        badge: 'TUMBLED IN THE STREAM',
        title: 'Splash! Backpack Soaked!',
        desc: 'You slipped off the woodland trail. Dry off by the fire and try this trail again!',
        primaryLabel: 'Retry Trail',
        onPrimary: () => {
          if (state.customDef) loadLevelDef(state.customDef, true);
          else loadLevel(state.levelIndex, true, true);
          state.mode = 'playing';
          hideOverlay();
        },
        secondaryLabel: state.customDef ? 'Open in Editor' : 'Restart From Trail 1',
        onSecondary: () => {
          if (state.customDef && window.CampingEditor) {
            hideOverlay();
            window.CampingEditor.openWithDef(state.customDef);
          } else {
            startNewGame();
          }
        },
      });
      return;
    }

    p.x = p.respawnX;
    p.y = p.respawnY - 12;
    p.vx = 0;
    p.vy = 0;
    p.invulnTimer = 1.25;
    spawnParticles(p.x + p.w / 2, p.y + p.h / 2, 16, '#ffe596', 140, 0.55);
  }

  function completeLevel() {
    state.totalCarrots += state.levelCarrots;
    state.totalStars += state.levelStars;
    sfx.victory();
    spawnParticles(state.level.goal.x, state.level.goal.y - 45, 28, '#ffcf66', 210, 0.85, 220, 5);
    updateHUD();

    if (state.customDef) {
      state.mode = 'victory';
      const fromEd = state.isPlaytesting && state.onExitPlaytest;
      showOverlay({
        badge: fromEd ? 'PLAYTEST CLEARED!' : 'CUSTOM TRAIL CLEARED!',
        title: `${state.level.name || 'Custom Trail'} Complete!`,
        desc: fromEd
          ? 'Your custom trail is beatable! Head back to the editor to keep building or share it with friends.'
          : 'You made it to camp on this custom trail! Want to replay it or remix it in the Level Editor?',
        primaryLabel: fromEd ? 'Back to Editor' : 'Play Again',
        onPrimary: () => {
          hideOverlay();
          if (fromEd) {
            state.onExitPlaytest();
          } else {
            loadLevelDef(state.customDef, true);
            state.mode = 'playing';
          }
        },
        secondaryLabel: fromEd ? 'Replay Playtest' : 'Remix in Editor',
        onSecondary: () => {
          hideOverlay();
          if (fromEd) {
            loadLevelDef(state.customDef, true);
            state.mode = 'playing';
          } else if (window.CampingEditor) {
            window.CampingEditor.openWithDef(state.customDef);
          }
        },
        stats: [
          `${hudIconHtml('carrot')} ${state.levelCarrots} Carrots`,
          `${hudIconHtml('star')} ${state.levelStars} / ${state.level.stars.length + (state.level.customObjects || []).filter((o) => o.kind === 'collectible' && o.cfg.effect === 'star').length} Marshmallows`,
        ],
      });
      return;
    }

    const levelMaxStars = state.level.stars.length + (state.level.customObjects || []).filter((o) => o.kind === 'collectible' && o.cfg.effect === 'star').length;
    recordLevelClear(state.levelIndex, state.levelStars, levelMaxStars, state.levelCarrots);

    const isLast = state.levelIndex >= LEVELS.length - 1;
    if (isLast) {
      state.mode = 'victory';
      const maxStars = LEVELS.reduce((acc, l) => acc + l.stars.length, 0);
      showOverlay({
        badge: 'ADVENTURE COMPLETE!',
        title: 'You Reached Aurora Peak!',
        desc: 'The big summit campfire is glowing warm and bright under the northern lights. Time to rest and roast golden marshmallows!',
        story: state.level.storyOutro || '“I made it all the way to the top! Best camping trip ever!” — Pip',
        primaryLabel: 'Play Again',
        onPrimary: startNewGame,
        secondaryLabel: 'Trail Map',
        onSecondary: openTrailsModal,
        stats: [
          `${hudIconHtml('carrot')} ${state.totalCarrots} Carrots`,
          `${hudIconHtml('star')} ${state.totalStars} / ${maxStars} Marshmallows`,
        ],
      });
    } else {
      state.mode = 'level_clear';
      const next = LEVELS[state.levelIndex + 1];
      const nextChapterNote = next.chapter && next.chapter !== state.level.chapter
        ? `Entering ${next.chapter} — `
        : '';
      showOverlay({
        badge: `TRAIL ${state.levelIndex + 1} / ${LEVELS.length} CLEARED`,
        title: `Camp Made at ${state.level.name}!`,
        desc: `${nextChapterNote}Up next: Trail ${state.levelIndex + 2} — ${next.name} (${next.subtitle}).`,
        story: state.level.storyOutro || next.storyIntro || '',
        primaryLabel: `Next: ${next.name}`,
        onPrimary: () => {
          loadLevel(state.levelIndex + 1, true);
          state.mode = 'playing';
          hideOverlay();
        },
        secondaryLabel: 'Replay Trail',
        onSecondary: () => {
          state.totalCarrots -= state.levelCarrots;
          state.totalStars -= state.levelStars;
          loadLevel(state.levelIndex, true, true);
          state.mode = 'playing';
          hideOverlay();
        },
        stats: [
          `${hudIconHtml('carrot')} ${state.levelCarrots} Carrots`,
          `${hudIconHtml('star')} ${state.levelStars} / ${levelMaxStars} Marshmallows`,
        ],
      });
    }
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function stepSimulation(dt) {
    state.time += dt;
    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.storyBeat) {
      state.storyBeat.timer -= dt;
      if (state.storyBeat.timer <= 0) {
        state.storyBeat = state.storyBeatQueue.shift() || null;
        if (state.storyBeat) sfx.story();
      }
    }
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
      if (state.shakeTime === 0) state.shakeMag = 0;
    }

    // Drift clouds
    for (const c of state.clouds) {
      c.x -= c.speed * dt;
      if (c.x < -140) c.x = VIEW_W + 140;
    }

    // Update ambient particles (leaves / fireflies)
    const lvl = state.level;
    if (lvl) {
      const isNight = THEMES[lvl.theme].isNight;
      for (const a of state.ambient) {
        a.phase += dt * (isNight ? 2.4 : 2.8);
        a.x += a.vx * dt + (isNight ? Math.cos(a.phase) * 14 * dt : Math.sin(a.phase) * 16 * dt);
        a.y += a.vy * dt + (isNight ? Math.sin(a.phase * 1.3) * 10 * dt : 0);
        if (a.x < -20) a.x = lvl.width + 20;
        if (a.x > lvl.width + 20) a.x = -20;
        if (a.y > VIEW_H + 20) a.y = -10;
        if (a.y < -20) a.y = VIEW_H - 60;
      }
    }

    // Update burst particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }

    if (state.mode !== 'playing' || !lvl || !state.player) {
      keys.jumpPressed = false;
      keys.throwPressed = false;
      return;
    }

    const p = state.player;

    // 1. Update moving platforms & smoothly carry player if riding one
    for (const m of lvl.movingPlatforms) {
      m.prevX = m.x;
      m.prevY = m.y;
      m.phase += dt * m.speed;
      const t = (Math.sin(m.phase) + 1) * 0.5;
      m.x = m.baseX + m.dx * t;
      m.y = m.baseY + m.dy * t;
      if (p.ridingPlatform === m) {
        p.x += (m.x - m.prevX);
        p.y += (m.y - m.prevY);
      }
    }

    // 1b. Update custom moving platforms & moving hazards
    const customSurfaces = [];
    for (const co of (lvl.customObjects || [])) {
      if (co.kind === 'platform') {
        co.prevX = co.x;
        co.prevY = co.y;
        if (co.cfg.moving) {
          co.phase += dt * (Number(co.cfg.speed) || 1.4);
          const t = (Math.sin(co.phase) + 1) * 0.5;
          co.x = co.baseX + (Number(co.cfg.dx) || 0) * t;
          co.y = co.baseY + (Number(co.cfg.dy) || 0) * t;
          if (p.ridingPlatform === co) {
            p.x += (co.x - co.prevX);
            p.y += (co.y - co.prevY);
          }
        }
        if (co.actionTimer > 0) co.actionTimer = Math.max(0, co.actionTimer - dt);
        if (p.ridingPlatform === co) co.actionTimer = 0.25;
        // Mark surface compatibility fields
        co.oneWay = !!co.cfg.oneWay;
        if (co.cfg.moving) {
          co.dx = Number(co.cfg.dx) || 0;
        } else {
          delete co.dx;
        }
        customSurfaces.push(co);
      } else if (co.kind === 'hazard' && co.cfg.moving) {
        co.prevX = co.x;
        co.prevY = co.y;
        co.phase += dt * (Number(co.cfg.speed) || 1.5);
        const t = (Math.sin(co.phase) + 1) * 0.5;
        co.x = co.baseX + (Number(co.cfg.dx) || 0) * t;
        co.y = co.baseY + (Number(co.cfg.dy) || 0) * t;
      }
    }

    // 1c. Update Crumbling Log Bridges, Switches & Gates
    const dynamicSurfaces = [];
    for (const cp of (lvl.crumblePlatforms || [])) {
      if (cp.state === 'shaking') {
        cp.shakePhase += dt * 42;
        cp.timer -= dt;
        if (Math.random() < dt * 16) {
          spawnParticles(cp.x + Math.random() * cp.w, cp.y + cp.h, 1, '#8c6642', 45, 0.35, 380, 3);
        }
        if (cp.timer <= 0) {
          cp.state = 'fallen';
          cp.timer = 2.8;
          sfx.crumble();
          spawnParticles(cp.x + cp.w * 0.5, cp.y + cp.h * 0.5, 14, '#7d5a38', 130, 0.55, 420, 4.2);
          if (p.ridingPlatform === cp) p.ridingPlatform = null;
        }
      } else if (cp.state === 'fallen') {
        cp.timer -= dt;
        if (cp.timer <= 0) {
          cp.state = 'idle';
          spawnParticles(cp.x + cp.w * 0.5, cp.y + 8, 10, '#72b554', 95, 0.42, 160, 3.5);
        }
      }
      if (cp.state !== 'fallen') {
        dynamicSurfaces.push(cp);
      }
    }

    for (const sw of (lvl.switches || [])) {
      if (sw.ringAnim > 0) sw.ringAnim = Math.max(0, sw.ringAnim - dt * 2.4);
      if (sw.active && sw.duration > 0) {
        sw.timer -= dt;
        if (sw.timer <= 0) {
          sw.active = false;
          for (const g of (lvl.gates || [])) {
            if (g.switchId === sw.id) g.open = !!g.initiallyOpen;
          }
        }
      }
    }

    for (const g of (lvl.gates || [])) {
      const target = g.open ? 1 : 0;
      g.progress += (target - g.progress) * Math.min(1, dt * 6.5);
      if (Math.abs(target - g.progress) < 0.01) g.progress = target;
      if (g.kind === 'bridge' && g.progress > 0.45) {
        dynamicSurfaces.push({
          x: g.x,
          y: g.y,
          w: Math.max(12, g.w * g.progress),
          h: g.h || 22,
          oneWay: true,
        });
      } else if (g.kind === 'door' && g.progress < 0.55) {
        const doorH = Math.max(12, g.h * (1 - g.progress));
        dynamicSurfaces.push({
          x: g.x,
          y: g.y + (g.h - doorH),
          w: g.w,
          h: doorH,
          oneWay: false,
        });
      }
    }

    // Trigger in-world story beats as Pip hikes past
    for (const b of (lvl.storyBeats || [])) {
      if (!b.triggered && p.x + p.w * 0.5 >= b.x) {
        b.triggered = true;
        triggerStoryBeat(b);
      }
    }

    // 2. Player horizontal input
    const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (moveDir !== 0) {
      p.facing = moveDir;
      const accel = p.grounded ? MOVE_ACCEL : AIR_ACCEL;
      p.vx += moveDir * accel * dt;
      if (Math.abs(p.vx) > MAX_SPEED) {
        p.vx = Math.sign(p.vx) * MAX_SPEED;
      }
    } else if (p.grounded) {
      const drop = FRICTION * dt;
      if (Math.abs(p.vx) <= drop) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * drop;
    } else {
      // Gentle air drag
      p.vx *= Math.pow(0.88, dt * 60);
    }

    // 3. Coyote time & jump buffer
    if (p.grounded) p.coyoteTimer = 0.11;
    else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

    if (keys.jumpPressed) {
      p.jumpBuffer = 0.12;
      keys.jumpPressed = false;
    } else {
      p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    }

    if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
      p.vy = -JUMP_VEL;
      p.grounded = false;
      p.ridingPlatform = null;
      p.coyoteTimer = 0;
      p.jumpBuffer = 0;
      p.squashX = 0.86;
      p.squashY = 1.15;
      sfx.jump();
      spawnParticles(p.x + p.w / 2, p.y + p.h, 7, '#e8dcc0', 85, 0.3, 180, 3.5);
    }

    // 3b. Carrot Throw Trigger & Projectile Spawn (uses collected carrots!)
    if (state.emptyCarrotCooldown > 0) {
      state.emptyCarrotCooldown = Math.max(0, state.emptyCarrotCooldown - dt);
    }
    if (keys.throwPressed) {
      keys.throwPressed = false;
      if (p.throwTimer <= 0) {
        if (state.carrotAmmo > 0) {
          state.carrotAmmo -= 1;
          p.throwTimer = p.throwDuration;
          p.throwSpawned = false;
          sfx.throw();
          updateHUD();
        } else {
          sfx.locked();
          if (ui.hudCarrots) {
            ui.hudCarrots.classList.remove('pulse-empty');
            void ui.hudCarrots.offsetWidth;
            ui.hudCarrots.classList.add('pulse-empty');
          }
          if (state.emptyCarrotCooldown <= 0) {
            state.emptyCarrotCooldown = 2.6;
            triggerStoryBeat({ text: 'No carrots left! Need to collect more!', duration: 2.2 });
          }
        }
      }
    }
    if (p.throwTimer > 0) {
      p.throwTimer = Math.max(0, p.throwTimer - dt);
      const progress = 1 - p.throwTimer / p.throwDuration;
      if (!p.throwSpawned && progress >= 0.45) {
        p.throwSpawned = true;
        state.projectiles.push({
          x: p.x + p.w / 2 + p.facing * 24,
          y: p.y + p.h * 0.46,
          vx: p.facing * 520,
          vy: -75,
          rot: p.facing > 0 ? 0.3 : -0.3,
          spin: p.facing * 15,
          life: 1.35,
        });
      }
    }

    if (p.grounded && p.landTimer <= 0 && p.throwTimer <= 0 && Math.abs(p.vx) <= 14 && !keys.left && !keys.right && !keys.jumpHeld) {
      p.idleTime = (p.idleTime || 0) + dt;
    } else {
      p.idleTime = 0;
    }

    // Variable jump height (release jump early -> softer arc)
    if (!keys.jumpHeld && p.vy < -220) {
      p.vy += GRAVITY * 1.45 * dt;
    }

    // Gravity & Wind Zones (updrafts & canyon tailwinds)
    let inUpdraft = false;
    for (const wz of (lvl.windZones || [])) {
      wz.phase += dt * 3.4;
      if (rectsOverlap(p, wz)) {
        if (wz.fy < 0) {
          inUpdraft = true;
          const liftBoost = keys.jumpHeld ? 1.32 : 0.92;
          p.vy += wz.fy * liftBoost * dt;
          const maxRise = keys.jumpHeld ? -360 : -210;
          if (p.vy < maxRise) p.vy = maxRise;
          p.grounded = false;
        }
        if (wz.fx !== 0) {
          p.vx += wz.fx * dt;
          const maxWindSpeed = MAX_SPEED + Math.abs(wz.fx) * 0.22;
          if (Math.abs(p.vx) > maxWindSpeed) p.vx = Math.sign(p.vx) * maxWindSpeed;
        }
        if (Math.random() < dt * 10) {
          spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.7, 1, '#e8f7ff', 60, 0.35, -180, 2.5);
        }
      }
    }
    p.vy = Math.min(inUpdraft ? 240 : 920, p.vy + GRAVITY * (inUpdraft ? 0.58 : 1) * dt);

    // Combine all solid/one-way surfaces
    const allSurfaces = [...lvl.platforms, ...lvl.movingPlatforms, ...customSurfaces, ...dynamicSurfaces];

    // 4. Horizontal motion + solid collision
    p.x += p.vx * dt;
    if (p.x < 0) {
      p.x = 0;
      p.vx = 0;
    }
    if (p.x + p.w > lvl.width) {
      p.x = lvl.width - p.w;
      p.vx = 0;
    }

    for (const s of allSurfaces) {
      // One-way bridges and moving wood lifts never push the player horizontally
      if (s.oneWay || s.dx !== undefined) continue;
      if (rectsOverlap(p, s)) {
        if (p.vx > 0) {
          p.x = s.x - p.w;
          p.vx = 0;
        } else if (p.vx < 0) {
          p.x = s.x + s.w;
          p.vx = 0;
        }
      }
    }

    // 5. Vertical motion + landing
    const wasGrounded = p.grounded;
    const prevRiding = p.ridingPlatform;
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.grounded = false;
    p.ridingPlatform = null;

    for (const s of allSurfaces) {
      const isMoving = s.dx !== undefined;
      // Keep riding smoothly even when a vertical lift descends faster than 1-frame gravity
      const stickToRiding = isMoving && prevRiding === s && p.vy >= 0 &&
        p.x + p.w > s.x && p.x < s.x + s.w &&
        Math.abs((p.y + p.h) - s.y) <= 18;

      if (!stickToRiding && !rectsOverlap(p, s)) continue;

      if (s.oneWay || isMoving) {
        // One-way bridges & moving lifts: land cleanly on top when descending or riding
        const prevPlatTop = s.prevY !== undefined ? Math.max(s.prevY, s.y) : s.y;
        if (p.vy >= 0 && (stickToRiding || prevBottom <= prevPlatTop + 18)) {
          p.y = s.y - p.h;
          p.vy = 0;
          p.grounded = true;
          if (isMoving) p.ridingPlatform = s;
          if (s.state === 'idle') {
            s.state = 'shaking';
            s.timer = 0.58;
            s.shakePhase = 0;
          }
        }
      } else {
        if (p.vy >= 0 && prevBottom <= s.y + 18) {
          p.y = s.y - p.h;
          p.vy = 0;
          p.grounded = true;
        } else if (p.vy < 0 && p.y >= s.y + s.h - 18) {
          p.y = s.y + s.h;
          p.vy = 0;
        }
      }
    }

    if (p.grounded && !wasGrounded) {
      p.landTimer = 0.13;
      p.squashX = 1.16;
      p.squashY = 0.86;
      sfx.land();
      spawnParticles(p.x + p.w / 2, p.y + p.h, 6, '#d9ccb0', 75, 0.25, 160, 3);
    }

    // Recover squash & timers
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);
    if (p.landTimer > 0) p.landTimer = Math.max(0, p.landTimer - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

    // Walk animation phase
    if (p.grounded && Math.abs(p.vx) > 12) {
      p.walkPhase += Math.abs(p.vx) * dt * 0.048;
      if (Math.random() < dt * 7) {
        spawnParticles(p.x + p.w / 2, p.y + p.h - 2, 1, '#dfd2b4', 35, 0.22, 60, 2.5);
      }
    } else if (p.grounded) {
      p.walkPhase = 0;
    }

    // 6. Bouncy Mushrooms
    for (const m of lvl.mushrooms) {
      if (m.bounceAnim > 0) m.bounceAnim = Math.max(0, m.bounceAnim - dt * 2.6);
      const capBox = { x: m.x - 26, y: m.y - 44, w: 52, h: 42 };
      if (p.vy >= 0 && rectsOverlap(p, capBox) && prevBottom <= m.y - 10) {
        p.y = capBox.y - p.h;
        p.vy = -m.power;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.squashX = 0.78;
        p.squashY = 1.26;
        m.bounceAnim = 1;
        sfx.bounce();
        spawnParticles(m.x, m.y - 42, 12, '#ff7362', 140, 0.45, 220, 4);
      }
    }

    // 7. Carrots & Golden Marshmallows
    const playerCenter = { x: p.x + p.w / 2, y: p.y + p.h / 2 };
    for (const c of lvl.carrots) {
      if (c.collected) continue;
      const dist = Math.hypot(playerCenter.x - c.x, playerCenter.y - c.y);
      if (dist < 32) {
        c.collected = true;
        state.levelCarrots += 1;
        state.carrotAmmo += 1;
        sfx.carrot();
        spawnParticles(c.x, c.y, 9, '#ff9838', 110, 0.4, 140, 3.5);
        updateHUD();
      }
    }

    // Anti-softlock: if out of carrots near an un-rung Signal Bell, regrow the nearest carrot
    if (state.carrotAmmo <= 0 && (lvl.switches || []).length > 0) {
      const nearUnrungBell = lvl.switches.some((sw) => !sw.active && Math.abs(sw.x - playerCenter.x) < 480);
      const hasNearbyCarrot = lvl.carrots.some((c) => !c.collected && Math.abs(c.x - playerCenter.x) < 380);
      if (nearUnrungBell && !hasNearbyCarrot) {
        state.bellRegrowTimer += dt;
        if (state.bellRegrowTimer >= 2.8) {
          state.bellRegrowTimer = 0;
          let best = null;
          let bestDist = Infinity;
          for (const c of lvl.carrots) {
            if (!c.collected) continue;
            const d = Math.abs(c.x - playerCenter.x);
            if (d < 460 && d < bestDist) {
              best = c;
              bestDist = d;
            }
          }
          if (best) {
            best.collected = false;
            spawnParticles(best.x, best.y, 12, '#72c962', 110, 0.45, 120, 3.8);
          }
        }
      } else {
        state.bellRegrowTimer = 0;
      }
    } else {
      state.bellRegrowTimer = 0;
    }
    for (const st of lvl.stars) {
      if (st.collected) continue;
      const dist = Math.hypot(playerCenter.x - st.x, playerCenter.y - st.y);
      if (dist < 36) {
        st.collected = true;
        state.levelStars += 1;
        sfx.star();
        spawnParticles(st.x, st.y, 18, '#ffe270', 175, 0.65, 110, 4.5);
        updateHUD();
      }
    }
    for (const ht of lvl.hearts) {
      if (ht.collected) continue;
      const dist = Math.hypot(playerCenter.x - ht.x, playerCenter.y - ht.y);
      if (dist < 34) {
        ht.collected = true;
        sfx.heart();
        if (p.hp < p.maxHp) {
          p.hp += 1;
          state.bannerText = 'Heart Restored!';
          state.bannerTimer = 1.6;
        } else {
          state.levelCarrots += 3;
          state.carrotAmmo += 3;
          state.bannerText = 'Full Health! +3 Bonus Carrots';
          state.bannerTimer = 1.6;
        }
        spawnParticles(ht.x, ht.y, 16, '#ff6b7a', 150, 0.55, 90, 4.2);
        updateHUD();
      }
    }

    // 8. Checkpoints (Trail Lanterns — also restore +1 missing heart)
    for (const cp of lvl.checkpoints) {
      if (cp.active) continue;
      if (Math.abs(playerCenter.x - cp.x) < 38 && Math.abs(p.y + p.h - cp.y) < 75) {
        cp.active = true;
        p.respawnX = cp.x - p.w / 2;
        p.respawnY = cp.y - p.h;
        sfx.checkpoint();
        if (p.hp < p.maxHp) {
          p.hp += 1;
          updateHUD();
          state.bannerText = 'Lantern Lit! Checkpoint Saved & +1 Heart';
          spawnParticles(cp.x, cp.y - 46, 12, '#ff6b7a', 140, 0.6, 80, 4);
        } else {
          state.bannerText = 'Lantern Lit! Checkpoint Saved';
        }
        state.bannerTimer = 2.0;
        spawnParticles(cp.x, cp.y - 46, 16, '#ffd86b', 130, 0.6, 80, 4);
      }
    }

    function activateSwitch(sw) {
      const wasActive = sw.active;
      sw.active = true;
      sw.ringAnim = 1;
      if (sw.duration > 0) sw.timer = sw.duration;
      if (!wasActive || sw.duration > 0) {
        sfx.bell();
        addShake(4, 0.14);
        spawnParticles(sw.x, sw.y - 44, 16, '#ffe078', 150, 0.55, 110, 4);
        for (const g of (lvl.gates || [])) {
          if (g.switchId === sw.id) {
            g.open = !g.initiallyOpen;
            spawnParticles(g.x + g.w * 0.5, g.y + (g.h || 20) * 0.5, 14, '#ffd980', 130, 0.5, 120, 3.8);
          }
        }
        if (!wasActive) {
          state.bannerText = sw.label || 'Signal Bell Rung! Path Opened';
          state.bannerTimer = 1.8;
        }
      }
    }

    // 8a. Touch-activate Signal Bells & Firefly Boost Rings
    for (const sw of (lvl.switches || [])) {
      if (Math.abs(playerCenter.x - sw.x) < 34 && Math.abs(playerCenter.y - (sw.y - 38)) < 46) {
        if (!sw.active || (sw.duration > 0 && sw.timer < sw.duration * 0.5)) {
          activateSwitch(sw);
        }
      }
    }

    for (const r of (lvl.boostRings || [])) {
      r.phase += dt * 3.8;
      if (r.cooldown > 0) r.cooldown = Math.max(0, r.cooldown - dt);
      if (r.pulse > 0) r.pulse = Math.max(0, r.pulse - dt * 2.6);
      if (r.cooldown <= 0 && Math.hypot(playerCenter.x - r.x, playerCenter.y - r.y) < r.radius + 18) {
        p.vy = r.vy;
        if (r.vx !== 0) p.vx = r.vx;
        else if (Math.abs(p.vx) < 120) p.vx = p.facing * 200;
        p.grounded = false;
        p.ridingPlatform = null;
        p.coyoteTimer = 0;
        p.squashX = 0.8;
        p.squashY = 1.24;
        r.cooldown = 0.55;
        r.pulse = 1;
        sfx.boost();
        addShake(3.5, 0.12);
        spawnParticles(r.x, r.y, 14, '#ffe694', 165, 0.55, 70, 3.8);
        spawnParticles(r.x, r.y, 6, '#6ca35c', 125, 0.5, 160, 3.5);
      }
    }

    // 8b. Update Thrown Carrot Projectiles
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.life -= dt;
      pr.vy += 380 * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.rot += pr.spin * dt;

      let remove = pr.life <= 0 || pr.y > VIEW_H + 40;

      // Hit solid ground
      if (!remove) {
        const pBox = { x: pr.x - 10, y: pr.y - 10, w: 20, h: 20 };
        for (const s of allSurfaces) {
          if (s.oneWay) continue;
          if (rectsOverlap(pBox, s)) {
            remove = true;
            spawnParticles(pr.x, pr.y, 7, '#ff9838', 110, 0.35, 220, 3);
            break;
          }
        }
      }

      // Hit Signal Bell Switches with thrown carrot!
      if (!remove) {
        const pBox = { x: pr.x - 14, y: pr.y - 14, w: 28, h: 28 };
        for (const sw of (lvl.switches || [])) {
          const sb = { x: sw.x - 24, y: sw.y - 68, w: 48, h: 52 };
          if (rectsOverlap(pBox, sb)) {
            remove = true;
            activateSwitch(sw);
            break;
          }
        }
      }

      // Hit patrolling hedgehogs & custom enemies
      if (!remove) {
        const pBox = { x: pr.x - 12, y: pr.y - 12, w: 24, h: 24 };
        for (const e of lvl.enemies) {
          if (!e.alive) continue;
          const eb = { x: e.x, y: e.y - e.h, w: e.w, h: e.h };
          if (rectsOverlap(pBox, eb)) {
            e.alive = false;
            e.squishTimer = 0.5;
            remove = true;
            sfx.stomp();
            addShake(4, 0.12);
            spawnParticles(e.x + e.w / 2, e.y - 14, 14, '#ff9838', 165, 0.48, 220, 4);
            spawnParticles(e.x + e.w / 2, e.y - 14, 8, '#c4a47c', 130, 0.42, 240, 3.5);
            break;
          }
        }
        if (!remove) {
          for (const co of (lvl.customObjects || [])) {
            if (co.kind !== 'enemy' || !co.alive || !co.cfg.carrotDefeatable) continue;
            const eb = { x: co.x, y: co.y, w: co.w, h: co.h };
            if (rectsOverlap(pBox, eb)) {
              remove = true;
              co.hp -= 1;
              co.hurtTimer = 0.22;
              sfx.stomp();
              addShake(4, 0.12);
              spawnParticles(co.x + co.w / 2, co.y + co.h / 2, 12, '#ff9838', 165, 0.48, 220, 4);
              if (co.hp <= 0) {
                co.alive = false;
                co.squishTimer = 0.5;
              }
              break;
            }
          }
        }
      }

      if (remove) {
        state.projectiles.splice(i, 1);
      }
    }

    // 9. Prickly Brambles & Shaking Pinecones (Hazards)
    for (const h of lvl.hazards) {
      const hb = { x: h.x + 8, y: h.y - 20, w: h.w - 16, h: 20 };
      if (rectsOverlap(p, hb)) {
        const knockDir = playerCenter.x < h.x + h.w / 2 ? -1 : 1;
        hurtPlayer(knockDir);
      }
    }

    for (const f of (lvl.fallingHazards || [])) {
      if (f.state === 'hanging') {
        if (Math.abs(playerCenter.x - f.x) < f.triggerDist && playerCenter.y > f.y - 24 && playerCenter.y < f.y + 340) {
          f.state = 'shaking';
          f.timer = 0.42;
          sfx.pinecone();
        }
      } else if (f.state === 'shaking') {
        f.timer -= dt;
        if (Math.random() < dt * 14) {
          spawnParticles(f.x, f.y + 10, 1, '#9b7148', 45, 0.3, 280, 2.6);
        }
        if (f.timer <= 0) {
          f.state = 'falling';
          f.vy = 60;
        }
      } else if (f.state === 'falling') {
        f.vy = Math.min(720, f.vy + 1120 * dt);
        f.y += f.vy * dt;
        const fb = { x: f.x - 13, y: f.y - 14, w: 26, h: 28 };
        if (rectsOverlap(p, fb)) {
          hurtPlayer(playerCenter.x < f.x ? -1 : 1);
          f.state = 'respawning';
          f.timer = 3.0;
          spawnParticles(f.x, f.y, 10, '#8c5d38', 130, 0.4, 280, 3.5);
        } else {
          let hitGround = f.y > VIEW_H + 40;
          if (!hitGround) {
            for (const s of lvl.platforms) {
              if (!s.oneWay && rectsOverlap(fb, s)) {
                hitGround = true;
                break;
              }
            }
          }
          if (hitGround) {
            f.state = 'respawning';
            f.timer = 3.2;
            spawnParticles(f.x, f.y, 10, '#8c5d38', 110, 0.4, 260, 3.2);
          }
        }
      } else if (f.state === 'respawning') {
        f.timer -= dt;
        if (f.timer <= 0) {
          f.x = f.baseX;
          f.y = f.baseY;
          f.vy = 0;
          f.state = 'hanging';
        }
      }
    }

    // 10. Patrolling Woodland Critters (Hedgehog, Bramble Frog, Pine Owl, Acorn Beetle)
    for (const e of lvl.enemies) {
      if (!e.alive) {
        if (e.squishTimer > 0) e.squishTimer = Math.max(0, e.squishTimer - dt);
        continue;
      }
      if (e.clinkTimer > 0) e.clinkTimer = Math.max(0, e.clinkTimer - dt);

      if (e.kind === 'hopper') {
        const airborne = e.y < e.baseY || e.vy < 0;
        if (airborne) {
          // Frogs only travel horizontally while leaping through the air (no ground sliding!)
          e.x += e.dir * (e.speed * 1.85) * dt;
          if (e.x < e.minX) {
            e.x = e.minX;
            e.dir = 1;
          } else if (e.x + e.w > e.maxX) {
            e.x = e.maxX - e.w;
            e.dir = -1;
          }
          e.vy += GRAVITY * 0.78 * dt;
          e.y += e.vy * dt;
          if (e.y >= e.baseY) {
            e.y = e.baseY;
            e.vy = 0;
            // Turn around on landing if we reached the patrol boundary
            if (e.x <= e.minX + 2) e.dir = 1;
            else if (e.x + e.w >= e.maxX - 2) e.dir = -1;
          }
        } else {
          e.hopTimer -= dt;
          if (e.hopTimer <= 0) {
            if (e.x <= e.minX + 2) e.dir = 1;
            else if (e.x + e.w >= e.maxX - 2) e.dir = -1;
            e.vy = -(Number(e.hopPower) || 410);
            e.hopTimer = Number(e.hopInterval) || 1.45;
          }
        }
      } else {
        e.x += e.dir * e.speed * dt;
        if (e.x < e.minX) {
          e.x = e.minX;
          e.dir = 1;
        } else if (e.x + e.w > e.maxX) {
          e.x = e.maxX - e.w;
          e.dir = -1;
        }
        if (e.kind === 'swooper') {
          e.phase += dt * (Number(e.swoopSpeed) || 2.8);
          e.y = e.baseY + Math.sin(e.phase) * (Number(e.swoopAmp) || 24);
        }
      }

      const eb = { x: e.x + 3, y: e.y - e.h + 4, w: e.w - 6, h: e.h - 4 };
      if (rectsOverlap(p, eb)) {
        const isStomp = p.vy > 0 && prevBottom <= e.y - e.h * 0.35;
        if (isStomp && e.kind === 'armored') {
          // Safe metallic clink bounce off the Acorn Beetle's spiky shell!
          p.vy = -380;
          p.grounded = false;
          e.clinkTimer = 0.28;
          sfx.clink();
          addShake(3, 0.1);
          spawnParticles(e.x + e.w / 2, e.y - e.h, 10, '#ffe394', 140, 0.35, 220, 3);
          if (!state.armoredHintShown) {
            state.armoredHintShown = true;
            state.bannerText = 'Spiky Acorn Beetle! Throw a carrot (F) to defeat it!';
            state.bannerTimer = 2.6;
          }
        } else if (isStomp) {
          e.alive = false;
          e.squishTimer = 0.5;
          p.vy = e.kind === 'swooper' ? -520 : -440;
          p.grounded = false;
          sfx.stomp();
          addShake(4, 0.12);
          spawnParticles(e.x + e.w / 2, e.y - 14, 14, '#c4a47c', 150, 0.45, 240, 4);
        } else {
          const knockDir = playerCenter.x < e.x + e.w / 2 ? -1 : 1;
          hurtPlayer(knockDir);
        }
      }
    }

    // 10b. Custom Objects Simulation (Bouncers, Collectibles, Hazards, Enemies)
    for (const co of (lvl.customObjects || [])) {
      if (co.kind === 'bouncer') {
        if (co.bounceAnim > 0) co.bounceAnim = Math.max(0, co.bounceAnim - dt * 3.8);
        if (co.actionTimer > 0) co.actionTimer = Math.max(0, co.actionTimer - dt);
        const capBox = { x: co.x, y: co.y, w: co.w, h: Math.min(co.h, 30) };
        if (p.vy >= 0 && rectsOverlap(p, capBox) && prevBottom <= co.y + Math.max(16, co.h * 0.55)) {
          p.y = co.y - p.h;
          p.vy = -(Number(co.cfg.power) || 720);
          p.grounded = false;
          p.coyoteTimer = 0;
          p.squashX = 0.78;
          p.squashY = 1.26;
          co.bounceAnim = 1;
          co.actionTimer = 0.45;
          sfx.bounce();
          spawnParticles(co.x + co.w / 2, co.y + 6, 12, '#ff9852', 145, 0.45, 220, 4);
        }
      } else if (co.kind === 'collectible') {
        if (co.collected) continue;
        const cx = co.x + co.w / 2;
        const cy = co.y + co.h / 2;
        const pickR = Math.max(28, Math.max(co.w, co.h) * 0.65);
        if (Math.hypot(playerCenter.x - cx, playerCenter.y - cy) < pickR) {
          co.collected = true;
          const eff = co.cfg.effect || 'carrot';
          if (eff === 'star') {
            state.levelStars += 1;
            sfx.star();
            spawnParticles(cx, cy, 18, co.cfg.glowColor || '#ffe270', 175, 0.65, 110, 4.5);
          } else if (eff === 'heart') {
            sfx.heart();
            if (p.hp < p.maxHp) {
              p.hp += 1;
              state.bannerText = 'Heart Restored!';
              state.bannerTimer = 1.6;
            } else {
              state.levelCarrots += 3;
              state.carrotAmmo += 3;
              state.bannerText = 'Full Health! +3 Bonus Carrots';
              state.bannerTimer = 1.6;
            }
            spawnParticles(cx, cy, 16, '#ff6b7a', 150, 0.55, 90, 4.2);
          } else {
            const amt = Math.max(1, Math.floor(Number(co.cfg.amount) || 1));
            state.levelCarrots += amt;
            state.carrotAmmo += amt;
            sfx.carrot();
            spawnParticles(cx, cy, 11, co.cfg.glowColor || '#ff9838', 120, 0.42, 140, 3.8);
          }
          updateHUD();
        }
      } else if (co.kind === 'hazard') {
        const padX = Math.min(8, co.w * 0.16);
        const padY = Math.min(6, co.h * 0.14);
        const hb = { x: co.x + padX, y: co.y + padY, w: co.w - padX * 2, h: co.h - padY };
        if (rectsOverlap(p, hb)) {
          const knockDir = playerCenter.x < co.x + co.w / 2 ? -1 : 1;
          hurtPlayer(knockDir);
        }
      } else if (co.kind === 'enemy') {
        if (!co.alive) {
          if (co.squishTimer > 0) co.squishTimer = Math.max(0, co.squishTimer - dt);
          continue;
        }
        if (co.hurtTimer > 0) co.hurtTimer = Math.max(0, co.hurtTimer - dt);
        const spd = Math.max(0, Number(co.cfg.speed) || 75);
        const moveStyle = co.cfg.movement || 'patrol';

        // Horizontal patrol
        co.x += co.dir * spd * dt;
        if (co.x < co.minX) {
          co.x = co.minX;
          co.dir = 1;
        } else if (co.x + co.w > co.maxX) {
          co.x = co.maxX - co.w;
          co.dir = -1;
        }

        if (moveStyle === 'hover') {
          co.phase += dt * 3.2;
          co.y = co.baseY + Math.sin(co.phase) * 18;
        } else if (moveStyle === 'hop') {
          if (co.y < co.baseY || co.vy < 0) {
            co.vy += GRAVITY * 0.85 * dt;
            co.y += co.vy * dt;
            if (co.y >= co.baseY) {
              co.y = co.baseY;
              co.vy = 0;
            }
          } else {
            co.hopTimer -= dt;
            if (co.hopTimer <= 0) {
              co.vy = -(Number(co.cfg.hopPower) || 380);
              co.hopTimer = Math.max(0.5, Number(co.cfg.hopInterval) || 1.8);
            }
          }
        }

        const pad = Math.min(6, co.w * 0.12);
        const eb = { x: co.x + pad, y: co.y + 4, w: co.w - pad * 2, h: co.h - 4 };
        if (rectsOverlap(p, eb)) {
          const canStomp = co.cfg.stompable !== false;
          if (canStomp && p.vy > 0 && prevBottom <= co.y + co.h * 0.45) {
            co.hp -= 1;
            co.hurtTimer = 0.25;
            p.vy = -440;
            p.grounded = false;
            sfx.stomp();
            addShake(4, 0.12);
            spawnParticles(co.x + co.w / 2, co.y + co.h * 0.4, 14, '#ffe099', 150, 0.45, 240, 4);
            if (co.hp <= 0) {
              co.alive = false;
              co.squishTimer = 0.5;
            }
          } else {
            const knockDir = playerCenter.x < co.x + co.w / 2 ? -1 : 1;
            hurtPlayer(knockDir);
          }
        }
      }
    }

    // 11. Ravine / Stream fall
    if (p.y > VIEW_H + 90) {
      respawnAtCheckpoint();
    }

    // 12. Goal Campsite Tent & Campfire
    const goalBox = { x: lvl.goal.x - 45, y: lvl.goal.y - 85, w: 120, h: 90 };
    if (rectsOverlap(p, goalBox)) {
      completeLevel();
    }

    // 13. Smooth Camera with gentle look-ahead
    const targetCamX = Math.max(
      0,
      Math.min(lvl.width - VIEW_W, p.x + p.w / 2 - VIEW_W * 0.38 + p.facing * 45)
    );
    state.cameraX += (targetCamX - state.cameraX) * Math.min(1, dt * 6.5);

    // 14. Record Mario Maker–style playtest breadcrumb trail
    if (state.isPlaytesting) {
      state.trailTimer += dt;
      if (state.trailTimer >= 0.085) {
        state.trailTimer = 0;
        state.playtestTrail.push({
          x: p.x + p.w / 2,
          y: p.y + p.h - 14,
          air: !p.grounded,
        });
        if (state.playtestTrail.length > 260) {
          state.playtestTrail.shift();
        }
      }
    }
  }

  // =========================================================================
  // Rendering (Zero Offscreen Canvas Blits, Batched Paths & Viewport Culling)
  // =========================================================================
  function drawGlow(targetCtx, x, y, radius, color, alpha = 1) {
    // Soft multi-step halo: zero createRadialGradient & zero offscreen-canvas IOSurface flushes in Safari
    const prev = targetCtx.globalAlpha;
    targetCtx.fillStyle = color;
    targetCtx.globalAlpha = prev * alpha * 0.11;
    targetCtx.beginPath();
    targetCtx.arc(x, y, radius, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.globalAlpha = prev * alpha * 0.14;
    targetCtx.beginPath();
    targetCtx.arc(x, y, radius * 0.72, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.globalAlpha = prev * alpha * 0.18;
    targetCtx.beginPath();
    targetCtx.arc(x, y, radius * 0.48, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.globalAlpha = prev * alpha * 0.22;
    targetCtx.beginPath();
    targetCtx.arc(x, y, radius * 0.28, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.globalAlpha = prev;
  }

  const skyGradientCache = new WeakMap();

  function getSkyGradient(theme) {
    let sky = skyGradientCache.get(theme);
    if (!sky) {
      sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      sky.addColorStop(0, theme.skyTop);
      sky.addColorStop(0.55, theme.skyMid);
      sky.addColorStop(1, theme.skyBot);
      skyGradientCache.set(theme, sky);
    }
    return sky;
  }

  function drawMountainRange(offset, baseY, amp, step, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    const startIdx = Math.floor(offset / step) - 1;
    const endIdx = startIdx + Math.ceil(VIEW_W / step) + 3;
    for (let i = startIdx; i <= endIdx; i++) {
      const px = Math.round(i * step - offset);
      const peakH = amp * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + 0.4)));
      ctx.lineTo(px, Math.round(baseY - peakH));
      ctx.lineTo(Math.round(px + step * 0.5), Math.round(baseY - peakH * 0.35));
    }
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.closePath();
    ctx.fill();
  }

  function drawPineLayer(offset, baseY, height, spacing, color) {
    // Single batched path fill for all visible pines (1 draw call instead of 20+, zero offscreen canvas copy)
    ctx.fillStyle = color;
    const startIdx = Math.floor(offset / spacing) - 1;
    const endIdx = startIdx + Math.ceil(VIEW_W / spacing) + 3;
    ctx.beginPath();
    for (let i = startIdx; i <= endIdx; i++) {
      const x = Math.round(i * spacing - offset);
      const h = height * (0.72 + 0.4 * Math.abs(Math.sin(i * 2.3)));
      const w = h * 0.42;
      ctx.moveTo(x, baseY - h);
      ctx.lineTo(x - w * 0.7, baseY - h * 0.45);
      ctx.lineTo(x - w * 0.42, baseY - h * 0.45);
      ctx.lineTo(x - w, baseY);
      ctx.lineTo(x + w, baseY);
      ctx.lineTo(x + w * 0.42, baseY - h * 0.45);
      ctx.lineTo(x + w * 0.7, baseY - h * 0.45);
      ctx.closePath();
    }
    ctx.fill();
    ctx.fillRect(0, baseY - 2, VIEW_W, VIEW_H - baseY + 2);
  }

  function drawSkyAndBackdrop(theme, camX) {
    const bgEntry = BG_BACKDROPS[theme.key] || BG_BACKDROPS.morning;
    if (bgEntry && bgEntry.loaded) {
      // Layer 1: Seamlessly tiled stitched sky + distant mountains (0.12x parallax, 1-2 ImageBitmap blits)
      const bgSrc = bgEntry.bitmap || bgEntry.img;
      const tileW = VIEW_W;
      const offX = -(((camX * 0.12) % tileW + tileW) % tileW);
      const x0 = Math.round(offX);
      ctx.drawImage(bgSrc, x0, 0, tileW, VIEW_H);
      if (x0 + tileW < VIEW_W) {
        ctx.drawImage(bgSrc, x0 + tileW, 0, tileW, VIEW_H);
      }

      // Layer 2: Soft atmospheric stitched pine forest (0.38x parallax)
      if (BG_PINES_RAW.loaded) {
        const pSrc = BG_PINES_RAW.variants[theme.key] || BG_PINES_RAW.img;
        const pH = 265;
        const pW = Math.round(pH * ((BG_PINES_RAW.img.naturalWidth || 1280) / (BG_PINES_RAW.img.naturalHeight || 556)));
        const pY = VIEW_H - pH + 16;
        const pOff = -(((camX * 0.38) % pW + pW) % pW);
        for (let px = Math.round(pOff); px < VIEW_W; px += pW) {
          ctx.drawImage(pSrc, px, pY, pW, pH);
        }
      }
      return;
    }

    // Fallback procedural sky while background image loads
    ctx.fillStyle = getSkyGradient(theme);
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Stars (night) batched into 3 alpha bands
    if (theme.isNight) {
      ctx.fillStyle = '#fff9e0';
      const bands = [0.45, 0.72, 0.96];
      const t = state.time * 2.2;
      for (let b = 0; b < 3; b++) {
        ctx.globalAlpha = bands[b];
        ctx.beginPath();
        for (let i = 0; i < state.starsSky.length; i++) {
          const s = state.starsSky[i];
          const v = 0.5 + 0.5 * Math.sin(t + s.phase);
          const band = v < 0.33 ? 0 : v < 0.66 ? 1 : 2;
          if (band !== b) continue;
          ctx.moveTo(s.x + s.r, s.y);
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Sun or Crescent Moon
    const orbX = VIEW_W * 0.78 - camX * 0.025;
    const orbY = theme.isNight ? 92 : 112;
    drawGlow(ctx, orbX, orbY, 105, theme.sunGlow, 1);

    ctx.fillStyle = theme.sunColor;
    ctx.beginPath();
    ctx.arc(orbX, orbY, theme.isNight ? 30 : 38, 0, Math.PI * 2);
    ctx.fill();

    if (theme.isNight) {
      ctx.fillStyle = theme.skyTop;
      ctx.beginPath();
      ctx.arc(orbX + 12, orbY - 7, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!theme.isNight) {
      ctx.fillStyle = theme.skyBot === '#f5b578' ? 'rgba(255, 224, 194, 0.55)' : 'rgba(255, 252, 242, 0.72)';
      ctx.beginPath();
      for (const c of state.clouds) {
        const cx = ((c.x - camX * 0.06) % (VIEW_W + 280) + VIEW_W + 280) % (VIEW_W + 280) - 140;
        const s = c.scale;
        ctx.moveTo(cx + 22 * s, c.y);
        ctx.arc(cx, c.y, 22 * s, 0, Math.PI * 2);
        ctx.moveTo(cx + 22 * s + 26 * s, c.y - 8 * s);
        ctx.arc(cx + 22 * s, c.y - 8 * s, 26 * s, 0, Math.PI * 2);
        ctx.moveTo(cx + 48 * s + 20 * s, c.y);
        ctx.arc(cx + 48 * s, c.y, 20 * s, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // 4 single-path batched parallax layers (zero offscreen-canvas blits)
    drawMountainRange(camX * 0.12, 340, 145, 240, theme.farMountain);
    drawMountainRange(camX * 0.24 + 90, 395, 95, 190, theme.midHill);
    drawPineLayer(camX * 0.38, 430, 88, 74, theme.pineBack);
    drawPineLayer(camX * 0.55 + 40, 455, 110, 96, theme.pineFront);
  }

  function drawStreamWater(theme, camX) {
    if (WATER_SPRITE.loaded) {
      const src = theme.key === 'night'
        ? (WATER_SPRITE.nightBitmap || WATER_SPRITE.bitmap || WATER_SPRITE.img)
        : theme.key === 'sunset'
          ? (WATER_SPRITE.sunsetBitmap || WATER_SPRITE.bitmap || WATER_SPRITE.img)
          : (WATER_SPRITE.bitmap || WATER_SPRITE.img);
      const sw = WATER_SPRITE.img.naturalWidth || 720;
      const sh = WATER_SPRITE.img.naturalHeight || 131;
      const dh = 54;
      const tileW = Math.round(dh * (sw / sh));
      const waterY = Math.round(VIEW_H - 48 + Math.sin(state.time * 2.1) * 1.4);
      const pairW = tileW * 2;
      const shift = camX * 0.85 + state.time * 26;
      const startX = -((shift % pairW + pairW) % pairW);
      let idx = 0;
      for (let x = Math.round(startX); x < VIEW_W + tileW; x += tileW, idx++) {
        if (idx % 2 === 1) {
          ctx.save();
          ctx.translate(x + tileW, waterY);
          ctx.scale(-1, 1);
          ctx.drawImage(src, 0, 0, tileW, dh);
          ctx.restore();
        } else {
          ctx.drawImage(src, x, waterY, tileW, dh);
        }
      }
      return;
    }

    const waterY = VIEW_H - 36;
    ctx.fillStyle = theme.water;
    ctx.fillRect(0, waterY, VIEW_W, 42);

    ctx.strokeStyle = theme.waterFoam;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    const span = VIEW_W + 120;
    const shift = camX * 0.85 + state.time * 28;
    for (let i = -1; i < 16; i++) {
      const wx = ((i * 78 - shift) % span + span) % span - 60;
      const wy = waterY + 9 + (i & 1) * 11;
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 16, wy - 4, wx + 32, wy);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  let activeBuiltinOverrides = null;

  function getBuiltinSpriteOverride(key) {
    const ov = activeBuiltinOverrides && activeBuiltinOverrides[key];
    return ov && ov.sprite && ov.sprite.src ? ov : null;
  }

  let currentViewLeft = -120;
  let currentViewRight = VIEW_W + 120;

  function drawMirroredThreeSliceGround(src, sw, sh, x, y, w, h, leftFrac, rightFrac) {
    const sLeftW = Math.round(sw * leftFrac);
    const sRightX = Math.round(sw * rightFrac);
    const sRightW = sw - sRightX;
    const sMidX = sLeftW;
    const sMidW = sRightX - sLeftW;

    const scale = h / sh;
    const dx = Math.round(x);
    const dy = Math.round(y);
    const dw = Math.round(w);
    const capL = Math.min(Math.round(sLeftW * scale), Math.floor(dw * 0.42));
    const capR = Math.min(Math.round(sRightW * scale), Math.floor(dw * 0.42));

    // Left cap (viewport culled)
    if (dx + capL >= currentViewLeft && dx <= currentViewRight) {
      ctx.drawImage(src, 0, 0, sLeftW, sh, dx, dy, capL, h);
    }

    // Ping-pong mirror-tiled middle with ODD tile count (1, 3, 5...):
    // Left cap meets tile 0 (A->B), alternating B->A / A->B, and final tile ends on B to meet Right cap seamlessly!
    const midStart = dx + capL;
    const midEnd = dx + dw - capR;
    const midSpan = midEnd - midStart;
    if (midSpan > 0) {
      const naturalTileW = Math.max(48, sMidW * scale);
      let tileCount = Math.max(1, Math.round(midSpan / naturalTileW));
      if (tileCount % 2 === 0) tileCount += 1; // Guarantee odd count so wavy strata match BOTH caps seamlessly!
      const exactTileW = midSpan / tileCount;
      for (let i = 0; i < tileCount; i++) {
        const tx0 = Math.round(midStart + i * exactTileW);
        const tx1 = Math.round(midStart + (i + 1) * exactTileW);
        if (tx1 < currentViewLeft || tx0 > currentViewRight) continue;
        const tw = tx1 - tx0;
        if (i % 2 === 1) {
          ctx.save();
          ctx.translate(tx0 + tw, dy);
          ctx.scale(-1, 1);
          ctx.drawImage(src, sMidX, 0, sMidW, sh, 0, 0, tw, h);
          ctx.restore();
        } else {
          ctx.drawImage(src, sMidX, 0, sMidW, sh, tx0, dy, tw, h);
        }
      }
    }

    // Right cap (viewport culled)
    if (midEnd + capR >= currentViewLeft && midEnd <= currentViewRight) {
      ctx.drawImage(src, sRightX, 0, sRightW, sh, midEnd, dy, capR, h);
    }
  }

  function drawPlatform(p, theme) {
    if (p.dx !== undefined) {
      const ov = getBuiltinSpriteOverride('lift');
      if (ov) {
        drawCustomSprite(ctx, ov, {
          x: p.x,
          y: p.y,
          w: p.w,
          h: p.h,
          anchor: 'center',
          time: state.time,
        });
        return;
      }
    }
    if (p.style === 'ground') {
      if (GROUND_SPRITE.loaded) {
        const src = (theme.isNight && GROUND_SPRITE.nightBitmap)
          ? GROUND_SPRITE.nightBitmap
          : (GROUND_SPRITE.bitmap || GROUND_SPRITE.img);
        const sw = GROUND_SPRITE.img.naturalWidth || 720;
        const sh = GROUND_SPRITE.img.naturalHeight || 330;
        // Top ~14% of ground.png is the cute daisies & grass tufts above the walkable meadow line
        const flowerOverhang = 24;
        const visibleDepth = Math.max(p.h, VIEW_H - p.y + 8);
        const dh = Math.min(Math.max(visibleDepth + flowerOverhang, 148), 220);
        const gx = p.x - 4;
        const gw = p.w + 8;
        drawMirroredThreeSliceGround(src, sw, sh, gx, p.y - flowerOverhang, gw, dh, 0.06, 0.94);
        return;
      }

      // Fallback procedural ground while images load
      ctx.fillStyle = theme.dirt;
      roundRect(ctx, p.x, p.y + 10, p.w, p.h, 10);
      ctx.fill();

      // Subtle darker lower strata & batched pebbles (clamped to visible viewport)
      ctx.fillStyle = theme.dirtDark;
      ctx.fillRect(p.x + 6, p.y + 42, p.w - 12, p.h - 42);
      const pebStart = p.x + 22 + Math.max(0, Math.floor((currentViewLeft - (p.x + 22)) / 46)) * 46;
      const pebEnd = Math.min(p.x + p.w - 20, currentViewRight);
      if (pebStart < pebEnd) {
        ctx.beginPath();
        for (let px = pebStart; px < pebEnd; px += 46) {
          const py = p.y + 34 + ((px * 7) % 18);
          ctx.moveTo(px + 7, py);
          ctx.ellipse(px, py, 7, 4, 0, 0, Math.PI * 2);
        }
        ctx.fill();
      }

      // Mossy grass cap
      ctx.fillStyle = theme.grassEdge;
      roundRect(ctx, p.x - 3, p.y, p.w + 6, 20, 8);
      ctx.fill();
      ctx.fillStyle = theme.grassTop;
      roundRect(ctx, p.x - 3, p.y, p.w + 6, 14, 7);
      ctx.fill();

      // Batched grass blades & little wildflowers (clamped to visible viewport)
      const gStart = p.x + 14 + Math.max(0, Math.floor((currentViewLeft - (p.x + 14)) / 26)) * 26;
      const gEnd = Math.min(p.x + p.w - 14, currentViewRight);
      if (gStart < gEnd) {
        ctx.fillStyle = theme.grassTop;
        ctx.beginPath();
        for (let gx = gStart; gx < gEnd; gx += 26) {
          ctx.moveTo(gx, p.y);
          ctx.lineTo(gx + 3, p.y - 7);
          ctx.lineTo(gx + 7, p.y);
        }
        ctx.fill();

        ctx.fillStyle = theme.isNight ? '#a7d8ff' : '#fff0a8';
        ctx.beginPath();
        for (let gx = gStart; gx < gEnd; gx += 26) {
          if (gx % 78 < 26) {
            ctx.moveTo(gx + 14.5, p.y - 4);
            ctx.arc(gx + 12, p.y - 4, 2.5, 0, Math.PI * 2);
          }
        }
        ctx.fill();
      }
    } else {
      // Stitched burlap patchwork bridge (3-slice: left cap + tiled middle segments + right cap)
      if (BRIDGE_SPRITE.loaded) {
        const src = BRIDGE_SPRITE.bitmap || BRIDGE_SPRITE.img;
        const sw = BRIDGE_SPRITE.img.naturalWidth || 680;
        const sh = BRIDGE_SPRITE.img.naturalHeight || 102;
        const sLeftW = Math.round(sw * BRIDGE_SPRITE.leftFrac);
        const sRightX = Math.round(sw * BRIDGE_SPRITE.rightFrac);
        const sRightW = sw - sRightX;
        const sMidX = sLeftW;
        const sMidW = sRightX - sLeftW;

        // Slightly taller visual draw (+6px) so camper feet rest snugly on the top stitched ridge
        const dh = Math.max(p.h + 6, 26);
        const dy = Math.round(p.y - 2);
        const scale = dh / sh;
        const naturalCapL = Math.round(sLeftW * scale);
        const naturalCapR = Math.round(sRightW * scale);
        const capL = Math.min(naturalCapL, Math.floor(p.w * 0.45));
        const capR = Math.min(naturalCapR, Math.floor(p.w * 0.45));
        const dx = Math.round(p.x);
        const dw = Math.round(p.w);

        // Left cap (rounded end + cream strap)
        ctx.drawImage(src, 0, 0, sLeftW, sh, dx, dy, capL, dh);

        // Tiled middle segments (seamless, zero horizontal stretching)
        const midStart = dx + capL;
        const midEnd = dx + dw - capR;
        const tileW = Math.max(16, Math.round(sMidW * scale));
        let curX = midStart;
        while (curX < midEnd) {
          const rem = midEnd - curX;
          const drawTileW = Math.min(tileW, rem);
          const srcTileW = (drawTileW / tileW) * sMidW;
          ctx.drawImage(src, sMidX, 0, srcTileW, sh, curX, dy, drawTileW, dh);
          curX += drawTileW;
        }

        // Right cap (cream strap + rounded end)
        ctx.drawImage(src, sRightX, 0, sRightW, sh, midEnd, dy, capR, dh);
        return;
      }

      // Fallback procedural log bridge while image loads
      ctx.fillStyle = '#5c3c24';
      roundRect(ctx, p.x, p.y, p.w, p.h, 8);
      ctx.fill();

      ctx.fillStyle = '#8b5e38';
      roundRect(ctx, p.x + 2, p.y + 2, p.w - 4, p.h * 0.55, 6);
      ctx.fill();

      // Batched log rings
      ctx.strokeStyle = '#3f2818';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let lx = p.x + 28; lx < p.x + p.w - 20; lx += 34) {
        ctx.moveTo(lx, p.y + 2);
        ctx.lineTo(lx, p.y + p.h - 2);
      }
      ctx.stroke();
      // Rope bands on ends
      ctx.fillStyle = '#d4b483';
      ctx.fillRect(p.x + 10, p.y - 1, 6, p.h + 2);
      ctx.fillRect(p.x + p.w - 16, p.y - 1, 6, p.h + 2);
    }
  }

  function drawSign(sign) {
    const ov = getBuiltinSpriteOverride('sign');
    if (ov) {
      const dw = ov.sprite.drawW || 64;
      const dh = ov.sprite.drawH || 64;
      drawCustomSprite(ctx, ov, {
        x: sign.x - dw / 2,
        y: sign.y - dh,
        w: dw,
        h: dh,
        anchor: 'bottom',
        time: state.time,
      });
      if (sign.text) {
        ctx.save();
        ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
        const tw = ctx.measureText(sign.text).width + 18;
        const tx = sign.x - tw / 2;
        const ty = sign.y - dh - 24;
        ctx.fillStyle = 'rgba(22, 32, 26, 0.84)';
        roundRect(ctx, tx, ty, tw, 20, 10);
        ctx.fill();
        ctx.fillStyle = '#fdf3dc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sign.text, sign.x, ty + 10);
        ctx.restore();
      }
      return;
    }
    const x = sign.x;
    const y = sign.y;
    if (SIGN_SPRITE.loaded) {
      const src = SIGN_SPRITE.bitmap || SIGN_SPRITE.img;
      const dw = SIGN_SPRITE.drawW;
      const dh = SIGN_SPRITE.drawH;
      const drawX = Math.round(x - dw / 2);
      const drawY = Math.round(y - dh + 2);
      ctx.drawImage(src, drawX, drawY, dw, dh);
      if (sign.text) {
        const textY = Math.round(drawY + dh * 0.225);
        ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = 'rgba(46, 28, 15, 0.85)';
        ctx.strokeText(sign.text, x, textY);
        ctx.fillStyle = '#fff5dc';
        ctx.fillText(sign.text, x, textY);
        ctx.textBaseline = 'alphabetic';
      }
      return;
    }

    // Fallback procedural signpost while image loads
    ctx.fillStyle = '#6e4a2e';
    ctx.fillRect(x - 4, y - 52, 8, 52);
    // Board
    ctx.fillStyle = '#9e6f44';
    roundRect(ctx, x - 44, y - 58, 88, 24, 5);
    ctx.fill();
    ctx.strokeStyle = '#543720';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fdf3dc';
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sign.text, x, y - 42);
  }

  function drawMushroom(m) {
    const bounce = Math.sin(m.bounceAnim * Math.PI);
    const scaleX = 1 + bounce * 0.25;
    const scaleY = 1 - bounce * 0.22;
    const ov = getBuiltinSpriteOverride('mushroom');
    if (ov) {
      const dw = ov.sprite.drawW || 56;
      const dh = ov.sprite.drawH || 44;
      drawCustomSprite(ctx, ov, {
        x: m.x - dw / 2,
        y: m.y - dh,
        w: dw,
        h: dh,
        squashX: scaleX,
        squashY: scaleY,
        anchor: 'bottom',
        useAction: m.bounceAnim > 0,
        actionProgress: m.bounceAnim > 0 ? 1 - m.bounceAnim : null,
        time: state.time,
      });
      return;
    }

    if (MUSHROOM_SPRITE.loaded) {
      let col = 0;
      if (m.bounceAnim > 0) {
        // Play frames 1 -> 2 -> 3 -> 4 -> 5 across the bounce animation
        const progress = 1 - m.bounceAnim;
        col = Math.min(MUSHROOM_SPRITE.cols - 1, 1 + Math.floor(progress * (MUSHROOM_SPRITE.cols - 1)));
      }
      const src = MUSHROOM_SPRITE.bitmap || MUSHROOM_SPRITE.img;
      const cw = MUSHROOM_SPRITE.img.naturalWidth / MUSHROOM_SPRITE.cols;
      const ch = MUSHROOM_SPRITE.img.naturalHeight;
      ctx.drawImage(
        src,
        col * cw,
        0,
        cw,
        ch,
        Math.round(m.x - MUSHROOM_SPRITE.drawW / 2),
        Math.round(m.y - MUSHROOM_SPRITE.drawH + 2),
        MUSHROOM_SPRITE.drawW,
        MUSHROOM_SPRITE.drawH
      );
      return;
    }

    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.scale(scaleX, scaleY);

    // Stem
    ctx.fillStyle = '#efe3c6';
    roundRect(ctx, -10, -18, 20, 20, 6);
    ctx.fill();
    ctx.strokeStyle = '#735a42';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Red spotted cap
    ctx.fillStyle = '#d9483b';
    ctx.beginPath();
    ctx.ellipse(0, -20, 28, 15, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7a221c';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cream spots
    ctx.fillStyle = '#fff5dc';
    ctx.beginPath();
    ctx.arc(-12, -25, 4, 0, Math.PI * 2);
    ctx.arc(3, -29, 4.5, 0, Math.PI * 2);
    ctx.arc(15, -24, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawHazard(h) {
    const ov = getBuiltinSpriteOverride('hazard');
    if (ov) {
      const dh = ov.sprite.drawH || 36;
      drawCustomSprite(ctx, ov, {
        x: h.x,
        y: h.y - dh,
        w: h.w,
        h: dh,
        anchor: 'bottom',
        time: state.time,
      });
      return;
    }
    if (BRAMBLE_SPRITE.loaded) {
      const src = BRAMBLE_SPRITE.bitmap || BRAMBLE_SPRITE.img;
      const sw = BRAMBLE_SPRITE.img.naturalWidth || 240;
      const sh = BRAMBLE_SPRITE.img.naturalHeight || 102;
      const dh = BRAMBLE_SPRITE.drawH;
      const tileW = Math.max(24, Math.round(dh * (sw / sh)));
      const dy = Math.round(h.y - dh + 2);
      const startX = Math.round(h.x);
      const endX = Math.round(h.x + h.w);
      // If hazard width is close to 1 tile (<= 1.2x), draw cleanly scaled to fit exact width; otherwise tile seamlessly
      if (h.w <= tileW * 1.2) {
        ctx.drawImage(src, startX, dy, Math.round(h.w), dh);
      } else {
        let curX = startX;
        while (curX < endX) {
          const rem = endX - curX;
          const dw = Math.min(tileW, rem);
          const srcW = (dw / tileW) * sw;
          ctx.drawImage(src, 0, 0, srcW, sh, curX, dy, dw, dh);
          curX += dw;
        }
      }
      return;
    }

    // Fallback procedural prickly woodland brambles (batched)
    const count = Math.max(3, Math.floor(h.w / 16));
    const step = h.w / count;
    ctx.fillStyle = '#3b242a';
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const bx = h.x + i * step + step * 0.5;
      ctx.moveTo(bx - step * 0.55, h.y + 2);
      ctx.lineTo(bx, h.y - 22 - (i % 2) * 5);
      ctx.lineTo(bx + step * 0.55, h.y + 2);
      ctx.closePath();
    }
    ctx.fill();

    ctx.fillStyle = '#9c3c4c';
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const bx = h.x + i * step + step * 0.5;
      ctx.moveTo(bx + 2.5, h.y - 12);
      ctx.arc(bx, h.y - 12, 2.5, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  function drawCheckpoint(cp) {
    const ov = getBuiltinSpriteOverride('checkpoint');
    if (ov) {
      const dw = ov.sprite.drawW || 52;
      const dh = ov.sprite.drawH || 64;
      if (cp.active) {
        drawGlow(ctx, cp.x, cp.y - dh * 0.65, 48, 'rgba(255, 220, 110, 0.72)', 1);
      }
      drawCustomSprite(ctx, ov, {
        x: cp.x - dw / 2,
        y: cp.y - dh,
        w: dw,
        h: dh,
        anchor: 'bottom',
        useAction: !!cp.active,
        time: state.time,
      });
      return;
    }
    const x = cp.x;
    const y = cp.y;
    if (LANTERN_SPRITE.loaded) {
      const dw = LANTERN_SPRITE.drawW;
      const dh = LANTERN_SPRITE.drawH;
      const drawX = Math.round(x - dw * 0.22);
      const drawY = Math.round(y - dh + 2);
      const lx = drawX + dw * 0.68;
      const ly = drawY + dh * 0.28;
      if (cp.active) {
        const flicker = Math.sin(state.time * 10 + cp.x) * 2.5;
        drawGlow(ctx, lx, ly, 46 + flicker, 'rgba(255, 220, 110, 0.78)', 1);
      }
      const src = cp.active
        ? (LANTERN_SPRITE.bitmap || LANTERN_SPRITE.img)
        : (LANTERN_SPRITE.unlitBitmap || LANTERN_SPRITE.bitmap || LANTERN_SPRITE.img);
      ctx.drawImage(src, drawX, drawY, dw, dh);
      return;
    }

    // Fallback procedural lantern post while image loads
    ctx.fillStyle = '#5c3c24';
    ctx.fillRect(x - 4, y - 62, 8, 62);
    ctx.fillRect(x - 4, y - 62, 22, 6);

    const lx = x + 14;
    const ly = y - 46;

    if (cp.active) {
      drawGlow(ctx, lx, ly, 44, 'rgba(255, 220, 110, 0.72)', 1);
    }

    // Lantern housing
    ctx.fillStyle = cp.active ? '#ffdf78' : '#7b8b94';
    roundRect(ctx, lx - 7, ly - 10, 14, 18, 4);
    ctx.fill();
    ctx.strokeStyle = '#2d231d';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Lantern cap
    ctx.fillStyle = '#3a2d26';
    ctx.beginPath();
    ctx.moveTo(lx - 10, ly - 10);
    ctx.lineTo(lx, ly - 18);
    ctx.lineTo(lx + 10, ly - 10);
    ctx.closePath();
    ctx.fill();
  }

  function drawCarrot(c) {
    if (c.collected) return;
    const y = c.y + Math.sin(state.time * 3.8 + c.bob) * 5;
    const ov = getBuiltinSpriteOverride('carrot');
    if (ov) {
      const dw = ov.sprite.drawW || 34;
      const dh = ov.sprite.drawH || 34;
      drawCustomSprite(ctx, ov, {
        x: c.x - dw / 2,
        y: y - dh / 2,
        w: dw,
        h: dh,
        anchor: 'center',
        time: state.time + c.bob * 0.25,
      });
      return;
    }
    ctx.save();
    ctx.translate(c.x, y);
    ctx.rotate(0.28);

    // Leaves
    ctx.fillStyle = '#4ea649';
    ctx.beginPath();
    ctx.ellipse(-3, -14, 3, 7, -0.35, 0, Math.PI * 2);
    ctx.ellipse(3, -14, 3, 7, 0.35, 0, Math.PI * 2);
    ctx.fill();

    // Orange body
    ctx.fillStyle = '#f27c24';
    ctx.beginPath();
    ctx.moveTo(-7, -9);
    ctx.quadraticCurveTo(0, -13, 7, -9);
    ctx.lineTo(1, 13);
    ctx.quadraticCurveTo(0, 15, -1, 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7d370e';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.restore();
  }

  function drawStarMarshmallow(st) {
    if (st.collected) return;
    const y = st.y + Math.sin(state.time * 3.1 + st.bob) * 6;
    const ov = getBuiltinSpriteOverride('star');
    if (ov) {
      const dw = ov.sprite.drawW || 38;
      const dh = ov.sprite.drawH || 38;
      drawCustomSprite(ctx, ov, {
        x: st.x - dw / 2,
        y: y - dh / 2,
        w: dw,
        h: dh,
        anchor: 'center',
        time: state.time + st.bob * 0.25,
      });
      return;
    }
    ctx.save();
    ctx.translate(st.x, y);

    // Soft golden aura (pre-baked glow)
    drawGlow(ctx, 0, 0, 24, 'rgba(255, 232, 128, 0.72)', 1);

    // 5-point golden marshmallow star
    ctx.rotate(Math.sin(state.time * 2 + st.bob) * 0.16);
    ctx.fillStyle = '#ffdf6b';
    ctx.strokeStyle = '#a86b14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 13 : 6;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemy(e) {
    if (!e.alive && e.squishTimer <= 0) return;
    if (e.kind && e.kind !== 'hedgehog') {
      drawSpecialEnemy(e);
      return;
    }
    const ov = getBuiltinSpriteOverride('enemy');
    if (ov) {
      const dw = ov.sprite.drawW || 52;
      const dh = ov.sprite.drawH || 40;
      const cx = e.x + e.w / 2;
      drawCustomSprite(ctx, ov, {
        x: cx - dw / 2,
        y: e.y - dh,
        w: dw,
        h: dh,
        facing: e.dir || 1,
        squashX: !e.alive ? 1.3 : 1,
        squashY: !e.alive ? 0.35 : 1,
        alpha: !e.alive ? Math.min(1, e.squishTimer * 2) : 1,
        anchor: 'bottom',
        time: state.time + (e.minX || 0) * 0.01,
      });
      return;
    }
    ctx.save();
    const cx = e.x + e.w / 2;
    const cy = e.y;
    ctx.translate(cx, cy);
    if (!e.alive) {
      ctx.scale(1.3, 0.35);
      ctx.globalAlpha = Math.min(1, e.squishTimer * 2);
    } else if (e.dir < 0) {
      ctx.scale(-1, 1);
    }

    // Little scurrying feet
    const step = Math.sin(state.time * 14) * 3;
    ctx.fillStyle = '#2c201b';
    ctx.beginPath();
    ctx.arc(-8 + step, -3, 3.5, 0, Math.PI * 2);
    ctx.arc(8 - step, -3, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Spiky hedgehog back
    ctx.fillStyle = '#5e4332';
    ctx.beginPath();
    ctx.arc(-2, -13, 15, Math.PI, 0);
    ctx.lineTo(13, -5);
    ctx.lineTo(-17, -5);
    ctx.closePath();
    ctx.fill();

    // Spines
    ctx.fillStyle = '#3e291d';
    for (let i = -12; i <= 4; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i - 3, -24);
      ctx.lineTo(i - 6, -31);
      ctx.lineTo(i + 2, -25);
      ctx.fill();
    }

    // Cream snout & grumpy eye
    ctx.fillStyle = '#e5cfa8';
    ctx.beginPath();
    ctx.ellipse(11, -11, 8, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1f1612';
    ctx.beginPath();
    ctx.arc(18, -11, 2.5, 0, Math.PI * 2); // nose
    ctx.arc(11, -13, 2, 0, Math.PI * 2); // eye
    ctx.fill();

    // Grumpy brow
    ctx.strokeStyle = '#1f1612';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, -17);
    ctx.lineTo(14, -15);
    ctx.stroke();

    ctx.restore();
  }

  function drawSpecialEnemy(e) {
    const ovKey = e.kind === 'hopper' ? 'frog' : e.kind === 'swooper' ? 'owl' : e.kind === 'armored' ? 'beetle' : null;
    const ov = ovKey && getBuiltinSpriteOverride(ovKey);
    if (ov) {
      const dw = ov.sprite.drawW || 52;
      const dh = ov.sprite.drawH || 46;
      const cx = e.x + e.w / 2;
      drawCustomSprite(ctx, ov, {
        x: cx - dw / 2,
        y: e.kind === 'swooper' ? e.y - 16 - dh / 2 : e.y - dh,
        w: dw,
        h: dh,
        facing: e.dir || 1,
        squashX: !e.alive ? 1.3 : (e.clinkTimer > 0 ? 1.08 : 1),
        squashY: !e.alive ? 0.35 : (e.clinkTimer > 0 ? 0.92 : 1),
        alpha: !e.alive ? Math.min(1, e.squishTimer * 2) : 1,
        anchor: e.kind === 'swooper' ? 'center' : 'bottom',
        useAction: e.kind === 'hopper' && (e.y < e.baseY - 2),
        time: state.time + (e.minX || 0) * 0.01,
      });
      return;
    }

    ctx.save();
    const cx = e.x + e.w / 2;
    const cy = e.y;
    ctx.translate(cx, cy);
    if (!e.alive) {
      ctx.scale(1.3, 0.35);
      ctx.globalAlpha = Math.min(1, e.squishTimer * 2);
    } else if (e.dir < 0) {
      ctx.scale(-1, 1);
    }

    if (e.kind === 'hopper') {
      if (FROG_SPRITE.loaded) {
        const airborne = e.y < e.baseY - 2;
        let col = 0;
        if (airborne) {
          col = e.vy < -40 ? 2 : 3;
        } else if (e.hopTimer !== undefined && e.hopTimer < 0.28) {
          col = 1;
        }
        const src = FROG_SPRITE.bitmap || FROG_SPRITE.img;
        const cw = (FROG_SPRITE.img.naturalWidth || 640) / FROG_SPRITE.cols;
        const ch = FROG_SPRITE.img.naturalHeight || 116;
        ctx.drawImage(
          src,
          col * cw,
          0,
          cw,
          ch,
          Math.round(-FROG_SPRITE.drawW / 2),
          Math.round(-FROG_SPRITE.drawH + 2),
          FROG_SPRITE.drawW,
          FROG_SPRITE.drawH
        );
        ctx.restore();
        return;
      }
      // Cozy Bramble Frog (forest green with amber spots)
      const airborne = e.y < e.baseY - 2;
      ctx.fillStyle = '#3b7d47';
      ctx.beginPath();
      ctx.ellipse(0, -12, 16, airborne ? 14 : 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbe08b';
      ctx.beginPath();
      ctx.ellipse(3, -8, 10, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Hind leg
      ctx.fillStyle = '#2d6338';
      ctx.beginPath();
      ctx.ellipse(-9, airborne ? -3 : -5, 7, 5, airborne ? 0.5 : -0.2, 0, Math.PI * 2);
      ctx.fill();
      // Frog eyes on top
      ctx.fillStyle = '#3b7d47';
      ctx.beginPath();
      ctx.arc(7, -21, 5.5, 0, Math.PI * 2);
      ctx.arc(-1, -21, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5d1';
      ctx.beginPath();
      ctx.arc(8, -21, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b1d17';
      ctx.beginPath();
      ctx.arc(9, -21, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'swooper') {
      if (OWL_SPRITE.loaded) {
        const col = Math.floor(state.time * 9 + (e.phase || 0)) % OWL_SPRITE.cols;
        const src = OWL_SPRITE.bitmap || OWL_SPRITE.img;
        const cw = (OWL_SPRITE.img.naturalWidth || 640) / OWL_SPRITE.cols;
        const ch = OWL_SPRITE.img.naturalHeight || 143;
        ctx.drawImage(
          src,
          col * cw,
          0,
          cw,
          ch,
          Math.round(-OWL_SPRITE.drawW / 2),
          Math.round(-16 - OWL_SPRITE.drawH / 2),
          OWL_SPRITE.drawW,
          OWL_SPRITE.drawH
        );
        ctx.restore();
        return;
      }
      // Grumpy Pine Owl (flapping wings)
      const flap = Math.sin(state.time * 13 + e.phase) * 9;
      // Wings
      ctx.fillStyle = '#6c4d3a';
      ctx.beginPath();
      ctx.moveTo(-4, -15);
      ctx.quadraticCurveTo(-22, -24 + flap, -24, -10 + flap);
      ctx.quadraticCurveTo(-14, -6, -4, -11);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4, -15);
      ctx.quadraticCurveTo(20, -24 + flap, 22, -10 + flap);
      ctx.quadraticCurveTo(12, -6, 4, -11);
      ctx.fill();
      // Body
      ctx.fillStyle = '#8a6248';
      ctx.beginPath();
      ctx.ellipse(0, -14, 13, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // Belly feathers
      ctx.fillStyle = '#e8d4b0';
      ctx.beginPath();
      ctx.ellipse(2, -10, 8, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Ear tufts
      ctx.fillStyle = '#5c3e2c';
      ctx.beginPath();
      ctx.moveTo(-9, -24); ctx.lineTo(-13, -31); ctx.lineTo(-4, -26); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(9, -24); ctx.lineTo(13, -31); ctx.lineTo(4, -26); ctx.fill();
      // Glowing amber eyes
      ctx.fillStyle = '#ffd659';
      ctx.beginPath();
      ctx.arc(5, -18, 4, 0, Math.PI * 2);
      ctx.arc(-2, -18, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e140e';
      ctx.beginPath();
      ctx.arc(6, -18, 1.8, 0, Math.PI * 2);
      ctx.arc(-1, -18, 1.7, 0, Math.PI * 2);
      ctx.fill();
      // Beak
      ctx.fillStyle = '#f29b38';
      ctx.beginPath();
      ctx.moveTo(3, -15); ctx.lineTo(8, -13); ctx.lineTo(3, -11); ctx.fill();
    } else if (e.kind === 'armored') {
      if (BEETLE_SPRITE.loaded) {
        const col = Math.floor(state.time * 10 + Math.abs(e.minX || 0) * 0.05) % BEETLE_SPRITE.cols;
        const src = BEETLE_SPRITE.bitmap || BEETLE_SPRITE.img;
        const cw = (BEETLE_SPRITE.img.naturalWidth || 640) / BEETLE_SPRITE.cols;
        const ch = BEETLE_SPRITE.img.naturalHeight || 148;
        if (e.clinkTimer > 0) {
          drawGlow(ctx, 0, -24, 28, '#ffe79e', 0.8);
          ctx.scale(1.08, 0.92);
        }
        ctx.drawImage(
          src,
          col * cw,
          0,
          cw,
          ch,
          Math.round(-BEETLE_SPRITE.drawW / 2),
          Math.round(-BEETLE_SPRITE.drawH + 2),
          BEETLE_SPRITE.drawW,
          BEETLE_SPRITE.drawH
        );
        ctx.restore();
        return;
      }
      // Spiky Acorn Beetle (bronze helmet shell — throw carrot!)
      const step = Math.sin(state.time * 13) * 2.5;
      ctx.fillStyle = '#291e1a';
      ctx.beginPath();
      ctx.arc(-9 + step, -3, 3.2, 0, Math.PI * 2);
      ctx.arc(0 - step, -3, 3.2, 0, Math.PI * 2);
      ctx.arc(9 + step, -3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      // Armored shell
      ctx.fillStyle = e.clinkTimer > 0 ? '#ffe79e' : '#b87638';
      ctx.beginPath();
      ctx.arc(0, -11, 16, Math.PI, 0);
      ctx.lineTo(16, -4);
      ctx.lineTo(-16, -4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5c3618';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Metallic top spikes (clear visual signal: don't stomp!)
      ctx.fillStyle = '#f5d98e';
      for (const sx of [-9, 0, 9]) {
        ctx.beginPath();
        ctx.moveTo(sx - 3.5, -24);
        ctx.lineTo(sx, -33);
        ctx.lineTo(sx + 3.5, -24);
        ctx.closePath();
        ctx.fill();
      }
      // Snout & determined eye
      ctx.fillStyle = '#3b281e';
      ctx.beginPath();
      ctx.arc(13, -9, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff6b4a';
      ctx.beginPath();
      ctx.arc(15, -10, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWindZone(wz) {
    ctx.save();
    // Soft translucent updraft / tailwind column
    const grad = wz.fy < 0
      ? ctx.createLinearGradient(wz.x, wz.y + wz.h, wz.x, wz.y)
      : ctx.createLinearGradient(wz.x, wz.y, wz.x + wz.w, wz.y);
    grad.addColorStop(0, 'rgba(205, 240, 255, 0.22)');
    grad.addColorStop(0.65, 'rgba(205, 240, 255, 0.11)');
    grad.addColorStop(1, 'rgba(205, 240, 255, 0.02)');
    ctx.fillStyle = grad;
    roundRect(ctx, wz.x, wz.y, wz.w, wz.h, 12);
    ctx.fill();

    // Animated swirling wind ribbons
    ctx.strokeStyle = 'rgba(232, 248, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    if (wz.fy < 0) {
      const cols = Math.max(2, Math.floor(wz.w / 34));
      for (let i = 0; i < cols; i++) {
        const lx = wz.x + ((i + 0.5) / cols) * wz.w;
        const cycle = ((state.time * 1.45 + i * 0.37) % 1);
        const ly = wz.y + wz.h - cycle * wz.h;
        const len = Math.min(44, wz.h * 0.28);
        const alpha = Math.sin(cycle * Math.PI);
        ctx.globalAlpha = alpha * 0.7;
        ctx.beginPath();
        ctx.moveTo(lx + Math.sin(state.time * 4 + i) * 6, ly);
        ctx.quadraticCurveTo(lx - Math.sin(state.time * 4 + i) * 8, ly - len * 0.5, lx + Math.cos(state.time * 3 + i) * 5, ly - len);
        ctx.stroke();
      }
    } else if (wz.fx !== 0) {
      const rows = Math.max(2, Math.floor(wz.h / 34));
      const dir = Math.sign(wz.fx);
      for (let i = 0; i < rows; i++) {
        const ly = wz.y + ((i + 0.5) / rows) * wz.h;
        const cycle = ((state.time * 1.6 + i * 0.31) % 1);
        const lx = dir > 0 ? wz.x + cycle * wz.w : wz.x + wz.w - cycle * wz.w;
        const len = 36 * dir;
        ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.7;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + len, ly + Math.sin(state.time * 5 + i) * 4);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawCrumblePlatform(cp) {
    ctx.save();
    if (cp.state === 'fallen') {
      // Faint mossy regrowth outline so player knows it comes back
      ctx.strokeStyle = 'rgba(210, 232, 180, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      roundRect(ctx, cp.x + 2, cp.y + 2, cp.w - 4, cp.h - 4, 6);
      ctx.stroke();
      ctx.restore();
      return;
    }
    const shakeX = cp.state === 'shaking' ? Math.sin(cp.shakePhase) * 3.2 : 0;
    const shakeY = cp.state === 'shaking' ? Math.cos(cp.shakePhase * 1.3) * 1.6 : 0;
    ctx.translate(Math.round(cp.x + shakeX), Math.round(cp.y + shakeY));

    const ov = getBuiltinSpriteOverride('crumble');
    if (ov) {
      const dh = Math.max(cp.h + 10, ov.sprite.drawH || 34);
      drawCustomSprite(ctx, ov, {
        x: -3,
        y: -6,
        w: cp.w + 6,
        h: dh,
        anchor: 'center',
        time: state.time,
      });
      ctx.restore();
      return;
    }

    if (CRUMBLE_BRIDGE_SPRITE.loaded) {
      const src = CRUMBLE_BRIDGE_SPRITE.bitmap || CRUMBLE_BRIDGE_SPRITE.img;
      const dh = Math.max(cp.h + 8, 28);
      ctx.drawImage(src, -3, -5, cp.w + 6, dh);
      ctx.restore();
      return;
    }

    // Weathered cracked planks
    ctx.fillStyle = cp.state === 'shaking' ? '#9e6b44' : '#855c3c';
    roundRect(ctx, 0, 0, cp.w, cp.h, 6);
    ctx.fill();
    ctx.strokeStyle = '#3b2517';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Mossy tufts on top
    ctx.fillStyle = '#6da34d';
    ctx.fillRect(6, 1, cp.w - 12, 5);

    // Cracks across planks (clear visual cue that this bridge crumbles!)
    ctx.strokeStyle = '#2d1a0f';
    ctx.lineWidth = 1.8;
    const cracks = Math.max(2, Math.floor(cp.w / 36));
    for (let i = 1; i <= cracks; i++) {
      const cx = (i / (cracks + 1)) * cp.w;
      ctx.beginPath();
      ctx.moveTo(cx, 2);
      ctx.lineTo(cx - 4, cp.h * 0.5);
      ctx.lineTo(cx + 3, cp.h - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSwitch(sw) {
    ctx.save();
    const x = sw.x;
    const y = sw.y;
    const bellX = x + Math.round(BELL_SWITCH_SPRITE.drawW * 0.442);
    const bellY = y - Math.round(BELL_SWITCH_SPRITE.drawH * 0.412) + 2;

    // Glow when rung
    if (sw.active) {
      drawGlow(ctx, bellX, bellY, 44, '#ffe078', 0.88);
    }

    const ov = getBuiltinSpriteOverride('bell');
    if (ov) {
      const dw = ov.sprite.drawW || 55;
      const dh = ov.sprite.drawH || 76;
      drawCustomSprite(ctx, ov, {
        x: x - dw * 0.28,
        y: y - dh + 2,
        w: dw,
        h: dh,
        anchor: 'bottom',
        useAction: !!sw.active,
        time: state.time,
      });
      ctx.restore();
      return;
    }

    if (BELL_SWITCH_SPRITE.loaded) {
      const swing = Math.sin(sw.ringAnim * Math.PI * 5) * sw.ringAnim * 0.14;
      ctx.save();
      ctx.translate(x, y);
      if (swing !== 0) ctx.rotate(swing);
      const src = sw.active
        ? (BELL_SWITCH_SPRITE.bitmap || BELL_SWITCH_SPRITE.img)
        : (BELL_SWITCH_SPRITE.unlitBitmap || BELL_SWITCH_SPRITE.bitmap || BELL_SWITCH_SPRITE.img);
      ctx.drawImage(
        src,
        Math.round(-BELL_SWITCH_SPRITE.drawW * 0.28),
        Math.round(-BELL_SWITCH_SPRITE.drawH + 2),
        BELL_SWITCH_SPRITE.drawW,
        BELL_SWITCH_SPRITE.drawH
      );
      ctx.restore();
      if (!sw.active) {
        const pulse = 0.5 + 0.5 * Math.sin(state.time * 4.5);
        ctx.strokeStyle = `rgba(255, 224, 120, ${0.35 + pulse * 0.45})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bellX, bellY, 16 + pulse * 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Wooden bell post
    ctx.fillStyle = '#5c3c24';
    ctx.fillRect(x - 5, y - 64, 10, 64);
    ctx.fillStyle = '#734b2e';
    ctx.fillRect(x - 5, y - 64, 24, 8);

    // Swinging Brass Acorn Bell
    const swing = Math.sin(sw.ringAnim * Math.PI * 5) * sw.ringAnim * 0.45;
    ctx.translate(x + 12, y - 56);
    ctx.rotate(swing);

    ctx.fillStyle = sw.active ? '#ffdf6b' : '#c99342';
    ctx.beginPath();
    ctx.arc(0, 12, 12, Math.PI, 0);
    ctx.lineTo(14, 22);
    ctx.lineTo(-14, 22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4a3114';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Clapper
    ctx.fillStyle = '#5c3c24';
    ctx.beginPath();
    ctx.arc(0, 23, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Target hint shimmer when unlit
    if (!sw.active) {
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 4.5);
      ctx.strokeStyle = `rgba(255, 224, 120, ${0.35 + pulse * 0.45})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 14, 17 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGate(g) {
    ctx.save();
    if (g.kind === 'bridge') {
      // Unextended anchor posts
      ctx.fillStyle = '#5c3c24';
      ctx.fillRect(g.x - 4, g.y - 8, 8, 30);
      ctx.fillRect(g.x + g.w - 4, g.y - 8, 8, 30);

      if (g.progress > 0.04) {
        const curW = Math.max(8, g.w * g.progress);
        const ovB = getBuiltinSpriteOverride('gate_bridge');
        if (ovB) {
          const dh = Math.max((g.h || 22) + 8, ovB.sprite.drawH || 32);
          ctx.save();
          ctx.beginPath();
          ctx.rect(g.x, g.y - 8, curW, dh + 10);
          ctx.clip();
          drawCustomSprite(ctx, ovB, {
            x: g.x,
            y: g.y - 4,
            w: g.w,
            h: dh,
            anchor: 'center',
            time: state.time,
          });
          ctx.restore();
        } else if (ROPE_BRIDGE_SPRITE.loaded) {
          const src = ROPE_BRIDGE_SPRITE.bitmap || ROPE_BRIDGE_SPRITE.img;
          const sw = ROPE_BRIDGE_SPRITE.img.naturalWidth || 680;
          const sh = ROPE_BRIDGE_SPRITE.img.naturalHeight || 70;
          // 3-slice along braided rope-band seams (0.145 .. 0.855) matching bridge-sheet.png's flat side-profile
          const sLeftW = Math.round(sw * 0.145);
          const sRightX = Math.round(sw * 0.855);
          const sRightW = sw - sRightX;
          const sMidX = sLeftW;
          const sMidW = sRightX - sLeftW;

          const dh = Math.max((g.h || 22) + 4, 26);
          const dy = Math.round(g.y - 2);
          const scale = dh / sh;
          const capL = Math.min(Math.round(sLeftW * scale), Math.floor(g.w * 0.42));
          const capR = Math.min(Math.round(sRightW * scale), Math.floor(g.w * 0.42));
          const dx = Math.round(g.x);
          const dw = Math.round(g.w);

          ctx.save();
          ctx.beginPath();
          ctx.rect(dx, dy - 4, curW, dh + 8);
          ctx.clip();

          // Left cap
          ctx.drawImage(src, 0, 0, sLeftW, sh, dx, dy, capL, dh);

          // Seamlessly tiled middle rope segments
          const midStart = dx + capL;
          const midEnd = dx + dw - capR;
          const midSpan = midEnd - midStart;
          if (midSpan > 0) {
            const tileW = Math.max(24, Math.round(sMidW * scale));
            let curX = midStart;
            while (curX < midEnd) {
              const rem = midEnd - curX;
              const drawTileW = Math.min(tileW, rem);
              const srcTileW = (drawTileW / tileW) * sMidW;
              ctx.drawImage(src, sMidX, 0, srcTileW, sh, curX, dy, drawTileW, dh);
              curX += drawTileW;
            }
          }

          // Right cap
          ctx.drawImage(src, sRightX, 0, sRightW, sh, midEnd, dy, capR, dh);
          ctx.restore();
        } else {
          ctx.fillStyle = '#d49a4a';
          roundRect(ctx, g.x, g.y, curW, g.h || 22, 5);
          ctx.fill();
          ctx.strokeStyle = '#4a2e16';
          ctx.lineWidth = 2;
          ctx.stroke();
          // Golden rope lashings
          ctx.strokeStyle = '#ffe285';
          ctx.lineWidth = 2;
          for (let px = g.x + 18; px < g.x + curW - 8; px += 24) {
            ctx.beginPath();
            ctx.moveTo(px, g.y + 2);
            ctx.lineTo(px, g.y + (g.h || 22) - 2);
            ctx.stroke();
          }
        }
      } else {
        // Dotted ghost preview showing where the bridge will extend
        ctx.strokeStyle = 'rgba(255, 224, 130, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        roundRect(ctx, g.x + 2, g.y + 2, g.w - 4, (g.h || 22) - 4, 5);
        ctx.stroke();
      }
    } else {
      // Pine Gate door that retracts upward/downward when opened
      const doorH = g.h * (1 - g.progress);
      if (doorH > 2) {
        const dy = g.y + (g.h - doorH);
        const ovD = getBuiltinSpriteOverride('gate_door');
        if (ovD) {
          const dw = Math.max(g.w + 10, ovD.sprite.drawW || 40);
          const dx = Math.round(g.x + g.w / 2 - dw / 2);
          ctx.save();
          ctx.beginPath();
          ctx.rect(dx, dy, dw, doorH);
          ctx.clip();
          drawCustomSprite(ctx, ovD, {
            x: dx,
            y: dy,
            w: dw,
            h: g.h,
            anchor: 'bottom',
            time: state.time,
          });
          ctx.restore();
        } else if (PINE_GATE_SPRITE.loaded) {
          const src = PINE_GATE_SPRITE.bitmap || PINE_GATE_SPRITE.img;
          const dw = Math.max(g.w + 10, 40);
          const dx = Math.round(g.x + g.w / 2 - dw / 2);
          ctx.save();
          ctx.beginPath();
          ctx.rect(dx, dy, dw, doorH);
          ctx.clip();
          ctx.drawImage(src, dx, dy, dw, g.h);
          ctx.restore();
        } else {
          ctx.fillStyle = '#6b472b';
          roundRect(ctx, g.x, dy, g.w, doorH, 5);
          ctx.fill();
          ctx.strokeStyle = '#2e1c0f';
          ctx.lineWidth = 2;
          ctx.stroke();
          // Golden emblem lock
          if (doorH > 32) {
            ctx.fillStyle = '#f2c15a';
            ctx.beginPath();
            ctx.arc(g.x + g.w / 2, dy + doorH / 2, 6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    ctx.restore();
  }

  function drawBoostRing(r) {
    ctx.save();
    const bobY = Math.sin(r.phase * 0.55) * 3.5;
    const scale = 1 + r.pulse * 0.24;
    const rad = r.radius;
    const readyAlpha = r.cooldown > 0 ? 0.58 : 1;

    ctx.translate(r.x, r.y + bobY);
    ctx.scale(scale, scale);

    // Warm, cozy firefly lantern glow nestled in the wreath
    drawGlow(ctx, 0, 0, rad * 1.4, '#f5d27a', r.cooldown > 0 ? 0.22 : 0.55);

    // Natural flowing breeze wisps & drifting dandelion seeds showing launch direction
    const boostAng = Math.atan2(r.vy, r.vx || 0.001);
    ctx.save();
    ctx.rotate(boostAng);
    ctx.globalAlpha *= readyAlpha * 0.82;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const flow = ((state.time * 1.35 + (i + 1) * 0.33) % 1);
      const x0 = -rad * 0.55 + flow * rad * 0.55;
      const x1 = x0 + rad * 0.55;
      const yOff = i * 8.5;
      const fade = Math.sin(flow * Math.PI);
      ctx.strokeStyle = `rgba(247, 239, 210, ${fade * 0.72})`;
      ctx.lineWidth = i === 0 ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(x0, yOff);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, yOff + Math.sin(state.time * 5 + i) * 3.5, x1, yOff - i * 1.5);
      ctx.stroke();

      // Tiny drifting dandelion seed tuft at the tip of the breeze
      if (fade > 0.25) {
        ctx.fillStyle = `rgba(255, 248, 220, ${fade * 0.9})`;
        ctx.beginPath();
        ctx.arc(x1, yOff - i * 1.5, i === 0 ? 2.4 : 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Organic hand-woven willow-vine wreath
    ctx.save();
    ctx.globalAlpha *= readyAlpha;
    const ovWreath = getBuiltinSpriteOverride('wreath');
    if (ovWreath) {
      const dw = ovWreath.sprite.drawW || Math.round(rad * 2.55);
      const dh = ovWreath.sprite.drawH || Math.round(rad * 2.55);
      drawCustomSprite(ctx, ovWreath, {
        x: -dw / 2,
        y: -dh / 2,
        w: dw,
        h: dh,
        anchor: 'center',
        time: state.time,
      });
    } else if (BOOST_RING_SPRITE.loaded) {
      const src = BOOST_RING_SPRITE.bitmap || BOOST_RING_SPRITE.img;
      const size = Math.round(rad * 2.55);
      ctx.drawImage(src, Math.round(-size / 2), Math.round(-size / 2), size, size);
    } else {
      const drawWavyVine = (rBase, amp, freq, phaseOff, color, width) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        const segs = 28;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const rr = rBase + Math.sin(a * freq + phaseOff) * amp;
          const vx = Math.cos(a) * rr;
          const vy = Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();
      };

      // Dark storybook outline -> warm bark -> braided lighter twig highlight
      drawWavyVine(rad, 1.8, 5, 0.4, '#24180f', 7.2);
      drawWavyVine(rad, 1.8, 5, 0.4, '#6b4a2e', 4.4);
      drawWavyVine(rad - 0.6, 2.2, 4, 2.1, '#8c6642', 1.8);

      // 5 stitched woodland leaves tucked around the vine wreath
      const leafAngles = [-2.55, -1.25, -0.15, 1.15, 2.35];
      for (let i = 0; i < leafAngles.length; i++) {
        const a = leafAngles[i];
        const lx = Math.cos(a) * rad;
        const ly = Math.sin(a) * rad;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(a + Math.PI * 0.5 + (i % 2 === 0 ? 0.22 : -0.22));
        ctx.fillStyle = i % 2 === 0 ? '#4d7d4a' : '#618f54';
        ctx.strokeStyle = '#1f301e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.quadraticCurveTo(0, -6.5, 8, 0);
        ctx.quadraticCurveTo(0, 6.5, -7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Subtle center stitch vein
        ctx.strokeStyle = 'rgba(225, 240, 200, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.lineTo(4.5, 0);
        ctx.stroke();
        ctx.restore();
      }

      // 2 cozy little forest blossoms on the wreath
      for (const ba of [-0.7, 1.75]) {
        const bx = Math.cos(ba) * (rad + 1);
        const by = Math.sin(ba) * (rad + 1);
        ctx.fillStyle = '#f5e4b8';
        ctx.strokeStyle = '#382616';
        ctx.lineWidth = 1.2;
        for (let p = 0; p < 4; p++) {
          const pa = ba + (p * Math.PI) / 2;
          ctx.beginPath();
          ctx.arc(bx + Math.cos(pa) * 3.2, by + Math.sin(pa) * 3.2, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#e09a3a';
        ctx.beginPath();
        ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 4 fluttering woodland fireflies orbiting organically around the vine wreath
    const fireflyCount = 4;
    for (let i = 0; i < fireflyCount; i++) {
      const ang = r.phase * 0.72 + (i * Math.PI * 2) / fireflyCount;
      const orbitR = rad + 5 + Math.sin(r.phase * 1.4 + i * 2.1) * 4.5;
      const fx = Math.cos(ang) * orbitR;
      const fy = Math.sin(ang) * orbitR;
      const glowPulse = 0.65 + 0.35 * Math.sin(state.time * 6 + i * 1.7);

      drawGlow(ctx, fx, fy, 11, '#ffe680', glowPulse * readyAlpha * 0.75);

      // Tiny fluttering wings
      const wing = Math.sin(state.time * 24 + i * 2) * 2.2;
      ctx.fillStyle = 'rgba(235, 245, 230, 0.55)';
      ctx.beginPath();
      ctx.ellipse(fx - 2.2, fy - 2.2 + wing * 0.4, 2.6, 1.4, -0.5, 0, Math.PI * 2);
      ctx.ellipse(fx + 2.2, fy - 2.2 - wing * 0.4, 2.6, 1.4, 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Warm firefly lantern body
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawFallingHazard(f) {
    if (f.state === 'respawning') return;
    ctx.save();
    const shakeX = f.state === 'shaking' ? Math.sin(state.time * 55) * 3 : 0;
    ctx.translate(f.x + shakeX, f.y);

    // Pine twig anchor when hanging
    if (f.state === 'hanging' || f.state === 'shaking') {
      ctx.strokeStyle = '#4a321e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, -18);
      ctx.lineTo(14, -18);
      ctx.stroke();
    }

    // Spiky mountain pinecone
    const ovCone = getBuiltinSpriteOverride('pinecone');
    if (ovCone) {
      const dw = ovCone.sprite.drawW || 31;
      const dh = ovCone.sprite.drawH || 40;
      drawCustomSprite(ctx, ovCone, {
        x: -dw / 2,
        y: -dh / 2,
        w: dw,
        h: dh,
        anchor: 'center',
        time: state.time,
      });
    } else if (PINECONE_SPRITE.loaded) {
      const src = PINECONE_SPRITE.bitmap || PINECONE_SPRITE.img;
      ctx.drawImage(
        src,
        Math.round(-PINECONE_SPRITE.drawW / 2),
        Math.round(-PINECONE_SPRITE.drawH / 2),
        PINECONE_SPRITE.drawW,
        PINECONE_SPRITE.drawH
      );
    } else {
      ctx.fillStyle = '#6e4527';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#361e0f';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Pinecone scales
      ctx.strokeStyle = '#a36e42';
      ctx.lineWidth = 1.6;
      for (const sy of [-7, 0, 7]) {
        ctx.beginPath();
        ctx.moveTo(-8, sy);
        ctx.lineTo(0, sy + 4);
        ctx.lineTo(8, sy);
        ctx.stroke();
      }
    }

    // Exclamation telegraph when about to fall!
    if (f.state === 'shaking') {
      ctx.fillStyle = '#ffd659';
      ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, -22);
    }

    ctx.restore();
  }

  function drawCampsiteGoal(goal) {
    const x = goal.x;
    const y = goal.y;

    // Cozy A-frame canvas tent
    ctx.save();
    ctx.translate(x + 34, y);

    // Tent shadow
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 72, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (TENT_SPRITE.loaded) {
      const src = TENT_SPRITE.bitmap || TENT_SPRITE.img;
      // Flat horizontal bottom sits flush on the grass baseline
      ctx.drawImage(
        src,
        Math.round(-TENT_SPRITE.drawW / 2),
        Math.round(-TENT_SPRITE.drawH + 2),
        TENT_SPRITE.drawW,
        TENT_SPRITE.drawH
      );
      ctx.restore();
    } else {
      // Fallback procedural tent while image loads
      ctx.fillStyle = '#e69b3a';
      ctx.beginPath();
      ctx.moveTo(-54, 0);
      ctx.lineTo(0, -82);
      ctx.lineTo(54, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6b4218';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#f5e2ba';
      ctx.beginPath();
      ctx.moveTo(-36, 0);
      ctx.lineTo(0, -82);
      ctx.lineTo(36, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#2d231d';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(0, -48);
      ctx.lineTo(18, 0);
      ctx.closePath();
      ctx.fill();

      const wave = Math.sin(state.time * 5) * 3;
      ctx.strokeStyle = '#5c3c24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -82);
      ctx.lineTo(0, -104);
      ctx.stroke();

      ctx.fillStyle = '#d9483b';
      ctx.beginPath();
      ctx.moveTo(0, -104);
      ctx.lineTo(24, -97 + wave);
      ctx.lineTo(0, -90);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    // Crackling Campfire to the left of the tent (clear of the left guy-line stake)
    const fx = x - 86;
    const fy = y;
    const flicker = Math.sin(state.time * 16) * 2.5;

    drawGlow(ctx, fx, fy - 24, 56 + flicker * 2, 'rgba(255, 190, 75, 0.55)', 1);

    if (CAMPFIRE_SPRITE.loaded) {
      const col = Math.floor(state.time * 9) % CAMPFIRE_SPRITE.cols;
      const src = CAMPFIRE_SPRITE.bitmap || CAMPFIRE_SPRITE.img;
      const cw = CAMPFIRE_SPRITE.img.naturalWidth / CAMPFIRE_SPRITE.cols;
      const ch = CAMPFIRE_SPRITE.img.naturalHeight;
      ctx.drawImage(
        src,
        col * cw,
        0,
        cw,
        ch,
        Math.round(fx - CAMPFIRE_SPRITE.drawW / 2),
        Math.round(fy - CAMPFIRE_SPRITE.drawH + 2),
        CAMPFIRE_SPRITE.drawW,
        CAMPFIRE_SPRITE.drawH
      );
      return;
    }

    // Fallback procedural campfire while image loads
    ctx.fillStyle = '#6b4528';
    ctx.fillRect(fx - 16, fy - 7, 32, 7);
    ctx.fillStyle = '#787e82';
    for (let sx = -16; sx <= 16; sx += 8) {
      ctx.beginPath();
      ctx.arc(fx + sx, fy - 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer flame
    ctx.fillStyle = '#f26a24';
    ctx.beginPath();
    ctx.moveTo(fx - 12, fy - 6);
    ctx.quadraticCurveTo(fx - 8, fy - 28 - flicker, fx, fy - 34 - flicker);
    ctx.quadraticCurveTo(fx + 10, fy - 26, fx + 12, fy - 6);
    ctx.closePath();
    ctx.fill();

    // Inner bright flame
    ctx.fillStyle = '#ffe169';
    ctx.beginPath();
    ctx.moveTo(fx - 6, fy - 6);
    ctx.quadraticCurveTo(fx, fy - 22 + flicker * 0.6, fx + 6, fy - 6);
    ctx.closePath();
    ctx.fill();
  }

  function drawPlayer() {
    const p = state.player;
    if (!p) return;

    // Blink during invulnerability
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 14) % 2 === 0) {
      return;
    }

    // Choose spritesheet row & col
    let row = 0;
    let col = 0;

    if (!p.grounded) {
      row = 1;
      if (p.vy < -320) col = 1;
      else if (p.vy < -150) col = 2;
      else if (p.vy <= 140) col = 3; // Apex with carrot held high!
      else if (p.vy <= 360) col = 4;
      else col = 5;
    } else if (p.landTimer > 0) {
      row = 1;
      col = p.landTimer > 0.065 ? 6 : 7;
    } else if (Math.abs(p.vx) > 14) {
      row = 0;
      col = Math.floor(p.walkPhase) % 8;
    } else {
      row = 0;
      col = 0;
    }

    const footX = p.x + p.w / 2;
    const footY = p.y + p.h;

    // Soft ground shadow
    if (p.grounded) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.beginPath();
      ctx.ellipse(footX, footY + 1, 20, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(footX, footY);
    const isIdle = p.grounded && p.landTimer <= 0 && Math.abs(p.vx) <= 14;
    const idleBob = isIdle && !IDLE_SPRITE.loaded ? Math.sin(state.time * 3.5) * 1.4 : 0;
    ctx.scale(p.facing * p.squashX, p.squashY);

    if (p.throwTimer > 0 && THROW_SPRITE.loaded) {
      const progress = 1 - p.throwTimer / p.throwDuration;
      const tCol = Math.min(THROW_SPRITE.cols - 1, Math.floor(progress * THROW_SPRITE.cols));
      const src = THROW_SPRITE.baked ? THROW_SPRITE.baked.source : THROW_SPRITE.img;
      const cw = THROW_SPRITE.baked ? THROW_SPRITE.baked.cellW : THROW_SPRITE.cellW;
      const ch = THROW_SPRITE.baked ? THROW_SPRITE.baked.cellH : THROW_SPRITE.cellH;
      ctx.drawImage(
        src,
        tCol * cw,
        0,
        cw,
        ch,
        Math.round(-THROW_SPRITE.drawW / 2 - 2),
        Math.round(-THROW_SPRITE.drawH + 5 + idleBob),
        THROW_SPRITE.drawW,
        THROW_SPRITE.drawH
      );
    } else if (isIdle && IDLE_ACTIONS_SPRITE.loaded && ((p.idleTime >= 4.0 && p.idleTime < 6.8) || p.idleTime >= 9.0)) {
      let aRow = 0;
      let aCol = 0;
      if (p.idleTime < 6.8) {
        // Eating a carrot (row 0): raise -> bite -> chew -> bite -> chew -> happy crumbs smile
        const et = p.idleTime - 4.0;
        aRow = 0;
        if (et < 0.45) aCol = 0;
        else if (et < 0.95) aCol = 1;
        else if (et < 1.45) aCol = 2;
        else if (et < 1.90) aCol = 1;
        else if (et < 2.35) aCol = 2;
        else aCol = 3;
      } else {
        // Sitting down and resting (row 1): bend knees -> sit awake -> cozy nap breathing loop
        const st = p.idleTime - 9.0;
        aRow = 1;
        if (st < 0.25) aCol = 0;
        else if (st < 1.35) aCol = 1;
        else aCol = Math.floor((st - 1.35) / 1.35) % 2 === 0 ? 2 : 3;
      }
      const src = IDLE_ACTIONS_SPRITE.baked ? IDLE_ACTIONS_SPRITE.baked.source : IDLE_ACTIONS_SPRITE.img;
      const cw = IDLE_ACTIONS_SPRITE.baked ? IDLE_ACTIONS_SPRITE.baked.cellW : IDLE_ACTIONS_SPRITE.cellW;
      const ch = IDLE_ACTIONS_SPRITE.baked ? IDLE_ACTIONS_SPRITE.baked.cellH : IDLE_ACTIONS_SPRITE.cellH;
      ctx.drawImage(
        src,
        aCol * cw,
        aRow * ch,
        cw,
        ch,
        Math.round(-SPRITE.drawW / 2 - 4),
        Math.round(-IDLE_ACTIONS_SPRITE.drawH + 4),
        IDLE_ACTIONS_SPRITE.drawW,
        IDLE_ACTIONS_SPRITE.drawH
      );
    } else if (isIdle && IDLE_SPRITE.loaded) {
      // Cozy organic idle: occasional happy blink (frame 1) + gentle breathing/carrot-bob cycle (0 -> 2 -> 3 -> 0)
      const blinkCycle = state.time % 3.6;
      let iCol = 0;
      if (blinkCycle > 2.4 && blinkCycle < 2.66) {
        iCol = 1;
      } else {
        const seq = [0, 0, 2, 3, 2, 0];
        iCol = seq[Math.floor(state.time * 1.35) % seq.length];
      }
      const src = IDLE_SPRITE.baked ? IDLE_SPRITE.baked.source : IDLE_SPRITE.img;
      const cw = IDLE_SPRITE.baked ? IDLE_SPRITE.baked.cellW : IDLE_SPRITE.cellW;
      const ch = IDLE_SPRITE.baked ? IDLE_SPRITE.baked.cellH : IDLE_SPRITE.cellH;
      ctx.drawImage(
        src,
        iCol * cw,
        0,
        cw,
        ch,
        Math.round(-IDLE_SPRITE.drawW / 2 - 4),
        Math.round(-IDLE_SPRITE.drawH + 4),
        IDLE_SPRITE.drawW,
        IDLE_SPRITE.drawH
      );
    } else if (SPRITE.loaded) {
      // Shift slightly left (-4) so torso/feet align cleanly with hitbox center while backpack trails behind
      const src = SPRITE.baked ? SPRITE.baked.source : SPRITE.img;
      const cw = SPRITE.baked ? SPRITE.baked.cellW : SPRITE.cellW;
      const ch = SPRITE.baked ? SPRITE.baked.cellH : SPRITE.cellH;
      ctx.drawImage(
        src,
        col * cw,
        row * ch,
        cw,
        ch,
        Math.round(-SPRITE.drawW / 2 - 4),
        Math.round(-SPRITE.drawH + 4 + idleBob),
        SPRITE.drawW,
        SPRITE.drawH
      );
    } else {
      ctx.fillStyle = '#d9483b';
      roundRect(ctx, -18, -64, 36, 64, 10);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawHeartPickup(ht) {
    if (ht.collected) return;
    const y = ht.y + Math.sin(state.time * 3.5 + ht.bob) * 5;
    const ov = getBuiltinSpriteOverride('heart');
    if (ov) {
      const dw = ov.sprite.drawW || 36;
      const dh = ov.sprite.drawH || 36;
      drawCustomSprite(ctx, ov, {
        x: ht.x - dw / 2,
        y: y - dh / 2,
        w: dw,
        h: dh,
        anchor: 'center',
        time: state.time + ht.bob * 0.25,
      });
      return;
    }
    const pulse = 1 + Math.sin(state.time * 6 + ht.bob) * 0.08;
    ctx.save();
    ctx.translate(ht.x, y);
    ctx.scale(pulse, pulse);

    // Warm ruby glow (pre-baked)
    drawGlow(ctx, 0, 0, 22, 'rgba(255, 107, 122, 0.65)', 1);

    if (HEART_SPRITE.loaded) {
      const src = HEART_SPRITE.bitmap || HEART_SPRITE.img;
      ctx.drawImage(
        src,
        Math.round(-HEART_SPRITE.drawW / 2),
        Math.round(-HEART_SPRITE.drawH / 2),
        HEART_SPRITE.drawW,
        HEART_SPRITE.drawH
      );
      ctx.restore();
      return;
    }

    // Fallback procedural heart shape while image loads
    ctx.fillStyle = '#ef4f5e';
    ctx.strokeStyle = '#7d1b28';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.bezierCurveTo(-14, 1, -14, -10, -6, -10);
    ctx.bezierCurveTo(-2, -10, 0, -6, 0, -4);
    ctx.bezierCurveTo(0, -6, 2, -10, 6, -10);
    ctx.bezierCurveTo(14, -10, 14, 1, 0, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-4.5, -5.5, 2.5, 1.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawProjectiles() {
    const ov = getBuiltinSpriteOverride('carrot');
    for (const pr of state.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.rot);

      if (ov) {
        const dw = ov.sprite.drawW || 16;
        const dh = ov.sprite.drawH || 32;
        drawCustomSprite(ctx, ov, {
          x: -dw / 2,
          y: -dh / 2,
          w: dw,
          h: dh,
          anchor: 'center',
          time: state.time,
        });
        ctx.restore();
        continue;
      }

      // Fallback procedural carrot if sprite override isn't loaded
      ctx.fillStyle = '#4ea649';
      ctx.beginPath();
      ctx.ellipse(-3, -13, 2.8, 6, -0.35, 0, Math.PI * 2);
      ctx.ellipse(3, -13, 2.8, 6, 0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f27c24';
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.quadraticCurveTo(0, -12, 6, -8);
      ctx.lineTo(1, 12);
      ctx.quadraticCurveTo(0, 14, -1, 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7d370e';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawAmbientAndParticles(theme) {
    // Ambient floating leaves or fireflies (viewport-culled!)
    const left = currentViewLeft;
    const right = currentViewRight;
    if (theme.ambientType === 'firefly') {
      ctx.fillStyle = '#fff08c';
      for (const a of state.ambient) {
        if (a.x < left || a.x > right) continue;
        const pulse = 0.4 + 0.6 * Math.sin(a.phase * 1.5);
        ctx.globalAlpha = pulse * 0.85;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.size * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      // Batched diamond leaves (zero per-leaf save/restore/rotate/ellipse!)
      ctx.fillStyle = theme.skyBot === '#f5b578' ? 'rgba(235, 130, 68, 0.72)' : 'rgba(130, 190, 95, 0.65)';
      ctx.beginPath();
      for (const a of state.ambient) {
        if (a.x < left || a.x > right) continue;
        const c = Math.cos(a.phase);
        const s = Math.sin(a.phase);
        const rx = a.size * 1.4;
        const ry = a.size * 0.65;
        ctx.moveTo(a.x + c * rx, a.y + s * rx);
        ctx.lineTo(a.x - s * ry, a.y + c * ry);
        ctx.lineTo(a.x - c * rx, a.y - s * rx);
        ctx.lineTo(a.x + s * ry, a.y - c * ry);
        ctx.closePath();
      }
      ctx.fill();
    }

    // Burst particles (viewport-culled)
    for (const pt of state.particles) {
      if (pt.x < left || pt.x > right) continue;
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBanner() {
    if (state.bannerTimer <= 0 || !state.bannerText) return;
    const alpha = Math.min(1, state.bannerTimer * 1.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
    const textW = ctx.measureText(state.bannerText).width;
    const boxW = textW + 38;
    const boxX = (VIEW_W - boxW) / 2;
    const boxY = 22;

    ctx.fillStyle = 'rgba(20, 30, 24, 0.82)';
    roundRect(ctx, boxX, boxY, boxW, 38, 19);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 166, 73, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#f9f1df';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.bannerText, VIEW_W / 2, boxY + 19);
    ctx.restore();
  }

  function drawStoryRibbon() {
    const sb = state.storyBeat;
    const p = state.player;
    if (!sb || !p) return;

    const elapsed = sb.maxTimer - sb.timer;
    const popIn = Math.min(1, elapsed * 6.5);
    // Gentle spring pop curve
    const popScale = popIn < 1 ? 0.65 + 0.35 * (1 + Math.sin(popIn * Math.PI) * 0.28) : 1;
    const fadeOut = Math.min(1, sb.timer * 2.5);
    const alpha = Math.max(0, Math.min(popIn, fadeOut));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 12.5px "Trebuchet MS", sans-serif';

    // Word-wrap into up to 2 compact lines
    const maxLineW = 190;
    const words = String(sb.text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxLineW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    const displayLines = lines.slice(0, 2);

    const widest = Math.max(70, ...displayLines.map((l) => ctx.measureText(l).width));
    const useSprite = THOUGHT_CLOUD_SPRITE.loaded;
    const cloudW = useSprite ? Math.max(widest + 58, 148) : (widest + 34);
    const cloudH = useSprite
      ? Math.max(displayLines.length > 1 ? 74 : 62, Math.round(cloudW * 0.36))
      : (displayLines.length > 1 ? 48 : 34);

    // Anchor cleanly above Pip's hair tufts (sprite extends ~30px above hitbox top p.y)
    const pipScreenX = p.x + p.w * 0.5 - state.cameraX;
    const pipHeadY = p.y - 34;
    const bob = Math.sin(state.time * 4.2) * 2.2;
    const cx = Math.max(cloudW * 0.5 + 14, Math.min(VIEW_W - cloudW * 0.5 - 14, pipScreenX + p.facing * 20));
    const cy = Math.max(cloudH * 0.5 + 14, Math.min(VIEW_H - cloudH * 0.5 - 40, pipHeadY - cloudH * 0.5 - 28 + bob));

    // Trailing thought dots cleanly spaced in the gap between Pip's head and cloud bottom
    const cloudBotY = cy + cloudH * 0.44;
    const dot1X = pipScreenX + (cx - pipScreenX) * 0.22;
    const dot1Y = pipHeadY - 4;
    const dot2X = pipScreenX + (cx - pipScreenX) * 0.54;
    const dot2Y = (dot1Y + cloudBotY) * 0.5 + bob * 0.35;

    if (useSprite) {
      if (THOUGHT_DOT_SM_SPRITE.loaded) {
        const s1 = THOUGHT_DOT_SM_SPRITE.bitmap || THOUGHT_DOT_SM_SPRITE.img;
        ctx.drawImage(s1, Math.round(dot1X - 5), Math.round(dot1Y - 5), 10, 10);
      }
      if (THOUGHT_DOT_LG_SPRITE.loaded) {
        const s2 = THOUGHT_DOT_LG_SPRITE.bitmap || THOUGHT_DOT_LG_SPRITE.img;
        ctx.drawImage(s2, Math.round(dot2X - 7.5), Math.round(dot2Y - 7.5), 15, 15);
      }

      ctx.translate(cx, cy);
      ctx.scale(popScale, popScale);

      const cSrc = THOUGHT_CLOUD_SPRITE.bitmap || THOUGHT_CLOUD_SPRITE.img;
      ctx.drawImage(
        cSrc,
        Math.round(-cloudW / 2),
        Math.round(-cloudH / 2),
        Math.round(cloudW),
        Math.round(cloudH)
      );
    } else {
      ctx.fillStyle = '#fffaf0';
      ctx.strokeStyle = '#2d241b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dot1X, dot1Y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(dot2X, dot2Y, 5.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Fluffy scalloped thought cloud body
      ctx.translate(cx, cy);
      ctx.scale(popScale, popScale);

      const hw = cloudW * 0.5;
      const hh = cloudH * 0.5;
      const puffs = [
        { x: -hw + 14, y: 2, r: hh * 0.72 },
        { x: -hw * 0.45, y: -hh * 0.36, r: hh * 0.82 },
        { x: 0, y: -hh * 0.42, r: hh * 0.88 },
        { x: hw * 0.45, y: -hh * 0.34, r: hh * 0.8 },
        { x: hw - 14, y: 2, r: hh * 0.72 },
        { x: hw * 0.42, y: hh * 0.34, r: hh * 0.72 },
        { x: 0, y: hh * 0.36, r: hh * 0.76 },
        { x: -hw * 0.42, y: hh * 0.34, r: hh * 0.72 },
      ];

      // Outer dark storybook outline pass
      ctx.fillStyle = '#2d241b';
      for (const pf of puffs) {
        ctx.beginPath();
        ctx.arc(pf.x, pf.y, pf.r + 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      roundRect(ctx, -hw + 8, -hh + 2, cloudW - 16, cloudH - 4, hh * 0.6);
      ctx.fill();

      // Soft warm cream cloud fill pass
      ctx.fillStyle = '#fffaf0';
      for (const pf of puffs) {
        ctx.beginPath();
        ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2);
        ctx.fill();
      }
      roundRect(ctx, -hw + 10, -hh + 4, cloudW - 20, cloudH - 8, hh * 0.55);
      ctx.fill();
    }

    // Crisp dark text inside thought cloud
    ctx.fillStyle = '#261e16';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (displayLines.length === 1) {
      ctx.fillText(displayLines[0], 0, 1);
    } else {
      ctx.fillText(displayLines[0], 0, -7);
      ctx.fillText(displayLines[1], 0, 9);
    }

    ctx.restore();
  }

  function roundRect(c, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.lineTo(x + w - rad, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rad);
    c.lineTo(x + w, y + h - rad);
    c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    c.lineTo(x + rad, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rad);
    c.lineTo(x, y + rad);
    c.quadraticCurveTo(x, y, x + rad, y);
    c.closePath();
  }

  function drawCustomObject(co) {
    if (co.kind === 'collectible' && co.collected) return;
    if (co.kind === 'enemy' && !co.alive && co.squishTimer <= 0) return;

    let drawX = co.x;
    let drawY = co.y;
    let squashX = 1;
    let squashY = 1;
    let alpha = 1;
    let facing = co.dir || 1;
    let useAction = false;
    let actionProgress = null;
    let anchor = 'bottom';

    if (co.kind === 'collectible') {
      anchor = 'center';
      const bobAmp = Number(co.cfg.bobAmp) || 0;
      const bobSpeed = Number(co.cfg.bobSpeed) || 3.4;
      drawY += Math.sin(state.time * bobSpeed + co.phase) * bobAmp;
      if (co.cfg.glow) {
        const cx = drawX + co.w / 2;
        const cy = drawY + co.h / 2;
        const r = Math.max(co.w, co.h) * 0.78;
        drawGlow(ctx, cx, cy, r, co.cfg.glowColor || '#ffe270', 0.52);
      }
    } else if (co.kind === 'bouncer') {
      if (co.bounceAnim > 0) {
        const b = Math.sin(co.bounceAnim * Math.PI);
        squashX = 1 + b * 0.25;
        squashY = 1 - b * 0.22;
      }
      if (co.actionTimer > 0) {
        useAction = true;
        actionProgress = 1 - co.actionTimer / 0.45;
      }
    } else if (co.kind === 'platform') {
      anchor = 'center';
      if (co.actionTimer > 0) useAction = true;
    } else if (co.kind === 'enemy') {
      if (!co.alive) {
        squashX = 1.3;
        squashY = 0.35;
        alpha = Math.min(1, co.squishTimer * 2);
      } else {
        if (co.hurtTimer > 0 && Math.floor(co.hurtTimer * 20) % 2 === 0) {
          alpha = 0.45;
        }
        if (co.cfg.movement === 'hop' && co.y < co.baseY - 2) {
          useAction = true;
        }
      }
    } else if (co.kind === 'decoration') {
      if (co.cfg.glow) {
        const cx = drawX + co.w / 2;
        const cy = drawY + co.h * 0.45;
        const r = Math.max(co.w, co.h) * 0.95;
        drawGlow(ctx, cx, cy, r, co.cfg.glowColor || '#ffd873', 0.48);
      }
    }

    drawCustomSprite(ctx, co.typeDef, {
      x: drawX,
      y: drawY,
      w: co.w,
      h: co.h,
      facing,
      squashX,
      squashY,
      alpha,
      anchor,
      useAction,
      actionProgress,
      time: state.time + co.phase * 0.25,
    });

    // Optional multi-HP indicator bar above damaged custom enemies
    if (co.kind === 'enemy' && co.alive && co.maxHp > 1 && co.hp < co.maxHp) {
      const bw = Math.max(28, co.w * 0.75);
      const bx = drawX + (co.w - bw) / 2;
      const by = drawY - 10;
      ctx.fillStyle = 'rgba(15, 22, 18, 0.75)';
      ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = '#ef5a4f';
      ctx.fillRect(bx + 1, by + 1, (bw - 2) * (co.hp / co.maxHp), 3);
    }

    // Optional floating caption / speech bubble on decoration objects
    if (co.kind === 'decoration' && co.cfg.text && String(co.cfg.text).trim()) {
      const txt = String(co.cfg.text).trim();
      ctx.save();
      ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
      const tw = ctx.measureText(txt).width + 18;
      const tx = drawX + co.w / 2 - tw / 2;
      const ty = drawY - 26;
      ctx.fillStyle = 'rgba(22, 32, 26, 0.84)';
      roundRect(ctx, tx, ty, tw, 20, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(247, 239, 224, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#fdf3dc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, drawX + co.w / 2, ty + 10);
      ctx.restore();
    }
  }

  function renderCustomLayer(lvl, filterFn) {
    const left = currentViewLeft;
    const right = currentViewRight;
    for (const co of (lvl.customObjects || [])) {
      if (co.x + co.w < left || co.x > right) continue;
      if (filterFn(co)) drawCustomObject(co);
    }
  }

  function renderWorldEntities(lvl, theme, camX, includeDynamic) {
    const left = camX - 120;
    const right = camX + VIEW_W + 120;
    currentViewLeft = left;
    currentViewRight = right;

    renderCustomLayer(lvl, (co) => co.kind === 'decoration' && co.cfg.layer !== 'front');
    for (const wz of (lvl.windZones || [])) {
      if (wz.x + wz.w >= left && wz.x <= right) drawWindZone(wz);
    }
    for (const s of (lvl.signs || [])) {
      if (s.x + 80 >= left && s.x - 80 <= right) drawSign(s);
    }
    for (const p of (lvl.platforms || [])) {
      if (p.x + p.w >= left && p.x <= right) drawPlatform(p, theme);
    }
    for (const cp of (lvl.crumblePlatforms || [])) {
      if (cp.x + cp.w >= left && cp.x <= right) drawCrumblePlatform(cp);
    }
    for (const g of (lvl.gates || [])) {
      if (g.x + g.w >= left && g.x <= right) drawGate(g);
    }
    for (const m of (lvl.movingPlatforms || [])) {
      if (m.x + m.w >= left && m.x <= right) drawPlatform(m, theme);
    }
    renderCustomLayer(lvl, (co) => co.kind === 'platform');
    for (const sw of (lvl.switches || [])) {
      if (sw.x + 60 >= left && sw.x - 60 <= right) drawSwitch(sw);
    }
    for (const r of (lvl.boostRings || [])) {
      if (r.x + 60 >= left && r.x - 60 <= right) drawBoostRing(r);
    }
    for (const h of (lvl.hazards || [])) {
      if (h.x + h.w >= left && h.x <= right) drawHazard(h);
    }
    for (const f of (lvl.fallingHazards || [])) {
      if (f.x + 40 >= left && f.x - 40 <= right) drawFallingHazard(f);
    }
    renderCustomLayer(lvl, (co) => co.kind === 'hazard');
    for (const m of (lvl.mushrooms || [])) {
      if (m.x + 48 >= left && m.x - 48 <= right) drawMushroom(m);
    }
    renderCustomLayer(lvl, (co) => co.kind === 'bouncer');
    for (const cp of (lvl.checkpoints || [])) {
      if (cp.x + 64 >= left && cp.x - 64 <= right) drawCheckpoint(cp);
    }
    if (lvl.goal && lvl.goal.x + 140 >= left && lvl.goal.x - 140 <= right) {
      drawCampsiteGoal(lvl.goal);
    }

    for (const c of (lvl.carrots || [])) {
      if (!c.collected && c.x + 32 >= left && c.x - 32 <= right) drawCarrot(c);
    }
    for (const st of (lvl.stars || [])) {
      if (!st.collected && st.x + 40 >= left && st.x - 40 <= right) drawStarMarshmallow(st);
    }
    for (const ht of (lvl.hearts || [])) {
      if (!ht.collected && ht.x + 40 >= left && ht.x - 40 <= right) drawHeartPickup(ht);
    }
    renderCustomLayer(lvl, (co) => co.kind === 'collectible');
    for (const e of (lvl.enemies || [])) {
      if (e.x + e.w + 30 >= left && e.x - 30 <= right) drawEnemy(e);
    }
    renderCustomLayer(lvl, (co) => co.kind === 'enemy');

    if (includeDynamic) {
      drawPlayer();
      drawProjectiles();
    }
    renderCustomLayer(lvl, (co) => co.kind === 'decoration' && co.cfg.layer === 'front');
    if (includeDynamic) {
      drawAmbientAndParticles(theme);
    }
  }

  function renderLevelObjects(lvl, theme, camX) {
    activeBuiltinOverrides = lvl.builtinOverrides || null;
    drawSkyAndBackdrop(theme, camX);
    drawStreamWater(theme, camX);

    ctx.save();
    ctx.translate(Math.round(-camX), 0);
    renderWorldEntities(lvl, theme, camX, false);
    ctx.restore();
  }

  function render() {
    if (state.mode === 'editor' && state.editorRenderHook) {
      state.editorRenderHook(ctx);
      return;
    }

    const lvl = state.level;
    if (!lvl) return;
    activeBuiltinOverrides = lvl.builtinOverrides || null;
    const theme = THEMES[lvl.theme] || THEMES.morning;

    let shakeX = 0;
    let shakeY = 0;
    if (state.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * 2 * state.shakeMag;
      shakeY = (Math.random() - 0.5) * 2 * state.shakeMag;
    }

    drawSkyAndBackdrop(theme, state.cameraX);
    drawStreamWater(theme, state.cameraX);

    ctx.save();
    ctx.translate(Math.round(-state.cameraX + shakeX), Math.round(shakeY));
    renderWorldEntities(lvl, theme, state.cameraX, true);
    ctx.restore();

    drawBanner();
    drawStoryRibbon();
  }

  // Expose engine hooks for the Mario Maker–style Level Editor
  window.CampingEngine = {
    canvas,
    ctx,
    VIEW_W,
    VIEW_H,
    LEVELS,
    campaign,
    applyCampaignData,
    THEMES,
    SPRITE,
    CUSTOM_TYPE_META,
    getCustomImage,
    computeCustomSpriteFrame,
    drawCustomSprite,
    drawGlow,
    requestRender,
    pokeEditor,
    setEditorPaused,
    state,
    sfx,
    buildRuntimeLevel,
    renderLevelObjects,
    hideOverlay,
    showOverlay,
    startNewGame,
    loadLevel,
    playCustomLevel(def, opts = {}) {
      state.isPlaytesting = !!opts.isPlaytesting;
      state.onExitPlaytest = opts.onExitPlaytest || null;
      loadLevelDef(def, true);
      state.mode = 'playing';
      hideOverlay();
      ensureLoopRunning();
    },
    enterEditor(renderHook) {
      state.mode = 'editor';
      state.isPlaytesting = false;
      state.editorRenderHook = renderHook;
      keys.left = false;
      keys.right = false;
      keys.jumpHeld = false;
      keys.jumpPressed = false;
      keys.throwPressed = false;
      hideOverlay();
      pokeEditor();
    },
    exitEditor() {
      state.editorRenderHook = null;
      state.isPlaytesting = false;
      state.onExitPlaytest = null;
      editorPaused = false;
      loadLevel(0, false);
      state.mode = 'playing';
      hideOverlay();
      ensureLoopRunning();
    },
  };

  // =========================================================================
  // Main Loop (120Hz Dedup, Visibility Pause, Idle Overlay & Editor Throttling)
  // =========================================================================
  function requestRender() {
    forceRender = true;
    if (!loopInitialized) return;
    if (!rafId && !document.hidden) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(frame);
    }
  }

  function ensureLoopRunning() {
    forceRender = true;
    if (!loopInitialized) return;
    if (!rafId && !document.hidden) {
      lastTime = performance.now();
      accum = 0;
      rafId = requestAnimationFrame(frame);
    }
  }

  function pokeEditor() {
    editorActiveUntil = performance.now() + 350;
    forceRender = true;
    if (!loopInitialized) return;
    if (!rafId && !document.hidden && !editorPaused) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(frame);
    }
  }

  function setEditorPaused(paused) {
    editorPaused = !!paused;
    if (editorPaused) {
      if (rafId && state.mode === 'editor') {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (state.mode === 'editor') {
      pokeEditor();
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      lastTime = performance.now();
      accum = 0;
      if (state.mode === 'playing' || (state.mode === 'editor' && !editorPaused)) {
        ensureLoopRunning();
      } else {
        requestRender();
      }
    }
  });

  function frame(now) {
    rafId = 0;
    if (document.hidden) return;

    const rawDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    if (state.mode === 'playing') {
      accum += rawDt;
      let stepped = false;
      while (accum >= STEP) {
        stepSimulation(STEP);
        accum -= STEP;
        stepped = true;
      }
      // On 120Hz ProMotion displays, only render when simulation actually advanced (cuts GPU work 50%!)
      if (stepped || forceRender) {
        forceRender = false;
        render();
      }
      rafId = requestAnimationFrame(frame);
      return;
    }

    if (state.mode === 'editor') {
      if (editorPaused) return;
      state.time += rawDt;
      const isActive = now < editorActiveUntil;
      const minInterval = isActive ? 16 : 85; // 60fps while interacting, ~12fps idle preview
      if (forceRender || now - lastEditorRenderTime >= minInterval) {
        forceRender = false;
        lastEditorRenderTime = now;
        render();
      }
      rafId = requestAnimationFrame(frame);
      return;
    }

    // Overlay modes (title / level_clear / game_over / victory): render once, 0% CPU when idle!
    if (forceRender) {
      forceRender = false;
      render();
    }
  }

  // Load external campaign.json (author-editable game defaults)
  if (typeof fetch === 'function') {
    fetch('./data/campaign.json', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          applyCampaignData(data);
          requestRender();
        }
      })
      .catch(() => {
        // Fallback to inline LEVELS when opened directly via file://
      });
  }

  loopInitialized = true;
  requestRender();
})();
