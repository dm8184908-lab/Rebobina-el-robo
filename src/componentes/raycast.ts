import type { DoorRuntime, PropObject, WallSegment } from './types';

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function buildOcclusionSegments(
  walls: WallSegment[],
  doors: DoorRuntime[],
  props?: PropObject[]
): Segment[] {
  const segs: Segment[] = [];
  // ALL walls (including frosted office partitions) block guard & camera sightlines.
  // Expand solid walls by their visual half-thickness (lineCap='square') so corners never leak vision!
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    if (w.isGlass) {
      segs.push({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2 });
    } else {
      const ht = Math.max(2, w.thickness * 0.5);
      const minX = Math.min(w.x1, w.x2) - ht;
      const maxX = Math.max(w.x1, w.x2) + ht;
      const minY = Math.min(w.y1, w.y2) - ht;
      const maxY = Math.max(w.y1, w.y2) + ht;
      segs.push(
        { x1: minX, y1: minY, x2: maxX, y2: minY },
        { x1: maxX, y1: minY, x2: maxX, y2: maxY },
        { x1: maxX, y1: maxY, x2: minX, y2: maxY },
        { x1: minX, y1: maxY, x2: minX, y2: minY },
        { x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2 }
      );
    }
  }
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    if (!d.isOpen || d.openProgress < 0.35) {
      segs.push({ x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2 });
    }
  }
  if (props) {
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (
        p.type === 'pillar' ||
        p.type === 'server_rack' ||
        p.type === 'filing_cabinet' ||
        p.type === 'vault_shelf' ||
        p.type === 'atm' ||
        p.type === 'slot_bank' ||
        p.type === 'hedge' ||
        p.type === 'statue' ||
        p.type === 'engine_turbine'
      ) {
        segs.push(
          { x1: p.x, y1: p.y, x2: p.x + p.w, y2: p.y },
          { x1: p.x + p.w, y1: p.y, x2: p.x + p.w, y2: p.y + p.h },
          { x1: p.x + p.w, y1: p.y + p.h, x2: p.x, y2: p.y + p.h },
          { x1: p.x, y1: p.y + p.h, x2: p.x, y2: p.y }
        );
      }
    }
  }
  return segs;
}

export function buildCollisionSegments(walls: WallSegment[], doors: DoorRuntime[]): { seg: Segment; halfThick: number }[] {
  const result: { seg: Segment; halfThick: number }[] = [];
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    result.push({
      seg: { x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2 },
      halfThick: w.thickness * 0.5,
    });
  }
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    if (!d.isOpen && d.openProgress < 0.7) {
      result.push({
        seg: { x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2 },
        halfThick: d.kind === 'vault' ? 10 : 6,
      });
    }
  }
  return result;
}

export function raySegmentDist(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  maxDist: number,
  seg: Segment
): number {
  const rx = seg.x2 - seg.x1;
  const ry = seg.y2 - seg.y1;
  const denom = dx * ry - dy * rx;
  if (Math.abs(denom) < 1e-7) return maxDist;

  const qpx = seg.x1 - ox;
  const qpy = seg.y1 - oy;
  const t = (qpx * ry - qpy * rx) / denom;
  const u = (qpx * dy - qpy * dx) / denom;

  if (t >= 0 && t < maxDist && u >= -0.001 && u <= 1.001) {
    return t;
  }
  return maxDist;
}

export function castRay(
  ox: number,
  oy: number,
  angle: number,
  maxDist: number,
  segments: Segment[]
): { x: number; y: number; dist: number } {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let closest = maxDist;

  for (let i = 0; i < segments.length; i++) {
    const d = raySegmentDist(ox, oy, dx, dy, closest, segments[i]);
    if (d < closest) closest = d;
  }

  return {
    x: ox + dx * closest,
    y: oy + dy * closest,
    dist: closest,
  };
}

export function buildVisionConePolygon(
  ox: number,
  oy: number,
  centerAngle: number,
  halfFov: number,
  range: number,
  segments: Segment[],
  steps = 26
): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [{ x: ox, y: oy }];
  const start = centerAngle - halfFov;
  const total = halfFov * 2;
  for (let i = 0; i <= steps; i++) {
    const a = start + (total * i) / steps;
    const hit = castRay(ox, oy, a, range, segments);
    pts.push({ x: hit.x, y: hit.y });
  }
  return pts;
}

