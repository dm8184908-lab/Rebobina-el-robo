import React, { useEffect, useState } from 'react';
import { ArrowRight, Download, ShieldCheck } from 'lucide-react';
import type { LevelDef } from '../game/types';

interface NextHeistDownloadModalProps {
  nextLevel: LevelDef;
  onEnterNextLevel: () => void;
}

const DURATION_SEC = 4;

export const NextHeistDownloadModal: React.FC<NextHeistDownloadModalProps> = ({
  nextLevel,
  onEnterNextLevel,
}) => {
  const [progress, setProgress] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(DURATION_SEC);

  useEffect(() => {
    setProgress(0);
    setSecondsLeft(DURATION_SEC);
    const start = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = (Date.now() - start) / 1000;
      const pct = Math.min(100, (elapsed / DURATION_SEC) * 100);
      setProgress(pct);
      setSecondsLeft(Math.max(0, Math.ceil(DURATION_SEC - elapsed)));
      if (elapsed >= DURATION_SEC) {
        window.clearInterval(timer);
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [nextLevel.id]);

  const ready = progress >= 100;
  const stageText =
    progress < 35
      ? 'Descargando planos arquitectónicos y rutas de guardia...'
      : progress < 75
        ? 'Sincronizando frecuencias CCTV y cerraduras...'
        : ready
          ? 'Contrato descargado y listo para infiltración'
          : 'Verificando vehículo de huida y equipo táctico...';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0E11]/95 p-2.5 backdrop-blur-md sm:p-4">
      <div className="max-h-[96dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-stone-700 bg-[#15181C] p-3.5 shadow-2xl sm:max-w-lg sm:p-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-600/15 text-amber-400 shrink-0 sm:h-9 sm:w-9">
            <Download className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-mono-tabular truncate text-[10px] font-semibold uppercase tracking-widest text-amber-400">
              Nivel {nextLevel.index} · {nextLevel.name}
            </p>
            <h2 className="font-display text-base font-bold leading-tight tracking-wide text-stone-100 sm:text-xl">
              DESCARGANDO SIGUIENTE ATRACO...
            </h2>
          </div>
        </div>

        {/* Highlighted Compact Sponsor Ad Placement */}
        <div className="mt-2.5 rounded-xl border border-amber-500/50 bg-gradient-to-br from-[#231D12] via-[#181B20] to-[#111317] p-2.5 shadow-inner sm:mt-3 sm:p-3">
          <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-amber-400 sm:text-[11px]">
            <span className="flex items-center gap-1 truncate">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">PATROCINADO · DESBLOQUEANDO CONTRATO</span>
            </span>
            <span className="font-mono-tabular shrink-0 text-stone-300">
              {ready ? 'LISTO' : `${secondsLeft}s`}
            </span>
          </div>

          <div className="mt-1.5 rounded-lg border border-stone-700/80 bg-black/40 px-2.5 py-2 sm:px-3 sm:py-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-display truncate text-sm font-bold tracking-wide text-stone-100 sm:text-base">
                BLACKWATCH TACTICAL & BLINDADOS
              </p>
              <strong className="font-mono-tabular shrink-0 text-xs text-amber-300">
                ${nextLevel.baseReward.toLocaleString('es-ES')}
              </strong>
            </div>
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-stone-300">
              Inhibidores CCTV, cerrajería silenciosa y furgón blindado listo en {nextLevel.location}.
            </p>
          </div>
        </div>

        {/* Download Progress Bar */}
        <div className="mt-2.5 sm:mt-3">
          <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-stone-300">
            <span className="truncate">{stageText}</span>
            <span className="font-mono-tabular shrink-0 font-bold text-amber-400">
              {Math.round(progress)}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full border border-stone-800 bg-stone-900">
            <div
              className="h-full bg-gradient-to-r from-amber-600 to-amber-400 transition-[width] duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          disabled={!ready}
          onClick={onEnterNextLevel}
          className={`mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold tracking-wider transition-all sm:mt-3 ${
            ready
              ? 'bg-amber-600 text-stone-950 shadow-lg hover:bg-amber-500 active:scale-[0.99]'
              : 'cursor-not-allowed border border-stone-800 bg-stone-900 text-stone-500'
          }`}
        >
          <span>{ready ? 'ENTRAR AL NUEVO GOLPE' : `DESBLOQUEANDO CONTRATO (${secondsLeft}s)...`}</span>
          {ready && <ArrowRight className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
};
