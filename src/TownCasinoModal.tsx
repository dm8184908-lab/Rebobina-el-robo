import React, { useEffect, useRef, useState } from 'react';
import { Briefcase, Check, Coins, Dices, Landmark, RotateCw, Sparkles, Trophy, X } from 'lucide-react';
import { heistAudio } from '../audio/heistAudio';
import { getPartnerUpgradeCost, PARTNER_INVESTMENTS } from '../game/homeEngine';

interface TownCasinoModalProps {
  cleanFunds: number;
  casinoShare?: number;
  townDeedOwned?: boolean;
  onBuyCasinoShare?: (targetShare: 25 | 50 | 100, cost: number) => void;
  onBet: (amount: number) => void;
  onPayout: (amount: number) => void;
  onClose: () => void;
}

type CasinoTab = 'slots' | 'roulette' | 'blackjack' | 'invest';
type RouletteChoice = 'red' | 'black' | 'even' | 'odd' | 'zero';

interface CardItem {
  rank: string;
  suit: string;
  value: number;
}

const BET_OPTIONS = [1000, 5000, 10000, 25000];
const SLOT_SYMBOLS = ['777', 'ORO', 'DIAM', 'CORONA', 'TRÉBOL', 'AS'];
const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

function drawRandomCard(): CardItem {
  const ranks = [
    { rank: 'A', value: 11 },
    { rank: '2', value: 2 },
    { rank: '3', value: 3 },
    { rank: '4', value: 4 },
    { rank: '5', value: 5 },
    { rank: '6', value: 6 },
    { rank: '7', value: 7 },
    { rank: '8', value: 8 },
    { rank: '9', value: 9 },
    { rank: '10', value: 10 },
    { rank: 'J', value: 10 },
    { rank: 'Q', value: 10 },
    { rank: 'K', value: 10 },
  ];
  const suits = ['♠', '♥', '♦', '♣'];
  const r = ranks[Math.floor(Math.random() * ranks.length)];
  const s = suits[Math.floor(Math.random() * suits.length)];
  return { rank: r.rank, suit: s, value: r.value };
}

function handTotal(cards: CardItem[]): number {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    total += c.value;
    if (c.rank === 'A') aces++;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return total;
}

