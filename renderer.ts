import type { HeistEngine } from './engine';
import { buildOcclusionSegments, buildVisionConePolygon } from './raycast';
import type { FloorType, GuardRuntime, OperativeEntity, PropObject } from './types';

export class HeistRenderer {
  private patterns: Partial<Record<FloorType, CanvasPattern>> = {};
  private steelPattern: CanvasPattern | undefined;
  private camX: number | null = null;
  private camY: number | null = null;
  private lastLevelId: string | null = null;
  private trail: Array<{ x: number; y: number; angle: number }> = [];

  public resetCamera() {
    this.camX = null;
    this.camY = null;
    this.trail = [];
  }

  private ensurePatterns(ctx: CanvasRenderingContext2D) {
    if (this.patterns.marble) return;

    this.patterns.marble = this.makePattern(ctx, 128, (p) => {
      p.fillStyle = '#E0D9CC';
      p.fillRect(0, 0, 128, 128);
      p.fillStyle = 'rgba(255, 255, 255, 0.18)';
      p.fillRect(0, 0, 64, 64);
      p.fillRect(64, 64, 64, 64);
      p.fillStyle = 'rgba(202, 191, 174, 0.24)';
      p.fillRect(64, 0, 64, 64);
      p.fillRect(0, 64, 64, 64);
      // Chamfered tile top-left specular bevels
      p.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      p.lineWidth = 1;
      for (const [bx, by] of [
        [0, 0],
        [64, 0],
        [0, 64],
        [64, 64],
      ]) {
        p.beginPath();
        p.moveTo(bx + 1.5, by + 62);
        p.lineTo(bx + 1.5, by + 1.5);
        p.lineTo(bx + 62, by + 1.5);
        p.stroke();
      }
      // Tile grout seams
      p.strokeStyle = 'rgba(98, 90, 78, 0.32)';
      p.lineWidth = 1.3;
      for (let x = 0; x <= 128; x += 64) {
        p.beginPath();
        p.moveTo(x, 0);
        p.lineTo(x, 128);
        p.stroke();
      }
      for (let y = 0; y <= 128; y += 64) {
        p.beginPath();
        p.moveTo(0, y);
        p.lineTo(128, y);
        p.stroke();
      }
      // Multi-layered natural travertine mineral veins
      p.strokeStyle = 'rgba(134, 124, 110, 0.36)';
      p.lineWidth = 1.5;
      p.beginPath();
      p.moveTo(4, 18);
      p.bezierCurveTo(36, 26, 44, 56, 82, 62);
      p.moveTo(72, 6);
      p.bezierCurveTo(96, 34, 90, 92, 124, 118);
      p.moveTo(12, 96);
      p.bezierCurveTo(38, 84, 54, 108, 76, 124);
      p.stroke();
      p.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      p.lineWidth = 0.9;
      p.beginPath();
      p.moveTo(6, 20);
      p.bezierCurveTo(38, 28, 46, 58, 84, 64);
      p.stroke();
    });

    this.patterns.wood = this.makePattern(ctx, 96, (p) => {
      p.fillStyle = '#62412D';
      p.fillRect(0, 0, 96, 96);
      const plankH = 16;
      for (let row = 0; row < 6; row++) {
        p.fillStyle = row % 3 === 0 ? '#5B3B28' : row % 2 === 0 ? '#6A4731' : '#65432E';
        p.fillRect(0, row * plankH, 96, plankH - 1);
        // Fine walnut grain streaks & wood knot
        p.fillStyle = 'rgba(34, 19, 10, 0.26)';
        p.fillRect(4, row * plankH + 4, 42, 1);
        p.fillRect(54, row * plankH + 9, 36, 1);
        p.fillRect(20, row * plankH + 12, 24, 0.8);
        p.fillStyle = 'rgba(255, 224, 185, 0.07)';
        p.fillRect(10, row * plankH + 1.5, 68, 1);
        if (row % 2 === 1) {
          p.fillStyle = 'rgba(42, 24, 12, 0.3)';
          p.beginPath();
          p.ellipse((row * 29 + 18) % 86, row * plankH + 8, 3.2, 1.8, 0.2, 0, Math.PI * 2);
          p.fill();
        }
        p.fillStyle = 'rgba(24, 13, 7, 0.48)';
        p.fillRect(0, (row + 1) * plankH - 1, 96, 1.1);
        const jointX = (row * 37) % 96;
        p.fillRect(jointX, row * plankH, 1.3, plankH);
      }
    });

    this.patterns.concrete = this.makePattern(ctx, 96, (p) => {
      p.fillStyle = '#383D44';
      p.fillRect(0, 0, 96, 96);
      p.fillStyle = 'rgba(255,255,255,0.036)';
      for (let i = 0; i < 60; i++) {
        p.fillRect((i * 23) % 96, (i * 41) % 96, 2, 2);
      }
      p.fillStyle = 'rgba(0,0,0,0.08)';
      for (let i = 0; i < 32; i++) {
        p.fillRect((i * 37) % 96, (i * 19) % 96, 3, 2);
      }
      p.strokeStyle = 'rgba(255,255,255,0.035)';
      p.lineWidth = 1;
      p.strokeRect(1.5, 1.5, 93, 93);
      p.strokeStyle = 'rgba(14, 16, 20, 0.45)';
      p.strokeRect(0.5, 0.5, 95, 95);
    });

    this.patterns.tile = this.makePattern(ctx, 80, (p) => {
      p.fillStyle = '#50565E';
      p.fillRect(0, 0, 80, 80);
      p.fillStyle = '#464C54';
      p.fillRect(0, 0, 40, 40);
      p.fillRect(40, 40, 40, 40);
      p.strokeStyle = 'rgba(255,255,255,0.06)';
      p.strokeRect(1, 1, 38, 38);
      p.strokeRect(41, 41, 38, 38);
      p.strokeStyle = 'rgba(16, 19, 23, 0.35)';
      p.strokeRect(0, 0, 80, 80);
    });

    this.patterns.asphalt = this.makePattern(ctx, 64, (p) => {
      p.fillStyle = '#1E2126';
      p.fillRect(0, 0, 64, 64);
      p.fillStyle = 'rgba(255,255,255,0.04)';
      for (let i = 0; i < 48; i++) {
        p.fillRect((i * 19) % 64, (i * 31) % 64, 1.5, 1.5);
      }
      p.fillStyle = 'rgba(0,0,0,0.16)';
      for (let i = 0; i < 24; i++) {
        p.fillRect((i * 13) % 64, (i * 27) % 64, 2, 2);
      }
    });

    this.patterns.carpet = this.makePattern(ctx, 80, (p) => {
      p.fillStyle = '#4B1921';
      p.fillRect(0, 0, 80, 80);
      p.fillStyle = 'rgba(0,0,0,0.09)';
      for (let y = 0; y < 80; y += 4) {
        p.fillRect(0, y, 80, 1);
      }
      p.fillStyle = 'rgba(255,255,255,0.025)';
      for (let x = 0; x < 80; x += 4) {
        p.fillRect(x, 0, 1, 80);
      }
      p.strokeStyle = 'rgba(218, 174, 72, 0.24)';
      p.lineWidth = 1.1;
      p.beginPath();
      p.moveTo(40, 4);
      p.lineTo(76, 40);
      p.lineTo(40, 76);
      p.lineTo(4, 40);
      p.closePath();
      p.stroke();
      p.fillStyle = 'rgba(218, 174, 72, 0.14)';
      p.fillRect(36, 36, 8, 8);
      p.fillRect(0, 0, 4, 4);
      p.fillRect(76, 0, 4, 4);
    });

    this.patterns.garden = this.makePattern(ctx, 96, (p) => {
      p.fillStyle = '#1B3220';
      p.fillRect(0, 0, 96, 96);
      p.fillStyle = '#223D28';
      p.fillRect(0, 0, 48, 96);
      p.fillStyle = 'rgba(187, 247, 208, 0.045)';
      for (let i = 0; i < 42; i++) {
        p.fillRect((i * 29) % 96, (i * 17) % 96, 2, 2);
      }
      p.fillStyle = 'rgba(10, 22, 12, 0.2)';
      for (let i = 0; i < 24; i++) {
        p.fillRect((i * 17) % 96, (i * 31) % 96, 2, 3);
      }
      p.strokeStyle = 'rgba(12, 26, 15, 0.28)';
      p.strokeRect(0.5, 0.5, 95, 95);
    });

    // Deep midnight ocean for Level 7 (Yate Millonario)
    this.patterns.ocean = this.makePattern(ctx, 128, (p) => {
      p.fillStyle = '#071B2F';
      p.fillRect(0, 0, 128, 128);
      p.fillStyle = '#0A2540';
      p.fillRect(0, 0, 128, 64);
      p.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      p.lineWidth = 1.6;
      for (let y = 14; y < 128; y += 26) {
        p.beginPath();
        p.moveTo(0, y);
        p.bezierCurveTo(32, y - 5, 64, y + 5, 96, y);
        p.bezierCurveTo(112, y - 3, 120, y + 2, 128, y);
        p.stroke();
      }
      p.fillStyle = 'rgba(186, 230, 253, 0.12)';
      for (let i = 0; i < 18; i++) {
        p.fillRect((i * 37) % 120, (i * 23) % 120, 8, 1.4);
      }
    });

    // Luxury marine teak decking for Level 7
    this.patterns.teak = this.makePattern(ctx, 96, (p) => {
      p.fillStyle = '#8F623B';
      p.fillRect(0, 0, 96, 96);
      const plankH = 12;
      for (let row = 0; row < 8; row++) {
        p.fillStyle = row % 2 === 0 ? '#9B6C42' : '#8A5D37';
        p.fillRect(0, row * plankH, 96, plankH - 1.5);
        p.fillStyle = 'rgba(255, 235, 200, 0.1)';
        p.fillRect(4, row * plankH + 1.5, 84, 1);
        p.fillStyle = '#24160C';
        p.fillRect(0, (row + 1) * plankH - 1.5, 96, 1.5);
        const jx = (row * 43 + 12) % 96;
        p.fillRect(jx, row * plankH, 1.4, plankH);
      }
    });

    // Nocturnal railway ballast & steel rails for Level 8 (Expreso Blindado)
    this.patterns.tracks = this.makePattern(ctx, 96, (p) => {
      p.fillStyle = '#181A1F';
      p.fillRect(0, 0, 96, 96);
      p.fillStyle = 'rgba(148, 163, 184, 0.08)';
      for (let i = 0; i < 65; i++) {
        p.fillRect((i * 19) % 96, (i * 29) % 96, 2, 2);
      }
      // Wooden railway sleepers
      p.fillStyle = '#2B221D';
      for (let x = 6; x < 96; x += 24) {
        p.fillRect(x, 6, 8, 84);
      }
      // Twin glinting steel rails
      p.fillStyle = '#64748B';
      p.fillRect(0, 22, 96, 3.5);
      p.fillRect(0, 70, 96, 3.5);
      p.fillStyle = 'rgba(226, 232, 240, 0.45)';
      p.fillRect(0, 22, 96, 1.2);
      p.fillRect(0, 70, 96, 1.2);
    });

    // Night skyscraper cityscape abyss below penthouse for Level 10 (Rascacielos Ático)
    this.patterns.skyline = this.makePattern(ctx, 128, (p) => {
      p.fillStyle = '#090D16';
      p.fillRect(0, 0, 128, 128);
      // Distant dark rooftops & street grid lines far below
      p.strokeStyle = 'rgba(56, 189, 248, 0.07)';
      p.lineWidth = 1;
      p.strokeRect(8, 8, 48, 48);
      p.strokeRect(72, 16, 44, 52);
      p.strokeRect(18, 70, 56, 46);
      p.fillStyle = '#0E1525';
      p.fillRect(10, 10, 44, 44);
      p.fillRect(74, 18, 40, 48);
      p.fillRect(20, 72, 52, 42);
      // Tiny glowing skyscraper windows below
      const lights = [
        [16, 16, '#FBBF24'], [26, 22, '#38BDF8'], [38, 16, '#FDE68A'], [20, 38, '#FBBF24'],
        [82, 26, '#38BDF8'], [96, 34, '#FBBF24'], [88, 52, '#E2E8F0'],
        [28, 84, '#FBBF24'], [46, 92, '#38BDF8'], [60, 80, '#FDE68A'], [104, 100, '#F59E0B'],
      ] as const;
      for (const [lx, ly, col] of lights) {
        p.fillStyle = col;
        p.globalAlpha = 0.42;
        p.fillRect(lx, ly, 3.5, 2.5);
      }
      p.globalAlpha = 1;
    });

    // Brushed reinforced steel pattern for vaults & armored chambers
    this.steelPattern = this.makePattern(ctx, 96, (p) => {
      p.fillStyle = '#2E343C';
      p.fillRect(0, 0, 96, 96);
      for (let y = 0; y < 96; y += 3) {
        p.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
        p.fillRect(0, y, 96, 1);
      }
      p.strokeStyle = 'rgba(15, 20, 26, 0.45)';
      p.lineWidth = 1.2;
      p.strokeRect(0.5, 0.5, 47, 47);
      p.strokeRect(48.5, 48.5, 47, 47);
      p.fillStyle = 'rgba(203, 213, 225, 0.18)';
      p.fillRect(4, 4, 2, 2);
      p.fillRect(42, 42, 2, 2);
      p.fillRect(52, 52, 2, 2);
      p.fillRect(90, 90, 2, 2);
    });
  }

