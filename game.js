/**
 * ============================================================================
 *  CyberWarfare — Core Engine & Renderer (game.js)
 *  Builder: Hamid
 * ============================================================================
 *  Integrates all 6 mandatory DSAs from dsa.js with Deadshot.io-style
 *  fast top-down movement, Cyber-Slide, 3 weapon classes, Data Uplink
 *  (Hardpoint) mode, and 4 smart AI bots.
 * ============================================================================
 */

(function () {
  'use strict';

  const {
    ArenaGrid,
    NavGraph,
    CircularWeaponList,
    AmmoStack,
    KillfeedQueue,
    LeaderboardMaxHeap
  } = window.CyberDSA;

  /* --------------------------------------------------------------------------
   * CONSTANTS & COLOR PALETTE
   * -------------------------------------------------------------------------- */
  const COLORS = {
    bg: '#0a0e17',
    floor: '#0d1422',
    gridLine: 'rgba(0, 243, 255, 0.065)',
    conduit: 'rgba(0, 243, 255, 0.18)',
    cyan: '#00f3ff',
    magenta: '#ff0055',
    lime: '#39ff14',
    amber: '#ffb800',
    white: '#e8f4ff',
    rackFill: '#121b2d',
    rackTop: '#1b2842',
    rackBorder: '#00c4d4',
    firewallFill: 'rgba(255, 0, 85, 0.16)',
    firewallBorder: '#ff0055'
  };

  const TILE_SIZE = 44;

  /* --------------------------------------------------------------------------
   * "SERVER CORE" 2D ARENA MATRIX (20 rows × 32 cols)
   *   0 = Walkable floor
   *   1 = Server Rack (solid metallic cover with LED indicators)
   *   2 = Firewall (glowing magenta energy barrier)
   *   3 = Data Conduit (walkable glowing floor trace)
   * -------------------------------------------------------------------------- */
  const SERVER_CORE_MAP = [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,0,0,3,0,0,0,0,0,3,3,0,0,0,0,0,3,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,3,0,0,0,0,0,3,3,0,0,0,0,0,3,0,0,0,0,0,0,0,0,1],
    [1,0,0,1,1,0,0,0,0,0,0,0,2,0,0,0,0,0,0,2,0,0,0,0,0,0,0,1,1,0,0,1],
    [1,0,0,1,1,0,0,0,0,0,0,0,2,0,0,0,0,0,0,2,0,0,0,0,0,0,0,1,1,0,0,1],
    [1,0,0,0,0,0,0,2,2,0,0,0,0,0,0,3,3,0,0,0,0,0,0,2,2,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,1,0,0,0,0,1,1,0,0,0,0,0,0,0,0,1,1,0,0,0,0,1,0,0,0,0,1],
    [1,3,3,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,3,3,1],
    [1,3,3,0,0,0,0,0,0,0,0,0,0,0,2,0,0,2,0,0,0,0,0,0,0,0,0,0,0,3,3,1],
    [1,3,3,0,0,0,0,0,0,0,0,0,0,0,2,0,0,2,0,0,0,0,0,0,0,0,0,0,0,3,3,1],
    [1,3,3,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,3,3,1],
    [1,0,0,0,0,1,0,0,0,0,1,1,0,0,0,0,0,0,0,0,1,1,0,0,0,0,1,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,2,2,0,0,0,0,0,0,3,3,0,0,0,0,0,0,2,2,0,0,0,0,0,0,1],
    [1,0,0,1,1,0,0,0,0,0,0,0,2,0,0,0,0,0,0,2,0,0,0,0,0,0,0,1,1,0,0,1],
    [1,0,0,1,1,0,0,0,0,0,0,0,2,0,0,0,0,0,0,2,0,0,0,0,0,0,0,1,1,0,0,1],
    [1,0,0,0,0,0,0,0,0,3,0,0,0,0,0,3,3,0,0,0,0,0,3,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,3,0,0,0,0,0,3,3,0,0,0,0,0,3,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
  ];

  // 5 tactical Data Uplink (Hardpoint) zones rotated every 30 seconds
  const UPLINK_ZONES = [
    { name: 'NODE ALPHA', gx: 15.5, gy: 9.5, radius: 108 },
    { name: 'NODE BRAVO', gx: 7.5,  gy: 3.5, radius: 100 },
    { name: 'NODE CHARLIE', gx: 23.5, gy: 15.5, radius: 100 },
    { name: 'NODE DELTA', gx: 23.5, gy: 3.5, radius: 100 },
    { name: 'NODE ECHO',  gx: 7.5,  gy: 15.5, radius: 100 }
  ];

  const PLAYER_SPAWNS = [
    { gx: 2, gy: 9 },
    { gx: 2, gy: 10 },
    { gx: 5, gy: 2 }
  ];

  const BOT_SPAWNS = [
    { gx: 29, gy: 2 },
    { gx: 29, gy: 17 },
    { gx: 2, gy: 17 },
    { gx: 29, gy: 9 },
    { gx: 15, gy: 2 },
    { gx: 15, gy: 17 }
  ];

  const ZONE_DURATION = 30.0; // seconds per Data Uplink location
  const WIN_UPLINK = 100;     // first to 100% wins
  const UPLINK_TICK_SEC = 0.35;

  /* --------------------------------------------------------------------------
   * WEAPON FACTORY (Creates weapon blueprints with LIFO AmmoStacks)
   * -------------------------------------------------------------------------- */
  function createWeaponRoster() {
    return [
      {
        id: 'pulse_ar',
        slot: 1,
        name: 'Pulse AR',
        shortName: 'PULSE AR',
        fireRate: 0.145,      // seconds between shots
        damage: 27,
        range: 760,
        spread: 0.028,        // radians
        reloadTime: 1.25,
        piercing: false,
        speedMult: 1.0,
        color: COLORS.cyan,
        laserSight: false,
        beamWidth: 3.2,
        recoilShake: 2.5,
        ammo: new AmmoStack(24) // [DSA #4] Stack (LIFO)
      },
      {
        id: 'rail_sniper',
        slot: 2,
        name: 'Rail-Sniper',
        shortName: 'RAIL-SNIPER',
        fireRate: 0.92,
        damage: 96,
        range: 1300,
        spread: 0.002,
        reloadTime: 1.75,
        piercing: true,       // penetrates multiple targets
        speedMult: 0.94,
        color: COLORS.amber,
        laserSight: true,     // live Bresenham sight preview
        beamWidth: 5.5,
        recoilShake: 8.5,
        ammo: new AmmoStack(5)  // [DSA #4] Stack (LIFO)
      },
      {
        id: 'glitch_smg',
        slot: 3,
        name: 'Glitch SMG',
        shortName: 'GLITCH SMG',
        fireRate: 0.068,
        damage: 13,
        range: 430,
        spread: 0.145,
        reloadTime: 1.0,
        piercing: false,
        speedMult: 1.18,      // +18% movement speed boost
        color: COLORS.magenta,
        laserSight: false,
        beamWidth: 2.4,
        recoilShake: 1.6,
        ammo: new AmmoStack(36) // [DSA #4] Stack (LIFO)
      }
    ];
  }

  /* --------------------------------------------------------------------------
   * ANALYTIC RAY-CIRCLE INTERSECTION (Used alongside Bresenham Wall Raycast)
   * -------------------------------------------------------------------------- */
  function rayCircleDistance(ox, oy, dx, dy, maxDist, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const sqrtDisc = Math.sqrt(disc);
    const t1 = (-b - sqrtDisc) * 0.5;
    if (t1 >= 0 && t1 <= maxDist) return t1;
    const t2 = (-b + sqrtDisc) * 0.5;
    if (t2 >= 0 && t2 <= maxDist) return t2;
    return null;
  }

  function distSq(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  /* --------------------------------------------------------------------------
   * MAIN GAME CONTROLLER
   * -------------------------------------------------------------------------- */
  class CyberWarfareGame {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.ctx = this.canvas.getContext('2d');
      this.audio = new window.CyberAudio();

      // [DSA #1] 2D Grid & Bresenham Raycasting
      this.grid = new ArenaGrid(SERVER_CORE_MAP, TILE_SIZE);

      // [DSA #2] Graph & A* Pathfinding
      this.navGraph = new NavGraph(this.grid);

      // [DSA #5] Bounded FIFO Queue for live Killfeed (max 4 entries)
      this.killfeed = new KillfeedQueue(4);

      // [DSA #6] Binary Max-Heap for real-time Match Leaderboard
      this.leaderboardHeap = new LeaderboardMaxHeap();

      // Game State
      this.mode = 'menu'; // 'menu' | 'playing' | 'ended'
      this.showXRay = false;
      this.showExpandedLB = false;
      this.isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

      // Viewport transform (fits world cleanly into any window/Canvas size)
      this.viewW = 1280;
      this.viewH = 720;
      this.scale = 1;
      this.offsetX = 0;
      this.offsetY = 0;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Input state
      this.keys = Object.create(null);
      this.mouseScreenX = 0;
      this.mouseScreenY = 0;
      this.mouseWorldX = this.grid.worldWidth * 0.5;
      this.mouseWorldY = this.grid.worldHeight * 0.5;
      this.mouseDown = false;

      // Touch joystick state
      this.touchMoveVec = { x: 0, y: 0 };
      this.touchFiring = false;

      // Match timers & uplink state
      this.time = 0;
      this.lastFrame = 0;
      this.rafId = null;
      this.shakeMag = 0;
      this.hitmarkerTimer = 0;
      this.hitmarkerKill = false;
      this.damageFlash = 0;

      this.zoneIndex = 0;
      this.zoneTimer = ZONE_DURATION;
      this.uplinkTickAccum = 0;
      this.playerUplink = 0;
      this.botUplink = 0;
      this.zoneState = 'IDLE'; // 'IDLE' | 'PLAYER' | 'BOT' | 'CONTESTED'
      this.winner = null;

      // Match telemetry for end screen
      this.shotsFired = 0;
      this.shotsHit = 0;

      // Visual effect pools
      this.beams = [];
      this.particles = [];
      this.floatingTexts = [];
      this.ghosts = [];
      this.lastXRayCells = [];

      // Entities
      this.player = null;
      this.bots = [];
      this.sortedLeaderboard = [];
      this.hudTimer = 0;

      // Bind DOM elements
      this._cacheDOM();
      this._initMatchEntities();
      this._bindEvents();
      this._handleResize();

      // Start render loop (live animated Server Core behind menu!)
      this.lastFrame = performance.now();
      this._loop(this.lastFrame);
    }

    _cacheDOM() {
      this.elMenuOverlay = document.getElementById('menuOverlay');
      this.elEndOverlay = document.getElementById('endOverlay');
      this.elHud = document.getElementById('hudLayer');
      this.elTouchControls = document.getElementById('touchControls');

      this.elStartBtn = document.getElementById('startBtn');
      this.elRestartBtn = document.getElementById('restartBtn');
      this.elMuteBtn = document.getElementById('muteBtn');
      this.elXRayBtn = document.getElementById('xrayBtn');

      this.elPlayerUplinkVal = document.getElementById('playerUplinkVal');
      this.elPlayerUplinkBar = document.getElementById('playerUplinkBar');
      this.elBotUplinkVal = document.getElementById('botUplinkVal');
      this.elBotUplinkBar = document.getElementById('botUplinkBar');
      this.elZoneName = document.getElementById('zoneName');
      this.elZoneTimer = document.getElementById('zoneTimer');
      this.elZoneStatus = document.getElementById('zoneStatus');

      this.elLeaderboardMini = document.getElementById('leaderboardMini');
      this.elLeaderboardModal = document.getElementById('leaderboardModal');
      this.elLeaderboardFull = document.getElementById('leaderboardFull');
      this.elKillfeed = document.getElementById('killfeed');

      this.elHpBar = document.getElementById('hpBar');
      this.elHpVal = document.getElementById('hpVal');
      this.elSlideBar = document.getElementById('slideBar');
      this.elSlideStatus = document.getElementById('slideStatus');
      this.elWeaponSlots = document.getElementById('weaponSlots');
      this.elAmmoCount = document.getElementById('ammoCount');
      this.elAmmoCap = document.getElementById('ammoCap');
      this.elAmmoPips = document.getElementById('ammoPips');
      this.elActiveWeaponName = document.getElementById('activeWeaponName');
      this.elReloadLabel = document.getElementById('reloadLabel');
      this.elRespawnBanner = document.getElementById('respawnBanner');
      this.elRespawnTimer = document.getElementById('respawnTimer');

      this.elEndTitle = document.getElementById('endTitle');
      this.elEndSubtitle = document.getElementById('endSubtitle');
      this.elEndStats = document.getElementById('endStats');
      this.elEndLeaderboard = document.getElementById('endLeaderboard');
    }

    _initMatchEntities() {
      // [DSA #3] Circular Linked List for Player Weapon Inventory
      const playerWeapons = new CircularWeaponList();
      createWeaponRoster().forEach((w) => playerWeapons.append(w));

      const pSpawn = this.grid.gridToWorldCenter(PLAYER_SPAWNS[0].gx, PLAYER_SPAWNS[0].gy);
      this.player = {
        id: 'player',
        name: 'Player',
        isPlayer: true,
        x: pSpawn.x,
        y: pSpawn.y,
        vx: 0,
        vy: 0,
        radius: 15,
        angle: 0,
        hp: 100,
        maxHp: 100,
        alive: true,
        respawnTimer: 0,
        spawnProtect: 1.5,
        baseSpeed: 235,
        // Cyber-Slide state
        slideTimer: 0,
        slideCooldown: 0,
        slideMaxCooldown: 1.65,
        slideDirX: 1,
        slideDirY: 0,
        slideSpeed: 690,
        // Weapon state (managed by Circular Linked List + LIFO AmmoStack)
        weapons: playerWeapons,
        fireCooldown: 0,
        reloading: false,
        reloadTimer: 0,
        muzzleTimer: 0,
        // Match stats (for Max-Heap Leaderboard)
        score: 0,
        kills: 0,
        deaths: 0,
        uplinkTicks: 0,
        color: COLORS.cyan
      };

      // Initialize 4 Smart AI Bots
      const botProfiles = [
        { id: 'bot_1', name: 'Bot_01', slot: 1, skill: 0.72, flankRadius: 0 },
        { id: 'bot_2', name: 'Bot_02', slot: 2, skill: 0.62, flankRadius: 2 },
        { id: 'bot_3', name: 'Bot_03', slot: 3, skill: 0.78, flankRadius: -2 },
        { id: 'bot_4', name: 'Bot_04', slot: 1, skill: 0.68, flankRadius: 1 }
      ];

      this.bots = botProfiles.map((prof, idx) => {
        const spTile = BOT_SPAWNS[idx % BOT_SPAWNS.length];
        const sp = this.grid.gridToWorldCenter(spTile.gx, spTile.gy);
        const wList = new CircularWeaponList();
        createWeaponRoster().forEach((w) => wList.append(w));
        wList.selectBySlot(prof.slot);

        return {
          id: prof.id,
          name: prof.name,
          isPlayer: false,
          x: sp.x,
          y: sp.y,
          vx: 0,
          vy: 0,
          radius: 15,
          angle: Math.PI,
          hp: 95,
          maxHp: 95,
          alive: true,
          respawnTimer: 0,
          spawnProtect: 1.0,
          baseSpeed: 175 + idx * 8,
          slideTimer: 0,
          slideCooldown: 0,
          slideMaxCooldown: 3.5,
          slideDirX: 0,
          slideDirY: 0,
          slideSpeed: 540,
          weapons: wList,
          fireCooldown: 0.5,
          reloading: false,
          reloadTimer: 0,
          muzzleTimer: 0,
          // AI navigation state ([DSA #2] A* pathfinding)
          path: [],
          pathTimer: Math.random() * 0.4,
          flankOffset: prof.flankRadius,
          skill: prof.skill,
          strafeDir: idx % 2 === 0 ? 1 : -1,
          strafeTimer: 1.2 + Math.random(),
          losTimer: 0,
          score: 0,
          kills: 0,
          deaths: 0,
          uplinkTicks: 0,
          color: COLORS.magenta
        };
      });

      this.zoneIndex = 0;
      this.zoneTimer = ZONE_DURATION;
      this.uplinkTickAccum = 0;
      this.playerUplink = 0;
      this.botUplink = 0;
      this.zoneState = 'IDLE';
      this.winner = null;
      this.shotsFired = 0;
      this.shotsHit = 0;
      this.beams = [];
      this.particles = [];
      this.floatingTexts = [];
      this.ghosts = [];
      this.lastXRayCells = [];
      this.killfeed.clear();

      this._refreshLeaderboard();
      this._renderWeaponSlots();
      this._updateHUD();
    }

    /* ------------------------------------------------------------------------
     * EVENT BINDINGS
     * ------------------------------------------------------------------------ */
    _bindEvents() {
      window.addEventListener('resize', () => this._handleResize());

      window.addEventListener('keydown', (e) => {
        const code = e.code;
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
          e.preventDefault();
        }
        this.keys[code] = true;

        if (code === 'Tab' && this.mode === 'playing') {
          this.showExpandedLB = true;
          this.elLeaderboardModal.classList.remove('hidden');
          this._renderLeaderboardDOM();
        }

        if (code === 'KeyM') {
          this._toggleMute();
        }

        if (code === 'F2') {
          e.preventDefault();
          this._toggleXRay();
        }

        if (this.mode !== 'playing') {
          if (code === 'Enter' || code === 'Space') {
            this.startMatch();
          }
          return;
        }

        this.audio.unlock();

        // Weapon switching via 1 / 2 / 3 or Q / E ([DSA #3] Circular Linked List)
        if (code === 'Digit1') this._switchWeaponSlot(1);
        else if (code === 'Digit2') this._switchWeaponSlot(2);
        else if (code === 'Digit3') this._switchWeaponSlot(3);
        else if (code === 'KeyQ') this._cycleWeapon(-1);
        else if (code === 'KeyE') this._cycleWeapon(1);
        else if (code === 'KeyR') this._startReload(this.player);
        else if (code === 'ShiftLeft' || code === 'ShiftRight') this._triggerSlide();
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
        if (e.code === 'Tab') {
          this.showExpandedLB = false;
          this.elLeaderboardModal.classList.add('hidden');
        }
      });

      this.canvas.addEventListener('mousemove', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.mouseScreenX = e.clientX - rect.left;
        this.mouseScreenY = e.clientY - rect.top;
        this._updateMouseWorld();
      });

      this.canvas.addEventListener('mousedown', (e) => {
        if (e.button === 0) {
          this.audio.unlock();
          this.mouseDown = true;
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) this.mouseDown = false;
      });

      // Mouse wheel cycles the Circular Linked List of weapons seamlessly
      this.canvas.addEventListener('wheel', (e) => {
        if (this.mode !== 'playing') return;
        e.preventDefault();
        this.audio.unlock();
        if (e.deltaY > 0) this._cycleWeapon(1);
        else if (e.deltaY < 0) this._cycleWeapon(-1);
      }, { passive: false });

      // Buttons
      this.elStartBtn.addEventListener('click', () => {
        this.audio.unlock();
        this.startMatch();
      });
      this.elRestartBtn.addEventListener('click', () => {
        this.audio.unlock();
        this.startMatch();
      });
      this.elMuteBtn.addEventListener('click', () => this._toggleMute());
      this.elXRayBtn.addEventListener('click', () => this._toggleXRay());

      // Click weapon HUD cards
      this.elWeaponSlots.addEventListener('click', (e) => {
        const card = e.target.closest('[data-slot]');
        if (!card || this.mode !== 'playing') return;
        this.audio.unlock();
        this._switchWeaponSlot(parseInt(card.getAttribute('data-slot'), 10));
      });

      this._bindTouchControls();
    }

    _bindTouchControls() {
      const stick = document.getElementById('touchStick');
      const knob = document.getElementById('touchKnob');
      const fireBtn = document.getElementById('touchFireBtn');
      const slideBtn = document.getElementById('touchSlideBtn');
      const reloadBtn = document.getElementById('touchReloadBtn');
      const cycleBtn = document.getElementById('touchCycleBtn');

      if (!stick || !knob) return;

      let activeTouchId = null;
      const maxR = 38;

      const updateStick = (clientX, clientY) => {
        const rect = stick.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const d = Math.hypot(dx, dy);
        if (d > maxR) {
          dx = (dx / d) * maxR;
          dy = (dy / d) * maxR;
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.touchMoveVec.x = dx / maxR;
        this.touchMoveVec.y = dy / maxR;
      };

      stick.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.audio.unlock();
        if (activeTouchId !== null) return;
        const t = e.changedTouches[0];
        activeTouchId = t.identifier;
        updateStick(t.clientX, t.clientY);
      }, { passive: false });

      stick.addEventListener('touchmove', (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === activeTouchId) {
            updateStick(t.clientX, t.clientY);
          }
        }
      }, { passive: false });

      const endStick = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === activeTouchId) {
            activeTouchId = null;
            this.touchMoveVec.x = 0;
            this.touchMoveVec.y = 0;
            knob.style.transform = 'translate(0px, 0px)';
          }
        }
      };
      stick.addEventListener('touchend', endStick);
      stick.addEventListener('touchcancel', endStick);

      // Canvas touch aiming
      this.canvas.addEventListener('touchmove', (e) => {
        if (this.mode !== 'playing') return;
        const rect = this.canvas.getBoundingClientRect();
        const t = e.touches[e.touches.length - 1];
        this.mouseScreenX = t.clientX - rect.left;
        this.mouseScreenY = t.clientY - rect.top;
        this._updateMouseWorld();
      }, { passive: true });

      fireBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.audio.unlock();
        this.touchFiring = true;
      }, { passive: false });
      fireBtn.addEventListener('touchend', () => { this.touchFiring = false; });
      fireBtn.addEventListener('touchcancel', () => { this.touchFiring = false; });

      slideBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.audio.unlock();
        this._triggerSlide();
      }, { passive: false });

      reloadBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this._startReload(this.player);
      }, { passive: false });

      cycleBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this._cycleWeapon(1);
      }, { passive: false });
    }

    _handleResize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.viewW = w;
      this.viewH = h;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(w * this.dpr);
      this.canvas.height = Math.floor(h * this.dpr);
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';

      // Fit entire Server Core map with breathing room for HUD bars
      const padX = 24;
      const padY = 92;
      const sx = Math.max(0.3, (w - padX) / this.grid.worldWidth);
      const sy = Math.max(0.3, (h - padY) / this.grid.worldHeight);
      this.scale = Math.min(sx, sy);
      this.offsetX = (w - this.grid.worldWidth * this.scale) * 0.5;
      this.offsetY = (h - this.grid.worldHeight * this.scale) * 0.5 + 8;

      this._updateMouseWorld();
    }

    _updateMouseWorld() {
      this.mouseWorldX = (this.mouseScreenX - this.offsetX) / this.scale;
      this.mouseWorldY = (this.mouseScreenY - this.offsetY) / this.scale;
    }

    _toggleMute() {
      const muted = this.audio.toggleMute();
      this.elMuteBtn.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
      this.elMuteBtn.classList.toggle('is-muted', muted);
    }

    _toggleXRay() {
      this.showXRay = !this.showXRay;
      this.elXRayBtn.classList.toggle('is-active', this.showXRay);
      this.elXRayBtn.textContent = this.showXRay ? 'DSA X-RAY: ON' : 'DSA X-RAY';
    }

    startMatch() {
      this._initMatchEntities();
      this.mode = 'playing';
      this.showExpandedLB = false;
      this.mouseDown = false;
      this.touchFiring = false;
      this.elMenuOverlay.classList.add('hidden');
      this.elEndOverlay.classList.add('hidden');
      this.elLeaderboardModal.classList.add('hidden');
      this.elHud.classList.remove('hidden');
      if (this.isTouch) {
        this.elTouchControls.classList.remove('hidden');
      }
      this.audio.playZoneMove();
    }

    _endMatch(playerWon) {
      this.mode = 'ended';
      this.winner = playerWon ? 'PLAYER' : 'AI';
      this.mouseDown = false;
      this.touchFiring = false;
      this.showExpandedLB = false;
      this.elLeaderboardModal.classList.add('hidden');
      this.elTouchControls.classList.add('hidden');
      this.elEndOverlay.classList.remove('hidden');

      this.elEndTitle.textContent = playerWon ? 'UPLINK COMPLETE' : 'CORE BREACHED';
      this.elEndTitle.className = 'end-title ' + (playerWon ? 'victory' : 'defeat');
      this.elEndSubtitle.textContent = playerWon
        ? 'You reached 100% Data Uplink and secured the Server Core.'
        : 'Hostile AI bots reached 100% Data Uplink first.';

      const accuracy = this.shotsFired > 0
        ? Math.round((this.shotsHit / this.shotsFired) * 100)
        : 0;

      this.elEndStats.innerHTML = `
        <div class="stat-pill"><span class="stat-k">K / D</span><span class="stat-v">${this.player.kills} / ${this.player.deaths}</span></div>
        <div class="stat-pill"><span class="stat-k">ACCURACY</span><span class="stat-v">${accuracy}%</span></div>
        <div class="stat-pill"><span class="stat-k">UPLINK</span><span class="stat-v">${Math.floor(this.playerUplink)}%</span></div>
        <div class="stat-pill"><span class="stat-k">SCORE</span><span class="stat-v">${this.player.score}</span></div>
      `;

      this._refreshLeaderboard();
      this.elEndLeaderboard.innerHTML = this._buildLeaderboardRowsHTML(true);
    }

    /* ------------------------------------------------------------------------
     * WEAPON ACTIONS ([DSA #3] Circular Linked List + [DSA #4] Ammo Stack)
     * ------------------------------------------------------------------------ */
    _switchWeaponSlot(slot) {
      if (!this.player.alive) return;
      const before = this.player.weapons.getCurrent();
      const after = this.player.weapons.selectBySlot(slot);
      if (after && after.id !== before.id) {
        this.player.reloading = false;
        this.player.reloadTimer = 0;
        this.player.fireCooldown = Math.max(this.player.fireCooldown, 0.14);
        this.audio.playSwitch();
        this._renderWeaponSlots();
      }
    }

    _cycleWeapon(dir) {
      if (!this.player.alive) return;
      const after = dir > 0 ? this.player.weapons.next() : this.player.weapons.prev();
      if (after) {
        this.player.reloading = false;
        this.player.reloadTimer = 0;
        this.player.fireCooldown = Math.max(this.player.fireCooldown, 0.14);
        this.audio.playSwitch();
        this._renderWeaponSlots();
      }
    }

    _startReload(entity) {
      if (!entity.alive || entity.reloading) return;
      const w = entity.weapons.getCurrent();
      if (w.ammo.size() >= w.ammo.capacity) return;

      // [DSA #4] Eject remaining magazine (clear stack) before refilling on completion
      entity.reloading = true;
      entity.reloadTimer = w.reloadTime;
      if (entity.isPlayer) {
        this.audio.playReloadStart();
      }
    }

    _finishReload(entity) {
      const w = entity.weapons.getCurrent();
      // [DSA #4] Push fresh rounds back onto the LIFO magazine stack
      w.ammo.fill();
      entity.reloading = false;
      entity.reloadTimer = 0;
      if (entity.isPlayer) {
        this.audio.playReloadComplete();
      }
    }

    /* ------------------------------------------------------------------------
     * CYBER-SLIDE / DASH
     * ------------------------------------------------------------------------ */
    _triggerSlide() {
      const p = this.player;
      if (!p.alive || p.slideCooldown > 0 || p.slideTimer > 0) return;

      let ix = 0;
      let iy = 0;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) iy -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) iy += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) ix -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) ix += 1;

      if (ix === 0 && iy === 0) {
        ix = Math.cos(p.angle);
        iy = Math.sin(p.angle);
      } else {
        const len = Math.hypot(ix, iy);
        ix /= len;
        iy /= len;
      }

      p.slideDirX = ix;
      p.slideDirY = iy;
      p.slideTimer = 0.24;
      p.slideCooldown = p.slideMaxCooldown;
      this.shakeMag = Math.max(this.shakeMag, 3.0);
      this.audio.playSlide();

      this._spawnBurst(p.x, p.y, COLORS.cyan, 10, 140);
    }

    /* ------------------------------------------------------------------------
     * HITSCAN FIRING (Uses [DSA #1] Bresenham Raycast + [DSA #4] AmmoStack)
     * ------------------------------------------------------------------------ */
    _fireWeapon(shooter) {
      const w = shooter.weapons.getCurrent();
      if (!shooter.alive || shooter.reloading || shooter.fireCooldown > 0) return;

      // [DSA #4] Pop one round from the LIFO Stack magazine
      const round = w.ammo.pop();
      if (!round) {
        this._startReload(shooter);
        return;
      }

      shooter.fireCooldown = w.fireRate;
      shooter.muzzleTimer = 0.06;

      if (shooter.isPlayer) {
        this.shotsFired++;
        this.shakeMag = Math.max(this.shakeMag, w.recoilShake);
        if (w.id === 'pulse_ar') this.audio.playPulseAR(0.7);
        else if (w.id === 'rail_sniper') this.audio.playRailSniper(0.85);
        else this.audio.playGlitchSMG(0.6);
      } else {
        // Quieter spatial cues for bot fire
        if (w.id === 'pulse_ar') this.audio.playPulseAR(0.2);
        else if (w.id === 'rail_sniper') this.audio.playRailSniper(0.28);
        else this.audio.playGlitchSMG(0.16);
      }

      const spreadOffset = (Math.random() - 0.5) * 2 * w.spread;
      const fireAngle = shooter.angle + spreadOffset;
      const dirX = Math.cos(fireAngle);
      const dirY = Math.sin(fireAngle);
      const muzzleX = shooter.x + dirX * (shooter.radius + 8);
      const muzzleY = shooter.y + dirY * (shooter.radius + 8);
      const endX = muzzleX + dirX * w.range;
      const endY = muzzleY + dirY * w.range;

      // [DSA #1] Bresenham's Raycasting checks walls across the 2D grid
      const rayResult = this.grid.bresenhamRaycast(
        muzzleX, muzzleY, endX, endY,
        shooter.isPlayer && this.showXRay
      );

      if (shooter.isPlayer && this.showXRay && rayResult.cells) {
        this.lastXRayCells = rayResult.cells;
      }

      const wallDist = Math.hypot(rayResult.hitX - muzzleX, rayResult.hitY - muzzleY);
      const targets = shooter.isPlayer ? this.bots : [this.player];

      // Gather hit candidates along the ray up to the wall impact distance
      const hits = [];
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        if (!t.alive || t.spawnProtect > 0) continue;
        const d = rayCircleDistance(muzzleX, muzzleY, dirX, dirY, wallDist, t.x, t.y, t.radius + 3);
        if (d !== null) {
          hits.push({ target: t, dist: d });
        }
      }
      hits.sort((a, b) => a.dist - b.dist);

      let beamEndX = rayResult.hitX;
      let beamEndY = rayResult.hitY;

      if (hits.length > 0) {
        const processCount = w.piercing ? hits.length : 1;
        for (let i = 0; i < processCount; i++) {
          const hit = hits[i];
          const hx = muzzleX + dirX * hit.dist;
          const hy = muzzleY + dirY * hit.dist;
          this._applyDamage(hit.target, shooter, w, hx, hy);
          if (!w.piercing) {
            beamEndX = hx;
            beamEndY = hy;
          }
        }
      } else if (rayResult.hitWall) {
        // Wall spark burst
        this._spawnBurst(rayResult.hitX, rayResult.hitY, w.color, w.id === 'rail_sniper' ? 12 : 5, 130);
      }

      // Render glowing laser bolt / rail beam
      this.beams.push({
        x1: muzzleX,
        y1: muzzleY,
        x2: beamEndX,
        y2: beamEndY,
        color: w.color,
        width: w.beamWidth,
        life: w.id === 'rail_sniper' ? 0.28 : 0.085,
        maxLife: w.id === 'rail_sniper' ? 0.28 : 0.085
      });

      // Auto-reload if LIFO stack is now empty
      if (w.ammo.isEmpty()) {
        this._startReload(shooter);
      }
    }

    _applyDamage(victim, attacker, weapon, hx, hy) {
      if (!victim.alive) return;

      victim.hp = Math.max(0, victim.hp - weapon.damage);
      this._spawnBurst(hx, hy, victim.color, 7, 160);

      if (attacker.isPlayer) {
        this.shotsHit++;
        this.hitmarkerTimer = 0.14;
        this.hitmarkerKill = victim.hp <= 0;
        this.audio.playHitmarker();
        this.floatingTexts.push({
          x: hx + (Math.random() - 0.5) * 14,
          y: hy - 10,
          vy: -48,
          text: String(weapon.damage),
          color: weapon.color,
          life: 0.48,
          maxLife: 0.48
        });
      }

      if (victim.isPlayer) {
        this.damageFlash = 0.45;
        this.shakeMag = Math.max(this.shakeMag, 4.5);
        this.audio.playHurt();
      }

      if (victim.hp <= 0) {
        this._handleElimination(victim, attacker, weapon);
      }
    }

    _handleElimination(victim, attacker, weapon) {
      victim.alive = false;
      victim.respawnTimer = victim.isPlayer ? 3.2 : 3.6;
      victim.deaths += 1;
      attacker.kills += 1;
      attacker.score += 10;

      // Death explosion particles
      this._spawnBurst(victim.x, victim.y, victim.color, 26, 260);
      this._spawnBurst(victim.x, victim.y, COLORS.white, 10, 180);

      if (attacker.isPlayer) {
        this.audio.playKill();
        this.shakeMag = Math.max(this.shakeMag, 7.0);
      }

      // [DSA #5] Enqueue into bounded FIFO Killfeed Queue (keeps last 4 kills)
      this.killfeed.enqueue({
        killer: attacker.name,
        killerIsPlayer: attacker.isPlayer,
        weapon: weapon.name,
        weaponColor: weapon.color,
        victim: victim.name,
        victimIsPlayer: victim.isPlayer,
        timestamp: performance.now()
      });

      this._refreshLeaderboard();
      this._renderKillfeedDOM();
    }

    /* ------------------------------------------------------------------------
     * COLLISION RESOLUTION AGAINST 2D GRID
     * ------------------------------------------------------------------------ */
    _moveWithCollision(entity, dx, dy) {
      const r = entity.radius;
      const resolveAxis = (nx, ny) => {
        const minGX = Math.floor((nx - r) / TILE_SIZE);
        const maxGX = Math.floor((nx + r) / TILE_SIZE);
        const minGY = Math.floor((ny - r) / TILE_SIZE);
        const maxGY = Math.floor((ny + r) / TILE_SIZE);

        for (let gy = minGY; gy <= maxGY; gy++) {
          for (let gx = minGX; gx <= maxGX; gx++) {
            if (this.grid.isSolid(gx, gy)) return true;
          }
        }
        return false;
      };

      if (!resolveAxis(entity.x + dx, entity.y)) {
        entity.x += dx;
      }
      if (!resolveAxis(entity.x, entity.y + dy)) {
        entity.y += dy;
      }
    }

    /* ------------------------------------------------------------------------
     * UPDATE LOOP
     * ------------------------------------------------------------------------ */
    _loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.time += dt;

      this._update(dt, now);
      this._render();

      this.rafId = requestAnimationFrame((ts) => this._loop(ts));
    }

    _update(dt, now) {
      // Decay screen juice
      this.shakeMag = Math.max(0, this.shakeMag - dt * 26);
      this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
      this.damageFlash = Math.max(0, this.damageFlash - dt * 1.6);

      // Update visual pools
      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) this.beams.splice(i, 1);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.92;
        pt.vy *= 0.92;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
      for (let i = this.ghosts.length - 1; i >= 0; i--) {
        this.ghosts[i].life -= dt;
        if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
      }

      if (this.mode !== 'playing') {
        // Gentle idle animation on menu background
        this.zoneTimer -= dt;
        if (this.zoneTimer <= 0) {
          this.zoneTimer = ZONE_DURATION;
          this.zoneIndex = (this.zoneIndex + 1) % UPLINK_ZONES.length;
        }
        return;
      }

      this._updateEntityTimers(this.player, dt);
      this._updatePlayer(dt);

      for (let i = 0; i < this.bots.length; i++) {
        this._updateEntityTimers(this.bots[i], dt);
        this._updateBot(this.bots[i], dt);
      }

      this._updateDataUplink(dt);

      // Prune expired entries from FIFO Killfeed queue
      this.killfeed.pruneExpired(now, 8500);

      // Throttled HUD DOM sync (~15Hz for crisp smooth readouts without thrash)
      this.hudTimer += dt;
      if (this.hudTimer >= 0.065) {
        this.hudTimer = 0;
        this._updateHUD();
      }
    }

    _updateEntityTimers(ent, dt) {
      ent.fireCooldown = Math.max(0, ent.fireCooldown - dt);
      ent.muzzleTimer = Math.max(0, ent.muzzleTimer - dt);
      ent.spawnProtect = Math.max(0, ent.spawnProtect - dt);
      ent.slideCooldown = Math.max(0, ent.slideCooldown - dt);

      if (ent.reloading) {
        ent.reloadTimer -= dt;
        if (ent.reloadTimer <= 0) {
          this._finishReload(ent);
        }
      }

      if (!ent.alive) {
        ent.respawnTimer -= dt;
        if (ent.respawnTimer <= 0) {
          this._respawnEntity(ent);
        }
      }
    }

    _respawnEntity(ent) {
      const spawns = ent.isPlayer ? PLAYER_SPAWNS : BOT_SPAWNS;
      const pick = spawns[Math.floor(Math.random() * spawns.length)];
      const pos = this.grid.gridToWorldCenter(pick.gx, pick.gy);
      ent.x = pos.x;
      ent.y = pos.y;
      ent.hp = ent.maxHp;
      ent.alive = true;
      ent.spawnProtect = 1.6;
      ent.reloading = false;
      ent.reloadTimer = 0;
      ent.slideTimer = 0;
      ent.weapons.toArray().forEach((w) => w.ammo.fill());
      this._spawnBurst(ent.x, ent.y, ent.color, 16, 150);
    }

    _updatePlayer(dt) {
      const p = this.player;
      if (!p.alive) return;

      // Aim toward cursor
      p.angle = Math.atan2(this.mouseWorldY - p.y, this.mouseWorldX - p.x);

      const weapon = p.weapons.getCurrent();
      const moveSpeed = p.baseSpeed * weapon.speedMult;

      if (p.slideTimer > 0) {
        // Cyber-Slide with exponential momentum decay
        p.slideTimer -= dt;
        const progress = p.slideTimer / 0.24;
        const speed = p.slideSpeed * (0.45 + 0.55 * progress);
        this._moveWithCollision(p, p.slideDirX * speed * dt, p.slideDirY * speed * dt);

        if (Math.random() < 0.75) {
          this.ghosts.push({
            x: p.x, y: p.y, angle: p.angle, color: COLORS.cyan,
            life: 0.22, maxLife: 0.22
          });
        }
      } else {
        // Fast WASD + optional mobile joystick movement
        let mx = this.touchMoveVec.x;
        let my = this.touchMoveVec.y;
        if (this.keys['KeyW'] || this.keys['ArrowUp']) my -= 1;
        if (this.keys['KeyS'] || this.keys['ArrowDown']) my += 1;
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
        if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;

        const len = Math.hypot(mx, my);
        if (len > 0) {
          mx = (mx / Math.max(1, len));
          my = (my / Math.max(1, len));
          this._moveWithCollision(p, mx * moveSpeed * dt, my * moveSpeed * dt);
        }
      }

      if (this.mouseDown || this.touchFiring) {
        this._fireWeapon(p);
      }
    }

    /**
     * Smart AI Bot controller:
     *  - Uses [DSA #2] Graph & A* Pathfinding to navigate around walls to the Data Uplink
     *  - Uses [DSA #1] Bresenham Raycasting for Line of Sight checks
     *  - Strafes tactically while engaged
     */
    _updateBot(bot, dt) {
      if (!bot.alive) return;

      const zone = UPLINK_ZONES[this.zoneIndex];
      const zoneX = zone.gx * TILE_SIZE;
      const zoneY = zone.gy * TILE_SIZE;

      // Recalculate A* path periodically
      bot.pathTimer -= dt;
      if (bot.pathTimer <= 0) {
        bot.pathTimer = 0.75 + Math.random() * 0.45;
        const startG = this.grid.worldToGrid(bot.x, bot.y);
        // Apply slight flanking tile offset so bots fan out around cover
        const goalGX = clamp(Math.round(zone.gx) + bot.flankOffset, 2, this.grid.cols - 3);
        const goalGY = clamp(Math.round(zone.gy) + (bot.flankOffset % 2), 2, this.grid.rows - 3);
        bot.path = this.navGraph.aStarSearch(startG.gx, startG.gy, goalGX, goalGY);
      }

      // Check Line of Sight to player via [DSA #1] Bresenham raycast
      const distToPlayer = Math.hypot(this.player.x - bot.x, this.player.y - bot.y);
      const canSeePlayer = this.player.alive &&
        distToPlayer < 640 &&
        this.grid.hasLineOfSight(bot.x, bot.y, this.player.x, this.player.y);

      const weapon = bot.weapons.getCurrent();
      const speed = bot.baseSpeed * weapon.speedMult;

      if (canSeePlayer) {
        bot.losTimer += dt;
        // Aim at player with slight natural jitter
        const desiredAngle = Math.atan2(this.player.y - bot.y, this.player.x - bot.x);
        const jitter = (1 - bot.skill) * 0.14 * Math.sin(this.time * 7 + bot.flankOffset);
        bot.angle = desiredAngle + jitter;

        // Fire after brief reaction time
        if (bot.losTimer > 0.25 && distToPlayer < weapon.range * 0.92) {
          this._fireWeapon(bot);
        }

        // Tactical strafe while maintaining pressure toward zone
        bot.strafeTimer -= dt;
        if (bot.strafeTimer <= 0) {
          bot.strafeTimer = 0.9 + Math.random() * 1.1;
          bot.strafeDir *= -1;
        }
        const perpX = -Math.sin(desiredAngle) * bot.strafeDir;
        const perpY = Math.cos(desiredAngle) * bot.strafeDir;
        const distToZone = Math.hypot(zoneX - bot.x, zoneY - bot.y);

        let mx = perpX * 0.72;
        let my = perpY * 0.72;
        if (distToZone > zone.radius * 0.85) {
          mx += ((zoneX - bot.x) / distToZone) * 0.55;
          my += ((zoneY - bot.y) / distToZone) * 0.55;
        }
        const mLen = Math.hypot(mx, my) || 1;
        this._moveWithCollision(bot, (mx / mLen) * speed * 0.82 * dt, (my / mLen) * speed * 0.82 * dt);
      } else {
        bot.losTimer = 0;
        // Follow A* waypoints toward the active Data Uplink zone
        if (bot.path && bot.path.length > 0) {
          const wp = bot.path[0];
          const dx = wp.x - bot.x;
          const dy = wp.y - bot.y;
          const d = Math.hypot(dx, dy);
          if (d < 16) {
            bot.path.shift();
          } else {
            const nx = dx / d;
            const ny = dy / d;
            bot.angle = Math.atan2(ny, nx);
            this._moveWithCollision(bot, nx * speed * dt, ny * speed * dt);
          }
        }
      }

      // Soft separation between bots so they don't stack on top of each other
      for (let i = 0; i < this.bots.length; i++) {
        const other = this.bots[i];
        if (other === bot || !other.alive) continue;
        const dx = bot.x - other.x;
        const dy = bot.y - other.y;
        const dSq = dx * dx + dy * dy;
        if (dSq > 0.01 && dSq < 34 * 34) {
          const d = Math.sqrt(dSq);
          const push = (34 - d) * 1.8 * dt;
          this._moveWithCollision(bot, (dx / d) * push, (dy / d) * push);
        }
      }
    }

    _updateDataUplink(dt) {
      // Rotate active hardpoint every 30 seconds
      this.zoneTimer -= dt;
      if (this.zoneTimer <= 0) {
        this.zoneTimer = ZONE_DURATION;
        this.zoneIndex = (this.zoneIndex + 1) % UPLINK_ZONES.length;
        this.audio.playZoneMove();
        // Force bots to re-path immediately to new zone
        for (let i = 0; i < this.bots.length; i++) {
          this.bots[i].pathTimer = 0;
        }
      }

      const zone = UPLINK_ZONES[this.zoneIndex];
      const zx = zone.gx * TILE_SIZE;
      const zy = zone.gy * TILE_SIZE;
      const rSq = zone.radius * zone.radius;

      const playerInside = this.player.alive && distSq(this.player.x, this.player.y, zx, zy) <= rSq;
      const botsInside = this.bots.filter((b) => b.alive && distSq(b.x, b.y, zx, zy) <= rSq);

      if (playerInside && botsInside.length > 0) {
        this.zoneState = 'CONTESTED';
      } else if (playerInside) {
        this.zoneState = 'PLAYER';
      } else if (botsInside.length > 0) {
        this.zoneState = 'BOT';
      } else {
        this.zoneState = 'IDLE';
      }

      if (this.zoneState === 'PLAYER' || this.zoneState === 'BOT') {
        this.uplinkTickAccum += dt;
        if (this.uplinkTickAccum >= UPLINK_TICK_SEC) {
          this.uplinkTickAccum -= UPLINK_TICK_SEC;
          if (this.zoneState === 'PLAYER') {
            this.playerUplink = Math.min(WIN_UPLINK, this.playerUplink + 1);
            this.player.score += 1;
            this.player.uplinkTicks += 1;
            this.audio.playUplinkTick(true);
            if (this.playerUplink >= WIN_UPLINK) {
              this._endMatch(true);
              return;
            }
          } else {
            this.botUplink = Math.min(WIN_UPLINK, this.botUplink + 1);
            // Credit the bots actively uploading the zone
            for (let i = 0; i < botsInside.length; i++) {
              botsInside[i].score += 1;
              botsInside[i].uplinkTicks += 1;
            }
            this.audio.playUplinkTick(false);
            if (this.botUplink >= WIN_UPLINK) {
              this._endMatch(false);
              return;
            }
          }
          this._refreshLeaderboard();
        }
      } else {
        this.uplinkTickAccum = 0;
      }
    }

    _spawnBurst(x, y, color, count, speed) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.75);
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color,
          size: 2 + Math.random() * 2.5,
          life: 0.22 + Math.random() * 0.25,
          maxLife: 0.45
        });
      }
    }

    /* ------------------------------------------------------------------------
     * [DSA #6] LEADERBOARD MAX-HEAP & HUD DOM SYNC
     * ------------------------------------------------------------------------ */
    _refreshLeaderboard() {
      const roster = [this.player, ...this.bots];
      this.sortedLeaderboard = this.leaderboardHeap.rankAll(roster);
    }

    _buildLeaderboardRowsHTML(includeDetails) {
      return this.sortedLeaderboard.map((c, idx) => {
        const cls = c.isPlayer ? 'lb-row is-player' : 'lb-row';
        if (includeDetails) {
          return `
            <div class="${cls}">
              <span class="lb-rank">#${idx + 1}</span>
              <span class="lb-name">${c.name}</span>
              <span class="lb-stat">${c.kills}</span>
              <span class="lb-stat">${c.deaths}</span>
              <span class="lb-stat">${c.uplinkTicks}</span>
              <span class="lb-score">${c.score}</span>
            </div>`;
        }
        return `
          <div class="${cls}">
            <span class="lb-rank">#${idx + 1}</span>
            <span class="lb-name">${c.name}</span>
            <span class="lb-kd">${c.kills}K</span>
            <span class="lb-score">${c.score}</span>
          </div>`;
      }).join('');
    }

    _renderLeaderboardDOM() {
      this.elLeaderboardMini.innerHTML = this._buildLeaderboardRowsHTML(false);
      if (this.showExpandedLB) {
        this.elLeaderboardFull.innerHTML = this._buildLeaderboardRowsHTML(true);
      }
    }

    _renderKillfeedDOM() {
      // [DSA #5] Render Queue in newest-at-bottom FIFO order
      const items = this.killfeed.toArray();
      this.elKillfeed.innerHTML = items.map((k) => {
        const kClass = k.killerIsPlayer ? 'kf-player' : 'kf-bot';
        const vClass = k.victimIsPlayer ? 'kf-player' : 'kf-bot';
        return `
          <div class="kf-item">
            <span class="${kClass}">[${k.killer}]</span>
            <span class="kf-arrow">&gt;</span>
            <span class="kf-weapon" style="color:${k.weaponColor}">[${k.weapon}]</span>
            <span class="kf-arrow">&gt;</span>
            <span class="${vClass}">[${k.victim}]</span>
          </div>`;
      }).join('');
    }

    _renderWeaponSlots() {
      const list = this.player.weapons.toArray();
      const active = this.player.weapons.getCurrent();
      this.elWeaponSlots.innerHTML = list.map((w) => {
        const isActive = w.id === active.id;
        return `
          <button type="button" class="weapon-slot ${isActive ? 'is-active' : ''}" data-slot="${w.slot}" style="--w-color:${w.color}">
            <span class="ws-key">${w.slot}</span>
            <span class="ws-name">${w.shortName}</span>
            <span class="ws-ammo">${w.ammo.size()}/${w.ammo.capacity}</span>
          </button>`;
      }).join('');
    }

    _updateHUD() {
      const zone = UPLINK_ZONES[this.zoneIndex];
      this.elPlayerUplinkVal.textContent = `${Math.floor(this.playerUplink)}%`;
      this.elPlayerUplinkBar.style.width = `${this.playerUplink}%`;
      this.elBotUplinkVal.textContent = `${Math.floor(this.botUplink)}%`;
      this.elBotUplinkBar.style.width = `${this.botUplink}%`;

      this.elZoneName.textContent = zone.name;
      this.elZoneTimer.textContent = `${Math.ceil(this.zoneTimer)}s`;
      this.elZoneStatus.textContent = this.zoneState;
      this.elZoneStatus.className = 'zone-status status-' + this.zoneState.toLowerCase();

      // Player HP
      const hpPct = (this.player.hp / this.player.maxHp) * 100;
      this.elHpBar.style.width = `${hpPct}%`;
      this.elHpVal.textContent = String(Math.ceil(this.player.hp));

      // Cyber-Slide Cooldown
      const slideReady = this.player.slideCooldown <= 0;
      const slidePct = slideReady
        ? 100
        : (1 - this.player.slideCooldown / this.player.slideMaxCooldown) * 100;
      this.elSlideBar.style.width = `${slidePct}%`;
      this.elSlideStatus.textContent = slideReady ? 'READY' : `${this.player.slideCooldown.toFixed(1)}s`;
      this.elSlideStatus.className = slideReady ? 'slide-ready' : 'slide-cd';

      // Active weapon ammo stack readout
      const w = this.player.weapons.getCurrent();
      this.elActiveWeaponName.textContent = w.name;
      this.elActiveWeaponName.style.color = w.color;
      this.elAmmoCount.textContent = String(w.ammo.size());
      this.elAmmoCap.textContent = `/ ${w.ammo.capacity}`;
      this.elReloadLabel.classList.toggle('hidden', !this.player.reloading);

      // Show up to 24 mini ammo stack pips
      const pipTotal = Math.min(w.ammo.capacity, 24);
      const filled = Math.round((w.ammo.size() / w.ammo.capacity) * pipTotal);
      let pipHTML = '';
      for (let i = 0; i < pipTotal; i++) {
        pipHTML += `<span class="ammo-pip ${i < filled ? 'filled' : ''}" style="--p-color:${w.color}"></span>`;
      }
      this.elAmmoPips.innerHTML = pipHTML;

      // Sync quick weapon slot counts
      const slotButtons = this.elWeaponSlots.querySelectorAll('.ws-ammo');
      const allWeapons = this.player.weapons.toArray();
      slotButtons.forEach((el, idx) => {
        if (allWeapons[idx]) {
          el.textContent = `${allWeapons[idx].ammo.size()}/${allWeapons[idx].ammo.capacity}`;
        }
      });

      // Respawn banner
      if (!this.player.alive && this.mode === 'playing') {
        this.elRespawnBanner.classList.remove('hidden');
        this.elRespawnTimer.textContent = this.player.respawnTimer.toFixed(1);
      } else {
        this.elRespawnBanner.classList.add('hidden');
      }

      this._renderLeaderboardDOM();
      this._renderKillfeedDOM();
    }

    /* ------------------------------------------------------------------------
     * PROCEDURAL CANVAS RENDERER
     * ------------------------------------------------------------------------ */
    _render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Deep obsidian backdrop
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Screen shake
      const shakeX = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
      const shakeY = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

      ctx.translate(this.offsetX + shakeX, this.offsetY + shakeY);
      ctx.scale(this.scale, this.scale);

      this._drawArenaFloor(ctx);
      this._drawDataUplinkZone(ctx);
      if (this.showXRay) this._drawDSAXRay(ctx);
      this._drawArenaWalls(ctx);
      this._drawGhosts(ctx);
      this._drawBeams(ctx);
      this._drawSniperLaserPreview(ctx);
      this._drawOperatives(ctx);
      this._drawParticles(ctx);
      this._drawFloatingTexts(ctx);

      ctx.restore();

      // Screen-space damage flash & custom crosshair
      if (this.damageFlash > 0) {
        ctx.save();
        ctx.scale(this.dpr, this.dpr);
        const grad = ctx.createRadialGradient(
          this.viewW * 0.5, this.viewH * 0.5, this.viewH * 0.25,
          this.viewW * 0.5, this.viewH * 0.5, this.viewW * 0.65
        );
        grad.addColorStop(0, 'rgba(255, 0, 85, 0)');
        grad.addColorStop(1, `rgba(255, 0, 85, ${this.damageFlash * 0.45})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
        ctx.restore();
      }

      if (this.mode === 'playing' && !this.isTouch) {
        this._drawCrosshair(ctx);
      }
    }

    _drawArenaFloor(ctx) {
      const ts = TILE_SIZE;
      ctx.fillStyle = COLORS.floor;
      ctx.fillRect(0, 0, this.grid.worldWidth, this.grid.worldHeight);

      // Subtle floor grid
      ctx.strokeStyle = COLORS.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= this.grid.worldWidth; x += ts) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.grid.worldHeight);
      }
      for (let y = 0; y <= this.grid.worldHeight; y += ts) {
        ctx.moveTo(0, y);
        ctx.lineTo(this.grid.worldWidth, y);
      }
      ctx.stroke();

      // Procedural Data Conduit traces (tile === 3)
      const pulse = 0.25 + 0.15 * Math.sin(this.time * 3.2);
      ctx.fillStyle = `rgba(0, 243, 255, ${pulse * 0.45})`;
      ctx.strokeStyle = `rgba(0, 243, 255, ${pulse})`;
      ctx.lineWidth = 1.5;

      for (let gy = 0; gy < this.grid.rows; gy++) {
        for (let gx = 0; gx < this.grid.cols; gx++) {
          if (this.grid.matrix[gy][gx] === 3) {
            const x = gx * ts;
            const y = gy * ts;
            ctx.fillRect(x + 8, y + 8, ts - 16, ts - 16);
            ctx.strokeRect(x + 8, y + 8, ts - 16, ts - 16);
            ctx.fillStyle = `rgba(57, 255, 20, ${pulse * 0.7})`;
            ctx.fillRect(x + ts * 0.5 - 2, y + ts * 0.5 - 2, 4, 4);
            ctx.fillStyle = `rgba(0, 243, 255, ${pulse * 0.45})`;
          }
        }
      }
    }

    _drawArenaWalls(ctx) {
      const ts = TILE_SIZE;
      for (let gy = 0; gy < this.grid.rows; gy++) {
        for (let gx = 0; gx < this.grid.cols; gx++) {
          const t = this.grid.matrix[gy][gx];
          if (t === 0 || t === 3) continue;
          const x = gx * ts;
          const y = gy * ts;

          if (t === 1) {
            // Server Rack block
            ctx.fillStyle = COLORS.rackFill;
            ctx.fillRect(x, y, ts, ts);
            ctx.fillStyle = COLORS.rackTop;
            ctx.fillRect(x + 3, y + 3, ts - 6, ts - 6);
            ctx.strokeStyle = 'rgba(0, 243, 255, 0.35)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x + 0.75, y + 0.75, ts - 1.5, ts - 1.5);

            // Rack vents
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(x + 8, y + 10, ts - 16, 4);
            ctx.fillRect(x + 8, y + 19, ts - 16, 4);
            ctx.fillRect(x + 8, y + 28, ts - 16, 4);

            // Blinking server status LEDs
            const hash = (gx * 7 + gy * 13) % 5;
            const blink = Math.sin(this.time * (2.5 + hash * 0.7) + hash) > 0;
            ctx.fillStyle = blink ? (hash === 0 ? COLORS.magenta : COLORS.cyan) : '#0e2938';
            ctx.fillRect(x + 10, y + 10, 4, 4);
            ctx.fillStyle = !blink ? COLORS.lime : '#142a18';
            ctx.fillRect(x + 17, y + 28, 4, 4);
          } else if (t === 2) {
            // Firewall glowing energy barrier
            ctx.fillStyle = COLORS.firewallFill;
            ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4);
            ctx.strokeStyle = COLORS.firewallBorder;
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 2, y + 2, ts - 4, ts - 4);

            // Diagonal firewall scan hatching
            ctx.save();
            ctx.beginPath();
            ctx.rect(x + 3, y + 3, ts - 6, ts - 6);
            ctx.clip();
            ctx.strokeStyle = 'rgba(255, 0, 85, 0.38)';
            ctx.lineWidth = 1.5;
            const shift = (this.time * 24) % 12;
            for (let i = -ts; i < ts * 2; i += 12) {
              ctx.beginPath();
              ctx.moveTo(x + i + shift, y);
              ctx.lineTo(x + i + shift - ts, y + ts);
              ctx.stroke();
            }
            ctx.restore();
          }
        }
      }
    }

    _drawDataUplinkZone(ctx) {
      const zone = UPLINK_ZONES[this.zoneIndex];
      const zx = zone.gx * TILE_SIZE;
      const zy = zone.gy * TILE_SIZE;
      const r = zone.radius;

      let baseColor = COLORS.lime;
      if (this.zoneState === 'CONTESTED') baseColor = COLORS.amber;
      else if (this.zoneState === 'BOT') baseColor = COLORS.magenta;
      else if (this.zoneState === 'PLAYER') baseColor = COLORS.cyan;

      const pulse = 0.8 + 0.2 * Math.sin(this.time * 4.5);

      ctx.save();
      ctx.translate(zx, zy);

      // Soft translucent glow fill
      const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
      grad.addColorStop(0, baseColor + '28');
      grad.addColorStop(0.75, baseColor + '14');
      grad.addColorStop(1, baseColor + '00');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Rotating dashed outer ring
      ctx.save();
      ctx.rotate(this.time * 0.35);
      ctx.setLineDash([16, 10]);
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.78 * pulse;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 30s rotation timer progress arc inside zone
      const ratio = clamp(this.zoneTimer / ZONE_DURATION, 0, 1);
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(0, 0, r - 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();

      // Center uplink label
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = baseColor;
      ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(zone.name, 0, -6);
      ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(this.zoneState === 'IDLE' ? 'UPLOAD READY' : this.zoneState, 0, 9);

      ctx.restore();
    }

    /** Optional DSA X-Ray overlay rendering live A* routes and Bresenham cells! */
    _drawDSAXRay(ctx) {
      // Draw [DSA #1] Bresenham visited cells from player's latest raycast
      if (this.lastXRayCells.length > 0) {
        ctx.fillStyle = 'rgba(0, 243, 255, 0.16)';
        ctx.strokeStyle = 'rgba(0, 243, 255, 0.45)';
        ctx.lineWidth = 1;
        for (let i = 0; i < this.lastXRayCells.length; i++) {
          const c = this.lastXRayCells[i];
          ctx.fillRect(c.gx * TILE_SIZE + 2, c.gy * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          ctx.strokeRect(c.gx * TILE_SIZE + 2, c.gy * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
      }

      // Draw [DSA #2] A* pathfinding routes for all alive AI bots
      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (!b.alive || !b.path || b.path.length === 0) continue;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 184, 0, 0.72)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        for (let j = 0; j < b.path.length; j++) {
          ctx.lineTo(b.path[j].x, b.path[j].y);
        }
        ctx.stroke();

        ctx.fillStyle = COLORS.amber;
        for (let j = 0; j < b.path.length; j++) {
          ctx.beginPath();
          ctx.arc(b.path[j].x, b.path[j].y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawSniperLaserPreview(ctx) {
      if (this.mode !== 'playing' || !this.player.alive) return;
      const w = this.player.weapons.getCurrent();
      if (!w.laserSight) return;

      const dirX = Math.cos(this.player.angle);
      const dirY = Math.sin(this.player.angle);
      const mx = this.player.x + dirX * (this.player.radius + 8);
      const my = this.player.y + dirY * (this.player.radius + 8);
      const ray = this.grid.bresenhamRaycast(mx, my, mx + dirX * w.range, my + dirY * w.range, false);

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 184, 0, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(ray.hitX, ray.hitY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Impact dot
      ctx.fillStyle = COLORS.amber;
      ctx.beginPath();
      ctx.arc(ray.hitX, ray.hitY, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawGhosts(ctx) {
      for (let i = 0; i < this.ghosts.length; i++) {
        const g = this.ghosts[i];
        const alpha = (g.life / g.maxLife) * 0.42;
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.angle);
        ctx.fillStyle = g.color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawBeams(ctx) {
      for (let i = 0; i < this.beams.length; i++) {
        const b = this.beams[i];
        const alpha = b.life / b.maxLife;
        ctx.save();
        ctx.lineCap = 'round';

        // Outer neon glow
        ctx.strokeStyle = b.color;
        ctx.globalAlpha = alpha * 0.4;
        ctx.lineWidth = b.width * 3.2;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Bright core bolt
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = alpha;
        ctx.lineWidth = b.width * 0.9;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawOperatives(ctx) {
      const list = [...this.bots, this.player];
      for (let i = 0; i < list.length; i++) {
        const ent = list[i];
        if (!ent.alive) continue;
        this._drawOperative(ctx, ent);
      }
    }

    _drawOperative(ctx, ent) {
      const w = ent.weapons.getCurrent();
      ctx.save();
      ctx.translate(ent.x, ent.y);

      // Cyber-Slide cooldown ring under player
      if (ent.isPlayer && ent.slideCooldown > 0) {
        const pct = 1 - ent.slideCooldown / ent.slideMaxCooldown;
        ctx.strokeStyle = 'rgba(0, 243, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, ent.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }

      // Spawn protection halo
      if (ent.spawnProtect > 0) {
        ctx.strokeStyle = COLORS.lime;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, ent.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Glowing directional aim-laser
      ctx.save();
      ctx.rotate(ent.angle);
      if (!ent.isPlayer || !w.laserSight) {
        ctx.strokeStyle = ent.isPlayer ? 'rgba(0, 243, 255, 0.22)' : 'rgba(255, 0, 85, 0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ent.radius + 4, 0);
        ctx.lineTo(ent.radius + 46, 0);
        ctx.stroke();
      }

      // Glowing operative hitbox ring
      ctx.shadowColor = ent.color;
      ctx.shadowBlur = ent.isPlayer ? 16 : 12;
      ctx.fillStyle = '#0c1526';
      ctx.strokeStyle = ent.color;
      ctx.lineWidth = 2.6;

      // Angular cybernetic hexagon chassis
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const a = (s * Math.PI) / 3;
        const px = Math.cos(a) * ent.radius;
        const py = Math.sin(a) * ent.radius;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Visor / core eye
      ctx.shadowBlur = 0;
      ctx.fillStyle = ent.color;
      ctx.fillRect(3, -5, 7, 10);

      // Weapon barrel
      ctx.fillStyle = '#e8f4ff';
      const barrelLen = w.id === 'rail_sniper' ? 28 : (w.id === 'pulse_ar' ? 21 : 16);
      ctx.fillRect(6, 5, barrelLen - 4, 4);
      ctx.fillStyle = w.color;
      ctx.fillRect(barrelLen - 2, 5, 5, 4);

      // Muzzle flash
      if (ent.muzzleTimer > 0) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(barrelLen + 5, 7, w.id === 'rail_sniper' ? 9 : 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = w.color;
        ctx.beginPath();
        ctx.arc(barrelLen + 7, 7, w.id === 'rail_sniper' ? 14 : 9, 0, Math.PI * 2);
        ctx.globalAlpha = 0.45;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      // Floating health bar & bot name tag
      const bw = 34;
      const bh = 4;
      const hpPct = clamp(ent.hp / ent.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(-bw * 0.5, -ent.radius - 13, bw, bh);
      ctx.fillStyle = ent.isPlayer ? COLORS.cyan : COLORS.magenta;
      ctx.fillRect(-bw * 0.5, -ent.radius - 13, bw * hpPct, bh);

      if (!ent.isPlayer) {
        ctx.fillStyle = 'rgba(232, 244, 255, 0.78)';
        ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ent.name, 0, -ent.radius - 17);
      }

      ctx.restore();
    }

    _drawParticles(ctx) {
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      }
      ctx.globalAlpha = 1;
    }

    _drawFloatingTexts(ctx) {
      ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      for (let i = 0; i < this.floatingTexts.length; i++) {
        const ft = this.floatingTexts[i];
        ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;
    }

    _drawCrosshair(ctx) {
      const x = this.mouseScreenX;
      const y = this.mouseScreenY;
      const w = this.player.weapons.getCurrent();

      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.translate(x, y);

      // Reload progress arc around crosshair
      if (this.player.reloading) {
        const pct = clamp(1 - this.player.reloadTimer / w.reloadTime, 0, 1);
        ctx.strokeStyle = COLORS.amber;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }

      // Dynamic reticle
      ctx.strokeStyle = this.hitmarkerTimer > 0 && this.hitmarkerKill ? COLORS.magenta : w.color;
      ctx.lineWidth = 1.8;
      const g = 5;
      const len = 7;
      ctx.beginPath();
      ctx.moveTo(-g - len, 0); ctx.lineTo(-g, 0);
      ctx.moveTo(g, 0); ctx.lineTo(g + len, 0);
      ctx.moveTo(0, -g - len); ctx.lineTo(0, -g);
      ctx.moveTo(0, g); ctx.lineTo(0, g + len);
      ctx.stroke();

      // Hitmarker X
      if (this.hitmarkerTimer > 0) {
        ctx.strokeStyle = this.hitmarkerKill ? COLORS.magenta : '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9, -9); ctx.lineTo(-4, -4);
        ctx.moveTo(9, -9); ctx.lineTo(4, -4);
        ctx.moveTo(-9, 9); ctx.lineTo(-4, 4);
        ctx.moveTo(9, 9); ctx.lineTo(4, 4);
        ctx.stroke();
      }

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  window.addEventListener('load', () => {
    window.cyberWarfareGame = new CyberWarfareGame();
  });
})();
