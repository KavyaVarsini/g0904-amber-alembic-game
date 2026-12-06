'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const Physics = require('../js/physics.js');
const GravitySystem = require('../js/gravity.js');
const VaporSystem = require('../js/vapor.js');
const FlaskSystem = require('../js/flasks.js');
const ResinSystem = require('../js/resin.js');
const AlembicSystem = require('../js/alembic.js');
const LEVELS = require('../js/levels.js');
const UIManager = require('../js/ui.js');
const AmberAlembicGame = require('../js/game.js');

function createHeadlessGame(ui) {
  return new AmberAlembicGame({
    Physics,
    GravitySystem,
    VaporSystem,
    FlaskSystem,
    ResinSystem,
    AlembicSystem,
    levels: LEVELS,
    audio: null,
    ui: ui || null,
    canvas: null
  });
}

function stepGame(game, seconds, dt = 1 / 60) {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    if (game.status !== 'playing') break;
    game.update(dt);
  }
}

test('Gravity rotates clockwise after exactly 5 valid player actions and resets counter', () => {
  const g = new GravitySystem();
  assert.equal(g.getCurrentDirection().name, 'DOWN');
  assert.equal(g.actionCount, 0);

  for (let i = 1; i <= 4; i++) {
    const res = g.registerValidAction();
    assert.equal(res.rotated, false);
    assert.equal(g.actionCount, i);
    assert.equal(g.getCurrentDirection().name, 'DOWN');
  }

  // 5th action triggers DOWN -> LEFT
  const r5 = g.registerValidAction();
  assert.equal(r5.rotated, true);
  assert.equal(g.actionCount, 0);
  assert.equal(g.getCurrentDirection().name, 'LEFT');

  // Next 5 actions -> UP -> RIGHT -> DOWN
  for (let i = 0; i < 5; i++) g.registerValidAction();
  assert.equal(g.getCurrentDirection().name, 'UP');
  for (let i = 0; i < 5; i++) g.registerValidAction();
  assert.equal(g.getCurrentDirection().name, 'RIGHT');
  for (let i = 0; i < 5; i++) g.registerValidAction();
  assert.equal(g.getCurrentDirection().name, 'DOWN');
});

test('Invalid actions (clicking empty space or cooling on cooldown) do not advance gravity counter', () => {
  const game = createHeadlessGame();
  game.loadLevel(1);
  assert.equal(game.gravity.actionCount, 0);

  // Click empty space
  game.handleCanvasClick(50, 50);
  assert.equal(game.gravity.actionCount, 0);

  // Trigger cooler once (valid) -> 1/5
  const r1 = game.triggerNode('cool1');
  assert.equal(r1.validAction, true);
  assert.equal(game.gravity.actionCount, 1);

  // Trigger cooler again immediately while on cooldown (invalid) -> stays 1/5
  const r2 = game.triggerNode('cool1');
  assert.equal(r2.validAction, false);
  assert.equal(game.gravity.actionCount, 1);
});

test('Vapor fractions behave differently and condensation nodes convert vapor to liquid', () => {
  const vs = new VaporSystem();
  const auric = vs.spawnParticle({ kind: 'vapor', fraction: 'auric', x: 200, y: 300, vx: 0, vy: 0 });
  const crimson = vs.spawnParticle({ kind: 'vapor', fraction: 'crimson', x: 200, y: 300, vx: 0, vy: 0 });
  assert.ok(VaporSystem.FRACTIONS.auric.buoyancy < 0);
  assert.ok(VaporSystem.FRACTIONS.crimson.buoyancy > 0);

  const world = { width: 1000, height: 620, wallPadding: 20, walls: [], segments: [] };
  for (let i = 0; i < 30; i++) {
    vs.update(1 / 60, { x: 0, y: 1 }, Physics, world, null, null, null, null);
  }
  // Auric rises against Down gravity; Crimson drifts downward
  assert.ok(auric.y < 300, `Expected auric y < 300, got ${auric.y}`);
  assert.ok(crimson.y > 300, `Expected crimson y > 300, got ${crimson.y}`);
});

