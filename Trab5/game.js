(() => {
  "use strict";
  const canvas = document.getElementById("game"), ctx = canvas.getContext("2d");
  const W = 31, H = 21, T = 30, OX = 0, OY = 0;
  const ui = { crystals: document.getElementById("crystals"), steps: document.getElementById("steps"), lives: document.getElementById("lives"), overlay: document.getElementById("overlay"), title: document.getElementById("overlay-title"), text: document.getElementById("overlay-text"), start: document.getElementById("start") };
  let map = [], player = { x: 1, y: 1 }, enemy = { x: W - 2, y: H - 2 }, crystals = [], exit = { x: W - 2, y: 1 }, collected = 0, steps = 0, lives = 3, active = false, turn = 0, seed = 1;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  // Perlin noise 2D: gradientes pseudoaleatórios nos cantos + interpolação suave.
  function hash(x, y) { let n = Math.sin(x * 127.1 + y * 311.7 + seed * .001) * 43758.5453; return n - Math.floor(n) }
  function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10) }
  function grad(ix, iy, x, y) { const a = hash(ix, iy) * Math.PI * 2; return Math.cos(a) * (x - ix) + Math.sin(a) * (y - iy) }
  function perlin(x, y) { let x0 = Math.floor(x), y0 = Math.floor(y), u = fade(x - x0), v = fade(y - y0); let a = grad(x0, y0, x, y), b = grad(x0 + 1, y0, x, y), c = grad(x0, y0 + 1, x, y), d = grad(x0 + 1, y0 + 1, x, y); let lerp = (p, q, t) => p + (q - p) * t; return lerp(lerp(a, b, u), lerp(c, d, u), v) * .9 }
  function generate() {
    seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0; map = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => {
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) return 1;
      let n = perlin(x * .19, y * .19) + .45 * perlin(x * .39 + 20, y * .39 + 20);
      return n < -.12 ? 1 : 0;
    }));
    // Área inicial e corredor central garantem um espaço jogável.
    for (let y = 1; y < 6; y++)for (let x = 1; x < 7; x++)map[y][x] = 0;
    for (let x = 2; x < W - 2; x++)map[Math.floor(H / 2)][x] = 0;
    for (let y = 3; y < H - 2; y++)map[y][Math.floor(W / 2)] = 0;
    for (let y = H - 6; y < H - 1; y++)for (let x = W - 7; x < W - 1; x++)map[y][x] = 0;
    // Garante uma rota livre e conectada até o portal no canto superior direito.
    for (let x = Math.floor(W / 2); x <= W - 3; x++)map[2][x] = 0;
    for (let y = 2; y <= Math.floor(H / 2); y++)map[y][Math.floor(W / 2)] = 0;
    map[exit.y][exit.x] = 0;
    // Conecta bolsões ao corredor usando pequenas aberturas determinísticas.
    for (let y = 2; y < H - 2; y += 4)for (let x = 2; x < W - 2; x += 5) { if (map[y][x] === 0) { map[y][Math.floor(W / 2)] = 0; } }
    player = { x: 2, y: 2 }; enemy = { x: W - 3, y: H - 3 }; exit = { x: W - 3, y: 2 };
    crystals = []; collected = 0; steps = 0; lives = 3; turn = 0;
    let attempts = 0; while (crystals.length < 5 && attempts++ < 2000) { let x = 1 + Math.floor(rand() * (W - 2)), y = 1 + Math.floor(rand() * (H - 2)); if (!map[y][x] && dist({ x, y }, player) > 5 && dist({ x, y }, enemy) > 4 && !(x === exit.x && y === exit.y) && !crystals.some(c => c.x === x && c.y === y)) crystals.push({ x, y }); }
    updateUI(); draw();
  }
  function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) }
  function walk(x, y) { return x >= 0 && x < W && y >= 0 && y < H && map[y][x] === 0 }
  function key(x, y) { return x + "," + y }
  // A*: lista aberta ordenada pela soma f=g+h; heurística Manhattan para grade ortogonal.
  function astar(start, goal) {
    let open = [{ x: start.x, y: start.y, g: 0, f: dist(start, goal) }], came = new Map(), gscore = new Map([[key(start.x, start.y), 0]]), closed = new Set();
    while (open.length) {
      open.sort((a, b) => a.f - b.f); let cur = open.shift(), ck = key(cur.x, cur.y); if (closed.has(ck)) continue; if (cur.x === goal.x && cur.y === goal.y) { let path = [cur]; while (came.has(key(path[0].x, path[0].y))) path.unshift(came.get(key(path[0].x, path[0].y))); return path; }
      closed.add(ck); for (const [dx, dy] of dirs) { let nx = cur.x + dx, ny = cur.y + dy, nk = key(nx, ny); if (!walk(nx, ny) || closed.has(nk)) continue; let ng = cur.g + 1; if (ng < (gscore.get(nk) ?? Infinity)) { came.set(nk, cur); gscore.set(nk, ng); open.push({ x: nx, y: ny, g: ng, f: ng + dist({ x: nx, y: ny }, goal) }); } }
    } return [];
  }
  function move(dx, dy) {
    if (!active) return; let nx = player.x + dx, ny = player.y + dy; if (!walk(nx, ny)) return; player.x = nx; player.y = ny; steps++; let ci = crystals.findIndex(c => c.x === nx && c.y === ny); if (ci >= 0) { crystals.splice(ci, 1); collected++; }
    if (player.x === exit.x && player.y === exit.y && collected === 5) { finish(true); return; }
    turn++; if (turn % 2 === 0) enemyTurn(); if (enemy.x === player.x && enemy.y === player.y) { lives--; if (lives <= 0) { finish(false); return; } player = { x: 2, y: 2 }; }
    updateUI(); draw();
  }
  function enemyTurn() { let path = astar(enemy, player); if (path.length > 1) { enemy = { x: path[1].x, y: path[1].y }; } }
  function updateUI() { ui.crystals.textContent = collected + " / 5"; ui.steps.textContent = steps; ui.lives.textContent = lives }
  function finish(win) { active = false; ui.title.textContent = win ? "VOCÊ ESCAPOU!" : "A SENTINELA TE ALCANÇOU"; ui.text.textContent = win ? `Você reuniu os 5 cristais em ${steps} passos e encontrou o portal.` : "Suas vidas acabaram. Gere outro dungeon e tente novamente."; ui.start.textContent = "JOGAR NOVAMENTE"; ui.overlay.classList.remove("hidden") }
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < H; y++)for (let x = 0; x < W; x++) { let px = x * T, py = y * T; if (map[y][x]) { ctx.fillStyle = "#172733"; ctx.fillRect(px, py, T, T); ctx.fillStyle = "#203744"; ctx.fillRect(px + 2, py + 2, T - 4, T - 4); ctx.fillStyle = "#294553"; ctx.fillRect(px + 5, py + 5, 3, 3) } else { ctx.fillStyle = (x + y) % 2 ? "#101e28" : "#12222d"; ctx.fillRect(px, py, T, T); ctx.strokeStyle = "#1b303b"; ctx.strokeRect(px + .5, py + .5, T - 1, T - 1); } }
    // Portal
    ctx.fillStyle = "#1c594d"; ctx.beginPath(); ctx.arc(exit.x * T + 15, exit.y * T + 15, 12, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#65f0c2"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(exit.x * T + 15, exit.y * T + 15, 8, 0, Math.PI * 2); ctx.stroke();
    crystals.forEach(c => { let x = c.x * T + 15, y = c.y * T + 15; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = "#76dfff"; ctx.shadowColor = "#76dfff"; ctx.shadowBlur = 12; ctx.fillRect(-6, -6, 12, 12); ctx.restore(); });
    // Sentinela
    ctx.fillStyle = "#ff647c"; ctx.shadowColor = "#ff647c"; ctx.shadowBlur = 15; ctx.beginPath(); ctx.arc(enemy.x * T + 15, enemy.y * T + 15, 10, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = "#38131f"; ctx.fillRect(enemy.x * T + 10, enemy.y * T + 12, 3, 3); ctx.fillRect(enemy.x * T + 17, enemy.y * T + 12, 3, 3);
    // Player
    ctx.fillStyle = "#ffe08a"; ctx.shadowColor = "#ffe08a"; ctx.shadowBlur = 13; ctx.beginPath(); ctx.arc(player.x * T + 15, player.y * T + 15, 9, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = "#513c17"; ctx.fillRect(player.x * T + 12, player.y * T + 13, 2, 2); ctx.fillRect(player.x * T + 17, player.y * T + 13, 2, 2);
  }
  function start() { generate(); active = true; ui.overlay.classList.add("hidden") }
  ui.start.addEventListener("click", start);
  window.addEventListener("keydown", e => { let k = e.key.toLowerCase(), d = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }; if (k === "r") { start(); return } if (d[k]) { e.preventDefault(); move(...d[k]) } });
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const W = 31;
  const H = 21;
  const T = 30;
  const TOTAL_CRYSTALS = 5;
  const MAX_LIVES = 3;

  const ui = {
    crystals: document.getElementById("crystals"),
    steps: document.getElementById("steps"),
    lives: document.getElementById("lives"),
    overlay: document.getElementById("overlay"),
    badge: document.getElementById("overlay-badge"),
    title: document.getElementById("overlay-title"),
    text: document.getElementById("overlay-text"),
    start: document.getElementById("start"),
    hint: document.getElementById("objective-hint")
  };

  let map = [];
  let tileDecor = [];
  let player = { x: 2, y: 2, dir: 1, hop: 0 };
  let enemy = { x: W - 3, y: H - 3, hop: 0 };
  let exit = { x: W - 3, y: 2 };
  let crystals = [];
  let particles = [];

  let collected = 0;
  let steps = 0;
  let lives = MAX_LIVES;
  let floorLevel = 1;
  let active = false;
  let turn = 0;
  let seed = 1;
  let hitFlash = 0;
  let shakeTimer = 0;
  let lastTime = 0;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Perlin noise 2D: gradientes pseudoaleatórios nos cantos + interpolação suave.
  function hash(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 0.001) * 43758.5453;
    return n - Math.floor(n);
  }

  function fade(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  function grad(ix, iy, x, y) {
    const a = hash(ix, iy) * Math.PI * 2;
    return Math.cos(a) * (x - ix) + Math.sin(a) * (y - iy);
  }

  function perlin(x, y) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const u = fade(x - x0);
    const v = fade(y - y0);
    const a = grad(x0, y0, x, y);
    const b = grad(x0 + 1, y0, x, y);
    const c = grad(x0, y0 + 1, x, y);
    const d = grad(x0 + 1, y0 + 1, x, y);
    const lerp = (p, q, t) => p + (q - p) * t;
    return lerp(lerp(a, b, u), lerp(c, d, u), v) * 0.9;
  }

  function dist(a, b) {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  }

  function walk(x, y) {
    return x >= 0 && x < W && y >= 0 && y < H && map[y][x] === 0;
  }

  function key(x, y) {
    return x + "," + y;
  }

  function getReachableCells(origin) {
    const visited = new Set([key(origin.x, origin.y)]);
    const queue = [{ x: origin.x, y: origin.y }];
    const cells = [];

    while (queue.length > 0) {
      const cur = queue.shift();
      cells.push(cur);
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const nk = key(nx, ny);
        if (walk(nx, ny) && !visited.has(nk)) {
          visited.add(nk);
          queue.push({ x: nx, y: ny });
        }
      }
    }
    return cells;
  }

  function generate() {
    seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;

    map = Array.from({ length: H }, (_, y) =>
      Array.from({ length: W }, (_, x) => {
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1) return 1;
        const n = perlin(x * 0.19, y * 0.19) + 0.45 * perlin(x * 0.39 + 20, y * 0.39 + 20);
        return n < -0.12 ? 1 : 0;
      })
    );

    // Área inicial, corredores e sala da sentinela para garantir jogabilidade.
    for (let y = 1; y < 6; y++) for (let x = 1; x < 7; x++) map[y][x] = 0;
    for (let y = 5; y <= Math.floor(H / 2); y++) map[y][4] = 0;
    for (let x = 2; x < W - 2; x++) map[Math.floor(H / 2)][x] = 0;
    for (let y = 3; y < H - 2; y++) map[y][Math.floor(W / 2)] = 0;
    for (let y = H - 6; y < H - 1; y++) for (let x = W - 7; x < W - 1; x++) map[y][x] = 0;
    for (let y = Math.floor(H / 2); y <= H - 5; y++) map[y][W - 5] = 0;

    // Rota garantida até o portal no canto superior direito.
    for (let x = Math.floor(W / 2); x <= W - 3; x++) map[2][x] = 0;
    for (let y = 2; y <= Math.floor(H / 2); y++) map[y][Math.floor(W / 2)] = 0;

    player = { x: 2, y: 2, dir: 1, hop: 0 };
    enemy = { x: W - 3, y: H - 3, hop: 0 };
    exit = { x: W - 3, y: 2 };
    map[exit.y][exit.x] = 0;

    // Variações sutis de textura para o piso e paredes.
    tileDecor = Array.from({ length: H }, (_, y) =>
      Array.from({ length: W }, (_, x) => {
        const v = hash(x * 3.7 + 11, y * 5.3 + 7);
        return {
          tone: v,
          crack: v > 0.78,
          moss: v < 0.14,
          pebble: v > 0.42 && v < 0.5
        };
      })
    );

    crystals = [];
    particles = [];
    collected = 0;
    steps = 0;
    lives = MAX_LIVES;
    turn = 0;
    hitFlash = 0;
    shakeTimer = 0;

    const reachable = getReachableCells(player).filter(
      (c) =>
        dist(c, player) > 5 &&
        dist(c, enemy) > 4 &&
        !(c.x === exit.x && c.y === exit.y)
    );

    let attempts = 0;
    while (crystals.length < TOTAL_CRYSTALS && reachable.length > 0 && attempts++ < 500) {
      const idx = Math.floor(rand() * reachable.length);
      const cand = reachable[idx];
      if (!crystals.some((c) => c.x === cand.x && c.y === cand.y)) {
        crystals.push({ x: cand.x, y: cand.y, phase: rand() * Math.PI * 2 });
      }
    }

    updateUI();
  }

  // A*: lista aberta ordenada por f = g + h com heurística Manhattan.
  function astar(start, goal) {
    const open = [{ x: start.x, y: start.y, g: 0, f: dist(start, goal) }];
    const came = new Map();
    const gscore = new Map([[key(start.x, start.y), 0]]);
    const closed = new Set();

    while (open.length) {
      open.sort((a, b) => a.f - b.f);
      const cur = open.shift();
      const ck = key(cur.x, cur.y);
      if (closed.has(ck)) continue;

      if (cur.x === goal.x && cur.y === goal.y) {
        const path = [cur];
        while (came.has(key(path[0].x, path[0].y))) {
          path.unshift(came.get(key(path[0].x, path[0].y)));
        }
        return path;
      }

      closed.add(ck);
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const nk = key(nx, ny);
        if (!walk(nx, ny) || closed.has(nk)) continue;

        const ng = cur.g + 1;
        if (ng < (gscore.get(nk) ?? Infinity)) {
          came.set(nk, cur);
          gscore.set(nk, ng);
          open.push({ x: nx, y: ny, g: ng, f: ng + dist({ x: nx, y: ny }, goal) });
        }
      }
    }
    return [];
  }

  function spawnBurst(tx, ty, color, count, speed) {
    const cx = tx * T + T / 2;
    const cy = ty * T + T / 2;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 12,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
        size: Math.random() > 0.4 ? 3 : 2,
        color
      });
    }
  }

  function move(dx, dy) {
    if (!active) return;
    if (dx !== 0) player.dir = dx > 0 ? 1 : -1;

    const nx = player.x + dx;
    const ny = player.y + dy;
    if (!walk(nx, ny)) return;

    spawnBurst(player.x, player.y, "#6e6478", 3, 20);
    player.x = nx;
    player.y = ny;
    player.hop = 1;
    steps++;

    const ci = crystals.findIndex((c) => c.x === nx && c.y === ny);
    if (ci >= 0) {
      crystals.splice(ci, 1);
      collected++;
      spawnBurst(nx, ny, "#7ee2ff", 14, 65);
      if (collected === TOTAL_CRYSTALS) {
        spawnBurst(exit.x, exit.y, "#56e38f", 18, 70);
      }
    }

    if (player.x === exit.x && player.y === exit.y && collected === TOTAL_CRYSTALS) {
      spawnBurst(exit.x, exit.y, "#56e38f", 24, 90);
      updateUI();
      finish(true);
      return;
    }

    turn++;
    if (turn % 2 === 0) {
      enemyTurn();
    }

    if (enemy.x === player.x && enemy.y === player.y) {
      lives--;
      hitFlash = 1;
      shakeTimer = 0.28;
      spawnBurst(player.x, player.y, "#e84a5f", 18, 80);

      if (lives <= 0) {
        updateUI();
        finish(false);
        return;
      }
      player.x = 2;
      player.y = 2;
      player.hop = 1;
    }

    updateUI();
  }

  function enemyTurn() {
    const path = astar(enemy, player);
    if (path.length > 1) {
      enemy.x = path[1].x;
      enemy.y = path[1].y;
      enemy.hop = 1;
    }
  }

  function updateUI() {
    ui.crystals.textContent = `${collected} / ${TOTAL_CRYSTALS}`;
    ui.steps.textContent = steps;
    ui.lives.textContent = "♥".repeat(Math.max(0, lives)) + "♡".repeat(Math.max(0, MAX_LIVES - lives));
    ui.hint.textContent =
      collected === TOTAL_CRYSTALS
        ? "Portal desperto! Alcance a saída."
        : `Objetivo: colecionar ${TOTAL_CRYSTALS - collected} cristal(is)`;
  }

  function finish(win) {
    active = false;
    if (win) {
      ui.badge.textContent = `ANDAR ${String(floorLevel).padStart(2, "0")} CONCLUÍDO`;
      ui.title.textContent = "SAÍDA ALCANÇADA";
      ui.text.textContent = `Você reuniu os ${TOTAL_CRYSTALS} cristais em ${steps} passos e atravessou o portal.`;
      floorLevel++;
    } else {
      ui.badge.textContent = "FIM DA EXPLORAÇÃO";
      ui.title.textContent = "SENTINELA TE ALCANÇOU";
      ui.text.textContent = "Suas vidas acabaram nas galerias. Gere um novo subsolo e tente outra rota.";
      floorLevel = 1;
    }
    ui.start.textContent = "JOGAR NOVAMENTE";
    ui.overlay.classList.remove("hidden");
  }

  function start() {
    generate();
    active = true;
    ui.badge.textContent = `ANDAR ${String(floorLevel).padStart(2, "0")}`;
    ui.overlay.classList.add("hidden");
  }

  // --- Renderização em Pixel Art ---

  function drawFloorTile(x, y, px, py) {
    const decor = tileDecor[y][x];
    const base = decor.tone > 0.5 ? "#1b1822" : "#18151f";
    ctx.fillStyle = base;
    ctx.fillRect(px, py, T, T);

    // Rejunte sutil de lajota
    ctx.fillStyle = "#131018";
    ctx.fillRect(px, py + T - 1, T, 1);
    ctx.fillRect(px + T - 1, py, 1, T);

    // Detalhes de pedra/musgo determinísticos
    if (decor.crack) {
      ctx.fillStyle = "#120f17";
      ctx.fillRect(px + 8, py + 10, 6, 2);
      ctx.fillRect(px + 14, py + 12, 3, 2);
    } else if (decor.pebble) {
      ctx.fillStyle = "#262130";
      ctx.fillRect(px + 6, py + 20, 3, 2);
      ctx.fillRect(px + 20, py + 8, 2, 2);
    }

    if (decor.moss) {
      ctx.fillStyle = "#253a30";
      ctx.fillRect(px + 3, py + 4, 4, 2);
      ctx.fillRect(px + 5, py + 6, 2, 2);
    }

    // Sombra projetada pela parede logo acima
    if (y > 0 && map[y - 1][x] === 1) {
      ctx.fillStyle = "rgba(7, 5, 10, 0.45)";
      ctx.fillRect(px, py, T, 6);
    }
  }

  function drawWallTile(x, y, px, py) {
    const decor = tileDecor[y][x];
    const floorBelow = y + 1 < H && map[y + 1][x] === 0;
    const floorAbove = y > 0 && map[y - 1][x] === 0;

    // Topo da parede (bloco de rocha)
    ctx.fillStyle = "#2d2738";
    ctx.fillRect(px, py, T, T);

    // Borda superior iluminada quando faz divisa com o chão acima
    if (floorAbove) {
      ctx.fillStyle = "#453d54";
      ctx.fillRect(px, py, T, 2);
    }

    // Textura sutil de pedra no topo
    ctx.fillStyle = "#241f2e";
    ctx.fillRect(px + 4, py + 5, 8, 4);
    ctx.fillRect(px + 18, py + 11, 7, 3);
    if (decor.moss) {
      ctx.fillStyle = "#2f4a3c";
      ctx.fillRect(px + 12, py + 4, 5, 3);
    }

    // Fachada frontal 2.5D quando há piso logo abaixo
    if (floorBelow) {
      ctx.fillStyle = "#4a4159";
      ctx.fillRect(px, py + T - 12, T, 2);

      ctx.fillStyle = "#1c1724";
      ctx.fillRect(px, py + T - 10, T, 10);

      // Tijolos da fachada
      ctx.fillStyle = "#120e18";
      ctx.fillRect(px, py + T - 5, T, 1);
      ctx.fillRect(px + 9, py + T - 10, 1, 5);
      ctx.fillRect(px + 22, py + T - 10, 1, 5);
      ctx.fillRect(px + 15, py + T - 5, 1, 5);
    }
  }

  function drawPortal(time) {
    const cx = exit.x * T + T / 2;
    const cy = exit.y * T + T / 2;
    const unlocked = collected >= TOTAL_CRYSTALS;

    // Pedestal de pedra octogonal
    ctx.fillStyle = "#0e0c12";
    ctx.fillRect(cx - 11, cy - 11, 22, 22);
    ctx.fillStyle = "#3a3447";
    ctx.fillRect(cx - 10, cy - 10, 20, 20);
    ctx.fillStyle = "#201b29";
    ctx.fillRect(cx - 7, cy - 7, 14, 14);

    if (unlocked) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 6);
      ctx.fillStyle = "#1d6e49";
      ctx.fillRect(cx - 7, cy - 7, 14, 14);
      ctx.fillStyle = pulse > 0.5 ? "#56e38f" : "#34b86d";
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
      ctx.fillStyle = "#c9ffe0";
      ctx.fillRect(cx - 2, cy - 2, 4, 4);

      // Runas nos cantos do altar
      ctx.fillStyle = "#56e38f";
      ctx.fillRect(cx - 9, cy - 9, 2, 2);
      ctx.fillRect(cx + 7, cy - 9, 2, 2);
      ctx.fillRect(cx - 9, cy + 7, 2, 2);
      ctx.fillRect(cx + 7, cy + 7, 2, 2);
    } else {
      ctx.fillStyle = "#1f3d33";
      ctx.fillRect(cx - 4, cy - 4, 8, 8);
      ctx.fillStyle = "#2e5c4c";
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
  }

  function drawCrystal(c, time) {
    const bob = Math.round(Math.sin(time * 4 + c.phase) * 2);
    const cx = c.x * T + T / 2;
    const cy = c.y * T + T / 2 + bob;

    // Sombra fixa no chão
    ctx.fillStyle = "rgba(6, 5, 10, 0.5)";
    ctx.fillRect(cx - 5, c.y * T + T - 6, 10, 3);

    // Contorno escuro do cristal
    ctx.fillStyle = "#0a2233";
    ctx.fillRect(cx - 2, cy - 9, 4, 18);
    ctx.fillRect(cx - 4, cy - 7, 8, 14);
    ctx.fillRect(cx - 6, cy - 4, 12, 8);

    // Corpo azul-ciano
    ctx.fillStyle = "#269fd9";
    ctx.fillRect(cx - 4, cy - 5, 8, 10);
    ctx.fillRect(cx - 2, cy - 7, 4, 14);

    // Faceta iluminada + brilho
    ctx.fillStyle = "#6ce0ff";
    ctx.fillRect(cx - 3, cy - 5, 3, 9);
    ctx.fillRect(cx - 1, cy - 7, 2, 11);

    ctx.fillStyle = "#e3fbff";
    ctx.fillRect(cx - 2, cy - 5, 2, 3);
  }

  function drawPlayer(time) {
    const hopOffset = player.hop > 0 ? -Math.round(Math.sin(player.hop * Math.PI) * 4) : 0;
    const breathe = Math.sin(time * 3.5) > 0.3 ? 0 : 1;
    const cx = player.x * T + T / 2;
    const cy = player.y * T + T / 2 + hopOffset;

    // Sombra no chão
    ctx.fillStyle = "rgba(6, 5, 10, 0.55)";
    ctx.fillRect(cx - 6, player.y * T + T - 6, 12, 3);

    // Contorno externo
    ctx.fillStyle = "#160f09";
    ctx.fillRect(cx - 6, cy - 9 + breathe, 12, 17 - breathe);
    ctx.fillRect(cx - 8, cy - 5 + breathe, 16, 11 - breathe);

    // Capa / túnica dourada
    ctx.fillStyle = "#b57c24";
    ctx.fillRect(cx - 6, cy - 3 + breathe, 12, 9 - breathe);
    ctx.fillStyle = "#e6b84c";
    ctx.fillRect(cx - 5, cy - 7 + breathe, 10, 10 - breathe);

    // Capuz e rosto sombreado
    ctx.fillStyle = "#f4d37c";
    ctx.fillRect(cx - 3, cy - 8 + breathe, 6, 2);

    ctx.fillStyle = "#2b1d14";
    ctx.fillRect(cx - 4, cy - 5 + breathe, 8, 5);

    // Olhos voltados para a direção do passo
    const eyeShift = player.dir > 0 ? 1 : -1;
    ctx.fillStyle = "#fff4d6";
    ctx.fillRect(cx - 2 + eyeShift, cy - 3 + breathe, 2, 2);
    ctx.fillRect(cx + 1 + eyeShift, cy - 3 + breathe, 2, 2);

    // Botas
    ctx.fillStyle = "#52351b";
    ctx.fillRect(cx - 4, cy + 5, 3, 3);
    ctx.fillRect(cx + 1, cy + 5, 3, 3);
  }

  function drawEnemy(time) {
    const floatY = Math.round(Math.sin(time * 5) * 2);
    const hopOffset = enemy.hop > 0 ? -Math.round(Math.sin(enemy.hop * Math.PI) * 3) : 0;
    const cx = enemy.x * T + T / 2;
    const cy = enemy.y * T + T / 2 + floatY + hopOffset;

    // Aviso de proximidade
    if (dist(player, enemy) <= 5) {
      const pulse = 0.2 + 0.15 * Math.sin(time * 9);
      ctx.fillStyle = `rgba(232, 74, 95, ${pulse})`;
      ctx.fillRect(enemy.x * T + 2, enemy.y * T + 2, T - 4, T - 4);
    }

    // Sombra no chão
    ctx.fillStyle = "rgba(6, 5, 10, 0.6)";
    ctx.fillRect(cx - 7, enemy.y * T + T - 6, 14, 3);

    // Chifres do constructo
    ctx.fillStyle = "#26080f";
    ctx.fillRect(cx - 8, cy - 11, 3, 5);
    ctx.fillRect(cx + 5, cy - 11, 3, 5);
    ctx.fillStyle = "#8f2234";
    ctx.fillRect(cx - 7, cy - 10, 2, 4);
    ctx.fillRect(cx + 5, cy - 10, 2, 4);

    // Corpo blindado
    ctx.fillStyle = "#26080f";
    ctx.fillRect(cx - 7, cy - 7, 14, 15);
    ctx.fillRect(cx - 9, cy - 4, 18, 9);

    ctx.fillStyle = "#a82438";
    ctx.fillRect(cx - 6, cy - 6, 12, 12);
    ctx.fillStyle = "#e84a5f";
    ctx.fillRect(cx - 5, cy - 5, 10, 7);

    // Visor escuro + olhos brilhantes
    ctx.fillStyle = "#1c050a";
    ctx.fillRect(cx - 5, cy - 2, 10, 4);
    ctx.fillStyle = "#ffe082";
    ctx.fillRect(cx - 4, cy - 1, 3, 2);
    ctx.fillRect(cx + 1, cy - 1, 3, 2);

    // Núcleo inferior
    ctx.fillStyle = "#ff8594";
    ctx.fillRect(cx - 2, cy + 4, 4, 2);
  }

  function drawTorchVignette(time) {
    const px = player.x * T + T / 2;
    const py = player.y * T + T / 2;
    const flicker = Math.sin(time * 11) * 6 + Math.cos(time * 7) * 4;
    const radius = 210 + flicker;

    const gradLight = ctx.createRadialGradient(px, py, 24, px, py, radius * 2.2);
    gradLight.addColorStop(0, "rgba(255, 195, 100, 0.08)");
    gradLight.addColorStop(0.35, "rgba(20, 14, 24, 0.08)");
    gradLight.addColorStop(1, "rgba(7, 5, 10, 0.42)");

    ctx.fillStyle = gradLight;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 45 * dt;

      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function render(now) {
    const time = now * 0.001;
    const dt = Math.min(0.05, lastTime ? (now - lastTime) * 0.001 : 0.016);
    lastTime = now;

    if (player.hop > 0) player.hop = Math.max(0, player.hop - dt * 8);
    if (enemy.hop > 0) enemy.hop = Math.max(0, enemy.hop - dt * 8);
    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt * 3);
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    ctx.save();
    if (shakeTimer > 0) {
      const mag = Math.ceil(shakeTimer * 18);
      ctx.translate(
        Math.round((Math.random() - 0.5) * mag),
        Math.round((Math.random() - 0.5) * mag)
      );
    }

    ctx.clearRect(-12, -12, canvas.width + 24, canvas.height + 24);

    // 1. Piso e paredes
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const px = x * T;
        const py = y * T;
        if (map[y][x] === 1) {
          drawWallTile(x, y, px, py);
        } else {
          drawFloorTile(x, y, px, py);
        }
      }
    }

    // 2. Portal, cristais, entidades
    drawPortal(time);
    for (const c of crystals) {
      drawCrystal(c, time);
    }
    drawEnemy(time);
    drawPlayer(time);

    // 3. Partículas e iluminação da tocha
    drawParticles(dt);
    drawTorchVignette(time);

    if (hitFlash > 0) {
      ctx.fillStyle = `rgba(232, 74, 95, ${hitFlash * 0.28})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.restore();
    requestAnimationFrame(render);
  }

  ui.start.addEventListener("click", start);

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    const d = {
      arrowup: [0, -1],
      w: [0, -1],
      arrowdown: [0, 1],
      s: [0, 1],
      arrowleft: [-1, 0],
      a: [-1, 0],
      arrowright: [1, 0],
      d: [1, 0]
    };

    if (!active && (k === "enter" || k === " ") && e.target !== ui.start) {
      e.preventDefault();
      start();
      return;
    }

    if (k === "r") {
      start();
      return;
    }

    if (d[k]) {
      e.preventDefault();
      move(d[k][0], d[k][1]);
    }
  });

  generate();
  requestAnimationFrame(render);
})();