export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  segments: Segment[]
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-4) return true;
  const ndx = dx / dist;
  const ndy = dy / dist;

  for (let i = 0; i < segments.length; i++) {
    const hit = raySegmentDist(x1, y1, ndx, ndy, dist, segments[i]);
    if (hit < dist) return false;
  }
  return true;
}

export function normalizeAngleDiff(a: number, b: number): number {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function isPointInVisionCone(
  ox: number,
  oy: number,
  facingAngle: number,
  halfFov: number,
  range: number,
  px: number,
  py: number,
  segments: Segment[]
): boolean {
  const dx = px - ox;
  const dy = py - oy;
  const dist = Math.hypot(dx, dy);
  if (dist > range) return false;
  if (dist < 16) return hasLineOfSight(ox, oy, px, py, segments);
  const angleToTarget = Math.atan2(dy, dx);
  const diff = Math.abs(normalizeAngleDiff(angleToTarget, facingAngle));
  if (diff > halfFov) return false;
  if (!hasLineOfSight(ox, oy, px, py, segments)) return false;
  // Verify body thickness so a single 1px grazing ray past a wall corner cannot detect a hidden operative
  if (dist > 44) {
    const nx = -dy / dist;
    const ny = dx / dist;
    const cLeft = hasLineOfSight(ox, oy, px + nx * 3.5, py + ny * 3.5, segments);
    const cRight = hasLineOfSight(ox, oy, px - nx * 3.5, py - ny * 3.5, segments);
    if (!cLeft && !cRight) return false;
  }
  return true;
}

export function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): {
  dist: number;
  closestX: number;
  closestY: number;
} {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) {
    return { dist: Math.hypot(px - x1, py - y1), closestX: x1, closestY: y1 };
  }
  let t = ((px - x1) * vx + (py - y1) * vy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * vx;
  const cy = y1 + t * vy;
  return { dist: Math.hypot(px - cx, py - cy), closestX: cx, closestY: cy };
}

export function resolveCircleCollisions(
  x: number,
  y: number,
  radius: number,
  colliders: { seg: Segment; halfThick: number }[],
  boxes: { x: number; y: number; w: number; h: number }[],
  worldW: number,
  worldH: number
): { x: number; y: number } {
  let nx = Math.max(radius + 8, Math.min(worldW - radius - 8, x));
  let ny = Math.max(radius + 8, Math.min(worldH - radius - 8, y));

  // Multiple relaxation iterations for crisp corner sliding
  for (let iter = 0; iter < 3; iter++) {
    for (let i = 0; i < colliders.length; i++) {
      const { seg, halfThick } = colliders[i];
      const { dist, closestX, closestY } = pointToSegmentDist(nx, ny, seg.x1, seg.y1, seg.x2, seg.y2);
      const minDist = radius + halfThick;
      if (dist < minDist && dist > 1e-5) {
        const push = minDist - dist;
        nx += ((nx - closestX) / dist) * push;
        ny += ((ny - closestY) / dist) * push;
      }
    }

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const cx = Math.max(b.x, Math.min(b.x + b.w, nx));
      const cy = Math.max(b.y, Math.min(b.y + b.h, ny));
      const dx = nx - cx;
      const dy = ny - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < radius && dist > 1e-5) {
        const push = radius - dist;
        nx += (dx / dist) * push;
        ny += (dy / dist) * push;
      } else if (dist <= 1e-5) {
        // Inside box center fallback
        const left = nx - b.x;
        const right = b.x + b.w - nx;
        const top = ny - b.y;
        const bottom = b.y + b.h - ny;
        const m = Math.min(left, right, top, bottom);
        if (m === left) nx = b.x - radius;
        else if (m === right) nx = b.x + b.w + radius;
        else if (m === top) ny = b.y - radius;
        else ny = b.y + b.h + radius;
      }
    }
  }

  return { x: nx, y: ny };
}
