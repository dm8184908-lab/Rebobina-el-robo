import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Cpu, Delete, FileText, FolderOpen, Frame, Monitor, Radio, RotateCw, X, Zap } from 'lucide-react';
import { heistAudio } from '../audio/heistAudio';
import type { ActiveClueModalData } from '../game/types';

interface ClueModalProps {
  clue: ActiveClueModalData;
  discoveredCount: number;
  totalClues: number;
  onWireSolved: (clueId: string) => void;
  onClose: () => void;
}

type PieceKind = 'straight' | 'corner' | 'tee';

interface CircuitTile {
  kind: PieceKind;
  rot: number; // 0..3 clockwise 90deg steps
}

const COLS = 4;
const ROWS = 3;

const BASE_PORTS: Record<PieceKind, number[]> = {
  straight: [1, 3], // E, W
  corner: [1, 2],   // E, S
  tee: [1, 2, 3],   // E, S, W
};

function getPorts(tile: CircuitTile): number[] {
  return BASE_PORTS[tile.kind].map((p) => (p + tile.rot) % 4);
}

const DIR_DELTAS: Array<{ dr: number; dc: number; opp: number }> = [
  { dr: -1, dc: 0, opp: 2 }, // 0: North
  { dr: 0, dc: 1, opp: 3 },  // 1: East
  { dr: 1, dc: 0, opp: 0 },  // 2: South
  { dr: 0, dc: -1, opp: 1 }, // 3: West
];

function evaluateCircuit(grid: CircuitTile[][]): { powered: Set<string>; solved: boolean } {
  const powered = new Set<string>();
  const startPorts = getPorts(grid[1][0]);
  if (!startPorts.includes(3)) {
    return { powered, solved: false };
  }

  const queue: Array<[number, number]> = [[1, 0]];
  powered.add('1,0');
  let solved = false;

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const ports = getPorts(grid[r][c]);
    if (r === 1 && c === COLS - 1 && ports.includes(1)) {
      solved = true;
    }
    for (const d of ports) {
      const { dr, dc, opp } = DIR_DELTAS[d];
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
      const key = `${nr},${nc}`;
      if (powered.has(key)) continue;
      if (getPorts(grid[nr][nc]).includes(opp)) {
        powered.add(key);
        queue.push([nr, nc]);
      }
    }
  }

  return { powered, solved };
}

function createInitialCircuit(clueId: string): CircuitTile[][] {
  const hash = clueId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const kinds: PieceKind[][] =
    hash % 2 === 0
      ? [
          ['corner', 'tee', 'corner', 'corner'],
          ['tee', 'straight', 'straight', 'corner'],
          ['corner', 'straight', 'corner', 'corner'],
        ]
      : [
          ['corner', 'straight', 'corner', 'corner'],
          ['corner', 'tee', 'corner', 'corner'],
          ['corner', 'corner', 'straight', 'corner'],
        ];

  const rots: number[][] =
    hash % 2 === 0
      ? [
          [2, 2, 0, 1],
          [0, 1, 0, 2],
          [1, 1, 1, 0],
        ]
      : [
          [2, 1, 0, 2],
          [0, 2, 1, 2],
          [1, 3, 1, 0],
        ];

  const grid = kinds.map((row, r) =>
    row.map((kind, c) => ({
      kind,
      rot: (rots[r][c] + (hash % 3 === 0 && (r + c) % 2 === 1 ? 1 : 0)) % 4,
    }))
  );

  // Guarantee puzzle always starts unsolved
  if (evaluateCircuit(grid).solved) {
    grid[1][0] = { ...grid[1][0], rot: (grid[1][0].rot + 1) % 4 };
  }
  return grid;
}

type FreqMark = 'exact' | 'present' | 'absent';

interface FreqGuessRow {
  digits: number[];
  marks: FreqMark[];
}

function buildSecretFrequency(clueId: string): number[] {
  const pool = [1, 2, 3, 4, 5, 6];
  let seed = clueId.split('').reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 7), 19);
  for (let i = pool.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const j = seed % (i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, 4);
}

function scoreFrequencyGuess(guess: number[], secret: number[]): FreqMark[] {
  return guess.map((d, i) => {
    if (d === secret[i]) return 'exact';
    if (secret.includes(d)) return 'present';
    return 'absent';
  });
}