test('Flask temperature, cooling, purity, and overheat Game Over work accurately', () => {
  const game = createHeadlessGame();
  game.loadLevel(1);
  const flask = game.flasks.flasks[0];

  // Collect 4 pure liquid drops and 1 wrong drop -> purity check
  game.flasks.absorbParticle(flask, { kind: 'liquid', fraction: 'auric', fracData: VaporSystem.FRACTIONS.auric });
  game.flasks.absorbParticle(flask, { kind: 'liquid', fraction: 'auric', fracData: VaporSystem.FRACTIONS.auric });
  game.flasks.absorbParticle(flask, { kind: 'liquid', fraction: 'auric', fracData: VaporSystem.FRACTIONS.auric });
  game.flasks.absorbParticle(flask, { kind: 'liquid', fraction: 'auric', fracData: VaporSystem.FRACTIONS.auric });
  assert.equal(game.flasks.getPurity(flask), 100);

  game.flasks.absorbParticle(flask, { kind: 'vapor', fraction: 'auric', fracData: VaporSystem.FRACTIONS.auric });
  assert.ok(game.flasks.getPurity(flask) < 100);

  // Cooling decreases temperature
  flask.temp = 80;
  game.triggerNode('cool1');
  stepGame(game, 2.0);
  assert.ok(flask.temp < 65, `Expected cooled temp < 65, got ${flask.temp}`);

  // Overheating >= 100 triggers Game Over
  flask.temp = 101;
  game.update(1 / 60);
  assert.equal(game.status, 'gameover');
});

test('Resin droplets follow gravity, harden into solid obstacles, and block particles until purged', () => {
  const game = createHeadlessGame();
  game.loadLevel(4); // Level 4 has resin emitters and purgers
  const em = game.resin.emitters[0];
  em.timer = 0.01;

  // Step 0.5s so droplet spawns and falls downward
  stepGame(game, 0.5);
  assert.ok(game.resin.droplets.length >= 1);
  const drop = game.resin.droplets[0];
  assert.ok(drop.y > em.y, 'Resin droplet should move downward with Down gravity');

  // Force droplet to impact and harden
  drop.state = 'hardening';
  drop.hardenTimer = drop.hardenTime - 0.02;
  stepGame(game, 0.1);
  assert.equal(drop.state, 'hardened');

  // Solid collision against hardened resin pushes particle out
  const testBody = { x: drop.x, y: drop.y - drop.r - 2, vx: 0, vy: 40, r: 6 };
  const hit = Physics.resolveCircleStaticCircle(testBody, drop, 0.3, 0.9);
  assert.ok(hit !== null, 'Hardened resin must collide solidly');

  // Purger clears hardened resin near it
  drop.x = game.alembic.getNodeById('purge-l').x + 10;
  drop.y = game.alembic.getNodeById('purge-l').y + 10;
  game.triggerNode('purge-l');
  assert.ok(!game.resin.droplets.includes(drop), 'Resin purger must dissolve hardened resin');
});

test('Restart resets every game variable including gravity, timers, flasks, and resin', () => {
  const game = createHeadlessGame();
  game.loadLevel(2);
  game.triggerNode('v1');
  game.triggerNode('c1');
  game.triggerNode('c2');
  game.triggerNode('v1');
  game.triggerNode('v1'); // 5th action -> LEFT
  assert.equal(game.gravity.getCurrentDirection().name, 'LEFT');
  stepGame(game, 3.0);
  assert.ok(game.elapsedTime > 2.5);

  game.restartLevel();
  assert.equal(game.status, 'playing');
  assert.equal(game.elapsedTime, 0);
  assert.equal(game.gravity.getCurrentDirection().name, 'DOWN');
  assert.equal(game.gravity.actionCount, 0);
  assert.equal(game.resin.droplets.length, 0);
  assert.equal(game.vapor.particles.length, 0);
  assert.equal(game.flasks.flasks[0].collected, 0);
});

