import type { DoorRuntime, PropObject, WallSegment } from './types';
import { pointToSegmentDist } from './raycast';

const CELL_SIZE = 32;

export class NavGrid {
  private cols: number;
  private rows: number;
  private blocked: Uint8Array;

  constructor(
    worldW: number,
    worldH: number,
    walls: WallSegment[],
    doors: DoorRuntime[],
    props: PropObject[]
  ) {
    this.cols = Math.ceil(worldW / CELL_SIZE);
    this.rows = Math.ceil(worldH / CELL_SIZE);
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.rebuild(walls, doors, props);
  }

  public rebuild(walls: WallSegment[], doors: DoorRuntime[], props: PropObject[]) {
    this.blocked.fill(0);
    const guardRadius = 14;

    for (let r = 0; r < this.rows; r++) {
      const cy = r * CELL_SIZE + CELL_SIZE * 0.5;
      for (let c = 0; c < this.cols; c++) {
        const cx = c * CELL_SIZE + CELL_SIZE * 0.5;
        let isBlocked = false;

        for (let i = 0; i < walls.length; i++) {
          const w = walls[i];
          const { dist } = pointToSegmentDist(cx, cy, w.x1, w.y1, w.x2, w.y2);
          if (dist < w.thickness * 0.5 + guardRadius) {
            isBlocked = true;
            break;
          }
        }

        if (!isBlocked) {
          for (let i = 0; i < doors.length; i++) {
            const d = doors[i];
            if (d.isOpen) continue;
            const { dist } = pointToSegmentDist(cx, cy, d.x1, d.y1, d.x2, d.y2);
            if (dist < 10 + guardRadius) {
              isBlocked = true;
              break;
            }
          }
        }

        if (!isBlocked) {
          for (let i = 0; i < props.length; i++) {
            const p = props[i];
            if (
              p.type === 'van' ||
              p.type === 'plant' ||
              p.type === 'painting' ||
              p.type === 'spotlight' ||
              p.type === 'stairwell' ||
              p.type === 'helipad_mark'
            )
              continue;
            if (
              cx >= p.x - guardRadius &&
              cx <= p.x + p.w + guardRadius &&
              cy >= p.y - guardRadius &&
              cy <= p.y + p.h + guardRadius
            ) {
              isBlocked = true;
              break;
            }
          }
        }

        if (isBlocked) {
          this.blocked[r * this.cols + c] = 1;
        }
      }
    }
  }

  public findNextStep(
    sx: number,
    sy: number,
    tx: number,
    ty: number
  ): { x: number; y: number } {
    const startC = Math.max(0, Math.min(this.cols - 1, Math.floor(sx / CELL_SIZE)));
    const startR = Math.max(0, Math.min(this.rows - 1, Math.floor(sy / CELL_SIZE)));
    const goalC = Math.max(0, Math.min(this.cols - 1, Math.floor(tx / CELL_SIZE)));
    const goalR = Math.max(0, Math.min(this.rows - 1, Math.floor(ty / CELL_SIZE)));

    if (startC === goalC && startR === goalR) {
      return { x: tx, y: ty };
    }

    const total = this.cols * this.rows;
    const parent = new Int32Array(total).fill(-1);
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);

    const startIdx = startR * this.cols + startC;
    const goalIdx = goalR * this.cols + goalC;

    let head = 0;
    let tail = 0;
    queue[tail++] = startIdx;
    visited[startIdx] = 1;

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ];

    let found = false;
    let bestFallbackIdx = startIdx;
    let bestFallbackDist = Math.hypot(goalC - startC, goalR - startR);

    while (head < tail) {
      const curr = queue[head++];
      if (curr === goalIdx) {
        found = true;
        break;
      }

      const cr = Math.floor(curr / this.cols);
      const cc = curr % this.cols;

      for (let i = 0; i < dirs.length; i++) {
        const nc = cc + dirs[i][0];
        const nr = cr + dirs[i][1];
        if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
        const nIdx = nr * this.cols + nc;
        if (visited[nIdx]) continue;
        // Allow stepping into goal cell even if near wall/door
        if (this.blocked[nIdx] && nIdx !== goalIdx) continue;
        // Prevent diagonal corner cutting through blocked orthogonal cells
        if (dirs[i][0] !== 0 && dirs[i][1] !== 0) {
          if (this.blocked[cr * this.cols + nc] || this.blocked[nr * this.cols + cc]) {
            continue;
          }
        }

        visited[nIdx] = 1;
        parent[nIdx] = curr;
        queue[tail++] = nIdx;

        const d = Math.hypot(goalC - nc, goalR - nr);
        if (d < bestFallbackDist) {
          bestFallbackDist = d;
          bestFallbackIdx = nIdx;
        }
      }
    }

    let stepIdx = found ? goalIdx : bestFallbackIdx;
    if (stepIdx === startIdx) {
      return { x: tx, y: ty };
    }

    while (parent[stepIdx] !== -1 && parent[stepIdx] !== startIdx) {
      stepIdx = parent[stepIdx];
    }

    const resR = Math.floor(stepIdx / this.cols);
    const resC = stepIdx % this.cols;
    return {
      x: resC * CELL_SIZE + CELL_SIZE * 0.5,
      y: resR * CELL_SIZE + CELL_SIZE * 0.5,
    };
  }
}
