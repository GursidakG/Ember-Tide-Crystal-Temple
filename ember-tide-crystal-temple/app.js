const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.querySelector("#score");
const crystalsEl = document.querySelector("#crystals");
const timerEl = document.querySelector("#timer");
const statusEl = document.querySelector("#statusBanner");
const progressBar = document.querySelector("#progressBar");
const startButton = document.querySelector("#startButton");
const overlayStart = document.querySelector("#overlayStart");
const resetButton = document.querySelector("#resetButton");
const soundToggle = document.querySelector("#soundToggle");
const startOverlay = document.querySelector("#startOverlay");
const overlayTitle = document.querySelector("#overlayTitle");
const overlayText = document.querySelector("#overlayText");
const heroButtons = [...document.querySelectorAll("[data-hero]")];
const settingsButton = document.querySelector("#settingsButton");
const settingsBackdrop = document.querySelector("#settingsBackdrop");
const settingsModal = document.querySelector("#settingsModal");
const settingsClose = document.querySelector("#settingsClose");
const settingsDone = document.querySelector("#settingsDone");
const restoreBindings = document.querySelector("#restoreBindings");
const settingsStatus = document.querySelector("#settingsStatus");
const bindingButtons = [...document.querySelectorAll("[data-bind-action]")];

const keys = new Set();
const controls = { left: false, right: false, jump: false };
const world = { width: 2260, height: 540, gravity: 1320 };
const bindingStorageKey = "ember-tide-key-bindings-v1";
const defaultBindings = {
  left: "ArrowLeft",
  right: "ArrowRight",
  jump: "ArrowUp",
  switch: "KeyE",
  start: "Space",
  retry: "KeyR",
  waterHero: "Digit1",
  fireHero: "Digit2",
};
const actionLabels = {
  left: "Move left",
  right: "Move right",
  jump: "Jump",
  switch: "Switch hero",
  start: "Start",
  retry: "Retry",
  waterHero: "Select Tide",
  fireHero: "Select Ember",
};
const blockedBindingCodes = new Set(["AltLeft", "AltRight", "ControlLeft", "ControlRight", "MetaLeft", "MetaRight", "ShiftLeft", "ShiftRight", "Tab", "Escape"]);

let gameState;
let lastTime = 0;
let soundOn = true;
let audioContext;
let keyBindings = loadBindings();
let pendingBinding = null;
let lastFocusedElement = null;
let settingsPausedRun = false;

const palette = {
  ink: "#151025",
  skyTop: "#80eaff",
  skyMid: "#d9fbff",
  skyBottom: "#fff0b8",
  water: "#2563eb",
  cyan: "#22d3ee",
  fire: "#f97316",
  rose: "#ec4899",
  gold: "#f59e0b",
  grass: "#36d399",
  stone: "#77513b",
  stoneTop: "#b98b63",
  portal: "#8b5cf6",
  white: "#ffffff",
};

const platforms = [
  { x: 0, y: 420, w: 310, h: 50, kind: "stone" },
  { x: 360, y: 354, w: 210, h: 36, kind: "fire" },
  { x: 640, y: 402, w: 245, h: 38, kind: "water" },
  { x: 944, y: 430, w: 250, h: 46, kind: "stone" },
  { x: 1238, y: 346, w: 230, h: 36, kind: "water" },
  { x: 1536, y: 398, w: 310, h: 38, kind: "fire" },
  { x: 1910, y: 420, w: 270, h: 50, kind: "stone" },
];

const ledges = [
  { x: 222, y: 312, w: 126, h: 28, kind: "stone" },
  { x: 704, y: 270, w: 150, h: 28, kind: "stone" },
  { x: 1042, y: 312, w: 150, h: 28, kind: "stone" },
  { x: 1362, y: 236, w: 145, h: 28, kind: "stone" },
  { x: 1712, y: 288, w: 156, h: 28, kind: "stone" },
];