test('Level unlocking and progress persistence work via localStorage', () => {
  const store = {};
  global.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); }
  };

  const ui = new UIManager(LEVELS, null);
  assert.equal(ui.progress.unlockedLevel, 1);

  ui.recordLevelCompletion(1, { score: 3500, purity: 100, time: 18 });
  assert.equal(ui.progress.unlockedLevel, 2);

  const uiReloaded = new UIManager(LEVELS, null);
  assert.equal(uiReloaded.progress.unlockedLevel, 2);
  assert.equal(uiReloaded.progress.completed[1].bestScore, 3500);

  delete global.localStorage;
});

test('Level 1 (Amber Awakening) is solvable to victory', () => {
  const game = createHeadlessGame();
  game.loadLevel(1);
  game.triggerNode('c1'); // Activate Auric Condenser
  game.triggerNode('v1'); // Switch Intake Valve to Condenser
  stepGame(game, 25);
  assert.equal(game.status, 'victory', `Expected Level 1 victory, got ${game.status}`);
  assert.equal(game.flasks.getOverallPurity(), 100);
});

test('Level 2 (Resin Pressure Chamber) is solvable to victory', () => {
  const game = createHeadlessGame();
  game.loadLevel(2);
  // Switch to shielded Lower Bypass & activate Lower Condenser
  game.triggerNode('v1'); // Lower Bypass
  game.triggerNode('c2'); // Activate Lower Condenser
  // Periodically cool if needed
  for (let t = 0; t < 35; t += 1) {
    if (game.status !== 'playing') break;
    if (game.flasks.flasks[0].temp > 70) {
      game.triggerNode('cool1');
    }
    stepGame(game, 1);
  }
  assert.equal(game.status, 'victory', `Expected Level 2 victory, got ${game.status}`);
});

test('Level 3 (Twin Elixir Laboratory) is solvable to victory', () => {
  const game = createHeadlessGame();
  game.loadLevel(3);
  game.triggerNode('vb'); // Switch Cinnabar Valve off cross-link onto Cinnabar Line
  game.triggerNode('ca'); // Activate Auric Condenser
  game.triggerNode('cb'); // Activate Cinnabar Condenser

  for (let t = 0; t < 40; t += 1) {
    if (game.status !== 'playing') break;
    if (game.flasks.getFlaskById('fa').temp > 70) game.triggerNode('cool-a');
    if (game.flasks.getFlaskById('fb').temp > 70) game.triggerNode('cool-b');
    stepGame(game, 1);
  }
  assert.equal(game.status, 'victory', `Expected Level 3 victory, got ${game.status}`);
});

test('Level 4 (The Rotating Amber Vault) is solvable to victory', () => {
  const game = createHeadlessGame();
  game.loadLevel(4);
  game.triggerNode('c4-1'); // Activate Stage 1 Auric Coil
  game.triggerNode('c4-3'); // Activate Ether Condenser
  game.triggerNode('v4-1'); // Switch Ether Diverter to Ether Coil

  for (let t = 0; t < 45; t += 1) {
    if (game.status !== 'playing') break;
    if (t % 5 === 4) {
      game.triggerNode('purge-l');
      game.triggerNode('purge-r');
    }
    if (game.flasks.getFlaskById('f4-a').temp > 70) game.triggerNode('cool4-1');
    if (game.flasks.getFlaskById('f4-c').temp > 70) game.triggerNode('cool4-2');
    stepGame(game, 1);
  }
  assert.equal(game.status, 'victory', `Expected Level 4 victory, got ${game.status}`);
});

