/**
 * Moteur de Sudoku 3D multi-variantes (Cube 8x8x8 et Cristal 5x5x5 rhomboédrique).
 * 100% autonome, zéro dépendance externe.
 */
(() => {
  const POPCOUNT = new Uint8Array(256);
  for (let m = 0; m < 256; m++) {
    let c = 0;
    let v = m;
    while (v) {
      v &= v - 1;
      c++;
    }
    POPCOUNT[m] = c;
  }

  function randInt(n) {
    return Math.floor(Math.random() * n);
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = randInt(i + 1);
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /**
   * Construit un solveur / générateur générique pour une topologie donnée.
   */
  function createEngine({ id, size, houses, idx, coords, generateFullGrid, maxDigNodes }) {
    const TOTAL = size * size * size;
    const ALL_MASK = (1 << size) - 1;

    const cellHouses = Array.from({ length: TOTAL }, () => []);
    for (let hId = 0; hId < houses.length; hId++) {
      const h = houses[hId];
      for (let k = 0; k < size; k++) cellHouses[h[k]].push(hId);
    }

    const peers = Array.from({ length: TOTAL }, (_, c) => {
      const set = new Set();
      for (const hId of cellHouses[c]) {
        const h = houses[hId];
        for (let k = 0; k < size; k++) set.add(h[k]);
      }
      set.delete(c);
      return Int32Array.from(set);
    });

    function propagate(cands, queue) {
      while (true) {
        while (queue.length > 0) {
          const bit = queue.pop();
          const c = queue.pop();
          if (cands[c] !== bit) {
            if ((cands[c] & bit) === 0) return false;
            cands[c] = bit;
          }
          const inv = ~bit & ALL_MASK;
          const pList = peers[c];
          for (let i = 0; i < pList.length; i++) {
            const p = pList[i];
            const old = cands[p];
            if (old & bit) {
              const nxt = old & inv;
              if (nxt === 0) return false;
              cands[p] = nxt;
              if ((nxt & (nxt - 1)) === 0) queue.push(p, nxt);
            }
          }
        }

        let foundHidden = false;
        for (let hId = 0; hId < houses.length; hId++) {
          const h = houses[hId];
          let seenOnce = 0;
          let seenTwice = 0;
          for (let k = 0; k < size; k++) {
            const m = cands[h[k]];
            seenTwice |= seenOnce & m;
            seenOnce |= m;
          }
          if (seenOnce !== ALL_MASK) return false;
          const singles = seenOnce & ~seenTwice;
          if (singles) {
            for (let k = 0; k < size; k++) {
              const c = h[k];
              const m = cands[c];
              const hit = m & singles;
              if (hit && m !== hit) {
                if ((hit & (hit - 1)) !== 0) return false;
                cands[c] = hit;
                queue.push(c, hit);
                foundHidden = true;
              }
            }
          }
        }
        if (!foundHidden) return true;
      }
    }

    function initCands(grid) {
      const cands = new Uint8Array(TOTAL);
      cands.fill(ALL_MASK);
      const queue = [];
      for (let c = 0; c < TOTAL; c++) {
        const v = grid[c];
        if (v !== 0) {
          const bit = 1 << (v - 1);
          if ((cands[c] & bit) === 0) return null;
          cands[c] = bit;
          queue.push(c, bit);
        }
      }
      if (!propagate(cands, queue)) return null;
      return cands;
    }

    function countSolutions(grid, limit = 2, maxNodes = Infinity) {
      const cands = initCands(grid);
      if (!cands) return 0;
      let nodes = 0;

      function search(state) {
        if (++nodes > maxNodes) return limit;
        let bestC = -1;
        let bestCnt = size + 1;
        for (let c = 0; c < TOTAL; c++) {
          const cnt = POPCOUNT[state[c]];
          if (cnt > 1 && cnt < bestCnt) {
            bestCnt = cnt;
            bestC = c;
            if (cnt === 2) break;
          }
        }
        if (bestC === -1) return 1;

        let total = 0;
        let m = state[bestC];
        while (m) {
          const bit = m & -m;
          m ^= bit;
          const nxt = new Uint8Array(state);
          nxt[bestC] = bit;
          if (propagate(nxt, [bestC, bit])) {
            total += search(nxt);
            if (total >= limit) return total;
          }
        }
        return total;
      }

      return search(cands);
    }

    function solveRandom(grid) {
      const cands = initCands(grid);
      if (!cands) return null;

      function search(state) {
        let bestC = -1;
        let bestCnt = size + 1;
        for (let c = 0; c < TOTAL; c++) {
          const cnt = POPCOUNT[state[c]];
          if (cnt > 1 && cnt < bestCnt) {
            bestCnt = cnt;
            bestC = c;
            if (cnt === 2) break;
          }
        }
        if (bestC === -1) {
          const out = new Uint8Array(TOTAL);
          for (let c = 0; c < TOTAL; c++) {
            out[c] = 32 - Math.clz32(state[c]);
          }
          return out;
        }

        const bits = [];
        let m = state[bestC];
        while (m) {
          const b = m & -m;
          m ^= b;
          bits.push(b);
        }
        shuffle(bits);

        for (let i = 0; i < bits.length; i++) {
          const bit = bits[i];
          const nxt = new Uint8Array(state);
          nxt[bestC] = bit;
          if (propagate(nxt, [bestC, bit])) {
            const res = search(nxt);
            if (res) return res;
          }
        }
        return null;
      }

      return search(cands);
    }

    function generatePuzzle(minClues = 0) {
      const solution = generateFullGrid(solveRandom, peers);
      const puzzle = new Uint8Array(solution);
      const order = shuffle(Array.from({ length: TOTAL }, (_, i) => i));
      let clues = TOTAL;

      for (let i = 0; i < TOTAL; i++) {
        if (clues <= minClues) break;
        const c = order[i];
        const saved = puzzle[c];
        puzzle[c] = 0;
        if (countSolutions(puzzle, 2, maxDigNodes) === 1) {
          clues--;
        } else {
          puzzle[c] = saved;
        }
      }
      return { puzzle, solution, clues };
    }

    function getConflicts(grid) {
      const bad = new Uint8Array(TOTAL);
      const seen = new Int16Array(size + 1);
      for (let hId = 0; hId < houses.length; hId++) {
        const h = houses[hId];
        seen.fill(-1);
        for (let k = 0; k < size; k++) {
          const c = h[k];
          const v = grid[c];
          if (v === 0) continue;
          if (seen[v] !== -1) {
            bad[c] = 1;
            bad[seen[v]] = 1;
          } else {
            seen[v] = c;
          }
        }
      }
      return bad;
    }

    return {
      id,
      SIZE: size,
      TOTAL,
      HOUSES: houses,
      PEERS: peers,
      idx,
      coords,
      generatePuzzle,
      countSolutions,
      getConflicts,
    };
  }

  // =========================================================================
  // Variante 1 : Cube 8x8x8 (F_8 + chaînes de Kempe)
  // =========================================================================
  function buildCube8() {
    const idx = (x, y, z) => (x << 6) | (y << 3) | z;
    const coords = (i) => [i >> 6, (i >> 3) & 7, i & 7];
    const houses = [];

    for (let y = 0; y < 8; y++)
      for (let z = 0; z < 8; z++)
        houses.push(Int32Array.from({ length: 8 }, (_, x) => idx(x, y, z)));
    for (let x = 0; x < 8; x++)
      for (let z = 0; z < 8; z++)
        houses.push(Int32Array.from({ length: 8 }, (_, y) => idx(x, y, z)));
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 8; y++)
        houses.push(Int32Array.from({ length: 8 }, (_, z) => idx(x, y, z)));
    for (let bx = 0; bx < 8; bx += 2) {
      for (let by = 0; by < 8; by += 2) {
        for (let bz = 0; bz < 8; bz += 2) {
          const h = new Int32Array(8);
          let k = 0;
          for (let dx = 0; dx < 2; dx++)
            for (let dy = 0; dy < 2; dy++)
              for (let dz = 0; dz < 2; dz++)
                h[k++] = idx(bx + dx, by + dy, bz + dz);
          houses.push(h);
        }
      }
    }

    function matVecMul(cols, v) {
      let res = 0;
      if (v & 1) res ^= cols[0];
      if (v & 2) res ^= cols[1];
      if (v & 4) res ^= cols[2];
      return res;
    }

    function completeGL3(col0) {
      const nonZero = [];
      for (let v = 1; v < 8; v++) if (v !== col0) nonZero.push(v);
      const col1 = nonZero[randInt(nonZero.length)];
      const cands2 = [];
      for (let v = 1; v < 8; v++) {
        if (v !== col0 && v !== col1 && v !== (col0 ^ col1)) cands2.push(v);
      }
      return [col0, col1, cands2[randInt(cands2.length)]];
    }

    function randomAxisPerm() {
      const blocks = shuffle([0, 1, 2, 3]);
      const perm = new Uint8Array(8);
      let k = 0;
      for (const b of blocks) {
        if (Math.random() < 0.5) {
          perm[k++] = 2 * b;
          perm[k++] = 2 * b + 1;
        } else {
          perm[k++] = 2 * b + 1;
          perm[k++] = 2 * b;
        }
      }
      return perm;
    }

    function generateFullGrid(_, peers) {
      const a0 = 1 + randInt(7);
      const bCands = [];
      for (let v = 1; v < 8; v++) if (v !== a0) bCands.push(v);
      const b0 = bCands[randInt(bCands.length)];
      const cCands = [];
      for (let v = 1; v < 8; v++) {
        if (v !== a0 && v !== b0 && v !== (a0 ^ b0)) cands2Push(cCands, v);
      }
      const c0 = cCands[randInt(cCands.length)];

      const matA = completeGL3(a0);
      const matB = completeGL3(b0);
      const matC = completeGL3(c0);

      const axTbl = new Uint8Array(8);
      const byTbl = new Uint8Array(8);
      const czTbl = new Uint8Array(8);
      for (let i = 0; i < 8; i++) {
        axTbl[i] = matVecMul(matA, i);
        byTbl[i] = matVecMul(matB, i);
        czTbl[i] = matVecMul(matC, i);
      }

      const px = randomAxisPerm();
      const py = randomAxisPerm();
      const pz = randomAxisPerm();
      const symbols = shuffle([1, 2, 3, 4, 5, 6, 7, 8]);

      const grid = new Uint8Array(512);
      for (let x = 0; x < 8; x++) {
        const vx = axTbl[px[x]];
        const xOff = x << 6;
        for (let y = 0; y < 8; y++) {
          const vxy = vx ^ byTbl[py[y]];
          const xyOff = xOff | (y << 3);
          for (let z = 0; z < 8; z++) {
            grid[xyOff | z] = symbols[vxy ^ czTbl[pz[z]]];
          }
        }
      }

      // Mélange non linéaire par chaînes de Kempe
      for (let s = 0; s < 24; s++) {
        const d1 = 1 + randInt(8);
        let d2 = 1 + randInt(7);
        if (d2 >= d1) d2++;
        let c0k = randInt(512);
        while (grid[c0k] !== d1) c0k = (c0k + 1) & 511;

        const visited = new Uint8Array(512);
        const comp = [c0k];
        visited[c0k] = 1;
        for (let head = 0; head < comp.length; head++) {
          const u = comp[head];
          const target = grid[u] === d1 ? d2 : d1;
          const pList = peers[u];
          for (let k = 0; k < pList.length; k++) {
            const p = pList[k];
            if (grid[p] === target && !visited[p]) {
              visited[p] = 1;
              comp.push(p);
            }
          }
        }
        if (comp.length < 128) {
          for (let k = 0; k < comp.length; k++) {
            const u = comp[k];
            grid[u] = grid[u] === d1 ? d2 : d1;
          }
        }
      }
      return grid;
    }

    function cands2Push(arr, v) { arr.push(v); }

    return createEngine({
      id: 'cube8',
      size: 8,
      houses,
      idx,
      coords,
      generateFullGrid,
      maxDigNodes: 50,
    });
  }

  // =========================================================================
  // Variante 2 : Cristal 5x5x5 (Rhomboèdre 60° à 4 faisceaux de droites)
  // =========================================================================
  function buildCrystal5() {
    const idx = (x, y, z) => x * 25 + y * 5 + z;
    const coords = (i) => [Math.floor(i / 25), Math.floor(i / 5) % 5, i % 5];
    const houses = [];

    for (let y = 0; y < 5; y++)
      for (let z = 0; z < 5; z++)
        houses.push(Int32Array.from({ length: 5 }, (_, x) => idx(x, y, z)));
    for (let x = 0; x < 5; x++)
      for (let z = 0; z < 5; z++)
        houses.push(Int32Array.from({ length: 5 }, (_, y) => idx(x, y, z)));
    for (let x = 0; x < 5; x++)
      for (let y = 0; y < 5; y++)
        houses.push(Int32Array.from({ length: 5 }, (_, z) => idx(x, y, z)));
    // 4e faisceau : axe de symétrie ternaire (1,1,1) mod 5
    for (let x0 = 0; x0 < 5; x0++)
      for (let y0 = 0; y0 < 5; y0++)
        houses.push(Int32Array.from({ length: 5 }, (_, t) => idx((x0 + t) % 5, (y0 + t) % 5, t)));

    function generateFullGrid(solveRandom) {
      // Fixe aléatoirement l'axe X et l'axe Y, puis résout de façon aléatoire (< 1 ms)
      while (true) {
        const seedGrid = new Uint8Array(125);
        const xAxis = shuffle([1, 2, 3, 4, 5]);
        for (let x = 0; x < 5; x++) seedGrid[idx(x, 0, 0)] = xAxis[x];
        const yRest = shuffle(xAxis.slice(1));
        for (let y = 1; y < 5; y++) seedGrid[idx(0, y, 0)] = yRest[y - 1];
        const sol = solveRandom(seedGrid);
        if (sol) return sol;
      }
    }

    return createEngine({
      id: 'crystal5',
      size: 5,
      houses,
      idx,
      coords,
      generateFullGrid,
      maxDigNodes: 100,
    });
  }

  window.SudokuEngines = {
    cube8: buildCube8(),
    crystal5: buildCrystal5(),
  };
  window.Sudoku3D = window.SudokuEngines.cube8;
})();
