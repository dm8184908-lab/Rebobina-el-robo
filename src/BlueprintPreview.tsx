import React, { useEffect, useRef } from 'react';
import type { LevelDef } from '../game/types';

interface BlueprintPreviewProps {
  level: LevelDef;
}

export const BlueprintPreview: React.FC<BlueprintPreviewProps> = ({ level }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, rect.width);
    const h = Math.max(220, rect.height);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Classic architectural blueprint slate-blue background
    ctx.fillStyle = '#0F1B29';
    ctx.fillRect(0, 0, w, h);

    // Blueprint grid
    ctx.strokeStyle = 'rgba(125, 175, 225, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const pad = 16;
    const scale = Math.min((w - pad * 2) / level.width, (h - pad * 2) / level.height);
    const ox = (w - level.width * scale) * 0.5;
    const oy = (h - level.height * scale) * 0.5;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Rooms
    for (const r of level.rooms) {
      const isExt =
        r.floor === 'asphalt' ||
        r.floor === 'ocean' ||
        r.floor === 'tracks' ||
        r.floor === 'skyline';
      ctx.fillStyle = isExt ? 'rgba(15, 23, 42, 0.58)' : 'rgba(30, 58, 95, 0.38)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(r.x, r.y, r.w, r.h);

      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.font = '600 13px "Barlow Condensed", sans-serif';
      ctx.fillText(r.label, r.x + 10, r.y + 20);
    }

    // Extraction Zone
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(level.extractionZone.x, level.extractionZone.y, level.extractionZone.w, level.extractionZone.h);
    ctx.setLineDash([]);

    // Walls
    for (const wall of level.walls) {
      ctx.strokeStyle = wall.isGlass ? 'rgba(125, 211, 252, 0.6)' : '#CFE4FA';
      ctx.lineWidth = wall.isGlass ? 4 : wall.thickness * 0.65;
      ctx.lineCap = 'square';
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();
    }

    // Doors
    for (const d of level.doors) {
      ctx.strokeStyle = d.kind === 'vault' ? '#F59E0B' : d.kind === 'keycard' ? '#EF4444' : '#93C5FD';
      ctx.lineWidth = d.kind === 'vault' ? 10 : 6;
      ctx.beginPath();
      ctx.moveTo(d.x1, d.y1);
      ctx.lineTo(d.x2, d.y2);
      ctx.stroke();
    }

    // Guard patrol routes
    for (const g of level.guards) {
      if (g.waypoints.length < 2) continue;
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      g.waypoints.forEach((wp, idx) => (idx === 0 ? ctx.moveTo(wp.x, wp.y) : ctx.lineTo(wp.x, wp.y)));
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);

      // Guard start marker
      const s = g.waypoints[0];
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lasers
    for (const las of level.lasers) {
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(las.x1, las.y1);
      ctx.lineTo(las.x2, las.y2);
      ctx.stroke();
    }

    // Cameras
    for (const cam of level.cameras) {
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.arc(cam.x, cam.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Interactables (Terminal, Keycard, Safe, Loot)
    for (const it of level.interactables) {
      ctx.save();
      if (it.kind === 'terminal') {
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(it.x - 10, it.y - 10, 20, 20);
      } else if (it.kind === 'keycard') {
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(it.x - 10, it.y - 7, 20, 14);
      } else if (it.kind === 'loot') {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(it.x, it.y, 13, 0, Math.PI * 2);
        ctx.fill();
      } else if (it.kind === 'safe') {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 3;
        ctx.strokeRect(it.x - 11, it.y - 11, 22, 22);
      }
      ctx.restore();
    }

    ctx.restore();
  }, [level]);

  return (
    <div className="relative w-full overflow-hidden rounded-lg border border-sky-900/60 bg-[#0F1B29]">
      <canvas ref={canvasRef} className="block h-[260px] w-full sm:h-[320px]" />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-sky-900/50 bg-[#0B1420] px-4 py-2.5 text-xs text-slate-300">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 bg-sky-400" /> Terminal CCTV/Láser
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 bg-yellow-300" /> Tarjeta de Acceso
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" /> Bóveda / Botín
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500" /> Guardia / Ruta
        </span>
      </div>
    </div>
  );
};
