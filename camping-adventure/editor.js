(() => {
  'use strict';

  const engine = window.CampingEngine;
  if (!engine) return;

  const {
    canvas,
    VIEW_W,
    VIEW_H,
    LEVELS,
    THEMES,
    SPRITE,
    CUSTOM_TYPE_META,
    getCustomImage,
    computeCustomSpriteFrame,
    drawCustomSprite,
    state,
    sfx,
  } = engine;

  const GRID = 40;
  const STORAGE_KEY = 'camping_adventure_custom_courses_v1';
  const OBJECTS_LIBRARY_KEY = 'camping_adventure_custom_objects_v1';
  const BUILTIN_OVERRIDES_KEY = 'camping_adventure_builtin_overrides_v1';

  const BUILTIN_EDITABLE = {
    enemy: {
      overrideKey: 'enemy',
      name: 'Hedgehog',
      kind: 'enemy',
      icon: '🦔',
      tint: '#5e4332',
      drawW: 52,
      drawH: 40,
      defaults: { speed: 74, patrolRange: 220 },
    },
    mushroom: {
      overrideKey: 'mushroom',
      name: 'Red Mushroom',
      kind: 'bouncer',
      icon: '🍄',
      tint: '#d9483b',
      drawW: 56,
      drawH: 44,
      defaults: { power: 720 },
    },
    hazard: {
      overrideKey: 'hazard',
      name: 'Prickly Bramble',
      kind: 'hazard',
      icon: '🌵',
      tint: '#5a2b34',
      drawW: 66,
      drawH: 36,
      defaults: {},
    },
    carrot: {
      overrideKey: 'carrot',
      name: 'Carrot',
      kind: 'collectible',
      icon: '🥕',
      tint: '#f27c24',
      drawW: 34,
      drawH: 34,
      defaults: { effect: 'carrot', amount: 1, bobAmp: 5, bobSpeed: 3.8, glow: false, glowColor: '#ff9838' },
    },
    star: {
      overrideKey: 'star',
      name: 'Golden Marshmallow',
      kind: 'collectible',
      icon: '⭐',
      tint: '#ffdf6b',
      drawW: 38,
      drawH: 38,
      defaults: { effect: 'star', amount: 1, bobAmp: 6, bobSpeed: 3.1, glow: true, glowColor: '#ffe270' },
    },
    heart: {
      overrideKey: 'heart',
      name: 'Woodland Heart',
      kind: 'collectible',
      icon: '❤️',
      tint: '#ef4f5e',
      drawW: 36,
      drawH: 36,
      defaults: { effect: 'heart', amount: 1, bobAmp: 5, bobSpeed: 3.5, glow: true, glowColor: '#ff6b7a' },
    },
    checkpoint: {
      overrideKey: 'checkpoint',
      name: 'Trail Lantern',
      kind: 'decoration',
      icon: '🏮',
      tint: '#ffdf78',
      drawW: 52,
      drawH: 64,
      defaults: { layer: 'back', text: '', glow: true, glowColor: '#ffd873' },
    },
    sign: {
      overrideKey: 'sign',
      name: 'Trail Sign',
      kind: 'decoration',
      icon: '🪧',
      tint: '#9e6f44',
      drawW: 64,
      drawH: 64,
      defaults: { layer: 'back', text: 'CAMP ->', glow: false, glowColor: '#ffd873' },
    },
    lift_h: {
      overrideKey: 'lift',
      name: 'Moving Lift',
      kind: 'platform',
      icon: '🪵',
      tint: '#8b5e38',
      drawW: 140,
      drawH: 24,
      defaults: { oneWay: true, moving: true, dx: 200, dy: 0, speed: 1.4 },
    },
    lift_v: {
      overrideKey: 'lift',
      name: 'Moving Lift',
      kind: 'platform',
      icon: '🪵',
      tint: '#8b5e38',
      drawW: 130,
      drawH: 24,
      defaults: { oneWay: true, moving: true, dx: 0, dy: -140, speed: 1.45 },
    },
    frog: {
      overrideKey: 'frog',
      name: 'Bramble Frog',
      kind: 'enemy',
      icon: '🐸',
      tint: '#3b7d47',
      drawW: 54,
      drawH: 39,
      defaultSrc: './assets/enemy-frog-sheet.png',
      defaultMode: 'spritesheet',
      defaultCols: 4,
      defaultFps: 8,
      defaults: { movement: 'hop', speed: 62, patrolRange: 200, hopPower: 400, hopInterval: 1.5 },
    },
    owl: {
      overrideKey: 'owl',
      name: 'Pine Owl',
      kind: 'enemy',
      icon: '🦉',
      tint: '#8a6248',
      drawW: 56,
      drawH: 50,
      defaultSrc: './assets/enemy-owl-sheet.png',
      defaultMode: 'spritesheet',
      defaultCols: 4,
      defaultFps: 9,
      defaults: { movement: 'fly', speed: 84, patrolRange: 240 },
    },
    beetle: {
      overrideKey: 'beetle',
      name: 'Acorn Beetle',
      kind: 'enemy',
      icon: '🪲',
      tint: '#b87638',
      drawW: 50,
      drawH: 46,
      defaultSrc: './assets/enemy-beetle-sheet.png',
      defaultMode: 'spritesheet',
      defaultCols: 4,
      defaultFps: 10,
      defaults: { speed: 66, patrolRange: 200, stompable: false, carrotDefeatable: true },
    },
    crumble: {
      overrideKey: 'crumble',
      name: 'Crumbling Bridge',
      kind: 'platform',
      icon: '🪵',
      tint: '#855c3c',
      drawW: 120,
      drawH: 34,
      defaultSrc: './assets/crumble-bridge.png',
      defaults: { oneWay: true },
    },
    wreath: {
      overrideKey: 'wreath',
      name: 'Firefly Wreath',
      kind: 'decoration',
      icon: '🌿',
      tint: '#6b4a2e',
      drawW: 86,
      drawH: 86,
      defaultSrc: './assets/boost-ring.png',
      defaults: { layer: 'back', glow: true, glowColor: '#f5d27a' },
    },
    bell: {
      overrideKey: 'bell',
      name: 'Signal Bell',
      kind: 'decoration',
      icon: '🔔',
      tint: '#c99342',
      drawW: 55,
      drawH: 76,
      defaultSrc: './assets/bell-switch.png',
      defaults: { layer: 'back', glow: true, glowColor: '#ffe078' },
    },
    gate_bridge: {
      overrideKey: 'gate_bridge',
      name: 'Golden Drawbridge',
      kind: 'platform',
      icon: '🌉',
      tint: '#d49a4a',
      drawW: 140,
      drawH: 32,
      defaultSrc: './assets/rope-bridge.png',
      defaults: { oneWay: true },
    },
    gate_door: {
      overrideKey: 'gate_door',
      name: 'Pine Gate',
      kind: 'decoration',
      icon: '🚪',
      tint: '#6b472b',
      drawW: 40,
      drawH: 115,
      defaultSrc: './assets/pine-gate.png',
      defaults: { layer: 'back' },
    },
    pinecone: {
      overrideKey: 'pinecone',
      name: 'Shaking Pinecone',
      kind: 'hazard',
      icon: '🌲',
      tint: '#6e4527',
      drawW: 31,
      drawH: 40,
      defaultSrc: './assets/pinecone.png',
      defaults: {},
    },
  };

  const TOOLS = [
    { id: 'select', label: 'Select', icon: '&#128070;', key: 'v' },
    { id: 'ground', label: 'Ground', icon: '&#129521;', key: '1' },
    { id: 'bridge', label: 'Bridge', icon: '&#129717;', key: '2' },
    { id: 'crumble', label: 'Crumble', icon: '&#129717;', key: '' },
    { id: 'lift_h', label: 'Lift &#8596;', icon: '&#8596;', key: '3' },
    { id: 'lift_v', label: 'Lift &#8597;', icon: '&#8597;', key: '4' },
    { id: 'mushroom', label: 'Mushroom', icon: '&#127812;', key: '5' },
    { id: 'wreath', label: 'Wreath', icon: '&#127807;', key: '' },
    { id: 'wind', label: 'Wind', icon: '&#128168;', key: '' },
    { id: 'bell', label: 'Bell', icon: '&#128276;', key: '' },
    { id: 'gate_bridge', label: 'Gate', icon: '&#127753;', key: '' },
    { id: 'hazard', label: 'Bramble', icon: '&#127797;', key: '6' },
    { id: 'pinecone', label: 'Pinecone', icon: '&#127792;', key: '' },
    { id: 'checkpoint', label: 'Lantern', icon: '&#127982;', key: '7' },
    { id: 'sign', label: 'Sign', icon: '&#129703;', key: '8' },
    { id: 'story', label: 'Thought', icon: '&#128173;', key: '' },
    { id: 'carrot', label: 'Carrot', icon: '&#129365;', key: '9' },
    { id: 'star', label: 'Star', icon: '&#11088;', key: '0' },
    { id: 'heart', label: 'Heart', icon: '&#10084;', key: '' },
    { id: 'enemy', label: 'Hedgehog', icon: '&#129428;', key: '' },
    { id: 'frog', label: 'Frog', icon: '&#128056;', key: '' },
    { id: 'owl', label: 'Owl', icon: '&#129417;', key: '' },
    { id: 'beetle', label: 'Beetle', icon: '&#129714;', key: '' },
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
    subtitleInput: document.getElementById('ed-subtitle'),
    themeSelect: document.getElementById('ed-theme'),
    widthSelect: document.getElementById('ed-width'),
    // Author Mode Bar
    authorBar: document.getElementById('author-bar'),
    authorSlotLabel: document.getElementById('author-slot-label'),
    authorManageCampaign: document.getElementById('author-manage-campaign'),
    authorAddAsNew: document.getElementById('author-add-as-new'),
    authorSaveGame: document.getElementById('author-save-game'),
    // Campaign Manager inside Courses Modal
    cbAuthorSection: document.getElementById('cb-author-section'),
    cbCampaignNew: document.getElementById('cb-campaign-new'),
    cbCampaignAddCur: document.getElementById('cb-campaign-add-cur'),
    cbCampaignSaveDisk: document.getElementById('cb-campaign-save-disk'),
    cbCampaignList: document.getElementById('cb-campaign-list'),
    btnNewObject: document.getElementById('ed-new-object'),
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
    // Inspector
    inspector: document.getElementById('editor-inspector'),
    inspBadge: document.getElementById('insp-badge'),
    inspTitle: document.getElementById('insp-title'),
    inspFields: document.getElementById('insp-fields'),
    inspEditType: document.getElementById('insp-edit-type'),
    inspDuplicate: document.getElementById('insp-duplicate'),
    inspDelete: document.getElementById('insp-delete'),
    inspClose: document.getElementById('insp-close'),
    // Courses modal
    coursesModal: document.getElementById('courses-modal'),
    cbSaveCurrent: document.getElementById('cb-save-current'),
    cbExportJson: document.getElementById('cb-export-json'),
    cbImportJson: document.getElementById('cb-import-json'),
    cbImportFile: document.getElementById('cb-import-file'),
    cbClose: document.getElementById('cb-close'),
    cbSavedList: document.getElementById('cb-saved-list'),
    cbTemplatesList: document.getElementById('cb-templates-list'),
    // Object Studio modal
    studioModal: document.getElementById('object-studio-modal'),
    studioTitle: document.getElementById('studio-title'),
    studioClose: document.getElementById('studio-close'),
    studioPreviewCanvas: document.getElementById('studio-preview-canvas'),
    studioDirPill: document.getElementById('studio-dir-pill'),
    studioFramePill: document.getElementById('studio-frame-pill'),
    studioAnimPlay: document.getElementById('studio-anim-play'),
    studioAnimAction: document.getElementById('studio-anim-action'),
    studioAnimFlip: document.getElementById('studio-anim-flip'),
    studioDropzone: document.getElementById('studio-dropzone'),
    studioFileInput: document.getElementById('studio-file-input'),
    studioImgMeta: document.getElementById('studio-img-meta'),
    studioSampleCamper: document.getElementById('studio-sample-camper'),
    studioSampleThrow: document.getElementById('studio-sample-throw'),
    studioClearImg: document.getElementById('studio-clear-img'),
    studioCleanupCard: document.getElementById('studio-cleanup-card'),
    studioAutoDetectBtn: document.getElementById('studio-autodetect-btn'),
    studioBgRemove: document.getElementById('studio-bg-remove'),
    studioAutoTrim: document.getElementById('studio-auto-trim'),
    studioBgControls: document.getElementById('studio-bg-controls'),
    studioBgMode: document.getElementById('studio-bg-mode'),
    studioBgColor: document.getElementById('studio-bg-color'),
    studioBgResample: document.getElementById('studio-bg-resample'),
    studioBgTol: document.getElementById('studio-bg-tol'),
    studioBgTolVal: document.getElementById('studio-bg-tol-val'),
    studioBgSoft: document.getElementById('studio-bg-soft'),
    studioBgSoftVal: document.getElementById('studio-bg-soft-val'),
    studioSlicerCard: document.getElementById('studio-slicer-card'),
    studioSlicerCanvas: document.getElementById('studio-slicer-canvas'),
    studioCellMeta: document.getElementById('studio-cell-meta'),
    studioName: document.getElementById('studio-name'),
    studioIcon: document.getElementById('studio-icon'),
    studioTint: document.getElementById('studio-tint'),
    studioTypeGrid: document.getElementById('studio-type-grid'),
    studioTypeDesc: document.getElementById('studio-type-desc'),
    studioModeSingle: document.getElementById('studio-mode-single'),
    studioModeSheet: document.getElementById('studio-mode-sheet'),
    studioDrawW: document.getElementById('studio-draw-w'),
    studioDrawH: document.getElementById('studio-draw-h'),
    studioLockAspect: document.getElementById('studio-lock-aspect'),
    studioFacing: document.getElementById('studio-facing'),
    studioSheetFields: document.getElementById('studio-sheet-fields'),
    studioCols: document.getElementById('studio-cols'),
    studioRows: document.getElementById('studio-rows'),
    studioFps: document.getElementById('studio-fps'),
    studioFpsVal: document.getElementById('studio-fps-val'),
    studioLoopMode: document.getElementById('studio-loop-mode'),
    studioIdleRow: document.getElementById('studio-idle-row'),
    studioActionRow: document.getElementById('studio-action-row'),
    studioFrameCount: document.getElementById('studio-frame-count'),
    studioConfigHeading: document.getElementById('studio-config-heading'),
    studioTypeConfig: document.getElementById('studio-type-config'),
    studioDelete: document.getElementById('studio-delete'),
    studioCancel: document.getElementById('studio-cancel'),
    studioSave: document.getElementById('studio-save'),
  };

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  // =========================================================================
  // Reusable Custom Object Types Library (LocalStorage)
  // =========================================================================
  function loadLibraryTypes() {
    try {
      const raw = localStorage.getItem(OBJECTS_LIBRARY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveLibraryTypes(types) {
    try {
      localStorage.setItem(OBJECTS_LIBRARY_KEY, JSON.stringify(types));
    } catch {
      // Ignore quota errors on global library; course copy still lives in memory
    }
  }

  function upsertLibraryType(typeDef) {
    const lib = loadLibraryTypes();
    const idx = lib.findIndex((t) => t.id === typeDef.id);
    if (idx >= 0) lib[idx] = cloneData(typeDef);
    else lib.push(cloneData(typeDef));
    saveLibraryTypes(lib);
  }

  function removeLibraryType(typeId) {
    const lib = loadLibraryTypes().filter((t) => t.id !== typeId);
    saveLibraryTypes(lib);
  }

  function loadBuiltinOverrides() {
    try {
      const raw = localStorage.getItem(BUILTIN_OVERRIDES_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveBuiltinOverrides(map) {
    try {
      localStorage.setItem(BUILTIN_OVERRIDES_KEY, JSON.stringify(map));
    } catch {
      // Ignore quota errors
    }
  }

  function ensureCourseCustomArrays(course) {
    if (!Array.isArray(course.crumblePlatforms)) course.crumblePlatforms = [];
    if (!Array.isArray(course.windZones)) course.windZones = [];
    if (!Array.isArray(course.switches)) course.switches = [];
    if (!Array.isArray(course.gates)) course.gates = [];
    if (!Array.isArray(course.boostRings)) course.boostRings = [];
    if (!Array.isArray(course.fallingHazards)) course.fallingHazards = [];
    if (!Array.isArray(course.storyBeats)) course.storyBeats = [];
    if (!Array.isArray(course.customTypes)) course.customTypes = [];
    if (!Array.isArray(course.customObjects)) course.customObjects = [];
    if (!course.builtinOverrides || typeof course.builtinOverrides !== 'object') {
      course.builtinOverrides = {};
    }
    // Merge campaign.json defaults first, then user's saved built-in overrides
    const campaignBuiltins = (engine.campaign && engine.campaign.builtinOverrides) || {};
    for (const [k, v] of Object.entries(campaignBuiltins)) {
      if (!course.builtinOverrides[k]) {
        course.builtinOverrides[k] = cloneData(v);
      }
    }
    const savedBuiltins = loadBuiltinOverrides();
    for (const [k, v] of Object.entries(savedBuiltins)) {
      if (!course.builtinOverrides[k]) {
        course.builtinOverrides[k] = cloneData(v);
      }
    }
    // Merge campaign.json customTypes and user's library types
    const existingIds = new Set(course.customTypes.map((t) => t.id));
    for (const campType of ((engine.campaign && engine.campaign.customTypes) || [])) {
      if (!existingIds.has(campType.id)) {
        course.customTypes.push(cloneData(campType));
        existingIds.add(campType.id);
      }
    }
    for (const libType of loadLibraryTypes()) {
      if (!existingIds.has(libType.id)) {
        course.customTypes.push(cloneData(libType));
        existingIds.add(libType.id);
      }
    }
    return course;
  }

  function getCustomType(typeId) {
    return (ed.course.customTypes || []).find((t) => t.id === typeId) || null;
  }

  function isCustomTool(toolId) {
    return typeof toolId === 'string' && toolId.startsWith('custom:');
  }

  function getToolCustomTypeId(toolId) {
    return isCustomTool(toolId) ? toolId.slice('custom:'.length) : null;
  }

  // =========================================================================
  // Editor State
  // =========================================================================
  function createBlankCourse() {
    return ensureCourseCustomArrays({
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
      crumblePlatforms: [],
      windZones: [],
      switches: [],
      gates: [],
      boostRings: [],
      fallingHazards: [],
      storyBeats: [],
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
      customTypes: [],
      customObjects: [],
    });
  }

  const ed = {
    active: false,
    authorMode: false,
    editingCampaignIndex: -1,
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
    // Selection & drag state
    selected: null, // { category: 'custom'|'sign'|'mushroom'|'enemy'|'lift'|'hazard', index, id? }
    draggingSelected: false,
    dragOffsetX: 0,
    dragOffsetY: 0,
    dragPushedUndo: false,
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
    }, 2400);
  }

  let cachedPreviewLvl = null;
  let cachedPreviewCourse = null;
  let previewDirty = true;

  function invalidateEditorPreview() {
    previewDirty = true;
    if (engine.pokeEditor) engine.pokeEditor();
  }

  function getEditorPreviewLevel(c) {
    if (!cachedPreviewLvl || previewDirty || cachedPreviewCourse !== c) {
      cachedPreviewLvl = engine.buildRuntimeLevel(c);
      cachedPreviewCourse = c;
      previewDirty = false;
    }
    return cachedPreviewLvl;
  }

  function pushUndo() {
    ed.undoStack.push(cloneData(ed.course));
    if (ed.undoStack.length > 40) ed.undoStack.shift();
    ed.redoStack = [];
    invalidateEditorPreview();
  }

  function undo() {
    if (!ed.undoStack.length) return;
    ed.redoStack.push(cloneData(ed.course));
    ed.course = ensureCourseCustomArrays(ed.undoStack.pop());
    clearSelection();
    syncMetaInputs();
    buildPalette();
    invalidateEditorPreview();
    sfx.uiClick();
    showToast('Undone');
  }

  function redo() {
    if (!ed.redoStack.length) return;
    ed.undoStack.push(cloneData(ed.course));
    ed.course = ensureCourseCustomArrays(ed.redoStack.pop());
    clearSelection();
    syncMetaInputs();
    buildPalette();
    invalidateEditorPreview();
    sfx.uiClick();
    showToast('Redone');
  }

  // =========================================================================
  // Palette UI (Built-in + Custom Object Tiles + New Object)
  // =========================================================================
  function drawTypeThumb(thumbCanvas, typeDef) {
    const tctx = thumbCanvas.getContext('2d');
    tctx.clearRect(0, 0, 28, 28);
    const sp = typeDef.sprite || {};
    const aspect = (sp.drawW || 48) / Math.max(1, sp.drawH || 48);
    let w = 24;
    let h = 24;
    if (aspect > 1) {
      h = Math.max(10, Math.round(24 / aspect));
    } else {
      w = Math.max(10, Math.round(24 * aspect));
    }
    drawCustomSprite(tctx, typeDef, {
      x: (28 - w) / 2,
      y: (28 - h) / 2,
      w,
      h,
      anchor: 'center',
      time: 0,
    });
  }

  const TOOL_SPRITE_ICONS = {
    select: './assets/ui/icon-select.png',
    ground: './assets/ground.png',
    bridge: './assets/rope-bridge.png',
    crumble: './assets/crumble-bridge.png',
    wreath: './assets/boost-ring.png',
    bell: './assets/bell-switch.png',
    gate_bridge: './assets/pine-gate.png',
    hazard: './assets/bramble.png',
    pinecone: './assets/pinecone.png',
    checkpoint: './assets/lantern-post.png',
    sign: './assets/signpost.png',
    story: './assets/thought-cloud.png',
    carrot: './assets/default-carrot.png',
    star: './assets/default-star.png',
    heart: './assets/heart.png',
    enemy: './assets/default-enemy.png',
    goal: './assets/tent.png',
    eraser: './assets/ui/icon-eraser.png',
  };

  function renderToolIconHtml(tool) {
    const src = TOOL_SPRITE_ICONS[tool.id];
    if (src) {
      return `<span class="tool-thumb"><img class="tool-ui-sprite" src="${src}" alt="" aria-hidden="true" /></span>`;
    }
    return `<span class="tool-icon">${tool.icon}</span>`;
  }

  function buildPalette() {
    dom.palette.innerHTML = '';

    for (const t of TOOLS) {
      const editableMeta = BUILTIN_EDITABLE[t.id];
      if (!editableMeta) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tool-tile' + (t.id === ed.tool ? ' active' : '');
        btn.dataset.tool = t.id;
        btn.title = t.key ? `${t.label} (${t.key.toUpperCase()})` : t.label;
        btn.innerHTML = `${renderToolIconHtml(t)}<span>${t.label}</span>`;
        btn.addEventListener('click', () => selectTool(t.id));
        dom.palette.appendChild(btn);
        continue;
      }

      const ov = ed.course.builtinOverrides && ed.course.builtinOverrides[editableMeta.overrideKey];
      const hasSpriteOv = !!(ov && ov.sprite && ov.sprite.src);
      const tile = document.createElement('div');
      tile.className =
        'tool-tile editable-builtin' +
        (t.id === ed.tool ? ' active' : '') +
        (ov ? ' has-override' : '');
      tile.dataset.tool = t.id;
      tile.setAttribute('role', 'button');
      tile.tabIndex = 0;
      tile.title = `${t.label}${t.key ? ` (${t.key.toUpperCase()})` : ''} — Click ✎ to customize image/spritesheet & defaults`;

      if (hasSpriteOv) {
        const thumbWrap = document.createElement('span');
        thumbWrap.className = 'tool-thumb';
        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = 28;
        thumbCanvas.height = 28;
        drawTypeThumb(thumbCanvas, ov);
        const entry = getCustomImage(ov.sprite.src);
        if (entry && !entry.loaded) {
          entry.img.addEventListener('load', () => drawTypeThumb(thumbCanvas, ov), { once: true });
        }
        thumbWrap.appendChild(thumbCanvas);
        tile.appendChild(thumbWrap);
      } else if (TOOL_SPRITE_ICONS[t.id]) {
        const thumbWrap = document.createElement('span');
        thumbWrap.className = 'tool-thumb';
        const img = document.createElement('img');
        img.className = 'tool-ui-sprite';
        img.src = TOOL_SPRITE_ICONS[t.id];
        img.alt = '';
        img.setAttribute('aria-hidden', 'true');
        thumbWrap.appendChild(img);
        tile.appendChild(thumbWrap);
      } else {
        const ic = document.createElement('span');
        ic.className = 'tool-icon';
        ic.innerHTML = t.icon;
        tile.appendChild(ic);
      }

      const lbl = document.createElement('span');
      lbl.innerHTML = t.label;
      tile.appendChild(lbl);

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'tool-edit-badge';
      editBtn.title = `Edit default "${editableMeta.name}"`;
      editBtn.innerHTML = '&#9998;';
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openStudioForBuiltin(t.id);
      });
      tile.appendChild(editBtn);

      tile.addEventListener('click', () => selectTool(t.id));
      tile.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectTool(t.id);
        }
      });
      dom.palette.appendChild(tile);
    }

    // Divider before custom objects
    const div = document.createElement('div');
    div.className = 'palette-divider';
    dom.palette.appendChild(div);

    const customTypes = ed.course.customTypes || [];
    for (const ct of customTypes) {
      const toolId = `custom:${ct.id}`;
      const tile = document.createElement('div');
      tile.className = 'tool-tile custom-tile' + (ed.tool === toolId ? ' active' : '');
      tile.dataset.tool = toolId;
      tile.setAttribute('role', 'button');
      tile.tabIndex = 0;
      const meta = CUSTOM_TYPE_META[ct.kind] || CUSTOM_TYPE_META.decoration;
      tile.title = `${ct.name} (${meta.label}) — Click to place, ✎ to edit`;

      const thumbWrap = document.createElement('span');
      thumbWrap.className = 'tool-thumb';
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = 28;
      thumbCanvas.height = 28;
      drawTypeThumb(thumbCanvas, ct);
      // Re-draw thumbnail once image finishes loading
      if (ct.sprite && ct.sprite.src) {
        const entry = getCustomImage(ct.sprite.src);
        if (entry && !entry.loaded) {
          entry.img.addEventListener('load', () => drawTypeThumb(thumbCanvas, ct), { once: true });
        }
      }
      thumbWrap.appendChild(thumbCanvas);

      const nameEl = document.createElement('span');
      nameEl.className = 'tool-name';
      nameEl.textContent = ct.name || 'Custom';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'tool-edit-badge';
      editBtn.title = `Edit "${ct.name}"`;
      editBtn.innerHTML = '&#9998;';
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openStudio(ct);
      });

      tile.appendChild(thumbWrap);
      tile.appendChild(nameEl);
      tile.appendChild(editBtn);

      tile.addEventListener('click', () => selectTool(toolId));
      tile.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectTool(toolId);
        }
      });
      dom.palette.appendChild(tile);
    }

    // "+ New" tile at the end of the palette
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'tool-tile add-object-tile';
    addBtn.title = 'Create a new custom object with image or spritesheet';
    addBtn.innerHTML = '<span class="tool-thumb"><img class="tool-ui-sprite" src="./assets/ui/icon-sparkle.png" alt="" aria-hidden="true" /></span><span>+ New</span>';
    addBtn.addEventListener('click', () => openStudio(null));
    dom.palette.appendChild(addBtn);
  }

  function updateCanvasCursor() {
    canvas.classList.remove('editor-cursor', 'editor-select-cursor', 'editor-grab-cursor');
    if (!ed.active) return;
    if (ed.draggingSelected) {
      canvas.classList.add('editor-grab-cursor');
    } else if (ed.tool === 'select') {
      canvas.classList.add('editor-select-cursor');
    } else {
      canvas.classList.add('editor-cursor');
    }
  }

  function selectTool(id) {
    ed.tool = id;
    if (id !== 'select') clearSelection();
    sfx.uiClick();
    for (const el of dom.palette.querySelectorAll('.tool-tile')) {
      el.classList.toggle('active', el.dataset.tool === id);
    }
    updateCanvasCursor();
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

  function getCustomInstBounds(inst) {
    const ct = getCustomType(inst.typeId);
    const meta = CUSTOM_TYPE_META[(ct && ct.kind) || 'decoration'] || CUSTOM_TYPE_META.decoration;
    const sp = (ct && ct.sprite) || {};
    const w = Math.max(16, Number(inst.w || sp.drawW || meta.defaultW));
    const h = Math.max(16, Number(inst.h || sp.drawH || meta.defaultH));
    return { x: inst.x, y: inst.y, w, h, ct, meta };
  }

  function eraseAt(wx, wy) {
    const c = ed.course;
    let erased = false;

    // Custom objects first (top-most)
    for (let i = (c.customObjects || []).length - 1; i >= 0; i--) {
      const b = getCustomInstBounds(c.customObjects[i]);
      if (wx >= b.x - 6 && wx <= b.x + b.w + 6 && wy >= b.y - 6 && wy <= b.y + b.h + 6) {
        c.customObjects.splice(i, 1);
        erased = true;
        break;
      }
    }

    const removeNear = (arr, radius, yOff = 0) => {
      for (let i = arr.length - 1; i >= 0; i--) {
        if (Math.hypot(arr[i].x - wx, arr[i].y + yOff - wy) <= radius) {
          arr.splice(i, 1);
          erased = true;
        }
      }
    };

    if (!erased) {
      removeNear(c.carrots, 26, 0);
      removeNear(c.stars, 28, 0);
      removeNear(c.hearts, 28, 0);
      removeNear(c.mushrooms, 32, -16);
      removeNear(c.checkpoints, 32, -32);
      removeNear(c.signs, 38, -32);
      removeNear(c.boostRings || [], 38, 0);
      removeNear(c.switches || [], 34, -36);
      removeNear(c.fallingHazards || [], 26, 0);

      for (let i = (c.storyBeats || []).length - 1; i >= 0; i--) {
        const sb = c.storyBeats[i];
        const sy = sb.y || 92;
        if (Math.hypot(sb.x - wx, sy - wy) <= 28) {
          c.storyBeats.splice(i, 1);
          erased = true;
        }
      }

      for (let i = (c.crumblePlatforms || []).length - 1; i >= 0; i--) {
        const cp = c.crumblePlatforms[i];
        if (wx >= cp.x - 6 && wx <= cp.x + cp.w + 6 && wy >= cp.y - 8 && wy <= cp.y + (cp.h || 24) + 8) {
          c.crumblePlatforms.splice(i, 1);
          erased = true;
        }
      }

      for (let i = (c.gates || []).length - 1; i >= 0; i--) {
        const g = c.gates[i];
        if (wx >= g.x - 8 && wx <= g.x + g.w + 8 && wy >= g.y - 8 && wy <= g.y + (g.h || 22) + 8) {
          c.gates.splice(i, 1);
          erased = true;
        }
      }

      for (let i = (c.windZones || []).length - 1; i >= 0; i--) {
        const wz = c.windZones[i];
        if (wx >= wz.x && wx <= wz.x + wz.w && wy >= wz.y && wy <= wz.y + wz.h) {
          c.windZones.splice(i, 1);
          erased = true;
          break;
        }
      }

      for (let i = c.hazards.length - 1; i >= 0; i--) {
        const h = c.hazards[i];
        if (wx >= h.x - 8 && wx <= h.x + h.w + 8 && wy >= h.y - 34 && wy <= h.y + 12) {
          c.hazards.splice(i, 1);
          erased = true;
        }
      }

      for (let i = c.enemies.length - 1; i >= 0; i--) {
        const e = c.enemies[i];
        if (wx >= e.x - 16 && wx <= e.x + 54 && wy >= e.y - 42 && wy <= e.y + 12) {
          c.enemies.splice(i, 1);
          erased = true;
        }
      }

      for (let i = c.movingPlatforms.length - 1; i >= 0; i--) {
        const m = c.movingPlatforms[i];
        if (wx >= m.x - 8 && wx <= m.x + m.w + 8 && wy >= m.y - 12 && wy <= m.y + m.h + 12) {
          c.movingPlatforms.splice(i, 1);
          erased = true;
        }
      }
    }

    if (!erased) {
      erased = carvePlatformAt(wx, wy);
    }

    if (erased) {
      clearSelection();
      sfx.erase();
    }
    return erased;
  }

  // =========================================================================
  // Selection, Dragging & On-Canvas Object Inspector
  // =========================================================================
  function hitTestSelectable(wx, wy) {
    const c = ed.course;

    // 1. Custom objects (reverse order = top-most first)
    for (let i = (c.customObjects || []).length - 1; i >= 0; i--) {
      const inst = c.customObjects[i];
      const b = getCustomInstBounds(inst);
      if (wx >= b.x - 6 && wx <= b.x + b.w + 6 && wy >= b.y - 6 && wy <= b.y + b.h + 6) {
        return { category: 'custom', index: i, id: inst.id, bounds: b };
      }
    }

    // 2. Built-in configurable objects
    for (let i = c.signs.length - 1; i >= 0; i--) {
      const s = c.signs[i];
      if (wx >= s.x - 46 && wx <= s.x + 46 && wy >= s.y - 62 && wy <= s.y + 4) {
        return { category: 'sign', index: i, bounds: { x: s.x - 44, y: s.y - 58, w: 88, h: 58 } };
      }
    }
    for (let i = c.mushrooms.length - 1; i >= 0; i--) {
      const m = c.mushrooms[i];
      if (wx >= m.x - 30 && wx <= m.x + 30 && wy >= m.y - 40 && wy <= m.y + 6) {
        return { category: 'mushroom', index: i, bounds: { x: m.x - 28, y: m.y - 36, w: 56, h: 36 } };
      }
    }
    for (let i = c.enemies.length - 1; i >= 0; i--) {
      const e = c.enemies[i];
      if (wx >= e.x - 8 && wx <= e.x + 46 && wy >= e.y - 36 && wy <= e.y + 6) {
        return { category: 'enemy', index: i, bounds: { x: e.x, y: e.y - 30, w: 38, h: 30 } };
      }
    }
    for (let i = c.movingPlatforms.length - 1; i >= 0; i--) {
      const m = c.movingPlatforms[i];
      if (wx >= m.x - 6 && wx <= m.x + m.w + 6 && wy >= m.y - 8 && wy <= m.y + m.h + 8) {
        return { category: 'lift', index: i, bounds: { x: m.x, y: m.y, w: m.w, h: m.h } };
      }
    }
    for (let i = c.hazards.length - 1; i >= 0; i--) {
      const h = c.hazards[i];
      if (wx >= h.x - 6 && wx <= h.x + h.w + 6 && wy >= h.y - 30 && wy <= h.y + 6) {
        return { category: 'hazard', index: i, bounds: { x: h.x, y: h.y - 26, w: h.w, h: 26 } };
      }
    }
    for (let i = c.checkpoints.length - 1; i >= 0; i--) {
      const cp = c.checkpoints[i];
      if (wx >= cp.x - 26 && wx <= cp.x + 28 && wy >= cp.y - 68 && wy <= cp.y + 4) {
        return { category: 'checkpoint', index: i, bounds: { x: cp.x - 24, y: cp.y - 64, w: 48, h: 64 } };
      }
    }
    for (let i = c.carrots.length - 1; i >= 0; i--) {
      const cr = c.carrots[i];
      if (Math.hypot(cr.x - wx, cr.y - wy) <= 24) {
        return { category: 'carrot', index: i, bounds: { x: cr.x - 18, y: cr.y - 18, w: 36, h: 36 } };
      }
    }
    for (let i = c.stars.length - 1; i >= 0; i--) {
      const st = c.stars[i];
      if (Math.hypot(st.x - wx, st.y - wy) <= 26) {
        return { category: 'star', index: i, bounds: { x: st.x - 20, y: st.y - 20, w: 40, h: 40 } };
      }
    }
    for (let i = c.hearts.length - 1; i >= 0; i--) {
      const ht = c.hearts[i];
      if (Math.hypot(ht.x - wx, ht.y - wy) <= 26) {
        return { category: 'heart', index: i, bounds: { x: ht.x - 20, y: ht.y - 20, w: 40, h: 40 } };
      }
    }
    for (let i = (c.boostRings || []).length - 1; i >= 0; i--) {
      const r = c.boostRings[i];
      const rad = r.radius || 34;
      if (Math.hypot(r.x - wx, r.y - wy) <= rad + 8) {
        return { category: 'wreath', index: i, bounds: { x: r.x - rad, y: r.y - rad, w: rad * 2, h: rad * 2 } };
      }
    }
    for (let i = (c.switches || []).length - 1; i >= 0; i--) {
      const sw = c.switches[i];
      if (wx >= sw.x - 24 && wx <= sw.x + 32 && wy >= sw.y - 68 && wy <= sw.y + 4) {
        return { category: 'bell', index: i, bounds: { x: sw.x - 18, y: sw.y - 66, w: 46, h: 66 } };
      }
    }
    for (let i = (c.gates || []).length - 1; i >= 0; i--) {
      const g = c.gates[i];
      const gh = g.h || 22;
      if (wx >= g.x - 6 && wx <= g.x + g.w + 6 && wy >= g.y - 6 && wy <= g.y + gh + 6) {
        return { category: 'gate', index: i, bounds: { x: g.x, y: g.y, w: g.w, h: gh } };
      }
    }
    for (let i = (c.crumblePlatforms || []).length - 1; i >= 0; i--) {
      const cp = c.crumblePlatforms[i];
      const ch = cp.h || 24;
      if (wx >= cp.x - 6 && wx <= cp.x + cp.w + 6 && wy >= cp.y - 6 && wy <= cp.y + ch + 6) {
        return { category: 'crumble', index: i, bounds: { x: cp.x, y: cp.y, w: cp.w, h: ch } };
      }
    }
    for (let i = (c.fallingHazards || []).length - 1; i >= 0; i--) {
      const f = c.fallingHazards[i];
      if (Math.hypot(f.x - wx, f.y - wy) <= 24) {
        return { category: 'pinecone', index: i, bounds: { x: f.x - 16, y: f.y - 20, w: 32, h: 38 } };
      }
    }
    for (let i = (c.storyBeats || []).length - 1; i >= 0; i--) {
      const sb = c.storyBeats[i];
      const sy = sb.y || 92;
      if (Math.hypot(sb.x - wx, sy - wy) <= 24) {
        return { category: 'story', index: i, bounds: { x: sb.x - 20, y: sy - 20, w: 40, h: 40 } };
      }
    }
    for (let i = (c.windZones || []).length - 1; i >= 0; i--) {
      const wz = c.windZones[i];
      if (wx >= wz.x && wx <= wz.x + wz.w && wy >= wz.y && wy <= wz.y + wz.h) {
        return { category: 'wind', index: i, bounds: { x: wz.x, y: wz.y, w: wz.w, h: wz.h } };
      }
    }
    return null;
  }

  function getSelectedItem() {
    if (!ed.selected) return null;
    const c = ed.course;
    const { category, index } = ed.selected;
    if (category === 'custom') return c.customObjects[index] || null;
    if (category === 'sign') return c.signs[index] || null;
    if (category === 'mushroom') return c.mushrooms[index] || null;
    if (category === 'enemy') return c.enemies[index] || null;
    if (category === 'lift') return c.movingPlatforms[index] || null;
    if (category === 'hazard') return c.hazards[index] || null;
    if (category === 'checkpoint') return c.checkpoints[index] || null;
    if (category === 'carrot') return c.carrots[index] || null;
    if (category === 'star') return c.stars[index] || null;
    if (category === 'heart') return c.hearts[index] || null;
    if (category === 'crumble') return (c.crumblePlatforms || [])[index] || null;
    if (category === 'wind') return (c.windZones || [])[index] || null;
    if (category === 'bell') return (c.switches || [])[index] || null;
    if (category === 'gate') return (c.gates || [])[index] || null;
    if (category === 'wreath') return (c.boostRings || [])[index] || null;
    if (category === 'pinecone') return (c.fallingHazards || [])[index] || null;
    if (category === 'story') return (c.storyBeats || [])[index] || null;
    return null;
  }

  function getSelectedBounds() {
    const item = getSelectedItem();
    if (!item || !ed.selected) return null;
    switch (ed.selected.category) {
      case 'custom':
        return getCustomInstBounds(item);
      case 'sign':
        return { x: item.x - 44, y: item.y - 58, w: 88, h: 58 };
      case 'mushroom':
        return { x: item.x - 28, y: item.y - 36, w: 56, h: 36 };
      case 'enemy':
        return { x: item.x, y: item.y - 30, w: 38, h: 30 };
      case 'lift':
        return { x: item.x, y: item.y, w: item.w, h: item.h };
      case 'hazard':
        return { x: item.x, y: item.y - 26, w: item.w, h: 26 };
      case 'checkpoint':
        return { x: item.x - 24, y: item.y - 64, w: 48, h: 64 };
      case 'carrot':
        return { x: item.x - 18, y: item.y - 18, w: 36, h: 36 };
      case 'star':
        return { x: item.x - 20, y: item.y - 20, w: 40, h: 40 };
      case 'heart':
        return { x: item.x - 20, y: item.y - 20, w: 40, h: 40 };
      case 'crumble':
        return { x: item.x, y: item.y, w: item.w, h: item.h || 24 };
      case 'wind':
        return { x: item.x, y: item.y, w: item.w, h: item.h };
      case 'bell':
        return { x: item.x - 18, y: item.y - 66, w: 46, h: 66 };
      case 'gate':
        return { x: item.x, y: item.y, w: item.w, h: item.h || 22 };
      case 'wreath': {
        const rad = item.radius || 34;
        return { x: item.x - rad, y: item.y - rad, w: rad * 2, h: rad * 2 };
      }
      case 'pinecone':
        return { x: item.x - 16, y: item.y - 20, w: 32, h: 38 };
      case 'story': {
        const sy = item.y || 92;
        return { x: item.x - 20, y: sy - 20, w: 40, h: 40 };
      }
      default:
        return null;
    }
  }

  function clearSelection() {
    ed.selected = null;
    ed.draggingSelected = false;
    dom.inspector.classList.add('hidden');
  }

  function selectObject(hit) {
    if (!hit) {
      clearSelection();
      return;
    }
    ed.selected = { category: hit.category, index: hit.index, id: hit.id };
    renderInspector();
  }

  function addInspNumber(parent, label, val, min, max, step, onChange) {
    const wrap = document.createElement('label');
    wrap.className = 'insp-field';
    wrap.innerHTML = `<span>${label}</span>`;
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.className = 'ed-input';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(val);
    inp.addEventListener('change', () => {
      pushUndo();
      onChange(Number(inp.value));
    });
    wrap.appendChild(inp);
    parent.appendChild(wrap);
  }

  function addInspText(parent, label, val, placeholder, onChange, maxLen = 24) {
    const wrap = document.createElement('label');
    wrap.className = 'insp-field';
    wrap.innerHTML = `<span>${label}</span>`;
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'ed-input';
    inp.maxLength = maxLen;
    inp.placeholder = placeholder;
    inp.value = val || '';
    inp.addEventListener('change', () => {
      pushUndo();
      onChange(inp.value);
    });
    wrap.appendChild(inp);
    parent.appendChild(wrap);
  }

  function addInspSelect(parent, label, val, options, onChange) {
    const wrap = document.createElement('label');
    wrap.className = 'insp-field';
    wrap.innerHTML = `<span>${label}</span>`;
    const sel = document.createElement('select');
    sel.className = 'ed-select';
    for (const opt of options) {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      if (opt.value === val) o.selected = true;
      sel.appendChild(o);
    }
    sel.addEventListener('change', () => {
      pushUndo();
      onChange(sel.value);
      renderInspector();
    });
    wrap.appendChild(sel);
    parent.appendChild(wrap);
  }

  function addInspCheck(parent, label, checked, onChange) {
    const wrap = document.createElement('label');
    wrap.className = 'insp-field';
    const inp = document.createElement('input');
    inp.type = 'checkbox';
    inp.checked = !!checked;
    inp.addEventListener('change', () => {
      pushUndo();
      onChange(inp.checked);
      renderInspector();
    });
    wrap.appendChild(inp);
    const sp = document.createElement('span');
    sp.textContent = label;
    wrap.appendChild(sp);
    parent.appendChild(wrap);
  }

  function renderInspector() {
    const item = getSelectedItem();
    if (!item || !ed.selected) {
      clearSelection();
      return;
    }

    dom.inspector.classList.remove('hidden');
    dom.inspFields.innerHTML = '';
    dom.inspEditType.classList.add('hidden');

    const cat = ed.selected.category;
    if (cat === 'custom') {
      const ct = getCustomType(item.typeId);
      if (!ct) {
        clearSelection();
        return;
      }
      const meta = CUSTOM_TYPE_META[ct.kind] || CUSTOM_TYPE_META.decoration;
      const cfg = { ...meta.defaults, ...(ct.config || {}), ...(item.config || {}) };
      if (!item.config) item.config = {};

      dom.inspBadge.textContent = meta.label;
      dom.inspTitle.textContent = ct.name || 'Custom Object';
      dom.inspEditType.classList.remove('hidden');
      dom.inspEditType.onclick = () => openStudio(ct);

      if (ct.kind === 'enemy') {
        addInspNumber(dom.inspFields, 'Range', cfg.patrolRange, 20, 800, 10, (v) => {
          item.config.patrolRange = v;
          delete item.minX;
          delete item.maxX;
        });
        addInspNumber(dom.inspFields, 'Speed', cfg.speed, 0, 260, 5, (v) => {
          item.config.speed = v;
        });
        addInspNumber(dom.inspFields, 'HP', cfg.hp, 1, 10, 1, (v) => {
          item.config.hp = Math.max(1, Math.round(v));
        });
      } else if (ct.kind === 'collectible') {
        if (cfg.effect === 'carrot') {
          addInspNumber(dom.inspFields, 'Carrots', cfg.amount, 1, 20, 1, (v) => {
            item.config.amount = Math.max(1, Math.round(v));
          });
        }
        addInspNumber(dom.inspFields, 'Bob', cfg.bobAmp, 0, 20, 1, (v) => {
          item.config.bobAmp = v;
        });
      } else if (ct.kind === 'bouncer') {
        addInspNumber(dom.inspFields, 'Power', cfg.power, 400, 1050, 20, (v) => {
          item.config.power = v;
        });
      } else if (ct.kind === 'platform') {
        addInspCheck(dom.inspFields, 'One-Way', cfg.oneWay, (v) => {
          item.config.oneWay = v;
        });
        addInspCheck(dom.inspFields, 'Moving', cfg.moving, (v) => {
          item.config.moving = v;
        });
        if (cfg.moving) {
          addInspNumber(dom.inspFields, 'Move X', cfg.dx, -500, 500, 20, (v) => {
            item.config.dx = v;
          });
          addInspNumber(dom.inspFields, 'Move Y', cfg.dy, -360, 360, 20, (v) => {
            item.config.dy = v;
          });
          addInspNumber(dom.inspFields, 'Speed', cfg.speed, 0.2, 5, 0.1, (v) => {
            item.config.speed = v;
          });
        }
      } else if (ct.kind === 'hazard') {
        addInspCheck(dom.inspFields, 'Moving', cfg.moving, (v) => {
          item.config.moving = v;
        });
        if (cfg.moving) {
          addInspNumber(dom.inspFields, 'Move X', cfg.dx, -500, 500, 20, (v) => {
            item.config.dx = v;
          });
          addInspNumber(dom.inspFields, 'Move Y', cfg.dy, -360, 360, 20, (v) => {
            item.config.dy = v;
          });
          addInspNumber(dom.inspFields, 'Speed', cfg.speed, 0.2, 5, 0.1, (v) => {
            item.config.speed = v;
          });
        }
      } else if (ct.kind === 'decoration') {
        addInspText(dom.inspFields, 'Caption', cfg.text, 'Optional text...', (v) => {
          item.config.text = v;
        });
      }
    } else if (cat === 'sign') {
      dom.inspBadge.textContent = 'SIGN';
      dom.inspTitle.textContent = 'Trail Sign';
      dom.inspEditType.classList.remove('hidden');
      dom.inspEditType.innerHTML = '&#9998; Edit Default';
      dom.inspEditType.onclick = () => openStudioForBuiltin('sign');
      addInspText(dom.inspFields, 'Text', item.text, 'CAMP ->', (v) => {
        item.text = v || 'CAMP ->';
      });
    } else if (cat === 'mushroom') {
      dom.inspBadge.textContent = 'BOUNCER';
      dom.inspTitle.textContent = 'Red Mushroom';
      dom.inspEditType.classList.remove('hidden');
      dom.inspEditType.innerHTML = '&#9998; Edit Default';
      dom.inspEditType.onclick = () => openStudioForBuiltin('mushroom');
      addInspNumber(dom.inspFields, 'Power', item.power || 720, 450, 1000, 20, (v) => {
        item.power = v;
      });
    } else if (cat === 'enemy') {
      const kindNames = {
        hedgehog: 'Hedgehog',
        hopper: 'Bramble Frog',
        swooper: 'Pine Owl',
        armored: 'Acorn Beetle',
      };
      const curKind = item.kind || 'hedgehog';
      const enemyToolMap = { hedgehog: 'enemy', hopper: 'frog', swooper: 'owl', armored: 'beetle' };
      const enemyToolId = enemyToolMap[curKind] || 'enemy';
      dom.inspBadge.textContent = 'CRITTER';
      dom.inspTitle.textContent = kindNames[curKind] || 'Hedgehog';
      dom.inspEditType.classList.remove('hidden');
      dom.inspEditType.innerHTML = '&#9998; Edit Default';
      dom.inspEditType.onclick = () => openStudioForBuiltin(enemyToolId);
      addInspSelect(dom.inspFields, 'Kind', curKind, [
        { value: 'hedgehog', label: '🦔 Hedgehog' },
        { value: 'hopper', label: '🐸 Bramble Frog' },
        { value: 'swooper', label: '🦉 Pine Owl' },
        { value: 'armored', label: '🪲 Acorn Beetle' },
      ], (v) => {
        item.kind = v;
        if (v === 'hopper' && !item.hopPower) { item.hopPower = 400; item.hopInterval = 1.5; }
        if (v === 'swooper' && !item.swoopAmp) { item.swoopAmp = 22; item.swoopSpeed = 2.8; }
      });
      addInspNumber(dom.inspFields, 'Speed', item.speed || 74, 20, 220, 5, (v) => {
        item.speed = v;
      });
      addInspNumber(dom.inspFields, 'Min X', Math.round(item.minX), 0, ed.course.width, 10, (v) => {
        item.minX = v;
      });
      addInspNumber(dom.inspFields, 'Max X', Math.round(item.maxX), 0, ed.course.width, 10, (v) => {
        item.maxX = v;
      });
      if (curKind === 'hopper') {
        addInspNumber(dom.inspFields, 'Hop', item.hopPower || 400, 220, 620, 20, (v) => {
          item.hopPower = v;
        });
      } else if (curKind === 'swooper') {
        addInspNumber(dom.inspFields, 'Swoop', item.swoopAmp || 22, 0, 80, 4, (v) => {
          item.swoopAmp = v;
        });
      }
    } else if (cat === 'lift') {
      dom.inspBadge.textContent = 'LIFT';
      dom.inspTitle.textContent = 'Moving Lift';
      dom.inspEditType.classList.remove('hidden');
      dom.inspEditType.innerHTML = '&#9998; Edit Default';
      dom.inspEditType.onclick = () => openStudioForBuiltin('lift_h');
      addInspNumber(dom.inspFields, 'Width', item.w, 60, 320, 10, (v) => {
        item.w = v;
      });
      addInspNumber(dom.inspFields, 'Move X', item.dx, -500, 500, 20, (v) => {
        item.dx = v;
      });
      addInspNumber(dom.inspFields, 'Move Y', item.dy, -360, 360, 20, (v) => {
        item.dy = v;
      });
      addInspNumber(dom.inspFields, 'Speed', item.speed, 0.3, 5, 0.1, (v) => {
        item.speed = v;
      });
    } else if (cat === 'hazard') {
      dom.inspBadge.textContent = 'HAZARD';
      dom.inspTitle.textContent = 'Prickly Bramble';
      dom.inspEditType.classList.remove('hidden');
      dom.inspEditType.innerHTML = '&#9998; Edit Default';
      dom.inspEditType.onclick = () => openStudioForBuiltin('hazard');
      addInspNumber(dom.inspFields, 'Width', item.w, 32, 280, 10, (v) => {
        item.w = v;
      });
    } else if (cat === 'checkpoint' || cat === 'carrot' || cat === 'star' || cat === 'heart') {
      const meta = BUILTIN_EDITABLE[cat];
      dom.inspBadge.textContent = 'DEFAULT';
      dom.inspTitle.textContent = meta ? meta.name : cat;
      dom.inspEditType.classList.remove('hidden');
      dom.inspEditType.innerHTML = '&#9998; Edit Default';
      dom.inspEditType.onclick = () => openStudioForBuiltin(cat);
      addInspNumber(dom.inspFields, 'X', Math.round(item.x), 0, ed.course.width, 10, (v) => {
        item.x = v;
      });
      addInspNumber(dom.inspFields, 'Y', Math.round(item.y), 0, VIEW_H, 10, (v) => {
        item.y = v;
      });
    } else if (cat === 'crumble') {
      dom.inspBadge.textContent = 'CRUMBLE';
      dom.inspTitle.textContent = 'Crumbling Bridge';
      dom.inspEditType.classList.remove('hidden');
      dom.inspEditType.innerHTML = '&#9998; Edit Default';
      dom.inspEditType.onclick = () => openStudioForBuiltin('crumble');
      addInspNumber(dom.inspFields, 'Width', item.w || 120, 60, 320, 10, (v) => {
        item.w = v;
      });
    } else if (cat === 'wind') {
      dom.inspBadge.textContent = 'WIND';
      dom.inspTitle.textContent = 'Wind Current';
      addInspNumber(dom.inspFields, 'Width', item.w || 140, 60, 520, 10, (v) => {
        item.w = v;
      });
      addInspNumber(dom.inspFields, 'Height', item.h || 300, 80, 480, 10, (v) => {
        item.h = v;
      });
      addInspNumber(dom.inspFields, 'Wind X', item.fx || 0, -400, 400, 15, (v) => {
        item.fx = v;
      });
      addInspNumber(dom.inspFields, 'Lift Y', item.fy !== undefined ? item.fy : -1540, -2200, 0, 40, (v) => {
        item.fy = v;
      });
    } else if (cat === 'bell') {
      dom.inspBadge.textContent = 'BELL';
      dom.inspTitle.textContent = 'Signal Bell';
      dom.inspEditType.classList.remove('hidden');
      dom.inspEditType.innerHTML = '&#9998; Edit Default';
      dom.inspEditType.onclick = () => openStudioForBuiltin('bell');
      addInspText(dom.inspFields, 'Bell ID', item.id || 'b1', 'b1', (v) => {
        item.id = (v || 'b1').trim();
      }, 16);
      addInspText(dom.inspFields, 'Banner', item.label || '', 'Bridge Lowered!', (v) => {
        item.label = v;
      }, 36);
      addInspNumber(dom.inspFields, 'Timer (s)', item.duration || 0, 0, 30, 1, (v) => {
        item.duration = Math.max(0, v);
      });
    } else if (cat === 'gate') {
      dom.inspBadge.textContent = 'GATE';
      dom.inspTitle.textContent = item.kind === 'door' ? 'Pine Gate' : 'Drawbridge';
      dom.inspEditType.classList.remove('hidden');
      dom.inspEditType.innerHTML = '&#9998; Edit Default';
      dom.inspEditType.onclick = () => openStudioForBuiltin(item.kind === 'door' ? 'gate_door' : 'gate_bridge');
      addInspSelect(dom.inspFields, 'Kind', item.kind || 'bridge', [
        { value: 'bridge', label: '🌉 Drawbridge' },
        { value: 'door', label: '🚪 Pine Gate' },
      ], (v) => {
        item.kind = v;
        if (v === 'door') { item.w = 26; item.h = 115; }
        else { item.w = 220; item.h = 22; }
      });
      addInspText(dom.inspFields, 'Bell ID', item.switchId || 'b1', 'b1', (v) => {
        item.switchId = (v || 'b1').trim();
      }, 16);
      addInspNumber(dom.inspFields, 'Width', item.w || 220, 20, 460, 10, (v) => {
        item.w = v;
      });
      addInspNumber(dom.inspFields, 'Height', item.h || 22, 16, 260, 10, (v) => {
        item.h = v;
      });
    } else if (cat === 'wreath') {
      dom.inspBadge.textContent = 'WREATH';
      dom.inspTitle.textContent = 'Firefly Wreath';
      dom.inspEditType.classList.remove('hidden');
      dom.inspEditType.innerHTML = '&#9998; Edit Default';
      dom.inspEditType.onclick = () => openStudioForBuiltin('wreath');
      addInspNumber(dom.inspFields, 'Radius', item.radius || 34, 24, 56, 2, (v) => {
        item.radius = v;
      });
      addInspNumber(dom.inspFields, 'Boost X', item.vx || 0, -450, 450, 15, (v) => {
        item.vx = v;
      });
      addInspNumber(dom.inspFields, 'Boost Y', item.vy || -560, -860, -240, 20, (v) => {
        item.vy = v;
      });
    } else if (cat === 'pinecone') {
      dom.inspBadge.textContent = 'HAZARD';
      dom.inspTitle.textContent = 'Shaking Pinecone';
      dom.inspEditType.classList.remove('hidden');
      dom.inspEditType.innerHTML = '&#9998; Edit Default';
      dom.inspEditType.onclick = () => openStudioForBuiltin('pinecone');
      addInspNumber(dom.inspFields, 'Trigger', item.triggerDist || 90, 40, 220, 10, (v) => {
        item.triggerDist = v;
      });
    } else if (cat === 'story') {
      dom.inspBadge.textContent = 'THOUGHT';
      dom.inspTitle.textContent = 'Pip Thought Bubble';
      addInspText(dom.inspFields, 'Text', item.text || '', 'Pip’s thought...', (v) => {
        item.text = v;
      }, 90);
    }
  }

  function deleteSelected() {
    if (!ed.selected) return;
    pushUndo();
    const c = ed.course;
    const { category, index } = ed.selected;
    if (category === 'custom') c.customObjects.splice(index, 1);
    else if (category === 'sign') c.signs.splice(index, 1);
    else if (category === 'mushroom') c.mushrooms.splice(index, 1);
    else if (category === 'enemy') c.enemies.splice(index, 1);
    else if (category === 'lift') c.movingPlatforms.splice(index, 1);
    else if (category === 'hazard') c.hazards.splice(index, 1);
    else if (category === 'checkpoint') c.checkpoints.splice(index, 1);
    else if (category === 'carrot') c.carrots.splice(index, 1);
    else if (category === 'star') c.stars.splice(index, 1);
    else if (category === 'heart') c.hearts.splice(index, 1);
    else if (category === 'crumble') c.crumblePlatforms.splice(index, 1);
    else if (category === 'wind') c.windZones.splice(index, 1);
    else if (category === 'bell') c.switches.splice(index, 1);
    else if (category === 'gate') c.gates.splice(index, 1);
    else if (category === 'wreath') c.boostRings.splice(index, 1);
    else if (category === 'pinecone') c.fallingHazards.splice(index, 1);
    else if (category === 'story') c.storyBeats.splice(index, 1);
    clearSelection();
    sfx.erase();
    showToast('Object removed');
  }

  function duplicateSelected() {
    const item = getSelectedItem();
    if (!item || !ed.selected) return;
    pushUndo();
    const copy = cloneData(item);
    copy.x += GRID;
    const c = ed.course;
    const cat = ed.selected.category;
    let newIndex = 0;
    if (cat === 'custom') {
      copy.id = uid('obj');
      if (copy.minX !== undefined) copy.minX += GRID;
      if (copy.maxX !== undefined) copy.maxX += GRID;
      c.customObjects.push(copy);
      newIndex = c.customObjects.length - 1;
    } else if (cat === 'sign') {
      c.signs.push(copy);
      newIndex = c.signs.length - 1;
    } else if (cat === 'mushroom') {
      c.mushrooms.push(copy);
      newIndex = c.mushrooms.length - 1;
    } else if (cat === 'enemy') {
      copy.minX += GRID;
      copy.maxX += GRID;
      c.enemies.push(copy);
      newIndex = c.enemies.length - 1;
    } else if (cat === 'lift') {
      c.movingPlatforms.push(copy);
      newIndex = c.movingPlatforms.length - 1;
    } else if (cat === 'hazard') {
      c.hazards.push(copy);
      newIndex = c.hazards.length - 1;
    } else if (cat === 'checkpoint') {
      c.checkpoints.push(copy);
      newIndex = c.checkpoints.length - 1;
    } else if (cat === 'carrot') {
      c.carrots.push(copy);
      newIndex = c.carrots.length - 1;
    } else if (cat === 'star') {
      c.stars.push(copy);
      newIndex = c.stars.length - 1;
    } else if (cat === 'heart') {
      c.hearts.push(copy);
      newIndex = c.hearts.length - 1;
    } else if (cat === 'crumble') {
      c.crumblePlatforms.push(copy);
      newIndex = c.crumblePlatforms.length - 1;
    } else if (cat === 'wind') {
      c.windZones.push(copy);
      newIndex = c.windZones.length - 1;
    } else if (cat === 'bell') {
      copy.id = `b${c.switches.length + 1}`;
      c.switches.push(copy);
      newIndex = c.switches.length - 1;
    } else if (cat === 'gate') {
      c.gates.push(copy);
      newIndex = c.gates.length - 1;
    } else if (cat === 'wreath') {
      c.boostRings.push(copy);
      newIndex = c.boostRings.length - 1;
    } else if (cat === 'pinecone') {
      c.fallingHazards.push(copy);
      newIndex = c.fallingHazards.length - 1;
    } else if (cat === 'story') {
      c.storyBeats.push(copy);
      newIndex = c.storyBeats.length - 1;
    }
    ed.selected = { category: cat, index: newIndex, id: copy.id };
    renderInspector();
    sfx.place();
    showToast('Duplicated object');
  }

  // =========================================================================
  // Placement Tools
  // =========================================================================
  function getCustomPlacementPos(ct, cellX, cellY) {
    const meta = CUSTOM_TYPE_META[ct.kind] || CUSTOM_TYPE_META.decoration;
    const sp = ct.sprite || {};
    const w = Math.max(16, Number(sp.drawW || meta.defaultW));
    const h = Math.max(16, Number(sp.drawH || meta.defaultH));
    // Grounded objects rest on the bottom edge of the clicked grid cell
    const groundedKinds = new Set(['enemy', 'bouncer', 'hazard', 'decoration']);
    const x = cellX;
    const y = groundedKinds.has(ct.kind) ? cellY + GRID - h : cellY;
    return { x, y, w, h };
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

    if (isCustomTool(ed.tool)) {
      if (isDrag) return;
      const typeId = getToolCustomTypeId(ed.tool);
      const ct = getCustomType(typeId);
      if (!ct) return;
      pushUndo();
      const pos = getCustomPlacementPos(ct, cellX, cellY);
      const inst = {
        id: uid('obj'),
        typeId: ct.id,
        x: pos.x,
        y: pos.y,
        config: {},
      };
      if (ct.kind === 'enemy') {
        const range = Math.max(40, Number((ct.config && ct.config.patrolRange) || 140));
        const footY = pos.y + pos.h;
        let minX = Math.max(10, pos.x - range * 0.5);
        let maxX = Math.min(c.width - 10, pos.x + pos.w + range * 0.5);
        for (const p of c.platforms) {
          if (Math.abs(p.y - footY) <= 14 && pos.x >= p.x && pos.x <= p.x + p.w) {
            minX = Math.max(p.x + 6, pos.x - range * 0.5);
            maxX = Math.min(p.x + p.w - 6, pos.x + pos.w + range * 0.5);
            break;
          }
        }
        inst.minX = minX;
        inst.maxX = maxX;
      }
      c.customObjects.push(inst);
      sfx.place();
      return;
    }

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
      case 'crumble': {
        c.crumblePlatforms.push({ x: cellX, y: cellY, w: 120, h: 24 });
        sfx.place();
        break;
      }
      case 'wind': {
        const wyTop = Math.max(40, cellY - 220);
        c.windZones.push({ x: cellX, y: wyTop, w: 140, h: Math.min(340, VIEW_H - wyTop - 20), fx: 25, fy: -1560 });
        sfx.place();
        break;
      }
      case 'bell': {
        const nextId = `b${c.switches.length + 1}`;
        c.switches.push({ id: nextId, x: cellX + 20, y: cellY + GRID, label: 'Drawbridge Lowered!' });
        sfx.place();
        showToast(`Placed Signal Bell "${nextId}"`);
        break;
      }
      case 'gate_bridge': {
        const lastBell = c.switches.length ? c.switches[c.switches.length - 1].id : 'b1';
        c.gates.push({ switchId: lastBell, x: cellX, y: cellY, w: 220, h: 22, kind: 'bridge' });
        sfx.place();
        showToast(`Linked Drawbridge to Bell "${lastBell}"`);
        break;
      }
      case 'wreath': {
        c.boostRings.push({ x: cellX + 20, y: cellY + 20, radius: 34, vx: 265, vy: -540 });
        sfx.place();
        break;
      }
      case 'pinecone': {
        c.fallingHazards.push({ x: cellX + 20, y: cellY + 20, triggerDist: 90 });
        sfx.place();
        break;
      }
      case 'story': {
        c.storyBeats.push({
          x: cellX + 20,
          y: cellY + 20,
          text: 'What a nice trail! Let’s keep going!',
        });
        sfx.place();
        showToast('Thought bubble placed — select to edit text');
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
        const ov = c.builtinOverrides && c.builtinOverrides.mushroom;
        const power = (ov && ov.config && Number(ov.config.power)) || 720;
        c.mushrooms.push({ x: cellX + 20, y: cellY + GRID, power });
        sfx.place();
        break;
      }
      case 'hazard': {
        const ov = c.builtinOverrides && c.builtinOverrides.hazard;
        const w = (ov && ov.sprite && Number(ov.sprite.drawW)) || 66;
        c.hazards.push({ x: cellX, y: cellY + GRID, w });
        sfx.place();
        break;
      }
      case 'checkpoint': {
        c.checkpoints.push({ x: cellX + 20, y: cellY + GRID });
        sfx.place();
        break;
      }
      case 'sign': {
        const ov = c.builtinOverrides && c.builtinOverrides.sign;
        const customDefaultText = ov && ov.config && ov.config.text && ov.config.text.trim();
        const text = customDefaultText || SIGN_PRESETS[signPresetIdx % SIGN_PRESETS.length];
        if (!customDefaultText) signPresetIdx += 1;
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
      case 'enemy':
      case 'frog':
      case 'owl':
      case 'beetle': {
        const ex = cellX;
        const ey = ed.tool === 'owl' ? cellY + 20 : cellY + GRID;
        const ov = c.builtinOverrides && c.builtinOverrides.enemy;
        const defRange = (ov && ov.config && Number(ov.config.patrolRange)) || 220;
        const defSpeed = (ov && ov.config && Number(ov.config.speed)) || 74;
        let minX = Math.max(20, ex - defRange * 0.45);
        let maxX = Math.min(c.width - 20, ex + defRange * 0.55);
        if (ed.tool !== 'owl') {
          for (const p of c.platforms) {
            if (Math.abs(p.y - ey) <= 12 && ex >= p.x && ex <= p.x + p.w) {
              minX = Math.max(p.x + 8, ex - defRange * 0.45);
              maxX = Math.min(p.x + p.w - 8, ex + defRange * 0.55);
              break;
            }
          }
        }
        const kindMap = { enemy: 'hedgehog', frog: 'hopper', owl: 'swooper', beetle: 'armored' };
        const kind = kindMap[ed.tool] || 'hedgehog';
        const entry = { x: ex, y: ey, minX, maxX, speed: defSpeed, kind };
        if (kind === 'hopper') { entry.hopPower = 400; entry.hopInterval = 1.5; }
        if (kind === 'swooper') { entry.swoopAmp = 22; entry.swoopSpeed = 2.8; }
        c.enemies.push(entry);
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
    if (engine.pokeEditor) engine.pokeEditor();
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
      return;
    }

    if (ed.tool === 'select') {
      const hit = hitTestSelectable(pos.wx, pos.wy);
      selectObject(hit);
      if (hit) {
        const item = getSelectedItem();
        ed.draggingSelected = true;
        ed.dragPushedUndo = false;
        ed.dragOffsetX = pos.wx - item.x;
        ed.dragOffsetY = pos.wy - (item.y !== undefined ? item.y : 92);
        updateCanvasCursor();
        sfx.uiClick();
      }
      return;
    }

    applyToolAt(pos.wx, pos.wy, false);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!ed.active) return;
    if (engine.pokeEditor) engine.pokeEditor();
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

    if (ed.draggingSelected && ed.selected) {
      const item = getSelectedItem();
      if (!item) return;
      if (!ed.dragPushedUndo) {
        pushUndo();
        ed.dragPushedUndo = true;
      }
      const snap = e.shiftKey ? 4 : 20;
      const newX = Math.max(0, Math.min(ed.course.width - 20, Math.round((pos.wx - ed.dragOffsetX) / snap) * snap));
      const newY = Math.max(0, Math.min(VIEW_H - 10, Math.round((pos.wy - ed.dragOffsetY) / snap) * snap));
      const dx = newX - item.x;
      item.x = newX;
      item.y = newY;
      if (ed.selected.category === 'enemy' || (ed.selected.category === 'custom' && item.minX !== undefined)) {
        item.minX += dx;
        item.maxX += dx;
      }
      invalidateEditorPreview();
      return;
    }

    if (ed.pointerDown) {
      if (ed.pointerButton === 2) {
        eraseAt(pos.wx, pos.wy);
      } else if (ed.tool !== 'select') {
        applyToolAt(pos.wx, pos.wy, true);
      }
      invalidateEditorPreview();
    }
  });

  canvas.addEventListener('pointerup', () => {
    ed.pointerDown = false;
    ed.panning = false;
    ed.draggingSelected = false;
    ed.lastPaintKey = '';
    updateCanvasCursor();
  });

  canvas.addEventListener('pointerleave', () => {
    ed.hover.inside = false;
    ed.pointerDown = false;
    ed.panning = false;
    ed.draggingSelected = false;
    updateCanvasCursor();
  });

  canvas.addEventListener('dblclick', (e) => {
    if (!ed.active) return;
    const pos = getCanvasPos(e);
    const hit = hitTestSelectable(pos.wx, pos.wy);
    if (!hit) return;
    if (hit.category === 'custom') {
      const inst = ed.course.customObjects[hit.index];
      const ct = inst && getCustomType(inst.typeId);
      if (ct) openStudio(ct);
    } else if (hit.category === 'lift') {
      openStudioForBuiltin('lift_h');
    } else if (hit.category === 'enemy') {
      const en = ed.course.enemies[hit.index];
      const map = { hedgehog: 'enemy', hopper: 'frog', swooper: 'owl', armored: 'beetle' };
      openStudioForBuiltin(map[(en && en.kind) || 'hedgehog'] || 'enemy');
    } else if (hit.category === 'gate') {
      const g = (ed.course.gates || [])[hit.index];
      openStudioForBuiltin(g && g.kind === 'door' ? 'gate_door' : 'gate_bridge');
    } else if (BUILTIN_EDITABLE[hit.category]) {
      openStudioForBuiltin(hit.category);
    }
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!ed.active) return;
      e.preventDefault();
      if (engine.pokeEditor) engine.pokeEditor();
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
    // Ignore shortcuts while Object Studio or Courses modal is open
    if (!dom.studioModal.classList.contains('hidden')) {
      if (e.key === 'Escape') closeStudio();
      return;
    }
    if (!dom.coursesModal.classList.contains('hidden')) {
      if (e.key === 'Escape') dom.coursesModal.classList.add('hidden');
      return;
    }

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
    if ((k === 'delete' || k === 'backspace') && ed.selected) {
      e.preventDefault();
      deleteSelected();
      return;
    }
    if (k === 'escape' && ed.selected) {
      clearSelection();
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

  // Any UI interaction in editor chrome/scrubber wakes editor & invalidates preview cache
  if (dom.chrome) {
    dom.chrome.addEventListener('input', invalidateEditorPreview);
    dom.chrome.addEventListener('change', invalidateEditorPreview);
    dom.chrome.addEventListener('click', () => {
      if (ed.active) invalidateEditorPreview();
    });
  }
  if (dom.scrubber) {
    dom.scrubber.addEventListener('input', () => {
      if (engine.pokeEditor) engine.pokeEditor();
    });
  }

  // =========================================================================
  // Editor Renderer (WYSIWYG World + Grid + Tracks + Ghost + Selection)
  // =========================================================================
  function renderEditor(ctx) {
    const c = ed.course;
    const theme = THEMES[c.theme] || THEMES.morning;
    const previewLvl = getEditorPreviewLevel(c);

    // 1. Render actual game world (including live-animated custom objects!)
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

    // 3. Moving platform motion tracks & endpoint ghosts (built-in + custom moving platforms/hazards)
    for (const m of c.movingPlatforms) {
      drawMotionTrack(ctx, m.x, m.y, m.w, m.h, m.dx, m.dy, 'rgba(255, 232, 130, 0.85)');
    }
    for (const co of previewLvl.customObjects || []) {
      if ((co.kind === 'platform' || co.kind === 'hazard') && co.cfg.moving) {
        const col = co.kind === 'hazard' ? 'rgba(255, 120, 100, 0.85)' : 'rgba(255, 232, 130, 0.85)';
        drawMotionTrack(ctx, co.x, co.y, co.w, co.h, Number(co.cfg.dx) || 0, Number(co.cfg.dy) || 0, col);
      } else if (co.kind === 'enemy') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 130, 110, 0.78)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(co.minX, co.y + co.h - 4);
        ctx.lineTo(co.maxX, co.y + co.h - 4);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Built-in enemy patrol range indicators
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

    // 4b. Signal Bell -> Gate link lines & Story Beat markers
    const bellById = new Map();
    for (const sw of (c.switches || [])) bellById.set(sw.id, sw);
    for (const g of (c.gates || [])) {
      const sw = bellById.get(g.switchId);
      if (!sw) continue;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 224, 120, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(sw.x + 12, sw.y - 44);
      ctx.lineTo(g.x + g.w * 0.5, g.y + (g.h || 22) * 0.5);
      ctx.stroke();
      ctx.restore();
    }
    for (const sb of (c.storyBeats || [])) {
      const sy = sb.y || 92;
      ctx.save();
      ctx.strokeStyle = 'rgba(242, 184, 87, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(sb.x, sy + 18);
      ctx.lineTo(sb.x, VIEW_H - 10);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(22, 34, 26, 0.9)';
      ctx.strokeStyle = '#f2b857';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sb.x, sy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '16px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💭', sb.x, sy + 1);
      ctx.restore();
    }

    // 5. Playtest breadcrumb trail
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
        const src = SPRITE.baked ? SPRITE.baked.source : SPRITE.img;
        const cw = SPRITE.baked ? SPRITE.baked.cellW : SPRITE.cellW;
        const ch = SPRITE.baked ? SPRITE.baked.cellH : SPRITE.cellH;
        ctx.drawImage(
          src,
          0, 0, cw, ch,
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

    // 7. Selected Object Highlight Box
    const selBounds = getSelectedBounds();
    if (selBounds) {
      ctx.save();
      ctx.strokeStyle = '#ffcf5c';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(selBounds.x - 4, selBounds.y - 4, selBounds.w + 8, selBounds.h + 8);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255, 207, 92, 0.12)';
      ctx.fillRect(selBounds.x - 4, selBounds.y - 4, selBounds.w + 8, selBounds.h + 8);
      ctx.restore();
    }

    // 8. Hover ghost preview
    if (ed.hover.inside && ed.tool !== 'select') {
      const cellX = ed.hover.gx * GRID;
      const cellY = ed.hover.gy * GRID;
      ctx.save();
      if (isCustomTool(ed.tool)) {
        const ct = getCustomType(getToolCustomTypeId(ed.tool));
        if (ct) {
          const pos = getCustomPlacementPos(ct, cellX, cellY);
          drawCustomSprite(ctx, ct, {
            x: pos.x,
            y: pos.y,
            w: pos.w,
            h: pos.h,
            alpha: 0.62,
            anchor: ct.kind === 'collectible' || ct.kind === 'platform' ? 'center' : 'bottom',
            time: state.time,
          });
          ctx.strokeStyle = 'rgba(255, 224, 128, 0.9)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(pos.x, pos.y, pos.w, pos.h);
        }
      } else {
        if (ed.tool === 'eraser') {
          ctx.fillStyle = 'rgba(239, 90, 79, 0.28)';
          ctx.strokeStyle = 'rgba(239, 90, 79, 0.9)';
        } else {
          ctx.fillStyle = 'rgba(255, 224, 128, 0.25)';
          ctx.strokeStyle = 'rgba(255, 224, 128, 0.9)';
        }
        ctx.lineWidth = 2;
        const pw =
          ed.tool === 'lift_h' || ed.tool === 'wind' ? 140
            : ed.tool === 'lift_v' ? 130
              : ed.tool === 'crumble' ? 120
                : ed.tool === 'gate_bridge' ? 220
                  : ed.tool === 'wreath' ? 68
                    : ed.tool === 'hazard' ? 66
                      : GRID;
        const ph =
          ed.tool === 'bridge' || ed.tool === 'crumble' || ed.tool === 'lift_h' || ed.tool === 'lift_v' ? 24
            : ed.tool === 'gate_bridge' ? 22
              : ed.tool === 'wind' ? 260
                : ed.tool === 'wreath' ? 68
                  : GRID;
        const gxDraw = ed.tool === 'wreath' ? cellX + 20 - 34 : cellX;
        const gyDraw = ed.tool === 'wind' ? Math.max(40, cellY - 220) : ed.tool === 'wreath' ? cellY + 20 - 34 : cellY;
        ctx.fillRect(gxDraw, gyDraw, pw, ph);
        ctx.strokeRect(gxDraw, gyDraw, pw, ph);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  function drawMotionTrack(ctx, x, y, w, h, dx, dy, color) {
    const cx1 = x + w / 2;
    const cy1 = y + h / 2;
    const cx2 = cx1 + dx;
    const cy2 = cy1 + dy;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(cx1, cy1);
    ctx.lineTo(cx2, cy2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(255, 232, 130, 0.2)';
    ctx.strokeStyle = color;
    ctx.fillRect(x + dx, y + dy, w, h);
    ctx.strokeRect(x + dx, y + dy, w, h);
    ctx.restore();
  }

  // =========================================================================
  // Custom Object Studio (Create / Edit Custom Object Types + Spritesheet Slicer)
  // =========================================================================
  const studio = {
    open: false,
    editingId: null,
    builtinKey: null,
    builtinToolId: null,
    draft: null,
    playing: true,
    facing: 1,
    actionTimer: 0,
    simTime: 0,
    lastRaf: 0,
    rafId: null,
    aspectRatio: 1,
    rawSrc: '',
    rawImg: null,
    reprocessTimer: null,
    cleanup: {
      bgRemove: false,
      autoTrim: false,
      bgMode: 'flood',
      bgColor: '#f8f6ef',
      bgTol: 34,
      bgSoft: 12,
    },
  };

  // =========================================================================
  // JPEG / AI Spritesheet Cleanup (Flood-Fill BG Removal, Grid Auto-Detect, Frame Trim)
  // =========================================================================
  function rgbToHex(r, g, b) {
    const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function hexToRgb(hex) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '#ffffff');
    if (!m) return { r: 255, g: 255, b: 255 };
    return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
  }

  function makeWorkingCanvas(img, maxDim = 1400) {
    const nw = img.naturalWidth || img.width;
    const nh = img.naturalHeight || img.height;
    const scale = Math.min(1, maxDim / Math.max(nw, nh));
    const w = Math.max(1, Math.round(nw * scale));
    const h = Math.max(1, Math.round(nh * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const cctx = c.getContext('2d', { willReadFrequently: true });
    cctx.drawImage(img, 0, 0, w, h);
    return { canvas: c, ctx: cctx, w, h };
  }

  function analyzeImageBackground(img) {
    const { ctx: cctx, w, h } = makeWorkingCanvas(img, 400);
    const data = cctx.getImageData(0, 0, w, h).data;
    const pts = [
      [1, 1],
      [w - 2, 1],
      [1, h - 2],
      [w - 2, h - 2],
      [Math.floor(w / 2), 1],
      [Math.floor(w / 2), h - 2],
    ];
    let opaqueCount = 0;
    const samples = [];
    for (const [px, py] of pts) {
      const idx = (Math.max(0, Math.min(h - 1, py)) * w + Math.max(0, Math.min(w - 1, px))) * 4;
      if (data[idx + 3] > 235) opaqueCount += 1;
      samples.push({ r: data[idx], g: data[idx + 1], b: data[idx + 2], a: data[idx + 3] });
    }
    if (opaqueCount < 4) {
      return { hasOpaqueBg: false, hex: '#ffffff', r: 255, g: 255, b: 255 };
    }
    // Average the 4 corners
    const corners = samples.slice(0, 4);
    const r = Math.round(corners.reduce((s, p) => s + p.r, 0) / 4);
    const g = Math.round(corners.reduce((s, p) => s + p.g, 0) / 4);
    const b = Math.round(corners.reduce((s, p) => s + p.b, 0) / 4);
    const maxDiff = Math.max(...corners.map((p) => Math.hypot(p.r - r, p.g - g, p.b - b)));
    return {
      hasOpaqueBg: maxDiff <= 38,
      hex: rgbToHex(r, g, b),
      r,
      g,
      b,
    };
  }

  function removeBackgroundOnImageData(imgData, w, h, bgRgb, tol, soft, mode) {
    const data = imgData.data;
    const br = bgRgb.r;
    const bg = bgRgb.g;
    const bb = bgRgb.b;
    const softSpan = Math.max(0, soft * 2.6);

    if (mode === 'global') {
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a === 0) continue;
        const dist = Math.hypot(data[i] - br, data[i + 1] - bg, data[i + 2] - bb);
        if (dist <= tol) {
          data[i + 3] = 0;
        } else if (softSpan > 0 && dist < tol + softSpan) {
          const factor = (dist - tol) / softSpan;
          data[i + 3] = Math.round(a * factor);
        }
      }
      return;
    }

    // Edge Flood-Fill (BFS from all 4 outer image borders)
    const total = w * h;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const trySeed = (x, y) => {
      const p = y * w + x;
      if (visited[p]) return;
      const i = p * 4;
      if (data[i + 3] === 0) {
        visited[p] = 1;
        queue[tail++] = p;
        return;
      }
      const dist = Math.hypot(data[i] - br, data[i + 1] - bg, data[i + 2] - bb);
      if (dist <= tol) {
        visited[p] = 1;
        data[i + 3] = 0;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < w; x++) {
      trySeed(x, 0);
      trySeed(x, h - 1);
    }
    for (let y = 1; y < h - 1; y++) {
      trySeed(0, y);
      trySeed(w - 1, y);
    }

    while (head < tail) {
      const p = queue[head++];
      const x = p % w;
      const y = (p - x) / w;

      if (x > 0) trySeed(x - 1, y);
      if (x < w - 1) trySeed(x + 1, y);
      if (y > 0) trySeed(x, y - 1);
      if (y < h - 1) trySeed(x, y + 1);
    }

    // Anti-halo soft edge cleanup on boundary pixels (removes JPEG fringe & faint ground shadows)
    if (softSpan > 0) {
      const fringe = new Uint8Array(total);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const p = y * w + x;
          if (visited[p]) continue;
          const adjBg =
            (x > 0 && visited[p - 1]) ||
            (x < w - 1 && visited[p + 1]) ||
            (y > 0 && visited[p - w]) ||
            (y < h - 1 && visited[p + w]);
          if (adjBg) fringe[p] = 1;
        }
      }
      // Also catch 2nd-ring soft JPEG fringe if it closely matches background
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const p = y * w + x;
          if (visited[p] || fringe[p]) continue;
          const adjFringe =
            (x > 0 && fringe[p - 1]) ||
            (x < w - 1 && fringe[p + 1]) ||
            (y > 0 && fringe[p - w]) ||
            (y < h - 1 && fringe[p + w]);
          if (adjFringe) {
            const i = p * 4;
            const dist = Math.hypot(data[i] - br, data[i + 1] - bg, data[i + 2] - bb);
            if (dist < tol + softSpan * 0.85) fringe[p] = 2;
          }
        }
      }
      for (let p = 0; p < total; p++) {
        if (!fringe[p]) continue;
        const i = p * 4;
        const dist = Math.hypot(data[i] - br, data[i + 1] - bg, data[i + 2] - bb);
        if (dist < tol + softSpan) {
          const factor = Math.max(0, (dist - tol) / softSpan);
          data[i + 3] = Math.round(data[i + 3] * factor * factor);
        }
      }
    }
  }

  function findProjectionBands(counts, minPixels = 3, mergeGap = 3, minSpan = 8) {
    const raw = [];
    let start = -1;
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] >= minPixels) {
        if (start === -1) start = i;
      } else if (start !== -1) {
        raw.push([start, i - 1]);
        start = -1;
      }
    }
    if (start !== -1) raw.push([start, counts.length - 1]);

    const merged = [];
    for (const band of raw) {
      const prev = merged[merged.length - 1];
      if (prev && band[0] - prev[1] <= mergeGap) {
        prev[1] = band[1];
      } else {
        merged.push([band[0], band[1]]);
      }
    }
    return merged.filter(([a, b]) => b - a + 1 >= minSpan);
  }

  function detectSpritesheetBands(imgData, w, h) {
    const data = imgData.data;
    const rowCounts = new Int32Array(h);
    const colCounts = new Int32Array(w);
    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        if (data[(rowOff + x) * 4 + 3] > 42) {
          rowCounts[y] += 1;
          colCounts[x] += 1;
        }
      }
    }
    const rowBands = findProjectionBands(rowCounts, 4, 4, 12);
    const colBands = findProjectionBands(colCounts, 4, 4, 12);
    return { rowBands, colBands };
  }

  function getTightAlphaBox(data, w, x0, y0, x1, y1) {
    let minX = x1;
    let minY = y1;
    let maxX = x0 - 1;
    let maxY = y0 - 1;
    for (let y = y0; y <= y1; y++) {
      const rowOff = y * w;
      for (let x = x0; x <= x1; x++) {
        if (data[(rowOff + x) * 4 + 3] > 32) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) return null;
    return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }

  function trimAndPackCanvas(srcCanvas, imgData, mode, cols, rows, bands) {
    const w = srcCanvas.width;
    const h = srcCanvas.height;
    const data = imgData.data;

    if (mode !== 'spritesheet' || (cols <= 1 && rows <= 1)) {
      const box = getTightAlphaBox(data, w, 0, 0, w - 1, h - 1);
      if (!box) return srcCanvas;
      const out = document.createElement('canvas');
      out.width = box.w + 2;
      out.height = box.h + 2;
      out.getContext('2d').drawImage(srcCanvas, box.x, box.y, box.w, box.h, 1, 1, box.w, box.h);
      return out;
    }

    // Build cell regions using auto-detected bands if they match cols/rows, otherwise slice overall bounds evenly
    let colRanges;
    let rowRanges;
    if (bands && bands.colBands.length === cols && bands.rowBands.length === rows) {
      colRanges = bands.colBands;
      rowRanges = bands.rowBands;
    } else {
      const overall = getTightAlphaBox(data, w, 0, 0, w - 1, h - 1) || { x: 0, y: 0, w, h };
      colRanges = [];
      rowRanges = [];
      for (let c = 0; c < cols; c++) {
        const a = Math.floor(overall.x + (c * overall.w) / cols);
        const b = Math.min(w - 1, Math.floor(overall.x + ((c + 1) * overall.w) / cols) - 1);
        colRanges.push([a, Math.max(a, b)]);
      }
      for (let r = 0; r < rows; r++) {
        const a = Math.floor(overall.y + (r * overall.h) / rows);
        const b = Math.min(h - 1, Math.floor(overall.y + ((r + 1) * overall.h) / rows) - 1);
        rowRanges.push([a, Math.max(a, b)]);
      }
    }

    const cells = [];
    let maxFW = 1;
    let maxFH = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const box = getTightAlphaBox(data, w, colRanges[c][0], rowRanges[r][0], colRanges[c][1], rowRanges[r][1]);
        cells.push({ r, c, box });
        if (box) {
          if (box.w > maxFW) maxFW = box.w;
          if (box.h > maxFH) maxFH = box.h;
        }
      }
    }

    const pad = 2;
    const cellW = maxFW + pad * 2;
    const cellH = maxFH + pad * 2;
    const out = document.createElement('canvas');
    out.width = cellW * cols;
    out.height = cellH * rows;
    const octx = out.getContext('2d');

    for (const cell of cells) {
      if (!cell.box) continue;
      const b = cell.box;
      // Horizontally centered, bottom-aligned so feet never jitter!
      const dx = cell.c * cellW + Math.round((cellW - b.w) / 2);
      const dy = cell.r * cellH + (cellH - b.h - pad);
      octx.drawImage(srcCanvas, b.x, b.y, b.w, b.h, dx, dy, b.w, b.h);
    }
    return out;
  }

  function syncCleanupUI() {
    const hasRaw = !!studio.rawSrc;
    dom.studioCleanupCard.classList.toggle('hidden', !hasRaw);
    dom.studioBgRemove.checked = !!studio.cleanup.bgRemove;
    dom.studioAutoTrim.checked = !!studio.cleanup.autoTrim;
    dom.studioBgControls.classList.toggle('hidden', !studio.cleanup.bgRemove);
    dom.studioBgMode.value = studio.cleanup.bgMode;
    dom.studioBgColor.value = studio.cleanup.bgColor;
    dom.studioBgTol.value = String(studio.cleanup.bgTol);
    dom.studioBgTolVal.textContent = String(studio.cleanup.bgTol);
    dom.studioBgSoft.value = String(studio.cleanup.bgSoft);
    dom.studioBgSoftVal.textContent = String(studio.cleanup.bgSoft);
  }

  function reprocessStudioImage({ autoDetectGrid = false } = {}) {
    if (!studio.draft || !studio.rawImg || !studio.rawSrc) return;
    const sp = studio.draft.sprite;
    const cl = studio.cleanup;

    if (!cl.bgRemove && !cl.autoTrim && !autoDetectGrid) {
      sp.src = studio.rawSrc;
      const entry = getCustomImage(sp.src);
      if (entry && entry.loaded) applyAspectFromLoadedImage(false);
      syncStudioSpriteUI();
      return;
    }

    const work = makeWorkingCanvas(studio.rawImg, 1400);
    const imgData = work.ctx.getImageData(0, 0, work.w, work.h);

    if (cl.bgRemove) {
      removeBackgroundOnImageData(
        imgData,
        work.w,
        work.h,
        hexToRgb(cl.bgColor),
        cl.bgTol,
        cl.bgSoft,
        cl.bgMode
      );
      work.ctx.putImageData(imgData, 0, 0);
    }

    const bands = detectSpritesheetBands(imgData, work.w, work.h);
    if (autoDetectGrid && bands.colBands.length >= 1 && bands.rowBands.length >= 1) {
      const detectedCols = Math.min(32, bands.colBands.length);
      const detectedRows = Math.min(16, bands.rowBands.length);
      if (detectedCols * detectedRows > 1) {
        sp.mode = 'spritesheet';
        sp.cols = detectedCols;
        sp.rows = detectedRows;
        sp.idleRow = 0;
        sp.actionRow = detectedRows > 1 ? 1 : 0;
      } else {
        sp.mode = 'single';
      }
    }

    const cols = Math.max(1, Number(sp.cols) || 1);
    const rows = Math.max(1, Number(sp.rows) || 1);
    let finalCanvas = cl.autoTrim
      ? trimAndPackCanvas(work.canvas, imgData, sp.mode, cols, rows, bands)
      : work.canvas;

    // Progressive step-downscale oversized sprites to crisp 3x game resolution (prevents crunchy 30x aliasing & huge PNGs)
    const maxCellDim = sp.mode === 'spritesheet' ? 220 : 256;
    const curCellW = finalCanvas.width / (sp.mode === 'spritesheet' ? cols : 1);
    const curCellH = finalCanvas.height / (sp.mode === 'spritesheet' ? rows : 1);
    const maxCur = Math.max(curCellW, curCellH);
    if (maxCur > maxCellDim) {
      const ratio = maxCellDim / maxCur;
      const targetW = Math.max(1, Math.round(finalCanvas.width * ratio));
      const targetH = Math.max(1, Math.round(finalCanvas.height * ratio));
      let cur = finalCanvas;
      while (cur.width * 0.5 >= targetW * 1.15 && cur.height * 0.5 >= targetH * 1.15) {
        const step = document.createElement('canvas');
        step.width = Math.max(targetW, Math.round(cur.width * 0.5));
        step.height = Math.max(targetH, Math.round(cur.height * 0.5));
        const sctx = step.getContext('2d');
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = 'high';
        sctx.drawImage(cur, 0, 0, step.width, step.height);
        cur = step;
      }
      const resized = document.createElement('canvas');
      resized.width = targetW;
      resized.height = targetH;
      const rctx = resized.getContext('2d');
      rctx.imageSmoothingEnabled = true;
      rctx.imageSmoothingQuality = 'high';
      rctx.drawImage(cur, 0, 0, targetW, targetH);
      finalCanvas = resized;
    }

    const outSrc = finalCanvas.toDataURL('image/png');
    sp.src = outSrc;
    const entry = getCustomImage(outSrc);
    if (entry) {
      const finish = () => {
        if (studio.open && studio.draft && studio.draft.sprite.src === outSrc) {
          applyAspectFromLoadedImage(false);
          syncStudioSpriteUI();
        }
      };
      if (entry.loaded) finish();
      else entry.img.addEventListener('load', finish, { once: true });
    }
    syncStudioSpriteUI();
  }

  function scheduleReprocess(opts = {}) {
    clearTimeout(studio.reprocessTimer);
    studio.reprocessTimer = setTimeout(() => reprocessStudioImage(opts), 35);
  }

  function createDefaultDraft(kind = 'enemy') {
    const meta = CUSTOM_TYPE_META[kind] || CUSTOM_TYPE_META.enemy;
    return {
      id: uid('type'),
      name: `Custom ${meta.label}`,
      kind,
      sprite: {
        src: '',
        mode: 'single',
        cols: 8,
        rows: 1,
        fps: 10,
        loopMode: 'loop',
        idleRow: 0,
        actionRow: 0,
        frameCount: 0,
        defaultFacing: 1,
        drawW: meta.defaultW,
        drawH: meta.defaultH,
        tint: meta.defaultColor,
        icon: meta.icon,
      },
      config: cloneData(meta.defaults),
    };
  }

  function buildStudioTypeGrid() {
    dom.studioTypeGrid.innerHTML = '';
    const isBuiltin = !!studio.builtinKey;
    for (const [kind, meta] of Object.entries(CUSTOM_TYPE_META)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = studio.draft && studio.draft.kind === kind;
      btn.className = 'studio-type-card' + (active ? ' active' : '') + (isBuiltin ? ' locked' : '');
      btn.dataset.kind = kind;
      btn.innerHTML = `<span class="type-ic">${meta.icon}</span><span>${meta.label}</span>`;
      if (!isBuiltin) {
        btn.addEventListener('click', () => setStudioKind(kind));
      }
      dom.studioTypeGrid.appendChild(btn);
    }
  }

  function setStudioKind(kind) {
    if (!studio.draft) return;
    const prevKind = studio.draft.kind;
    const prevMeta = CUSTOM_TYPE_META[prevKind] || CUSTOM_TYPE_META.enemy;
    const nextMeta = CUSTOM_TYPE_META[kind] || CUSTOM_TYPE_META.enemy;
    studio.draft.kind = kind;
    studio.draft.config = { ...cloneData(nextMeta.defaults), ...(prevKind === kind ? studio.draft.config : {}) };

    // Update default name/icon/tint/size only if user hasn't customized them yet
    if (!studio.editingId && studio.draft.name === `Custom ${prevMeta.label}`) {
      studio.draft.name = `Custom ${nextMeta.label}`;
      dom.studioName.value = studio.draft.name;
    }
    if (studio.draft.sprite.icon === prevMeta.icon) {
      studio.draft.sprite.icon = nextMeta.icon;
      dom.studioIcon.value = nextMeta.icon;
    }
    if (studio.draft.sprite.tint === prevMeta.defaultColor) {
      studio.draft.sprite.tint = nextMeta.defaultColor;
      dom.studioTint.value = nextMeta.defaultColor;
    }
    if (!studio.draft.sprite.src) {
      studio.draft.sprite.drawW = nextMeta.defaultW;
      studio.draft.sprite.drawH = nextMeta.defaultH;
      dom.studioDrawW.value = String(nextMeta.defaultW);
      dom.studioDrawH.value = String(nextMeta.defaultH);
      studio.aspectRatio = nextMeta.defaultW / nextMeta.defaultH;
    }

    for (const el of dom.studioTypeGrid.querySelectorAll('.studio-type-card')) {
      el.classList.toggle('active', el.dataset.kind === kind);
    }
    dom.studioTypeDesc.textContent = nextMeta.desc;
    dom.studioConfigHeading.textContent = `${nextMeta.label} Configuration`;
    renderStudioTypeConfig();
    sfx.uiClick();
  }

  function addStudioSelect(parent, label, value, options, onChange) {
    const lbl = document.createElement('label');
    lbl.className = 'studio-field';
    lbl.innerHTML = `<span>${label}</span>`;
    const sel = document.createElement('select');
    sel.className = 'ed-select';
    for (const opt of options) {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      if (String(opt.value) === String(value)) o.selected = true;
      sel.appendChild(o);
    }
    sel.addEventListener('change', () => onChange(sel.value));
    lbl.appendChild(sel);
    parent.appendChild(lbl);
  }

  function addStudioRange(parent, label, value, min, max, step, unit, onChange) {
    const lbl = document.createElement('label');
    lbl.className = 'studio-field';
    const valSpan = document.createElement('strong');
    valSpan.textContent = `${value}${unit}`;
    const head = document.createElement('span');
    head.textContent = `${label} `;
    head.appendChild(valSpan);
    lbl.appendChild(head);

    const inp = document.createElement('input');
    inp.type = 'range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(value);
    inp.addEventListener('input', () => {
      const v = Number(inp.value);
      valSpan.textContent = `${v}${unit}`;
      onChange(v);
    });
    lbl.appendChild(inp);
    parent.appendChild(lbl);
  }

  function addStudioNumber(parent, label, value, min, max, step, onChange) {
    const lbl = document.createElement('label');
    lbl.className = 'studio-field';
    lbl.innerHTML = `<span>${label}</span>`;
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.className = 'ed-input';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(value);
    inp.addEventListener('input', () => onChange(Number(inp.value)));
    lbl.appendChild(inp);
    parent.appendChild(lbl);
  }

  function addStudioCheck(parent, label, checked, onChange) {
    const lbl = document.createElement('label');
    lbl.className = 'studio-field studio-check-field';
    const inp = document.createElement('input');
    inp.type = 'checkbox';
    inp.checked = !!checked;
    inp.addEventListener('change', () => onChange(inp.checked));
    lbl.appendChild(inp);
    const sp = document.createElement('span');
    sp.textContent = label;
    lbl.appendChild(sp);
    parent.appendChild(lbl);
  }

  function addStudioText(parent, label, value, placeholder, fullSpan, onChange) {
    const lbl = document.createElement('label');
    lbl.className = 'studio-field' + (fullSpan ? ' full-span' : '');
    lbl.innerHTML = `<span>${label}</span>`;
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'ed-input';
    inp.maxLength = 32;
    inp.placeholder = placeholder;
    inp.value = value || '';
    inp.addEventListener('input', () => onChange(inp.value));
    lbl.appendChild(inp);
    parent.appendChild(lbl);
  }

  function addStudioColor(parent, label, value, onChange) {
    const lbl = document.createElement('label');
    lbl.className = 'studio-field';
    lbl.innerHTML = `<span>${label}</span>`;
    const inp = document.createElement('input');
    inp.type = 'color';
    inp.className = 'studio-color-input';
    inp.value = value || '#ffe270';
    inp.addEventListener('input', () => onChange(inp.value));
    lbl.appendChild(inp);
    parent.appendChild(lbl);
  }

  function renderStudioTypeConfig() {
    const box = dom.studioTypeConfig;
    box.innerHTML = '';
    if (!studio.draft) return;
    const kind = studio.draft.kind;
    const cfg = studio.draft.config;

    if (kind === 'enemy') {
      addStudioSelect(
        box,
        'Movement Style',
        cfg.movement || 'patrol',
        [
          { value: 'patrol', label: 'Ground Patrol' },
          { value: 'hop', label: 'Hopping Patrol' },
          { value: 'hover', label: 'Floating / Hover' },
        ],
        (v) => {
          cfg.movement = v;
          renderStudioTypeConfig();
        }
      );
      addStudioRange(box, 'Patrol Range', cfg.patrolRange ?? 140, 40, 600, 10, 'px', (v) => {
        cfg.patrolRange = v;
      });
      addStudioRange(box, 'Move Speed', cfg.speed ?? 78, 0, 220, 4, 'px/s', (v) => {
        cfg.speed = v;
      });
      addStudioNumber(box, 'Health (HP)', cfg.hp ?? 1, 1, 10, 1, (v) => {
        cfg.hp = Math.max(1, Math.round(v));
      });
      if (cfg.movement === 'hop') {
        addStudioRange(box, 'Hop Power', cfg.hopPower ?? 380, 200, 650, 20, '', (v) => {
          cfg.hopPower = v;
        });
        addStudioRange(box, 'Hop Interval', cfg.hopInterval ?? 1.8, 0.6, 4.0, 0.2, 's', (v) => {
          cfg.hopInterval = v;
        });
      }
      addStudioCheck(box, 'Can Be Stomped', cfg.stompable !== false, (v) => {
        cfg.stompable = v;
      });
      addStudioCheck(box, 'Hit By Thrown Carrots', cfg.carrotDefeatable !== false, (v) => {
        cfg.carrotDefeatable = v;
      });
    } else if (kind === 'collectible') {
      addStudioSelect(
        box,
        'Pickup Reward',
        cfg.effect || 'carrot',
        [
          { value: 'carrot', label: 'Carrots (+Score)' },
          { value: 'star', label: 'Golden Marshmallow (Star)' },
          { value: 'heart', label: 'Restore +1 Heart' },
        ],
        (v) => {
          cfg.effect = v;
          renderStudioTypeConfig();
        }
      );
      if (cfg.effect === 'carrot') {
        addStudioNumber(box, 'Carrot Amount', cfg.amount ?? 3, 1, 25, 1, (v) => {
          cfg.amount = Math.max(1, Math.round(v));
        });
      }
      addStudioRange(box, 'Float Bob', cfg.bobAmp ?? 6, 0, 16, 1, 'px', (v) => {
        cfg.bobAmp = v;
      });
      addStudioRange(box, 'Bob Speed', cfg.bobSpeed ?? 3.4, 0.5, 8, 0.2, '', (v) => {
        cfg.bobSpeed = v;
      });
      addStudioCheck(box, 'Soft Glow Aura', !!cfg.glow, (v) => {
        cfg.glow = v;
        renderStudioTypeConfig();
      });
      if (cfg.glow) {
        addStudioColor(box, 'Glow Color', cfg.glowColor || '#ffe270', (v) => {
          cfg.glowColor = v;
        });
      }
    } else if (kind === 'bouncer') {
      addStudioRange(box, 'Bounce Power', cfg.power ?? 720, 460, 980, 20, '', (v) => {
        cfg.power = v;
      });
    } else if (kind === 'hazard') {
      addStudioCheck(box, 'Moving Hazard', !!cfg.moving, (v) => {
        cfg.moving = v;
        renderStudioTypeConfig();
      });
      if (cfg.moving) {
        addStudioRange(box, 'Move X (dx)', cfg.dx ?? 0, -400, 400, 20, 'px', (v) => {
          cfg.dx = v;
        });
        addStudioRange(box, 'Move Y (dy)', cfg.dy ?? -80, -300, 300, 20, 'px', (v) => {
          cfg.dy = v;
        });
        addStudioRange(box, 'Speed', cfg.speed ?? 1.5, 0.3, 4.5, 0.1, '', (v) => {
          cfg.speed = v;
        });
      }
    } else if (kind === 'platform') {
      addStudioCheck(box, 'One-Way Pass-Through', cfg.oneWay !== false, (v) => {
        cfg.oneWay = v;
      });
      addStudioCheck(box, 'Moving Platform', !!cfg.moving, (v) => {
        cfg.moving = v;
        renderStudioTypeConfig();
      });
      if (cfg.moving) {
        addStudioRange(box, 'Move X (dx)', cfg.dx ?? 160, -480, 480, 20, 'px', (v) => {
          cfg.dx = v;
        });
        addStudioRange(box, 'Move Y (dy)', cfg.dy ?? 0, -320, 320, 20, 'px', (v) => {
          cfg.dy = v;
        });
        addStudioRange(box, 'Speed', cfg.speed ?? 1.4, 0.3, 4.5, 0.1, '', (v) => {
          cfg.speed = v;
        });
      }
    } else if (kind === 'decoration') {
      addStudioSelect(
        box,
        'Render Layer',
        cfg.layer || 'back',
        [
          { value: 'back', label: 'Behind Camper' },
          { value: 'front', label: 'In Front of Camper' },
        ],
        (v) => {
          cfg.layer = v;
        }
      );
      addStudioText(box, 'Floating Caption (Optional)', cfg.text || '', 'e.g. WELCOME!, SECRET ->', true, (v) => {
        cfg.text = v;
      });
      addStudioCheck(box, 'Warm Glow Aura', !!cfg.glow, (v) => {
        cfg.glow = v;
        renderStudioTypeConfig();
      });
      if (cfg.glow) {
        addStudioColor(box, 'Glow Color', cfg.glowColor || '#ffd873', (v) => {
          cfg.glowColor = v;
        });
      }
    }
  }

  function syncStudioSpriteUI() {
    const sp = studio.draft.sprite;
    const isSheet = sp.mode === 'spritesheet';
    dom.studioModeSingle.classList.toggle('active', !isSheet);
    dom.studioModeSheet.classList.toggle('active', isSheet);
    dom.studioSheetFields.classList.toggle('hidden', !isSheet);
    dom.studioSlicerCard.classList.toggle('hidden', !(isSheet && sp.src));
    dom.studioClearImg.classList.toggle('hidden', !sp.src);

    dom.studioDrawW.value = String(Math.round(sp.drawW || 56));
    dom.studioDrawH.value = String(Math.round(sp.drawH || 56));
    dom.studioFacing.value = String(sp.defaultFacing === -1 ? -1 : 1);
    dom.studioCols.value = String(sp.cols || 8);
    dom.studioRows.value = String(sp.rows || 1);
    dom.studioFps.value = String(sp.fps || 10);
    dom.studioFpsVal.textContent = String(sp.fps || 10);
    dom.studioLoopMode.value = sp.loopMode || 'loop';
    dom.studioIdleRow.value = String(sp.idleRow || 0);
    dom.studioActionRow.value = String(sp.actionRow || 0);
    dom.studioFrameCount.value = String(sp.frameCount || 0);
    dom.studioIdleRow.max = String(Math.max(0, (sp.rows || 1) - 1));
    dom.studioActionRow.max = String(Math.max(0, (sp.rows || 1) - 1));

    updateImageMetaReadout();
  }

  function updateImageMetaReadout() {
    const sp = studio.draft && studio.draft.sprite;
    if (!sp || !sp.src) {
      dom.studioImgMeta.textContent = 'No image selected';
      dom.studioCellMeta.textContent = 'Cell: —';
      return;
    }
    const entry = getCustomImage(sp.src);
    if (entry && entry.loaded && entry.img.naturalWidth > 0) {
      const w = entry.img.naturalWidth;
      const h = entry.img.naturalHeight;
      const kb = sp.src.startsWith('data:') ? ` • ${Math.round((sp.src.length * 0.75) / 1024)} KB` : '';
      dom.studioImgMeta.textContent = `${w}×${h}px${kb}`;
      const cols = Math.max(1, Number(sp.cols) || 1);
      const rows = Math.max(1, Number(sp.rows) || 1);
      const cw = Math.round(w / cols);
      const ch = Math.round(h / rows);
      dom.studioCellMeta.textContent = `Cell: ${cw} × ${ch} px (${cols * rows} total)`;
    } else {
      dom.studioImgMeta.textContent = 'Loading image...';
    }
  }

  function applyAspectFromLoadedImage(autoDetectSheet = false) {
    const sp = studio.draft.sprite;
    const entry = getCustomImage(sp.src);
    if (!entry || !entry.loaded || entry.img.naturalWidth <= 0) return;

    const w = entry.img.naturalWidth;
    const h = entry.img.naturalHeight;

    if (autoDetectSheet) {
      if (w === 2112 && h === 680) {
        sp.mode = 'spritesheet';
        sp.cols = 8;
        sp.rows = 2;
        sp.idleRow = 0;
        sp.actionRow = 1;
      } else if (w === 2464 && h === 340) {
        sp.mode = 'spritesheet';
        sp.cols = 8;
        sp.rows = 1;
        sp.idleRow = 0;
        sp.actionRow = 0;
      } else if (w / h >= 2.2) {
        sp.mode = 'spritesheet';
        sp.cols = Math.max(2, Math.min(12, Math.round(w / h)));
        sp.rows = 1;
        sp.idleRow = 0;
        sp.actionRow = 0;
      }
    }

    const cols = sp.mode === 'spritesheet' ? Math.max(1, Number(sp.cols) || 1) : 1;
    const rows = sp.mode === 'spritesheet' ? Math.max(1, Number(sp.rows) || 1) : 1;
    const cellW = w / cols;
    const cellH = h / rows;
    studio.aspectRatio = cellW / Math.max(1, cellH);

    // Keep drawH sensible and match cell aspect ratio
    const baseH = sp.drawH || 64;
    sp.drawW = Math.max(16, Math.min(320, Math.round(baseH * studio.aspectRatio)));
    syncStudioSpriteUI();
  }

  function loadStudioImageSrc(src, presetOpts = null) {
    if (!studio.draft) return;
    const sp = studio.draft.sprite;
    studio.rawSrc = src;
    studio.rawImg = null;
    sp.src = src;
    if (presetOpts) {
      Object.assign(sp, presetOpts);
      studio.cleanup.bgRemove = false;
      studio.cleanup.autoTrim = false;
    }

    const onRawReady = (img) => {
      if (!studio.open || !studio.draft || studio.rawSrc !== src) return;
      studio.rawImg = img;
      if (presetOpts) {
        studio.cleanup.bgRemove = false;
        studio.cleanup.autoTrim = false;
        syncCleanupUI();
        applyAspectFromLoadedImage(false);
        return;
      }

      // Inspect corners: automatically enable background removal, auto-trim & grid detection for opaque JPEGs!
      const bgInfo = analyzeImageBackground(img);
      studio.cleanup.bgColor = bgInfo.hex;
      if (bgInfo.hasOpaqueBg) {
        studio.cleanup.bgRemove = true;
        studio.cleanup.autoTrim = true;
        studio.cleanup.bgMode = 'flood';
        studio.cleanup.bgTol = 34;
        studio.cleanup.bgSoft = 12;
        syncCleanupUI();
        reprocessStudioImage({ autoDetectGrid: true });
        showToast('Background removed & spritesheet grid auto-detected!');
      } else {
        studio.cleanup.bgRemove = false;
        studio.cleanup.autoTrim = false;
        syncCleanupUI();
        applyAspectFromLoadedImage(true);
      }
    };

    const entry = getCustomImage(src);
    if (entry) {
      if (entry.loaded) {
        onRawReady(entry.img);
      } else {
        entry.img.addEventListener('load', () => onRawReady(entry.img), { once: true });
      }
    }
    syncCleanupUI();
    syncStudioSpriteUI();
  }

  function handleStudioFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      showToast('Please choose a PNG, WebP, GIF, JPG, or SVG image');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        loadStudioImageSrc(reader.result, null);
        sfx.place();
      }
    };
    reader.readAsDataURL(file);
  }

  function renderStudioPreviewLoop(now) {
    if (!studio.open || !studio.draft) return;
    if (document.hidden) {
      studio.lastRaf = 0;
      studio.rafId = requestAnimationFrame(renderStudioPreviewLoop);
      return;
    }

    // Throttle studio preview to ~30fps when animating, and skip redraws when paused & unchanged
    const isAnimating = studio.playing || studio.actionTimer > 0;
    if (!studio.dirty && !isAnimating) {
      studio.lastRaf = now;
      studio.rafId = requestAnimationFrame(renderStudioPreviewLoop);
      return;
    }
    if (!studio.dirty && studio.lastDrawTime && now - studio.lastDrawTime < 33) {
      studio.rafId = requestAnimationFrame(renderStudioPreviewLoop);
      return;
    }
    studio.dirty = false;
    studio.lastDrawTime = now;

    const dt = studio.lastRaf ? Math.min(0.05, (now - studio.lastRaf) / 1000) : 1 / 30;
    studio.lastRaf = now;

    if (studio.playing) {
      studio.simTime += dt;
    }
    if (studio.actionTimer > 0) {
      studio.actionTimer = Math.max(0, studio.actionTimer - dt);
    }

    // 1. Render Live Animation Preview Canvas
    const pCanvas = dom.studioPreviewCanvas;
    const pctx = pCanvas.getContext('2d');
    const pw = pCanvas.width;
    const ph = pCanvas.height;
    const theme = THEMES[ed.course.theme] || THEMES.morning;

    // Sky gradient
    const sky = pctx.createLinearGradient(0, 0, 0, ph);
    sky.addColorStop(0, theme.skyTop);
    sky.addColorStop(0.65, theme.skyMid);
    sky.addColorStop(1, theme.skyBot);
    pctx.fillStyle = sky;
    pctx.fillRect(0, 0, pw, ph);

    // Cozy ground strip
    const groundY = ph - 34;
    pctx.fillStyle = theme.dirt;
    pctx.fillRect(0, groundY + 8, pw, 30);
    pctx.fillStyle = theme.grassTop;
    pctx.fillRect(0, groundY, pw, 12);

    const d = studio.draft;
    const sp = d.sprite;
    const cfg = d.config;
    const maxPreviewH = ph - 58;
    const maxPreviewW = pw - 48;
    const scaleFit = Math.min(1.35, maxPreviewW / Math.max(16, sp.drawW), maxPreviewH / Math.max(16, sp.drawH));
    const rw = Math.round(sp.drawW * scaleFit);
    const rh = Math.round(sp.drawH * scaleFit);

    let ox = (pw - rw) / 2;
    let oy = d.kind === 'collectible' || d.kind === 'platform' ? (groundY - rh) / 2 : groundY - rh;
    let sqX = 1;
    let sqY = 1;
    let useAction = studio.actionTimer > 0;
    let actionProgress = useAction ? 1 - studio.actionTimer / 0.6 : null;

    if (d.kind === 'collectible') {
      oy += Math.sin(studio.simTime * (Number(cfg.bobSpeed) || 3.4)) * (Number(cfg.bobAmp) || 0);
      if (cfg.glow) {
        engine.drawGlow(pctx, ox + rw / 2, oy + rh / 2, Math.max(rw, rh) * 0.85, cfg.glowColor || '#ffe270', 0.55);
      }
    } else if (d.kind === 'bouncer' && studio.actionTimer > 0) {
      const b = Math.sin((studio.actionTimer / 0.6) * Math.PI);
      sqX = 1 + b * 0.25;
      sqY = 1 - b * 0.22;
    } else if (d.kind === 'enemy') {
      if (cfg.movement === 'hover') {
        oy = groundY - rh - 24 + Math.sin(studio.simTime * 3.2) * 14;
      } else if (cfg.movement === 'hop' && studio.actionTimer > 0) {
        oy -= Math.sin((studio.actionTimer / 0.6) * Math.PI) * 34;
      }
    } else if (d.kind === 'decoration' && cfg.glow) {
      engine.drawGlow(pctx, ox + rw / 2, oy + rh * 0.45, Math.max(rw, rh), cfg.glowColor || '#ffd873', 0.48);
    }

    // Ground shadow & subtle movement-direction arrow
    if (d.kind !== 'collectible' && d.kind !== 'platform') {
      pctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      pctx.beginPath();
      pctx.ellipse(pw / 2, groundY + 2, rw * 0.36, 5, 0, 0, Math.PI * 2);
      pctx.fill();
    }

    // Direction indicator arrow on ground so Sprite Art Faces calibration is crystal clear
    pctx.save();
    pctx.strokeStyle = 'rgba(168, 240, 166, 0.65)';
    pctx.fillStyle = 'rgba(168, 240, 166, 0.65)';
    pctx.lineWidth = 2;
    const ay = groundY + 18;
    const dir = studio.facing >= 0 ? 1 : -1;
    pctx.beginPath();
    pctx.moveTo(pw / 2 - 22 * dir, ay);
    pctx.lineTo(pw / 2 + 20 * dir, ay);
    pctx.stroke();
    pctx.beginPath();
    pctx.moveTo(pw / 2 + 24 * dir, ay);
    pctx.lineTo(pw / 2 + 15 * dir, ay - 5);
    pctx.lineTo(pw / 2 + 15 * dir, ay + 5);
    pctx.closePath();
    pctx.fill();
    pctx.restore();

    drawCustomSprite(pctx, d, {
      x: ox,
      y: oy,
      w: rw,
      h: rh,
      facing: studio.facing,
      squashX: sqX,
      squashY: sqY,
      anchor: d.kind === 'collectible' || d.kind === 'platform' ? 'center' : 'bottom',
      useAction,
      actionProgress,
      time: studio.simTime,
    });

    // Frame readout pill & Spritesheet Grid Slicer Canvas (only mutate DOM / redraw slicer on actual change!)
    if (sp.src && sp.mode === 'spritesheet') {
      const fr = computeCustomSpriteFrame(sp, studio.simTime, useAction, actionProgress);
      const pillText = `Row ${fr.row} • Frame ${fr.col + 1}/${fr.cols} • ${sp.fps} fps`;
      if (studio.lastPillText !== pillText) {
        studio.lastPillText = pillText;
        dom.studioFramePill.textContent = pillText;
      }
      const slicerKey = `${sp.src.length}:${sp.src.slice(-24)}|${sp.cols}|${sp.rows}|${fr.row}|${fr.col}`;
      if (studio.lastSlicerKey !== slicerKey) {
        studio.lastSlicerKey = slicerKey;
        renderSlicerCanvas(sp, fr);
      }
    } else if (sp.src) {
      const pillText = `Single Image • ${sp.drawW}×${sp.drawH}px`;
      if (studio.lastPillText !== pillText) {
        studio.lastPillText = pillText;
        dom.studioFramePill.textContent = pillText;
      }
    } else {
      const pillText = `Icon Fallback • ${sp.drawW}×${sp.drawH}px`;
      if (studio.lastPillText !== pillText) {
        studio.lastPillText = pillText;
        dom.studioFramePill.textContent = pillText;
      }
    }

    studio.rafId = requestAnimationFrame(renderStudioPreviewLoop);
  }

  function renderSlicerCanvas(sp, activeFrame) {
    const sc = dom.studioSlicerCanvas;
    const sctx = sc.getContext('2d');
    sctx.clearRect(0, 0, sc.width, sc.height);

    const entry = getCustomImage(sp.src);
    if (!entry || !entry.loaded || entry.img.naturalWidth <= 0) return;

    const imgW = entry.img.naturalWidth;
    const imgH = entry.img.naturalHeight;
    const scale = Math.min((sc.width - 8) / imgW, (sc.height - 8) / imgH);
    const dw = imgW * scale;
    const dh = imgH * scale;
    const ox = (sc.width - dw) / 2;
    const oy = (sc.height - dh) / 2;

    sctx.drawImage(entry.img, ox, oy, dw, dh);

    const cols = Math.max(1, Number(sp.cols) || 1);
    const rows = Math.max(1, Number(sp.rows) || 1);
    const cw = dw / cols;
    const ch = dh / rows;

    // Highlight idle & action rows
    const idleR = Math.max(0, Math.min(rows - 1, Number(sp.idleRow) || 0));
    const actR = Math.max(0, Math.min(rows - 1, Number(sp.actionRow) || 0));
    sctx.fillStyle = 'rgba(242, 166, 73, 0.14)';
    sctx.fillRect(ox, oy + idleR * ch, dw, ch);
    if (actR !== idleR) {
      sctx.fillStyle = 'rgba(107, 212, 105, 0.16)';
      sctx.fillRect(ox, oy + actR * ch, dw, ch);
    }

    // Grid lines
    sctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    sctx.lineWidth = 1;
    sctx.beginPath();
    for (let c = 0; c <= cols; c++) {
      const gx = ox + c * cw;
      sctx.moveTo(gx, oy);
      sctx.lineTo(gx, oy + dh);
    }
    for (let r = 0; r <= rows; r++) {
      const gy = oy + r * ch;
      sctx.moveTo(ox, gy);
      sctx.lineTo(ox + dw, gy);
    }
    sctx.stroke();

    // Active playing cell highlight
    if (activeFrame) {
      sctx.strokeStyle = '#ffdf6b';
      sctx.lineWidth = 2.5;
      sctx.strokeRect(ox + activeFrame.col * cw + 1, oy + activeFrame.row * ch + 1, cw - 2, ch - 2);
    }
  }

  function syncStudioFacingIndicators() {
    const movingRight = studio.facing >= 0;
    dom.studioAnimFlip.innerHTML = movingRight ? '&#8644; Moving &rarr;' : '&#8644; Moving &larr;';
    if (dom.studioDirPill) {
      dom.studioDirPill.innerHTML = movingRight ? 'Preview: Moving &rarr;' : 'Preview: Moving &larr;';
    }
  }

  function openStudioForBuiltin(toolId) {
    const bMeta = BUILTIN_EDITABLE[toolId];
    if (!bMeta) return;
    const existing = ed.course.builtinOverrides && ed.course.builtinOverrides[bMeta.overrideKey];
    const baseMeta = CUSTOM_TYPE_META[bMeta.kind] || CUSTOM_TYPE_META.decoration;
    const draft = existing
      ? cloneData(existing)
      : {
          id: `builtin_${bMeta.overrideKey}`,
          name: bMeta.name,
          kind: bMeta.kind,
          sprite: {
            src: bMeta.defaultSrc || '',
            mode: bMeta.defaultMode || 'single',
            cols: bMeta.defaultCols || 8,
            rows: 1,
            fps: bMeta.defaultFps || 10,
            loopMode: 'loop',
            idleRow: 0,
            actionRow: 0,
            frameCount: 0,
            defaultFacing: 1,
            drawW: bMeta.drawW,
            drawH: bMeta.drawH,
            tint: bMeta.tint,
            icon: bMeta.icon,
          },
          config: { ...cloneData(baseMeta.defaults), ...cloneData(bMeta.defaults) },
        };
    openStudio(draft, { builtinKey: bMeta.overrideKey, builtinToolId: toolId, hasExistingOverride: !!existing });
  }

  function openStudio(existingType = null, opts = {}) {
    studio.builtinKey = opts.builtinKey || null;
    studio.builtinToolId = opts.builtinToolId || null;
    studio.editingId = !studio.builtinKey && existingType ? existingType.id : null;
    studio.draft = existingType ? cloneData(existingType) : createDefaultDraft('enemy');
    studio.open = true;
    studio.playing = true;
    studio.facing = 1;
    studio.actionTimer = 0;
    studio.simTime = 0;
    studio.lastRaf = 0;
    studio.aspectRatio = (studio.draft.sprite.drawW || 56) / Math.max(1, studio.draft.sprite.drawH || 56);
    studio.rawSrc = studio.draft.sprite.src || '';
    studio.rawImg = null;
    studio.cleanup = {
      bgRemove: false,
      autoTrim: false,
      bgMode: 'flood',
      bgColor: '#f8f6ef',
      bgTol: 34,
      bgSoft: 12,
    };
    if (studio.rawSrc) {
      const entry = getCustomImage(studio.rawSrc);
      if (entry) {
        const bindRaw = () => {
          if (studio.open && studio.rawSrc === studio.draft.sprite.src) {
            studio.rawImg = entry.img;
            const bgInfo = analyzeImageBackground(entry.img);
            studio.cleanup.bgColor = bgInfo.hex;
            syncCleanupUI();
          }
        };
        if (entry.loaded) bindRaw();
        else entry.img.addEventListener('load', bindRaw, { once: true });
      }
    }

    if (studio.builtinKey) {
      dom.studioTitle.textContent = `Edit Default "${studio.draft.name}"`;
      dom.studioDelete.innerHTML = '&#8634; Reset to Default';
      dom.studioDelete.classList.toggle('hidden', !opts.hasExistingOverride);
      dom.studioSave.innerHTML = '&#10004; Save Default Object';
    } else {
      dom.studioTitle.textContent = existingType ? `Edit "${existingType.name}"` : 'Create Custom Object';
      dom.studioDelete.innerHTML = '&#128465; Delete Object Type';
      dom.studioDelete.classList.toggle('hidden', !existingType);
      dom.studioSave.innerHTML = '&#10004; Save &amp; Use Object';
    }
    dom.studioAnimPlay.innerHTML = '&#9208; Pause';
    syncStudioFacingIndicators();
    dom.studioName.value = studio.draft.name || '';
    dom.studioIcon.value = studio.draft.sprite.icon || '';
    dom.studioTint.value = studio.draft.sprite.tint || '#f2a649';

    buildStudioTypeGrid();
    const meta = CUSTOM_TYPE_META[studio.draft.kind] || CUSTOM_TYPE_META.enemy;
    dom.studioTypeDesc.textContent = studio.builtinKey
      ? `Built-in ${meta.label} — upload a custom image/spritesheet or tweak its default settings. Applies to all placed instances!`
      : meta.desc;
    dom.studioConfigHeading.textContent = `${meta.label} Configuration`;
    renderStudioTypeConfig();
    syncCleanupUI();
    syncStudioSpriteUI();

    dom.studioModal.classList.remove('hidden');
    studio.dirty = true;
    studio.lastDrawTime = 0;
    studio.lastPillText = '';
    studio.lastSlicerKey = '';
    if (engine.setEditorPaused) engine.setEditorPaused(true);
    cancelAnimationFrame(studio.rafId);
    studio.rafId = requestAnimationFrame(renderStudioPreviewLoop);
    sfx.uiClick();
  }

  function closeStudio() {
    studio.open = false;
    cancelAnimationFrame(studio.rafId);
    dom.studioModal.classList.add('hidden');
    if (engine.setEditorPaused) engine.setEditorPaused(false);
    invalidateEditorPreview();
  }

  if (dom.studioModal) {
    const markStudioDirty = () => {
      studio.dirty = true;
      studio.lastSlicerKey = '';
    };
    dom.studioModal.addEventListener('input', markStudioDirty);
    dom.studioModal.addEventListener('change', markStudioDirty);
    dom.studioModal.addEventListener('click', markStudioDirty);
  }

  function saveStudioDraft() {
    if (!studio.draft) return;
    studio.draft.name = dom.studioName.value.trim() || `Custom ${(CUSTOM_TYPE_META[studio.draft.kind] || CUSTOM_TYPE_META.enemy).label}`;

    pushUndo();
    if (studio.builtinKey) {
      if (!ed.course.builtinOverrides) ed.course.builtinOverrides = {};
      ed.course.builtinOverrides[studio.builtinKey] = cloneData(studio.draft);
      const savedBuiltins = loadBuiltinOverrides();
      savedBuiltins[studio.builtinKey] = cloneData(studio.draft);
      saveBuiltinOverrides(savedBuiltins);

      const toolToSelect = studio.builtinToolId;
      const savedName = studio.draft.name;
      closeStudio();
      buildPalette();
      if (toolToSelect) selectTool(toolToSelect);
      sfx.checkpoint();
      showToast(`Updated default "${savedName}"!`);
      return;
    }

    const types = ed.course.customTypes;
    const idx = types.findIndex((t) => t.id === studio.draft.id);
    if (idx >= 0) {
      types[idx] = cloneData(studio.draft);
    } else {
      types.push(cloneData(studio.draft));
    }
    upsertLibraryType(studio.draft);

    const savedId = studio.draft.id;
    const savedName = studio.draft.name;
    closeStudio();
    buildPalette();
    selectTool(`custom:${savedId}`);
    if (ed.selected && ed.selected.category === 'custom') renderInspector();
    sfx.checkpoint();
    showToast(`Saved "${savedName}" — click canvas to place!`);
  }

  function deleteStudioType() {
    if (studio.builtinKey) {
      pushUndo();
      const key = studio.builtinKey;
      if (ed.course.builtinOverrides) delete ed.course.builtinOverrides[key];
      const savedBuiltins = loadBuiltinOverrides();
      delete savedBuiltins[key];
      saveBuiltinOverrides(savedBuiltins);
      closeStudio();
      buildPalette();
      sfx.erase();
      showToast('Restored built-in default art & settings');
      return;
    }
    if (!studio.editingId) return;
    pushUndo();
    const delId = studio.editingId;
    ed.course.customTypes = ed.course.customTypes.filter((t) => t.id !== delId);
    ed.course.customObjects = ed.course.customObjects.filter((o) => o.typeId !== delId);
    removeLibraryType(delId);
    if (ed.tool === `custom:${delId}`) selectTool('ground');
    clearSelection();
    closeStudio();
    buildPalette();
    sfx.erase();
    showToast('Deleted custom object type');
  }

  // Wire Object Studio controls
  dom.btnNewObject.addEventListener('click', () => openStudio(null));
  dom.studioClose.addEventListener('click', closeStudio);
  dom.studioCancel.addEventListener('click', closeStudio);
  dom.studioSave.addEventListener('click', saveStudioDraft);
  dom.studioDelete.addEventListener('click', deleteStudioType);

  dom.studioModal.addEventListener('click', (e) => {
    if (e.target === dom.studioModal) closeStudio();
  });

  dom.studioAnimPlay.addEventListener('click', () => {
    studio.playing = !studio.playing;
    dom.studioAnimPlay.innerHTML = studio.playing ? '&#9208; Pause' : '&#9654; Play';
  });

  dom.studioAnimAction.addEventListener('click', () => {
    studio.actionTimer = 0.6;
    sfx.uiClick();
  });

  dom.studioAnimFlip.addEventListener('click', () => {
    studio.facing *= -1;
    syncStudioFacingIndicators();
    sfx.uiClick();
  });

  dom.studioDropzone.addEventListener('click', () => dom.studioFileInput.click());
  dom.studioDropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      dom.studioFileInput.click();
    }
  });
  dom.studioFileInput.addEventListener('change', () => {
    const file = dom.studioFileInput.files && dom.studioFileInput.files[0];
    if (file) handleStudioFile(file);
    dom.studioFileInput.value = '';
  });
  dom.studioDropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dom.studioDropzone.classList.add('dragover');
  });
  dom.studioDropzone.addEventListener('dragleave', () => {
    dom.studioDropzone.classList.remove('dragover');
  });
  dom.studioDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dom.studioDropzone.classList.remove('dragover');
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) handleStudioFile(file);
  });

  dom.studioSampleCamper.addEventListener('click', () => {
    loadStudioImageSrc('./assets/camper-sheet.png', {
      mode: 'spritesheet',
      cols: 8,
      rows: 2,
      fps: 10,
      loopMode: 'loop',
      idleRow: 0,
      actionRow: 1,
      frameCount: 0,
      defaultFacing: 1,
      drawW: 72,
      drawH: 93,
    });
    sfx.place();
  });

  dom.studioSampleThrow.addEventListener('click', () => {
    loadStudioImageSrc('./assets/camper-throw.png', {
      mode: 'spritesheet',
      cols: 8,
      rows: 1,
      fps: 12,
      loopMode: 'loop',
      idleRow: 0,
      actionRow: 0,
      frameCount: 0,
      defaultFacing: 1,
      drawW: 91,
      drawH: 101,
    });
    sfx.place();
  });

  dom.studioClearImg.addEventListener('click', () => {
    if (!studio.draft) return;
    studio.rawSrc = '';
    studio.rawImg = null;
    studio.cleanup.bgRemove = false;
    studio.cleanup.autoTrim = false;
    studio.draft.sprite.src = '';
    studio.draft.sprite.mode = 'single';
    syncCleanupUI();
    syncStudioSpriteUI();
    sfx.erase();
  });

  // Background & Frame Cleanup controls
  dom.studioBgRemove.addEventListener('change', () => {
    studio.cleanup.bgRemove = dom.studioBgRemove.checked;
    syncCleanupUI();
    reprocessStudioImage();
    sfx.uiClick();
  });

  dom.studioAutoTrim.addEventListener('change', () => {
    studio.cleanup.autoTrim = dom.studioAutoTrim.checked;
    syncCleanupUI();
    reprocessStudioImage();
    sfx.uiClick();
  });

  dom.studioBgMode.addEventListener('change', () => {
    studio.cleanup.bgMode = dom.studioBgMode.value;
    reprocessStudioImage();
  });

  dom.studioBgColor.addEventListener('input', () => {
    studio.cleanup.bgColor = dom.studioBgColor.value;
    scheduleReprocess();
  });

  dom.studioBgResample.addEventListener('click', () => {
    if (!studio.rawImg) return;
    const bgInfo = analyzeImageBackground(studio.rawImg);
    studio.cleanup.bgColor = bgInfo.hex;
    syncCleanupUI();
    reprocessStudioImage();
    sfx.uiClick();
  });

  dom.studioBgTol.addEventListener('input', () => {
    studio.cleanup.bgTol = Number(dom.studioBgTol.value) || 34;
    dom.studioBgTolVal.textContent = String(studio.cleanup.bgTol);
    scheduleReprocess();
  });

  dom.studioBgSoft.addEventListener('input', () => {
    studio.cleanup.bgSoft = Number(dom.studioBgSoft.value) || 0;
    dom.studioBgSoftVal.textContent = String(studio.cleanup.bgSoft);
    scheduleReprocess();
  });

  dom.studioAutoDetectBtn.addEventListener('click', () => {
    if (!studio.rawImg) return;
    reprocessStudioImage({ autoDetectGrid: true });
    sfx.place();
    showToast(`Detected ${studio.draft.sprite.cols}×${studio.draft.sprite.rows} grid!`);
  });

  dom.studioModeSingle.addEventListener('click', () => {
    if (!studio.draft) return;
    studio.draft.sprite.mode = 'single';
    if (studio.cleanup.autoTrim && studio.rawImg) reprocessStudioImage();
    else {
      applyAspectFromLoadedImage(false);
      syncStudioSpriteUI();
    }
  });

  dom.studioModeSheet.addEventListener('click', () => {
    if (!studio.draft) return;
    studio.draft.sprite.mode = 'spritesheet';
    if (studio.cleanup.autoTrim && studio.rawImg) reprocessStudioImage();
    else {
      applyAspectFromLoadedImage(false);
      syncStudioSpriteUI();
    }
  });

  dom.studioName.addEventListener('input', () => {
    if (studio.draft) studio.draft.name = dom.studioName.value;
  });
  dom.studioIcon.addEventListener('input', () => {
    if (studio.draft) studio.draft.sprite.icon = dom.studioIcon.value;
  });
  dom.studioTint.addEventListener('input', () => {
    if (studio.draft) studio.draft.sprite.tint = dom.studioTint.value;
  });

  dom.studioDrawW.addEventListener('input', () => {
    if (!studio.draft) return;
    const w = Math.max(16, Math.min(320, Number(dom.studioDrawW.value) || 48));
    studio.draft.sprite.drawW = w;
    if (dom.studioLockAspect.checked && studio.aspectRatio > 0) {
      const h = Math.max(16, Math.min(320, Math.round(w / studio.aspectRatio)));
      studio.draft.sprite.drawH = h;
      dom.studioDrawH.value = String(h);
    }
  });

  dom.studioDrawH.addEventListener('input', () => {
    if (!studio.draft) return;
    const h = Math.max(16, Math.min(320, Number(dom.studioDrawH.value) || 48));
    studio.draft.sprite.drawH = h;
    if (dom.studioLockAspect.checked && studio.aspectRatio > 0) {
      const w = Math.max(16, Math.min(320, Math.round(h * studio.aspectRatio)));
      studio.draft.sprite.drawW = w;
      dom.studioDrawW.value = String(w);
    }
  });

  dom.studioFacing.addEventListener('change', () => {
    if (studio.draft) studio.draft.sprite.defaultFacing = Number(dom.studioFacing.value) === -1 ? -1 : 1;
  });

  const onGridDimChange = () => {
    if (!studio.draft) return;
    studio.draft.sprite.cols = Math.max(1, Math.min(32, parseInt(dom.studioCols.value, 10) || 1));
    studio.draft.sprite.rows = Math.max(1, Math.min(16, parseInt(dom.studioRows.value, 10) || 1));
    if (studio.draft.sprite.idleRow >= studio.draft.sprite.rows) studio.draft.sprite.idleRow = 0;
    if (studio.draft.sprite.actionRow >= studio.draft.sprite.rows) studio.draft.sprite.actionRow = 0;
    if (studio.cleanup.autoTrim && studio.rawImg) reprocessStudioImage();
    else {
      applyAspectFromLoadedImage(false);
      syncStudioSpriteUI();
    }
  };
  dom.studioCols.addEventListener('change', onGridDimChange);
  dom.studioRows.addEventListener('change', onGridDimChange);

  for (const btn of document.querySelectorAll('.studio-grid-preset')) {
    btn.addEventListener('click', () => {
      if (!studio.draft) return;
      const cols = parseInt(btn.dataset.cols, 10) || 4;
      const rows = parseInt(btn.dataset.rows, 10) || 1;
      studio.draft.sprite.cols = cols;
      studio.draft.sprite.rows = rows;
      studio.draft.sprite.idleRow = 0;
      studio.draft.sprite.actionRow = rows > 1 ? 1 : 0;
      if (studio.cleanup.autoTrim && studio.rawImg) reprocessStudioImage();
      else {
        applyAspectFromLoadedImage(false);
        syncStudioSpriteUI();
      }
      sfx.uiClick();
    });
  }

  dom.studioFps.addEventListener('input', () => {
    if (!studio.draft) return;
    const fps = Math.max(1, Math.min(24, Number(dom.studioFps.value) || 10));
    studio.draft.sprite.fps = fps;
    dom.studioFpsVal.textContent = String(fps);
  });

  dom.studioLoopMode.addEventListener('change', () => {
    if (studio.draft) studio.draft.sprite.loopMode = dom.studioLoopMode.value;
  });
  dom.studioIdleRow.addEventListener('input', () => {
    if (studio.draft) studio.draft.sprite.idleRow = Math.max(0, parseInt(dom.studioIdleRow.value, 10) || 0);
  });
  dom.studioActionRow.addEventListener('input', () => {
    if (studio.draft) studio.draft.sprite.actionRow = Math.max(0, parseInt(dom.studioActionRow.value, 10) || 0);
  });
  dom.studioFrameCount.addEventListener('input', () => {
    if (studio.draft) studio.draft.sprite.frameCount = Math.max(0, parseInt(dom.studioFrameCount.value, 10) || 0);
  });

  // Inspector buttons
  dom.inspDuplicate.addEventListener('click', duplicateSelected);
  dom.inspDelete.addEventListener('click', deleteSelected);
  dom.inspClose.addEventListener('click', clearSelection);

  // =========================================================================
  // Mode Switching: Editor <-> Playtest <-> Normal Game
  // =========================================================================
  function syncAuthorUI() {
    if (!ed.authorMode) return;
    if (ed.editingCampaignIndex >= 0 && ed.editingCampaignIndex < LEVELS.length) {
      dom.authorSlotLabel.textContent = `Editing Trail ${ed.editingCampaignIndex + 1} / ${LEVELS.length}`;
      dom.authorSaveGame.innerHTML = `&#128190; Save Trail ${ed.editingCampaignIndex + 1} &amp; Defaults`;
    } else {
      dom.authorSlotLabel.textContent = 'New Trail (not in campaign yet)';
      dom.authorSaveGame.innerHTML = '&#128190; Save to Game';
    }
    if (dom.subtitleInput) {
      dom.subtitleInput.value = ed.course.subtitle || '';
    }
  }

  function syncMetaInputs() {
    dom.nameInput.value = ed.course.name || 'My Woodland Trail';
    dom.themeSelect.value = ed.course.theme || 'morning';
    dom.widthSelect.value = String(ed.course.width || 3200);
    setCamX(ed.camX);
    syncAuthorUI();
  }

  function enterEditor(customDef = null, opts = {}) {
    if (customDef) {
      ed.course = ensureCourseCustomArrays(cloneData(customDef));
      ed.undoStack = [];
      ed.redoStack = [];
      ed.camX = 0;
      ed.editingCampaignIndex = typeof opts.campaignIndex === 'number' ? opts.campaignIndex : -1;
    } else {
      ensureCourseCustomArrays(ed.course);
    }
    ed.active = true;
    clearSelection();
    dom.chrome.classList.remove('hidden');
    dom.scrubber.classList.remove('hidden');
    dom.btnBackToEditor.classList.add('hidden');
    dom.btnToggle.classList.add('active');
    dom.btnToggle.innerHTML = '<img class="ui-icon" src="./assets/ui/icon-play.png" alt="" aria-hidden="true" /> Play Campaign';
    dom.bottomHint.innerHTML =
      '<span>Maker Tip: <strong>+ New Object</strong> to add custom spritesheets &bull; <strong>Select (V)</strong> to move &amp; configure placed objects &bull; <strong>Right-click</strong> erase &bull; <strong>Tab</strong> playtest</span>';
    updateCanvasCursor();
    syncMetaInputs();
    buildPalette();
    invalidateEditorPreview();
    engine.enterEditor(renderEditor);
  }

  function exitEditorToCampaign() {
    ed.active = false;
    clearSelection();
    closeStudio();
    dom.chrome.classList.add('hidden');
    dom.scrubber.classList.add('hidden');
    dom.btnBackToEditor.classList.add('hidden');
    dom.btnToggle.classList.remove('active');
    dom.btnToggle.innerHTML = '<img class="ui-icon" src="./assets/ui/icon-pencil.png" alt="" aria-hidden="true" /> Level Maker';
    dom.bottomHint.innerHTML =
      '<span>Tip: Press <strong>F</strong> or <strong>Shift</strong> to throw carrots at hedgehogs &bull; Collect woodland hearts &amp; light lanterns to restore health &bull; Bounce on red mushrooms</span>';
    canvas.classList.remove('editor-cursor', 'editor-select-cursor', 'editor-grab-cursor');
    engine.exitEditor();
  }

  function preparePlayableCourse(course) {
    const copy = cloneData(course);
    // Keep only customTypes actually used on the level (keeps save/share lean)
    const usedIds = new Set((copy.customObjects || []).map((o) => o.typeId));
    copy.customTypes = (copy.customTypes || []).filter((t) => usedIds.has(t.id));
    return copy;
  }

  function startPlaytest() {
    ed.active = false;
    clearSelection();
    closeStudio();
    dom.chrome.classList.add('hidden');
    dom.scrubber.classList.add('hidden');
    dom.btnBackToEditor.classList.remove('hidden');
    canvas.classList.remove('editor-cursor', 'editor-select-cursor', 'editor-grab-cursor');
    engine.playCustomLevel(cloneData(ed.course), {
      isPlaytesting: true,
      onExitPlaytest: () => {
        enterEditor();
      },
    });
  }

  // =========================================================================
  // Coursebot (LocalStorage Save/Load + Export/Import JSON + Templates + Shareable URL)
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
      return true;
    } catch {
      showToast('Browser storage full — try Export JSON instead!');
      return false;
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
    const lean = preparePlayableCourse(def);
    const hash = encodeShareHash(lean);
    if (hash.length > 28000) {
      showToast('Trail has large custom images — use Courses → Export JSON to share!');
      return;
    }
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

  function exportCourseJson() {
    const payload = preparePlayableCourse(ed.course);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (payload.name || 'custom-trail').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.href = url;
    a.download = `${slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported trail JSON!');
  }

  // =========================================================================
  // Local Author Mode: Save Spritesheets to assets/ & Campaign to campaign.json
  // =========================================================================
  function stripLevelForCampaign(course) {
    const copy = cloneData(course);
    // Keep global builtinOverrides & customTypes at the campaign root instead of duplicating per level
    delete copy.builtinOverrides;
    delete copy.customTypes;
    return copy;
  }

  async function externalizeSpriteAssets(builtinOverrides, customTypes) {
    let savedAssets = 0;
    const uploadIfDataUrl = async (spriteObj, suggestedName) => {
      if (!spriteObj || typeof spriteObj.src !== 'string' || !spriteObj.src.startsWith('data:image/')) {
        return;
      }
      const res = await fetch('/api/save-asset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: suggestedName, dataUrl: spriteObj.src }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Failed to save asset');
      }
      spriteObj.src = json.path;
      savedAssets += 1;
    };

    for (const [key, ov] of Object.entries(builtinOverrides || {})) {
      if (ov && ov.sprite) {
        await uploadIfDataUrl(ov.sprite, `default-${key}`);
      }
    }
    for (const ct of customTypes || []) {
      if (ct && ct.sprite) {
        await uploadIfDataUrl(ct.sprite, ct.name || ct.id);
      }
    }
    return savedAssets;
  }

  async function saveCampaignToDisk({ includeCurrentCourse = false, appendAsNew = false } = {}) {
    if (!ed.authorMode) return;
    try {
      const builtinOverrides = cloneData(ed.course.builtinOverrides || {});
      const customTypes = cloneData(ed.course.customTypes || []);
      const savedAssets = await externalizeSpriteAssets(builtinOverrides, customTypes);

      // Update editor + localStorage copies with the clean ./assets/... paths
      ed.course.builtinOverrides = cloneData(builtinOverrides);
      ed.course.customTypes = cloneData(customTypes);
      saveBuiltinOverrides(builtinOverrides);
      saveLibraryTypes(customTypes);

      const nextLevels = LEVELS.map((l) => stripLevelForCampaign(l));
      if (appendAsNew) {
        nextLevels.push(stripLevelForCampaign(ed.course));
        ed.editingCampaignIndex = nextLevels.length - 1;
      } else if (includeCurrentCourse) {
        if (ed.editingCampaignIndex >= 0 && ed.editingCampaignIndex < nextLevels.length) {
          nextLevels[ed.editingCampaignIndex] = stripLevelForCampaign(ed.course);
        } else {
          nextLevels.push(stripLevelForCampaign(ed.course));
          ed.editingCampaignIndex = nextLevels.length - 1;
        }
      }

      const payload = {
        version: 1,
        builtinOverrides,
        customTypes,
        levels: nextLevels,
      };

      const res = await fetch('/api/save-campaign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Failed to save campaign.json');
      }

      engine.applyCampaignData(payload);
      buildPalette();
      syncAuthorUI();
      if (!dom.coursesModal.classList.contains('hidden')) renderCoursesModal();
      sfx.checkpoint();
      const assetNote = savedAssets ? ` & ${savedAssets} PNG${savedAssets > 1 ? 's' : ''}` : '';
      showToast(`Saved ${nextLevels.length} campaign trails${assetNote} to game defaults!`);
    } catch (err) {
      showToast(`Author save failed: ${err.message}`);
    }
  }

  function renderAuthorCampaignList() {
    if (!ed.authorMode || !dom.cbCampaignList) return;
    dom.cbCampaignList.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const row = document.createElement('div');
      row.className = 'course-row' + (idx === ed.editingCampaignIndex ? ' is-active-campaign' : '');
      const customCount = (lvl.customObjects || []).length;
      row.innerHTML = `
        <div class="course-row-info">
          <span class="course-row-name">Trail ${idx + 1}: ${escapeHtml(lvl.name || 'Untitled Trail')}</span>
          <span class="course-row-meta">${escapeHtml(lvl.subtitle || '')} &bull; ${lvl.theme || 'morning'} &bull; ${lvl.width || 3200}px${customCount ? ` &bull; ${customCount} custom` : ''}</span>
        </div>
        <div class="course-row-btns">
          <button class="ed-btn ed-btn-sm" data-act="edit">Edit</button>
          <button class="ed-btn ed-btn-sm" data-act="up" title="Move earlier" ${idx === 0 ? 'disabled' : ''}>&uarr;</button>
          <button class="ed-btn ed-btn-sm" data-act="down" title="Move later" ${idx === LEVELS.length - 1 ? 'disabled' : ''}>&darr;</button>
          <button class="ed-btn ed-btn-sm" data-act="dup" title="Duplicate trail">&#10064;</button>
          <button class="ed-btn ed-btn-sm ed-btn-danger" data-act="del" title="Remove from campaign" ${LEVELS.length <= 1 ? 'disabled' : ''}>&times;</button>
        </div>
      `;
      row.querySelector('[data-act="edit"]').onclick = () => {
        dom.coursesModal.classList.add('hidden');
        enterEditor(lvl, { campaignIndex: idx });
        showToast(`Editing official Trail ${idx + 1}: "${lvl.name}"`);
      };
      row.querySelector('[data-act="up"]').onclick = () => {
        if (idx <= 0) return;
        const [moved] = LEVELS.splice(idx, 1);
        LEVELS.splice(idx - 1, 0, moved);
        if (ed.editingCampaignIndex === idx) ed.editingCampaignIndex = idx - 1;
        else if (ed.editingCampaignIndex === idx - 1) ed.editingCampaignIndex = idx;
        syncAuthorUI();
        renderCoursesModal();
        sfx.uiClick();
      };
      row.querySelector('[data-act="down"]').onclick = () => {
        if (idx >= LEVELS.length - 1) return;
        const [moved] = LEVELS.splice(idx, 1);
        LEVELS.splice(idx + 1, 0, moved);
        if (ed.editingCampaignIndex === idx) ed.editingCampaignIndex = idx + 1;
        else if (ed.editingCampaignIndex === idx + 1) ed.editingCampaignIndex = idx;
        syncAuthorUI();
        renderCoursesModal();
        sfx.uiClick();
      };
      row.querySelector('[data-act="dup"]').onclick = () => {
        const copy = cloneData(lvl);
        copy.name = `${lvl.name || 'Trail'} (Copy)`;
        LEVELS.splice(idx + 1, 0, copy);
        if (ed.editingCampaignIndex > idx) ed.editingCampaignIndex += 1;
        syncAuthorUI();
        renderCoursesModal();
        sfx.place();
        showToast(`Duplicated as Trail ${idx + 2} (click Save to Disk to persist)`);
      };
      row.querySelector('[data-act="del"]').onclick = () => {
        if (LEVELS.length <= 1) return;
        LEVELS.splice(idx, 1);
        if (ed.editingCampaignIndex === idx) ed.editingCampaignIndex = -1;
        else if (ed.editingCampaignIndex > idx) ed.editingCampaignIndex -= 1;
        syncAuthorUI();
        renderCoursesModal();
        sfx.erase();
        showToast('Removed trail from campaign (click Save to Disk to persist)');
      };
      dom.cbCampaignList.appendChild(row);
    });
  }

  function renderCoursesModal() {
    renderAuthorCampaignList();
    const saved = getSavedCourses();
    dom.cbSavedList.innerHTML = '';
    if (!saved.length) {
      dom.cbSavedList.innerHTML = '<div class="course-empty">No saved trails yet. Click "Save Current Trail" above!</div>';
    } else {
      saved.forEach((item, idx) => {
        const customCount = (item.customObjects || []).length;
        const row = document.createElement('div');
        row.className = 'course-row';
        row.innerHTML = `
          <div class="course-row-info">
            <span class="course-row-name">${escapeHtml(item.name || 'Untitled Trail')}</span>
            <span class="course-row-meta">${item.theme || 'morning'} &bull; ${item.width || 3200}px${customCount ? ` &bull; ${customCount} custom` : ''}</span>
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
          ed.course = ensureCourseCustomArrays(cloneData(item));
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
    clearSelection();
    syncMetaInputs();
    buildPalette();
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
    const copy = preparePlayableCourse(ed.course);
    const existingIdx = list.findIndex((it) => it.name === copy.name);
    if (existingIdx >= 0) list[existingIdx] = copy;
    else list.unshift(copy);
    if (writeSavedCourses(list)) {
      renderCoursesModal();
      sfx.checkpoint();
      showToast(`Saved "${copy.name}"!`);
    }
  });

  dom.cbExportJson.addEventListener('click', exportCourseJson);
  dom.cbImportJson.addEventListener('click', () => dom.cbImportFile.click());
  dom.cbImportFile.addEventListener('change', () => {
    const file = dom.cbImportFile.files && dom.cbImportFile.files[0];
    dom.cbImportFile.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !parsed.spawn || !parsed.goal) {
          showToast('Invalid trail JSON file');
          return;
        }
        dom.coursesModal.classList.add('hidden');
        enterEditor(parsed);
        showToast(`Imported "${parsed.name || 'Custom Trail'}"!`);
      } catch {
        showToast('Could not parse JSON file');
      }
    };
    reader.readAsText(file);
  });

  dom.scrollRange.addEventListener('input', () => {
    setCamX(parseInt(dom.scrollRange.value, 10) || 0);
  });
  dom.btnPanLeft.addEventListener('click', () => setCamX(ed.camX - 240));
  dom.btnPanRight.addEventListener('click', () => setCamX(ed.camX + 240));

  // Author Mode controls
  if (dom.subtitleInput) {
    dom.subtitleInput.addEventListener('input', () => {
      ed.course.subtitle = dom.subtitleInput.value.trim();
    });
  }
  if (dom.authorManageCampaign) {
    dom.authorManageCampaign.addEventListener('click', () => {
      renderCoursesModal();
      dom.coursesModal.classList.remove('hidden');
    });
  }
  if (dom.authorAddAsNew) {
    dom.authorAddAsNew.addEventListener('click', () => {
      saveCampaignToDisk({ appendAsNew: true });
    });
  }
  if (dom.authorSaveGame) {
    dom.authorSaveGame.addEventListener('click', () => {
      saveCampaignToDisk({ includeCurrentCourse: true });
    });
  }
  if (dom.cbCampaignNew) {
    dom.cbCampaignNew.addEventListener('click', () => {
      const fresh = createBlankCourse();
      fresh.name = `Trail ${LEVELS.length + 1}`;
      fresh.subtitle = 'New Woodland Trail';
      LEVELS.push(stripLevelForCampaign(fresh));
      const newIdx = LEVELS.length - 1;
      dom.coursesModal.classList.add('hidden');
      enterEditor(fresh, { campaignIndex: newIdx });
      showToast(`Created Trail ${newIdx + 1} — click Save Trail ${newIdx + 1} to write to campaign.json`);
    });
  }
  if (dom.cbCampaignAddCur) {
    dom.cbCampaignAddCur.addEventListener('click', () => {
      saveCampaignToDisk({ appendAsNew: true });
    });
  }
  if (dom.cbCampaignSaveDisk) {
    dom.cbCampaignSaveDisk.addEventListener('click', () => {
      saveCampaignToDisk({ includeCurrentCourse: ed.editingCampaignIndex >= 0 });
    });
  }

  // Sync palette & defaults whenever campaign.json finishes loading
  window.addEventListener('camping:campaign-loaded', () => {
    ensureCourseCustomArrays(ed.course);
    buildPalette();
    syncAuthorUI();
  });

  // Auto-detect local Author Server (hidden automatically on static production hosting)
  if (typeof fetch === 'function') {
    fetch('/api/author-status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res && res.authorMode) {
          ed.authorMode = true;
          dom.authorBar.classList.remove('hidden');
          dom.cbAuthorSection.classList.remove('hidden');
          syncAuthorUI();
        }
      })
      .catch(() => {});
  }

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
      ed.course = ensureCourseCustomArrays(cloneData(def));
      engine.showOverlay({
        badge: 'SHARED CUSTOM TRAIL',
        title: def.name || 'Custom Woodland Trail',
        desc: 'Someone shared this custom Camping Adventure trail with you! Play it right now or open it in the Level Maker to remix.',
        primaryLabel: 'Play Shared Trail',
        onPrimary: () => {
          engine.playCustomLevel(cloneData(def), { isPlaytesting: false });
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