const hazards = [
  { x: 314, y: 438, w: 42, h: 28, kind: "fire" },
  { x: 588, y: 414, w: 44, h: 28, kind: "water" },
  { x: 1202, y: 438, w: 42, h: 28, kind: "fire" },
  { x: 1488, y: 414, w: 44, h: 28, kind: "water" },
  { x: 1855, y: 410, w: 46, h: 30, kind: "water" },
];

const crystalSeed = [
  { x: 188, y: 358, type: "water" },
  { x: 398, y: 294, type: "fire" },
  { x: 735, y: 212, type: "water" },
  { x: 820, y: 342, type: "water" },
  { x: 1085, y: 254, type: "fire" },
  { x: 1292, y: 288, type: "water" },
  { x: 1600, y: 338, type: "fire" },
  { x: 1748, y: 230, type: "fire" },
];

function createState() {
  return {
    running: false,
    won: false,
    over: false,
    score: 0,
    collected: 0,
    time: 90,
    activeHero: "water",
    camera: 0,
    shake: 0,
    particles: [],
    player: { x: 54, y: 340, w: 42, h: 58, vx: 0, vy: 0, grounded: false, facing: 1 },
    crystals: crystalSeed.map((crystal) => ({ ...crystal, got: false, pulse: Math.random() * Math.PI * 2 })),
  };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function loadBindings() {
  try {
    const saved = JSON.parse(localStorage.getItem(bindingStorageKey));
    if (!saved || typeof saved !== "object") return { ...defaultBindings };
    return { ...defaultBindings, ...saved };
  } catch {
    return { ...defaultBindings };
  }
}

function saveBindings() {
  try {
    localStorage.setItem(bindingStorageKey, JSON.stringify(keyBindings));
  } catch {
    settingsStatus.textContent = "Bindings updated for this session. Browser storage is unavailable.";
  }
}

function keyLabel(code) {
  const labels = {
    ArrowLeft: "Left",
    ArrowRight: "Right",
    ArrowUp: "Up",
    ArrowDown: "Down",
    Space: "Space",
    Enter: "Enter",
    Backspace: "Backspace",
  };
  if (labels[code]) return labels[code];
  if (code.startsWith("Key")) return code.replace("Key", "");
  if (code.startsWith("Digit")) return code.replace("Digit", "");
  return code.replace("Numpad", "Num ");
}

function actionForCode(code) {
  return Object.keys(keyBindings).find((action) => keyBindings[action] === code);
}

function isBindingCodeAllowed(code) {
  return Boolean(code) && !blockedBindingCodes.has(code) && !code.startsWith("F");
}

function renderBindings() {
  for (const button of bindingButtons) {
    const action = button.dataset.bindAction;
    const label = keyLabel(keyBindings[action]);
    button.querySelector("kbd").textContent = pendingBinding === action ? "Press key" : label;
    button.classList.toggle("listening", pendingBinding === action);
    button.setAttribute("aria-label", `${actionLabels[action]} is bound to ${label}. Activate to change.`);
  }
}

function setSettingsStatus(message, tone = "info") {
  settingsStatus.textContent = message;
  settingsStatus.classList.toggle("error", tone === "error");
}

function beginBinding(action) {
  pendingBinding = action;
  renderBindings();
  setSettingsStatus(`Press a new key for ${actionLabels[action]}. Press Escape to cancel.`);
}

function finishBinding(code) {
  if (!pendingBinding) return;
  if (!isBindingCodeAllowed(code)) {
    setSettingsStatus("That key is reserved by the browser or system. Try another key.", "error");
    return;
  }

  const duplicateAction = actionForCode(code);
  if (duplicateAction && duplicateAction !== pendingBinding) {
    setSettingsStatus(`${keyLabel(code)} is already used for ${actionLabels[duplicateAction]}. Pick a different key.`, "error");
    return;
  }

  keyBindings[pendingBinding] = code;
  saveBindings();
  setSettingsStatus(`${actionLabels[pendingBinding]} is now bound to ${keyLabel(code)}.`);
  pendingBinding = null;
  keys.clear();
  renderBindings();
}

function openSettings() {
  lastFocusedElement = document.activeElement;
  pendingBinding = null;
  settingsPausedRun = Boolean(gameState?.running);
  if (settingsPausedRun) {
    gameState.running = false;
    statusEl.textContent = "Paused in settings.";
  }
  renderBindings();
  setSettingsStatus("Select a binding to change it.");
  settingsBackdrop.classList.remove("hidden");
  settingsBackdrop.setAttribute("aria-hidden", "false");
  settingsClose.focus();
}

function closeSettings() {
  pendingBinding = null;
  renderBindings();
  settingsBackdrop.classList.add("hidden");
  settingsBackdrop.setAttribute("aria-hidden", "true");
  keys.clear();
  if (settingsPausedRun && !gameState.over && !gameState.won) {
    gameState.running = true;
    statusEl.textContent = "Crystal route active.";
  }
  settingsPausedRun = false;
  lastFocusedElement?.focus?.();
}

function trapSettingsFocus(event) {
  if (settingsBackdrop.classList.contains("hidden") || event.key !== "Tab") return;
  const focusables = [...settingsModal.querySelectorAll("button")].filter((element) => !element.disabled);
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function actionPressed(action) {
  return keys.has(keyBindings[action]);
}

function getAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioContext;
}

function playTone(frequency, duration = 0.08, type = "sine") {
  if (!soundOn) return;
  try {
    const ac = getAudioContext();
    const oscillator = ac.createOscillator();
    const gain = ac.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.001, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, ac.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(ac.destination);
    oscillator.start();
    oscillator.stop(ac.currentTime + duration + 0.02);
  } catch {
    soundOn = false;
  }
}

function setOverlay(visible, title = "", text = "") {
  startOverlay.classList.toggle("hidden", !visible);
  if (title) overlayTitle.textContent = title;
  if (text) overlayText.textContent = text;
}

function updateHeroUI() {
  for (const button of heroButtons) {
    button.classList.toggle("active", button.dataset.hero === gameState.activeHero);
  }
}

function updateHud() {
  scoreEl.textContent = gameState.score;
  crystalsEl.textContent = `${gameState.collected}/8`;
  timerEl.textContent = Math.max(0, Math.ceil(gameState.time));
  progressBar.style.width = `${(gameState.collected / 8) * 100}%`;
  updateHeroUI();
}

function resetGame() {
  gameState = createState();
  statusEl.textContent = "The temple is waiting.";
  setOverlay(true, "Ready for the temple?", "Collect every crystal, match each hero to the right terrain, and open the portal.");
  updateHud();
  draw();
}

function startGame() {
  if (gameState.won || gameState.over) {
    gameState = createState();
  }
  gameState.running = true;
  gameState.won = false;
  gameState.over = false;
  statusEl.textContent = "Crystal route active.";
  setOverlay(false);
  updateHud();
  playTone(440, 0.08, "triangle");
  playTone(660, 0.12, "triangle");
}

function setHero(hero) {
  if (gameState.activeHero === hero) return;
  gameState.activeHero = hero;
  gameState.player.facing *= -1;
  statusEl.textContent = hero === "water" ? "Tide is active." : "Ember is active.";
  burst(gameState.player.x + 22, gameState.player.y + 30, hero === "water" ? palette.cyan : palette.gold, 12);
  playTone(hero === "water" ? 520 : 360, 0.07, "square");
  updateHud();
}

function switchHero() {
  setHero(gameState.activeHero === "water" ? "fire" : "water");
}

function lose(message) {
  if (gameState.over || gameState.won) return;
  gameState.running = false;
  gameState.over = true;
  gameState.shake = 14;
  statusEl.textContent = message;
  setOverlay(true, "Try that route again.", message);
  playTone(160, 0.18, "sawtooth");
}

function win() {
  if (gameState.won) return;
  gameState.running = false;
  gameState.won = true;
  gameState.score += Math.ceil(gameState.time) * 20;
  statusEl.textContent = "Portal open. Temple cleared.";
  setOverlay(true, "Portal unlocked.", "The full crystal set is glowing. Nice run.");
  burst(2018, 330, palette.gold, 70);
  playTone(523, 0.08, "triangle");
  playTone(784, 0.12, "triangle");
  updateHud();
}

function burst(x, y, color, amount = 16) {
  for (let i = 0; i < amount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 80 + Math.random() * 220;
    gameState.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.42 + Math.random() * 0.34,
      maxLife: 0.76,
      size: 3 + Math.random() * 5,
      color,
    });
  }
}

