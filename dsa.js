/**
 * ============================================================================
 *  CyberWarfare — Mandatory Data Structures & Algorithms Module (dsa.js)
 *  Builder: Hamid
 * ============================================================================
 *  This file implements all 6 mandatory Computer Science data structures
 *  and algorithms used by CyberWarfare:
 *
 *   1. 2D Grid & Bresenham's Raycasting   (ArenaGrid)
 *   2. Graph & A* Pathfinding             (NavGraph)
 *   3. Circular Linked List               (WeaponNode, CircularWeaponList)
 *   4. Stack (LIFO)                       (AmmoStack)
 *   5. Queue (FIFO)                       (KillfeedQueue)
 *   6. Max-Heap (Priority Queue)          (LeaderboardMaxHeap)
 * ============================================================================
 */

(function (global) {
  'use strict';

  /* ==========================================================================
   * 1. 2D GRID & BRESENHAM'S RAYCASTING
   * --------------------------------------------------------------------------
   * Stores the "Server Core" arena layout in a 2D matrix:
   *   0 = Walkable floor
   *   1 = Server Rack wall (solid, blocks movement & hitscan rays)
   *   2 = Firewall barrier (solid, glowing energy cover)
   *   3 = Data Conduit floor node (walkable decorative tile)
   *
   * Bresenham's line algorithm steps across integer grid coordinates (gx, gy)
   * between ray origin and endpoint using only integer error accumulation —
   * ideal for fast, exact hitscan bullet collisions and AI line-of-sight.
   * ========================================================================== */
  class ArenaGrid {
    /**
     * @param {number[][]} matrix - 2D array [rows][cols]
     * @param {number} tileSize - Pixel size of each square grid tile
     */
    constructor(matrix, tileSize) {
      this.matrix = matrix;
      this.rows = matrix.length;
      this.cols = matrix[0].length;
      this.tileSize = tileSize;
      this.worldWidth = this.cols * tileSize;
      this.worldHeight = this.rows * tileSize;
    }

    /** Check whether grid coordinate (gx, gy) is within bounds. */
    inBounds(gx, gy) {
      return gx >= 0 && gx < this.cols && gy >= 0 && gy < this.rows;
    }

    /** Return tile value at (gx, gy), treating out-of-bounds as solid wall. */
    getTile(gx, gy) {
      if (!this.inBounds(gx, gy)) return 1;
      return this.matrix[gy][gx];
    }

    /** Returns true if tile blocks movement and raycasts (Server Rack / Firewall). */
    isSolid(gx, gy) {
      const t = this.getTile(gx, gy);
      return t === 1 || t === 2;
    }

    /** Returns true if tile is walkable (floor or data conduit). */
    isWalkable(gx, gy) {
      return !this.isSolid(gx, gy);
    }

    /** Convert world pixel coordinates (wx, wy) to integer grid coordinates. */
    worldToGrid(wx, wy) {
      return {
        gx: Math.floor(wx / this.tileSize),
        gy: Math.floor(wy / this.tileSize)
      };
    }

    /** Convert integer grid coordinates (gx, gy) to the center of that tile in world space. */
    gridToWorldCenter(gx, gy) {
      return {
        x: gx * this.tileSize + this.tileSize * 0.5,
        y: gy * this.tileSize + this.tileSize * 0.5
      };
    }

    /**
     * [DSA #1] Bresenham's Line Raycasting on the 2D Grid.
     * Steps tile-by-tile from (x0, y0) toward (x1, y1) in world space.
     * Returns the first solid wall hit tile (if any) and traversed cells
     * (used by the optional DSA X-Ray overlay).
     *
     * Time Complexity: O(max(|gx1 - gx0|, |gy1 - gy0|))
     *
     * @param {number} x0 - World start X
     * @param {number} y0 - World start Y
     * @param {number} x1 - World target X
     * @param {number} y1 - World target Y
     * @param {boolean} [recordCells=false] - Whether to collect visited tiles for X-Ray
     * @returns {{hitWall: boolean, hitX: number, hitY: number, tileX: number, tileY: number, cells: Array}}
     */
    bresenhamRaycast(x0, y0, x1, y1, recordCells = false) {
      const start = this.worldToGrid(x0, y0);
      const end = this.worldToGrid(x1, y1);

      let gx = start.gx;
      let gy = start.gy;
      const gx1 = end.gx;
      const gy1 = end.gy;

      const dx = Math.abs(gx1 - gx);
      const dy = Math.abs(gy1 - gy);
      const sx = gx < gx1 ? 1 : -1;
      const sy = gy < gy1 ? 1 : -1;
      let err = dx - dy;

      const cells = recordCells ? [] : null;
      const maxSteps = this.cols + this.rows + 16;
      let steps = 0;

      while (steps++ < maxSteps) {
        if (recordCells) cells.push({ gx, gy });

        if (!this.inBounds(gx, gy) || this.isSolid(gx, gy)) {
          // Refine impact point on the exact tile edge using slab intersection
          const hitPt = this._refineWallHit(x0, y0, x1, y1, gx, gy);
          return {
            hitWall: true,
            hitX: hitPt.x,
            hitY: hitPt.y,
            tileX: gx,
            tileY: gy,
            cells
          };
        }

        if (gx === gx1 && gy === gy1) break;

        const e2 = 2 * err;
        // Diagonal anti-corner-leak check: if stepping diagonally, ensure adjacent cardinal
        // cells aren't both solid walls blocking the laser beam.
        const stepX = e2 > -dy;
        const stepY = e2 < dx;

        if (stepX && stepY) {
          if (this.isSolid(gx + sx, gy) && this.isSolid(gx, gy + sy)) {
            const hitPt = this._refineWallHit(x0, y0, x1, y1, gx + sx, gy);
            return {
              hitWall: true,
              hitX: hitPt.x,
              hitY: hitPt.y,
              tileX: gx + sx,
              tileY: gy,
              cells
            };
          }
        }

        if (stepX) {
          err -= dy;
          gx += sx;
        }
        if (stepY) {
          err += dx;
          gy += sy;
        }
      }

      return {
        hitWall: false,
        hitX: x1,
        hitY: y1,
        tileX: -1,
        tileY: -1,
        cells
      };
    }

    /**
     * Exact ray-vs-AABB intersection against a solid tile so laser bolts
     * terminate flush on server rack borders rather than inside the tile.
     */
    _refineWallHit(x0, y0, x1, y1, gx, gy) {
      const ts = this.tileSize;
      const minX = gx * ts;
      const maxX = minX + ts;
      const minY = gy * ts;
      const maxY = minY + ts;

      const rdx = x1 - x0;
      const rdy = y1 - y0;

      let tMin = 0;
      let tMax = 1;

      if (Math.abs(rdx) > 1e-8) {
        let tx1 = (minX - x0) / rdx;
        let tx2 = (maxX - x0) / rdx;
        if (tx1 > tx2) { const tmp = tx1; tx1 = tx2; tx2 = tmp; }
        tMin = Math.max(tMin, tx1);
        tMax = Math.min(tMax, tx2);
      } else if (x0 < minX || x0 > maxX) {
        return { x: x0, y: y0 };
      }

      if (Math.abs(rdy) > 1e-8) {
        let ty1 = (minY - y0) / rdy;
        let ty2 = (maxY - y0) / rdy;
        if (ty1 > ty2) { const tmp = ty1; ty1 = ty2; ty2 = tmp; }
        tMin = Math.max(tMin, ty1);
        tMax = Math.min(tMax, ty2);
      } else if (y0 < minY || y0 > maxY) {
        return { x: x0, y: y0 };
      }

      if (tMin <= tMax && tMin >= 0 && tMin <= 1) {
        return { x: x0 + rdx * tMin, y: y0 + rdy * tMin };
      }

      // Fallback to tile center edge approximation
      return {
        x: Math.max(minX, Math.min(maxX, x1)),
        y: Math.max(minY, Math.min(maxY, y1))
      };
    }

    /** Convenience check: true if clear line of sight exists between two world points. */
    hasLineOfSight(x0, y0, x1, y1) {
      return !this.bresenhamRaycast(x0, y0, x1, y1, false).hitWall;
    }
  }

  /* ==========================================================================
   * 2. GRAPH & A* PATHFINDING
   * --------------------------------------------------------------------------
   * Converts every walkable tile in the 2D grid into a Graph node with an
   * adjacency list of reachable neighbors (4 cardinal + corner-safe diagonal).
   *
   * AI bots invoke A* search: f(n) = g(n) + h(n)
   *   g(n) = exact accumulated movement cost from start node
   *   h(n) = Octile distance heuristic to target node
   *
   * Uses a compact internal binary min-heap for O(E log V) efficiency.
   * ========================================================================== */
  class NavGraph {
    /**
     * @param {ArenaGrid} grid - The 2D arena grid to convert into a graph
     */
    constructor(grid) {
      this.grid = grid;
      /** @type {Map<string, Array<{gx:number, gy:number, key:string, cost:number}>>} */
      this.adjacency = new Map();
      this._buildGraph();
    }

    static key(gx, gy) {
      return gx + ',' + gy;
    }

    /** Build adjacency list from all walkable tiles in the ArenaGrid. */
    _buildGraph() {
      const dirs = [
        { dx: 1, dy: 0, cost: 1.0 },
        { dx: -1, dy: 0, cost: 1.0 },
        { dx: 0, dy: 1, cost: 1.0 },
        { dx: 0, dy: -1, cost: 1.0 },
        { dx: 1, dy: 1, cost: Math.SQRT2 },
        { dx: -1, dy: 1, cost: Math.SQRT2 },
        { dx: 1, dy: -1, cost: Math.SQRT2 },
        { dx: -1, dy: -1, cost: Math.SQRT2 }
      ];

      for (let gy = 0; gy < this.grid.rows; gy++) {
        for (let gx = 0; gx < this.grid.cols; gx++) {
          if (!this.grid.isWalkable(gx, gy)) continue;

          const edges = [];
          for (let i = 0; i < dirs.length; i++) {
            const d = dirs[i];
            const nx = gx + d.dx;
            const ny = gy + d.dy;
            if (!this.grid.isWalkable(nx, ny)) continue;

            // Prevent squeezing diagonally between two solid corner tiles
            if (d.dx !== 0 && d.dy !== 0) {
              if (!this.grid.isWalkable(gx + d.dx, gy) || !this.grid.isWalkable(gx, gy + d.dy)) {
                continue;
              }
            }

            edges.push({
              gx: nx,
              gy: ny,
              key: NavGraph.key(nx, ny),
              cost: d.cost
            });
          }
          this.adjacency.set(NavGraph.key(gx, gy), edges);
        }
      }
    }

    /** Admissible Octile heuristic for 8-directional grid movement. */
    heuristic(ax, ay, bx, by) {
      const dx = Math.abs(ax - bx);
      const dy = Math.abs(ay - by);
      return (dx + dy) + (Math.SQRT2 - 2) * Math.min(dx, dy);
    }

    /** Find the nearest walkable tile if a start/goal lands inside a wall. */
    findNearestWalkable(gx, gy) {
      if (this.grid.isWalkable(gx, gy)) return { gx, gy };
      for (let r = 1; r <= 4; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const nx = gx + dx;
            const ny = gy + dy;
            if (this.grid.inBounds(nx, ny) && this.grid.isWalkable(nx, ny)) {
              return { gx: nx, gy: ny };
            }
          }
        }
      }
      return { gx: 1, gy: 1 };
    }

    /**
     * [DSA #2] A* Shortest Path Search across the walkable tile graph.
     * @param {number} startGX
     * @param {number} startGY
     * @param {number} goalGX
     * @param {number} goalGY
     * @returns {Array<{gx:number, gy:number, x:number, y:number}>} Path waypoints in world space
     */
    aStarSearch(startGX, startGY, goalGX, goalGY) {
      const s = this.findNearestWalkable(startGX, startGY);
      const g = this.findNearestWalkable(goalGX, goalGY);

      const startKey = NavGraph.key(s.gx, s.gy);
      const goalKey = NavGraph.key(g.gx, g.gy);
      if (startKey === goalKey) return [];

      // Internal Min-Heap open set ordered by fScore
      const open = [];
      const pushOpen = (node) => {
        open.push(node);
        let idx = open.length - 1;
        while (idx > 0) {
          const parent = (idx - 1) >> 1;
          if (open[parent].f <= open[idx].f) break;
          const tmp = open[parent];
          open[parent] = open[idx];
          open[idx] = tmp;
          idx = parent;
        }
      };
      const popOpen = () => {
        const top = open[0];
        const last = open.pop();
        if (open.length > 0) {
          open[0] = last;
          let idx = 0;
          const n = open.length;
          while (true) {
            let smallest = idx;
            const left = (idx << 1) + 1;
            const right = left + 1;
            if (left < n && open[left].f < open[smallest].f) smallest = left;
            if (right < n && open[right].f < open[smallest].f) smallest = right;
            if (smallest === idx) break;
            const tmp = open[idx];
            open[idx] = open[smallest];
            open[smallest] = tmp;
            idx = smallest;
          }
        }
        return top;
      };

      const gScore = new Map();
      const cameFrom = new Map();
      const closed = new Set();

      gScore.set(startKey, 0);
      pushOpen({
        gx: s.gx,
        gy: s.gy,
        key: startKey,
        f: this.heuristic(s.gx, s.gy, g.gx, g.gy)
      });

      let iterations = 0;
      const maxIterations = 900;

      while (open.length > 0 && iterations++ < maxIterations) {
        const current = popOpen();
        if (closed.has(current.key)) continue;
        closed.add(current.key);

        if (current.key === goalKey) {
          // Reconstruct path from goal back to start
          const path = [];
          let currKey = goalKey;
          while (currKey && currKey !== startKey) {
            const parts = currKey.split(',');
            const tx = parseInt(parts[0], 10);
            const ty = parseInt(parts[1], 10);
            const center = this.grid.gridToWorldCenter(tx, ty);
            path.push({ gx: tx, gy: ty, x: center.x, y: center.y });
            currKey = cameFrom.get(currKey);
          }
          path.reverse();
          return path;
        }

        const neighbors = this.adjacency.get(current.key);
        if (!neighbors) continue;

        const currG = gScore.get(current.key);
        for (let i = 0; i < neighbors.length; i++) {
          const nb = neighbors[i];
          if (closed.has(nb.key)) continue;

          const tentativeG = currG + nb.cost;
          const prevG = gScore.has(nb.key) ? gScore.get(nb.key) : Infinity;

          if (tentativeG < prevG) {
            cameFrom.set(nb.key, current.key);
            gScore.set(nb.key, tentativeG);
            pushOpen({
              gx: nb.gx,
              gy: nb.gy,
              key: nb.key,
              f: tentativeG + this.heuristic(nb.gx, nb.gy, g.gx, g.gy)
            });
          }
        }
      }

      return [];
    }
  }

  /* ==========================================================================
   * 3. CIRCULAR LINKED LIST (Weapon Inventory)
   * --------------------------------------------------------------------------
   * A doubly-circular linked list linking the player's weapon classes:
   *   Pulse AR <-> Rail-Sniper <-> Glitch SMG <-> (loops back to Pulse AR)
   *
   * Scrolling the mouse wheel or pressing Q/E cycles forward/backward
   * seamlessly in O(1) time without index wrap-around math.
   * ========================================================================== */
  class WeaponNode {
    constructor(weapon) {
      this.weapon = weapon;
      this.next = null;
      this.prev = null;
    }
  }

  class CircularWeaponList {
    constructor() {
      this.head = null;
      this.current = null;
      this.length = 0;
    }

    /** Append a weapon node into the circular ring. O(1) via head.prev. */
    append(weapon) {
      const node = new WeaponNode(weapon);
      if (!this.head) {
        this.head = node;
        node.next = node;
        node.prev = node;
        this.current = node;
      } else {
        const tail = this.head.prev;
        tail.next = node;
        node.prev = tail;
        node.next = this.head;
        this.head.prev = node;
      }
      this.length++;
      return node;
    }

    /** Return the currently equipped weapon object. */
    getCurrent() {
      return this.current ? this.current.weapon : null;
    }

    /** Advance clockwise to the next weapon (wraps automatically). O(1) */
    next() {
      if (this.current) {
        this.current = this.current.next;
      }
      return this.getCurrent();
    }

    /** Step counter-clockwise to the previous weapon (wraps automatically). O(1) */
    prev() {
      if (this.current) {
        this.current = this.current.prev;
      }
      return this.getCurrent();
    }

    /** Jump directly to a weapon by slot number (1, 2, 3) by traversing the ring. */
    selectBySlot(slotNumber) {
      if (!this.head) return null;
      let node = this.head;
      for (let i = 0; i < this.length; i++) {
        if (node.weapon.slot === slotNumber) {
          this.current = node;
          return node.weapon;
        }
        node = node.next;
      }
      return this.getCurrent();
    }

    /** Convert ring to a flat array starting at head (for HUD rendering). */
    toArray() {
      const out = [];
      if (!this.head) return out;
      let node = this.head;
      for (let i = 0; i < this.length; i++) {
        out.push(node.weapon);
        node = node.next;
      }
      return out;
    }
  }

  /* ==========================================================================
   * 4. STACK — LIFO (Magazine Ammo & Reload Mechanics)
   * --------------------------------------------------------------------------
   * Each weapon's magazine is modeled as a Last-In, First-Out Stack of rounds.
   *   - Firing a shot calls pop() to remove the top chambered round.
   *   - Reloading calls clear() and pushes `capacity` fresh rounds onto the stack.
   *   - HUD inspects size() and peek() to display ammo count & round charge.
   * ========================================================================== */
  class AmmoStack {
    /**
     * @param {number} capacity - Maximum magazine size
     */
    constructor(capacity) {
      this.capacity = capacity;
      this._items = [];
      this.fill();
    }

    /** Push a round onto the top of the magazine stack. O(1) */
    push(roundToken) {
      if (this._items.length >= this.capacity) return false;
      this._items.push(roundToken);
      return true;
    }

    /** Pop the top round from the magazine stack when firing. O(1) */
    pop() {
      if (this._items.length === 0) return null;
      return this._items.pop();
    }

    /** Inspect the next chambered round without firing it. O(1) */
    peek() {
      if (this._items.length === 0) return null;
      return this._items[this._items.length - 1];
    }

    /** True if the magazine is empty and requires reload. */
    isEmpty() {
      return this._items.length === 0;
    }

    /** Current number of rounds remaining in the magazine. */
    size() {
      return this._items.length;
    }

    /** Clear all remaining rounds (eject magazine). */
    clear() {
      this._items.length = 0;
    }

    /** Reload the stack to full capacity (top round tagged as "TRACER"). */
    fill() {
      this.clear();
      for (let i = 1; i <= this.capacity; i++) {
        // Last 3 rounds are tagged as low-ammo tracer warnings
        const type = i <= 3 ? 'TRACER' : 'STD';
        this.push({ id: i, type });
      }
    }
  }

  /* ==========================================================================
   * 5. QUEUE — FIFO (Live Killfeed Display)
   * --------------------------------------------------------------------------
   * A bounded First-In, First-Out Queue capped at `maxSize` (4) eliminations.
   *   - New kill event calls enqueue(entry).
   *   - If length exceeds 4, dequeue() evicts the oldest kill from the front.
   * ========================================================================== */
  class KillfeedQueue {
    /**
     * @param {number} [maxSize=4] - Maximum simultaneous entries shown
     */
    constructor(maxSize = 4) {
      this.maxSize = maxSize;
      this._items = [];
    }

    /** Enqueue a new elimination event at the rear of the queue. */
    enqueue(entry) {
      this._items.push(entry);
      while (this._items.length > this.maxSize) {
        this.dequeue();
      }
    }

    /** Dequeue the oldest elimination event from the front. */
    dequeue() {
      if (this._items.length === 0) return null;
      return this._items.shift();
    }

    /** Remove expired entries whose TTL has elapsed (keeps queue fresh). */
    pruneExpired(nowMs, maxAgeMs = 8000) {
      while (this._items.length > 0 && nowMs - this._items[0].timestamp > maxAgeMs) {
        this.dequeue();
      }
    }

    /** Return shallow copy in FIFO order (oldest -> newest). */
    toArray() {
      return this._items.slice();
    }

    clear() {
      this._items.length = 0;
    }
  }

  /* ==========================================================================
   * 6. MAX-HEAP — PRIORITY QUEUE (Real-Time Match Leaderboard)
   * --------------------------------------------------------------------------
   * Binary Max-Heap stored in a flat array where parent(i) >= children(2i+1, 2i+2).
   * Operatives are prioritized by:
   *   1. score (uplink points + kills * 10)  — higher is better
   *   2. kills                               — tie-breaker
   *   3. fewer deaths                        — secondary tie-breaker
   * ========================================================================== */
  class LeaderboardMaxHeap {
    constructor() {
      this._heap = [];
    }

    /** Comparator: returns true if entry `a` should sit above entry `b`. */
    static _higherPriority(a, b) {
      if (a.score !== b.score) return a.score > b.score;
      if (a.kills !== b.kills) return a.kills > b.kills;
      return a.deaths < b.deaths;
    }

    /** Insert a combatant record into the max-heap. O(log N) */
    insert(entry) {
      this._heap.push(entry);
      this._siftUp(this._heap.length - 1);
    }

    /** Extract the highest-ranked operative from the root of the heap. O(log N) */
    extractMax() {
      if (this._heap.length === 0) return null;
      const max = this._heap[0];
      const last = this._heap.pop();
      if (this._heap.length > 0) {
        this._heap[0] = last;
        this._siftDown(0);
      }
      return max;
    }

    /** Bubble newly inserted node upward until heap property holds. */
    _siftUp(index) {
      let i = index;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (!LeaderboardMaxHeap._higherPriority(this._heap[i], this._heap[parent])) break;
        const tmp = this._heap[i];
        this._heap[i] = this._heap[parent];
        this._heap[parent] = tmp;
        i = parent;
      }
    }

    /** Push root downward to restore heap property after extraction. */
    _siftDown(index) {
      let i = index;
      const n = this._heap.length;
      while (true) {
        let best = i;
        const left = (i << 1) + 1;
        const right = left + 1;
        if (left < n && LeaderboardMaxHeap._higherPriority(this._heap[left], this._heap[best])) {
          best = left;
        }
        if (right < n && LeaderboardMaxHeap._higherPriority(this._heap[right], this._heap[best])) {
          best = right;
        }
        if (best === i) break;
        const tmp = this._heap[i];
        this._heap[i] = this._heap[best];
        this._heap[best] = tmp;
        i = best;
      }
    }

    /** Clear and rebuild the heap from the current roster, returning sorted standings. */
    rankAll(combatants) {
      this._heap.length = 0;
      for (let i = 0; i < combatants.length; i++) {
        this.insert(combatants[i]);
      }
      const sorted = [];
      while (this._heap.length > 0) {
        sorted.push(this.extractMax());
      }
      return sorted;
    }
  }

  // Export for browser global scope (works offline, on file://, and on GitHub Pages)
  global.CyberDSA = {
    ArenaGrid,
    NavGraph,
    WeaponNode,
    CircularWeaponList,
    AmmoStack,
    KillfeedQueue,
    LeaderboardMaxHeap
  };
})(window);
