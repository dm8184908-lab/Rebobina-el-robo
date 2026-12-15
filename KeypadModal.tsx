import React, { useCallback, useEffect, useState } from 'react';
import { Delete, KeyRound, LockOpen, X } from 'lucide-react';
import { heistAudio } from '../audio/heistAudio';
import type { ActiveKeypadData, DiscoveredClue } from '../game/types';

interface KeypadModalProps {
  keypad: ActiveKeypadData;
  clues: DiscoveredClue[];
  onSubmit: (code: string) => boolean;
  onClose: () => void;
}

export const KeypadModal: React.FC<KeypadModalProps> = ({
  keypad,
  clues,
  onSubmit,
  onClose,
}) => {
  const [digits, setDigits] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shake, setShake] = useState(false);

  const triggerError = useCallback(() => {
    setErrorMsg('CÓDIGO INCORRECTO');
    setShake(true);
    setDigits('');
    window.setTimeout(() => setShake(false), 320);
  }, []);

  const handleConfirm = useCallback(
    (codeToCheck?: string) => {
      const value = codeToCheck ?? digits;
      if (value.length < 4) {
        setErrorMsg('INTRODUCE 4 DÍGITOS');
        return;
      }
      const ok = onSubmit(value);
      if (!ok) {
        triggerError();
      }
    },
    [digits, onSubmit, triggerError]
  );

  const handleDigit = useCallback(
    (d: string) => {
      setErrorMsg(null);
      heistAudio.playKeypadKey(Number(d));
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        return prev + d;
      });
    },
    []
  );

  const handleBackspace = useCallback(() => {
    setErrorMsg(null);
    heistAudio.playKeypadKey(0);
    setDigits((prev) => prev.slice(0, -1));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.code === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        handleBackspace();
        return;
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        e.stopPropagation();
        handleConfirm();
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        handleDigit(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [handleBackspace, handleConfirm, handleDigit, onClose]);

  const slots = [0, 1, 2, 3].map((idx) => digits[idx] ?? '_');

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-sm rounded-xl border border-stone-700 bg-[#171A1E] p-5 shadow-2xl transition-transform ${
          shake ? 'translate-x-1.5' : ''
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-amber-400 shrink-0" />
            <div>
              <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-widest text-stone-400">
                Cerradura Electrónica
              </p>
              <h3 className="font-display text-xl font-bold tracking-wide text-stone-100">
                {keypad.label}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar teclado"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4-digit digital LCD readout with explicit D1-D4 slot labels */}
        <div className="mt-4 rounded-lg border border-stone-700 bg-[#0D1114] px-4 py-3 text-center">
          <div className="mx-auto grid max-w-[208px] grid-cols-4 gap-2 text-[10px] font-bold uppercase tracking-wider text-stone-400">
            <span>D1</span>
            <span>D2</span>
            <span>D3</span>
            <span>D4</span>
          </div>
          <div className="font-mono-tabular mx-auto mt-0.5 grid max-w-[208px] grid-cols-4 gap-2 text-3xl font-bold text-emerald-400">
            {slots.map((ch, idx) => (
              <span
                key={idx}
                className={ch === '_' ? 'text-stone-600' : 'text-emerald-400'}
              >
                {ch}
              </span>
            ))}
          </div>
          <p
            className={`mt-1.5 min-h-[16px] text-xs font-semibold ${
              errorMsg ? 'text-red-400' : 'text-stone-400'
            }`}
          >
            {errorMsg || 'Introduce los 4 dígitos en orden D1 · D2 · D3 · D4'}
          </p>
        </div>

        {/* Clue Reference Strip */}
        <div className="mt-3 rounded-lg border border-stone-800 bg-[#121518] px-3 py-2 text-xs text-stone-300">
          {clues.length === 0 ? (
            <span className="text-stone-400">
              Investiga archivadores, cuadros, ordenadores o cajas de fusibles para deducir D1, D2, D3 y D4.
            </span>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                <span>Libreta de claves ({clues.length})</span>
                <span className="font-mono-tabular text-[10px] text-stone-400">1.º D1 · 2.º D2 · 3.º D3 · 4.º D4</span>
              </div>
              {clues.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-stone-400">{c.source}</span>
                  <strong className="font-mono-tabular text-amber-200 shrink-0">
                    {c.shortHint}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tactile 3x4 Keypad (>=48px touch targets) */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="font-mono-tabular flex min-h-[48px] items-center justify-center rounded-lg border border-stone-700 bg-stone-800/90 text-lg font-bold text-stone-100 transition-colors hover:bg-stone-700 active:scale-[0.98]"
            >
              {d}
            </button>
          ))}

          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Borrar último dígito"
            className="flex min-h-[48px] items-center justify-center gap-1 rounded-lg border border-stone-700 bg-stone-900 text-xs font-semibold text-stone-300 transition-colors hover:bg-stone-800 active:scale-[0.98]"
          >
            <Delete className="h-4 w-4" />
            <span>Borrar</span>
          </button>

          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="font-mono-tabular flex min-h-[48px] items-center justify-center rounded-lg border border-stone-700 bg-stone-800/90 text-lg font-bold text-stone-100 transition-colors hover:bg-stone-700 active:scale-[0.98]"
          >
            0
          </button>

          <button
            type="button"
            onClick={() => handleConfirm()}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-lg bg-amber-600 text-xs font-bold uppercase tracking-wide text-stone-950 transition-colors hover:bg-amber-500 active:scale-[0.98]"
          >
            <LockOpen className="h-4 w-4" />
            <span>Abrir</span>
          </button>
        </div>
      </div>
    </div>
  );
};