function resolvePlatforms(dt) {
  const player = gameState.player;
  const allPlatforms = [...platforms, ...ledges];
  player.grounded = false;

  for (const platform of allPlatforms) {
    const previousBottom = player.y + player.h - player.vy * dt;
    if (rectsOverlap(player, platform) && previousBottom <= platform.y + 8 && player.vy >= 0) {
      player.y = platform.y - player.h;
      player.vy = 0;
      player.grounded = true;

      if ((platform.kind === "fire" && gameState.activeHero !== "fire") || (platform.kind === "water" && gameState.activeHero !== "water")) {
        lose("Wrong element landing.");
      }
    }
  }
}

function update(dt) {
  for (const particle of gameState.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 360 * dt;
  }
  gameState.particles = gameState.particles.filter((particle) => particle.life > 0);
  gameState.shake = Math.max(0, gameState.shake - dt * 28);

  if (!gameState.running) return;

  const player = gameState.player;
  const moveLeft = actionPressed("left") || controls.left;
  const moveRight = actionPressed("right") || controls.right;
  const jump = actionPressed("jump") || controls.jump;

  gameState.time -= dt;
  if (gameState.time <= 0) {
    lose("The timer ran out.");
    updateHud();
    return;
  }

  player.vx = 0;
  if (moveLeft) {
    player.vx = -292;
    player.facing = -1;
  }
  if (moveRight) {
    player.vx = 292;
    player.facing = 1;
  }
  if (jump && player.grounded) {
    player.vy = -585;
    player.grounded = false;
    playTone(300, 0.05, "triangle");
  }

  player.vy += world.gravity * dt;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(0, Math.min(world.width - player.w, player.x));

  resolvePlatforms(dt);

  if (player.y > world.height + 80) {
    lose("You slipped below the temple road.");
  }

  for (const hazard of hazards) {
    if (rectsOverlap(player, hazard) && hazard.kind !== gameState.activeHero) {
      lose("Element clash on the hazard.");
    }
  }

  for (const crystal of gameState.crystals) {
    crystal.pulse += dt * 4;
    if (!crystal.got && rectsOverlap(player, { x: crystal.x, y: crystal.y, w: 34, h: 34 })) {
      crystal.got = true;
      gameState.collected += 1;
      const matched = crystal.type === gameState.activeHero;
      gameState.score += matched ? 175 : 100;
      statusEl.textContent = matched ? "Perfect crystal match." : "Crystal collected.";
      burst(crystal.x + 17, crystal.y + 17, matched ? palette.gold : palette.white, 22);
      playTone(matched ? 820 : 620, 0.08, "triangle");
    }
  }

  if (gameState.collected === 8 && player.x > 1960) {
    win();
  }

  gameState.camera = Math.max(0, Math.min(world.width - canvas.width, player.x - 310));
  updateHud();
}

