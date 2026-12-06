/**
 * vapor.js - Vapor fractions, sources, and particle simulation for Amber Alembic.
 */
(function (root) {
  'use strict';

  const FRACTIONS = {
    auric: {
      id: 'auric',
      name: 'Auric Vapor',
      elixirName: 'Auric Elixir',
      color: '#ffd54f',
      glow: '#ff9e1b',
      liquidColor: '#ffb300',
      liquidCore: '#fff3b0',
      buoyancy: -52,     // Lighter than air: drifts opposite to gravity
      speed: 78,
      drag: 0.985,
      heatPerDrop: 2.0,
      heatPerVapor: 5.5
    },
    crimson: {
      id: 'crimson',
      name: 'Cinnabar Vapor',
      elixirName: 'Cinnabar Elixir',
      color: '#ff6e4a',
      glow: '#ff3d2e',
      liquidColor: '#e53935',
      liquidCore: '#ffab91',
      buoyancy: 38,      // Denser: drifts gently with gravity
      speed: 68,
      drag: 0.982,
      heatPerDrop: 2.5,
      heatPerVapor: 6.5
    },
    celestial: {
      id: 'celestial',
      name: 'Ether Vapor',
      elixirName: 'Ether Elixir',
      color: '#5ce1ff',
      glow: '#29b6f6',
      liquidColor: '#00b0ff',
      liquidCore: '#e0f7fa',
      buoyancy: -82,     // Very volatile and buoyant
      speed: 96,
      drag: 0.988,
      heatPerDrop: 2.8,
      heatPerVapor: 7.5
    }
  };

  class VaporSystem {
    constructor() {
      this.sources = [];
      this.particles = [];
      this.effects = [];
      this.maxParticles = 160;
      this.totalEmitted = 0;
      this.totalCondensed = 0;
    }

    loadSources(sourceDefs) {
      this.sources = (sourceDefs || []).map((s, idx) => ({
        id: s.id || `src-${idx}`,
        x: s.x,
        y: s.y,
        dirX: s.dirX !== undefined ? s.dirX : 1,
        dirY: s.dirY !== undefined ? s.dirY : 0,
        fraction: s.fraction || 'auric',
        interval: s.interval || 0.75,
        timer: s.initialDelay !== undefined ? s.initialDelay : 0.25,
        speed: s.speed || FRACTIONS[s.fraction || 'auric'].speed,
        active: s.active !== false,
        spread: s.spread !== undefined ? s.spread : 0.22,
        pipeId: s.pipeId || null
      }));
      this.particles = [];
      this.effects = [];
      this.totalEmitted = 0;
      this.totalCondensed = 0;
    }

    spawnParticle(opts) {
      if (this.particles.length >= this.maxParticles) {
        // Remove oldest vapor particle first, otherwise oldest particle
        const idx = this.particles.findIndex((p) => p.kind === 'vapor');
        this.particles.splice(idx >= 0 ? idx : 0, 1);
      }

      const frac = FRACTIONS[opts.fraction || 'auric'];
      const p = {
        id: Math.random().toString(36).slice(2, 9),
        kind: opts.kind || 'vapor', // 'vapor' | 'liquid'
        fraction: opts.fraction || 'auric',
        x: opts.x,
        y: opts.y,
        vx: opts.vx || 0,
        vy: opts.vy || 0,
        r: opts.r || (opts.kind === 'liquid' ? 6.5 : 7),
        age: 0,
        maxAge: opts.maxAge || (opts.kind === 'liquid' ? 24 : 18),
        pipeId: opts.pipeId || null,
        pipeSeg: 0,
        pipeT: 0,
        swirlPhase: Math.random() * Math.PI * 2,
        lastNodeId: opts.lastNodeId || null,
        nodeCooldown: 0.2,
        trail: [],
        fracData: frac,
        alive: true
      };
      this.particles.push(p);
      return p;
    }

    spawnEffect(x, y, color, kind, radius) {
      this.effects.push({
        x, y,
        color: color || '#ffd54f',
        kind: kind || 'ring',
        r: radius || 18,
        age: 0,
        maxAge: kind === 'spark' ? 0.45 : 0.55,
        vx: (Math.random() - 0.5) * 60,
        vy: (Math.random() - 0.5) * 60
      });
    }

    update(dt, gravityVec, physics, world, alembic, resinSystem, flaskSystem, audio) {
      // Emit vapor from active sources
      for (const src of this.sources) {
        if (!src.active) continue;
        src.timer -= dt;
        if (src.timer <= 0) {
          src.timer = src.interval;
          const baseAngle = Math.atan2(src.dirY, src.dirX);
          const jitter = (Math.random() - 0.5) * src.spread;
          const ang = baseAngle + jitter;
          const p = this.spawnParticle({
            kind: 'vapor',
            fraction: src.fraction,
            x: src.x,
            y: src.y,
            vx: Math.cos(ang) * src.speed,
            vy: Math.sin(ang) * src.speed,
            pipeId: src.pipeId
          });
          if (p) this.totalEmitted += 1;
          if (audio && Math.random() < 0.35) {
            audio.playVaporMove();
          }
        }
      }

      const gx = gravityVec.x;
      const gy = gravityVec.y;
      const hardenedResin = resinSystem ? resinSystem.getHardenedObstacles() : [];

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.age += dt;
        if (p.nodeCooldown > 0) p.nodeCooldown -= dt;

        if (p.age >= p.maxAge || !p.alive) {
          this.particles.splice(i, 1);
          continue;
        }

        // Save short trail
        if (p.trail.length === 0 || physics.distSq(p.x, p.y, p.trail[p.trail.length - 1].x, p.trail[p.trail.length - 1].y) > 16) {
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > 6) p.trail.shift();
        }

        const frac = p.fracData;

        // If traveling inside an alembic pipe
        if (p.pipeId && alembic) {
          const handled = alembic.advanceParticleInPipe(p, dt, gravityVec, hardenedResin, physics, this, audio);
          if (handled) continue;
        }

        // Free-space physics
        if (p.kind === 'vapor') {
          // Buoyancy relative to current gravity + gentle thermal swirl
          p.swirlPhase += dt * 4.2;
          const swirlX = Math.cos(p.swirlPhase) * 26;
          const swirlY = Math.sin(p.swirlPhase * 1.13) * 26;
          p.vx += (gx * frac.buoyancy + swirlX) * dt;
          p.vy += (gy * frac.buoyancy + swirlY) * dt;

          const damp = Math.pow(frac.drag, dt * 60);
          p.vx *= damp;
          p.vy *= damp;

          // Clamp max vapor speed
          const maxV = 155;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > maxV) {
            p.vx = (p.vx / spd) * maxV;
            p.vy = (p.vy / spd) * maxV;
          }
        } else {
          // Condensed liquid droplet strongly follows gravity!
          const gAccel = 260;
          p.vx += gx * gAccel * dt;
          p.vy += gy * gAccel * dt;

          const damp = Math.pow(0.994, dt * 60);
          p.vx *= damp;
          p.vy *= damp;

          const maxV = 340;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > maxV) {
            p.vx = (p.vx / spd) * maxV;
            p.vy = (p.vy / spd) * maxV;
          }
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Collide with world walls & platforms
        physics.resolveWorldBounds(p, world.width, world.height, world.wallPadding || 18, p.kind === 'vapor' ? 0.65 : 0.25);

        for (const rect of world.walls) {
          physics.resolveCircleRect(p, rect, p.kind === 'vapor' ? 0.6 : 0.28, 0.94);
        }

        for (const seg of world.segments) {
          physics.resolveCircleSegment(p, seg, p.kind === 'vapor' ? 0.6 : 0.28, 0.95);
        }

        // Collide with active dynamic baffles & gravity platforms
        if (alembic) {
          alembic.collideDynamicObstacles(p, physics);
        }

        // Collide with hardened resin obstacles
        for (const res of hardenedResin) {
          physics.resolveCircleStaticCircle(p, res, p.kind === 'vapor' ? 0.55 : 0.22, 0.85);
        }

        // Interact with Alembic nodes and open pipe mouths
        if (alembic) {
          alembic.interactWithParticle(p, physics, this, audio);
        }

        // Check Flask collection
        if (flaskSystem && p.alive) {
          const collected = flaskSystem.tryCollectParticle(p, physics, this, audio);
          if (collected) {
            p.alive = false;
            this.particles.splice(i, 1);
          }
        }
      }

      // Update transient visual effects
      for (let i = this.effects.length - 1; i >= 0; i--) {
        const ef = this.effects[i];
        ef.age += dt;
        if (ef.kind === 'spark') {
          ef.x += ef.vx * dt;
          ef.y += ef.vy * dt;
        }
        if (ef.age >= ef.maxAge) {
          this.effects.splice(i, 1);
        }
      }
    }
  }

  VaporSystem.FRACTIONS = FRACTIONS;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = VaporSystem;
  } else {
    root.AmberAlembic = root.AmberAlembic || {};
    root.AmberAlembic.VaporSystem = VaporSystem;
  }
})(typeof window !== 'undefined' ? window : globalThis);