  private makePattern(
    targetCtx: CanvasRenderingContext2D,
    size: number,
    drawFn: (ctx: CanvasRenderingContext2D) => void
  ): CanvasPattern | undefined {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) return undefined;
    drawFn(g);
    return targetCtx.createPattern(c, 'repeat') || undefined;
  }

  public render(ctx: CanvasRenderingContext2D, engine: HeistEngine, viewW: number, viewH: number) {
    this.ensurePatterns(ctx);

    ctx.save();
    ctx.fillStyle = '#141619';
    ctx.fillRect(0, 0, viewW, viewH);

    const lvl = engine.level;
    if (this.lastLevelId !== lvl.id) {
      this.lastLevelId = lvl.id;
      this.camX = engine.activeOp.x;
      this.camY = engine.activeOp.y;
      this.trail = [];
    }

    // Track 4D temporal motion echo positions when sprinting or rewinding
    if (engine.tick % 3 === 0) {
      this.trail.push({
        x: engine.activeOp.x,
        y: engine.activeOp.y,
        angle: engine.activeOp.angle,
      });
      if (this.trail.length > 8) this.trail.shift();
    }

    const fitScale = Math.min(viewW / lvl.width, viewH / lvl.height);
    const scale =
      viewW < 768
        ? Math.max(0.86, Math.min(1.12, viewW / 500))
        : Math.max(0.98, Math.min(1.18, fitScale * 1.2));

    const lookAhead = 38;
    const desiredX = engine.activeOp.x + Math.cos(engine.activeOp.angle) * lookAhead;
    const desiredY = engine.activeOp.y + Math.sin(engine.activeOp.angle) * lookAhead;

    const halfVisW = viewW / (2 * scale);
    const halfVisH = viewH / (2 * scale);

    const clampedTargetX =
      lvl.width * scale <= viewW
        ? lvl.width * 0.5
        : Math.max(halfVisW - 24, Math.min(lvl.width - halfVisW + 24, desiredX));
    const clampedTargetY =
      lvl.height * scale <= viewH
        ? lvl.height * 0.5
        : Math.max(halfVisH - 24, Math.min(lvl.height - halfVisH + 24, desiredY));

    if (this.camX === null || this.camY === null) {
      this.camX = clampedTargetX;
      this.camY = clampedTargetY;
    } else {
      this.camX += (clampedTargetX - this.camX) * 0.12;
      this.camY += (clampedTargetY - this.camY) * 0.12;
    }

    ctx.translate(viewW * 0.5, viewH * 0.5);
    ctx.scale(scale, scale);
    ctx.translate(-this.camX, -this.camY);

    // 1. Rooms, Floors, Brushed Vault Steel & Marble Specular Reflections
    for (const room of lvl.rooms) {
      const isVaultRoom =
        room.floor === 'concrete' &&
        /bóveda|tesoro|esclusa|vip|bloque|sótano|blindad|cámara/i.test(room.label);
      const pat = isVaultRoom && this.steelPattern ? this.steelPattern : this.patterns[room.floor];
      ctx.fillStyle = pat || '#333';
      ctx.fillRect(room.x, room.y, room.w, room.h);
      if (room.id === 'central_core') {
        ctx.fillStyle = 'rgba(10, 12, 16, 0.52)';
        ctx.fillRect(room.x, room.y, room.w, room.h);
      }

      if (room.floor === 'marble') {
        const refl = ctx.createLinearGradient(room.x, room.y, room.x + room.w, room.y + room.h);
        refl.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
        refl.addColorStop(0.36, 'rgba(255, 255, 255, 0.03)');
        refl.addColorStop(0.54, 'rgba(255, 246, 224, 0.2)');
        refl.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
        ctx.fillStyle = refl;
        ctx.fillRect(room.x, room.y, room.w, room.h);
      } else if (room.floor === 'wood') {
        const varnish = ctx.createLinearGradient(room.x, room.y, room.x + room.w, room.y + room.h);
        varnish.addColorStop(0, 'rgba(255, 228, 185, 0.12)');
        varnish.addColorStop(0.5, 'rgba(0, 0, 0, 0.02)');
        varnish.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
        ctx.fillStyle = varnish;
        ctx.fillRect(room.x, room.y, room.w, room.h);
      } else {
        // Subtle ambient night shading per room
        const amb = ctx.createRadialGradient(
          room.x + room.w * 0.5,
          room.y + room.h * 0.5,
          20,
          room.x + room.w * 0.5,
          room.y + room.h * 0.5,
          Math.max(room.w, room.h) * 0.72
        );
        amb.addColorStop(0, 'rgba(255, 245, 220, 0.07)');
        amb.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
        ctx.fillStyle = amb;
        ctx.fillRect(room.x, room.y, room.w, room.h);
      }

      // Architectural inner wall ambient occlusion perimeter & overhead light glow
      const isExteriorBg =
        room.floor === 'asphalt' ||
        room.floor === 'ocean' ||
        room.floor === 'tracks' ||
        room.floor === 'skyline';
      if (!isExteriorBg && room.id !== 'central_core') {
        const aoTop = ctx.createLinearGradient(room.x, room.y, room.x, room.y + 18);
        aoTop.addColorStop(0, 'rgba(0, 0, 0, 0.26)');
        aoTop.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aoTop;
        ctx.fillRect(room.x, room.y, room.w, 18);

        const aoLeft = ctx.createLinearGradient(room.x, room.y, room.x + 16, room.y);
        aoLeft.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
        aoLeft.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aoLeft;
        ctx.fillRect(room.x, room.y, 16, room.h);

        // Warm interior ceiling chandelier / fixture pool centered in larger rooms
        if (room.w >= 160 && room.h >= 130) {
          const cx = room.x + room.w * 0.5;
          const cy = room.y + room.h * 0.5;
          const ceilRad = Math.min(room.w, room.h) * 0.56;
          const ceilGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, ceilRad);
          ceilGlow.addColorStop(0, room.floor === 'carpet' ? 'rgba(253, 224, 71, 0.14)' : 'rgba(254, 243, 199, 0.11)');
          ceilGlow.addColorStop(1, 'rgba(254, 243, 199, 0)');
          ctx.fillStyle = ceilGlow;
          ctx.beginPath();
          ctx.arc(cx, cy, ceilRad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.strokeStyle = 'rgba(0,0,0,0.32)';
      ctx.lineWidth = 2;
      ctx.strokeRect(room.x, room.y, room.w, room.h);

      ctx.save();
      ctx.fillStyle = room.floor === 'marble' ? 'rgba(55, 50, 42, 0.36)' : 'rgba(235, 232, 224, 0.24)';
      ctx.font = '600 11px "Barlow Condensed", sans-serif';
      ctx.fillText(room.label, room.x + 14, room.y + 22);
      ctx.restore();
    }

    // 1b. Volumetric Overhead & Desk Lamp Light Cones over key interior fixtures
    ctx.save();
    for (const prop of lvl.props) {
      if (
        prop.type === 'desk' ||
        prop.type === 'teller_counter' ||
        prop.type === 'poker_table' ||
        prop.type === 'roulette_table' ||
        prop.type === 'grand_table' ||
        prop.type === 'pedestal'
      ) {
        const lx = prop.x + prop.w * 0.5;
        const ly = prop.y + prop.h * 0.5;
        const rad = Math.max(prop.w, prop.h) * 1.05;
        // Downward-angled volumetric ceiling lamp cone
        const coneGrad = ctx.createLinearGradient(lx, ly - rad * 0.75, lx, ly + rad * 0.65);
        coneGrad.addColorStop(0, 'rgba(254, 240, 138, 0.04)');
        coneGrad.addColorStop(0.55, 'rgba(253, 224, 71, 0.14)');
        coneGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(lx - 10, ly - rad * 0.72);
        ctx.lineTo(lx + 10, ly - rad * 0.72);
        ctx.lineTo(lx + rad * 0.72, ly + rad * 0.45);
        ctx.lineTo(lx - rad * 0.72, ly + rad * 0.45);
        ctx.closePath();
        ctx.fill();

        const pool = ctx.createRadialGradient(lx, ly, 4, lx, ly, rad * 0.9);
        pool.addColorStop(0, 'rgba(253, 230, 138, 0.18)');
        pool.addColorStop(0.65, 'rgba(253, 224, 71, 0.07)');
        pool.addColorStop(1, 'rgba(253, 230, 138, 0)');
        ctx.fillStyle = pool;
        ctx.beginPath();
        ctx.arc(lx, ly, rad * 0.9, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.type === 'fountain') {
        const lx = prop.x + prop.w * 0.5;
        const ly = prop.y + prop.h * 0.5;
        const pool = ctx.createRadialGradient(lx, ly, 8, lx, ly, prop.w * 1.15);
        pool.addColorStop(0, 'rgba(125, 211, 252, 0.18)');
        pool.addColorStop(1, 'rgba(125, 211, 252, 0)');
        ctx.fillStyle = pool;
        ctx.beginPath();
        ctx.arc(lx, ly, prop.w * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 2. Extraction Zone Markings
    const ez = lvl.extractionZone;
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 159, 45, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(ez.x, ez.y, ez.w, ez.h);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(217, 159, 45, 0.08)';
    ctx.fillRect(ez.x, ez.y, ez.w, ez.h);
    ctx.fillStyle = 'rgba(245, 198, 92, 0.85)';
    ctx.font = '700 11px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ZONA DE HUIDA', ez.x + ez.w * 0.5, ez.y - 8);
    ctx.restore();

    // 3. Noise Ripples
    for (const rp of engine.ripples) {
      ctx.save();
      ctx.strokeStyle = `rgba(217, 159, 45, ${rp.alpha * 0.65})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Discreet Floor Objective Guide Arrow around Active Operative
    if (!engine.alarmTriggered && !engine.victory && !engine.escaping) {
      this.drawObjectiveGuideArrow(ctx, engine);
    }

    // 5. Walkable Floor Props (stairwells, garden spotlights, helipad_mark) then Solid Props & Getaway Van
    for (const prop of lvl.props) {
      if (prop.type === 'spotlight' || prop.type === 'stairwell' || prop.type === 'helipad_mark') {
        this.drawProp(ctx, prop);
      }
    }
    for (const prop of lvl.props) {
      if (prop.type === 'spotlight' || prop.type === 'stairwell' || prop.type === 'helipad_mark') continue;
      if (prop.type === 'van') {
        this.drawGetawayVan(ctx, prop, engine);
      } else {
        this.drawProp(ctx, prop);
      }
    }

    // 6. Interactables (Terminals, Keycards, Safes, Gold Bars & Cash Stacks)
    this.drawInteractables(ctx, engine);

    // 7. Lasers
    for (const las of engine.lasers) {
      this.drawLaser(ctx, las);
    }

    // 8. Doors
    this.drawDoors(ctx, engine);

    // 9. Floor Vision Cones (CCTV Red Floor Cones & Guard Flashlights, Strictly Occluded by Thick Walls)
    const occluders = buildOcclusionSegments(lvl.walls, engine.doors, lvl.props);
    this.drawVisionCones(ctx, engine, occluders);

    // 10. 2.5D Walls (drawn over floor cone edges so light sits naturally on the floor)
    this.drawWalls(ctx, engine);

    // 11. CCTV Camera Units
    this.drawCameras(ctx, engine);

    // 12. Y-Sorted 2.5D Full-Body Characters (Active Thief + Security Guards)
    type CharacterActor =
      | { kind: 'op'; y: number; entity: OperativeEntity }
      | { kind: 'guard'; y: number; entity: GuardRuntime };

    const hideOperativeInVan = engine.victory || (engine.escaping && engine.escapeTimer >= 0.62);
    const actors: CharacterActor[] = [
      ...(hideOperativeInVan ? [] : [{ kind: 'op' as const, y: engine.activeOp.y, entity: engine.activeOp }]),
      ...engine.guards.map((g) => ({ kind: 'guard' as const, y: g.y, entity: g })),
    ];
    actors.sort((a, b) => a.y - b.y);

    const tSec = engine.tick / 60;

    // 4D Temporal Afterimage Echoes during sprint or time-rewind
    if (!hideOperativeInVan && (engine.activeOp.sprinting || engine.rewindFlash > 0.05)) {
      for (let ti = 0; ti < this.trail.length - 1; ti++) {
        const pt = this.trail[ti];
        const ratio = (ti + 1) / this.trail.length;
        ctx.save();
        ctx.globalAlpha = (engine.rewindFlash > 0.05 ? 0.36 : 0.14) * ratio;
        ctx.fillStyle = engine.rewindFlash > 0.05 ? '#FACC15' : '#38BDF8';
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y - 14, 7, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    for (const actor of actors) {
      if (actor.kind === 'op') {
        this.drawOperative25D(ctx, actor.entity, engine.stealthImmunityTimer, tSec);
      } else {
        this.drawGuard25D(ctx, actor.entity, tSec);
      }
    }

    // 12b. Floating 4D Atmospheric Dust & Spatiotemporal Particles across the room
    ctx.save();
    for (let i = 0; i < 28; i++) {
      const px = ((i * 197 + tSec * (8 + (i % 4) * 3)) % lvl.width);
      const py = ((i * 131 + Math.sin(tSec * 0.7 + i) * 18) % lvl.height);
      const alpha = 0.09 + 0.06 * Math.sin(tSec * 1.4 + i);
      ctx.fillStyle = `rgba(254, 243, 199, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, 1.1 + (i % 2) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 13. Active Interaction Progress Ring
    const prompt = engine.getNearestPromptForActive();
    if (prompt && !engine.alarmTriggered && !engine.victory && prompt.progress > 0) {
      const op = engine.activeOp;
      ctx.save();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(op.x, op.y - 16, 22, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(op.x, op.y - 16, 22, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * prompt.progress);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // 13b. 4D Cinematic Depth Vignette & Tension Edge Pulse
    ctx.save();
    const vig = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * 0.34,
      viewW * 0.5,
      viewH * 0.5,
      Math.hypot(viewW, viewH) * 0.58
    );
    const alertLevel = Math.max(
      engine.guards.reduce((m, g) => Math.max(m, g.suspicion), 0),
      engine.cameras.reduce((m, c) => Math.max(m, c.alertProgress), 0)
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(
      1,
      alertLevel > 0.25
        ? `rgba(127, 29, 29, ${0.32 + alertLevel * 0.28})`
        : 'rgba(8, 10, 14, 0.44)'
    );
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();

    // 14. Screen-space Tactical Minimap (top-right corner)
    this.drawMinimap(ctx, engine, viewW);

    if (engine.alarmTriggered) {
      const pulse = 0.14 + 0.1 * Math.sin(Date.now() * 0.015);
      ctx.fillStyle = `rgba(185, 28, 28, ${pulse})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    if (engine.rewindFlash > 0.02) {
      ctx.save();
      const f = engine.rewindFlash;
      // VHS analog desaturated tape tint & tracking bands
      ctx.fillStyle = `rgba(180, 195, 210, ${f * 0.22})`;
      ctx.fillRect(0, 0, viewW, viewH);

      // Rolling VHS scanlines
      const jitter = Math.sin(Date.now() * 0.05) * 4;
      ctx.fillStyle = `rgba(10, 14, 18, ${f * 0.42})`;
      for (let y = 0; y < viewH; y += 5) {
        ctx.fillRect(0, y, viewW, 2);
      }

      // Horizontal tape static glitch bar
      const barY = ((Date.now() * 0.35) % Math.max(200, viewH));
      ctx.fillStyle = `rgba(245, 235, 200, ${f * 0.28})`;
      ctx.fillRect(jitter, barY, viewW, 12);
      ctx.fillStyle = `rgba(234, 179, 8, ${f * 0.16})`;
      ctx.fillRect(-jitter, (barY + viewH * 0.45) % viewH, viewW, 6);

      // VHS On-Screen Display (OSD) indicator
      ctx.fillStyle = `rgba(15, 18, 22, ${f * 0.85})`;
      ctx.beginPath();
      ctx.roundRect(14, 14, 134, 28, 4);
      ctx.fill();
      ctx.fillStyle = `rgba(250, 204, 21, ${Math.min(1, f * 1.4)})`;
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText('◀◀ REB -5.0s', 24, 33);
      ctx.restore();
    }
  }

  private drawObjectiveGuideArrow(ctx: CanvasRenderingContext2D, engine: HeistEngine) {
    const op = engine.activeOp;
    const target = engine.getNextObjectiveTarget();
    const dx = target.x - op.x;
    const dy = target.y - op.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 32) return;

    const angle = Math.atan2(dy, dx);
    const orbitR = 27;
    const ax = op.x + Math.cos(angle) * orbitR;
    const ay = op.y + Math.sin(angle) * orbitR;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);

    ctx.fillStyle = 'rgba(250, 204, 21, 0.94)';
    ctx.strokeStyle = 'rgba(15, 17, 21, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-4.5, -5.5);
    ctx.lineTo(-1.5, 0);
    ctx.lineTo(-4.5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawMinimap(ctx: CanvasRenderingContext2D, engine: HeistEngine, viewW: number) {
    const lvl = engine.level;
    const isMobile = viewW < 640;
    const mapW = isMobile ? 114 : 168;
    const mapH = Math.round((lvl.height / lvl.width) * mapW);
    const pad = isMobile ? 8 : 14;
    const mx = viewW - mapW - pad;
    const my = pad;
    const sx = mapW / lvl.width;
    const sy = mapH / lvl.height;

    ctx.save();
    ctx.fillStyle = 'rgba(14, 17, 22, 0.78)';
    ctx.beginPath();
    ctx.roundRect(mx, my, mapW, mapH, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Rooms
    for (const r of lvl.rooms) {
      ctx.fillStyle =
        r.floor === 'asphalt' || r.floor === 'ocean' || r.floor === 'tracks' || r.floor === 'skyline'
          ? 'rgba(18, 25, 36, 0.72)'
          : 'rgba(56, 70, 88, 0.56)';
      ctx.fillRect(mx + r.x * sx, my + r.y * sy, r.w * sx, r.h * sy);
    }

    // Extraction Van Zone
    const ez = lvl.extractionZone;
    ctx.fillStyle = 'rgba(217, 159, 45, 0.5)';
    ctx.fillRect(mx + ez.x * sx, my + ez.y * sy, ez.w * sx, ez.h * sy);

    // Walls
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.75)';
    ctx.lineWidth = 1.2;
    for (const w of lvl.walls) {
      ctx.beginPath();
      ctx.moveTo(mx + w.x1 * sx, my + w.y1 * sy);
      ctx.lineTo(mx + w.x2 * sx, my + w.y2 * sy);
      ctx.stroke();
    }

    // Objectives (Escape Room clues intentionally omitted from minimap so player explores rooms)
    for (const it of engine.interactables) {
      if (it.completed || it.kind === 'clue') continue;
      ctx.fillStyle =
        it.kind === 'terminal'
          ? '#38BDF8'
          : it.kind === 'keycard'
            ? '#FDE047'
            : it.kind === 'loot'
              ? '#F59E0B'
              : '#E2E8F0';
      ctx.beginPath();
      ctx.arc(mx + it.x * sx, my + it.y * sy, isMobile ? 2.2 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active CCTV Cameras (Clear Red Dots + sweep line on minimap)
    for (const cam of engine.cameras) {
      if (cam.disabled) continue;
      const cx = mx + cam.x * sx;
      const cy = my + cam.y * sy;
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(cam.currentAngle) * 7, cy + Math.sin(cam.currentAngle) * 7);
      ctx.stroke();

      ctx.fillStyle = '#F87171';
      ctx.beginPath();
      ctx.arc(cx, cy, isMobile ? 2.2 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Security Guards (Clear Red Dots + flashlight aim line on minimap)
    for (const g of engine.guards) {
      const gx = mx + g.x * sx;
      const gy = my + g.y * sy;
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(g.angle) * 8, gy + Math.sin(g.angle) * 8);
      ctx.stroke();

      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(gx, gy, isMobile ? 2.5 : 3.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active Player (Bright Yellow/White Marker)
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(mx + engine.activeOp.x * sx, my + engine.activeOp.y * sy, isMobile ? 3.0 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111315';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }

  private drawProp(ctx: CanvasRenderingContext2D, prop: PropObject) {
    ctx.save();
    // Layered directional cast shadow (soft penumbra + dark umbra) for solid upright props
    if (prop.type !== 'spotlight' && prop.type !== 'stairwell' && prop.type !== 'helipad_mark') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.fillRect(prop.x + 9, prop.y + 11, prop.w, prop.h);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.fillRect(prop.x + 4, prop.y + 6, prop.w, prop.h);
    }

    if (prop.type === 'desk') {
      ctx.fillStyle = '#331E12';
      ctx.fillRect(prop.x, prop.y + prop.h - 8, prop.w, 8);
      const woodGrad = ctx.createLinearGradient(prop.x, prop.y, prop.x + prop.w, prop.y + prop.h);
      woodGrad.addColorStop(0, '#6B4630');
      woodGrad.addColorStop(0.5, '#593A27');
      woodGrad.addColorStop(1, '#4C3020');
      ctx.fillStyle = woodGrad;
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h - 6);
      ctx.strokeStyle = '#26170E';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(prop.x, prop.y, prop.w, prop.h - 6);
      // Wood grain highlight + leather desk blotter
      ctx.fillStyle = 'rgba(255, 224, 185, 0.08)';
      ctx.fillRect(prop.x + 3, prop.y + 2, prop.w - 6, 2);
      ctx.fillStyle = '#1E2328';
      ctx.fillRect(prop.x + prop.w * 0.28, prop.y + 8, prop.w * 0.42, 16);
      ctx.fillStyle = '#334155';
      ctx.fillRect(prop.x + prop.w * 0.32, prop.y + 6, prop.w * 0.16, 4);
      ctx.fillRect(prop.x + prop.w * 0.51, prop.y + 6, prop.w * 0.16, 4);
      ctx.fillStyle = '#EAE6DC';
      ctx.fillRect(prop.x + 10, prop.y + 10, 12, 9);
      ctx.fillStyle = '#4D7C5B';
      ctx.fillRect(prop.x + prop.w - 22, prop.y + 12, 11, 6);
    } else if (prop.type === 'teller_counter') {
      // Bank customer service counter with bulletproof glass screen & teller stations
      ctx.fillStyle = '#302016';
      ctx.fillRect(prop.x, prop.y + prop.h - 9, prop.w, 9);
      ctx.fillStyle = '#6A4731';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h - 7);
      ctx.strokeStyle = '#2A1A10';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(prop.x, prop.y, prop.w, prop.h - 7);

      // Marble customer ledge strip on west/customer edge
      ctx.fillStyle = '#DFD8CC';
      ctx.fillRect(prop.x + 2, prop.y + 2, 11, prop.h - 11);

      // Bulletproof glass screen partition + brass posts
      ctx.fillStyle = 'rgba(148, 210, 230, 0.42)';
      ctx.fillRect(prop.x + 13, prop.y + 4, 4, prop.h - 15);
      ctx.strokeStyle = 'rgba(226, 245, 255, 0.65)';
      ctx.lineWidth = 1;
      ctx.strokeRect(prop.x + 13, prop.y + 4, 4, prop.h - 15);

      const bays = Math.max(2, Math.floor(prop.h / 46));
      for (let i = 0; i < bays; i++) {
        const by = prop.y + 10 + (i * (prop.h - 24)) / bays;
        // Brass stanchion post on glass barrier
        ctx.fillStyle = '#D4A843';
        ctx.fillRect(prop.x + 12, by, 6, 4);
        // Monitor + POS cash tray
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(prop.x + 26, by + 4, 14, 18);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(prop.x + 28, by + 6, 4, 14);
        ctx.fillStyle = '#2F6F44';
        ctx.fillRect(prop.x + 20, by + 24, 10, 6);
      }
      ctx.fillStyle = '#D4A843';
      ctx.fillRect(prop.x + 12, prop.y + prop.h - 16, 6, 4);
    } else if (prop.type === 'atm') {
      // Recessed bank ATM terminal
      ctx.fillStyle = '#1E242B';
      ctx.fillRect(prop.x, prop.y + prop.h - 5, prop.w, 5);
      ctx.fillStyle = '#475569';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h - 3);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(prop.x, prop.y, prop.w, prop.h - 3);
      // Blue header & illuminated screen
      ctx.fillStyle = '#0F4C81';
      ctx.fillRect(prop.x + 2, prop.y + 2, prop.w - 4, 5);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(prop.x + 5, prop.y + 9, 14, 7);
      // Keypad & cash dispenser slot
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(prop.x + 22, prop.y + 9, 9, 6);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(prop.x + 7, prop.y + prop.h - 6, prop.w - 14, 2.5);
    } else if (prop.type === 'couch') {
      // Leather waiting area sofa
      ctx.fillStyle = '#2A1D19';
      ctx.beginPath();
      ctx.roundRect(prop.x, prop.y, prop.w, prop.h, 5);
      ctx.fill();
      ctx.fillStyle = '#4C332B';
      ctx.beginPath();
      ctx.roundRect(prop.x + 3, prop.y + 2, prop.w - 6, prop.h - 6, 4);
      ctx.fill();
      // Backrest & cushion seams
      ctx.fillStyle = '#38241E';
      ctx.fillRect(prop.x + 5, prop.y + 2, prop.w - 10, 7);
      ctx.strokeStyle = '#241612';
      ctx.lineWidth = 1;
      const cushions = Math.max(2, Math.round(prop.w / 28));
      for (let i = 1; i < cushions; i++) {
        const cx = prop.x + (prop.w * i) / cushions;
        ctx.beginPath();
        ctx.moveTo(cx, prop.y + 9);
        ctx.lineTo(cx, prop.y + prop.h - 4);
        ctx.stroke();
      }
      // Armrests
      ctx.fillStyle = '#5D4037';
      ctx.fillRect(prop.x + 1, prop.y + 3, 6, prop.h - 7);
      ctx.fillRect(prop.x + prop.w - 7, prop.y + 3, 6, prop.h - 7);
    } else if (prop.type === 'printer') {
      // Office multifunction printer / copier
      ctx.fillStyle = '#2B3036';
      ctx.fillRect(prop.x, prop.y + prop.h - 6, prop.w, 6);
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.roundRect(prop.x, prop.y, prop.w, prop.h - 5, 3);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Dark scanner lid & control panel
      ctx.fillStyle = '#334155';
      ctx.fillRect(prop.x + 4, prop.y + 3, prop.w - 12, prop.h - 14);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(prop.x + prop.w - 7, prop.y + 4, 4, 10);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(prop.x + prop.w - 6, prop.y + 5, 2, 2);
      // Printed paper stack
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(prop.x + 8, prop.y + prop.h - 10, 14, 5);
    } else if (prop.type === 'vault_shelf') {
      // Steel vault rack loaded with gleaming gold bullion & cash bundles
      ctx.fillStyle = '#1E2328';
      ctx.fillRect(prop.x, prop.y + prop.h - 6, prop.w, 6);
      ctx.fillStyle = '#3B424A';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h - 4);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(prop.x, prop.y, prop.w, prop.h - 4);

      const cols = Math.max(3, Math.floor((prop.w - 8) / 18));
      for (let i = 0; i < cols; i++) {
        const sx = prop.x + 6 + i * ((prop.w - 12) / cols);
        if (i % 2 === 0) {
          // Gold bullion stack
          ctx.fillStyle = '#D99F2D';
          ctx.fillRect(sx, prop.y + 5, 13, 7);
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(sx + 1, prop.y + 4, 11, 5);
          ctx.fillStyle = '#D99F2D';
          ctx.fillRect(sx, prop.y + 14, 13, 7);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(sx + 1, prop.y + 13, 11, 5);
        } else {
          // Strapped cash stacks
          ctx.fillStyle = '#2F6F44';
          ctx.fillRect(sx, prop.y + 5, 13, 7);
          ctx.fillRect(sx, prop.y + 14, 13, 7);
          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(sx + 5, prop.y + 5, 3, 7);
          ctx.fillRect(sx + 5, prop.y + 14, 3, 7);
        }
      }
    } else if (prop.type === 'painting') {
      // Ornate framed wall painting
      ctx.fillStyle = '#785512';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
      ctx.fillStyle = '#334E58';
      ctx.fillRect(prop.x + 3, prop.y + 2, prop.w - 6, prop.h - 4);
      ctx.fillStyle = '#C28B4E';
      ctx.fillRect(prop.x + 6, prop.y + 3, (prop.w - 12) * 0.55, Math.max(2, prop.h - 6));
    } else if (prop.type === 'velvet_rope') {
      // Brass stanchions + burgundy velvet queue rope
      const yMid = prop.y + prop.h * 0.5;
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(prop.x + 4, yMid);
      ctx.quadraticCurveTo(prop.x + prop.w * 0.5, yMid + 4, prop.x + prop.w - 4, yMid);
      ctx.stroke();
      const posts = [prop.x + 4, prop.x + prop.w * 0.5, prop.x + prop.w - 4];
      for (const px of posts) {
        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.arc(px, yMid, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.arc(px, yMid - 1, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (prop.type === 'server_rack') {
      ctx.fillStyle = '#16191D';
      ctx.fillRect(prop.x, prop.y + prop.h - 8, prop.w, 8);
      ctx.fillStyle = '#24292F';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h - 6);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(prop.x, prop.y, prop.w, prop.h - 6);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#525A65' : '#333940';
        ctx.fillRect(prop.x + 6, prop.y + 5 + i * 6, prop.w - 12, 3.5);
      }
    } else if (prop.type === 'filing_cabinet') {
      ctx.fillStyle = '#3D4249';
      ctx.fillRect(prop.x, prop.y + prop.h - 7, prop.w, 7);
      ctx.fillStyle = '#646C75';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h - 6);
      ctx.strokeStyle = '#2D3238';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(prop.x, prop.y, prop.w, prop.h - 6);
      // Drawer dividers & brass pulls
      ctx.fillStyle = '#334155';
      ctx.fillRect(prop.x + 4, prop.y + 6, prop.w - 8, 10);
      ctx.fillRect(prop.x + 4, prop.y + 19, prop.w - 8, 10);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(prop.x + prop.w * 0.5 - 5, prop.y + 10, 10, 2);
      ctx.fillRect(prop.x + prop.w * 0.5 - 5, prop.y + 23, 10, 2);
    } else if (prop.type === 'pillar') {
      ctx.fillStyle = '#9C9488';
      ctx.fillRect(prop.x, prop.y + prop.h - 6, prop.w, 6);
      ctx.fillStyle = '#D2CBC0';
      ctx.fillRect(prop.x, prop.y - 4, prop.w, prop.h);
      ctx.strokeStyle = '#7D766A';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(prop.x, prop.y - 4, prop.w, prop.h);
    } else if (prop.type === 'pedestal') {
      ctx.fillStyle = '#1F2327';
      ctx.fillRect(prop.x, prop.y + prop.h - 7, prop.w, 7);
      ctx.fillStyle = '#2F343A';
      ctx.fillRect(prop.x, prop.y - 3, prop.w, prop.h - 2);
      ctx.strokeStyle = '#B8924A';
      ctx.lineWidth = 2;
      ctx.strokeRect(prop.x + 4, prop.y + 1, prop.w - 8, prop.h - 10);
      ctx.fillStyle = 'rgba(186, 220, 235, 0.25)';
      ctx.fillRect(prop.x + 8, prop.y + 5, prop.w - 16, prop.h - 18);
    } else if (prop.type === 'plant') {
      const cx = prop.x + prop.w * 0.5;
      const cy = prop.y + prop.h * 0.5;
      const r = prop.w * 0.52;
      ctx.fillStyle = '#7C4A2D';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, r * 0.58, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 7; i++) {
        const a = (i * Math.PI * 2) / 7 + 0.2;
        ctx.fillStyle = i % 2 === 0 ? '#2D5935' : '#3C7046';
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * r * 0.44, cy - 3 + Math.sin(a) * r * 0.36, r * 0.52, r * 0.24, a, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (prop.type === 'poker_table') {
      ctx.fillStyle = '#3B2214';
      ctx.beginPath();
      ctx.roundRect(prop.x, prop.y, prop.w, prop.h, 24);
      ctx.fill();
      ctx.strokeStyle = '#78482A';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#14532D';
      ctx.beginPath();
      ctx.roundRect(prop.x + 8, prop.y + 8, prop.w - 16, prop.h - 16, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Chip stacks & cards
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(prop.x + prop.w * 0.34, prop.y + prop.h * 0.5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(prop.x + prop.w * 0.44, prop.y + prop.h * 0.52, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(prop.x + prop.w * 0.56, prop.y + prop.h * 0.44, 7, 10);
      ctx.fillRect(prop.x + prop.w * 0.65, prop.y + prop.h * 0.46, 7, 10);
    } else if (prop.type === 'roulette_table') {
      ctx.fillStyle = '#361F13';
      ctx.beginPath();
      ctx.roundRect(prop.x, prop.y, prop.w, prop.h, 10);
      ctx.fill();
      ctx.fillStyle = '#166534';
      ctx.fillRect(prop.x + 7, prop.y + 7, prop.w - 14, prop.h - 14);
      // Roulette wheel on left
      const wx = prop.x + 26;
      const wy = prop.y + prop.h * 0.5;
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.arc(wx, wy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(wx, wy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.arc(wx, wy, 4, 0, Math.PI * 2);
      ctx.fill();
      // Betting grid on right
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(prop.x + 52, prop.y + 13, prop.w - 64, prop.h - 26);
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(prop.x + 56, prop.y + 17, 14, 12);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(prop.x + 73, prop.y + 17, 14, 12);
    } else if (prop.type === 'slot_bank') {
      ctx.fillStyle = '#1C1917';
      ctx.fillRect(prop.x, prop.y + prop.h - 6, prop.w, 6);
      ctx.fillStyle = '#334155';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h - 4);
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(prop.x, prop.y, prop.w, prop.h - 4);
      const count = Math.max(3, Math.floor(prop.w / 26));
      for (let i = 0; i < count; i++) {
        const sx = prop.x + 6 + i * ((prop.w - 12) / count);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(sx, prop.y + 5, 16, 14);
        ctx.fillStyle = i % 2 === 0 ? '#FBBF24' : '#F87171';
        ctx.fillRect(sx + 2, prop.y + 7, 12, 6);
      }
    } else if (prop.type === 'bar_counter') {
      ctx.fillStyle = '#2B180E';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2;
      ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
      ctx.fillStyle = '#4B2C1B';
      ctx.fillRect(prop.x + 12, prop.y + 12, prop.w - 24, prop.h - 24);
      // Bottles & crystal glasses
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(prop.x + 28, prop.y + 26, 4, 0, Math.PI * 2);
      ctx.arc(prop.x + 42, prop.y + 26, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(prop.x + prop.w - 28, prop.y + prop.h - 26, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.type === 'statue') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(prop.x + prop.w * 0.5, prop.y + prop.h * 0.5, prop.w * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(prop.x + prop.w * 0.45, prop.y + prop.h * 0.44, prop.w * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.type === 'hedge') {
      ctx.fillStyle = '#14311A';
      ctx.beginPath();
      ctx.roundRect(prop.x, prop.y, prop.w, prop.h, 8);
      ctx.fill();
      ctx.fillStyle = '#1F4B28';
      ctx.beginPath();
      ctx.roundRect(prop.x + 3, prop.y + 2, prop.w - 6, prop.h - 6, 6);
      ctx.fill();
      ctx.strokeStyle = '#2F6B3A';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (prop.type === 'fountain') {
      const cx = prop.x + prop.w * 0.5;
      const cy = prop.y + prop.h * 0.5;
      const r = prop.w * 0.48;
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0E7490';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.type === 'grand_table') {
      ctx.fillStyle = '#381E12';
      ctx.fillRect(prop.x, prop.y + prop.h - 7, prop.w, 7);
      ctx.fillStyle = '#5E3420';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h - 5);
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(prop.x + 2, prop.y + 2, prop.w - 4, prop.h - 9);
      // Table runner & plates
      ctx.fillStyle = '#EAE6DC';
      ctx.fillRect(prop.x + 14, prop.y + prop.h * 0.42, prop.w - 28, 8);
      for (let i = 0; i < 4; i++) {
        const px = prop.x + 24 + i * ((prop.w - 48) / 3);
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(px, prop.y + 12, 5, 0, Math.PI * 2);
        ctx.arc(px, prop.y + prop.h - 17, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (prop.type === 'pool') {
      // Luxury stone coping deck
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.roundRect(prop.x, prop.y, prop.w, prop.h, 10);
      ctx.fill();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Deep turquoise water gradient
      const waterGrad = ctx.createLinearGradient(prop.x, prop.y, prop.x + prop.w, prop.y + prop.h);
      waterGrad.addColorStop(0, '#0284C7');
      waterGrad.addColorStop(0.5, '#0EA5E9');
      waterGrad.addColorStop(1, '#0369A1');
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.roundRect(prop.x + 8, prop.y + 8, prop.w - 16, prop.h - 16, 6);
      ctx.fill();

      // Pool tile shimmer lines & submerged underwater glow
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.36)';
      ctx.lineWidth = 1.4;
      for (let rx = prop.x + 24; rx < prop.x + prop.w - 20; rx += 32) {
        ctx.beginPath();
        ctx.moveTo(rx, prop.y + 18);
        ctx.quadraticCurveTo(rx + 8, prop.y + prop.h * 0.5, rx, prop.y + prop.h - 18);
        ctx.stroke();
      }
      // Underwater steps at right corner & stainless ladder
      ctx.fillStyle = 'rgba(224, 242, 254, 0.35)';
      ctx.fillRect(prop.x + prop.w - 30, prop.y + 12, 18, 28);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(prop.x + 20, prop.y + 4);
      ctx.lineTo(prop.x + 20, prop.y + 16);
      ctx.moveTo(prop.x + 30, prop.y + 4);
      ctx.lineTo(prop.x + 30, prop.y + 16);
      ctx.stroke();
    } else if (prop.type === 'spotlight') {
      // Garden exterior spotlight fixture + golden illumination cone across grass
      const cx = prop.x + prop.w * 0.5;
      const cy = prop.y + prop.h * 0.5;
      const ang = prop.angle ?? 0;
      const beamLen = 96;
      const glow = ctx.createRadialGradient(cx, cy, 4, cx + Math.cos(ang) * 44, cy + Math.sin(ang) * 44, beamLen);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
      glow.addColorStop(0.55, 'rgba(253, 224, 71, 0.16)');
      glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, beamLen, ang - 0.48, ang + 0.48);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * 3, cy + Math.sin(ang) * 3, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.type === 'stairwell') {
      // Architectural basement stairwell descent steps + steel handrails
      ctx.fillStyle = '#1E242B';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
      const steps = Math.max(5, Math.floor(prop.w / 14));
      for (let i = 0; i < steps; i++) {
        const sx = prop.x + i * (prop.w / steps);
        const shade = 78 - i * 6;
        ctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 12})`;
        ctx.fillRect(sx + 1, prop.y + 5, prop.w / steps - 2, prop.h - 10);
      }
      // Side handrails
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(prop.x + 2, prop.y + 3, prop.w - 4, 3);
      ctx.fillRect(prop.x + 2, prop.y + prop.h - 6, prop.w - 4, 3);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.font = '700 10px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(prop.label || 'SÓTANO ↘', prop.x + prop.w * 0.5, prop.y + prop.h * 0.5 + 4);
    } else if (prop.type === 'jacuzzi') {
      // Luxury deck jacuzzi with illuminated cyan spa water & foam jets
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(prop.x, prop.y, prop.w, prop.h, 14);
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.stroke();
      const jGrad = ctx.createRadialGradient(
        prop.x + prop.w * 0.5,
        prop.y + prop.h * 0.5,
        4,
        prop.x + prop.w * 0.5,
        prop.y + prop.h * 0.5,
        Math.max(prop.w, prop.h) * 0.52
      );
      jGrad.addColorStop(0, '#38BDF8');
      jGrad.addColorStop(0.7, '#0284C7');
      jGrad.addColorStop(1, '#0369A1');
      ctx.fillStyle = jGrad;
      ctx.beginPath();
      ctx.roundRect(prop.x + 7, prop.y + 7, prop.w - 14, prop.h - 14, 10);
      ctx.fill();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
      for (let i = 0; i < 6; i++) {
        const bx = prop.x + 16 + ((i * 23) % Math.max(18, prop.w - 32));
        const by = prop.y + 16 + ((i * 19) % Math.max(18, prop.h - 32));
        ctx.beginPath();
        ctx.arc(bx, by, 3 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (prop.type === 'engine_turbine') {
      // Heavy chrome marine turbine engine block
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(prop.x, prop.y + prop.h - 7, prop.w, 7);
      const tGrad = ctx.createLinearGradient(prop.x, prop.y, prop.x, prop.y + prop.h);
      tGrad.addColorStop(0, '#64748B');
      tGrad.addColorStop(0.5, '#334155');
      tGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.roundRect(prop.x, prop.y, prop.w, prop.h - 5, 5);
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Cooling fins & brass pressure gauges
      ctx.fillStyle = '#0F172A';
      for (let rx = prop.x + 10; rx < prop.x + prop.w - 20; rx += 14) {
        ctx.fillRect(rx, prop.y + 6, 8, prop.h - 18);
      }
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(prop.x + prop.w - 12, prop.y + 12, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(prop.x + prop.w - 12, prop.y + prop.h - 16, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.type === 'vip_bed') {
      // Luxury VIP cabin king bed with navy/gold duvet & pillows
      ctx.fillStyle = '#3E2723';
      ctx.beginPath();
      ctx.roundRect(prop.x, prop.y, prop.w, prop.h, 5);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.roundRect(prop.x + 4, prop.y + 4, prop.w - 8, prop.h - 8, 4);
      ctx.fill();
      // Navy duvet with gold trim
      ctx.fillStyle = '#1E3A5F';
      ctx.fillRect(prop.x + 4, prop.y + prop.h * 0.36, prop.w - 8, prop.h * 0.58);
      ctx.fillStyle = '#D97706';
      ctx.fillRect(prop.x + 4, prop.y + prop.h * 0.36, prop.w - 8, 4);
      // Twin crisp white pillows
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(prop.x + 8, prop.y + 8, prop.w * 0.38, prop.h * 0.22, 3);
      ctx.roundRect(prop.x + prop.w * 0.54, prop.y + 8, prop.w * 0.38, prop.h * 0.22, 3);
      ctx.fill();
    } else if (prop.type === 'auction_stage') {
      // Imperial crimson & gold auction podium stage
      ctx.fillStyle = '#3B0A16';
      ctx.fillRect(prop.x, prop.y + prop.h - 8, prop.w, 8);
      ctx.fillStyle = '#6B1226';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h - 6);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.strokeRect(prop.x + 2, prop.y + 2, prop.w - 4, prop.h - 10);
      // Mahogany auctioneer lectern
      ctx.fillStyle = '#451A03';
      ctx.fillRect(prop.x + prop.w * 0.5 - 16, prop.y + prop.h * 0.5 - 14, 32, 24);
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(prop.x + prop.w * 0.5 - 16, prop.y + prop.h * 0.5 - 14, 32, 24);
    } else if (prop.type === 'glass_case') {
      // Illuminated auction / museum sapphire glass display case
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.fillRect(prop.x + 4, prop.y + 4, prop.w - 8, prop.h - 8);
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(prop.x + 3, prop.y + 3, prop.w - 6, prop.h - 6);
      // Glinting treasure relic inside
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(prop.x + prop.w * 0.5, prop.y + prop.h * 0.5, Math.min(prop.w, prop.h) * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.type === 'helipad_mark') {
      // Walkable rooftop helipad circle with bold amber 'H'
      const cx = prop.x + prop.w * 0.5;
      const cy = prop.y + prop.h * 0.5;
      const r = Math.min(prop.w, prop.h) * 0.48;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.font = '800 32px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('H', cx, cy + 11);
    }

    ctx.restore();
  }

  private drawGetawayVan(ctx: CanvasRenderingContext2D, prop: PropObject, engine: HeistEngine) {
    // Compute 2-second getaway animation state
    let vanOffsetY = 0;
    let rearDoorOpen = 1; // 1 = wide open, 0 = shut
    let brakeBright = false;
    let exhaustAlpha = 0;

    if (engine.escaping) {
      const t = engine.escapeTimer;
      if (t >= 0.62 && t < 1.05) {
        rearDoorOpen = 1 - (t - 0.62) / 0.43;
        brakeBright = true;
      } else if (t >= 1.05) {
        rearDoorOpen = 0;
        const accel = (t - 1.05) / 0.95;
        vanOffsetY = -accel * accel * 420;
        exhaustAlpha = Math.max(0, 1 - accel * 0.5);
      }
    } else if (engine.victory) {
      vanOffsetY = -420;
      rearDoorOpen = 0;
    }

    const vx = prop.x;
    const vy = prop.y + vanOffsetY;
    const vw = prop.w;
    const vh = prop.h;

    if (prop.label === 'LANCHA') {
      ctx.save();
      // Stealth tactical escape speedboat moored alongside the yacht
      ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
      ctx.beginPath();
      ctx.ellipse(vx + vw * 0.5, vy + vh * 0.55, vw * 0.62, vh * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();

      if (exhaustAlpha > 0.05) {
        ctx.fillStyle = `rgba(224, 242, 254, ${exhaustAlpha * 0.55})`;
        ctx.beginPath();
        ctx.ellipse(vx + vw * 0.5, vy + vh + 24, 22, 36, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pointed black stealth hull
      const hullGrad = ctx.createLinearGradient(vx, vy, vx + vw, vy);
      hullGrad.addColorStop(0, '#0F172A');
      hullGrad.addColorStop(0.5, '#1E293B');
      hullGrad.addColorStop(1, '#0B0F17');
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.moveTo(vx + vw * 0.5, vy);
      ctx.quadraticCurveTo(vx + vw, vy + vh * 0.28, vx + vw - 6, vy + vh - 8);
      ctx.lineTo(vx + 6, vy + vh - 8);
      ctx.quadraticCurveTo(vx, vy + vh * 0.28, vx + vw * 0.5, vy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Tinted curved marine windshield & cockpit seats
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.moveTo(vx + vw * 0.5, vy + 28);
      ctx.lineTo(vx + vw - 16, vy + 52);
      ctx.lineTo(vx + 16, vy + 52);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.fillRect(vx + 18, vy + 62, vw - 36, 48);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(vx + 22, vy + 70, vw - 44, 12);
      ctx.fillRect(vx + 22, vy + 92, vw - 44, 12);
      // Twin outboard motors
      ctx.fillStyle = '#090D16';
      ctx.fillRect(vx + vw * 0.5 - 16, vy + vh - 10, 12, 14);
      ctx.fillRect(vx + vw * 0.5 + 4, vy + vh - 10, 12, 14);
      ctx.restore();
      return;
    }

    if (prop.label === 'HELICÓPTERO') {
      ctx.save();
      const cx = vx + vw * 0.5;
      const cy = vy + vh * 0.45;
      const rotorAngle = engine.tick * (engine.escaping ? 0.58 : 0.14);

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.beginPath();
      ctx.ellipse(cx + 8, cy + 12, vw * 0.44, vh * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      // Landing skids
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(vx + 12, vy + 24);
      ctx.lineTo(vx + 12, vy + 108);
      ctx.moveTo(vx + vw - 12, vy + 24);
      ctx.lineTo(vx + vw - 12, vy + 108);
      ctx.stroke();

      // Tail boom + horizontal stabilizer
      ctx.fillStyle = '#141820';
      ctx.fillRect(cx - 6, vy + 98, 12, 46);
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - 22, vy + 132, 44, 7);

      // Stealth fuselage & glass cockpit canopy
      ctx.fillStyle = '#181E27';
      ctx.beginPath();
      ctx.ellipse(cx, cy, vw * 0.34, vh * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 18, vw * 0.24, 18, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Spinning main rotor blades + translucent disc blur
      ctx.fillStyle = 'rgba(203, 213, 225, 0.1)';
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotorAngle);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-54, 0);
      ctx.lineTo(54, 0);
      ctx.moveTo(0, -54);
      ctx.lineTo(0, 54);
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
      return;
    }

    ctx.save();

    // 1. Twin Headlight Cones illuminating the alley ahead (-Y direction)
    const drawHeadlight = (lx: number, ly: number) => {
      const beam = ctx.createRadialGradient(lx, ly, 4, lx, ly - 170, 180);
      beam.addColorStop(0, 'rgba(254, 249, 195, 0.46)');
      beam.addColorStop(0.45, 'rgba(254, 240, 138, 0.16)');
      beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(lx - 5, ly);
      ctx.lineTo(lx - 38, ly - 185);
      ctx.lineTo(lx + 38, ly - 185);
      ctx.lineTo(lx + 5, ly);
      ctx.closePath();
      ctx.fill();
    };
    drawHeadlight(vx + 18, vy + 2);
    drawHeadlight(vx + vw - 18, vy + 2);

    // 2. Red Tail Light / Brake Light Glow on the asphalt behind (+Y direction)
    const tailAlpha = brakeBright ? 0.55 : 0.28;
    const tailGlow = ctx.createRadialGradient(vx + vw * 0.5, vy + vh + 6, 6, vx + vw * 0.5, vy + vh + 12, 48);
    tailGlow.addColorStop(0, `rgba(239, 68, 68, ${tailAlpha})`);
    tailGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = tailGlow;
    ctx.fillRect(vx - 12, vy + vh - 6, vw + 24, 52);

    // Subtle exhaust puffs when accelerating
    if (exhaustAlpha > 0.05) {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = `rgba(148, 163, 184, ${exhaustAlpha * (0.28 - i * 0.07)})`;
        ctx.beginPath();
        ctx.arc(vx + 20 + Math.sin(engine.escapeTimer * 12 + i) * 4, vy + vh + 12 + i * 16, 7 + i * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.roundRect(vx + 6, vy + 7, vw, vh, 12);
    ctx.fill();

    // 4. Tires
    ctx.fillStyle = '#090B0E';
    ctx.fillRect(vx - 4, vy + 20, 6, 24);
    ctx.fillRect(vx + vw - 2, vy + 20, 6, 24);
    ctx.fillRect(vx - 4, vy + vh - 46, 6, 26);
    ctx.fillRect(vx + vw - 2, vy + vh - 46, 6, 26);

    // 5. Side Wing Mirrors
    ctx.fillStyle = '#1E242B';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(vx - 10, vy + 30, 10, 7, 2);
    ctx.roundRect(vx + vw, vy + 30, 10, 7, 2);
    ctx.fill();
    ctx.stroke();

    // 6. Open Rear Cargo Bay Interior (visible at bottom when doors open)
    ctx.fillStyle = '#111418';
    ctx.fillRect(vx + 8, vy + vh - 26, vw - 16, 26);
    ctx.strokeStyle = '#2A3038';
    ctx.lineWidth = 1;
    for (let x = vx + 16; x < vx + vw - 14; x += 10) {
      ctx.beginPath();
      ctx.moveTo(x, vy + vh - 24);
      ctx.lineTo(x, vy + vh - 2);
      ctx.stroke();
    }

    // 7. Sculpted Armored Black Chassis & Roof (stealth armored truck aesthetic, no roof text)
    const bodyGrad = ctx.createLinearGradient(vx, vy, vx + vw, vy);
    bodyGrad.addColorStop(0, '#0C0E12');
    bodyGrad.addColorStop(0.22, '#171B21');
    bodyGrad.addColorStop(0.5, '#222730');
    bodyGrad.addColorStop(0.78, '#161A20');
    bodyGrad.addColorStop(1, '#0B0D10');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(vx, vy, vw, vh - (rearDoorOpen > 0.2 ? 10 : 0), 10);
    ctx.fill();
    ctx.strokeStyle = '#3B424E';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Reinforced armored bull-bar & hood seams
    ctx.fillStyle = '#090B0E';
    ctx.fillRect(vx + 10, vy - 2, vw - 20, 4);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(vx + 14, vy + 18);
    ctx.lineTo(vx + 18, vy + 4);
    ctx.moveTo(vx + vw - 14, vy + 18);
    ctx.lineTo(vx + vw - 18, vy + 4);
    ctx.stroke();

    // Tinted Armored Windshield with diagonal reflections & wipers
    const glassGrad = ctx.createLinearGradient(vx + 12, vy + 16, vx + vw - 12, vy + 42);
    glassGrad.addColorStop(0, '#0F172A');
    glassGrad.addColorStop(0.42, '#334155');
    glassGrad.addColorStop(0.5, '#64748B');
    glassGrad.addColorStop(0.62, '#1E293B');
    glassGrad.addColorStop(1, '#090D16');
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.roundRect(vx + 10, vy + 16, vw - 20, 23, 4);
    ctx.fill();
    ctx.strokeStyle = '#090B0E';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Wipers
    ctx.strokeStyle = '#07090C';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(vx + 18, vy + 36);
    ctx.lineTo(vx + 38, vy + 28);
    ctx.moveTo(vx + vw * 0.52, vy + 36);
    ctx.lineTo(vx + vw - 18, vy + 28);
    ctx.stroke();

    // Armored roof plate, tactical roof rails, hatch & vents
    ctx.strokeStyle = '#2B313B';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(vx + 9, vy + 46, vw - 18, vh - 72);

    // Side roof rack rails
    ctx.fillStyle = '#0F1216';
    ctx.fillRect(vx + 7, vy + 48, 3, vh - 76);
    ctx.fillRect(vx + vw - 10, vy + 48, 3, vh - 76);

    // Roof ribs
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 2;
    for (let ry = vy + 56; ry < vy + vh - 30; ry += 16) {
      ctx.beginPath();
      ctx.moveTo(vx + 14, ry);
      ctx.lineTo(vx + vw - 14, ry);
      ctx.stroke();
    }

    // Armored roof escape hatch & ventilation unit
    ctx.fillStyle = '#14181E';
    ctx.beginPath();
    ctx.roundRect(vx + vw * 0.5 - 16, vy + 66, 32, 24, 3);
    ctx.fill();
    ctx.strokeStyle = '#333B46';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#0B0D11';
    ctx.fillRect(vx + vw * 0.5 - 10, vy + 71, 20, 4);
    ctx.fillRect(vx + vw * 0.5 - 10, vy + 79, 20, 4);

    // Headlight lenses (front top)
    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(vx + 11, vy + 1, 14, 4);
    ctx.fillRect(vx + vw - 25, vy + 1, 14, 4);

    // 8. Rear Twin Armored Cargo Doors
    const halfDoor = (vw - 12) * 0.5;
    const swing = rearDoorOpen * (Math.PI * 0.58);
    const lx1 = vx + 6;
    const ly1 = vy + vh - 4;
    const lx2 = lx1 + Math.cos(swing) * halfDoor;
    const ly2 = ly1 + Math.sin(swing) * halfDoor;
    const rx1 = vx + vw - 6;
    const ry1 = vy + vh - 4;
    const rx2 = rx1 - Math.cos(swing) * halfDoor;
    const ry2 = ry1 + Math.sin(swing) * halfDoor;

    ctx.strokeStyle = '#242A32';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(lx1, ly1);
    ctx.lineTo(lx2, ly2);
    ctx.moveTo(rx1, ry1);
    ctx.lineTo(rx2, ry2);
    ctx.stroke();

    // Red Tail Lights / Brake Lights
    ctx.fillStyle = brakeBright ? '#FF3B3B' : '#EF4444';
    ctx.fillRect(vx + 5, vy + vh - 7, 13, 5);
    ctx.fillRect(vx + vw - 18, vy + vh - 7, 13, 5);
    if (brakeBright) {
      ctx.fillStyle = '#FCA5A5';
      ctx.fillRect(vx + 8, vy + vh - 6, 7, 2.5);
      ctx.fillRect(vx + vw - 15, vy + vh - 6, 7, 2.5);
    }

    ctx.restore();
  }

  private drawInteractables(ctx: CanvasRenderingContext2D, engine: HeistEngine) {
    for (const it of engine.interactables) {
      if (it.kind === 'loot') continue;
      ctx.save();
      if (it.kind === 'terminal') {
        ctx.fillStyle = it.completed ? '#1D2227' : '#252B31';
        ctx.beginPath();
        ctx.roundRect(it.x - 14, it.y - 10, 28, 20, 4);
        ctx.fill();
        ctx.strokeStyle = it.completed ? '#475569' : '#D99F2D';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = it.completed ? '#334155' : '#EAB308';
        ctx.fillRect(it.x - 9, it.y - 6, 18, 8);

        ctx.fillStyle = it.completed ? 'rgba(148,163,184,0.65)' : '#F5D07A';
        ctx.font = '700 10px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(it.completed ? 'HACKEADO' : 'TERMINAL', it.x, it.y + 22);
      } else if (it.kind === 'keycard') {
        if (!it.completed) {
          ctx.fillStyle = '#F5F2EB';
          ctx.fillRect(it.x - 10, it.y - 6, 20, 13);
          ctx.fillStyle = '#D99F2D';
          ctx.fillRect(it.x - 10, it.y - 2, 20, 4);
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 1;
          ctx.strokeRect(it.x - 10, it.y - 6, 20, 13);

          ctx.fillStyle = '#FDE68A';
          ctx.font = '700 10px "Barlow Condensed", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('TARJETA', it.x, it.y + 19);
        }
      } else if (it.kind === 'safe') {
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.fillRect(it.x - 12, it.y - 8, 34, 34);
        ctx.fillStyle = '#1B2025';
        ctx.fillRect(it.x - 16, it.y - 12, 32, 32);
        const steelGrad = ctx.createLinearGradient(it.x - 16, it.y - 18, it.x + 16, it.y + 12);
        steelGrad.addColorStop(0, '#47515C');
        steelGrad.addColorStop(0.5, '#2E343C');
        steelGrad.addColorStop(1, '#1F242A');
        ctx.fillStyle = steelGrad;
        ctx.fillRect(it.x - 16, it.y - 18, 32, 30);
        ctx.strokeStyle = it.completed ? '#4ADE80' : '#94A3B8';
        ctx.lineWidth = 2;
        ctx.strokeRect(it.x - 16, it.y - 18, 32, 30);
        // Corner bolts & digital keypad
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(it.x - 13, it.y - 15, 2.5, 2.5);
        ctx.fillRect(it.x + 10.5, it.y - 15, 2.5, 2.5);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(it.x + 5, it.y - 11, 8, 10);
        ctx.fillStyle = it.completed ? '#22C55E' : '#F59E0B';
        ctx.fillRect(it.x + 6.5, it.y - 9.5, 5, 2.5);

        ctx.fillStyle = '#64748B';
        ctx.beginPath();
        ctx.arc(it.x - 3, it.y - 3, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        const safeTitle = it.completed
          ? 'ABIERTA'
          : it.id === 'safe_man_1' || it.id === 'safe_bc_1' || it.id === 'safe_sky_1'
            ? 'CAJA A'
            : it.id === 'safe_man_2' || it.id === 'safe_bc_2' || it.id === 'safe_sky_2'
              ? 'CAJA B'
              : 'CAJA FUERTE';
        ctx.fillStyle = it.completed ? '#86EFAC' : '#E2E8F0';
        ctx.font = '700 10px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(safeTitle, it.x, it.y + 28);
      } else if (it.kind === 'clue') {
        // Real physical Escape Room objects integrated into the room (NO floating 'PISTA' signs!)
        const vis = it.clueVisual || 'note';
        const tSec = engine.tick / 60;
        const pulse = 0.5 + 0.5 * Math.sin(tSec * 4.4 + it.x * 0.03);

        // Subtle pulsing golden halo under uninvestigated clue objects only
        if (!it.completed) {
          const glowRadius = 24 + pulse * 6;
          const halo = ctx.createRadialGradient(it.x, it.y, 2, it.x, it.y, glowRadius);
          halo.addColorStop(0, `rgba(251, 191, 36, ${0.34 + pulse * 0.18})`);
          halo.addColorStop(0.58, `rgba(245, 158, 11, ${0.14 + pulse * 0.1})`);
          halo.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(it.x, it.y, glowRadius, 0, Math.PI * 2);
          ctx.fill();
        }

        const drawGoldenOutline = (rx: number, ry: number, rw: number, rh: number, rad = 3) => {
          if (it.completed) return;
          ctx.save();
          ctx.shadowColor = `rgba(251, 191, 36, ${0.7 + pulse * 0.3})`;
          ctx.shadowBlur = 7 + pulse * 5;
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.72 + pulse * 0.28})`;
          ctx.lineWidth = 1.6 + pulse * 0.55;
          ctx.beginPath();
          ctx.roundRect(rx, ry, rw, rh, rad);
          ctx.stroke();
          ctx.restore();
        };

        if (vis === 'fusebox') {
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(it.x - 10, it.y - 8, 24, 20);
          ctx.fillStyle = '#334155';
          ctx.fillRect(it.x - 12, it.y - 10, 24, 20);
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(it.x - 12, it.y - 10, 24, 20);
          // Warning amber triangle + status LED
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.moveTo(it.x - 2, it.y - 6);
          ctx.lineTo(it.x - 7, it.y + 3);
          ctx.lineTo(it.x + 3, it.y + 3);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = it.completed ? '#22C55E' : '#EF4444';
          ctx.beginPath();
          ctx.arc(it.x + 7, it.y - 5, 2.2, 0, Math.PI * 2);
          ctx.fill();
          drawGoldenOutline(it.x - 14, it.y - 12, 28, 24, 3);
        } else if (vis === 'cabinet') {
          // Slightly open metal drawer with manila dossier peeking out
          ctx.fillStyle = '#475569';
          ctx.fillRect(it.x - 11, it.y - 6, 22, 11);
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(it.x - 11, it.y - 6, 22, 11);
          ctx.fillStyle = it.completed ? '#94A3B8' : '#E7C88B';
          ctx.fillRect(it.x - 7, it.y - 4, 14, 6);
          drawGoldenOutline(it.x - 13, it.y - 8, 26, 15, 2.5);
        } else if (vis === 'pc') {
          // Illuminated office workstation monitor + keyboard
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(it.x - 11, it.y - 9, 22, 14);
          ctx.fillStyle = it.completed ? '#334155' : '#38BDF8';
          ctx.fillRect(it.x - 9, it.y - 7, 18, 9);
          ctx.fillStyle = '#475569';
          ctx.fillRect(it.x - 8, it.y + 7, 16, 4);
          drawGoldenOutline(it.x - 13, it.y - 11, 26, 24, 3);
        } else if (vis === 'frame') {
          // Ornate brass plaque / tilted frame detail (no floating text)
          ctx.fillStyle = '#78350F';
          ctx.fillRect(it.x - 11, it.y - 7, 22, 14);
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(it.x - 11, it.y - 7, 22, 14);
          ctx.fillStyle = it.completed ? '#64748B' : '#FDE68A';
          ctx.fillRect(it.x - 6, it.y - 3, 12, 6);
          drawGoldenOutline(it.x - 13, it.y - 9, 26, 18, 2.5);
        } else if (vis === 'postit') {
          ctx.fillStyle = it.completed ? '#78716C' : '#FDE047';
          ctx.fillRect(it.x - 7, it.y - 7, 14, 14);
          drawGoldenOutline(it.x - 9, it.y - 9, 18, 18, 2);
        } else {
          // Realistic open dossier / ledger book on surface
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(it.x - 7, it.y - 7, 16, 18);
          ctx.fillStyle = it.completed ? '#64748B' : '#F5F1E6';
          ctx.fillRect(it.x - 8, it.y - 9, 16, 18);
          ctx.strokeStyle = '#78716C';
          ctx.lineWidth = 1;
          ctx.strokeRect(it.x - 8, it.y - 9, 16, 18);
          ctx.fillStyle = '#334155';
          ctx.fillRect(it.x - 5, it.y - 5, 10, 1.8);
          ctx.fillRect(it.x - 5, it.y - 1, 8, 1.8);
          ctx.fillRect(it.x - 5, it.y + 3, 9, 1.8);
          drawGoldenOutline(it.x - 10, it.y - 11, 20, 22, 2.5);
        }
      }
      ctx.restore();
    }

    for (const bag of engine.lootBags) {
      if (bag.extracted || bag.carrierOpId !== null) continue;
      const it = engine.interactables.find((x) => x.id === bag.id);
      const lockedBySingle =
        bag.inOriginalSpot &&
        it?.requiresSafeOpen &&
        !engine.interactables.find((s) => s.id === it.requiresSafeOpen)?.completed;
      const lockedByMulti =
        bag.inOriginalSpot &&
        it?.requiresSafeIds &&
        it.requiresSafeIds.length > 0 &&
        !it.requiresSafeIds.every((sid) => engine.interactables.find((s) => s.id === sid)?.completed);
      const lockedBySafe = Boolean(lockedBySingle || lockedByMulti);

      ctx.save();
      ctx.globalAlpha = lockedBySafe ? 0.45 : 1;

      if (bag.id === 'loot_casino' || bag.id === 'loot_diamond' || bag.id === 'loot_royal_jewels') {
        const isCasino = bag.id === 'loot_casino';
        const isRoyal = bag.id === 'loot_royal_jewels';
        const t = engine.tick / 60;
        const pulse = 0.85 + Math.sin(t * 4.5) * 0.18;

        // Radiant glow halo when unlocked & ready to grab
        if (!lockedBySafe) {
          const halo = ctx.createRadialGradient(bag.x, bag.y - 4, 2, bag.x, bag.y - 4, 34 * pulse);
          halo.addColorStop(
            0,
            isRoyal
              ? 'rgba(253, 224, 71, 0.78)'
              : isCasino
                ? 'rgba(251, 191, 36, 0.72)'
                : 'rgba(125, 211, 252, 0.72)'
          );
          halo.addColorStop(
            0.5,
            isRoyal
              ? 'rgba(168, 85, 247, 0.36)'
              : isCasino
                ? 'rgba(244, 63, 94, 0.34)'
                : 'rgba(56, 189, 248, 0.34)'
          );
          halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(bag.x, bag.y - 4, 34 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }

        // Dark velvet cushion base
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.roundRect(bag.x - 16, bag.y - 12, 34, 24, 5);
        ctx.fill();

        ctx.fillStyle = isRoyal ? '#3B0764' : isCasino ? '#4C0519' : '#0F172A';
        ctx.beginPath();
        ctx.roundRect(bag.x - 17, bag.y - 15, 34, 24, 5);
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Multi-faceted brilliant jewel centerpiece
        const jx = bag.x;
        const jy = bag.y - 4;
        const jGrad = ctx.createLinearGradient(jx - 11, jy - 11, jx + 11, jy + 11);
        if (isRoyal) {
          jGrad.addColorStop(0, '#FEF9C3');
          jGrad.addColorStop(0.4, '#C084FC');
          jGrad.addColorStop(0.75, '#7E22CE');
          jGrad.addColorStop(1, '#F59E0B');
        } else if (isCasino) {
          jGrad.addColorStop(0, '#FFF1F2');
          jGrad.addColorStop(0.35, '#FB7185');
          jGrad.addColorStop(0.7, '#E11D48');
          jGrad.addColorStop(1, '#F59E0B');
        } else {
          jGrad.addColorStop(0, '#FFFFFF');
          jGrad.addColorStop(0.4, '#7DD3FC');
          jGrad.addColorStop(1, '#0284C7');
        }
        ctx.fillStyle = jGrad;
        ctx.beginPath();
        ctx.moveTo(jx, jy - 11);
        ctx.lineTo(jx + 11, jy - 3);
        ctx.lineTo(jx + 7, jy + 9);
        ctx.lineTo(jx - 7, jy + 9);
        ctx.lineTo(jx - 11, jy - 3);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Inner facet lines
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(jx - 5, jy - 4);
        ctx.lineTo(jx + 5, jy - 4);
        ctx.lineTo(jx + 3, jy + 4);
        ctx.lineTo(jx - 3, jy + 4);
        ctx.closePath();
        ctx.stroke();

        // Sparkle star glint
        if (!lockedBySafe) {
          const sx = jx + Math.cos(t * 2.5) * 9;
          const sy = jy - 8 + Math.sin(t * 2.5) * 3;
          ctx.fillStyle = '#FEF9C3';
          ctx.fillRect(sx - 4, sy - 0.8, 8, 1.6);
          ctx.fillRect(sx - 0.8, sy - 4, 1.6, 8);
        }

        ctx.fillStyle = '#FEF08A';
        ctx.font = '700 10px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          isRoyal ? 'JOYAS REALES' : isCasino ? 'JOYA DEL CASINO' : 'DIAMANTE',
          bag.x,
          bag.y + 23
        );
      } else {
        ctx.fillStyle = '#2F6F44';
        ctx.fillRect(bag.x - 18, bag.y + 3, 14, 8);
        ctx.strokeStyle = '#A7F3D0';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(bag.x - 18, bag.y + 3, 14, 8);
        ctx.fillStyle = '#EAE6DC';
        ctx.fillRect(bag.x - 13, bag.y + 3, 3, 8);

        const drawGoldBar = (gx: number, gy: number) => {
          ctx.fillStyle = '#996C16';
          ctx.fillRect(gx, gy + 3, 15, 7);
          const gGrad = ctx.createLinearGradient(gx, gy, gx + 15, gy + 7);
          gGrad.addColorStop(0, '#FDE047');
          gGrad.addColorStop(0.5, '#D99F2D');
          gGrad.addColorStop(1, '#FEF08A');
          ctx.fillStyle = gGrad;
          ctx.fillRect(gx, gy, 15, 7);
          ctx.strokeStyle = '#785512';
          ctx.lineWidth = 0.9;
          ctx.strokeRect(gx, gy, 15, 7);
        };
        drawGoldBar(bag.x - 10, bag.y - 9);
        drawGoldBar(bag.x + 3, bag.y - 7);
        drawGoldBar(bag.x - 3, bag.y - 14);

        ctx.fillStyle = '#FEF08A';
        ctx.font = '700 10px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ORO / BOTÍN', bag.x, bag.y + 24);
      }
      ctx.restore();
    }
  }

  private drawLaser(ctx: CanvasRenderingContext2D, las: { x1: number; y1: number; x2: number; y2: number; disabled: boolean }) {
    ctx.save();
    ctx.fillStyle = '#272B30';
    ctx.beginPath();
    ctx.arc(las.x1, las.y1, 5, 0, Math.PI * 2);
    ctx.arc(las.x2, las.y2, 5, 0, Math.PI * 2);
    ctx.fill();

    if (!las.disabled) {
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.35)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(las.x1, las.y1);
      ctx.lineTo(las.x2, las.y2);
      ctx.stroke();

      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(las.x1, las.y1);
      ctx.lineTo(las.x2, las.y2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(las.x1, las.y1);
      ctx.lineTo(las.x2, las.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDoors(ctx: CanvasRenderingContext2D, engine: HeistEngine) {
    for (const d of engine.doors) {
      ctx.save();
      const dx = d.x2 - d.x1;
      const dy = d.y2 - d.y1;
      const len = Math.hypot(dx, dy);
      const baseAngle = Math.atan2(dy, dx);
      const swingAngle = baseAngle - d.openProgress * (Math.PI * 0.46);

      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(d.x1, d.y1);
      ctx.lineTo(d.x2, d.y2);
      ctx.stroke();

      const endX = d.x1 + Math.cos(swingAngle) * len;
      const endY = d.y1 + Math.sin(swingAngle) * len;

      if (d.kind === 'vault') {
        ctx.strokeStyle = '#737B84';
        ctx.lineWidth = 14;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(d.x1, d.y1);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        const mx = (d.x1 + endX) * 0.5;
        const my = (d.y1 + endY) * 0.5;
        ctx.fillStyle = '#3B424A';
        ctx.beginPath();
        ctx.arc(mx, my, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = d.unlocked ? '#86EFAC' : '#D99F2D';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (d.kind === 'keycard') {
        ctx.strokeStyle = '#4B5563';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(d.x1, d.y1);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        const mx = (d.x1 + d.x2) * 0.5;
        const my = (d.y1 + d.y2) * 0.5;
        ctx.fillStyle = d.unlocked ? '#22C55E' : '#DC2626';
        ctx.beginPath();
        ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = '#8C6239';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(d.x1, d.y1);
        ctx.lineTo(endX, endY);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawWalls(ctx: CanvasRenderingContext2D, engine: HeistEngine) {
    // Deep directional cast floor shadows (soft penumbra + dark umbra)
    ctx.save();
    ctx.lineCap = 'square';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    for (const w of engine.level.walls) {
      if (w.isGlass) continue;
      ctx.lineWidth = w.thickness + 12;
      ctx.beginPath();
      ctx.moveTo(w.x1 + 10, w.y1 + 14);
      ctx.lineTo(w.x2 + 10, w.y2 + 14);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.44)';
    for (const w of engine.level.walls) {
      if (w.isGlass) continue;
      ctx.lineWidth = w.thickness + 5;
      ctx.beginPath();
      ctx.moveTo(w.x1 + 5, w.y1 + 8);
      ctx.lineTo(w.x2 + 5, w.y2 + 8);
      ctx.stroke();
    }
    ctx.restore();

    // 2.5D Extruded Walls: vertical face + top coping cap + chamfer highlight
    ctx.save();
    ctx.lineCap = 'square';
    for (const w of engine.level.walls) {
      if (w.isGlass) {
        ctx.strokeStyle = 'rgba(130, 175, 195, 0.58)';
        ctx.lineWidth = w.thickness;
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1 - 1);
        ctx.lineTo(w.x2, w.y2 - 1);
        ctx.stroke();
      } else {
        const isVaultWall = w.thickness >= 16;
        // Extruded tall 3D lower masonry / vault steel vertical face
        ctx.strokeStyle = isVaultWall ? '#10141A' : '#14171C';
        ctx.lineWidth = w.thickness + 3;
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1 + 5.5);
        ctx.lineTo(w.x2, w.y2 + 5.5);
        ctx.stroke();

        // Mid-wall architectural trim
        ctx.strokeStyle = isVaultWall ? '#242B35' : '#252A32';
        ctx.lineWidth = w.thickness + 1;
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1 + 1.5);
        ctx.lineTo(w.x2, w.y2 + 1.5);
        ctx.stroke();

        // Top architectural coping cap
        ctx.strokeStyle = isVaultWall ? '#4C5766' : '#3E4550';
        ctx.lineWidth = Math.max(4, w.thickness - 3);
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1 - 3.5);
        ctx.lineTo(w.x2, w.y2 - 3.5);
        ctx.stroke();

        // Crisp 4D top bevel specular edge
        ctx.strokeStyle = isVaultWall ? 'rgba(226, 232, 240, 0.34)' : 'rgba(226, 232, 240, 0.2)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1 - Math.max(2, w.thickness * 0.32));
        ctx.lineTo(w.x2, w.y2 - Math.max(2, w.thickness * 0.32));
        ctx.stroke();
      }
    }

    // Solid raised concrete masonry cap for central armored pillars (e.g. Level 3 central_core)
    for (const room of engine.level.rooms) {
      if (room.id !== 'central_core') continue;
      const capGrad = ctx.createLinearGradient(room.x, room.y, room.x + room.w, room.y + room.h);
      capGrad.addColorStop(0, '#2B313A');
      capGrad.addColorStop(0.5, '#1F242B');
      capGrad.addColorStop(1, '#14171C');
      ctx.fillStyle = capGrad;
      ctx.fillRect(room.x + 2, room.y + 2, room.w - 4, room.h - 4);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(room.x + 12, room.y + 12, room.w - 24, room.h - 24);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.32)';
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(room.label, room.x + room.w * 0.5, room.y + room.h * 0.5 + 4);
    }

    ctx.restore();
  }

  private drawVisionCones(
    ctx: CanvasRenderingContext2D,
    engine: HeistEngine,
    occluders: ReturnType<typeof buildOcclusionSegments>
  ) {
    const tSec = engine.tick / 60;

    // 1. Rotating CCTV Security Cameras with unmistakable vivid red floor spotlight cone
    for (const cam of engine.cameras) {
      if (cam.disabled) continue;
      const poly = buildVisionConePolygon(cam.x, cam.y, cam.currentAngle, cam.fov, cam.range, occluders, 56);
      ctx.save();
      ctx.beginPath();
      poly.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();

      const grad = ctx.createRadialGradient(cam.x, cam.y, 4, cam.x, cam.y, cam.range);
      if (cam.alertProgress > 0.08) {
        grad.addColorStop(0, 'rgba(248, 113, 113, 0.85)');
        grad.addColorStop(0.5, 'rgba(239, 68, 68, 0.56)');
        grad.addColorStop(1, 'rgba(220, 38, 38, 0.28)');
        ctx.strokeStyle = 'rgba(254, 202, 202, 0.96)';
      } else {
        grad.addColorStop(0, 'rgba(239, 68, 68, 0.72)');
        grad.addColorStop(0.45, 'rgba(220, 38, 38, 0.46)');
        grad.addColorStop(1, 'rgba(185, 28, 28, 0.24)');
        ctx.strokeStyle = 'rgba(252, 165, 165, 0.94)';
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Sweeping optical radar arcs & red laser cross-beam projected onto the floor
      ctx.clip();
      for (let ring = 0; ring < 2; ring++) {
        const pulseR = ((tSec * 92 + ring * (cam.range * 0.5)) % cam.range);
        ctx.strokeStyle = 'rgba(254, 202, 202, 0.44)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cam.x, cam.y, pulseR, cam.currentAngle - cam.fov, cam.currentAngle + cam.fov);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(254, 226, 226, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cam.x, cam.y);
      ctx.lineTo(
        cam.x + Math.cos(cam.currentAngle) * cam.range,
        cam.y + Math.sin(cam.currentAngle) * cam.range
      );
      ctx.stroke();
      ctx.restore();

      if (cam.alertProgress > 0.08) {
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(cam.x - 14, cam.y - 22, 28, 4);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(cam.x - 14, cam.y - 22, 28 * Math.min(1, cam.alertProgress), 4);
        ctx.restore();
      }
    }

    // 2. Guard Volumetric Flashlight Cones + Floating Dust Motes
    for (let gi = 0; gi < engine.guards.length; gi++) {
      const g = engine.guards[gi];
      const poly = buildVisionConePolygon(g.x, g.y, g.angle, g.visionFov, g.visionRange, occluders, 72);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(poly[0].x, poly[0].y);
      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i].x, poly[i].y);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(g.x, g.y, 6, g.x, g.y, g.visionRange);
      if (g.suspicion > 0.5) {
        grad.addColorStop(0, 'rgba(254, 202, 202, 0.62)');
        grad.addColorStop(0.3, 'rgba(239, 68, 68, 0.38)');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0.06)');
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
      } else if (g.state === 'investigate' || g.suspicion > 0.05) {
        grad.addColorStop(0, 'rgba(254, 240, 138, 0.56)');
        grad.addColorStop(0.3, 'rgba(245, 158, 11, 0.34)');
        grad.addColorStop(1, 'rgba(245, 158, 11, 0.06)');
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
      } else {
        grad.addColorStop(0, 'rgba(255, 253, 232, 0.64)');
        grad.addColorStop(0.24, 'rgba(255, 240, 185, 0.36)');
        grad.addColorStop(0.7, 'rgba(255, 228, 150, 0.16)');
        grad.addColorStop(1, 'rgba(255, 228, 150, 0.04)');
        ctx.strokeStyle = 'rgba(255, 232, 165, 0.3)';
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.stroke();

      // Clip floating dust particles strictly inside the occluded beam polygon
      ctx.clip();
      ctx.fillStyle = g.suspicion > 0.5 ? 'rgba(254, 202, 202, 0.45)' : 'rgba(255, 250, 220, 0.42)';
      for (let m = 0; m < 10; m++) {
        const seed = gi * 17 + m * 31;
        const distRatio = 0.18 + ((seed * 0.13 + tSec * 0.04) % 0.76);
        const angleJitter = ((Math.sin(seed + tSec * 0.85) * 0.72) * g.visionFov);
        const px = g.x + Math.cos(g.angle + angleJitter) * g.visionRange * distRatio;
        const py = g.y + Math.sin(g.angle + angleJitter) * g.visionRange * distRatio;
        const sz = 1.0 + (m % 2) * 0.65;
        ctx.beginPath();
        ctx.arc(px, py, sz, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawCameras(ctx: CanvasRenderingContext2D, engine: HeistEngine) {
    const tSec = engine.tick / 60;
    for (const cam of engine.cameras) {
      ctx.save();
      ctx.translate(cam.x, cam.y);

      // 3D floor shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.arc(3, 5, 8.5, 0, Math.PI * 2);
      ctx.fill();

      // Wall/ceiling mount baseplate
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.rotate(cam.currentAngle);
      // Articulated swivel mount arm
      ctx.fillStyle = '#475569';
      ctx.fillRect(-3, -2.5, 7, 5);

      // Metallic 3D camera housing body
      const bodyGrad = ctx.createLinearGradient(0, -6, 0, 6);
      bodyGrad.addColorStop(0, cam.disabled ? '#64748B' : '#F8FAFC');
      bodyGrad.addColorStop(1, cam.disabled ? '#334155' : '#94A3B8');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(1, -6, 15, 12, 2.5);
      ctx.fill();
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Dark optical lens hood
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(14, -5, 4.5, 10);

      // Glowing red optical laser lens eye & blinking recording LED
      if (!cam.disabled) {
        const blink = 0.65 + 0.35 * Math.sin(tSec * 6);
        ctx.fillStyle = `rgba(239, 68, 68, ${blink})`;
        ctx.beginPath();
        ctx.arc(17.5, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(7, -2.5, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(7, -2.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Smooth multi-directional 2.5D full-body thief with 3D volumetric shading
  private drawOperative25D(
    ctx: CanvasRenderingContext2D,
    op: OperativeEntity,
    stealthImmunityTimer = 0,
    tSec = 0
  ) {
    ctx.save();

    // Post-rewind 2-second stealth immunity visual aura
    if (stealthImmunityTimer > 0) {
      const ratio = Math.min(1, stealthImmunityTimer / 2.0);
      const pulse = 0.7 + 0.3 * Math.sin(tSec * 14);
      const shieldGrad = ctx.createRadialGradient(op.x, op.y - 10, 4, op.x, op.y - 10, 26);
      shieldGrad.addColorStop(0, `rgba(56, 189, 248, ${0.18 * ratio * pulse})`);
      shieldGrad.addColorStop(0.7, `rgba(250, 204, 21, ${0.16 * ratio * pulse})`);
      shieldGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = shieldGrad;
      ctx.beginPath();
      ctx.arc(op.x, op.y - 10, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(125, 211, 252, ${0.8 * ratio * pulse})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(op.x, op.y + 1, 18, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const cosA = Math.cos(op.angle);
    const sinA = Math.sin(op.angle);
    const dir = cosA >= 0 ? 1 : -1;
    const stride = op.moving ? Math.sin(op.walkPhase) * 6.5 : 0;
    const bob = op.moving ? Math.abs(Math.cos(op.walkPhase)) * 2.1 : 0;
    const armSwing = op.moving ? Math.sin(op.walkPhase) * 6 : 0;

    if (stealthImmunityTimer > 0) {
      ctx.globalAlpha = 0.78 + 0.16 * Math.sin(tSec * 18);
    }

    // Directional cast shadow + tight contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(op.x + 5, op.y + 4, 13, 6.2, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(op.x, op.y + 2, 10.5, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(op.x, op.y);

    // 1. Backpack oriented smoothly opposite to facing vector
    const packOffsetX = -cosA * 6.5;
    const packOffsetY = -sinA * 2.5;
    if (op.carryingLootId) {
      const goldPack = ctx.createLinearGradient(packOffsetX - 6, -24 - bob, packOffsetX + 6, -9 - bob);
      goldPack.addColorStop(0, '#D99F2D');
      goldPack.addColorStop(1, '#996C16');
      ctx.fillStyle = goldPack;
      ctx.beginPath();
      ctx.roundRect(packOffsetX - 5.5, -24 - bob + packOffsetY, 11, 15, 3);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(packOffsetX - 3.5, -22 - bob + packOffsetY, 7, 3);
    } else if (sinA >= -0.45) {
      ctx.fillStyle = '#14171C';
      ctx.beginPath();
      ctx.roundRect(packOffsetX - 4, -22 - bob + packOffsetY, 8, 12, 2.5);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 2. Smoothly Striding Articulated Legs, Knee Pads & Tactical Boots
    const legSpreadX = Math.abs(sinA) * 2.5 + 1.8;
    const strideX = cosA * stride * 0.7;
    const strideY = sinA * stride * 0.35;

    ctx.lineCap = 'round';
    // Back leg
    ctx.strokeStyle = '#14171C';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(-legSpreadX, -10 - bob);
    ctx.lineTo(-legSpreadX - strideX, -2 - strideY);
    ctx.stroke();
    ctx.fillStyle = '#080A0C';
    ctx.fillRect(-legSpreadX - strideX - 2.5, -3 - strideY, 5.5, 3.2);

    // Front leg
    ctx.strokeStyle = '#232931';
    ctx.beginPath();
    ctx.moveTo(legSpreadX, -10 - bob);
    ctx.lineTo(legSpreadX + strideX, -1 + strideY);
    ctx.stroke();
    // Tactical knee pad
    ctx.fillStyle = '#0F1318';
    ctx.fillRect(legSpreadX + strideX * 0.45 - 2, -6.5 - bob * 0.5, 4, 2.6);
    ctx.fillStyle = '#080A0C';
    ctx.fillRect(legSpreadX + strideX - 2.5, -2 + strideY, 5.5, 3.2);

    // 3. Back Arm
    const shoulderW = 5.5 - Math.abs(cosA) * 1.5;
    ctx.strokeStyle = '#20262E';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(-shoulderW, -21 - bob);
    ctx.lineTo(
      -shoulderW - cosA * armSwing * 0.65 + (op.interactingId ? cosA * 7 : 0),
      -12 - bob - sinA * armSwing * 0.35
    );
    ctx.stroke();

    // 4. Shaded 3D Tactical Jacket Torso + Armor Vest Plate
    const torsoGrad = ctx.createLinearGradient(-7, -24 - bob, 7, -9 - bob);
    torsoGrad.addColorStop(0, '#2F3742');
    torsoGrad.addColorStop(0.5, '#1F242C');
    torsoGrad.addColorStop(1, '#12151A');
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.roundRect(-7.5, -24 - bob, 15, 15, 4);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Chest armor plate, shoulder rim highlight + utility belt
    ctx.fillStyle = '#15191F';
    ctx.fillRect(-4.5, -22 - bob, 9, 8);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.fillRect(-6, -24 - bob, 12, 1.5);
    ctx.fillStyle = '#0B0D11';
    ctx.fillRect(-7.5, -12 - bob, 15, 2.5);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(-1.5, -12 - bob, 3, 2.5);

    // 5. Front Arm + Gloved Hand
    ctx.strokeStyle = '#2B323B';
    ctx.lineWidth = 4;
    const handX = op.interactingId ? cosA * 9.5 : shoulderW + cosA * armSwing * 0.7;
    const handY = op.interactingId ? -16 - bob + sinA * 4 : -11 - bob + sinA * armSwing * 0.4;
    ctx.beginPath();
    ctx.moveTo(shoulderW, -21 - bob);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    ctx.fillStyle = '#0C0E11';
    ctx.beginPath();
    ctx.arc(handX, handY, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // 6. 3D Shaded Head + Balaclava + Smooth Directional Face Slit
    const headY = -29 - bob;
    const headGrad = ctx.createRadialGradient(-2, headY - 2.5, 1.2, 0, headY, 6.5);
    headGrad.addColorStop(0, '#363E49');
    headGrad.addColorStop(1, '#0D1014');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(0, headY, 6.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Face slit visible when not facing directly away (sinA > -0.75)
    if (sinA > -0.75) {
      const faceShiftX = cosA * 2.8;
      const faceShiftY = sinA * 1.4;
      ctx.fillStyle = '#D2A684';
      ctx.fillRect(faceShiftX - 2.6, headY - 1.8 + faceShiftY, 5.2, 2.7);
      ctx.fillStyle = '#18181B';
      ctx.fillRect(faceShiftX - 1.5 + dir * 0.4, headY - 1.1 + faceShiftY, 1.3, 1.4);
      ctx.fillRect(faceShiftX + 0.6 + dir * 0.4, headY - 1.1 + faceShiftY, 1.3, 1.4);
    }

    ctx.restore();
    ctx.restore();
  }

  private drawGuard25D(ctx: CanvasRenderingContext2D, g: GuardRuntime, tSec: number) {
    ctx.save();

    const cosA = Math.cos(g.angle);
    const sinA = Math.sin(g.angle);
    const dir = cosA >= 0 ? 1 : -1;
    const walking = g.waitTimer <= 0 || g.state === 'investigate';
    const stride = walking ? Math.sin(tSec * 8.5) * 4.5 : 0;
    const bob = walking ? Math.abs(Math.cos(tSec * 8.5)) * 1.3 : 0;

    // Directional cast shadow + tight contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(g.x + 5, g.y + 4, 13.5, 6.5, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y + 2, 11, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(g.x, g.y);

    const strideX = cosA * stride * 0.65;
    const strideY = sinA * stride * 0.35;

    ctx.strokeStyle = '#112136';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2.2, -10 - bob);
    ctx.lineTo(-2.2 - strideX, -2 - strideY);
    ctx.stroke();
    ctx.fillStyle = '#090B0E';
    ctx.fillRect(-4.5 - strideX, -3 - strideY, 5.8, 3.4);

    ctx.strokeStyle = '#1C3557';
    ctx.beginPath();
    ctx.moveTo(2.2, -10 - bob);
    ctx.lineTo(2.2 + strideX, -1 + strideY);
    ctx.stroke();
    ctx.fillStyle = '#090B0E';
    ctx.fillRect(-0.2 + strideX, -2 + strideY, 5.8, 3.4);

    // 3D Shaded Uniform Torso + Collar + Gold Badge
    const uniGrad = ctx.createLinearGradient(-7.5, -25 - bob, 7.5, -9 - bob);
    uniGrad.addColorStop(0, '#2B5182');
    uniGrad.addColorStop(0.55, '#1E3A5F');
    uniGrad.addColorStop(1, '#12243C');
    ctx.fillStyle = uniGrad;
    ctx.beginPath();
    ctx.roundRect(-7.5, -25 - bob, 15, 16, 4);
    ctx.fill();
    ctx.strokeStyle = '#4A77AD';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Duty belt & brass buckle
    ctx.fillStyle = '#0B0F14';
    ctx.fillRect(-7.5, -12 - bob, 15, 2.8);
    ctx.fillStyle = '#D99F2D';
    ctx.fillRect(-1.5, -12 - bob, 3, 2.8);

    // Gold shield badge
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(dir > 0 ? 2 : -4.5, -22 - bob, 2.8, 3.2);

    // Shoulder walkie-talkie & antenna
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-dir * 6.5, -26 - bob, 3, 4);
    ctx.fillRect(-dir * 5.5, -29.5 - bob, 1, 3.5);

    // Flashlight Arm + Metallic Torch Body
    const aimX = cosA * 12;
    const aimY = -17 - bob + sinA * 6;
    ctx.strokeStyle = '#1D3557';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(dir * 4, -21 - bob);
    ctx.lineTo(aimX, aimY);
    ctx.stroke();

    ctx.fillStyle = '#D2A684';
    ctx.beginPath();
    ctx.arc(aimX, aimY, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(aimX, aimY);
    ctx.rotate(g.angle * 0.35);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(-1, -1.6, 8, 3.2);
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(5, -2, 2.2, 4);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(6.8, -1.8, 2, 3.6);
    ctx.restore();

    // 3D Shaded Head + Peaked Security Cap
    const headY = -30 - bob;
    const skinGrad = ctx.createRadialGradient(-1.5, headY - 2, 1, 0, headY, 6);
    skinGrad.addColorStop(0, '#E3BA98');
    skinGrad.addColorStop(1, '#B38261');
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.arc(0, headY, 5.8, 0, Math.PI * 2);
    ctx.fill();
    if (sinA > -0.65) {
      ctx.fillStyle = '#1E1B18';
      ctx.fillRect(cosA * 2.4 - 0.8, headY - 1 + sinA, 1.5, 1.5);
    }

    ctx.fillStyle = '#0F223D';
    ctx.beginPath();
    ctx.roundRect(-6.5, headY - 6.8, 13, 5.5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#07090D';
    ctx.fillRect(cosA >= 0 ? 1 : -8, headY - 2.2, 7.2, 2);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(cosA >= 0 ? 1 : -3, headY - 5.2, 2, 2);

    ctx.restore();

    if (g.radioCooldown > 2.2) {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(g.x, g.y - 34, 10, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();
    }

    if (g.suspicion > 0.08 || g.state === 'investigate') {
      const isAlert = g.suspicion > 0.55;
      const label = isAlert
        ? `! ${g.investigateReason || 'INTRUSO'}`
        : `? ${g.investigateReason || 'REVISANDO'}`;
      ctx.fillStyle = isAlert ? '#EF4444' : '#F59E0B';
      ctx.font = '700 10.5px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, g.x, g.y - 46 - bob);

      if (g.suspicion > 0.08) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(g.x - 13, g.y - 42 - bob, 26, 3);
        ctx.fillStyle = isAlert ? '#EF4444' : '#F59E0B';
        ctx.fillRect(g.x - 13, g.y - 42 - bob, 26 * Math.min(1, g.suspicion), 3);
      }
    }

    ctx.restore();
  }
}