test('Level 5 (Grand Amber Crucible) is solvable to victory within time limit', () => {
  const game = createHeadlessGame();
  game.loadLevel(5);
  // Activate all 3 chambers first, then open all 3 intake valves
  game.triggerNode('c5-a');
  game.triggerNode('c5-b');
  game.triggerNode('c5-c');
  game.triggerNode('v5-a');
  game.triggerNode('v5-b');
  game.triggerNode('v5-c');

  for (let t = 0; t < 90; t += 1) {
    if (game.status !== 'playing') break;
    if (t % 6 === 5) {
      game.triggerNode('purge5-l');
      game.triggerNode('purge5-r');
    }
    const fa = game.flasks.getFlaskById('f5-a');
    const fb = game.flasks.getFlaskById('f5-b');
    const fc = game.flasks.getFlaskById('f5-c');
    if (fa.temp > 72 || fb.temp > 72) game.triggerNode('cool5-l');
    if (fb.temp > 72 || fc.temp > 72) game.triggerNode('cool5-r');
    stepGame(game, 1);
  }
  assert.equal(game.status, 'victory', `Expected Level 5 victory, got ${game.status} (elapsed=${game.elapsedTime.toFixed(1)}s)`);
});

test('Gravity-sensitive platforms shift when gravity rotates in Level 4', () => {
  const game = createHeadlessGame();
  game.loadLevel(4);
  const gp1 = game.alembic.gravityPlatforms[0];
  const baseX = gp1.baseX;
  stepGame(game, 0.5);
  assert.equal(Math.round(gp1.x), baseX);

  // 5 valid actions -> gravity LEFT (x = -1)
  for (let i = 0; i < 5; i++) game.triggerNode('c4-1');
  assert.equal(game.gravity.getCurrentDirection().name, 'LEFT');
  stepGame(game, 1.0);
  assert.ok(gp1.x < baseX - 20, `Expected gp1 to slide left under LEFT gravity, x=${gp1.x}, baseX=${baseX}`);
});

test('Level 3 cross-contamination reduces purity when Cinnabar Valve is left on Cross-Link', () => {
  const game = createHeadlessGame();
  game.loadLevel(3);
  game.triggerNode('ca'); // Activate Auric Condenser, leave vb on Cross-Link!
  stepGame(game, 9.0);
  const fa = game.flasks.getFlaskById('fa');
  assert.ok(fa.contaminated > 0, 'Expected cross-contaminated Cinnabar vapor/drops in Auric flask');
  assert.ok(game.flasks.getPurity(fa) < 100, 'Expected purity < 100 due to cross-contamination');
});

test('Unrecoverable resin blockage triggers Game Over when all paths are sealed without a purger', () => {
  const game = createHeadlessGame();
  game.loadLevel(2);
  const c1 = game.alembic.getNodeById('c1');
  const c2 = game.alembic.getNodeById('c2');
  // Place hardened resin directly on both condensers
  game.resin.droplets.push(
    { x: c1.x, y: c1.y, r: 12, state: 'hardened', hardenTimer: 2, hardenTime: 1.6, age: 3, wobblePhase: 0 },
    { x: c2.x, y: c2.y, r: 12, state: 'hardened', hardenTimer: 2, hardenTime: 1.6, age: 3, wobblePhase: 0 }
  );
  stepGame(game, 5.0);
  assert.equal(game.status, 'gameover', 'Expected Alembic Obstructed Game Over when all condensers are sealed');
});

test('Touch hit detection expands forgivingly and selects the nearest node', () => {
  const game = createHeadlessGame();
  game.loadLevel(1);
  const c1 = game.alembic.getNodeById('c1');
  // Tap 32px away from center (outside c1.r=26, but well within touch hitPadding=38)
  const missMouse = game.alembic.findNodeAt(c1.x + 48, c1.y, 12);
  assert.equal(missMouse, null);
  const hitTouch = game.alembic.findNodeAt(c1.x + 48, c1.y, 38);
  assert.ok(hitTouch && hitTouch.node.id === 'c1');
});