export const ClueModal: React.FC<ClueModalProps> = ({
  clue,
  discoveredCount,
  totalClues,
  onWireSolved,
  onClose,
}) => {
  const isCircuitPuzzle = clue.mode === 'circuit_puzzle';
  const isFreqPuzzle = clue.mode === 'freq_puzzle';
  const isInteractivePuzzle = isCircuitPuzzle || isFreqPuzzle;

  const [circuitGrid, setCircuitGrid] = useState<CircuitTile[][]>(() => createInitialCircuit(clue.id));
  const [solved, setSolved] = useState(false);

  const secretFreq = useMemo(() => buildSecretFrequency(clue.id), [clue.id]);
  const [freqInput, setFreqInput] = useState<number[]>([]);
  const [freqHistory, setFreqHistory] = useState<FreqGuessRow[]>([]);
  const [freqNotice, setFreqNotice] = useState<string | null>(null);

  useEffect(() => {
    setCircuitGrid(createInitialCircuit(clue.id));
    setSolved(false);
    setFreqInput([]);
    setFreqHistory([]);
    setFreqNotice(null);
  }, [clue.id]);

  const circuitEval = useMemo(() => evaluateCircuit(circuitGrid), [circuitGrid]);

  const rotateCell = (r: number, c: number) => {
    if (solved) return;
    heistAudio.playKeypadKey(r * 4 + c + 1);
    const next = circuitGrid.map((row, ri) =>
      row.map((cell, ci) => (ri === r && ci === c ? { ...cell, rot: (cell.rot + 1) % 4 } : cell))
    );
    setCircuitGrid(next);
    const res = evaluateCircuit(next);
    if (res.solved) {
      setSolved(true);
      onWireSolved(clue.id);
    }
  };

  const handleFreqDigit = useCallback(
    (d: number) => {
      if (solved || freqInput.length >= 4 || freqInput.includes(d)) return;
      setFreqNotice(null);
      heistAudio.playKeypadKey(d);
      setFreqInput((prev) => [...prev, d]);
    },
    [freqInput, solved]
  );

  const handleFreqBackspace = useCallback(() => {
    if (solved) return;
    setFreqNotice(null);
    setFreqInput((prev) => prev.slice(0, -1));
  }, [solved]);

  const handleFreqSubmit = useCallback(() => {
    if (solved || freqInput.length < 4) return;
    const marks = scoreFrequencyGuess(freqInput, secretFreq);
    const allExact = marks.every((m) => m === 'exact');
    const nextHistory = [...freqHistory, { digits: freqInput, marks }];

    if (allExact) {
      setFreqHistory(nextHistory);
      setFreqInput([]);
      setFreqNotice(null);
      setSolved(true);
      onWireSolved(clue.id);
      return;
    }

    heistAudio.playKeypadError();
    if (nextHistory.length >= 6) {
      setFreqHistory([]);
      setFreqInput([]);
      setFreqNotice('Buffer saturado (6 intentos): historial reiniciado para nuevo escaneo.');
      return;
    }
    setFreqHistory(nextHistory);
    setFreqInput([]);
    setFreqNotice(null);
  }, [clue.id, freqHistory, freqInput, onWireSolved, secretFreq, solved]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (isFreqPuzzle && !solved) {
        if (/^[1-6]$/.test(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          handleFreqDigit(Number(e.key));
          return;
        }
        if (e.code === 'Backspace') {
          e.preventDefault();
          e.stopPropagation();
          handleFreqBackspace();
          return;
        }
        if (e.code === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          handleFreqSubmit();
          return;
        }
      }
      if (!isInteractivePuzzle && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (isInteractivePuzzle && solved && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    handleFreqBackspace,
    handleFreqDigit,
    handleFreqSubmit,
    isFreqPuzzle,
    isInteractivePuzzle,
    onClose,
    solved,
  ]);

  const renderIcon = () => {
    switch (clue.visual) {
      case 'fusebox':
        return <Zap className="h-5 w-5 text-amber-400 shrink-0" />;
      case 'cabinet':
        return <FolderOpen className="h-5 w-5 text-amber-400 shrink-0" />;
      case 'pc':
        return isFreqPuzzle ? (
          <Radio className="h-5 w-5 text-sky-400 shrink-0" />
        ) : (
          <Monitor className="h-5 w-5 text-sky-400 shrink-0" />
        );
      case 'frame':
        return <Frame className="h-5 w-5 text-amber-400 shrink-0" />;
      default:
        return <FileText className="h-5 w-5 text-stone-300 shrink-0" />;
    }
  };

  const titleByMode = () => {
    if (isCircuitPuzzle) return 'CIRCUITO ROTATORIO';
    if (isFreqPuzzle) return 'DECODIFICADOR DE FRECUENCIA';
    switch (clue.visual) {
      case 'cabinet':
        return 'ARCHIVADOR CONFIDENCIAL';
      case 'pc':
        return 'ORDENADOR DE OFICINA';
      case 'frame':
        return 'INSCRIPCIÓN OCULTA';
      default:
        return 'DOCUMENTO ENCONTRADO';
    }
  };

  const cardTheme =
    clue.visual === 'pc'
      ? 'border-sky-500/40 bg-[#111922] text-stone-100'
      : clue.visual === 'fusebox'
        ? 'border-amber-500/45 bg-[#171A1E] text-stone-100'
        : clue.visual === 'frame'
          ? 'border-amber-600/55 bg-[#1B1815] text-stone-100'
          : 'border-stone-600 bg-[#1B1F24] text-stone-100';

  const renderTilePaths = (tile: CircuitTile, isPowered: boolean) => {
    const strokeColor = isPowered ? (solved ? '#4ADE80' : '#FBBF24') : '#475569';
    const coreColor = isPowered ? '#FEF08A' : '#64748B';
    const ports = getPorts(tile);

    const endCoords: Record<number, [number, number]> = {
      0: [50, 0],
      1: [100, 50],
      2: [50, 100],
      3: [0, 50],
    };

    return (
      <svg viewBox="0 0 100 100" className="h-full w-full">
        {ports.map((p) => {
          const [ex, ey] = endCoords[p];
          return (
            <line
              key={p}
              x1="50"
              y1="50"
              x2={ex}
              y2={ey}
              stroke={strokeColor}
              strokeWidth="16"
              strokeLinecap="round"
            />
          );
        })}
        <circle cx="50" cy="50" r="13" fill={strokeColor} />
        <circle cx="50" cy="50" r="6" fill={coreColor} />
      </svg>
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className={`max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-xl border p-4 shadow-2xl sm:p-6 ${cardTheme}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {renderIcon()}
            <div>
              <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-widest text-stone-400">
                Investigación ({Math.min(totalClues, Math.max(1, discoveredCount))}/{totalClues}) · {clue.source}
              </p>
              <h3 className="font-display text-xl font-bold tracking-wide sm:text-2xl">
                {titleByMode()}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-900/80 text-stone-300 hover:bg-stone-800 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isCircuitPuzzle ? (
          <div className="mt-3 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-stone-300">
              <span>{clue.text}</span>
              <RotateCw className="h-4 w-4 shrink-0 text-amber-400" />
            </div>

            <div className="rounded-lg border border-stone-700 bg-[#0B1014] p-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                <span className="text-amber-400">ENTRADA +24V (Fila 2 Izq.)</span>
                <span className={solved ? 'text-emerald-400' : 'text-stone-400'}>
                  {solved ? 'CIRCUITO ACTIVO' : 'SALIDA VISOR (Fila 2 Der.)'}
                </span>
              </div>

              <div className="relative flex items-center gap-1.5">
                <div className="flex flex-col items-center justify-center">
                  <div className="h-3 w-2.5 rounded-l bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]" />
                </div>

                <div className="grid flex-1 grid-cols-4 gap-1.5">
                  {circuitGrid.map((row, r) =>
                    row.map((tile, c) => {
                      const isPow = circuitEval.powered.has(`${r},${c}`);
                      const isInCell = r === 1 && c === 0;
                      const isOutCell = r === 1 && c === COLS - 1;
                      return (
                        <button
                          key={`${r}-${c}`}
                          type="button"
                          disabled={solved}
                          onClick={() => rotateCell(r, c)}
                          aria-label={`Pieza fila ${r + 1} columna ${c + 1}`}
                          className={`relative aspect-square min-h-[52px] w-full rounded-md border transition-colors ${
                            isPow
                              ? solved
                                ? 'border-emerald-500/70 bg-emerald-950/35'
                                : 'border-amber-500/60 bg-amber-950/25'
                              : 'border-stone-700 bg-[#141A20] hover:border-stone-500'
                          } ${!solved ? 'active:scale-95' : ''}`}
                        >
                          {renderTilePaths(tile, isPow)}
                          {isInCell && (
                            <span className="pointer-events-none absolute left-1 top-0.5 text-[9px] font-bold text-amber-300">
                              IN
                            </span>
                          )}
                          {isOutCell && (
                            <span className="pointer-events-none absolute right-1 top-0.5 text-[9px] font-bold text-emerald-300">
                              OUT
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="flex flex-col items-center justify-center">
                  <div
                    className={`h-3 w-2.5 rounded-r ${
                      solved
                        ? 'bg-emerald-400 shadow-[0_0_8px_rgba(74,222,128,0.9)]'
                        : 'bg-stone-600'
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-stone-700 bg-[#0A0F12] px-4 py-2 text-center">
              <div className="flex items-center justify-center gap-2 text-[11px] uppercase tracking-wider text-stone-400">
                <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                <span>Visor de Diagnóstico</span>
              </div>
              <div
                className={`font-mono-tabular mt-0.5 text-2xl font-bold tracking-widest ${
                  solved ? 'text-emerald-400' : 'text-stone-600'
                }`}
              >
                {solved ? clue.revealedHint : '----'}
              </div>
              <p className="mt-1 text-[10px] tracking-wide text-stone-400">
                Posiciones del teclado: D1 (1.º) · D2 (2.º) · D3 (3.º) · D4 (4.º)
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className={`flex min-h-[44px] w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-bold tracking-wide transition-colors ${
                solved
                  ? 'bg-amber-600 text-stone-950 hover:bg-amber-500'
                  : 'border border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              {solved ? 'GUARDAR Y CONTINUAR' : 'CERRAR PANEL'}
            </button>
          </div>
        ) : isFreqPuzzle ? (
          <div className="mt-3 space-y-3">
            <p className="text-xs leading-relaxed text-stone-300">{clue.text}</p>

            {/* Legend */}
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-lg border border-stone-800 bg-black/30 px-2 py-1.5 text-[11px]">
              <span className="flex items-center gap-1 text-emerald-300">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Posición exacta
              </span>
              <span className="flex items-center gap-1 text-amber-300">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
                Otro lugar
              </span>
              <span className="flex items-center gap-1 text-stone-400">
                <span className="h-2.5 w-2.5 rounded-sm bg-stone-700" />
                No está
              </span>
            </div>

            {/* Attempt History */}
            <div className="space-y-1.5 rounded-lg border border-stone-700 bg-[#0A0F15] p-2.5">
              {freqHistory.length === 0 ? (
                <p className="py-2 text-center text-xs text-stone-500">
                  Elige 4 dígitos únicos (1–6) y pulsa PROBAR ({freqHistory.length}/6)
                </p>
              ) : (
                freqHistory.map((row, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[11px] text-stone-500">
                      #{idx + 1}
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      {row.digits.map((d, di) => {
                        const m = row.marks[di];
                        const cls =
                          m === 'exact'
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                            : m === 'present'
                              ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                              : 'border-stone-700 bg-stone-800/80 text-stone-500';
                        return (
                          <div
                            key={di}
                            className={`font-mono-tabular flex h-8 w-10 items-center justify-center rounded border text-sm font-bold ${cls}`}
                          >
                            {d}
                          </div>
                        );
                      })}
                    </div>
                    <span className="font-mono-tabular text-[11px] text-stone-400">
                      {row.marks.filter((m) => m === 'exact').length}V ·{' '}
                      {row.marks.filter((m) => m === 'present').length}A
                    </span>
                  </div>
                ))
              )}

              {/* Current Input Row */}
              {!solved && (
                <div className="flex items-center justify-between gap-2 border-t border-stone-800 pt-2">
                  <span className="font-mono-tabular text-[11px] text-sky-400">
                    #{freqHistory.length + 1}
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {[0, 1, 2, 3].map((slot) => (
                      <div
                        key={slot}
                        className={`font-mono-tabular flex h-9 w-10 items-center justify-center rounded border text-base font-bold ${
                          freqInput[slot] !== undefined
                            ? 'border-sky-400 bg-sky-950/40 text-sky-200'
                            : 'border-stone-700 bg-stone-900 text-stone-600'
                        }`}
                      >
                        {freqInput[slot] ?? '·'}
                      </div>
                    ))}
                  </div>
                  <span className="font-mono-tabular text-[11px] text-stone-500">
                    {freqInput.length}/4
                  </span>
                </div>
              )}
            </div>

            {freqNotice && (
              <p className="text-center text-xs font-semibold text-amber-400">{freqNotice}</p>
            )}

            {/* Touch Numeric Entry (1-6 unique) */}
            {!solved && (
              <div className="space-y-2">
                <div className="grid grid-cols-6 gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((d) => {
                    const used = freqInput.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        disabled={used || freqInput.length >= 4}
                        onClick={() => handleFreqDigit(d)}
                        className={`font-mono-tabular flex min-h-[44px] items-center justify-center rounded-lg border text-base font-bold transition-colors ${
                          used
                            ? 'border-stone-800 bg-stone-900/50 text-stone-600'
                            : 'border-stone-600 bg-stone-800 text-stone-100 hover:border-sky-400 hover:bg-stone-700 active:scale-95'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handleFreqBackspace}
                    disabled={freqInput.length === 0}
                    className="flex min-h-[44px] items-center justify-center gap-1 rounded-lg border border-stone-700 bg-stone-800 text-xs font-bold text-stone-300 hover:bg-stone-700 disabled:opacity-40"
                  >
                    <Delete className="h-4 w-4" />
                    <span>BORRAR</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFreqSubmit}
                    disabled={freqInput.length < 4}
                    className="col-span-2 flex min-h-[44px] items-center justify-center rounded-lg bg-sky-600 text-xs font-bold tracking-wider text-white hover:bg-sky-500 disabled:bg-stone-800 disabled:text-stone-500"
                  >
                    PROBAR FRECUENCIA
                  </button>
                </div>
              </div>
            )}

            {/* Decoded Vault Digit Screen */}
            <div className="rounded-lg border border-stone-700 bg-[#0A0F12] px-4 py-2 text-center">
              <div className="flex items-center justify-center gap-2 text-[11px] uppercase tracking-wider text-stone-400">
                <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                <span>Dígito de Bóveda Descifrado</span>
              </div>
              <div
                className={`font-mono-tabular mt-0.5 text-2xl font-bold tracking-widest ${
                  solved ? 'text-emerald-400' : 'text-stone-600'
                }`}
              >
                {solved ? clue.revealedHint : '----'}
              </div>
              <p className="mt-1 text-[10px] tracking-wide text-stone-400">
                Posiciones del teclado: D1 (1.º) · D2 (2.º) · D3 (3.º) · D4 (4.º)
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className={`flex min-h-[44px] w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-bold tracking-wide transition-colors ${
                solved
                  ? 'bg-amber-600 text-stone-950 hover:bg-amber-500'
                  : 'border border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              {solved ? 'GUARDAR Y CONTINUAR' : 'CERRAR TERMINAL'}
            </button>
          </div>
        ) : (
          <>
            <div className="mt-4 rounded-lg border border-stone-700/80 bg-black/35 p-4">
              <p className="text-base leading-relaxed text-stone-100">{clue.text}</p>
              <div className="mt-3 flex items-center justify-between border-t border-stone-800 pt-2.5 text-xs text-stone-400">
                <span>Anotado en tu libreta</span>
                <strong className="font-mono-tabular text-sm tracking-wide text-amber-300">
                  {clue.shortHint}
                </strong>
              </div>
              <p className="mt-2 text-[11px] text-stone-400">
                Orden del código: D1 (1.º) · D2 (2.º) · D3 (3.º) · D4 (4.º)
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-5 flex min-h-[44px] w-full items-center justify-center rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-bold tracking-wide text-stone-950 transition-colors hover:bg-amber-500"
            >
              ENTENDIDO
            </button>
          </>
        )}
      </div>
    </div>
  );
};
