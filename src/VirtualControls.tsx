import React, { useEffect, useRef, useState } from 'react';
import { Footprints, Hand } from 'lucide-react';

interface VirtualControlsProps {
  onMoveVector: (x: number, y: number) => void;
  onSprintChange: (sprinting: boolean) => void;
  onInteractChange: (interacting: boolean) => void;
  promptLabel: string | null;
  blockedReason?: string;
}

export const VirtualControls: React.FC<VirtualControlsProps> = ({
  onMoveVector,
  onSprintChange,
  onInteractChange,
  promptLabel,
  blockedReason,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const [sprintActive, setSprintActive] = useState(false);
  const [interactActive, setInteractActive] = useState(false);

  const maxDist = 38;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) {
      dx = (dx / dist) * maxDist;
      dy = (dy / dist) * maxDist;
    }
    setKnob({ x: dx, y: dy, active: true });
    onMoveVector(dx / maxDist, dy / maxDist);
  };

  const resetStick = () => {
    stickPointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMoveVector(0, 0);
  };

  useEffect(() => {
    const resetAll = () => {
      stickPointerIdRef.current = null;
      setKnob({ x: 0, y: 0, active: false });
      setSprintActive(false);
      setInteractActive(false);
      onMoveVector(0, 0);
      onSprintChange(false);
      onInteractChange(false);
    };

    window.addEventListener('blur', resetAll);
    return () => {
      window.removeEventListener('blur', resetAll);
      resetAll();
    };
  }, [onMoveVector, onSprintChange, onInteractChange]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-3 sm:px-6 sm:pb-6">
      {/* Left Virtual Analog Joystick */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          stickPointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (knob.active && stickPointerIdRef.current === e.pointerId) {
            updateStick(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          if (stickPointerIdRef.current === e.pointerId) {
            resetStick();
          }
        }}
        onPointerCancel={resetStick}
        onLostPointerCapture={resetStick}
        className="pointer-events-auto relative flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/15 bg-black/45 backdrop-blur-sm sm:h-32 sm:w-32"
        aria-label="Joystick de movimiento"
      >
        <div className="h-14 w-14 rounded-full border border-white/10 sm:h-16 sm:w-16" />
        <div
          className="absolute h-10 w-10 rounded-full border border-amber-400/70 bg-stone-800/90 shadow-md transition-transform duration-75 sm:h-11 sm:w-11"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right Action Cluster: CORRER + ACCIÓN */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {promptLabel && (
          <div
            className={`max-w-[210px] truncate rounded px-2.5 py-1 text-xs font-semibold shadow-sm ${
              blockedReason
                ? 'border border-red-500/40 bg-red-950/85 text-red-200'
                : 'border border-amber-500/40 bg-stone-900/90 text-amber-200'
            }`}
          >
            {blockedReason || promptLabel}
          </div>
        )}

        <div className="flex items-end gap-2 sm:gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setSprintActive(true);
              onSprintChange(true);
            }}
            onPointerUp={() => {
              setSprintActive(false);
              onSprintChange(false);
            }}
            onPointerCancel={() => {
              setSprintActive(false);
              onSprintChange(false);
            }}
            onLostPointerCapture={() => {
              setSprintActive(false);
              onSprintChange(false);
            }}
            className={`flex h-14 min-w-[66px] touch-none flex-col items-center justify-center gap-0.5 rounded-xl border px-2.5 text-[11px] font-bold tracking-wide transition-colors sm:h-16 sm:min-w-[88px] sm:px-3 sm:text-xs ${
              sprintActive
                ? 'border-amber-400 bg-amber-600 text-stone-950'
                : 'border-white/20 bg-stone-900/85 text-stone-100 hover:bg-stone-800/90'
            }`}
          >
            <Footprints className="h-4 w-4" />
            <span>CORRER</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setInteractActive(true);
              onInteractChange(true);
            }}
            onPointerUp={() => {
              setInteractActive(false);
              onInteractChange(false);
            }}
            onPointerCancel={() => {
              setInteractActive(false);
              onInteractChange(false);
            }}
            onLostPointerCapture={() => {
              setInteractActive(false);
              onInteractChange(false);
            }}
            className={`flex h-16 min-w-[76px] touch-none flex-col items-center justify-center gap-0.5 rounded-xl border px-3 text-xs font-bold tracking-wide transition-colors sm:h-18 sm:min-w-[98px] sm:px-4 ${
              interactActive
                ? 'border-amber-300 bg-amber-500 text-stone-950'
                : promptLabel && !blockedReason
                  ? 'border-amber-400 bg-amber-600/95 text-stone-950 shadow-lg'
                  : 'border-white/20 bg-stone-900/85 text-stone-100 hover:bg-stone-800/90'
            }`}
          >
            <Hand className="h-5 w-5" />
            <span>ACCIÓN</span>
          </button>
        </div>
      </div>
    </div>
  );
};
