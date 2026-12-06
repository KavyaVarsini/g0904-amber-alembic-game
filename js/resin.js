/**
 * resin.js - Hardening amber-resin drip hazards, gravity-driven motion, and solid obstacle formation.
 */
(function (root) {
  'use strict';

  class ResinSystem {
    constructor() {
      this.emitters = [];
      this.droplets = [];
      this.maxDroplets = 50;
      this.totalHardened = 0;
      this.totalPurged = 0;
    }

    loadEmitters(emitterDefs) {
      this.emitters = (emitterDefs || []).map((e, idx) => ({
        id: e.id || `resin-${idx}`,
        x: e.x,
        y: e.y,
        interval: e.interval || 4.2,
        timer: e.initialDelay !== undefined ? e.initialDelay : 1.5,
        hardenTime: e.hardenTime || 1.6,
        radius: e.radius || 12,
        active: e.active !== false,
        warningProgress: 0
      }));
      this.droplets = [];
      this.totalHardened = 0;
      this.totalPurged = 0;
    }

    getHardenedObstacles() {
      return this.droplets.filter((d) => d.state === 'hardened');
    }

    getHazardStatus(alembic) {
      if (this.emitters.length === 0) return 'none';
      if (alembic && alembic.hasBlockedMechanism()) return 'blocked';
      const activeCount = this.droplets.filter((d) => d.state === 'hardened' || d.state === 'hardening').length;
      if (activeCount >= 4) return 'warning';
      return 'clear';
    }

    /**
     * Dissolve hardening/hardened/falling resin within radius of (x, y).
     * Returns count cleared.
     */
    purgeNear(x, y, radius, vaporSystem) {
      const rSq = radius * radius;
      let cleared = 0;
      for (let i = this.droplets.length - 1; i >= 0; i--) {
        const d = this.droplets[i];
        const dx = d.x - x;
        const dy = d.y - y;
        if (dx * dx + dy * dy <= rSq) {
          if (vaporSystem) {
            vaporSystem.spawnEffect(d.x, d.y, '#ffb74d', 'spark', 16);
          }
          this.droplets.splice(i, 1);
          cleared += 1;
          this.totalPurged += 1;
        }
      }
      return cleared;
    }

    update(dt, gravityVec, physics, world, alembic, vaporSystem, audio) {
      // Emitter countdown & drip release
      for (const em of this.emitters) {
        if (!em.active) continue;
        em.timer -= dt;
        em.warningProgress = em.timer < 0.85 ? Math.max(0, 1 - em.timer / 0.85) : 0;

        if (em.timer <= 0) {
          em.timer = em.interval;
          em.warningProgress = 0;

          if (this.droplets.length >= this.maxDroplets) {
            const oldestIdx = this.droplets.findIndex((d) => d.state === 'hardened');
            this.droplets.splice(oldestIdx >= 0 ? oldestIdx : 0, 1);
          }

          this.droplets.push({
            id: Math.random().toString(36).slice(2, 9),
            x: em.x,
            y: em.y,
            vx: gravityVec.x * 18,
            vy: gravityVec.y * 18,
            r: em.radius,
            state: 'falling', // 'falling' | 'hardening' | 'hardened'
            hardenTimer: 0,
            hardenTime: em.hardenTime,
            age: 0,
            wobblePhase: Math.random() * Math.PI * 2
          });

          if (audio) audio.playResinDrip();
        }
      }

      const gx = gravityVec.x;
      const gy = gravityVec.y;
      const hardened = this.getHardenedObstacles();

      for (let i = this.droplets.length - 1; i >= 0; i--) {
        const d = this.droplets[i];
        d.age += dt;
        d.wobblePhase += dt * 5;

        if (d.state === 'hardened') {
          continue;
        }

        if (d.state === 'hardening') {
          d.hardenTimer += dt;
          if (d.hardenTimer >= d.hardenTime) {
            d.state = 'hardened';
            this.totalHardened += 1;
            if (audio) audio.playResinHarden();
            if (vaporSystem) {
              vaporSystem.spawnEffect(d.x, d.y, '#c86d00', 'ring', d.r * 1.8);
            }
          }
          continue;
        }

        // 'falling' state: moves according to current gravity
        const accel = 205;
        d.vx += gx * accel * dt;
        d.vy += gy * accel * dt;

        const damp = Math.pow(0.986, dt * 60);
        d.vx *= damp;
        d.vy *= damp;

        d.x += d.vx * dt;
        d.y += d.vy * dt;

        let contacted = false;

        // World boundary collision
        if (physics.resolveWorldBounds(d, world.width, world.height, world.wallPadding || 18, 0.08)) {
          contacted = true;
        }

        // Static walls
        for (const rect of world.walls) {
          if (physics.resolveCircleRect(d, rect, 0.08, 0.4)) {
            contacted = true;
          }
        }

        // Angled segments / platforms
        for (const seg of world.segments) {
          if (physics.resolveCircleSegment(d, seg, 0.08, 0.4)) {
            contacted = true;
          }
        }

        // Dynamic baffles / gravity platforms
        if (alembic && alembic.collideDynamicObstacles(d, physics)) {
          contacted = true;
        }

        // Already hardened resin (stalagmite stacking)
        for (const obs of hardened) {
          if (obs === d) continue;
          if (physics.resolveCircleStaticCircle(d, obs, 0.05, 0.3)) {
            contacted = true;
          }
        }

        // Alembic critical nodes / pipe mouths can catch resin drips
        if (alembic && alembic.checkResinCapture(d, physics)) {
          contacted = true;
        }

        if (contacted) {
          d.vx = 0;
          d.vy = 0;
          d.state = 'hardening';
          d.hardenTimer = 0;
        }
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ResinSystem;
  } else {
    root.AmberAlembic = root.AmberAlembic || {};
    root.AmberAlembic.ResinSystem = ResinSystem;
  }
})(typeof window !== 'undefined' ? window : globalThis);
