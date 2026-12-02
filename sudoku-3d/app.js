/**
 * Interface 3D sobre et hors ligne pour Sudoku 3D (Cube 8x8x8 & Cristal 5x5x5).
 * Chiffres vectoriels très arrondis pré-rendus sur canvas hors-écran.
 */
(() => {
  let currentVariant = 'cube8';
  let S = window.SudokuEngines[currentVariant];

  // --- État du jeu ---
  let puzzle = new Uint8Array(S.TOTAL);
  let grid = new Uint8Array(S.TOTAL);
  let solution = new Uint8Array(S.TOTAL);
  let locked = new Uint8Array(S.TOTAL);   // 1 = case initiale ou validée juste
  let wrong = new Uint8Array(S.TOTAL);    // 1 = case marquée fausse par Vérifier
  let conflicts = new Uint8Array(S.TOTAL);
  let selected = -1;

  // --- Vue 3D ---
  let viewMode = 'all'; // 'all' | 'slab' | 'slice'
  let activeZ = 0;
  let rotX = 0.46;
  let rotY = -0.62;
  let targetRotX = rotX;
  let targetRotY = rotY;
  let zoom = 1.0;

  let isDragging = false;
  let dragMoved = false;
  let lastX = 0;
  let lastY = 0;

  // Géométrie 3D dynamique selon la variante
  let CELL_POS = new Float32Array(S.TOTAL * 3);
  let BOX_VERTS = [];
  let BOUND_NORM = 4.72;
  const BOX_EDGES = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  function buildGeometry(variantId) {
    CELL_POS = new Float32Array(S.TOTAL * 3);
    if (variantId === 'crystal5') {
      const step = 1.55;
      const k = Math.SQRT1_2; // 1/sqrt(2) -> angle exact 60° entre X, Y, Z
      const embed = (u, v, w) => [(v + w) * k, (u + w) * k, (u + v) * k];

      for (let i = 0; i < S.TOTAL; i++) {
        const [x, y, z] = S.coords(i);
        const [px, py, pz] = embed((x - 2) * step, (y - 2) * step, (z - 2) * step);
        CELL_POS[i * 3] = px;
        CELL_POS[i * 3 + 1] = py;
        CELL_POS[i * 3 + 2] = pz;
      }
      const b = 2.48 * step;
      BOUND_NORM = b * Math.SQRT2;
      BOX_VERTS = [
        embed(-b, -b, -b), embed(b, -b, -b),
        embed(b, b, -b), embed(-b, b, -b),
        embed(-b, -b, b), embed(b, -b, b),
        embed(b, b, b), embed(-b, b, b),
      ];
    } else {
      for (let i = 0; i < S.TOTAL; i++) {
        const [x, y, z] = S.coords(i);
        CELL_POS[i * 3] = (x - 3.5) + (Math.floor(x / 2) - 1.5) * 0.45;
        CELL_POS[i * 3 + 1] = (y - 3.5) + (Math.floor(y / 2) - 1.5) * 0.45;
        CELL_POS[i * 3 + 2] = (z - 3.5) + (Math.floor(z / 2) - 1.5) * 0.45;
      }
      const b = 4.72;
      BOUND_NORM = b;
      BOX_VERTS = [
        [-b, -b, -b], [b, -b, -b],
        [b, b, -b], [-b, b, -b],
        [-b, -b, b], [b, -b, b],
        [b, b, b], [-b, b, b],
      ];
    }
  }
  buildGeometry(currentVariant);

  // Cube directionnel (gizmo) : 6 directions (±X, ±Y, ±Z)
  const GIZMO_DIRS = [
    { dx: 1, dy: 0, dz: 0, label: '+X' },
    { dx: -1, dy: 0, dz: 0, label: '−X' },
    { dx: 0, dy: 1, dz: 0, label: '+Y' },
    { dx: 0, dy: -1, dz: 0, label: '−Y' },
    { dx: 0, dy: 0, dz: 1, label: '+Z' },
    { dx: 0, dy: 0, dz: -1, label: '−Z' },
  ];
  let gizmoTargets = [];

  // --- Éléments DOM ---
  const canvas = document.getElementById('cubeCanvas');
  const ctx = canvas.getContext('2d');
  const allViewBtn = document.getElementById('allViewBtn');
  const slabViewBtn = document.getElementById('slabViewBtn');
  const zControl = document.getElementById('zControl');
  const zLabel = document.getElementById('zLabel');
  const zPrev = document.getElementById('zPrev');
  const zNext = document.getElementById('zNext');
  const variantSubtitle = document.getElementById('variantSubtitle');
  const difficultySel = document.getElementById('difficulty');
  const newGameBtn = document.getElementById('newGameBtn');
  const progressText = document.getElementById('progressText');
  const statusText = document.getElementById('statusText');
  const cellCoord = document.getElementById('cellCoord');
  const cellState = document.getElementById('cellState');
  const keypad = document.getElementById('keypad');
  const clearBtn = document.getElementById('clearBtn');
  const hintBtn = document.getElementById('hintBtn');
  const verifyBtn = document.getElementById('verifyBtn');
  const themeToggle = document.getElementById('themeToggle');
  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomResetBtn = document.getElementById('zoomResetBtn');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const saveStatus = document.getElementById('saveStatus');
  const saveLocalBtn = document.getElementById('saveLocalBtn');
  const loadLocalBtn = document.getElementById('loadLocalBtn');
  const exportFileBtn = document.getElementById('exportFileBtn');
  const importFileBtn = document.getElementById('importFileBtn');
  const importFileInput = document.getElementById('importFileInput');

  // --- Thème & sprites de chiffres très arrondis ---
  const SPRITE_SIZE = 64;
  let sprites = {};

  function getThemePalette() {
    const isPaper = document.body.getAttribute('data-theme') === 'paper';
    if (isPaper) {
      return {
        bg: '#efebe2',
        clueText: '#2f5c3b',
        userText: '#8c6918',
        selectedText: '#ffffff',
        conflictText: '#b34b50',
        cellClueBg: 'rgba(130, 178, 138, 0.24)',
        cellClueBorder: 'rgba(84, 134, 94, 0.44)',
        cellEmptyBg: 'rgba(218, 190, 108, 0.20)',
        cellUserBg: 'rgba(218, 190, 108, 0.32)',
        cellEmptyBorder: 'rgba(176, 146, 66, 0.34)',
        cellWrongBg: 'rgba(179, 75, 80, 0.24)',
        cellWrongBorder: 'rgba(179, 75, 80, 0.65)',
        cellPeer: 'rgba(76, 125, 145, 0.20)',
        cellSelected: '#4c7d91',
        gridEdge: 'rgba(95, 92, 85, 0.32)',
        gizmoBg: 'rgba(231, 226, 215, 0.86)',
        gizmoEdge: 'rgba(95, 92, 85, 0.38)',
        gizmoArrow: '#4c7d91',
        gizmoText: '#35383d',
        ghostDot: 'rgba(140, 134, 124, 0.18)',
        sameVal: 'rgba(76, 125, 145, 0.28)',
      };
    }
    return {
      bg: '#14171c',
      clueText: '#b9dec0',
      userText: '#ebd796',
      selectedText: '#14171c',
      conflictText: '#e08387',
      cellClueBg: 'rgba(130, 182, 140, 0.18)',
      cellClueBorder: 'rgba(130, 182, 140, 0.38)',
      cellEmptyBg: 'rgba(218, 194, 118, 0.11)',
      cellUserBg: 'rgba(218, 194, 118, 0.20)',
      cellEmptyBorder: 'rgba(218, 194, 118, 0.26)',
      cellWrongBg: 'rgba(224, 108, 117, 0.24)',
      cellWrongBorder: 'rgba(224, 108, 117, 0.65)',
      cellPeer: 'rgba(127, 179, 200, 0.18)',
      cellSelected: '#7fb3c8',
      gridEdge: 'rgba(148, 160, 178, 0.26)',
      gizmoBg: 'rgba(27, 31, 38, 0.84)',
      gizmoEdge: 'rgba(148, 160, 178, 0.32)',
      gizmoArrow: '#7fb3c8',
      gizmoText: '#d6dce6',
      ghostDot: 'rgba(139, 149, 165, 0.14)',
      sameVal: 'rgba(127, 179, 200, 0.26)',
    };
  }

  /**
   * Dessine un chiffre (1..8) avec des courbes vectorielles très arrondies.
   */
  function drawRoundedDigit(c, d, color) {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = 6.2;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();

    // Boîte utile : x in [18..46], y in [14..50]
    switch (d) {
      case 1:
        c.moveTo(24, 23);
        c.quadraticCurveTo(30, 19, 33, 15);
        c.lineTo(33, 49);
        c.moveTo(24, 49);
        c.lineTo(42, 49);
        break;
      case 2:
        c.moveTo(21, 23);
        c.bezierCurveTo(21, 13, 43, 13, 43, 24);
        c.bezierCurveTo(43, 33, 22, 40, 20, 49);
        c.lineTo(44, 49);
        break;
      case 3:
        c.moveTo(22, 20);
        c.bezierCurveTo(25, 13, 43, 14, 42, 23);
        c.bezierCurveTo(42, 29, 34, 31, 29, 31);
        c.bezierCurveTo(36, 31, 43, 34, 43, 41);
        c.bezierCurveTo(43, 50, 24, 51, 21, 44);
        break;
      case 4:
        c.moveTo(37, 49);
        c.lineTo(37, 15);
        c.quadraticCurveTo(26, 26, 19, 38);
        c.lineTo(45, 38);
        break;
      case 5:
        c.moveTo(42, 16);
        c.lineTo(24, 16);
        c.lineTo(22, 30);
        c.bezierCurveTo(27, 26, 44, 27, 44, 39);
        c.bezierCurveTo(44, 50, 25, 51, 20, 45);
        break;
      case 6:
        c.moveTo(40, 17);
        c.bezierCurveTo(26, 14, 19, 28, 20, 39);
        c.bezierCurveTo(21, 51, 43, 51, 43, 39);
        c.bezierCurveTo(43, 30, 23, 29, 20, 38);
        break;
      case 7:
        c.moveTo(20, 16);
        c.lineTo(44, 16);
        c.quadraticCurveTo(34, 31, 28, 49);
        break;
      case 8:
        c.moveTo(32, 31);
        c.bezierCurveTo(20, 31, 20, 15, 32, 15);
        c.bezierCurveTo(44, 15, 44, 31, 32, 31);
        c.bezierCurveTo(18, 31, 18, 49, 32, 49);
        c.bezierCurveTo(46, 49, 46, 31, 32, 31);
        break;
    }
    c.stroke();
    c.restore();
  }

  function buildSprites() {
    const pal = getThemePalette();
    const roles = {
      clue: pal.clueText,
      user: pal.userText,
      selected: pal.selectedText,
      conflict: pal.conflictText,
    };
    sprites = {};
    for (const [role, color] of Object.entries(roles)) {
      sprites[role] = [null];
      for (let d = 1; d <= 8; d++) {
        const off = document.createElement('canvas');
        off.width = SPRITE_SIZE;
        off.height = SPRITE_SIZE;
        drawRoundedDigit(off.getContext('2d'), d, color);
        sprites[role].push(off);
      }
    }
  }

  // --- Changement de variante ---
  const VARIANT_META = {
    cube8: {
      subtitle: '8×8×8 · Corps fini 𝔽₈',
      diffs: [
        ['200', 'Découverte (~200)'],
        ['135', 'Équilibrée (~135)'],
        ['0', 'Maximale (~65)'],
      ],
      defaultDiff: '135',
    },
    crystal5: {
      subtitle: '5×5×5 · Rhomboèdre 60°',
      diffs: [
        ['50', 'Découverte (~50)'],
        ['32', 'Équilibrée (~32)'],
        ['0', 'Maximale (~18)'],
      ],
      defaultDiff: '32',
    },
  };

  function switchVariant(variantId, shouldStart = true) {
    if (!window.SudokuEngines[variantId]) return;
    currentVariant = variantId;
    S = window.SudokuEngines[variantId];
    buildGeometry(variantId);

    document.querySelectorAll('.variant-card').forEach((card) => {
      const isAct = card.dataset.variant === variantId;
      card.classList.toggle('active', isAct);
      card.setAttribute('aria-pressed', String(isAct));
    });

    const meta = VARIANT_META[variantId];
    variantSubtitle.textContent = meta.subtitle;

    difficultySel.innerHTML = '';
    for (const [val, label] of meta.diffs) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      if (val === meta.defaultDiff) opt.selected = true;
      difficultySel.appendChild(opt);
    }

    keypad.classList.toggle('cols-5', variantId === 'crystal5');
    keypad.querySelectorAll('.key').forEach((btn) => {
      const v = parseInt(btn.dataset.val, 10);
      btn.hidden = v > S.SIZE;
    });

    slabViewBtn.hidden = variantId !== 'cube8';
    if (variantId !== 'cube8' && viewMode === 'slab') {
      viewMode = 'all';
      document.querySelectorAll('[data-view]').forEach((b) => b.classList.remove('active'));
      allViewBtn.classList.add('active');
      zControl.hidden = true;
    }
    activeZ = 0;
    selected = -1;
    puzzle = new Uint8Array(S.TOTAL);
    grid = new Uint8Array(S.TOTAL);
    solution = new Uint8Array(S.TOTAL);
    locked = new Uint8Array(S.TOTAL);
    wrong = new Uint8Array(S.TOTAL);
    conflicts = new Uint8Array(S.TOTAL);
    projectedList = [];

    if (shouldStart) startNewGame();
  }

  // --- Logique de jeu ---
  let genToken = 0;

  function startNewGame() {
    const token = ++genToken;
    const engine = S;
    statusText.textContent = 'Génération…';
    statusText.className = 'status';
    const minClues = parseInt(difficultySel.value, 10);

    requestAnimationFrame(() => {
      if (token !== genToken || engine !== S) return;
      const res = engine.generatePuzzle(minClues);
      if (token !== genToken || engine !== S) return;
      puzzle = res.puzzle;
      solution = res.solution;
      grid = new Uint8Array(puzzle);
      locked = new Uint8Array(S.TOTAL);
      wrong = new Uint8Array(S.TOTAL);
      for (let i = 0; i < S.TOTAL; i++) {
        if (puzzle[i] !== 0) locked[i] = 1;
      }
      conflicts = S.getConflicts(grid);
      selected = -1;
      updateUI();
    });
  }

  function setCellValue(val) {
    if (selected < 0 || locked[selected]) return;
    grid[selected] = val;
    wrong[selected] = 0;
    conflicts = S.getConflicts(grid);
    updateUI();
  }

  function giveHint() {
    if (selected >= 0 && grid[selected] === 0) {
      grid[selected] = solution[selected];
      locked[selected] = 1;
      wrong[selected] = 0;
    } else {
      const empties = [];
      for (let i = 0; i < S.TOTAL; i++) if (grid[i] === 0) empties.push(i);
      if (empties.length === 0) return;
      const pick = empties[Math.floor(Math.random() * empties.length)];
      grid[pick] = solution[pick];
      locked[pick] = 1;
      wrong[pick] = 0;
      selected = pick;
    }
    conflicts = S.getConflicts(grid);
    updateUI();
  }

  function verifyGrid() {
    let newlyLocked = 0;
    let wrongCount = 0;
    for (let i = 0; i < S.TOTAL; i++) {
      if (locked[i] || grid[i] === 0) {
        wrong[i] = 0;
        continue;
      }
      if (grid[i] === solution[i]) {
        locked[i] = 1;
        wrong[i] = 0;
        newlyLocked++;
      } else {
        wrong[i] = 1;
        wrongCount++;
      }
    }
    updateUI();
    if (wrongCount > 0) {
      statusText.textContent = `${newlyLocked} figée(s), ${wrongCount} fausse(s)`;
      statusText.className = 'status warn';
    } else if (newlyLocked > 0) {
      statusText.textContent = `${newlyLocked} case(s) validée(s) !`;
      statusText.className = 'status ok';
    } else {
      statusText.textContent = 'Aucune erreur détectée';
      statusText.className = 'status ok';
    }
  }

  function updateUI() {
    let filled = 0;
    let hasConflict = false;
    let hasWrong = false;
    for (let i = 0; i < S.TOTAL; i++) {
      if (grid[i] !== 0) filled++;
      if (conflicts[i]) hasConflict = true;
      if (wrong[i]) hasWrong = true;
    }
    progressText.textContent = `${filled} / ${S.TOTAL}`;

    if (filled === S.TOTAL && !hasConflict && !hasWrong) {
      statusText.textContent = 'Grille résolue !';
      statusText.className = 'status ok';
    } else if (hasConflict || hasWrong) {
      statusText.textContent = hasWrong ? 'Erreur(s) marquée(s)' : 'Conflit détecté';
      statusText.className = 'status warn';
    } else {
      statusText.textContent = 'En cours';
      statusText.className = 'status';
    }

    if (selected < 0) {
      cellCoord.textContent = 'Aucune case sélectionnée';
      cellState.textContent = '';
      cellState.className = 'badge';
    } else {
      const [x, y, z] = S.coords(selected);
      cellCoord.textContent = `Case (X:${x + 1}, Y:${y + 1}, Z:${z + 1})`;
      if (puzzle[selected] !== 0) {
        cellState.textContent = 'Fixe';
        cellState.className = 'badge fixed';
      } else if (locked[selected]) {
        cellState.textContent = 'Validée';
        cellState.className = 'badge fixed';
      } else if (wrong[selected]) {
        cellState.textContent = 'Fausse';
        cellState.className = 'badge conflict';
      } else if (conflicts[selected]) {
        cellState.textContent = 'Conflit';
        cellState.className = 'badge conflict';
      } else {
        cellState.textContent = '';
        cellState.className = 'badge';
      }
    }

    if (viewMode === 'slab') {
      const base = activeZ & ~1;
      zLabel.textContent = `Z = ${base + 1}–${base + 2}`;
    } else if (viewMode === 'slice') {
      zLabel.textContent = `Z = ${activeZ + 1}`;
    }
  }

  // --- Rendu 3D & Hit-testing ---
  let projectedList = []; // trié d'arrière en avant pour le rendu

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function isCellVisible(z) {
    if (viewMode === 'all') return true;
    if (viewMode === 'slice') return z === activeZ;
    const base = activeZ & ~1;
    return z === base || z === base + 1;
  }

  function projectPoint(x0, y0, z0, cosX, sinX, cosY, sinY, cx, cy, scale, camDist) {
    const x1 = x0 * cosY + z0 * sinY;
    const z1 = -x0 * sinY + z0 * cosY;
    const y2 = y0 * cosX - z1 * sinX;
    const z2 = y0 * sinX + z1 * cosX;
    const persp = camDist / (camDist - z2);
    return {
      sx: cx + x1 * scale * persp,
      sy: cy + y2 * scale * persp,
      z2,
      persp,
    };
  }

  function drawGridEdges(pal, cosX, sinX, cosY, sinY, cx, cy, scale, camDist) {
    const verts = BOX_VERTS.map(([vx, vy, vz]) =>
      projectPoint(vx, vy, vz, cosX, sinX, cosY, sinY, cx, cy, scale, camDist)
    );
    ctx.save();
    ctx.strokeStyle = pal.gridEdge;
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let e = 0; e < BOX_EDGES.length; e++) {
      const [a, b] = BOX_EDGES[e];
      ctx.moveTo(verts[a].sx, verts[a].sy);
      ctx.lineTo(verts[b].sx, verts[b].sy);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawDirectionalGizmo(w, pal, cosX, sinX, cosY, sinY) {
    const gx = w - 78;
    const gy = 104;
    const gScale = 22;

    // Fond discret circulaire
    ctx.save();
    ctx.fillStyle = pal.gizmoBg;
    ctx.strokeStyle = pal.gizmoEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(gx, gy, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Petit polyèdre central en fil de fer qui tourne avec la grille
    const s = 0.52;
    const cubeV = BOX_VERTS.map(([vx, vy, vz]) => {
      const n = BOUND_NORM;
      return projectPoint((vx / n) * s, (vy / n) * s, (vz / n) * s, cosX, sinX, cosY, sinY, gx, gy, gScale, 12);
    });
    ctx.strokeStyle = pal.gizmoEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let e = 0; e < BOX_EDGES.length; e++) {
      const [a, b] = BOX_EDGES[e];
      ctx.moveTo(cubeV[a].sx, cubeV[a].sy);
      ctx.lineTo(cubeV[b].sx, cubeV[b].sy);
    }
    ctx.stroke();

    // 6 flèches directionnelles (±X, ±Y, ±Z) triées par profondeur
    const dirVec = (dx, dy, dz) => {
      if (currentVariant !== 'crystal5') return [dx, dy, dz];
      const k = Math.SQRT1_2;
      return [(dy + dz) * k, (dx + dz) * k, (dx + dy) * k];
    };
    const projectedDirs = GIZMO_DIRS.map((d) => {
      const [vx, vy, vz] = dirVec(d.dx, d.dy, d.dz);
      const tip = projectPoint(vx * 1.45, vy * 1.45, vz * 1.45, cosX, sinX, cosY, sinY, gx, gy, gScale, 12);
      const base = projectPoint(vx * 0.65, vy * 0.65, vz * 0.65, cosX, sinX, cosY, sinY, gx, gy, gScale, 12);
      return { ...d, tip, base };
    }).sort((a, b) => a.tip.z2 - b.tip.z2);

    gizmoTargets = [];
    for (const d of projectedDirs) {
      const alpha = Math.max(0.42, Math.min(1, 0.72 + d.tip.z2 * 0.25));
      ctx.save();
      ctx.globalAlpha = alpha;

      // Tige + pointe de flèche
      ctx.strokeStyle = pal.gizmoArrow;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.base.sx, d.base.sy);
      ctx.lineTo(d.tip.sx, d.tip.sy);
      ctx.stroke();

      // Pastille cliquable avec flèche directionnelle
      const r = 10.5;
      ctx.fillStyle = pal.gizmoBg;
      ctx.strokeStyle = pal.gizmoArrow;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(d.tip.sx, d.tip.sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Symbole flèche orienté dans le plan 2D + axe
      const ang = Math.atan2(d.tip.sy - gy, d.tip.sx - gx);
      const ax = Math.cos(ang) * 4.5;
      const ay = Math.sin(ang) * 4.5;
      const px = -Math.sin(ang) * 3.2;
      const py = Math.cos(ang) * 3.2;
      ctx.fillStyle = pal.gizmoText;
      ctx.beginPath();
      ctx.moveTo(d.tip.sx + ax, d.tip.sy + ay);
      ctx.lineTo(d.tip.sx - ax * 0.65 + px, d.tip.sy - ay * 0.65 + py);
      ctx.lineTo(d.tip.sx - ax * 0.65 - px, d.tip.sy - ay * 0.65 - py);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
      gizmoTargets.push({ sx: d.tip.sx, sy: d.tip.sy, r: 12, dx: d.dx, dy: d.dy, dz: d.dz });
    }
    ctx.restore();
  }

  function render() {
    // Interpolation douce vers l'angle cible
    rotX += (targetRotX - rotX) * 0.14;
    rotY += (targetRotY - rotY) * 0.14;

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const pal = getThemePalette();

    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const isNarrow = w < 600;
    const cy = isNarrow ? h * 0.47 : h * 0.5;
    const safeW = isNarrow ? Math.max(180, w - 32) : w;
    const safeH = isNarrow ? Math.max(180, h - 145) : h;
    const scale = Math.min(safeW, safeH) * (currentVariant === 'crystal5' ? 0.088 : 0.068) * zoom;
    const camDist = 22;

    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);

    // Arêtes extérieures du volume
    drawGridEdges(pal, cosX, sinX, cosY, sinY, cx, cy, scale, camDist);

    if (grid.length !== S.TOTAL || CELL_POS.length !== S.TOTAL * 3) {
      drawDirectionalGizmo(w, pal, cosX, sinX, cosY, sinY);
      requestAnimationFrame(render);
      return;
    }

    // Ensemble des pairs de la case sélectionnée
    let peerSet = null;
    const selectedVal = selected >= 0 ? grid[selected] : 0;
    if (selected >= 0) {
      peerSet = new Set(S.PEERS[selected]);
    }

    projectedList = [];
    for (let i = 0; i < S.TOTAL; i++) {
      const p = projectPoint(
        CELL_POS[i * 3],
        CELL_POS[i * 3 + 1],
        CELL_POS[i * 3 + 2],
        cosX, sinX, cosY, sinY, cx, cy, scale, camDist
      );
      const zCoord = S.coords(i)[2];

      projectedList.push({
        i,
        sx: p.sx,
        sy: p.sy,
        z2: p.z2,
        persp: p.persp,
        visible: isCellVisible(zCoord),
      });
    }

    // Tri du plus loin (z2 petit) au plus proche (z2 grand)
    projectedList.sort((a, b) => a.z2 - b.z2);

    for (let k = 0; k < projectedList.length; k++) {
      const item = projectedList[k];
      const i = item.i;
      const val = grid[i];
      const isLocked = locked[i] === 1;
      const isWrong = wrong[i] === 1;
      const isSel = i === selected;
      const isPeer = peerSet !== null && peerSet.has(i);
      const isSame = selectedVal !== 0 && val === selectedVal && !isSel;

      if (!item.visible) {
        // Point fantôme discret pour garder le repère spatial du cube 8x8x8
        ctx.fillStyle = pal.ghostDot;
        ctx.beginPath();
        ctx.arc(item.sx, item.sy, 2.2 * item.persp, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      // Atténuation douce de profondeur en vue complète
      const depthAlpha = viewMode === 'all'
        ? Math.max(0.32, Math.min(1, 0.64 + item.z2 * 0.065))
        : 1;

      const boxSize = (val !== 0 || isSel || isPeer ? 26 : 20) * item.persp * zoom;
      const half = boxSize * 0.5;
      const radius = boxSize * 0.34;

      ctx.save();
      ctx.globalAlpha = depthAlpha;

      // Couleur : vert léger pour les cases figées, rouge pour les fausses, jaune voisin pour les éditables
      if (isSel) {
        ctx.fillStyle = pal.cellSelected;
      } else if (isWrong) {
        ctx.fillStyle = pal.cellWrongBg;
      } else if (isPeer) {
        ctx.fillStyle = pal.cellPeer;
      } else if (isSame) {
        ctx.fillStyle = pal.sameVal;
      } else if (isLocked) {
        ctx.fillStyle = pal.cellClueBg;
      } else if (val !== 0) {
        ctx.fillStyle = pal.cellUserBg;
      } else {
        ctx.fillStyle = pal.cellEmptyBg;
      }

      ctx.beginPath();
      ctx.roundRect(item.sx - half, item.sy - half, boxSize, boxSize, radius);
      ctx.fill();

      ctx.lineWidth = isSel || isWrong ? 1.8 : 1;
      if (isSel) {
        ctx.strokeStyle = pal.cellSelected;
      } else if (isWrong) {
        ctx.strokeStyle = pal.cellWrongBorder;
      } else if (isLocked) {
        ctx.strokeStyle = pal.cellClueBorder;
      } else {
        ctx.strokeStyle = pal.cellEmptyBorder;
      }
      ctx.stroke();

      // Chiffre très arrondi
      if (val >= 1 && val <= S.SIZE) {
        let role = isLocked ? 'clue' : 'user';
        if (conflicts[i] || isWrong) role = 'conflict';
        if (isSel) role = 'selected';
        const sprite = sprites[role][val];
        const dSize = boxSize * 0.84;
        ctx.drawImage(sprite, item.sx - dSize * 0.5, item.sy - dSize * 0.5, dSize, dSize);
      }

      ctx.restore();
    }

    // Cube directionnel en haut à droite
    drawDirectionalGizmo(w, pal, cosX, sinX, cosY, sinY);

    requestAnimationFrame(render);
  }

  function moveSelection(dx, dy, dz) {
    if (selected < 0) {
      selected = S.idx(0, 0, viewMode === 'all' ? 0 : activeZ);
    } else {
      let [x, y, z] = S.coords(selected);
      x = (x + dx + S.SIZE) % S.SIZE;
      y = (y + dy + S.SIZE) % S.SIZE;
      z = (z + dz + S.SIZE) % S.SIZE;
      selected = S.idx(x, y, z);
      if (viewMode !== 'all' && dz !== 0) {
        activeZ = z;
      }
    }
    updateUI();
  }

  function pickGizmoAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    for (let k = gizmoTargets.length - 1; k >= 0; k--) {
      const t = gizmoTargets[k];
      const dx = mx - t.sx;
      const dy = my - t.sy;
      if (dx * dx + dy * dy <= t.r * t.r) {
        return t;
      }
    }
    return null;
  }

  function pickCellAt(clientX, clientY, isTouch = false) {
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const touchBoost = isTouch ? 1.45 : 1.0;

    // Parcours du plus proche au plus loin
    for (let k = projectedList.length - 1; k >= 0; k--) {
      const item = projectedList[k];
      if (!item.visible) continue;
      const val = grid[item.i];
      const hitR = ((val !== 0 || item.i === selected ? 14 : 11) * item.persp * zoom * touchBoost);
      const dx = mx - item.sx;
      const dy = my - item.sy;
      if (dx * dx + dy * dy <= hitR * hitR) {
        return item.i;
      }
    }
    return -1;
  }

  // --- Événements ---
  let downX = 0;
  let downY = 0;

  canvas.addEventListener('pointerdown', (e) => {
    isDragging = true;
    dragMoved = false;
    downX = e.clientX;
    downY = e.clientY;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    const moveThreshold = e.pointerType === 'touch' ? 10 : 4;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > moveThreshold) {
      dragMoved = true;
    }
    const sens = e.pointerType === 'touch' ? 0.0065 : 0.0042;
    targetRotY += dx * sens;
    targetRotX = Math.max(-1.45, Math.min(1.45, targetRotX - dy * sens));
    lastX = e.clientX;
    lastY = e.clientY;
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!isDragging) return;
    isDragging = false;
    if (!dragMoved) {
      const gizmoHit = pickGizmoAt(e.clientX, e.clientY);
      if (gizmoHit) {
        moveSelection(gizmoHit.dx, gizmoHit.dy, gizmoHit.dz);
        return;
      }
      selected = pickCellAt(e.clientX, e.clientY, e.pointerType === 'touch');
      updateUI();
    }
  });

  canvas.addEventListener('pointercancel', () => {
    isDragging = false;
  });

  function setZoom(next) {
    zoom = Math.max(0.55, Math.min(2.1, next));
    zoomResetBtn.textContent = `${Math.round(zoom * 100)}%`;
  }

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    setZoom(zoom - e.deltaY * 0.001);
  }, { passive: false });

  zoomOutBtn.addEventListener('click', () => setZoom(zoom - 0.15));
  zoomResetBtn.addEventListener('click', () => setZoom(1.0));
  zoomInBtn.addEventListener('click', () => setZoom(zoom + 0.15));

  // Infobulles règles (?) des variantes (clic sur mobile + fermeture au clic extérieur)
  document.querySelectorAll('.variant-help').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const wasOpen = btn.classList.contains('is-open');
      document.querySelectorAll('.variant-help.is-open').forEach((el) => el.classList.remove('is-open'));
      if (!wasOpen) btn.classList.add('is-open');
    });
  });
  document.addEventListener('click', () => {
    document.querySelectorAll('.variant-help.is-open').forEach((el) => el.classList.remove('is-open'));
  });

  // Modes de vue
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-view]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      viewMode = btn.dataset.view;
      zControl.hidden = viewMode === 'all';
      updateUI();
    });
  });

  function stepZ(delta) {
    const step = viewMode === 'slab' ? 2 : 1;
    activeZ = (activeZ + delta * step + S.SIZE) % S.SIZE;
    updateUI();
  }
  zPrev.addEventListener('click', () => stepZ(-1));
  zNext.addEventListener('click', () => stepZ(1));

  // Sélecteur de variante
  document.querySelectorAll('.variant-card').forEach((card) => {
    card.addEventListener('click', () => {
      if (card.dataset.variant !== currentVariant) {
        switchVariant(card.dataset.variant, true);
      }
    });
  });

  // Angles prédéfinis
  const ANGLES = {
    iso: [0.46, -0.62],
    front: [0.0, 0.0],
    top: [1.42, 0.0],
    side: [0.0, -1.57],
  };
  document.querySelectorAll('[data-angle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [rx, ry] = ANGLES[btn.dataset.angle];
      targetRotX = rx;
      targetRotY = ry;
    });
  });

  // Pavé numérique & actions
  document.getElementById('keypad').addEventListener('click', (e) => {
    const key = e.target.closest('.key');
    if (!key) return;
    setCellValue(parseInt(key.dataset.val, 10));
  });
  clearBtn.addEventListener('click', () => setCellValue(0));
  hintBtn.addEventListener('click', giveHint);
  verifyBtn.addEventListener('click', verifyGrid);
  newGameBtn.addEventListener('click', startNewGame);

  // --- Sauvegarde locale (navigateur & fichier .json) ---
  const SAVE_KEY = 'sudoku3d_save_v1';

  function exportStateObj() {
    return {
      version: 1,
      variant: currentVariant,
      puzzle: Array.from(puzzle),
      grid: Array.from(grid),
      solution: Array.from(solution),
      locked: Array.from(locked),
      difficulty: difficultySel.value,
      savedAt: Date.now(),
    };
  }

  function applyStateObj(data) {
    if (!data || data.version !== 1 || !Array.isArray(data.grid)) {
      return false;
    }
    const targetVar = data.variant && window.SudokuEngines[data.variant] ? data.variant : 'cube8';
    if (targetVar !== currentVariant) {
      switchVariant(targetVar, false);
    }
    if (data.grid.length !== S.TOTAL) return false;
    puzzle = Uint8Array.from(data.puzzle);
    grid = Uint8Array.from(data.grid);
    solution = Uint8Array.from(data.solution);
    locked = Array.isArray(data.locked) && data.locked.length === S.TOTAL
      ? Uint8Array.from(data.locked)
      : Uint8Array.from(puzzle, (v) => (v !== 0 ? 1 : 0));
    wrong = new Uint8Array(S.TOTAL);
    if (data.difficulty) difficultySel.value = String(data.difficulty);
    conflicts = S.getConflicts(grid);
    selected = -1;
    updateUI();
    return true;
  }

  saveLocalBtn.addEventListener('click', () => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(exportStateObj()));
      saveStatus.textContent = 'Enregistrée';
    } catch {
      saveStatus.textContent = 'Indisponible';
    }
  });

  loadLocalBtn.addEventListener('click', () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) {
        saveStatus.textContent = 'Aucune sauvegarde';
        return;
      }
      if (applyStateObj(JSON.parse(raw))) {
        saveStatus.textContent = 'Chargée';
      } else {
        saveStatus.textContent = 'Format invalide';
      }
    } catch {
      saveStatus.textContent = 'Erreur lecture';
    }
  });

  exportFileBtn.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(exportStateObj())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sudoku3d-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    saveStatus.textContent = 'Exportée';
  });

  importFileBtn.addEventListener('click', () => importFileInput.click());
  importFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        if (applyStateObj(JSON.parse(String(reader.result)))) {
          saveStatus.textContent = 'Importée';
        } else {
          saveStatus.textContent = 'Fichier invalide';
        }
      } catch {
        saveStatus.textContent = 'JSON invalide';
      }
      importFileInput.value = '';
    };
    reader.readAsText(file);
  });

  themeToggle.addEventListener('click', () => {
    const cur = document.body.getAttribute('data-theme');
    document.body.setAttribute('data-theme', cur === 'slate' ? 'paper' : 'slate');
    buildSprites();
  });

  // Clavier
  window.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= String(S.SIZE)) {
      setCellValue(parseInt(e.key, 10));
      return;
    }
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      setCellValue(0);
      return;
    }
    if (e.key === '[') {
      if (viewMode !== 'all') stepZ(-1);
      return;
    }
    if (e.key === ']') {
      if (viewMode !== 'all') stepZ(1);
      return;
    }
    if (selected >= 0 && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      let [x, y, z] = S.coords(selected);
      if (e.key === 'ArrowLeft') x = (x + S.SIZE - 1) % S.SIZE;
      if (e.key === 'ArrowRight') x = (x + 1) % S.SIZE;
      if (e.key === 'ArrowUp') y = (y + S.SIZE - 1) % S.SIZE;
      if (e.key === 'ArrowDown') y = (y + 1) % S.SIZE;
      selected = S.idx(x, y, z);
      updateUI();
    }
  });

  window.addEventListener('resize', resizeCanvas);

  // Initialisation
  buildSprites();
  resizeCanvas();
  startNewGame();
  requestAnimationFrame(render);
})();
