(() => {
  'use strict';

  const engine = window.CampingEngine;
  if (!engine) return;

  const { canvas, VIEW_W, VIEW_H, LEVELS, THEMES, SPRITE, state, sfx } = engine;

  const GRID = 40;
  const STORAGE_KEY = 'camping_adventure_custom_courses_v1';

  const TOOLS = [
    { id: 'ground', label: 'Ground', icon: '&#129521;', key: '1' },
    { id: 'bridge', label: 'Bridge', icon: '&#129717;', key: '2' },
    { id: 'lift_h', label: 'Lift &#8596;', icon: '&#8596;', key: '3' },
    { id: 'lift_v', label: 'Lift &#8597;', icon: '&#8597;', key: '4' },
    { id: 'mushroom', label: 'Mushroom', icon: '&#127812;', key: '5' },
    { id: 'hazard', label: 'Bramble', icon: '&#127797;', key: '6' },
    { id: 'checkpoint', label: 'Lantern', icon: '&#127982;', key: '7' },
    { id: 'sign', label: 'Sign', icon: '&#129703;', key: '8' },
    { id: 'carrot', label: 'Carrot', icon: '&#129365;', key: '9' },
    { id: 'star', label: 'Star', icon: '&#11088;', key: '0' },
    { id: 'heart', label: 'Heart', icon: '&#10084;', key: '' },
    { id: 'enemy', label: 'Hedgehog', icon: '&#129428;', key: '' },
    { id: 'spawn', label: 'Start', icon: '&#128681;', key: '' },
    { id: 'goal', label: 'Camp', icon: '&#9978;', key: '' },
    { id: 'eraser', label: 'Eraser', icon: '&#128465;', key: 'e' },
  ];

  const SIGN_PRESETS = ['CAMP ->', 'JUMP!', 'BOUNCE!', 'WATCH OUT!', 'SECRET ->', 'REST HERE'];
  let signPresetIdx = 0;

  // DOM Elements
  const dom = {
    btnToggle: document.getElementById('btn-editor-toggle'),
    chrome: document.getElementById('editor-chrome'),
    scrubber: document.getElementById('editor-scrubber'),
    palette: document.getElementById('editor-palette'),
    nameInput: document.getElementById('ed-name'),
    themeSelect: document.getElementById('ed-theme'),
    widthSelect: document.getElementById('ed-width'),
    btnUndo: document.getElementById('ed-undo'),
    btnRedo: document.getElementById('ed-redo'),
    btnCourses: document.getElementById('ed-courses'),
    btnShare: document.getElementById('ed-share'),
    btnClear: document.getElementById('ed-clear'),
    btnPlaytest: document.getElementById('ed-playtest'),
    btnBackToEditor: document.getElementById('btn-back-to-editor'),
    scrollRange: document.getElementById('ed-scroll'),
    btnPanLeft: document.getElementById('ed-pan-left'),
    btnPanRight: document.getElementById('ed-pan-right'),
    coordsText: document.getElementById('ed-coords'),
    toast: document.getElementById('editor-toast'),
    bottomHint: document.getElementById('bottom-hint'),
    coursesModal: document.getElementById('courses-modal'),
    cbSaveCurrent: document.getElementById('cb-save-current'),
    cbClose: document.getElementById('cb-close'),
    cbSavedList: document.getElementById('cb-saved-list'),
    cbTemplatesList: document.getElementById('cb-templates-list'),
  };

  // =========================================================================
  // Editor State
  // =========================================================================
  function createBlankCourse() {
    return {
      name: 'My Woodland Trail',
      subtitle: 'Custom Course',
      theme: 'morning',
      width: 3200,
      spawn: { x: 80, y: 340 },
      goal: { x: 2960, y: 440 },
      signs: [{ x: 200, y: 440, text: 'CAMP ->' }],
      platforms: [
        { x: 0, y: 440, w: 480, h: 140, style: 'ground' },
        { x: 2760, y: 440, w: 440, h: 140, style: 'ground' },
      ],
      movingPlatforms: [],
      mushrooms: [],
      hazards: [],
      checkpoints: [],
      enemies: [],
      carrots: [
        { x: 260, y: 380 },
        { x: 300, y: 380 },
        { x: 340, y: 380 },
      ],
      stars: [],
      hearts: [],
    };
  }

  function cloneCourse(def) {
    return JSON.parse(JSON.stringify(def));
  }

  const ed = {
    active: false,
    tool: 'ground',
    camX: 0,
    course: createBlankCourse(),
    undoStack: [],
    redoStack: [],
    hover: { inside: false, wx: 0, wy: 0, gx: 0, gy: 0 },
    pointerDown: false,
    pointerButton: 0,
    panning: false,
    panStartX: 0,
    panStartCam: 0,
    lastPaintKey: '',
    toastTimer: null,
  };

  // =========================================================================
  // Toast & History
  // =========================================================================
  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.remove('hidden');
    clearTimeout(ed.toastTimer);
    ed.toastTimer = setTimeout(() => {
      dom.toast.classList.add('hidden');
    }, 2200);
  }

  function pushUndo() {
    ed.undoStack.push(cloneCourse(ed.course));
    if (ed.undoStack.length > 40) ed.undoStack.shift();
    ed.redoStack = [];
  }

  function undo() {
    if (!ed.undoStack.length) return;
    ed.redoStack.push(cloneCourse(ed.course));
    ed.course = ed.undoStack.pop();
    syncMetaInputs();
    sfx.uiClick();
    showToast('Undone');
  }

  function redo() {
    if (!ed.redoStack.length) return;
    ed.undoStack.push(cloneCourse(ed.course));
    ed.course = ed.redoStack.pop();
    syncMetaInputs();
    sfx.uiClick();
    showToast('Redone');
  }

  // =========================================================================
  // Palette UI
  // =========================================================================
  function buildPalette() {
    dom.palette.innerHTML = '';
    for (const t of TOOLS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tool-tile' + (t.id === ed.tool ? ' active' : '');
      btn.dataset.tool = t.id;
      btn.title = t.key ? `${t.label} (${t.key.toUpperCase()})` : t.label;
      btn.innerHTML = `<span class="tool-icon">${t.icon}</span><span>${t.label}</span>`;
      btn.addEventListener('click', () => selectTool(t.id));
      dom.palette.appendChild(btn);
    }
  }

  function selectTool(id) {
    ed.tool = id;
    sfx.uiClick();
    for (const el of dom.palette.querySelectorAll('.tool-tile')) {
      el.classList.toggle('active', el.dataset.tool === id);
    }
  }

  buildPalette();

  // =========================================================================
  // Platform Merging & Carving Helpers
  // =========================================================================
  function mergePlatforms(platforms) {
    const groups = new Map();
    for (const p of platforms) {
      const key = `${p.style}|${p.y}|${p.h}|${p.oneWay ? 1 : 0}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ ...p });
    }
    const merged = [];
    for (const list of groups.values()) {
      list.sort((a, b) => a.x - b.x);
      for (const cur of list) {
        const prev = merged[merged.length - 1];
        if (
          prev &&
          prev.style === cur.style &&
          prev.y === cur.y &&
          prev.h === cur.h &&
          Boolean(prev.oneWay) === Boolean(cur.oneWay) &&
          cur.x <= prev.x + prev.w
        ) {
          prev.w = Math.max(prev.w, cur.x + cur.w - prev.x);
        } else {
          merged.push(cur);
        }
      }
    }
    return merged;
  }

  function carvePlatformAt(wx, wy) {
    const gx = Math.floor(wx / GRID) * GRID;
    let changed = false;
    const next = [];
    for (const p of ed.course.platforms) {
      const hitY = wy >= p.y - 4 && wy <= p.y + p.h + 4;
      const hitX = wx >= p.x && wx <= p.x + p.w;
      if (!hitX || !hitY) {
        next.push(p);
        continue;
      }
      changed = true;
      // Split around the 40px slice [gx, gx + GRID]
      const cutL = Math.max(p.x, gx);
      const cutR = Math.min(p.x + p.w, gx + GRID);
      if (cutL - p.x >= 20) {
        next.push({ ...p, w: cutL - p.x });
      }
      if (p.x + p.w - cutR >= 20) {
        next.push({ ...p, x: cutR, w: p.x + p.w - cutR });
      }
    }
    if (changed) ed.course.platforms = next;
    return changed;
  }

  function eraseAt(wx, wy) {
    const c = ed.course;
    let erased = false;

    const removeNear = (arr, radius, yOff = 0) => {
      for (let i = arr.length - 1; i >= 0; i--) {
        if (Math.hypot(arr[i].x - wx, arr[i].y + yOff - wy) <= radius) {
          arr.splice(i, 1);
          erased = true;
        }
      }
    };

    removeNear(c.carrots, 26, 0);
    removeNear(c.stars, 28, 0);
    removeNear(c.hearts, 28, 0);
    removeNear(c.mushrooms, 32, -16);
    removeNear(c.checkpoints, 32, -32);
    removeNear(c.signs, 38, -32);

    // Hazards
    for (let i = c.hazards.length - 1; i >= 0; i--) {
      const h = c.hazards[i];
      if (wx >= h.x - 8 && wx <= h.x + h.w + 8 && wy >= h.y - 34 && wy <= h.y + 12) {
        c.hazards.splice(i, 1);
        erased = true;
      }
    }

    // Enemies
    for (let i = c.enemies.length - 1; i >= 0; i--) {
      const e = c.enemies[i];
      if (wx >= e.x - 16 && wx <= e.x + 54 && wy >= e.y - 42 && wy <= e.y + 12) {
        c.enemies.splice(i, 1);
        erased = true;
      }
    }

    // Moving platforms
    for (let i = c.movingPlatforms.length - 1; i >= 0; i--) {
      const m = c.movingPlatforms[i];
      if (wx >= m.x - 8 && wx <= m.x + m.w + 8 && wy >= m.y - 12 && wy <= m.y + m.h + 12) {
        c.movingPlatforms.splice(i, 1);
        erased = true;
      }
    }

    if (!erased) {
      erased = carvePlatformAt(wx, wy);
    }

    if (erased) sfx.erase();
    return erased;
  }

  function applyToolAt(wx, wy, isDrag) {
    const gx = Math.floor(wx / GRID);
    const gy = Math.floor(wy / GRID);
    const cellX = gx * GRID;
    const cellY = gy * GRID;
    const key = `${ed.tool}:${gx}:${gy}`;

    if (isDrag && key === ed.lastPaintKey) return;
    ed.lastPaintKey = key;

    const c = ed.course;

    if (ed.tool === 'eraser') {
      if (!isDrag) pushUndo();
      eraseAt(wx, wy);
      return;
    }

    // Non-draggable single-placement tools ignore drag
    const dragTools = new Set(['ground', 'bridge', 'carrot']);
    if (isDrag && !dragTools.has(ed.tool)) return;

    if (!isDrag) pushUndo();

    switch (ed.tool) {
      case 'ground': {
        const h = cellY >= 360 ? Math.max(40, 580 - cellY) : 40;
        c.platforms.push({ x: cellX, y: cellY, w: GRID, h, style: 'ground' });
        c.platforms = mergePlatforms(c.platforms);
        sfx.place();
        break;
      }
      case 'bridge': {
        c.platforms.push({ x: cellX, y: cellY, w: GRID, h: 24, style: 'bridge', oneWay: true });
        c.platforms = mergePlatforms(c.platforms);
        sfx.place();
        break;
      }
      case 'lift_h': {
        c.movingPlatforms.push({ x: cellX, y: cellY, w: 140, h: 24, dx: 200, dy: 0, speed: 1.4 });
        sfx.place();
        break;
      }
      case 'lift_v': {
        c.movingPlatforms.push({ x: cellX, y: cellY, w: 130, h: 24, dx: 0, dy: -140, speed: 1.45 });
        sfx.place();
        break;
      }
      case 'mushroom': {
        c.mushrooms.push({ x: cellX + 20, y: cellY + GRID, power: 720 });
        sfx.place();
        break;
      }
      case 'hazard': {
        c.hazards.push({ x: cellX, y: cellY + GRID, w: 66 });
        sfx.place();
        break;
      }
      case 'checkpoint': {
        c.checkpoints.push({ x: cellX + 20, y: cellY + GRID });
        sfx.place();
        break;
      }
      case 'sign': {
        const text = SIGN_PRESETS[signPresetIdx % SIGN_PRESETS.length];
        signPresetIdx += 1;
        c.signs.push({ x: cellX + 20, y: cellY + GRID, text });
        sfx.place();
        break;
      }
      case 'carrot': {
        const cx = cellX + 20;
        const cy = cellY + 20;
        if (!c.carrots.some((it) => Math.hypot(it.x - cx, it.y - cy) < 22)) {
          c.carrots.push({ x: cx, y: cy });
          sfx.place();
        }
        break;
      }
      case 'star': {
        c.stars.push({ x: cellX + 20, y: cellY + 20 });
        sfx.place();
        break;
      }
      case 'heart': {
        c.hearts.push({ x: cellX + 20, y: cellY + 20 });
        sfx.place();
        break;
      }
      case 'enemy': {
        const ex = cellX;
        const ey = cellY + GRID;
        // Auto-clamp patrol range to the supporting platform if placed on one
        let minX = Math.max(20, ex - 90);
        let maxX = Math.min(c.width - 20, ex + 130);
        for (const p of c.platforms) {
          if (Math.abs(p.y - ey) <= 12 && ex >= p.x && ex <= p.x + p.w) {
            minX = Math.max(p.x + 8, ex - 100);
            maxX = Math.min(p.x + p.w - 8, ex + 130);
            break;
          }
        }
        c.enemies.push({ x: ex, y: ey, minX, maxX, speed: 74 });
        sfx.place();
        break;
      }
      case 'spawn': {
        c.spawn = { x: Math.max(20, cellX), y: Math.max(20, cellY - 24) };
        sfx.place();
        showToast('Start point moved');
        break;
      }
      case 'goal': {
        c.goal = { x: Math.max(100, cellX + 20), y: cellY + GRID };
        sfx.place();
        showToast('Campsite goal moved');
        break;
      }
    }
  }

  // =========================================================================
  // Canvas Pointer & Wheel Events (Active only in Editor Mode)
  // =========================================================================
  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const sy = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    return { sx, sy, wx: sx + ed.camX, wy: sy };
  }

  function setCamX(val) {
    const maxCam = Math.max(0, ed.course.width - VIEW_W);
    ed.camX = Math.max(0, Math.min(maxCam, Math.round(val)));
    dom.scrollRange.max = String(maxCam);
    dom.scrollRange.value = String(ed.camX);
    dom.coordsText.textContent = `x: ${ed.camX}`;
  }

  canvas.addEventListener('contextmenu', (e) => {
    if (ed.active) e.preventDefault();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (!ed.active) return;
    e.preventDefault();
    sfx.ensure();
    canvas.setPointerCapture(e.pointerId);
    const pos = getCanvasPos(e);

    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      ed.panning = true;
      ed.panStartX = e.clientX;
      ed.panStartCam = ed.camX;
      return;
    }

    ed.pointerDown = true;
    ed.pointerButton = e.button;
    ed.lastPaintKey = '';

    if (e.button === 2) {
      pushUndo();
      eraseAt(pos.wx, pos.wy);
    } else {
      applyToolAt(pos.wx, pos.wy, false);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!ed.active) return;
    const pos = getCanvasPos(e);
    ed.hover = {
      inside: true,
      wx: pos.wx,
      wy: pos.wy,
      gx: Math.floor(pos.wx / GRID),
      gy: Math.floor(pos.wy / GRID),
    };

    if (ed.panning) {
      const rect = canvas.getBoundingClientRect();
      const dx = ((e.clientX - ed.panStartX) / rect.width) * VIEW_W;
      setCamX(ed.panStartCam - dx);
      return;
    }

    if (ed.pointerDown) {
      if (ed.pointerButton === 2) {
        eraseAt(pos.wx, pos.wy);
      } else {
        applyToolAt(pos.wx, pos.wy, true);
      }
    }
  });

  canvas.addEventListener('pointerup', () => {
    ed.pointerDown = false;
    ed.panning = false;
    ed.lastPaintKey = '';
  });

  canvas.addEventListener('pointerleave', () => {
    ed.hover.inside = false;
    ed.pointerDown = false;
    ed.panning = false;
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!ed.active) return;
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      setCamX(ed.camX + delta * 1.1);
    },
    { passive: false }
  );

  // =========================================================================
  // Editor Keyboard Shortcuts
  // =========================================================================
  window.addEventListener('keydown', (e) => {
    if (!ed.active) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && k === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && k === 'y') {
      e.preventDefault();
      redo();
      return;
    }
    if (k === 'tab') {
      e.preventDefault();
      startPlaytest();
      return;
    }
    if (k === 'arrowleft' || k === 'a') {
      e.preventDefault();
      setCamX(ed.camX - 140);
      return;
    }
    if (k === 'arrowright' || k === 'd') {
      e.preventDefault();
      setCamX(ed.camX + 140);
      return;
    }

    const match = TOOLS.find((t) => t.key && t.key === k);
    if (match) {
      selectTool(match.id);
    }
  });

  // =========================================================================
  // Editor Renderer (WYSIWYG World + Grid + Tracks + Ghost + Playtest Trail)
  // =========================================================================
  function renderEditor(ctx) {
    const c = ed.course;
    const theme = THEMES[c.theme] || THEMES.morning;
    const previewLvl = engine.buildRuntimeLevel(c);

    // 1. Render actual game world
    engine.renderLevelObjects(previewLvl, theme, ed.camX);

    ctx.save();
    ctx.translate(Math.round(-ed.camX), 0);

    // 2. Subtle 40x40 Mario Maker snap grid
    ctx.strokeStyle = theme.isNight ? 'rgba(255, 255, 255, 0.10)' : 'rgba(20, 35, 25, 0.11)';
    ctx.lineWidth = 1;
    const startX = Math.floor(ed.camX / GRID) * GRID;
    const endX = Math.min(c.width, ed.camX + VIEW_W + GRID);
    ctx.beginPath();
    for (let x = startX; x <= endX; x += GRID) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, VIEW_H);
    }
    for (let y = 0; y <= VIEW_H; y += GRID) {
      ctx.moveTo(startX, y + 0.5);
      ctx.lineTo(endX, y + 0.5);
    }
    ctx.stroke();

    // 3. Moving platform motion tracks & endpoint ghosts
    for (const m of c.movingPlatforms) {
      const cx1 = m.x + m.w / 2;
      const cy1 = m.y + m.h / 2;
      const cx2 = cx1 + m.dx;
      const cy2 = cy1 + m.dy;

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 232, 130, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(cx1, cy1);
      ctx.lineTo(cx2, cy2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(255, 232, 130, 0.25)';
      ctx.strokeStyle = 'rgba(255, 232, 130, 0.75)';
      ctx.fillRect(m.x + m.dx, m.y + m.dy, m.w, m.h);
      ctx.strokeRect(m.x + m.dx, m.y + m.dy, m.w, m.h);
      ctx.restore();
    }

    // 4. Enemy patrol range indicators
    for (const e of c.enemies) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 130, 110, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(e.minX, e.y - 4);
      ctx.lineTo(e.maxX, e.y - 4);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Playtest breadcrumb trail (classic Mario Maker jump-arc dots!)
    if (state.playtestTrail && state.playtestTrail.length) {
      for (let i = 0; i < state.playtestTrail.length; i++) {
        const pt = state.playtestTrail[i];
        ctx.fillStyle = pt.air ? 'rgba(255, 238, 150, 0.72)' : 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.air ? 3.5 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Camper Start Marker
    if (c.spawn) {
      const sx = c.spawn.x + 18;
      const sy = c.spawn.y + 64;
      if (SPRITE.loaded) {
        ctx.drawImage(
          SPRITE.img,
          0, 0, SPRITE.cellW, SPRITE.cellH,
          sx - SPRITE.drawW / 2 - 4,
          sy - SPRITE.drawH + 4,
          SPRITE.drawW,
          SPRITE.drawH
        );
      }
      ctx.fillStyle = '#4ad66d';
      ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('START', sx, c.spawn.y - 8);
    }

    // 7. Hover ghost preview
    if (ed.hover.inside) {
      const cellX = ed.hover.gx * GRID;
      const cellY = ed.hover.gy * GRID;
      ctx.save();
      if (ed.tool === 'eraser') {
        ctx.fillStyle = 'rgba(239, 90, 79, 0.28)';
        ctx.strokeStyle = 'rgba(239, 90, 79, 0.9)';
      } else {
        ctx.fillStyle = 'rgba(255, 224, 128, 0.25)';
        ctx.strokeStyle = 'rgba(255, 224, 128, 0.9)';
      }
      ctx.lineWidth = 2;
      const pw = ed.tool === 'lift_h' ? 140 : ed.tool === 'lift_v' ? 130 : ed.tool === 'hazard' ? 66 : GRID;
      const ph = ed.tool === 'bridge' || ed.tool === 'lift_h' || ed.tool === 'lift_v' ? 24 : GRID;
      ctx.fillRect(cellX, cellY, pw, ph);
      ctx.strokeRect(cellX, cellY, pw, ph);
      ctx.restore();
    }

    ctx.restore();
  }

  // =========================================================================
  // Mode Switching: Editor <-> Playtest <-> Normal Game
  // =========================================================================
  function syncMetaInputs() {
    dom.nameInput.value = ed.course.name || 'My Woodland Trail';
    dom.themeSelect.value = ed.course.theme || 'morning';
    dom.widthSelect.value = String(ed.course.width || 3200);
    setCamX(ed.camX);
  }

  function enterEditor(customDef = null) {
    if (customDef) {
      ed.course = cloneCourse(customDef);
      ed.undoStack = [];
      ed.redoStack = [];
      ed.camX = 0;
    }
    ed.active = true;
    dom.chrome.classList.remove('hidden');
    dom.scrubber.classList.remove('hidden');
    dom.btnBackToEditor.classList.add('hidden');
    dom.btnToggle.classList.add('active');
    dom.btnToggle.innerHTML = '&#9654; Play Campaign';
    dom.bottomHint.innerHTML =
      '<span>Maker Tip: <strong>Left-click / drag</strong> to place &bull; <strong>Right-click</strong> to erase &bull; <strong>Scroll / &larr;&rarr;</strong> to pan &bull; <strong>Tab</strong> to playtest &bull; <strong>Ctrl/Cmd+Z</strong> undo</span>';
    canvas.classList.add('editor-cursor');
    syncMetaInputs();
    engine.enterEditor(renderEditor);
  }

  function exitEditorToCampaign() {
    ed.active = false;
    dom.chrome.classList.add('hidden');
    dom.scrubber.classList.add('hidden');
    dom.btnBackToEditor.classList.add('hidden');
    dom.btnToggle.classList.remove('active');
    dom.btnToggle.innerHTML = '&#9998; Level Maker';
    dom.bottomHint.innerHTML =
      '<span>Tip: Press <strong>F</strong> or <strong>Shift</strong> to throw carrots at hedgehogs &bull; Collect woodland hearts &amp; light lanterns to restore health &bull; Bounce on red mushrooms</span>';
    canvas.classList.remove('editor-cursor');
    engine.exitEditor();
  }

  function startPlaytest() {
    ed.active = false;
    dom.chrome.classList.add('hidden');
    dom.scrubber.classList.add('hidden');
    dom.btnBackToEditor.classList.remove('hidden');
    canvas.classList.remove('editor-cursor');
    engine.playCustomLevel(cloneCourse(ed.course), {
      isPlaytesting: true,
      onExitPlaytest: () => {
        enterEditor();
      },
    });
  }

  // =========================================================================
  // Coursebot (LocalStorage Save/Load + Templates + Shareable URL)
  // =========================================================================
  function getSavedCourses() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function writeSavedCourses(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      showToast('Could not save to browser storage');
    }
  }

  function encodeShareHash(courseDef) {
    const json = JSON.stringify(courseDef);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeShareHash(str) {
    const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  function shareCourse(def) {
    const hash = encodeShareHash(def);
    const url = `${window.location.origin}${window.location.pathname}#level=${hash}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(
        () => showToast('Shareable trail link copied to clipboard!'),
        () => {
          window.location.hash = `level=${hash}`;
          showToast('Link updated in address bar — copy it to share!');
        }
      );
    } else {
      window.location.hash = `level=${hash}`;
      showToast('Link updated in address bar — copy it to share!');
    }
  }

  function renderCoursesModal() {
    const saved = getSavedCourses();
    dom.cbSavedList.innerHTML = '';
    if (!saved.length) {
      dom.cbSavedList.innerHTML = '<div class="course-empty">No saved trails yet. Click "Save Current Trail" above!</div>';
    } else {
      saved.forEach((item, idx) => {
        const row = document.createElement('div');
        row.className = 'course-row';
        row.innerHTML = `
          <div class="course-row-info">
            <span class="course-row-name">${escapeHtml(item.name || 'Untitled Trail')}</span>
            <span class="course-row-meta">${item.theme || 'morning'} &bull; ${item.width || 3200}px</span>
          </div>
          <div class="course-row-btns">
            <button class="ed-btn" data-act="load">Edit</button>
            <button class="ed-btn" data-act="play">Play</button>
            <button class="ed-btn" data-act="share">Share</button>
            <button class="ed-btn ed-btn-danger" data-act="del">&times;</button>
          </div>
        `;
        row.querySelector('[data-act="load"]').onclick = () => {
          dom.coursesModal.classList.add('hidden');
          enterEditor(item);
          showToast(`Loaded "${item.name}"`);
        };
        row.querySelector('[data-act="play"]').onclick = () => {
          dom.coursesModal.classList.add('hidden');
          ed.course = cloneCourse(item);
          startPlaytest();
        };
        row.querySelector('[data-act="share"]').onclick = () => shareCourse(item);
        row.querySelector('[data-act="del"]').onclick = () => {
          const list = getSavedCourses();
          list.splice(idx, 1);
          writeSavedCourses(list);
          renderCoursesModal();
          showToast('Deleted saved trail');
        };
        dom.cbSavedList.appendChild(row);
      });
    }

    // Built-in templates + Blank Meadow
    dom.cbTemplatesList.innerHTML = '';
    const templates = [
      { label: 'Blank Meadow', meta: 'Fresh empty canvas', def: createBlankCourse() },
      ...LEVELS.map((l, i) => ({
        label: `Trail ${i + 1}: ${l.name}`,
        meta: `${l.subtitle} (${l.theme})`,
        def: l,
      })),
    ];

    for (const tpl of templates) {
      const row = document.createElement('div');
      row.className = 'course-row';
      row.innerHTML = `
        <div class="course-row-info">
          <span class="course-row-name">${escapeHtml(tpl.label)}</span>
          <span class="course-row-meta">${escapeHtml(tpl.meta)}</span>
        </div>
        <div class="course-row-btns">
          <button class="ed-btn">Remix</button>
        </div>
      `;
      row.querySelector('button').onclick = () => {
        dom.coursesModal.classList.add('hidden');
        enterEditor(tpl.def);
        showToast(`Loaded "${tpl.label}" for remixing`);
      };
      dom.cbTemplatesList.appendChild(row);
    }
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }

  // =========================================================================
  // Wire UI Buttons
  // =========================================================================
  dom.btnToggle.addEventListener('click', () => {
    sfx.ensure();
    if (ed.active || state.isPlaytesting) {
      exitEditorToCampaign();
    } else {
      enterEditor();
    }
  });

  dom.btnPlaytest.addEventListener('click', () => {
    sfx.ensure();
    startPlaytest();
  });

  dom.btnBackToEditor.addEventListener('click', () => {
    sfx.ensure();
    enterEditor();
  });

  dom.nameInput.addEventListener('input', () => {
    ed.course.name = dom.nameInput.value.trim() || 'My Woodland Trail';
  });

  dom.themeSelect.addEventListener('change', () => {
    pushUndo();
    ed.course.theme = dom.themeSelect.value;
    sfx.uiClick();
  });

  dom.widthSelect.addEventListener('change', () => {
    pushUndo();
    ed.course.width = parseInt(dom.widthSelect.value, 10) || 3200;
    if (ed.course.goal.x > ed.course.width - 120) {
      ed.course.goal.x = ed.course.width - 180;
    }
    setCamX(ed.camX);
    sfx.uiClick();
  });

  dom.btnUndo.addEventListener('click', undo);
  dom.btnRedo.addEventListener('click', redo);

  dom.btnClear.addEventListener('click', () => {
    pushUndo();
    ed.course = createBlankCourse();
    state.playtestTrail = [];
    syncMetaInputs();
    sfx.erase();
    showToast('Reset to Blank Meadow');
  });

  dom.btnShare.addEventListener('click', () => shareCourse(ed.course));

  dom.btnCourses.addEventListener('click', () => {
    renderCoursesModal();
    dom.coursesModal.classList.remove('hidden');
  });

  dom.cbClose.addEventListener('click', () => {
    dom.coursesModal.classList.add('hidden');
  });

  dom.cbSaveCurrent.addEventListener('click', () => {
    const list = getSavedCourses();
    const copy = cloneCourse(ed.course);
    const existingIdx = list.findIndex((it) => it.name === copy.name);
    if (existingIdx >= 0) list[existingIdx] = copy;
    else list.unshift(copy);
    writeSavedCourses(list);
    renderCoursesModal();
    sfx.checkpoint();
    showToast(`Saved "${copy.name}"!`);
  });

  dom.scrollRange.addEventListener('input', () => {
    setCamX(parseInt(dom.scrollRange.value, 10) || 0);
  });
  dom.btnPanLeft.addEventListener('click', () => setCamX(ed.camX - 240));
  dom.btnPanRight.addEventListener('click', () => setCamX(ed.camX + 240));

  // Expose helper for game.js overlays
  window.CampingEditor = {
    openWithDef(def) {
      enterEditor(def);
    },
  };

  // =========================================================================
  // Auto-load Shared Level from URL Hash (#level=...)
  // =========================================================================
  function checkSharedHash() {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#level=')) return;
    try {
      const def = decodeShareHash(hash.slice('#level='.length));
      if (!def || !def.spawn || !def.goal) return;
      ed.course = cloneCourse(def);
      engine.showOverlay({
        badge: 'SHARED CUSTOM TRAIL',
        title: def.name || 'Custom Woodland Trail',
        desc: 'Someone shared this custom Camping Adventure trail with you! Play it right now or open it in the Level Maker to remix.',
        primaryLabel: 'Play Shared Trail',
        onPrimary: () => {
          engine.playCustomLevel(cloneCourse(def), { isPlaytesting: false });
        },
        secondaryLabel: 'Open in Level Maker',
        onSecondary: () => {
          enterEditor(def);
        },
        showLegend: true,
      });
    } catch {
      // Ignore malformed hashes
    }
  }

  checkSharedHash();
})();
