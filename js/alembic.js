/**
 * alembic.js - Interactive Amber-Resin Alembic mechanisms, pipe routing, and dynamic baffles.
 */
(function (root) {
  'use strict';

  class AlembicSystem {
    constructor() {
      this.pipes = [];
      this.nodes = [];
      this.baffles = [];
      this.gravityPlatforms = [];
      this.selectedIndex = 0;
      this.blockedTimer = 0;
    }

    load(levelDef) {
      this.pipes = (levelDef.pipes || []).map((p, idx) => ({
        id: p.id || `pipe-${idx}`,
        points: p.points.map((pt) => ({ x: pt.x, y: pt.y })),
        radius: p.radius || 18,
        flowSpeed: p.flowSpeed || 135,
        open: p.open !== false,
        required: p.required !== false,
        blocked: false,
        targetNodeId: p.targetNodeId || null
      }));

      this.nodes = (levelDef.nodes || []).map((n, idx) => ({
        id: n.id || `node-${idx}`,
        type: n.type, // 'condenser' | 'valve' | 'cooler' | 'purger' | 'baffle'
        name: n.name || `Node ${idx + 1}`,
        x: n.x,
        y: n.y,
        r: n.r || 24,
        active: n.active !== undefined ? n.active : (n.type === 'condenser' ? false : true),
        accepts: n.accepts || 'any', // 'any' or array of fraction names
        outDir: n.outDir || { x: 0, y: 1 },
        outPipeId: n.outPipeId || null,
        routes: n.routes ? n.routes.map((r) => ({ ...r })) : null,
        routeIndex: n.routeIndex || 0,
        targetFlaskIds: n.targetFlaskIds || [],
        coolAmount: n.coolAmount || 24,
        cooldown: 0,
        maxCooldown: n.maxCooldown || 4.5,
        charges: n.charges !== undefined ? n.charges : Infinity,
        maxCharges: n.charges !== undefined ? n.charges : Infinity,
        purgeRadius: n.purgeRadius || 120,
        activeTimer: 0,
        condensedCount: 0,
        clogged: false,
        canClog: n.canClog !== undefined ? n.canClog : (n.type === 'condenser' || n.type === 'valve'),
        baffleId: n.baffleId || null,
        pulsePhase: Math.random() * Math.PI * 2,
        hint: n.hint || ''
      }));

      this.baffles = (levelDef.baffles || []).map((b, idx) => ({
        id: b.id || `baffle-${idx}`,
        x1: b.x1,
        y1: b.y1,
        x2: b.x2,
        y2: b.y2,
        altX1: b.altX1 !== undefined ? b.altX1 : b.x1,
        altY1: b.altY1 !== undefined ? b.altY1 : b.y1,
        altX2: b.altX2 !== undefined ? b.altX2 : b.x2,
        altY2: b.altY2 !== undefined ? b.altY2 : b.y2,
        curX1: b.x1,
        curY1: b.y1,
        curX2: b.x2,
        curY2: b.y2,
        thickness: b.thickness || 12,
        toggled: !!b.toggled
      }));

      this.gravityPlatforms = (levelDef.gravityPlatforms || []).map((gp, idx) => ({
        id: gp.id || `gplat-${idx}`,
        baseX: gp.baseX,
        baseY: gp.baseY,
        w: gp.w,
        h: gp.h,
        slideAxis: gp.slideAxis || 'x', // 'x' | 'y'
        slideRange: gp.slideRange || 70,
        offset: 0,
        x: gp.baseX,
        y: gp.baseY
      }));

      this.selectedIndex = 0;
      this.blockedTimer = 0;

      // Sync valve pipe open states
      for (const n of this.nodes) {
        if (n.type === 'valve' && n.routes) {
          this.syncValvePipes(n);
        }
      }
    }

    getPipeById(id) {
      return this.pipes.find((p) => p.id === id) || null;
    }

    getNodeById(id) {
      return this.nodes.find((n) => n.id === id) || null;
    }

    getSelectedNode() {
      if (this.nodes.length === 0) return null;
      return this.nodes[this.selectedIndex % this.nodes.length];
    }

    cycleSelection(delta) {
      if (this.nodes.length === 0) return null;
      this.selectedIndex = (this.selectedIndex + delta + this.nodes.length) % this.nodes.length;
      return this.getSelectedNode();
    }

    findNodeAt(x, y, hitPadding) {
      const pad = hitPadding !== undefined ? hitPadding : 12;
      let best = null;
      let bestDistSq = Infinity;
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        const hitR = n.r + pad;
        const dSq = (x - n.x) * (x - n.x) + (y - n.y) * (y - n.y);
        if (dSq <= hitR * hitR && dSq < bestDistSq) {
          bestDistSq = dSq;
          best = { node: n, index: i };
        }
      }
      return best;
    }

    syncValvePipes(valve) {
      if (!valve.routes) return;
      valve.routes.forEach((r, idx) => {
        if (r.pipeId) {
          const p = this.getPipeById(r.pipeId);
          if (p) p.open = idx === valve.routeIndex;
        }
      });
    }

    /**
     * Activate/toggle an interactive node.
     * Returns { validAction: boolean, message: string }.
     */
    activateNode(node, flaskSystem, resinSystem, vaporSystem, audio) {
      if (!node) return { validAction: false, message: '' };

      if (node.type === 'condenser') {
        node.active = !node.active;
        if (audio) audio.playAlembicActivate(node.active);
        if (vaporSystem) {
          vaporSystem.spawnEffect(node.x, node.y, node.active ? '#4fc3f7' : '#ffb74d', 'ring', node.r * 1.6);
        }
        return {
          validAction: true,
          message: `${node.name} ${node.active ? 'activated' : 'deactivated'}`
        };
      }

      if (node.type === 'valve') {
        if (node.routes && node.routes.length > 0) {
          node.routeIndex = (node.routeIndex + 1) % node.routes.length;
          this.syncValvePipes(node);
          const activeRoute = node.routes[node.routeIndex];
          if (audio) audio.playAlembicActivate(true);
          if (vaporSystem) {
            vaporSystem.spawnEffect(node.x, node.y, '#ffd54f', 'ring', node.r * 1.5);
          }
          return {
            validAction: true,
            message: `${node.name} switched to ${activeRoute.label || 'Route ' + (node.routeIndex + 1)}`
          };
        }
        return { validAction: false, message: '' };
      }

      if (node.type === 'cooler') {
        if (node.cooldown > 0) {
          return { validAction: false, message: `${node.name} recharging (${node.cooldown.toFixed(1)}s)` };
        }
        if (node.charges <= 0) {
          return { validAction: false, message: `${node.name} has no coolant charges left` };
        }
        if (node.charges !== Infinity) node.charges -= 1;
        node.cooldown = node.maxCooldown;
        node.activeTimer = 1.6;
        if (flaskSystem) {
          for (const fid of node.targetFlaskIds) {
            flaskSystem.applyCooling(fid, node.coolAmount);
          }
        }
        if (audio) audio.playAlembicActivate(true);
        if (vaporSystem) {
          vaporSystem.spawnEffect(node.x, node.y, '#4fc3f7', 'ring', node.r * 2.1);
        }
        return {
          validAction: true,
          message: `${node.name} cooling pulse engaged`
        };
      }

      if (node.type === 'purger') {
        if (node.cooldown > 0) {
          return { validAction: false, message: `${node.name} recharging (${node.cooldown.toFixed(1)}s)` };
        }
        node.cooldown = node.maxCooldown;
        node.activeTimer = 0.7;
        let cleared = 0;
        if (resinSystem) {
          cleared = resinSystem.purgeNear(node.x, node.y, node.purgeRadius, vaporSystem);
        }
        if (audio) audio.playAlembicActivate(true);
        if (vaporSystem) {
          vaporSystem.spawnEffect(node.x, node.y, '#7ef9ff', 'ring', node.purgeRadius);
        }
        return {
          validAction: true,
          message: cleared > 0 ? `${node.name} cleared ${cleared} resin buildup` : `${node.name} purged resin zone`
        };
      }

      if (node.type === 'baffle') {
        const b = this.baffles.find((bf) => bf.id === node.baffleId);
        if (b) {
          b.toggled = !b.toggled;
          node.active = b.toggled;
          if (audio) audio.playAlembicActivate(b.toggled);
          if (vaporSystem) {
            vaporSystem.spawnEffect(node.x, node.y, '#ffd54f', 'ring', node.r * 1.4);
          }
          return {
            validAction: true,
            message: `${node.name} shifted`
          };
        }
      }

      return { validAction: false, message: '' };
    }

    /**
     * Advance a particle traveling inside a pipe.
     * Returns true if particle stays in pipe or was handled; false if exited into open space.
     */
    advanceParticleInPipe(p, dt, gravityVec, hardenedResin, physics, vaporSystem, audio) {
      const pipe = this.getPipeById(p.pipeId);
      if (!pipe || !pipe.open || pipe.points.length < 2) {
        p.pipeId = null;
        return false;
      }

      const idx = p.pipeSeg;
      if (idx >= pipe.points.length - 1) {
        p.pipeId = null;
        return false;
      }

      const a = pipe.points[idx];
      const b = pipe.points[idx + 1];
      const segDx = b.x - a.x;
      const segDy = b.y - a.y;
      const segLen = Math.hypot(segDx, segDy);
      if (segLen < 1) {
        p.pipeSeg += 1;
        p.pipeT = 0;
        return true;
      }

      const dirX = segDx / segLen;
      const dirY = segDy / segLen;

      // Gravity alignment slightly accelerates or slows pipe flow
      const gravBoost = (dirX * gravityVec.x + dirY * gravityVec.y) * (p.kind === 'liquid' ? 55 : -15);
      const speed = Math.max(55, pipe.flowSpeed + gravBoost);

      const nextT = p.pipeT + (speed * dt) / segLen;
      const probeX = a.x + segDx * Math.min(1, nextT);
      const probeY = a.y + segDy * Math.min(1, nextT);

      // Check if hardened resin blocks this pipe segment!
      for (const res of hardenedResin) {
        if (physics.distSq(probeX, probeY, res.x, res.y) < (res.r + p.r + 3) * (res.r + p.r + 3)) {
          pipe.blocked = true;
          // Eject backward slightly out of pipe or hold
          p.vx = -dirX * 45;
          p.vy = -dirY * 45;
          p.pipeId = null;
          return false;
        }
      }

      p.pipeT = nextT;
      if (p.pipeT >= 1) {
        p.pipeSeg += 1;
        p.pipeT = 0;
        if (p.pipeSeg >= pipe.points.length - 1) {
          // Exited pipe!
          p.x = b.x;
          p.y = b.y;
          p.vx = dirX * speed;
          p.vy = dirY * speed;
          p.pipeId = null;

          // If pipe directly feeds a target node, trigger immediately
          if (pipe.targetNodeId) {
            const target = this.getNodeById(pipe.targetNodeId);
            if (target) {
              this.applyNodeToParticle(target, p, vaporSystem, audio);
            }
          }
          return true;
        }
      }

      const curA = pipe.points[p.pipeSeg];
      const curB = pipe.points[p.pipeSeg + 1];
      p.x = curA.x + (curB.x - curA.x) * p.pipeT;
      p.y = curA.y + (curB.y - curA.y) * p.pipeT;
      p.vx = (curB.x - curA.x);
      p.vy = (curB.y - curA.y);
      return true;
    }

    /**
     * Interact free-space particle with nodes and open pipe entrances.
     */
    interactWithParticle(p, physics, vaporSystem, audio) {
      // Check nodes
      for (const n of this.nodes) {
        if (n.id === p.lastNodeId && p.nodeCooldown > 0) continue;
        const captureR = n.r + p.r + 4;
        if (physics.distSq(p.x, p.y, n.x, n.y) <= captureR * captureR) {
          this.applyNodeToParticle(n, p, vaporSystem, audio);
          if (p.pipeId) return;
        }
      }

      // Check pipe entrance mouths (first point of each open pipe)
      if (!p.pipeId) {
        for (const pipe of this.pipes) {
          if (!pipe.open || pipe.blocked || pipe.points.length < 2) continue;
          const mouth = pipe.points[0];
          const enterR = pipe.radius + 4;
          if (physics.distSq(p.x, p.y, mouth.x, mouth.y) <= enterR * enterR) {
            p.pipeId = pipe.id;
            p.pipeSeg = 0;
            p.pipeT = 0;
            p.x = mouth.x;
            p.y = mouth.y;
            return;
          }
        }
      }
    }

    applyNodeToParticle(node, p, vaporSystem, audio) {
      if (node.clogged) {
        // Bounced away by hardened resin seal
        const dx = p.x - node.x;
        const dy = p.y - node.y;
        const n = Math.hypot(dx, dy) || 1;
        p.vx = (dx / n) * 65;
        p.vy = (dy / n) * 65;
        p.pipeId = null;
        return;
      }

      if (node.type === 'condenser') {
        const accepts =
          node.accepts === 'any' ||
          (Array.isArray(node.accepts) && node.accepts.includes(p.fraction));

        if (node.active && p.kind === 'vapor' && accepts) {
          p.kind = 'liquid';
          p.r = 6.5;
          p.age = 0;
          p.lastNodeId = node.id;
          p.nodeCooldown = 0.45;
          node.condensedCount += 1;
          if (vaporSystem) {
            vaporSystem.totalCondensed += 1;
            vaporSystem.spawnEffect(node.x, node.y, p.fracData.liquidColor, 'ring', 22);
          }
          if (audio) audio.playCondense();

          if (node.outPipeId) {
            const outPipe = this.getPipeById(node.outPipeId);
            if (outPipe && outPipe.open && !outPipe.blocked) {
              p.pipeId = outPipe.id;
              p.pipeSeg = 0;
              p.pipeT = 0;
              return;
            }
          }
          const dir = node.outDir || { x: 0, y: 1 };
          p.x = node.x + dir.x * (node.r + 6);
          p.y = node.y + dir.y * (node.r + 6);
          p.vx = dir.x * 115;
          p.vy = dir.y * 115;
          p.pipeId = null;
        } else if (node.outPipeId) {
          // Pass through (either uncondensed vapor when inactive, or already-condensed liquid)
          p.lastNodeId = node.id;
          p.nodeCooldown = 0.45;
          const outPipe = this.getPipeById(node.outPipeId);
          if (outPipe && outPipe.open && !outPipe.blocked) {
            p.pipeId = outPipe.id;
            p.pipeSeg = 0;
            p.pipeT = 0;
          }
        }
        return;
      }

      if (node.type === 'valve' && node.routes && node.routes.length > 0) {
        const route = node.routes[node.routeIndex];
        p.lastNodeId = node.id;
        p.nodeCooldown = 0.45;

        if (route.pipeId) {
          const rp = this.getPipeById(route.pipeId);
          if (rp && !rp.blocked) {
            rp.open = true;
            p.pipeId = rp.id;
            p.pipeSeg = 0;
            p.pipeT = 0;
            return;
          }
        }
        if (route.dir) {
          p.pipeId = null;
          p.x = node.x + route.dir.x * (node.r + 6);
          p.y = node.y + route.dir.y * (node.r + 6);
          p.vx = route.dir.x * 120;
          p.vy = route.dir.y * 120;
        }
      }
    }

    collideDynamicObstacles(body, physics) {
      let hit = false;
      for (const b of this.baffles) {
        const seg = { x1: b.curX1, y1: b.curY1, x2: b.curX2, y2: b.curY2, thickness: b.thickness };
        if (physics.resolveCircleSegment(body, seg, 0.25, 0.92)) {
          hit = true;
        }
      }
      for (const gp of this.gravityPlatforms) {
        if (physics.resolveCircleRect(body, gp, 0.25, 0.9)) {
          hit = true;
        }
      }
      return hit;
    }

    checkResinCapture(droplet, physics) {
      // Check if falling resin lands directly on a cloggable node
      for (const n of this.nodes) {
        if (!n.canClog) continue;
        if (physics.distSq(droplet.x, droplet.y, n.x, n.y) <= (n.r + droplet.r * 0.6) * (n.r + droplet.r * 0.6)) {
          return true;
        }
      }
      return false;
    }

    hasBlockedMechanism() {
      return this.nodes.some((n) => n.clogged) || this.pipes.some((p) => p.blocked);
    }

    /**
     * Evaluate whether hardened resin is sealing nodes or pipes.
     */
    evaluateResinBlockages(hardenedResin, physics) {
      for (const n of this.nodes) {
        if (!n.canClog) {
          n.clogged = false;
          continue;
        }
        n.clogged = hardenedResin.some(
          (res) => physics.distSq(res.x, res.y, n.x, n.y) <= (n.r + res.r + 2) * (n.r + res.r + 2)
        );
      }

      for (const pipe of this.pipes) {
        pipe.blocked = false;
        for (let i = 0; i < pipe.points.length - 1; i++) {
          const a = pipe.points[i];
          const b = pipe.points[i + 1];
          for (const res of hardenedResin) {
            const cp = physics.closestPointOnSegment(res.x, res.y, a.x, a.y, b.x, b.y);
            if (physics.distSq(res.x, res.y, cp.x, cp.y) <= (res.r + 7) * (res.r + 7)) {
              pipe.blocked = true;
              break;
            }
          }
          if (pipe.blocked) break;
        }
      }
    }

    /**
     * Check if all required paths are unrecoverably blocked (no purger available).
     */
    isUnrecoverablyBlocked(dt) {
      const hasPurger = this.nodes.some((n) => n.type === 'purger');
      if (hasPurger) {
        this.blockedTimer = 0;
        return false;
      }

      const condensers = this.nodes.filter((n) => n.type === 'condenser');
      const allCondensersBlocked = condensers.length > 0 && condensers.every((n) => n.clogged);

      // Check if any valve has all of its routes blocked
      const valves = this.nodes.filter((n) => n.type === 'valve' && n.routes && n.routes.length > 0);
      const anyValveAllBlocked = valves.some((v) =>
        v.routes.every((r) => {
          if (!r.pipeId) return false;
          const p = this.getPipeById(r.pipeId);
          return p && p.blocked;
        })
      );

      // Required pipes that are NOT part of a switchable valve
      const valvePipeIds = new Set();
      for (const v of valves) {
        for (const r of v.routes) {
          if (r.pipeId) valvePipeIds.add(r.pipeId);
        }
      }
      const soloRequiredBlocked = this.pipes.some(
        (p) => p.required && !valvePipeIds.has(p.id) && p.blocked
      );

      if (allCondensersBlocked || anyValveAllBlocked || soloRequiredBlocked) {
        this.blockedTimer += dt;
      } else {
        this.blockedTimer = Math.max(0, this.blockedTimer - dt * 2);
      }

      return this.blockedTimer >= 4.0;
    }

    update(dt, gravityVec, hardenedResin, physics) {
      for (const n of this.nodes) {
        n.pulsePhase += dt * 3.2;
        if (n.cooldown > 0) n.cooldown = Math.max(0, n.cooldown - dt);
        if (n.activeTimer > 0) n.activeTimer = Math.max(0, n.activeTimer - dt);
      }

      // Smoothly animate toggled baffles
      const rate = 1 - Math.exp(-12 * dt);
      for (const b of this.baffles) {
        const tx1 = b.toggled ? b.altX1 : b.x1;
        const ty1 = b.toggled ? b.altY1 : b.y1;
        const tx2 = b.toggled ? b.altX2 : b.x2;
        const ty2 = b.toggled ? b.altY2 : b.y2;
        b.curX1 += (tx1 - b.curX1) * rate;
        b.curY1 += (ty1 - b.curY1) * rate;
        b.curX2 += (tx2 - b.curX2) * rate;
        b.curY2 += (ty2 - b.curY2) * rate;
      }

      // Slide gravity-sensitive platforms along their track in response to gravityVec
      for (const gp of this.gravityPlatforms) {
        const gForce = gp.slideAxis === 'x' ? gravityVec.x : gravityVec.y;
        const targetOffset = gForce * gp.slideRange;
        gp.offset += (targetOffset - gp.offset) * (1 - Math.exp(-6 * dt));
        gp.x = gp.baseX + (gp.slideAxis === 'x' ? gp.offset : 0);
        gp.y = gp.baseY + (gp.slideAxis === 'y' ? gp.offset : 0);
      }

      this.evaluateResinBlockages(hardenedResin, physics);
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AlembicSystem;
  } else {
    root.AmberAlembic = root.AmberAlembic || {};
    root.AmberAlembic.AlembicSystem = AlembicSystem;
  }
})(typeof window !== 'undefined' ? window : globalThis);
