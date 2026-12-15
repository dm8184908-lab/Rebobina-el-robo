import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

interface AdModalProps {
  onComplete: () => void;
}

export const AdModal: React.FC<AdModalProps> = ({ onComplete }) => {
  const [secondsLeft, setSecondsLeft] = useState(3);

  useEffect(() => {
    const start = Date.now();
    const interval = window.setInterval(() => {
      const elapsed = (Date.now() - start) / 1000;
      const rem = Math.max(0, Math.ceil(3 - elapsed));
      setSecondsLeft(rem);
      if (elapsed >= 3) {
        window.clearInterval(interval);
        onComplete();
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-stone-700 bg-[#171A1E] p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-amber-600/20 text-amber-400">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h3 className="font-display text-2xl font-bold tracking-wide text-stone-100">
          PATROCINIO TÁCTICO
        </h3>
        <p className="mt-2 text-sm text-stone-400">
          Desbloqueando carga temporal de emergencia: <strong className="text-amber-300">+2 Rebobinados Extra (-5s)</strong> para seguir jugando.
        </p>

        <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-stone-800">
          <div
            className="h-full bg-amber-500 transition-all duration-300"
            style={{ width: `${((3 - secondsLeft) / 3) * 100}%` }}
          />
        </div>

        <p className="font-mono-tabular mt-4 text-xs text-stone-400">
          Recompensa disponible en {secondsLeft}s...
        </p>
      </div>
    </div>
  );
};
