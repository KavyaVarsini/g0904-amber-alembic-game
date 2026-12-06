/**
 * physics.js - Custom 2D physics, vector math, and collision detection for Amber Alembic.
 * Works identically in browser (window.AmberAlembic) and Node.js tests (module.exports).
 */
(function (root) {
  'use strict';

  const Physics = {
    clamp(val, min, max) {
      return val < min ? min : val > max ? max : val;
    },

    lerp(a, b, t) {
      return a + (b - a) * t;
    },

    distSq(x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      return dx * dx + dy * dy;
    },

    dist(x1, y1, x2, y2) {
      return Math.hypot(x2 - x1, y2 - y1);
    },

    dot(ax, ay, bx, by) {
      return ax * bx + ay * by;
    },

    normalize(x, y) {
      const len = Math.hypot(x, y);
      if (len < 1e-8) return { x: 0, y: 0, len: 0 };
      return { x: x / len, y: y / len, len };
    },

    /**
     * Closest point on line segment AB to point P.
     */
    closestPointOnSegment(px, py, ax, ay, bx, by) {
      const abx = bx - ax;
      const aby = by - ay;
      const abLenSq = abx * abx + aby * aby;
      if (abLenSq < 1e-8) {
        return { x: ax, y: ay, t: 0 };
      }
      const t = Physics.clamp(((px - ax) * abx + (py - ay) * aby) / abLenSq, 0, 1);
      return {
        x: ax + abx * t,
        y: ay + aby * t,
        t
      };
    },

    /**
     * Resolve circle collision against an axis-aligned rectangle (AABB).
     * Returns collision info or null.
     */
    resolveCircleRect(body, rect, restitution, friction) {
      const cx = Physics.clamp(body.x, rect.x, rect.x + rect.w);
      const cy = Physics.clamp(body.y, rect.y, rect.y + rect.h);
      let dx = body.x - cx;
      let dy = body.y - cy;
      let dSq = dx * dx + dy * dy;

      if (dSq > body.r * body.r) return null;

      let nx = 0;
      let ny = 0;
      let penetration = 0;

      if (dSq < 1e-8) {
        // Circle center is inside the rect; push out via nearest edge
        const left = body.x - rect.x;
        const right = rect.x + rect.w - body.x;
        const top = body.y - rect.y;
        const bottom = rect.y + rect.h - body.y;
        const minEdge = Math.min(left, right, top, bottom);
        if (minEdge === left) { nx = -1; ny = 0; penetration = left + body.r; }
        else if (minEdge === right) { nx = 1; ny = 0; penetration = right + body.r; }
        else if (minEdge === top) { nx = 0; ny = -1; penetration = top + body.r; }
        else { nx = 0; ny = 1; penetration = bottom + body.r; }
      } else {
        const d = Math.sqrt(dSq);
        nx = dx / d;
        ny = dy / d;
        penetration = body.r - d;
      }

      body.x += nx * penetration;
      body.y += ny * penetration;

      const vn = body.vx * nx + body.vy * ny;
      if (vn < 0) {
        const bounce = restitution !== undefined ? restitution : 0.35;
        const fric = friction !== undefined ? friction : 0.92;
        const tx = -ny;
        const ty = nx;
        const vt = body.vx * tx + body.vy * ty;
        const newVn = -vn * bounce;
        const newVt = vt * fric;
        body.vx = nx * newVn + tx * newVt;
        body.vy = ny * newVn + ty * newVt;
      }

      return { nx, ny, penetration };
    },

    /**
     * Resolve circle collision against a capsule/thick line segment (angled wall/platform).
     * Returns collision info or null.
     */
    resolveCircleSegment(body, seg, restitution, friction) {
      const halfThick = (seg.thickness || 10) * 0.5;
      const closest = Physics.closestPointOnSegment(body.x, body.y, seg.x1, seg.y1, seg.x2, seg.y2);
      const dx = body.x - closest.x;
      const dy = body.y - closest.y;
      const minDist = body.r + halfThick;
      const dSq = dx * dx + dy * dy;

      if (dSq >= minDist * minDist) return null;

      let nx, ny, d;
      if (dSq < 1e-8) {
        const sdx = seg.x2 - seg.x1;
        const sdy = seg.y2 - seg.y1;
        const norm = Physics.normalize(-sdy, sdx);
        nx = norm.x;
        ny = norm.y;
        d = 0;
      } else {
        d = Math.sqrt(dSq);
        nx = dx / d;
        ny = dy / d;
      }

      const penetration = minDist - d;
      body.x += nx * penetration;
      body.y += ny * penetration;

      const vn = body.vx * nx + body.vy * ny;
      if (vn < 0) {
        const bounce = restitution !== undefined ? restitution : 0.35;
        const fric = friction !== undefined ? friction : 0.94;
        const tx = -ny;
        const ty = nx;
        const vt = body.vx * tx + body.vy * ty;
        const newVn = -vn * bounce;
        const newVt = vt * fric;
        body.vx = nx * newVn + tx * newVt;
        body.vy = ny * newVn + ty * newVt;
      }

      return { nx, ny, penetration, contactX: closest.x, contactY: closest.y };
    },

    /**
     * Resolve circle collision against a static solid circle (e.g., hardened resin obstacle).
     */
    resolveCircleStaticCircle(body, obs, restitution, friction) {
      const dx = body.x - obs.x;
      const dy = body.y - obs.y;
      const minDist = body.r + obs.r;
      const dSq = dx * dx + dy * dy;

      if (dSq >= minDist * minDist) return null;

      let nx, ny, d;
      if (dSq < 1e-8) {
        nx = 0;
        ny = -1;
        d = 0;
      } else {
        d = Math.sqrt(dSq);
        nx = dx / d;
        ny = dy / d;
      }

      const penetration = minDist - d;
      body.x += nx * penetration;
      body.y += ny * penetration;

      const vn = body.vx * nx + body.vy * ny;
      if (vn < 0) {
        const bounce = restitution !== undefined ? restitution : 0.3;
        const fric = friction !== undefined ? friction : 0.88;
        const tx = -ny;
        const ty = nx;
        const vt = body.vx * tx + body.vy * ty;
        const newVn = -vn * bounce;
        const newVt = vt * fric;
        body.vx = nx * newVn + tx * newVt;
        body.vy = ny * newVn + ty * newVt;
      }

      return { nx, ny, penetration };
    },

    /**
     * Keep body within world bounding box.
     */
    resolveWorldBounds(body, width, height, padding, restitution) {
      const pad = padding || 16;
      const bounce = restitution !== undefined ? restitution : 0.35;
      let hit = false;

      if (body.x - body.r < pad) {
        body.x = pad + body.r;
        if (body.vx < 0) body.vx = -body.vx * bounce;
        hit = true;
      } else if (body.x + body.r > width - pad) {
        body.x = width - pad - body.r;
        if (body.vx > 0) body.vx = -body.vx * bounce;
        hit = true;
      }

      if (body.y - body.r < pad) {
        body.y = pad + body.r;
        if (body.vy < 0) body.vy = -body.vy * bounce;
        hit = true;
      } else if (body.y + body.r > height - pad) {
        body.y = height - pad - body.r;
        if (body.vy > 0) body.vy = -body.vy * bounce;
        hit = true;
      }

      return hit;
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Physics;
  } else {
    root.AmberAlembic = root.AmberAlembic || {};
    root.AmberAlembic.Physics = Physics;
  }
})(typeof window !== 'undefined' ? window : globalThis);