function roundRect(x, y, w, h, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, palette.skyTop);
  gradient.addColorStop(0.58, palette.skyMid);
  gradient.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-gameState.camera * 0.18, 0);
  for (let i = 0; i < 10; i += 1) {
    const x = i * 260 + 70;
    const y = 76 + (i % 3) * 30;
    ctx.fillStyle = i % 2 ? "rgba(236,72,153,.22)" : "rgba(37,99,235,.2)";
    ctx.beginPath();
    ctx.moveTo(x, y - 58);
    ctx.lineTo(x + 58, y);
    ctx.lineTo(x, y + 58);
    ctx.lineTo(x - 58, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(-gameState.camera * 0.45, 0);
  for (let i = 0; i < 9; i += 1) {
    const x = i * 300 - 40;
    ctx.fillStyle = i % 2 ? "rgba(139,92,246,.26)" : "rgba(245,158,11,.28)";
    ctx.beginPath();
    ctx.moveTo(x, 430);
    ctx.lineTo(x + 150, 250);
    ctx.lineTo(x + 310, 430);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPlatform(platform) {
  if (platform.kind === "water") {
    const fill = ctx.createLinearGradient(platform.x, platform.y, platform.x, platform.y + platform.h);
    fill.addColorStop(0, palette.cyan);
    fill.addColorStop(1, palette.water);
    roundRect(platform.x, platform.y, platform.w, platform.h, 10, fill);
  } else if (platform.kind === "fire") {
    const fill = ctx.createLinearGradient(platform.x, platform.y, platform.x, platform.y + platform.h);
    fill.addColorStop(0, palette.gold);
    fill.addColorStop(0.5, palette.fire);
    fill.addColorStop(1, palette.rose);
    roundRect(platform.x, platform.y, platform.w, platform.h, 10, fill);
  } else {
    roundRect(platform.x, platform.y, platform.w, platform.h, 10, palette.stone);
    ctx.fillStyle = palette.stoneTop;
    ctx.fillRect(platform.x + 8, platform.y + 8, platform.w - 16, 7);
  }

  ctx.fillStyle = "rgba(255,255,255,.44)";
  ctx.fillRect(platform.x + 10, platform.y + 8, platform.w - 20, 5);
}

function drawHazard(hazard) {
  ctx.fillStyle = hazard.kind === "water" ? palette.cyan : palette.rose;
  ctx.beginPath();
  ctx.moveTo(hazard.x, hazard.y + hazard.h);
  for (let x = 0; x <= hazard.w; x += 10) {
    ctx.lineTo(hazard.x + x, hazard.y + (x % 20 === 0 ? 2 : hazard.h - 2));
  }
  ctx.lineTo(hazard.x + hazard.w, hazard.y + hazard.h);
  ctx.closePath();
  ctx.fill();
}

function drawCrystal(crystal) {
  if (crystal.got) return;
  const bob = Math.sin(crystal.pulse) * 5;
  const color = crystal.type === "water" ? palette.cyan : palette.gold;
  ctx.save();
  ctx.translate(crystal.x + 17, crystal.y + 17 + bob);
  ctx.rotate(Math.PI / 4);
  roundRect(-12, -12, 24, 24, 4, color);
  ctx.strokeStyle = "rgba(255,255,255,.74)";
  ctx.lineWidth = 3;
  ctx.strokeRect(-8, -8, 16, 16);
  ctx.restore();
}

function drawPortal() {
  const unlocked = gameState.collected === 8;
  const pulse = 1 + Math.sin(performance.now() / 180) * 0.05;
  const gradient = ctx.createRadialGradient(2025, 338, 8, 2025, 338, unlocked ? 78 * pulse : 48);
  gradient.addColorStop(0, palette.white);
  gradient.addColorStop(0.28, unlocked ? palette.gold : "#c4b5fd");
  gradient.addColorStop(0.68, palette.portal);
  gradient.addColorStop(1, "rgba(139,92,246,.15)");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(2025, 340, unlocked ? 54 * pulse : 38, unlocked ? 86 * pulse : 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = unlocked ? "rgba(245,158,11,.7)" : "rgba(255,255,255,.42)";
  ctx.stroke();
}

function drawPlayer() {
  const p = gameState.player;
  const isWater = gameState.activeHero === "water";
  const body = isWater ? palette.water : palette.fire;
  const accent = isWater ? palette.cyan : palette.gold;
  const lean = p.vx === 0 ? 0 : p.facing * 3;

  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
  ctx.rotate((lean * Math.PI) / 180);
  ctx.translate(-p.w / 2, -p.h / 2);
  roundRect(0, 12, p.w, p.h - 12, 14, body);
  roundRect(7, 0, p.w - 14, 31, 15, accent);
  ctx.fillStyle = palette.white;
  ctx.beginPath();
  ctx.arc(14, 18, 4.5, 0, Math.PI * 2);
  ctx.arc(28, 18, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.ink;
  ctx.beginPath();
  ctx.arc(14 + p.facing * 1.5, 18, 1.9, 0, Math.PI * 2);
  ctx.arc(28 + p.facing * 1.5, 18, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(21,16,37,.18)";
  ctx.fillRect(10, 48, 8, 10);
  ctx.fillRect(25, 48, 8, 10);
  ctx.restore();
}

function drawParticles() {
  for (const particle of gameState.particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.globalAlpha = alpha;
    roundRect(particle.x, particle.y, particle.size, particle.size, 2, particle.color);
  }
  ctx.globalAlpha = 1;
}

function drawWorld() {
  ctx.save();
  if (gameState.shake > 0) {
    ctx.translate((Math.random() - 0.5) * gameState.shake, (Math.random() - 0.5) * gameState.shake);
  }
  ctx.translate(-gameState.camera, 0);

  for (const platform of [...platforms, ...ledges]) drawPlatform(platform);
  for (const hazard of hazards) drawHazard(hazard);
  for (const crystal of gameState.crystals) drawCrystal(crystal);
  drawPortal();
  drawPlayer();
  drawParticles();

  ctx.restore();
}

function draw() {
  drawBackground();
  drawWorld();
}

function loop(time) {
  const dt = Math.min(0.033, (time - lastTime) / 1000 || 0);
  lastTime = time;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

document.addEventListener("keydown", (event) => {
  if (!settingsBackdrop.classList.contains("hidden")) {
    if (pendingBinding) {
      event.preventDefault();
      if (event.code === "Escape") {
        pendingBinding = null;
        setSettingsStatus("Binding cancelled.");
        renderBindings();
        return;
      }
      finishBinding(event.code);
      return;
    }

    if (event.code === "Escape") {
      event.preventDefault();
      closeSettings();
      return;
    }

    trapSettingsFocus(event);
    return;
  }

  const action = actionForCode(event.code);
  if (action) event.preventDefault();

  if (action === "start" && !event.repeat) startGame();
  if (action === "retry" && !event.repeat) resetGame();
  if (action === "switch" && !event.repeat) switchHero();
  if (action === "waterHero" && !event.repeat) setHero("water");
  if (action === "fireHero" && !event.repeat) setHero("fire");
  keys.add(event.code);
});

document.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

startButton.addEventListener("click", startGame);
overlayStart.addEventListener("click", startGame);
resetButton.addEventListener("click", resetGame);

soundToggle.addEventListener("click", () => {
  soundOn = !soundOn;
  soundToggle.setAttribute("aria-pressed", String(soundOn));
  statusEl.textContent = soundOn ? "Sound on." : "Sound off.";
  if (soundOn) playTone(520, 0.08, "triangle");
});

settingsButton.addEventListener("click", openSettings);
settingsClose.addEventListener("click", closeSettings);
settingsDone.addEventListener("click", closeSettings);
settingsBackdrop.addEventListener("click", (event) => {
  if (event.target === settingsBackdrop) closeSettings();
});

restoreBindings.addEventListener("click", () => {
  keyBindings = { ...defaultBindings };
  pendingBinding = null;
  saveBindings();
  keys.clear();
  renderBindings();
  setSettingsStatus("Default keyboard controls restored.");
});

for (const button of bindingButtons) {
  button.addEventListener("click", () => beginBinding(button.dataset.bindAction));
}

for (const button of heroButtons) {
  button.addEventListener("click", () => setHero(button.dataset.hero));
}

for (const button of document.querySelectorAll("[data-control]")) {
  const control = button.dataset.control;
  const begin = (event) => {
    event.preventDefault();
    if (control === "switch") {
      switchHero();
      return;
    }
    controls[control] = true;
    button.setPointerCapture?.(event.pointerId);
  };
  const end = () => {
    controls[control] = false;
  };
  button.addEventListener("pointerdown", begin);
  button.addEventListener("pointerup", end);
  button.addEventListener("pointerleave", end);
  button.addEventListener("pointercancel", end);
}

resetGame();
renderBindings();
requestAnimationFrame(loop);