export const TownCasinoModal: React.FC<TownCasinoModalProps> = ({
  cleanFunds,
  casinoShare = 0,
  townDeedOwned = false,
  onBuyCasinoShare,
  onBet,
  onPayout,
  onClose,
}) => {
  const effectiveShare = townDeedOwned ? 100 : casinoShare;
  const [tab, setTab] = useState<CasinoTab>('slots');
  const [bet, setBet] = useState(5000);
  const [statusMsg, setStatusMsg] = useState<string>(
    'Bienvenido al Casino del Pueblo. Juega solo con tu dinero limpio y oficial.'
  );
  const [isPositive, setIsPositive] = useState<boolean | null>(null);

  // Slots state
  const [reels, setReels] = useState<[string, string, string]>(['777', 'ORO', '777']);
  const [slotsSpinning, setSlotsSpinning] = useState(false);

  // Roulette state
  const [rouletteChoice, setRouletteChoice] = useState<RouletteChoice>('red');
  const [rouletteResult, setRouletteResult] = useState<number | null>(null);
  const [rouletteSpinning, setRouletteSpinning] = useState(false);

  // Blackjack state
  const [bjPlayer, setBjPlayer] = useState<CardItem[]>([]);
  const [bjDealer, setBjDealer] = useState<CardItem[]>([]);
  const [bjActive, setBjActive] = useState(false);
  const [bjBetLocked, setBjBetLocked] = useState(0);

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
    };
  }, []);

  const busy = slotsSpinning || rouletteSpinning || bjActive;
  const canAfford = cleanFunds >= bet;

  const spinSlots = () => {
    if (busy || !canAfford) return;
    onBet(bet);
    setSlotsSpinning(true);
    setIsPositive(null);
    setStatusMsg('Girando los rodillos...');
    heistAudio.playKeypadKey(4);

    let tick = 0;
    const stepSpin = () => {
      tick++;
      setReels([
        SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
        SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
        SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
      ]);
      heistAudio.playSafeTick();
      if (tick < 9) {
        const t = window.setTimeout(stepSpin, 75);
        timersRef.current.push(t);
      } else {
        const finalReels: [string, string, string] = [
          SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
          SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
          SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
        ];
        setReels(finalReels);
        setSlotsSpinning(false);

        const [a, b, c] = finalReels;
        if (a === '777' && b === '777' && c === '777') {
          const win = bet * 10;
          onPayout(win);
          heistAudio.playVictoryFanfare();
          setIsPositive(true);
          setStatusMsg(`¡JACKPOT 777! Has ganado $${win.toLocaleString('es-ES')} limpios.`);
        } else if (a === b && b === c) {
          const win = bet * 4;
          onPayout(win);
          heistAudio.playTerminalComplete();
          setIsPositive(true);
          setStatusMsg(`¡TRÍO DE ${a}! Premio de $${win.toLocaleString('es-ES')}.`);
        } else if (a === b || b === c || a === c) {
          const win = Math.round(bet * 1.5);
          onPayout(win);
          heistAudio.playCoinPickup();
          setIsPositive(true);
          setStatusMsg(`¡PAREJA! Cobras $${win.toLocaleString('es-ES')}.`);
        } else {
          heistAudio.playKeypadError();
          setIsPositive(false);
          setStatusMsg('Sin combinación ganadora. ¡Vuelve a tirar!');
        }
      }
    };

    const t0 = window.setTimeout(stepSpin, 60);
    timersRef.current.push(t0);
  };

  const spinRoulette = () => {
    if (busy || !canAfford) return;
    onBet(bet);
    setRouletteSpinning(true);
    setIsPositive(null);
    setStatusMsg('La bola está rodando en la ruleta...');
    heistAudio.playSafeTick();

    let tick = 0;
    const stepWheel = () => {
      tick++;
      setRouletteResult(Math.floor(Math.random() * 37));
      if (tick % 2 === 0) heistAudio.playSafeTick();
      if (tick < 11) {
        const t = window.setTimeout(stepWheel, 80);
        timersRef.current.push(t);
      } else {
        const num = Math.floor(Math.random() * 37);
        setRouletteResult(num);
        setRouletteSpinning(false);

        const isZero = num === 0;
        const isRed = RED_NUMBERS.has(num);
        const isBlack = !isZero && !isRed;
        const isEven = !isZero && num % 2 === 0;
        const isOdd = !isZero && num % 2 === 1;

        let mult = 0;
        if (rouletteChoice === 'zero' && isZero) mult = 14;
        else if (rouletteChoice === 'red' && isRed) mult = 2;
        else if (rouletteChoice === 'black' && isBlack) mult = 2;
        else if (rouletteChoice === 'even' && isEven) mult = 2;
        else if (rouletteChoice === 'odd' && isOdd) mult = 2;

        const colorLabel = isZero ? 'VERDE' : isRed ? 'ROJO' : 'NEGRO';
        if (mult > 0) {
          const win = bet * mult;
          onPayout(win);
          if (mult >= 14) heistAudio.playVictoryFanfare();
          else heistAudio.playTerminalComplete();
          setIsPositive(true);
          setStatusMsg(
            `Salió el ${num} (${colorLabel}). ¡Ganas $${win.toLocaleString('es-ES')}!`
          );
        } else {
          heistAudio.playKeypadError();
          setIsPositive(false);
          setStatusMsg(`Salió el ${num} (${colorLabel}). La banca gana esta ronda.`);
        }
      }
    };

    const t0 = window.setTimeout(stepWheel, 60);
    timersRef.current.push(t0);
  };

  const startBlackjack = () => {
    if (busy || !canAfford) return;
    onBet(bet);
    setBjBetLocked(bet);
    const pCards = [drawRandomCard(), drawRandomCard()];
    const dCards = [drawRandomCard(), drawRandomCard()];
    setBjPlayer(pCards);
    setBjDealer(dCards);
    heistAudio.playPaperClue();

    const pSum = handTotal(pCards);
    const dSum = handTotal(dCards);
    if (pSum === 21) {
      if (dSum === 21) {
        onPayout(bet);
        setBjActive(false);
        setIsPositive(null);
        setStatusMsg('Empate con Blackjack. Recuperas tu apuesta.');
      } else {
        const win = Math.round(bet * 2.5);
        onPayout(win);
        heistAudio.playVictoryFanfare();
        setBjActive(false);
        setIsPositive(true);
        setStatusMsg(`¡BLACKJACK NATURAL! Ganas $${win.toLocaleString('es-ES')}.`);
      }
    } else {
      setBjActive(true);
      setIsPositive(null);
      setStatusMsg(`Tu mano suma ${pSum}. Pide carta o plántate.`);
    }
  };

  const hitBlackjack = () => {
    if (!bjActive) return;
    const next = [...bjPlayer, drawRandomCard()];
    setBjPlayer(next);
    heistAudio.playPaperClue();
    const sum = handTotal(next);
    if (sum > 21) {
      setBjActive(false);
      heistAudio.playKeypadError();
      setIsPositive(false);
      setStatusMsg(`Te pasaste con ${sum}. Gana la banca.`);
    } else if (sum === 21) {
      standBlackjack(next);
    } else {
      setStatusMsg(`Tu mano suma ${sum}. ¿Otra carta o te plantas?`);
    }
  };

  const standBlackjack = (overridePlayer?: CardItem[]) => {
    if (!bjActive) return;
    const pCards = overridePlayer || bjPlayer;
    const pSum = handTotal(pCards);
    const dCards = [...bjDealer];
    while (handTotal(dCards) < 17) {
      dCards.push(drawRandomCard());
    }
    setBjDealer(dCards);
    setBjActive(false);
    const dSum = handTotal(dCards);

    if (dSum > 21 || pSum > dSum) {
      const win = bjBetLocked * 2;
      onPayout(win);
      heistAudio.playTerminalComplete();
      setIsPositive(true);
      setStatusMsg(
        `¡Ganaste! Tú ${pSum} vs Banca ${dSum}. Cobras $${win.toLocaleString('es-ES')}.`
      );
    } else if (pSum === dSum) {
      onPayout(bjBetLocked);
      heistAudio.playCoinPickup();
      setIsPositive(null);
      setStatusMsg(`Empate a ${pSum}. Recuperas tu apuesta de $${bjBetLocked.toLocaleString('es-ES')}.`);
    } else {
      heistAudio.playKeypadError();
      setIsPositive(false);
      setStatusMsg(`La banca gana (${dSum} frente a tus ${pSum}).`);
    }
  };

  const rouletteColor =
    rouletteResult === null
      ? 'bg-stone-800 border-stone-600 text-stone-300'
      : rouletteResult === 0
        ? 'bg-emerald-600 border-emerald-400 text-white'
        : RED_NUMBERS.has(rouletteResult)
          ? 'bg-red-600 border-red-400 text-white'
          : 'bg-zinc-900 border-zinc-500 text-white';

  const casinoSpec = PARTNER_INVESTMENTS.casino;
  const currentDividend = Math.round((casinoSpec.dividendAt100 * effectiveShare) / 100);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4">
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-amber-500/45 bg-[#141318] shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-stone-800/80 px-5 py-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-amber-400">
              <Dices className="h-5 w-5" />
              <h2 className="font-display text-2xl font-bold tracking-wide text-stone-100">
                CASINO DEL PUEBLO
              </h2>
              {townDeedOwned && (
                <span className="rounded-md border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-200">
                  100% DE TU PROPIEDAD
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-stone-400">
              {townDeedOwned
                ? 'Escriturado al 100% a tu nombre. Todos los ingresos y dividendos del Casino entran en tu Banco.'
                : 'Apuesta dinero limpio o invierte como socio (25%, 50%, 100%) para cobrar dividendos en tu Banco.'}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Salir del casino"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-200 hover:bg-stone-800 disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-3.5">
          {/* Clean Funds Balance + Bet Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-800 bg-black/50 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <Landmark className="h-4 w-4 text-sky-400" />
              <span className="text-stone-400">Fondos limpios:</span>
              <strong className="font-mono-tabular text-base text-emerald-400">
                ${cleanFunds.toLocaleString('es-ES')}
              </strong>
            </div>

            <div className="flex items-center gap-1">
              {BET_OPTIONS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    heistAudio.playKeypadKey(2);
                    setBet(amt);
                  }}
                  className={`rounded-md px-2 py-1 font-mono-tabular text-[11px] font-bold transition-colors ${
                    bet === amt
                      ? 'bg-amber-500 text-stone-950'
                      : 'border border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  ${(amt / 1000).toFixed(0)}k
                </button>
              ))}
            </div>
          </div>

          {/* Game + Partner Tabs */}
          <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(
              [
                { id: 'slots', label: 'Slots 777' },
                { id: 'roulette', label: 'Ruleta' },
                { id: 'blackjack', label: 'Blackjack' },
                { id: 'invest', label: effectiveShare > 0 ? `Socio ${effectiveShare}%` : 'Invertir' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={busy}
                onClick={() => {
                  heistAudio.playKeypadKey(5);
                  setTab(item.id);
                }}
                className={`rounded-lg py-2 text-xs font-bold transition-colors disabled:opacity-50 ${
                  tab === item.id
                    ? item.id === 'invest'
                      ? 'bg-emerald-500 text-stone-950'
                      : 'bg-amber-500 text-stone-950'
                    : item.id === 'invest' && effectiveShare > 0
                      ? 'border border-emerald-500/50 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/40'
                      : 'border border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Result Banner */}
          <div
            className={`mt-3 rounded-lg border px-3 py-2 text-xs font-semibold ${
              isPositive === true
                ? 'border-emerald-500/45 bg-emerald-950/45 text-emerald-200'
                : isPositive === false
                  ? 'border-red-500/40 bg-red-950/40 text-red-200'
                  : 'border-stone-700 bg-stone-900/70 text-stone-300'
            }`}
          >
            {statusMsg}
          </div>

        {/* GAME 1: SLOTS */}
        {tab === 'slots' && (
          <div className="mt-3 rounded-xl border border-amber-500/30 bg-[#1B1922] p-4 text-center">
            <div className="grid grid-cols-3 gap-2.5">
              {reels.map((sym, idx) => (
                <div
                  key={idx}
                  className="flex h-20 items-center justify-center rounded-xl border-2 border-amber-500/45 bg-black/75 font-mono-tabular text-lg font-bold tracking-wider text-amber-300 shadow-inner"
                >
                  {sym}
                </div>
              ))}
            </div>
            <div className="mt-2.5 flex justify-center gap-4 text-[11px] text-stone-400">
              <span>2 iguales: ×1,5</span>
              <span>3 iguales: ×4</span>
              <span className="text-amber-300 font-semibold">Triple 777: ×10</span>
            </div>
            <button
              type="button"
              disabled={busy || !canAfford}
              onClick={spinSlots}
              className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors ${
                !busy && canAfford
                  ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                  : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
              }`}
            >
              <RotateCw className={`h-4 w-4 ${slotsSpinning ? 'animate-spin' : ''}`} />
              <span>
                {canAfford
                  ? `TIRAR (${bet.toLocaleString('es-ES')} $)`
                  : 'Fondos limpios insuficientes'}
              </span>
            </button>
          </div>
        )}

        {/* GAME 2: ROULETTE */}
        {tab === 'roulette' && (
          <div className="mt-3 rounded-xl border border-emerald-500/30 bg-[#131F1B] p-4">
            <div className="flex items-center justify-between gap-4">
              <div
                className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 font-mono-tabular text-2xl font-bold shadow-lg ${rouletteColor}`}
              >
                {rouletteResult === null ? '?' : rouletteResult}
              </div>
              <div className="grid flex-1 grid-cols-2 gap-2 text-xs">
                {(
                  [
                    { id: 'red', label: 'ROJO (×2)', cls: 'bg-red-700/80 border-red-400' },
                    { id: 'black', label: 'NEGRO (×2)', cls: 'bg-zinc-800 border-zinc-400' },
                    { id: 'even', label: 'PAR (×2)', cls: 'bg-stone-800 border-amber-400' },
                    { id: 'odd', label: 'IMPAR (×2)', cls: 'bg-stone-800 border-amber-400' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={busy}
                    onClick={() => setRouletteChoice(opt.id)}
                    className={`rounded-lg border px-2 py-2 font-bold text-white transition-all ${
                      rouletteChoice === opt.id
                        ? `${opt.cls} ring-2 ring-amber-400`
                        : 'border-stone-700 bg-black/40 text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRouletteChoice('zero')}
                  className={`col-span-2 rounded-lg border px-2 py-1.5 font-bold transition-all ${
                    rouletteChoice === 'zero'
                      ? 'border-emerald-300 bg-emerald-700 text-white ring-2 ring-amber-400'
                      : 'border-emerald-800 bg-emerald-950/60 text-emerald-300 hover:bg-emerald-900/60'
                  }`}
                >
                  VERDE 0 (×14)
                </button>
              </div>
            </div>
            <button
              type="button"
              disabled={busy || !canAfford}
              onClick={spinRoulette}
              className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors ${
                !busy && canAfford
                  ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                  : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
              }`}
            >
              <Coins className="h-4 w-4" />
              <span>
                {canAfford
                  ? `GIRAR RULETA (${bet.toLocaleString('es-ES')} $)`
                  : 'Fondos limpios insuficientes'}
              </span>
            </button>
          </div>
        )}

        {/* GAME 3: BLACKJACK */}
        {tab === 'blackjack' && (
          <div className="mt-3 rounded-xl border border-emerald-500/30 bg-[#10221B] p-4">
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  <span>Banca</span>
                  <span className="font-mono-tabular text-stone-200">
                    {bjDealer.length === 0
                      ? '-'
                      : bjActive
                        ? `${bjDealer[0].value} + ?`
                        : handTotal(bjDealer)}
                  </span>
                </div>
                <div className="mt-1.5 flex min-h-[52px] flex-wrap gap-2">
                  {bjDealer.map((c, idx) => {
                    const hidden = bjActive && idx === 1;
                    return (
                      <div
                        key={idx}
                        className={`flex h-12 w-10 items-center justify-center rounded-lg border text-sm font-bold shadow ${
                          hidden
                            ? 'border-amber-500/50 bg-amber-950 text-amber-300'
                            : c.suit === '♥' || c.suit === '♦'
                              ? 'border-stone-300 bg-white text-red-600'
                              : 'border-stone-300 bg-white text-stone-900'
                        }`}
                      >
                        {hidden ? '?' : `${c.rank}${c.suit}`}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-emerald-800/40 pt-2.5">
                <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  <span>Tu Mano</span>
                  <span className="font-mono-tabular">
                    {bjPlayer.length > 0 ? handTotal(bjPlayer) : '-'}
                  </span>
                </div>
                <div className="mt-1.5 flex min-h-[52px] flex-wrap gap-2">
                  {bjPlayer.map((c, idx) => (
                    <div
                      key={idx}
                      className={`flex h-12 w-10 items-center justify-center rounded-lg border text-sm font-bold shadow ${
                        c.suit === '♥' || c.suit === '♦'
                          ? 'border-stone-300 bg-white text-red-600'
                          : 'border-stone-300 bg-white text-stone-900'
                      }`}
                    >
                      {c.rank}
                      {c.suit}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {bjActive ? (
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={hitBlackjack}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-stone-950 hover:bg-amber-400"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>PEDIR CARTA</span>
                </button>
                <button
                  type="button"
                  onClick={() => standBlackjack()}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-stone-950 hover:bg-emerald-400"
                >
                  <Trophy className="h-4 w-4" />
                  <span>PLANTARSE</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy || !canAfford}
                onClick={startBlackjack}
                className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors ${
                  !busy && canAfford
                    ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                    : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                }`}
              >
                <span>
                  {canAfford
                    ? `REPARTIR CARTAS (${bet.toLocaleString('es-ES')} $)`
                    : 'Fondos limpios insuficientes'}
                </span>
              </button>
            )}
          </div>
        )}

          {/* TAB 4: PARTNER EQUITY INVESTMENT */}
          {tab === 'invest' && (
            <div className="mt-3 rounded-xl border border-emerald-500/35 bg-[#101C18] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-300">
                  <Briefcase className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Invertir como Socio del Casino
                  </span>
                </div>
                <span className="rounded-md border border-emerald-500/40 bg-emerald-500/20 px-2 py-0.5 font-mono-tabular text-xs font-bold text-emerald-200">
                  Propiedad: {effectiveShare}%
                </span>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
                Compra participaciones del Casino del Pueblo con tu dinero limpio y recibe dividendos automáticos directos en tu Banco y por cada cliente que entre.
              </p>

              <div className="mt-3 flex items-center justify-between rounded-lg border border-sky-800/50 bg-black/45 px-3 py-2 text-xs">
                <span className="text-stone-400">Dividendo actual al Banco:</span>
                <strong className="font-mono-tabular text-sky-300">
                  +${currentDividend.toLocaleString('es-ES')} / ciclo
                </strong>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                {([25, 50, 100] as const).map((tier) => {
                  const owned = effectiveShare >= tier;
                  const cost = getPartnerUpgradeCost('casino', effectiveShare, tier);
                  const canBuy = !owned && cleanFunds >= cost;
                  const tierDiv = Math.round((casinoSpec.dividendAt100 * tier) / 100);
                  return (
                    <button
                      key={tier}
                      type="button"
                      disabled={owned || !canBuy}
                      onClick={() => {
                        onBuyCasinoShare?.(tier, cost);
                        heistAudio.playVictoryFanfare();
                        setIsPositive(true);
                        setStatusMsg(
                          `¡Enhorabuena! Ahora eres dueño del ${tier}% del Casino del Pueblo (+$${tierDiv.toLocaleString('es-ES')} por ciclo en Banco).`
                        );
                      }}
                      className={`flex flex-col items-center rounded-xl border p-2.5 text-center transition-colors ${
                        owned
                          ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                          : canBuy
                            ? 'border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                            : 'cursor-not-allowed border-stone-800 bg-black/35 text-stone-500'
                      }`}
                    >
                      <span className="font-display text-lg font-bold">{tier}%</span>
                      <span className="mt-0.5 font-mono-tabular text-[10px]">
                        {owned ? (
                          <span className="inline-flex items-center gap-0.5 text-emerald-300">
                            <Check className="h-3 w-3" /> Activo
                          </span>
                        ) : (
                          `$${cost.toLocaleString('es-ES')}`
                        )}
                      </span>
                      <span className="mt-1 text-[10px] text-sky-300/90">
                        +${tierDiv.toLocaleString('es-ES')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-stone-800 bg-[#100F14] px-5 py-3">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-bold text-stone-100 hover:bg-stone-700 disabled:opacity-40"
          >
            Salir a la calle
          </button>
        </div>
      </div>
    </div>
  );
};
