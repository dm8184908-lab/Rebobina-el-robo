import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  Crown,
  DollarSign,
  Home,
  KeyRound,
  Landmark,
  Laptop,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Rewind,
  ShieldAlert,
  Sparkles,
  Trophy,
  Tv,
  Vault,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { heistAudio } from './audio/heistAudio';
import { AdModal } from './components/AdModal';
import { BlueprintPreview } from './components/BlueprintPreview';
import { ClueModal } from './components/ClueModal';
import { HomeLifeView } from './components/HomeLifeView';
import { KeypadModal } from './components/KeypadModal';
import { NextHeistDownloadModal } from './components/NextHeistDownloadModal';
import { VirtualControls } from './components/VirtualControls';
import { FIXED_DT, HeistEngine, type HeistCheckpoint, type InputState } from './game/engine';
import {
  HOME_UPGRADES,
  NAUTICAL_BOATS,
  PARTNER_INVESTMENTS,
  REAL_ESTATE_PROPERTIES,
  TOWN_BUSINESSES,
  type BoatId,
  type BusinessShares,
  type HomeCheckpoint,
  type InvestBizId,
  type OutfitId,
  type PropertyStates,
  type PropertyStatus,
  type RealEstateId,
} from './game/homeEngine';
import { LEVELS } from './game/levels';
import { HeistRenderer } from './game/renderer';
import type { GameScreen, HudSnapshot, LevelProgressRecord } from './game/types';

interface SaveData {
  totalCash: number;
  cleanCash: number;
  bankDeposit: number;
  ownedBusinesses: string[];
  ownedOutfits: string[];
  equippedOutfit: OutfitId;
  ownedHomeUpgrades: string[];
  supermarketItems: Record<string, number>;
  ownedHotelSuites: string[];
  hotelShareOwned: boolean;
  businessShares: BusinessShares;
  ownedBoats: string[];
  equippedBoat: BoatId | null;
  ownedMarineGear: string[];
  propertyStates: PropertyStates;
  townConcessionOwned: boolean;
  townDeedOwned: boolean;
  divedWithDolphins: boolean;
  levels: Record<string, LevelProgressRecord>;
}

interface AutosaveData {
  screen: 'PLAYING' | 'FAILED' | 'HOME_LIFE';
  selectedLevelIdx: number;
  homeNextLevelIdx: number | null;
  heistCheckpoint?: HeistCheckpoint;
  homeCheckpoint?: HomeCheckpoint;
  savedAt: number;
}

const STORAGE_KEY = 'rebobina_robo_save_v1';
const AUTOSAVE_KEY = 'rebobina_robo_autosave_v1';
const TITLE_COVER_URL = '/assets/aistudio/image_c4859ec1_044668b3.jpg';

function createFreshSaveData(): SaveData {
  return {
    totalCash: 0,
    cleanCash: 0,
    bankDeposit: 0,
    ownedBusinesses: [],
    ownedOutfits: ['casual'],
    equippedOutfit: 'casual',
    ownedHomeUpgrades: [],
    supermarketItems: {},
    ownedHotelSuites: [],
    hotelShareOwned: false,
    businessShares: {
      hotel: 0,
      marina: 0,
      supermarket: 0,
      casino: 0,
    },
    ownedBoats: [],
    equippedBoat: null,
    ownedMarineGear: [],
    propertyStates: {
      prop_beach_apt: 'available',
      prop_center_duplex: 'available',
      prop_garden_chalet: 'available',
      prop_luxury_villa: 'available',
    },
    townConcessionOwned: false,
    townDeedOwned: false,
    divedWithDolphins: false,
    levels: {},
  };
}

function normalizePropertyStatus(val: unknown): PropertyStatus {
  return val === 'owned' || val === 'renting' || val === 'sold' ? val : 'available';
}

function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (typeof parsed.totalCash === 'number' && parsed.levels) {
        const outfits = Array.isArray(parsed.ownedOutfits) ? parsed.ownedOutfits : ['casual'];
        if (!outfits.includes('casual')) outfits.unshift('casual');
        const validEquipped: OutfitId =
          parsed.equippedOutfit === 'suit_blue' ||
          parsed.equippedOutfit === 'leather_black' ||
          parsed.equippedOutfit === 'sport_track'
            ? parsed.equippedOutfit
            : 'casual';
        const validBoat: BoatId | null =
          parsed.equippedBoat === 'boat_speedboat' || parsed.equippedBoat === 'boat_yacht'
            ? parsed.equippedBoat
            : null;
        const rawShares = parsed.businessShares as Partial<BusinessShares> | undefined;
        const nextShares: BusinessShares = {
          hotel:
            typeof rawShares?.hotel === 'number'
              ? rawShares.hotel
              : parsed.hotelShareOwned
                ? 25
                : 0,
          marina: typeof rawShares?.marina === 'number' ? rawShares.marina : 0,
          supermarket: typeof rawShares?.supermarket === 'number' ? rawShares.supermarket : 0,
          casino: typeof rawShares?.casino === 'number' ? rawShares.casino : 0,
        };
        const rawProps = parsed.propertyStates as Partial<PropertyStates> | undefined;
        const nextProps: PropertyStates = {
          prop_beach_apt: normalizePropertyStatus(rawProps?.prop_beach_apt),
          prop_center_duplex: normalizePropertyStatus(rawProps?.prop_center_duplex),
          prop_garden_chalet: normalizePropertyStatus(rawProps?.prop_garden_chalet),
          prop_luxury_villa: normalizePropertyStatus(rawProps?.prop_luxury_villa),
        };
        return {
          totalCash: parsed.totalCash,
          cleanCash: typeof parsed.cleanCash === 'number' ? parsed.cleanCash : 0,
          bankDeposit: typeof parsed.bankDeposit === 'number' ? parsed.bankDeposit : 0,
          ownedBusinesses: Array.isArray(parsed.ownedBusinesses) ? parsed.ownedBusinesses : [],
          ownedOutfits: outfits,
          equippedOutfit: validEquipped,
          ownedHomeUpgrades: Array.isArray(parsed.ownedHomeUpgrades) ? parsed.ownedHomeUpgrades : [],
          supermarketItems:
            parsed.supermarketItems && typeof parsed.supermarketItems === 'object'
              ? parsed.supermarketItems
              : {},
          ownedHotelSuites: Array.isArray(parsed.ownedHotelSuites) ? parsed.ownedHotelSuites : [],
          hotelShareOwned: nextShares.hotel > 0 || Boolean(parsed.hotelShareOwned),
          businessShares: nextShares,
          ownedBoats: Array.isArray(parsed.ownedBoats) ? parsed.ownedBoats : [],
          equippedBoat: validBoat,
          ownedMarineGear: Array.isArray(parsed.ownedMarineGear) ? parsed.ownedMarineGear : [],
          propertyStates: nextProps,
          townConcessionOwned: Boolean(parsed.townConcessionOwned || parsed.townDeedOwned),
          townDeedOwned: Boolean(parsed.townDeedOwned),
          divedWithDolphins: Boolean(parsed.divedWithDolphins),
          levels: parsed.levels,
        };
      }
    }
  } catch {
    // Ignore storage read error
  }
  return createFreshSaveData();
}

function spendCleanFunds(
  prev: SaveData,
  amount: number
): { bankDeposit: number; cleanCash: number } | null {
  if (amount <= 0) return { bankDeposit: prev.bankDeposit, cleanCash: prev.cleanCash };
  if (prev.bankDeposit + prev.cleanCash < amount) return null;
  const fromBank = Math.min(prev.bankDeposit, amount);
  const fromClean = amount - fromBank;
  return {
    bankDeposit: prev.bankDeposit - fromBank,
    cleanCash: prev.cleanCash - fromClean,
  };
}

function loadAutosave(): AutosaveData | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AutosaveData>;
    if (
      typeof parsed.selectedLevelIdx !== 'number' ||
      parsed.selectedLevelIdx < 0 ||
      parsed.selectedLevelIdx >= LEVELS.length
    ) {
      return null;
    }
    if (parsed.screen === 'PLAYING' || parsed.screen === 'FAILED') {
      if (!parsed.heistCheckpoint || !parsed.heistCheckpoint.snapshot) return null;
      return parsed as AutosaveData;
    }
    if (parsed.screen === 'HOME_LIFE') {
      if (!parsed.homeCheckpoint || !parsed.homeCheckpoint.player) return null;
      return parsed as AutosaveData;
    }
  } catch {
    // Ignore malformed autosave
  }
  return null;
}

function writeAutosaveToStorage(data: AutosaveData) {
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

function clearAutosaveFromStorage() {
  try {
    localStorage.removeItem(AUTOSAVE_KEY);
  } catch {
    // Ignore
  }
}

function formatCash(amount: number): string {
  return '$' + amount.toLocaleString('es-ES');
}

function buildAchievements(saveData: SaveData, completedCount: number) {
  const realEstateCount = Object.values(saveData.propertyStates).filter(
    (st) => st !== 'available'
  ).length;
  return [
    {
      id: 'first_heist',
      title: 'Primer Golpe',
      desc: 'Completa tu primer atraco con éxito y escapa del edificio.',
      unlocked: completedCount >= 1,
      icon: KeyRound,
    },
    {
      id: 'escape_master',
      title: 'Maestro del Escape Room',
      desc: `Descifra todas las cajas fuertes y completa los ${LEVELS.length} golpes de la Temporada 1.`,
      unlocked: completedCount >= LEVELS.length,
      icon: Award,
    },
    {
      id: 'town_owner',
      title: 'Propietario de Costa Dorada',
      desc: 'Compra la Escritura Total del Pueblo en el Ayuntamiento / Registro.',
      unlocked: saveData.townDeedOwned,
      icon: Crown,
    },
    {
      id: 'real_estate_tycoon',
      title: 'Magnate Inmobiliario',
      desc: 'Compra una propiedad en Inmobiliaria Costa para alquilar o reformar.',
      unlocked: realEstateCount >= 1,
      icon: Home,
    },
    {
      id: 'yacht_captain',
      title: 'Capitán de Yate',
      desc: 'Compra el Yate de Lujo en Náutica Puerto Azul y navega por la costa.',
      unlocked: saveData.ownedBoats.includes('boat_yacht'),
      icon: Anchor,
    },
    {
      id: 'dolphin_diver',
      title: 'Buceador con Delfines',
      desc: 'Bucea y nada con Elena y Lucas entre los delfines en la Reserva de Delfines.',
      unlocked: saveData.divedWithDolphins,
      icon: Waves,
    },
  ];
}

export default function App() {
  const initialAutosaveRef = useRef<AutosaveData | null>(loadAutosave());
  const bootAuto = initialAutosaveRef.current;

  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [autosaveSummary, setAutosaveSummary] = useState<AutosaveData | null>(() => bootAuto);
  const [selectedLevelIdx, setSelectedLevelIdx] = useState(() => bootAuto?.selectedLevelIdx ?? 0);
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [paused, setPaused] = useState(false);
  const [confirmNewGame, setConfirmNewGame] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showAdModal, setShowAdModal] = useState(false);
  const [pendingNextLevelIdx, setPendingNextLevelIdx] = useState<number | null>(null);
  const [homeNextLevelIdx, setHomeNextLevelIdx] = useState<number | null>(
    () => bootAuto?.homeNextLevelIdx ?? null
  );
  const [resumeHomeCheckpoint, setResumeHomeCheckpoint] = useState<HomeCheckpoint | null>(
    () => bootAuto?.homeCheckpoint ?? null
  );
  const [attemptNonce, setAttemptNonce] = useState(0);
  const [victoryBreakdown, setVictoryBreakdown] = useState<{
    base: number;
    speedBonus: number;
    stealthBonus: number;
    total: number;
    rewindsUsed: number;
  } | null>(null);

  const selectedLevel = LEVELS[selectedLevelIdx];

  const engineRef = useRef<HeistEngine | null>(null);
  const rendererRef = useRef<HeistRenderer | null>(null);
  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      const initBoot = initialAutosaveRef.current;
      const lvlIdx = initBoot?.selectedLevelIdx ?? 0;
      const eng = new HeistEngine(LEVELS[lvlIdx]);
      if (initBoot?.heistCheckpoint && (initBoot.screen === 'PLAYING' || initBoot.screen === 'FAILED')) {
        eng.restoreCheckpoint(initBoot.heistCheckpoint, LEVELS[lvlIdx]);
      }
      engineRef.current = eng;
    }
    return engineRef.current;
  }, []);
  const getRenderer = useCallback(() => {
    if (!rendererRef.current) {
      rendererRef.current = new HeistRenderer();
    }
    return rendererRef.current;
  }, []);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(() => getEngine().getHudSnapshot());

  // Input Refs for 60Hz loop
  const keysRef = useRef<Set<string>>(new Set());
  const touchMoveRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const touchSprintRef = useRef<boolean>(false);
  const touchInteractRef = useRef<boolean>(false);
  const victoryRecordedRef = useRef<boolean>(false);

  const screenRef = useRef(screen);
  screenRef.current = screen;
  const selectedLevelIdxRef = useRef(selectedLevelIdx);
  selectedLevelIdxRef.current = selectedLevelIdx;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const persistSave = useCallback((next: SaveData) => {
    setSaveData(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const updateSaveData = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSaveData((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const flushHeistAutosave = useCallback(
    (targetScreen: 'PLAYING' | 'FAILED' = screenRef.current === 'FAILED' ? 'FAILED' : 'PLAYING', syncReact = false) => {
      const eng = engineRef.current;
      if (!eng || eng.victory) return;
      const data: AutosaveData = {
        screen: targetScreen,
        selectedLevelIdx: selectedLevelIdxRef.current,
        homeNextLevelIdx: null,
        heistCheckpoint: eng.exportCheckpoint(),
        savedAt: Date.now(),
      };
      writeAutosaveToStorage(data);
      if (syncReact) setAutosaveSummary(data);
    },
    []
  );

  const saveHomeAutosave = useCallback(
    (cp: HomeCheckpoint, syncReact = false) => {
      const data: AutosaveData = {
        screen: 'HOME_LIFE',
        selectedLevelIdx: cp.completedLevelIdx,
        homeNextLevelIdx: cp.nextLevelIdx,
        homeCheckpoint: cp,
        savedAt: Date.now(),
      };
      writeAutosaveToStorage(data);
      if (syncReact) {
        setAutosaveSummary(data);
        setResumeHomeCheckpoint(cp);
      }
    },
    []
  );

  const clearAllInputs = useCallback(() => {
    keysRef.current.clear();
    touchMoveRef.current = { x: 0, y: 0 };
    touchSprintRef.current = false;
    touchInteractRef.current = false;
  }, []);

  const handleTouchMove = useCallback((x: number, y: number) => {
    touchMoveRef.current = { x, y };
  }, []);

  const handleTouchSprint = useCallback((s: boolean) => {
    touchSprintRef.current = s;
  }, []);

  const handleTouchInteract = useCallback((i: boolean) => {
    touchInteractRef.current = i;
  }, []);

  const startHeist = useCallback(
    (levelIndex: number) => {
      heistAudio.unlock();
      clearAllInputs();
      const lvl = LEVELS[levelIndex];
      const eng = getEngine();
      eng.resetFullHeist(lvl);
      getRenderer().resetCamera();
      victoryRecordedRef.current = false;
      setVictoryBreakdown(null);
      setPaused(false);
      setResumeHomeCheckpoint(null);
      setAttemptNonce((n) => n + 1);
      setHud(eng.getHudSnapshot());
      setScreen('PLAYING');
      const data: AutosaveData = {
        screen: 'PLAYING',
        selectedLevelIdx: levelIndex,
        homeNextLevelIdx: null,
        heistCheckpoint: eng.exportCheckpoint(),
        savedAt: Date.now(),
      };
      writeAutosaveToStorage(data);
      setAutosaveSummary(data);
    },
    [clearAllInputs, getEngine, getRenderer]
  );

  const resumeFromAutosave = useCallback(() => {
    const saved = loadAutosave();
    if (!saved) return;
    heistAudio.unlock();
    clearAllInputs();
    setSelectedLevelIdx(saved.selectedLevelIdx);
    if (saved.screen === 'HOME_LIFE' && saved.homeCheckpoint) {
      setHomeNextLevelIdx(saved.homeNextLevelIdx);
      setResumeHomeCheckpoint(saved.homeCheckpoint);
      setPaused(false);
      setScreen('HOME_LIFE');
    } else if (saved.heistCheckpoint) {
      const eng = getEngine();
      eng.restoreCheckpoint(saved.heistCheckpoint, LEVELS[saved.selectedLevelIdx]);
      getRenderer().resetCamera();
      victoryRecordedRef.current = false;
      setVictoryBreakdown(null);
      setHud(eng.getHudSnapshot());
      setPaused(false);
      setScreen(saved.screen);
    }
  }, [clearAllInputs, getEngine, getRenderer]);

  const handleRewindFiveSeconds = useCallback(() => {
    heistAudio.unlock();
    const eng = getEngine();
    if (eng.victory) return;
    if (eng.rewindFiveSeconds()) {
      clearAllInputs();
      setPaused(false);
      setAttemptNonce((n) => n + 1);
      setHud(eng.getHudSnapshot());
      setScreen('PLAYING');
      flushHeistAutosave('PLAYING', true);
    }
  }, [clearAllInputs, flushHeistAutosave, getEngine]);

  const handleRestartFull = useCallback(() => {
    heistAudio.unlock();
    clearAllInputs();
    const eng = getEngine();
    eng.resetFullHeist(selectedLevel);
    getRenderer().resetCamera();
    victoryRecordedRef.current = false;
    setVictoryBreakdown(null);
    setPaused(false);
    setAttemptNonce((n) => n + 1);
    setHud(eng.getHudSnapshot());
    setScreen('PLAYING');
    flushHeistAutosave('PLAYING', true);
  }, [clearAllInputs, flushHeistAutosave, getEngine, getRenderer, selectedLevel]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      heistAudio.setMuted(next);
      return next;
    });
  }, []);

  const hasBlockingModal = Boolean(
    paused || hud.activeClueModal || hud.activeKeypad || showAdModal || pendingNextLevelIdx !== null
  );

  // Reset inputs whenever leaving active play, pausing, or opening an Escape Room modal
  useEffect(() => {
    if (screen !== 'PLAYING' || hasBlockingModal) {
      clearAllInputs();
    }
  }, [clearAllInputs, hasBlockingModal, screen]);

  // Silently flush autosave & clear stuck keys on visibility/focus changes without triggering accidental pauses
  // (Game ONLY pauses when player explicitly taps the Pause (||) button or presses Escape)
  useEffect(() => {
    const flushOnly = (stopAlarmAudio: boolean) => {
      clearAllInputs();
      if (stopAlarmAudio) {
        heistAudio.stopAlarm();
      }
      if (screenRef.current === 'PLAYING') {
        flushHeistAutosave('PLAYING', false);
      } else if (screenRef.current === 'FAILED') {
        flushHeistAutosave('FAILED', false);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        flushOnly(true);
      }
    };

    const onPageHide = () => flushOnly(true);
    const onBlur = () => flushOnly(false);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('blur', onBlur);
    };
  }, [clearAllInputs, flushHeistAutosave]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'PLAYING' && screen !== 'FAILED') return;
      const eng = getEngine();
      if (eng.activeClueModal || eng.activeKeypad) return;
      const code = e.code;
      if (code === 'Escape' && screen === 'PLAYING' && !e.repeat) {
        if (pausedRef.current) {
          heistAudio.unlock();
          setPaused(false);
        } else {
          flushHeistAutosave('PLAYING', true);
          heistAudio.stopAlarm();
          setPaused(true);
        }
        return;
      }
      if (pausedRef.current) return;
      if (code === 'KeyR' && !e.repeat) {
        handleRewindFiveSeconds();
        return;
      }
      if (screen !== 'PLAYING') return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      keysRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [flushHeistAutosave, getEngine, handleRewindFiveSeconds, screen]);

  // Fixed-Timestep 60Hz Game Loop & Canvas Resize + Continuous Autosave
  useEffect(() => {
    if (screen !== 'PLAYING' && screen !== 'VICTORY' && screen !== 'FAILED') {
      heistAudio.stopAlarm();
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let hudSyncCounter = 0;
    let autosaveCounter = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const eng = getEngine();

      if (screen === 'PLAYING' && !pausedRef.current) {
        accumulator += dt;
        while (accumulator >= FIXED_DT) {
          const keys = keysRef.current;
          let kx = 0;
          let ky = 0;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
          if (keys.has('KeyW') || keys.has('ArrowUp')) ky -= 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;

          const input: InputState = {
            moveX: kx !== 0 ? kx : touchMoveRef.current.x,
            moveY: ky !== 0 ? ky : touchMoveRef.current.y,
            sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || touchSprintRef.current,
            interact: keys.has('KeyE') || keys.has('Space') || touchInteractRef.current,
          };

          eng.step(input);
          accumulator -= FIXED_DT;
        }

        if (eng.victory && !victoryRecordedRef.current) {
          victoryRecordedRef.current = true;
          const snap = eng.getHudSnapshot();
          const speedBonus = Math.round(snap.timeRemaining * 1400);
          const stealthBonus = snap.guardAlertLevel < 0.15 ? 45000 : 15000;
          const base = eng.level.baseReward;
          const total = base + speedBonus + stealthBonus;
          const rewindsUsed = Math.max(0, snap.maxRewinds - snap.rewindsLeft);

          setVictoryBreakdown({
            base,
            speedBonus,
            stealthBonus,
            total,
            rewindsUsed,
          });

          const prevRec = saveData.levels[eng.level.id];
          const nextSave: SaveData = {
            ...saveData,
            totalCash: saveData.totalCash + total,
            levels: {
              ...saveData.levels,
              [eng.level.id]: {
                completed: true,
                bestCash: Math.max(prevRec?.bestCash || 0, total),
                bestTimeUsed:
                  prevRec?.bestTimeUsed !== undefined && prevRec?.bestTimeUsed !== null
                    ? Math.min(prevRec.bestTimeUsed, snap.loopDuration - snap.timeRemaining)
                    : snap.loopDuration - snap.timeRemaining,
                ghostBonus: (prevRec?.ghostBonus ?? false) || snap.guardAlertLevel < 0.15,
              },
            },
          };
          persistSave(nextSave);
          clearAutosaveFromStorage();
          setAutosaveSummary(null);
          setHud(snap);
          setScreen('VICTORY');
        } else if (eng.alarmTriggered || eng.timeOutFailed) {
          setHud(eng.getHudSnapshot());
          flushHeistAutosave('FAILED', true);
          setScreen('FAILED');
        }
      } else {
        accumulator = 0;
      }

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const targetW = Math.floor(rect.width * dpr);
        const targetH = Math.floor(rect.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          getRenderer().render(ctx, eng, rect.width, rect.height);
        }
      }

      hudSyncCounter++;
      if (hudSyncCounter >= 3 && screen === 'PLAYING' && !pausedRef.current) {
        hudSyncCounter = 0;
        setHud(eng.getHudSnapshot());
      }

      autosaveCounter++;
      if (autosaveCounter >= 72 && screen === 'PLAYING' && !pausedRef.current) {
        autosaveCounter = 0;
        flushHeistAutosave('PLAYING', false);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [flushHeistAutosave, getEngine, getRenderer, persistSave, saveData, screen]);

  // =========================================================================
  // TITLE SCREEN: ACTION POSTER "REBOBINA EL ROBO: ATRACO REAL"
  // =========================================================================
  if (screen === 'TITLE') {
    const completedCount = LEVELS.filter((lvl) => saveData.levels[lvl.id]?.completed).length;
    const firstIncompleteIdx = LEVELS.findIndex((lvl) => !saveData.levels[lvl.id]?.completed);
    const hasSavedProgress = Boolean(
      autosaveSummary ||
        completedCount > 0 ||
        saveData.totalCash > 0 ||
        saveData.cleanCash > 0 ||
        saveData.bankDeposit > 0 ||
        saveData.ownedBusinesses.length > 0 ||
        saveData.businessShares.hotel > 0 ||
        saveData.businessShares.marina > 0 ||
        saveData.businessShares.supermarket > 0 ||
        saveData.businessShares.casino > 0
    );

    const continueTargetLabel = autosaveSummary
      ? autosaveSummary.screen === 'HOME_LIFE'
        ? 'Casa y Pueblo'
        : LEVELS[autosaveSummary.selectedLevelIdx]?.name
      : firstIncompleteIdx >= 0
        ? LEVELS[firstIncompleteIdx]?.name
        : 'Casa y Costa';

    const handleContinueProgress = () => {
      heistAudio.unlock();
      if (autosaveSummary) {
        resumeFromAutosave();
        return;
      }
      if (firstIncompleteIdx >= 0) {
        setSelectedLevelIdx(firstIncompleteIdx);
        setScreen('BRIEFING');
      } else {
        const lastIdx = LEVELS.length - 1;
        setSelectedLevelIdx(lastIdx);
        setHomeNextLevelIdx(lastIdx);
        const homeCp: HomeCheckpoint = {
          completedLevelIdx: lastIdx,
          nextLevelIdx: lastIdx,
          mode: 'home_and_town',
          player: { x: 265, y: 315, angle: -Math.PI * 0.5 },
          tvOn: false,
          studyDoorOpen: false,
          partnerLineIdx: 0,
          sonLineIdx: 0,
          soccerTouches: 0,
        };
        saveHomeAutosave(homeCp, true);
        setPaused(false);
        setScreen('HOME_LIFE');
      }
    };

    const handleConfirmStartNewGame = () => {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage error
      }
      clearAutosaveFromStorage();
      const fresh = createFreshSaveData();
      persistSave(fresh);
      setAutosaveSummary(null);
      setHomeNextLevelIdx(null);
      setResumeHomeCheckpoint(null);
      setSelectedLevelIdx(0);
      setConfirmNewGame(false);
      startHeist(0);
    };

    return (
      <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-[#090B0E] text-[#F1EFEA]">
        {/* Ambient blurred widescreen backdrop for desktop/tablet aspect ratios */}
        <img
          src={TITLE_COVER_URL}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover object-center opacity-45 blur-2xl select-none"
        />

        {/* Sharp Official Cover Art (Full-bleed on mobile portrait, crisp uncropped poster on desktop) */}
        <img
          src={TITLE_COVER_URL}
          alt="Rebobina el Robo: Atraco Real — Temporada 1 Edición Definitiva"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top select-none sm:object-contain sm:object-center"
        />

        {/* Bottom-only contrast scrim so the painted golden logo & split artwork stay 100% vivid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090B0E]/95 via-[#090B0E]/55 via-35% to-transparent"
        />

        {/* Sleek Translucent Top Bar with Total Stolen Cash Counter */}
        <header className="relative z-10 border-b border-white/10 bg-[#0D1014]/55 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2.5 backdrop-blur-md sm:px-8 sm:py-3">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <span className="font-display text-sm font-bold tracking-[0.18em] text-amber-400 whitespace-nowrap sm:text-lg">
              REBOBINA EL ROBO · TEMPORADA 1
            </span>

            <div className="flex items-center gap-2.5 sm:gap-4">
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-black/65 px-3 py-1.5 text-xs sm:text-sm">
                <DollarSign className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="text-stone-300 hidden sm:inline">Dinero Total Robado:</span>
                <span className="text-stone-300 sm:hidden">Robado:</span>
                <strong className="font-mono-tabular font-bold text-amber-400">
                  {formatCash(saveData.totalCash)}
                </strong>
              </div>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-600/70 bg-black/60 text-stone-200 hover:bg-stone-800 shrink-0"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </header>

        {/* Bottom-Anchored Interactive Menu (leaves the official cover logo & artwork unobstructed above) */}
        <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-end px-4 pt-56 pb-5 text-center sm:pt-72 sm:pb-7">
          <h1 className="sr-only">Rebobina el Robo: Atraco Real — Temporada 1 Edición Definitiva</h1>

          <div className="flex w-full max-w-md flex-col items-center justify-center gap-2.5 sm:max-w-none sm:flex-row">
            {hasSavedProgress && (
              <button
                type="button"
                onClick={handleContinueProgress}
                className="flex min-h-[56px] w-full items-center justify-center gap-3 rounded-xl bg-amber-500 px-8 py-3.5 text-base font-bold tracking-wider text-stone-950 shadow-[0_12px_32px_rgba(245,158,11,0.35)] transition-transform hover:scale-[1.02] hover:bg-amber-400 active:scale-[0.99] sm:w-auto whitespace-nowrap"
              >
                <Play className="h-5 w-5 fill-current shrink-0" />
                <span>
                  CONTINUAR PARTIDA ({continueTargetLabel})
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                heistAudio.unlock();
                if (hasSavedProgress) {
                  setConfirmNewGame(true);
                } else {
                  handleConfirmStartNewGame();
                }
              }}
              className={`flex min-h-[56px] w-full items-center justify-center gap-3 rounded-xl px-9 py-3.5 text-base font-bold tracking-wider transition-transform hover:scale-[1.02] active:scale-[0.99] sm:w-auto whitespace-nowrap ${
                hasSavedProgress
                  ? 'border border-stone-500/80 bg-black/80 text-stone-100 backdrop-blur-md hover:border-red-400/70 hover:bg-stone-900'
                  : 'bg-amber-500 text-stone-950 shadow-[0_12px_32px_rgba(245,158,11,0.35)] hover:bg-amber-400'
              }`}
            >
              {hasSavedProgress ? (
                <RotateCcw className="h-5 w-5 shrink-0" />
              ) : (
                <Play className="h-5 w-5 fill-current shrink-0" />
              )}
              <span>EMPEZAR DE NUEVO</span>
            </button>
          </div>

          {(() => {
            const medals = buildAchievements(saveData, completedCount);
            const unlockedAchievementsCount = medals.filter((m) => m.unlocked).length;

            return (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    heistAudio.unlock();
                    setShowAchievements(true);
                  }}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-400/60 bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-amber-500/20 px-5 py-2.5 text-xs font-bold tracking-wider text-amber-200 shadow-lg backdrop-blur-md transition-transform hover:scale-[1.03] hover:border-amber-300 hover:bg-amber-500/30"
                >
                  <Trophy className="h-4 w-4 text-amber-400" />
                  <span>LOGROS Y TROFEOS</span>
                  <span className="font-mono-tabular rounded-md bg-amber-400 px-1.5 py-0.5 text-[11px] font-extrabold text-stone-950">
                    {unlockedAchievementsCount}/{medals.length}
                  </span>
                </button>

                {hasSavedProgress && (
                  <button
                    type="button"
                    onClick={() => {
                      heistAudio.unlock();
                      setScreen('BRIEFING');
                    }}
                    className="flex min-h-[44px] items-center rounded-xl border border-stone-700/80 bg-black/65 px-4 py-2.5 text-xs font-semibold tracking-wider text-stone-200 backdrop-blur-md hover:border-amber-400/50 hover:text-amber-300"
                  >
                    Elegir Nivel y Planos
                  </button>
                )}
              </div>
            );
          })()}

          <div className="mt-6 grid w-full max-w-lg grid-cols-3 divide-x divide-white/15 rounded-xl border border-white/15 bg-black/70 py-3.5 text-center backdrop-blur-md">
            <div className="px-2">
              <div className="text-[11px] uppercase tracking-wider text-stone-400">Golpes</div>
              <div className="font-mono-tabular mt-0.5 text-base font-bold text-stone-100 sm:text-lg">
                {completedCount} / {LEVELS.length}
              </div>
            </div>
            <div className="px-2">
              <div className="text-[11px] uppercase tracking-wider text-stone-400">Tiempo</div>
              <div className="font-mono-tabular mt-0.5 text-base font-bold text-stone-100 sm:text-lg">
                75–180s
              </div>
            </div>
            <div className="px-2">
              <div className="text-[11px] uppercase tracking-wider text-stone-400">Rebobinado</div>
              <div className="font-mono-tabular mt-0.5 text-base font-bold text-amber-400 sm:text-lg">
                3 × -5s
              </div>
            </div>
          </div>
        </main>

        {/* Tablón de Logros y Trofeos (6 Medallas Desbloqueables) */}
        {showAchievements && (() => {
          const medals = buildAchievements(saveData, completedCount);
          const unlockedTotal = medals.filter((m) => m.unlocked).length;

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4">
              <div className="flex max-h-[84vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-amber-500/50 bg-[#14171D] shadow-2xl">
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-stone-800 px-5 py-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/20 text-amber-400">
                      <Trophy className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-2xl font-bold tracking-wide text-stone-100">
                        TABLÓN DE LOGROS Y TROFEOS
                      </h2>
                      <p className="text-xs text-amber-300/90">
                        {unlockedTotal} de {medals.length} medallas desbloqueadas
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAchievements(false)}
                    aria-label="Cerrar logros"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-400 hover:text-amber-300"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Progress bar */}
                <div className="shrink-0 border-b border-stone-800/80 bg-black/30 px-5 py-2.5">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-stone-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-300"
                      style={{ width: `${Math.round((unlockedTotal / medals.length) * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto p-4 sm:grid-cols-2">
                  {medals.map((medal) => {
                    const Icon = medal.icon;
                    return (
                      <div
                        key={medal.id}
                        className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                          medal.unlocked
                            ? 'border-amber-400/65 bg-gradient-to-br from-amber-500/15 via-[#1C1A15] to-stone-900/90 shadow-[0_0_20px_rgba(251,191,36,0.12)]'
                            : 'border-stone-800 bg-black/40 opacity-75'
                        }`}
                      >
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                            medal.unlocked
                              ? 'border-amber-300 bg-amber-400/20 text-amber-300'
                              : 'border-stone-700 bg-stone-900 text-stone-500'
                          }`}
                        >
                          {medal.unlocked ? (
                            <Icon className="h-5 w-5" />
                          ) : (
                            <Lock className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3
                              className={`font-display text-base font-bold tracking-wide ${
                                medal.unlocked ? 'text-amber-200' : 'text-stone-400'
                              }`}
                            >
                              {medal.title}
                            </h3>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-stone-300">
                            {medal.desc}
                          </p>
                          <div className="mt-2">
                            {medal.unlocked ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" />
                                Desbloqueado
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md border border-stone-700 bg-stone-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                                Bloqueado
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="shrink-0 border-t border-stone-800 bg-[#101216] px-5 py-3">
                  <button
                    type="button"
                    onClick={() => setShowAchievements(false)}
                    className="w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400"
                  >
                    Volver a la Portada
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Confirmación para Empezar de Nuevo */}
        {confirmNewGame && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-red-500/45 bg-[#171A1E] p-6 text-center shadow-2xl">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/20 text-red-400">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h2 className="font-display mt-3 text-2xl font-bold tracking-wide text-stone-100">
                ¿EMPEZAR DE NUEVO?
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-stone-300">
                Se borrará todo tu progreso guardado: dinero robado, dinero en el banco, negocios, participaciones, trajes y muebles, y empezarás desde el Nivel 1.
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleConfirmStartNewGame}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-500"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Sí, reiniciar desde el Nivel 1</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmNewGame(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-semibold text-stone-200 hover:bg-stone-700"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // SEASON 1 FINALE SCREEN (10/10 GOLPES · FORTUNA + ORDENADOR + MEDALLAS)
  // =========================================================================
  if (screen === 'SEASON_FINALE') {
    const completedCount = LEVELS.filter((lvl) => saveData.levels[lvl.id]?.completed).length;
    const totalLegalMoney = saveData.bankDeposit + saveData.cleanCash;
    const totalHeistLootEarned = LEVELS.reduce(
      (sum, lvl) => sum + (saveData.levels[lvl.id]?.bestCash || 0),
      0
    );
    const ownedBizList = TOWN_BUSINESSES.filter(
      (b) => saveData.townDeedOwned || saveData.ownedBusinesses.includes(b.id)
    );
    const resolvedShares: BusinessShares = {
      hotel: saveData.townDeedOwned ? 100 : (saveData.businessShares.hotel || 0),
      marina: saveData.townDeedOwned ? 100 : (saveData.businessShares.marina || 0),
      supermarket: saveData.townDeedOwned ? 100 : (saveData.businessShares.supermarket || 0),
      casino: saveData.townDeedOwned ? 100 : (saveData.businessShares.casino || 0),
    };
    const partnerSpecs = Object.values(PARTNER_INVESTMENTS);
    const activePartnerList = partnerSpecs.filter((p) => (resolvedShares[p.id] || 0) > 0);
    const ownedRealEstateList = REAL_ESTATE_PROPERTIES.filter(
      (p) => saveData.propertyStates[p.id] && saveData.propertyStates[p.id] !== 'available'
    );
    const ownedUpgradesList = HOME_UPGRADES.filter((u) =>
      saveData.ownedHomeUpgrades.includes(u.id)
    );
    const ownedBoatsList = NAUTICAL_BOATS.filter((b) => saveData.ownedBoats.includes(b.id));
    const medals = buildAchievements(saveData, completedCount);
    const unlockedTotal = medals.filter((m) => m.unlocked).length;

    return (
      <div className="relative min-h-screen overflow-y-auto bg-[#0B0D11] px-3 py-6 text-[#F1EFEA] sm:px-6 sm:py-10">
        <img
          src={TITLE_COVER_URL}
          alt="Cierre de Temporada 1"
          className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-30 select-none"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#090B0E]/85 via-[#0B0D11]/85 to-[#090B0E]"
        />

        <div className="relative z-10 mx-auto w-full max-w-4xl rounded-2xl border border-amber-500/50 bg-[#12151B]/95 p-5 shadow-2xl backdrop-blur-md sm:p-8">
          {/* Header Celebration */}
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/60 bg-amber-500/20 text-amber-400 shadow-lg">
              <Trophy className="h-8 w-8" />
            </div>

            <p className="font-mono-tabular mt-3 text-xs font-bold uppercase tracking-[0.24em] text-emerald-400">
              FIN DE LA HISTORIA · {completedCount} DE {LEVELS.length} GOLPES COMPLETADOS
            </p>

            <h1 className="font-display mt-2 text-3xl font-bold tracking-wide text-white sm:text-5xl">
              ¡TEMPORADA 1 COMPLETADA ({completedCount}/{LEVELS.length} GOLPES)!
            </h1>

            {saveData.townDeedOwned && (
              <div className="mx-auto mt-3 inline-flex items-center gap-2 rounded-full border border-amber-400/80 bg-gradient-to-r from-amber-500/25 via-yellow-400/20 to-amber-500/25 px-4 py-1.5 text-xs font-bold tracking-wider text-amber-200 shadow-lg">
                <Crown className="h-4 w-4 text-amber-300" />
                <span>PROPIETARIO ABSOLUTO DE COSTA DORADA</span>
              </div>
            )}

            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-stone-200">
              Has superado los 10 golpes legendarios —hasta el ático del Rascacielos Corporativo— y retirado a Elena y Lucas con toda la tranquilidad de Costa Dorada.
            </p>
          </div>

          {/* 1. FORTUNE BREAKDOWN: LEGAL MONEY vs HEIST MONEY */}
          <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-500/45 bg-gradient-to-br from-emerald-950/45 via-[#121A18] to-black/60 p-4">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-emerald-300">
                <span className="flex items-center gap-1.5">
                  <Landmark className="h-4 w-4 text-sky-400" />
                  DINERO LEGAL DECLARADO
                </span>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-200">
                  100% LIMPIO
                </span>
              </div>
              <strong className="font-mono-tabular mt-2 block text-3xl font-bold text-emerald-300">
                {formatCash(totalLegalMoney)}
              </strong>
              <div className="mt-3 space-y-1.5 border-t border-emerald-500/20 pt-2.5 text-xs text-stone-300">
                <div className="flex justify-between">
                  <span>Cuenta oficial en el Banco</span>
                  <strong className="font-mono-tabular text-sky-300">
                    {formatCash(saveData.bankDeposit)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Dinero limpio en caja</span>
                  <strong className="font-mono-tabular text-emerald-300">
                    {formatCash(saveData.cleanCash)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-amber-500/45 bg-gradient-to-br from-amber-950/40 via-[#1A1611] to-black/60 p-4">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-amber-300">
                <span className="flex items-center gap-1.5">
                  <Vault className="h-4 w-4 text-amber-400" />
                  DINERO DE LOS ATRACOS
                </span>
                <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-200">
                  {completedCount}/{LEVELS.length} GOLPES
                </span>
              </div>
              <strong className="font-mono-tabular mt-2 block text-3xl font-bold text-amber-300">
                {formatCash(saveData.totalCash)}
              </strong>
              <div className="mt-3 space-y-1.5 border-t border-amber-500/20 pt-2.5 text-xs text-stone-300">
                <div className="flex justify-between">
                  <span>Efectivo oculto en estudio</span>
                  <strong className="font-mono-tabular text-amber-300">
                    {formatCash(saveData.totalCash)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Botín total histórico de golpes</span>
                  <strong className="font-mono-tabular text-stone-100">
                    {formatCash(totalHeistLootEarned)}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* 2. COMPUTER MONITOR PANEL: ALL OWNED PROPERTIES */}
          <div className="mt-5 overflow-hidden rounded-xl border-2 border-stone-700/90 bg-[#0D1117] shadow-inner">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 bg-[#161B23] px-4 py-2.5">
              <div className="flex items-center gap-2 text-amber-300">
                <Laptop className="h-4 w-4" />
                <span className="font-display text-sm font-bold tracking-wider text-stone-100">
                  ORDENADOR DEL ESTUDIO · REGISTRO TOTAL DE PROPIEDADES
                </span>
              </div>
              <span className="font-mono-tabular text-[11px] font-semibold text-emerald-400">
                {saveData.townDeedOwned
                  ? 'ESCRITURA TOTAL ACTIVA'
                  : saveData.townConcessionOwned
                    ? 'CONCESIÓN TURÍSTICA'
                    : 'PATRIMONIO PERSONAL'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-stone-800 bg-black/45 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>Calle Mayor ({ownedBizList.length}/{TOWN_BUSINESSES.length})</span>
                </div>
                {ownedBizList.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-stone-200">
                    {ownedBizList.map((b) => (
                      <li key={b.id} className="flex items-center justify-between gap-1.5">
                        <span className="truncate">{b.name}</span>
                        <span className="text-[10px] font-bold text-emerald-400">100%</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-stone-500">Sin locales propios</p>
                )}
              </div>

              <div className="rounded-lg border border-stone-800 bg-black/45 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Socios ({activePartnerList.length}/{partnerSpecs.length})</span>
                </div>
                {activePartnerList.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-stone-200">
                    {activePartnerList.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-1.5">
                        <span className="truncate">{p.name}</span>
                        <span className="font-mono-tabular text-[10px] font-bold text-amber-300">
                          {resolvedShares[p.id]}%
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-stone-500">Sin participaciones</p>
                )}
              </div>

              <div className="rounded-lg border border-stone-800 bg-black/45 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  <Home className="h-3.5 w-3.5" />
                  <span>Inmobiliaria ({ownedRealEstateList.length}/{REAL_ESTATE_PROPERTIES.length})</span>
                </div>
                {ownedRealEstateList.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-stone-200">
                    {ownedRealEstateList.map((prop) => {
                      const st = saveData.propertyStates[prop.id];
                      const lbl =
                        st === 'renting' ? 'Alquiler' : st === 'sold' ? 'Vendida' : 'Propia';
                      return (
                        <li key={prop.id} className="flex items-center justify-between gap-1.5">
                          <span className="truncate">{prop.name}</span>
                          <span className="text-[10px] font-semibold text-emerald-300">{lbl}</span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-2 text-stone-500">Sin propiedades</p>
                )}
              </div>

              <div className="rounded-lg border border-stone-800 bg-black/45 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-300">
                  <Anchor className="h-3.5 w-3.5" />
                  <span>Hogar & Flota ({ownedUpgradesList.length + ownedBoatsList.length})</span>
                </div>
                {ownedUpgradesList.length + ownedBoatsList.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-stone-200">
                    {ownedUpgradesList.map((u) => (
                      <li key={u.id} className="truncate">
                        • {u.name}
                      </li>
                    ))}
                    {ownedBoatsList.map((b) => (
                      <li key={b.id} className="truncate text-sky-300">
                        ⚓ {b.name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-stone-500">Sin extras aún</p>
                )}
              </div>
            </div>
          </div>

          {/* 3. ALL 6 ACHIEVEMENTS & MEDALS */}
          <div className="mt-5 rounded-xl border border-amber-500/35 bg-black/35 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" />
                <h2 className="font-display text-lg font-bold tracking-wide text-stone-100">
                  LOGROS Y MEDALLAS DE LA TEMPORADA 1
                </h2>
              </div>
              <span className="font-mono-tabular rounded-md bg-amber-400 px-2 py-0.5 text-xs font-extrabold text-stone-950">
                {unlockedTotal} / {medals.length}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {medals.map((medal) => {
                const Icon = medal.icon;
                return (
                  <div
                    key={medal.id}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 ${
                      medal.unlocked
                        ? 'border-amber-400/65 bg-gradient-to-br from-amber-500/15 via-[#1C1A15] to-stone-900/90'
                        : 'border-stone-800 bg-black/45 opacity-65'
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        medal.unlocked
                          ? 'border-amber-300 bg-amber-400/20 text-amber-300'
                          : 'border-stone-700 bg-stone-900 text-stone-500'
                      }`}
                    >
                      {medal.unlocked ? <Icon className="h-4 w-4" /> : <Lock className="h-3.5 w-3.5" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`font-display text-sm font-bold leading-tight ${
                          medal.unlocked ? 'text-amber-200' : 'text-stone-400'
                        }`}
                      >
                        {medal.title}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-stone-300">
                        {medal.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                setSelectedLevelIdx(LEVELS.length - 1);
                setHomeNextLevelIdx(LEVELS.length - 1);
                setPaused(false);
                setScreen('HOME_LIFE');
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-stone-950 hover:bg-emerald-400"
            >
              <Home className="h-4 w-4" />
              <span>Seguir en Casa y el Pueblo</span>
            </button>
            <button
              type="button"
              onClick={() => setScreen('TITLE')}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-stone-950 hover:bg-amber-400"
            >
              <span>Volver al Menú Principal</span>
            </button>
            <button
              type="button"
              onClick={() => setScreen('BRIEFING')}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-stone-700 bg-stone-900 px-4 py-3 text-sm font-semibold text-stone-200 hover:bg-stone-800"
            >
              <span>Repetir Cualquier Nivel</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // BRIEFING MENU: "PLANIFICAR GOLPE"
  // =========================================================================
  if (screen === 'BRIEFING') {
    const levelRec = saveData.levels[selectedLevel.id];

    return (
      <div className="min-h-screen bg-[#111315] text-[#F1EFEA]">
        {/* Top Bar */}
        <header className="border-b border-stone-800 bg-[#15181C] px-4 py-4 sm:px-6">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setScreen('TITLE')}
              className="font-display flex items-center gap-2 text-lg font-bold tracking-wide text-stone-100 hover:text-amber-400 whitespace-nowrap shrink-0 sm:text-xl transition-colors"
            >
              <ArrowLeft className="h-4 w-4 text-stone-400" />
              <span>REBOBINA EL ROBO</span>
            </button>

            <nav className="hidden max-w-[60%] items-center gap-3 overflow-x-auto pb-1 text-xs text-stone-400 md:flex">
              {LEVELS.map((lvl, idx) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setSelectedLevelIdx(idx)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 transition-colors ${
                    selectedLevelIdx === idx
                      ? 'bg-amber-500/20 font-semibold text-amber-300 ring-1 ring-amber-400/50'
                      : 'hover:bg-stone-800 hover:text-stone-200'
                  }`}
                >
                  {lvl.index}. {lvl.name}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="font-mono-tabular flex items-center gap-1 text-xs font-semibold text-amber-400 whitespace-nowrap shrink-0 sm:text-sm">
                <DollarSign className="h-4 w-4" />
                <span>{formatCash(saveData.totalCash)}</span>
              </div>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800/70 text-stone-300 hover:bg-stone-700"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </header>

        {/* Main Briefing Workspace */}
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          {/* Mobile Level Switcher */}
          <div className="mb-5 flex gap-2 overflow-x-auto pb-1 md:hidden">
            {LEVELS.map((lvl, idx) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => setSelectedLevelIdx(idx)}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  selectedLevelIdx === idx
                    ? 'bg-amber-600 text-stone-950'
                    : 'border border-stone-800 bg-stone-900 text-stone-300'
                }`}
              >
                {lvl.index}. {lvl.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left Column: Blueprint Overview */}
            <div className="lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h1 className="font-display text-3xl font-bold tracking-wide text-stone-100 sm:text-4xl">
                    PLANIFICAR GOLPE · {selectedLevel.name}
                  </h1>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-400">
                    <span>{selectedLevel.subtitle}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedLevel.location}</span>
                    <span aria-hidden="true">·</span>
                    <span>Dificultad {selectedLevel.difficulty}</span>
                    {levelRec?.completed && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-emerald-400">
                          Completado ({formatCash(levelRec.bestCash)})
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <BlueprintPreview level={selectedLevel} />

              {/* How the 75s + 5s Time-Rewind Works */}
              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-stone-800 pt-5 sm:grid-cols-3">
                <div>
                  <h3 className="font-display text-sm font-bold tracking-wider text-amber-400">
                    01. TIEMPO DE {selectedLevel.durationSec ?? 75} SEGUNDOS
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-400">
                    Tienes {selectedLevel.durationSec ?? 75} segundos en este golpe para recoger tarjetas, desactivar seguridad, abrir la bóveda y escapar.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold tracking-wider text-amber-400">
                    02. RETROCEDER 5 SEGUNDOS
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-400">
                    Si te detecta un guardia o una cámara, usa una de tus 3 cargas de rebobinado para volver exactamente 5 segundos atrás.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold tracking-wider text-amber-400">
                    03. INVESTIGACIÓN Y HUIDA
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-400">
                    Examina archivadores, cuadros, ordenadores y cajas de fusibles para deducir los 4 dígitos de la bóveda y esquiva las cámaras rojas.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Tactical Orders & Launch */}
            <div className="flex flex-col justify-between rounded-xl border border-stone-800 bg-[#171A1E] p-6 lg:col-span-5">
              <div>
                <div className="flex items-baseline justify-between border-b border-stone-800 pb-4">
                  <div>
                    <span className="text-xs text-stone-400">Recompensa Base</span>
                    <div className="font-mono-tabular text-2xl font-bold text-amber-400">
                      {formatCash(selectedLevel.baseReward)}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-stone-400">Cargas Temporales</span>
                    <div className="font-mono-tabular text-lg font-semibold text-stone-200">
                      3 Rebobinados (-5s)
                    </div>
                  </div>
                </div>

                <h2 className="font-display mt-5 text-lg font-bold tracking-wide text-stone-100">
                  PLAN DE OPERACIÓN RECOMENDADO
                </h2>
                <ol className="mt-3 space-y-3 text-sm leading-relaxed text-stone-300">
                  {selectedLevel.briefingNotes.map((note, idx) => (
                    <li key={idx} className="flex gap-3">
                      <span className="font-mono-tabular mt-0.5 text-xs font-bold text-amber-400">
                        0{idx + 1}.
                      </span>
                      <span>{note}</span>
                    </li>
                  ))}
                </ol>

                <div className="mt-6 border-t border-stone-800 pt-4">
                  <h3 className="font-display text-sm font-bold tracking-wide text-stone-200">
                    CONTROLES DE CAMPO
                  </h3>
                  <div className="mt-2 grid grid-cols-2 gap-y-1.5 text-xs text-stone-400">
                    <span>Moverse: WASD / Joystick</span>
                    <span>Correr (Ruido): Shift / CORRER</span>
                    <span>Interactuar: E / ACCIÓN</span>
                    <span>Retroceder 5s: R / Rebobinar</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (selectedLevel.index >= 7) {
                    setPendingNextLevelIdx(selectedLevelIdx);
                  } else {
                    startHeist(selectedLevelIdx);
                  }
                }}
                className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg bg-amber-600 px-6 py-3.5 text-sm font-bold tracking-wide text-stone-950 transition-colors hover:bg-amber-500 whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>INICIAR ATRACO</span>
              </button>
            </div>
          </div>
        </main>
        {pendingNextLevelIdx !== null && LEVELS[pendingNextLevelIdx] && (
          <NextHeistDownloadModal
            nextLevel={LEVELS[pendingNextLevelIdx]}
            onEnterNextLevel={() => {
              const targetIdx = pendingNextLevelIdx;
              setPendingNextLevelIdx(null);
              setSelectedLevelIdx(targetIdx);
              startHeist(targetIdx);
            }}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // INTERLUDE: "VIDA COTIDIANA: TU CASA" (After every 2 completed heists)
  // =========================================================================
  if (screen === 'HOME_LIFE') {
    const isSeasonFinale = selectedLevel.index >= LEVELS.length;
    const targetNextIdx =
      !isSeasonFinale &&
      homeNextLevelIdx !== null &&
      homeNextLevelIdx > selectedLevelIdx &&
      LEVELS[homeNextLevelIdx]
        ? homeNextLevelIdx
        : Math.min(LEVELS.length - 1, selectedLevelIdx + 1);
    const completedHeistsCount = LEVELS.filter((lvl) => saveData.levels[lvl.id]?.completed).length;
    const totalHeistLootEarned = LEVELS.reduce(
      (sum, lvl) => sum + (saveData.levels[lvl.id]?.bestCash || 0),
      0
    );

    return (
      <>
        <HomeLifeView
          completedHeist={selectedLevel}
          nextHeist={LEVELS[targetNextIdx]}
          isSeasonFinale={isSeasonFinale}
          totalCash={saveData.totalCash}
          cleanCash={saveData.cleanCash}
          bankDeposit={saveData.bankDeposit}
          ownedBusinesses={saveData.ownedBusinesses}
          ownedOutfits={saveData.ownedOutfits}
          equippedOutfit={saveData.equippedOutfit}
          ownedHomeUpgrades={saveData.ownedHomeUpgrades}
          supermarketItems={saveData.supermarketItems}
          ownedHotelSuites={saveData.ownedHotelSuites}
          hotelShareOwned={saveData.hotelShareOwned}
          businessShares={saveData.businessShares}
          ownedBoats={saveData.ownedBoats}
          equippedBoat={saveData.equippedBoat}
          ownedMarineGear={saveData.ownedMarineGear}
          propertyStates={saveData.propertyStates}
          townConcessionOwned={saveData.townConcessionOwned}
          townDeedOwned={saveData.townDeedOwned}
          completedHeistsCount={completedHeistsCount}
          totalHeistsCount={LEVELS.length}
          totalHeistLootEarned={totalHeistLootEarned}
          divedWithDolphins={saveData.divedWithDolphins}
          levelRecords={saveData.levels}
          muted={muted}
          initialCheckpoint={resumeHomeCheckpoint}
          paused={paused}
          onToggleMute={toggleMute}
          onPauseRequest={() => setPaused(true)}
          onResumeFromPause={() => setPaused(false)}
          onExitToTitle={() => {
            setPaused(false);
            setAutosaveSummary(loadAutosave());
            setScreen('TITLE');
          }}
          onCheckpoint={(cp) => saveHomeAutosave(cp, false)}
          onBuyBusiness={(bizId, price) => {
            updateSaveData((prev) => {
              if (prev.totalCash < price || prev.ownedBusinesses.includes(bizId)) return prev;
              return {
                ...prev,
                totalCash: prev.totalCash - price,
                ownedBusinesses: [...prev.ownedBusinesses, bizId],
              };
            });
          }}
          onLaunderCash={(batch, bonus) => {
            updateSaveData((prev) => {
              if (prev.totalCash < batch) return prev;
              return {
                ...prev,
                totalCash: prev.totalCash - batch,
                cleanCash: prev.cleanCash + batch + bonus,
              };
            });
          }}
          onDepositToBank={(amount) => {
            updateSaveData((prev) => {
              const actual = Math.min(amount, prev.cleanCash);
              if (actual <= 0) return prev;
              return {
                ...prev,
                cleanCash: prev.cleanCash - actual,
                bankDeposit: prev.bankDeposit + actual,
              };
            });
          }}
          onBusinessSale={(amount, _bizName, toBank) => {
            updateSaveData((prev) =>
              toBank
                ? { ...prev, bankDeposit: prev.bankDeposit + amount }
                : { ...prev, cleanCash: prev.cleanCash + amount }
            );
          }}
          onBuyPartnerShare={(bizId: InvestBizId, targetShare: 25 | 50 | 100, cost: number) => {
            updateSaveData((prev) => {
              const current = prev.businessShares[bizId] || 0;
              if (current >= targetShare) return prev;
              const spent = spendCleanFunds(prev, cost);
              if (!spent) return prev;
              const nextShares: BusinessShares = {
                ...prev.businessShares,
                [bizId]: targetShare,
              };
              return {
                ...prev,
                ...spent,
                hotelShareOwned: nextShares.hotel > 0 || prev.hotelShareOwned,
                businessShares: nextShares,
              };
            });
          }}
          onPartnerDividend={(amount) => {
            updateSaveData((prev) => ({
              ...prev,
              bankDeposit: prev.bankDeposit + amount,
            }));
          }}
          onBuyOutfit={(outfitId, price) => {
            updateSaveData((prev) => {
              if (prev.ownedOutfits.includes(outfitId)) return prev;
              const spent = spendCleanFunds(prev, price);
              if (!spent) return prev;
              return {
                ...prev,
                ...spent,
                ownedOutfits: [...prev.ownedOutfits, outfitId],
                equippedOutfit: outfitId,
              };
            });
          }}
          onEquipOutfit={(outfitId) => {
            updateSaveData((prev) => {
              if (!prev.ownedOutfits.includes(outfitId)) return prev;
              return {
                ...prev,
                equippedOutfit: outfitId,
              };
            });
          }}
          onBuyHomeUpgrade={(upgradeId, price) => {
            updateSaveData((prev) => {
              if (prev.ownedHomeUpgrades.includes(upgradeId)) return prev;
              const spent = spendCleanFunds(prev, price);
              if (!spent) return prev;
              return {
                ...prev,
                ...spent,
                ownedHomeUpgrades: [...prev.ownedHomeUpgrades, upgradeId],
              };
            });
          }}
          onBuySupermarketItem={(itemId, price) => {
            updateSaveData((prev) => {
              const spent = spendCleanFunds(prev, price);
              if (!spent) return prev;
              return {
                ...prev,
                ...spent,
                supermarketItems: {
                  ...prev.supermarketItems,
                  [itemId]: (prev.supermarketItems[itemId] || 0) + 1,
                },
              };
            });
          }}
          onBookHotelSuite={(suiteId, price) => {
            updateSaveData((prev) => {
              if (prev.ownedHotelSuites.includes(suiteId)) return prev;
              const spent = spendCleanFunds(prev, price);
              if (!spent) return prev;
              return {
                ...prev,
                ...spent,
                ownedHotelSuites: [...prev.ownedHotelSuites, suiteId],
              };
            });
          }}
          onBuyHotelShare={(price) => {
            updateSaveData((prev) => {
              if (prev.hotelShareOwned) return prev;
              const spent = spendCleanFunds(prev, price);
              if (!spent) return prev;
              return {
                ...prev,
                ...spent,
                hotelShareOwned: true,
              };
            });
          }}
          onBuyBoat={(boatId, price) => {
            updateSaveData((prev) => {
              if (prev.ownedBoats.includes(boatId)) return prev;
              const spent = spendCleanFunds(prev, price);
              if (!spent) return prev;
              return {
                ...prev,
                ...spent,
                ownedBoats: [...prev.ownedBoats, boatId],
                equippedBoat: boatId,
              };
            });
          }}
          onEquipBoat={(boatId) => {
            updateSaveData((prev) => {
              if (!prev.ownedBoats.includes(boatId)) return prev;
              return {
                ...prev,
                equippedBoat: boatId,
              };
            });
          }}
          onBuyMarineGear={(gearId, price) => {
            updateSaveData((prev) => {
              if (prev.ownedMarineGear.includes(gearId)) return prev;
              const spent = spendCleanFunds(prev, price);
              if (!spent) return prev;
              return {
                ...prev,
                ...spent,
                ownedMarineGear: [...prev.ownedMarineGear, gearId],
              };
            });
          }}
          onBuyProperty={(propId: RealEstateId, price: number) => {
            updateSaveData((prev) => {
              const cur = prev.propertyStates[propId] ?? 'available';
              if (cur !== 'available') return prev;
              const spent = spendCleanFunds(prev, price);
              if (!spent) return prev;
              return {
                ...prev,
                ...spent,
                propertyStates: {
                  ...prev.propertyStates,
                  [propId]: 'owned',
                },
              };
            });
          }}
          onSetPropertyRent={(propId: RealEstateId) => {
            updateSaveData((prev) => {
              const cur = prev.propertyStates[propId];
              if (cur !== 'owned') return prev;
              return {
                ...prev,
                propertyStates: {
                  ...prev.propertyStates,
                  [propId]: 'renting',
                },
              };
            });
          }}
          onSellProperty={(propId: RealEstateId, payout: number) => {
            updateSaveData((prev) => {
              const cur = prev.propertyStates[propId];
              if (cur !== 'owned' && cur !== 'renting') return prev;
              return {
                ...prev,
                bankDeposit: prev.bankDeposit + payout,
                propertyStates: {
                  ...prev.propertyStates,
                  [propId]: 'sold',
                },
              };
            });
          }}
          onBuyTownConcession={(price: number) => {
            updateSaveData((prev) => {
              if (prev.townConcessionOwned) return prev;
              const spent = spendCleanFunds(prev, price);
              if (!spent) return prev;
              return {
                ...prev,
                ...spent,
                townConcessionOwned: true,
              };
            });
          }}
          onBuyTownDeed={(price: number) => {
            updateSaveData((prev) => {
              if (prev.townDeedOwned) return prev;
              const spent = spendCleanFunds(prev, price);
              if (!spent) return prev;
              const nextProperties: PropertyStates = {
                prop_beach_apt:
                  prev.propertyStates.prop_beach_apt === 'sold' ? 'sold' : 'renting',
                prop_center_duplex:
                  prev.propertyStates.prop_center_duplex === 'sold' ? 'sold' : 'renting',
                prop_garden_chalet:
                  prev.propertyStates.prop_garden_chalet === 'sold' ? 'sold' : 'renting',
                prop_luxury_villa:
                  prev.propertyStates.prop_luxury_villa === 'sold' ? 'sold' : 'renting',
              };
              return {
                ...prev,
                ...spent,
                townDeedOwned: true,
                townConcessionOwned: true,
                hotelShareOwned: true,
                ownedBusinesses: ['biz_cafe', 'biz_taller', 'biz_lavadero'],
                businessShares: {
                  hotel: 100,
                  marina: 100,
                  supermarket: 100,
                  casino: 100,
                },
                propertyStates: nextProperties,
              };
            });
          }}
          onDiveWithDolphins={() => {
            updateSaveData((prev) =>
              prev.divedWithDolphins ? prev : { ...prev, divedWithDolphins: true }
            );
          }}
          onCasinoBet={(amount) => {
            updateSaveData((prev) => {
              const spent = spendCleanFunds(prev, amount);
              if (!spent) return prev;
              return {
                ...prev,
                ...spent,
              };
            });
          }}
          onCasinoPayout={(amount) => {
            updateSaveData((prev) => ({
              ...prev,
              bankDeposit: prev.bankDeposit + amount,
            }));
          }}
          onContinueNextHeist={() => {
            setPaused(false);
            if (isSeasonFinale) {
              clearAutosaveFromStorage();
              setAutosaveSummary(null);
              heistAudio.playVictoryFanfare();
              setScreen('SEASON_FINALE');
            } else {
              setPendingNextLevelIdx(targetNextIdx);
            }
          }}
        />
        {!isSeasonFinale && pendingNextLevelIdx !== null && LEVELS[pendingNextLevelIdx] && (
          <NextHeistDownloadModal
            nextLevel={LEVELS[pendingNextLevelIdx]}
            onEnterNextLevel={() => {
              const targetIdx = pendingNextLevelIdx;
              setPendingNextLevelIdx(null);
              setHomeNextLevelIdx(null);
              setSelectedLevelIdx(targetIdx);
              startHeist(targetIdx);
            }}
          />
        )}
      </>
    );
  }

  // =========================================================================
  // ACTIVE GAMEPLAY + MODALS
  // =========================================================================
  const timerUrgent = hud.timeRemaining <= 10;
  const timerWarn = hud.timeRemaining <= 20 && hud.timeRemaining > 10;

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#111315] text-[#F1EFEA]">
      {/* Ultra-compact Responsive Top HUD with safe mobile top clearance */}
      <header className="z-20 flex w-full items-center justify-between gap-1.5 border-b border-stone-800 bg-[#15181C]/95 px-2.5 pt-[max(14px,env(safe-area-inset-top))] pb-2 sm:px-4 sm:py-2.5">
        {/* Left: Planos + Level Name (desktop) */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              heistAudio.stopAlarm();
              if (screen === 'PLAYING') {
                flushHeistAutosave('PLAYING', true);
              }
              setPaused(false);
              setScreen('BRIEFING');
            }}
            className="flex items-center gap-1 rounded-md border border-stone-700 bg-stone-800/80 px-1.5 py-1 text-[11px] font-semibold text-stone-200 hover:bg-stone-700 whitespace-nowrap shrink-0 sm:px-2.5 sm:text-xs"
          >
            <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span>Planos</span>
          </button>
          <span className="font-display hidden truncate text-base font-bold tracking-wide text-stone-100 md:inline">
            {selectedLevel.name}
          </span>
        </div>

        {/* Center: Timer + Rewind Charges + Alert % */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3.5">
          <div
            className={`font-mono-tabular flex items-center gap-1 text-xs font-bold whitespace-nowrap sm:text-lg ${
              timerUrgent ? 'text-red-400' : timerWarn ? 'text-amber-400' : 'text-stone-100'
            }`}
          >
            <Clock className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" />
            <span>{hud.timeRemaining.toFixed(1)}s</span>
          </div>

          <span className="font-mono-tabular rounded bg-stone-800/90 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 whitespace-nowrap shrink-0 sm:px-2 sm:text-xs">
            {hud.rewindsLeft}/{hud.maxRewinds}
          </span>

          {hud.guardAlertLevel > 0.08 && (
            <span className="font-mono-tabular flex items-center gap-0.5 text-[10px] font-bold text-red-400 whitespace-nowrap shrink-0 sm:text-xs">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              {Math.round(hud.guardAlertLevel * 100)}%
            </span>
          )}
        </div>

        {/* Right: Rebobinar (-5s) + Pause + Restart + Mute */}
        <div className="flex items-center gap-1 shrink-0 sm:gap-2">
          <button
            type="button"
            onClick={handleRewindFiveSeconds}
            disabled={!hud.canRewind}
            title="Retroceder 5 segundos (R)"
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors sm:px-3 sm:py-1.5 sm:text-xs ${
              hud.canRewind
                ? 'bg-amber-600 text-stone-950 hover:bg-amber-500'
                : 'cursor-not-allowed border border-stone-800 bg-stone-900 text-stone-500'
            }`}
          >
            <Rewind className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span className="sm:hidden">Rebobinar</span>
            <span className="hidden sm:inline">REBOBINAR -5s (R)</span>
          </button>

          {screen === 'PLAYING' && (
            <button
              type="button"
              onClick={() => {
                flushHeistAutosave('PLAYING', true);
                heistAudio.stopAlarm();
                setPaused(true);
              }}
              title="Pausar partida (Esc)"
              aria-label="Pausar partida"
              className="flex items-center justify-center rounded-md border border-stone-700 bg-stone-800/80 p-1 text-stone-200 hover:bg-stone-700 shrink-0 sm:p-1.5"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleRestartFull}
            title="Reiniciar golpe completo"
            aria-label="Reiniciar golpe completo"
            className="flex items-center justify-center rounded-md border border-stone-700 bg-stone-800/80 p-1 text-stone-200 hover:bg-stone-700 shrink-0 sm:p-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="flex items-center justify-center rounded-md border border-stone-700 bg-stone-800/80 p-1 text-stone-200 hover:bg-stone-700 shrink-0 sm:p-1.5"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Secondary Objective Strip */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-stone-800/80 bg-[#121417] px-3 py-1 text-[11px] text-stone-400 sm:px-4 sm:py-1.5 sm:text-xs">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="font-semibold text-stone-200">
            Objetivo:{' '}
            {hud.carryingLoot
              ? `Lleva ${hud.lootName} ${
                  selectedLevel.props.find((p) => p.type === 'van')?.label === 'LANCHA'
                    ? 'a la lancha'
                    : selectedLevel.props.find((p) => p.type === 'van')?.label === 'HELICÓPTERO'
                      ? 'al helicóptero'
                      : 'al furgón'
                }`
              : `Extraer ${hud.lootName}`}
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-200/90">
            Guía: <strong className="font-semibold text-amber-300">{hud.nextTargetLabel}</strong>
          </span>
          {hud.totalClues > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-amber-300">
                Claves {hud.cluesDiscovered.length}/{hud.totalClues}
                {hud.cluesDiscovered.length > 0 &&
                  ` (${hud.cluesDiscovered.map((c) => c.shortHint).join(' / ')})`}
              </span>
            </>
          )}
          {hud.keycardsHeld.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-amber-300">Tarjeta de acceso</span>
            </>
          )}
        </div>

        <span className="hidden text-stone-400 md:inline">
          Rebobinados disponibles: <strong className="font-mono-tabular text-amber-400">{hud.rewindsLeft}</strong> (-5s por uso)
        </span>
      </div>

      {/* Main Canvas Viewport */}
      <div className="relative flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Rewind Analog & Post-Rewind Immunity Indicator */}
        {hud.rewindingVisual ? (
          <div className="pointer-events-none fixed inset-x-0 top-24 z-30 flex justify-center">
            <div className="font-display rounded-md border border-amber-500/40 bg-stone-950/90 px-4 py-1.5 text-sm font-bold tracking-widest text-amber-300">
              RETROCEDIENDO 5 SEGUNDOS...
            </div>
          </div>
        ) : (
          screen === 'PLAYING' &&
          !hud.escaping &&
          hud.stealthImmunityTimer > 0 && (
            <div className="pointer-events-none fixed inset-x-0 top-24 z-30 flex justify-center">
              <div className="font-display rounded-md border border-sky-400/50 bg-stone-950/90 px-4 py-1.5 text-xs font-bold tracking-widest text-sky-300 sm:text-sm">
                INMUNE TRAS REBOBINAR · {hud.stealthImmunityTimer.toFixed(1)}s (ESCÓNDETE)
              </div>
            </div>
          )
        )}

        {/* Contextual Desktop Prompt */}
        {screen === 'PLAYING' && !hud.escaping && !hasBlockingModal && hud.nearestPrompt && (
          <div className="pointer-events-none fixed inset-x-0 top-24 z-20 hidden justify-center md:flex">
            <div
              className={`rounded-lg border px-4 py-2 text-xs font-semibold shadow-lg ${
                hud.nearestPrompt.blockedReason
                  ? 'border-red-500/50 bg-red-950/90 text-red-200'
                  : 'border-amber-500/50 bg-stone-900/95 text-amber-200'
              }`}
            >
              {hud.nearestPrompt.blockedReason || `[E] ${hud.nearestPrompt.label}`}
            </div>
          </div>
        )}

        {/* Getaway Escape Banner */}
        {screen === 'PLAYING' && hud.escaping && (
          <div className="pointer-events-none fixed inset-x-0 top-24 z-30 flex justify-center">
            <div className="font-display rounded-md border border-emerald-500/40 bg-stone-950/90 px-4 py-1.5 text-sm font-bold tracking-widest text-emerald-300">
              {selectedLevel.props.find((p) => p.type === 'van')?.label === 'LANCHA'
                ? 'ESCAPANDO EN LA LANCHA FURTIVA...'
                : selectedLevel.props.find((p) => p.type === 'van')?.label === 'HELICÓPTERO'
                  ? 'DESPEGANDO EN HELICÓPTERO...'
                  : 'ESCAPANDO EN EL FURGÓN...'}
            </div>
          </div>
        )}

        {/* Mobile + Touch Virtual Controls */}
        {screen === 'PLAYING' && !hud.escaping && !hasBlockingModal && (
          <VirtualControls
            key={attemptNonce}
            onMoveVector={handleTouchMove}
            onSprintChange={handleTouchSprint}
            onInteractChange={handleTouchInteract}
            promptLabel={hud.nearestPrompt?.label || null}
            blockedReason={hud.nearestPrompt?.blockedReason}
          />
        )}
      </div>

      {/* ESCAPE ROOM CLUE / PUZZLE MODAL */}
      {screen === 'PLAYING' && hud.activeClueModal && (
        <ClueModal
          clue={hud.activeClueModal}
          discoveredCount={hud.cluesDiscovered.length}
          totalClues={hud.totalClues}
          onWireSolved={(clueId) => {
            const eng = getEngine();
            eng.completeWireClue(clueId);
            setHud(eng.getHudSnapshot());
            flushHeistAutosave('PLAYING', false);
          }}
          onClose={() => {
            const eng = getEngine();
            eng.closeClueModal();
            clearAllInputs();
            setHud(eng.getHudSnapshot());
            flushHeistAutosave('PLAYING', false);
          }}
        />
      )}

      {/* ESCAPE ROOM KEYPAD MODAL */}
      {screen === 'PLAYING' && hud.activeKeypad && (
        <KeypadModal
          keypad={hud.activeKeypad}
          clues={hud.cluesDiscovered}
          onSubmit={(code) => {
            const eng = getEngine();
            const ok = eng.submitKeypadCode(code);
            if (ok) {
              clearAllInputs();
              flushHeistAutosave('PLAYING', false);
            }
            setHud(eng.getHudSnapshot());
            return ok;
          }}
          onClose={() => {
            const eng = getEngine();
            eng.closeKeypad();
            clearAllInputs();
            setHud(eng.getHudSnapshot());
          }}
        />
      )}

      {/* PAUSED OVERLAY (Auto-pause on minimize / tab switch / exit & reload) */}
      {screen === 'PLAYING' && paused && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-amber-500/40 bg-[#171A1E] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-600/20 text-amber-400">
              <Pause className="h-6 w-6" />
            </div>
            <h2 className="font-display mt-3 text-2xl font-bold tracking-wide text-stone-100">
              PARTIDA PAUSADA
            </h2>
            <p className="mt-1 text-xs text-stone-400">
              {selectedLevel.name} · Quedan{' '}
              <strong className="font-mono-tabular text-amber-300">
                {hud.timeRemaining.toFixed(1)}s
              </strong>
              {hud.totalClues > 0
                ? ` · Claves ${hud.cluesDiscovered.length}/${hud.totalClues}`
                : ''}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-stone-400">
              Progreso guardado automáticamente en tu navegador.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  heistAudio.unlock();
                  clearAllInputs();
                  setPaused(false);
                }}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-3 text-sm font-bold tracking-wide text-stone-950 hover:bg-amber-500"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>CONTINUAR PARTIDA</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  flushHeistAutosave('PLAYING', true);
                  heistAudio.stopAlarm();
                  setPaused(false);
                  setScreen('TITLE');
                }}
                className="flex min-h-[44px] items-center justify-center rounded-xl border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-semibold text-stone-200 hover:bg-stone-700"
              >
                Guardar y salir al menú
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY MODAL */}
      {screen === 'VICTORY' && victoryBreakdown && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-stone-700 bg-[#171A1E] p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-emerald-400">
              <CheckCircle2 className="h-7 w-7" />
              <h2 className="font-display text-3xl font-bold tracking-wide text-stone-100">
                GOLPE COMPLETADO
              </h2>
            </div>
            <p className="mt-1 text-sm text-stone-400">
              {selectedLevel.name} · Rebobinados usados: {victoryBreakdown.rewindsUsed}
            </p>

            <div className="mt-5 space-y-2.5 border-y border-stone-800 py-4 text-sm">
              <div className="flex justify-between text-stone-300">
                <span>Botín Principal</span>
                <span className="font-mono-tabular font-semibold">{formatCash(victoryBreakdown.base)}</span>
              </div>
              <div className="flex justify-between text-stone-300">
                <span>Bono de Velocidad</span>
                <span className="font-mono-tabular font-semibold text-amber-300">
                  +{formatCash(victoryBreakdown.speedBonus)}
                </span>
              </div>
              <div className="flex justify-between text-stone-300">
                <span>Bono de Sigilo</span>
                <span className="font-mono-tabular font-semibold text-emerald-400">
                  +{formatCash(victoryBreakdown.stealthBonus)}
                </span>
              </div>
              <div className="flex justify-between border-t border-stone-800 pt-2.5 text-base font-bold text-stone-100">
                <span>Total $ Botín</span>
                <span className="font-mono-tabular text-amber-400">{formatCash(victoryBreakdown.total)}</span>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              {selectedLevelIdx < LEVELS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = selectedLevelIdx + 1;
                    // Every 2 completed heists (Nivel 2 & Nivel 4), visit "VIDA COTIDIANA: TU CASA"
                    if (selectedLevel.index % 2 === 0) {
                      heistAudio.stopAlarm();
                      setHomeNextLevelIdx(nextIdx);
                      setPaused(false);
                      const initialHomeCp: HomeCheckpoint = {
                        completedLevelIdx: selectedLevelIdx,
                        nextLevelIdx: nextIdx,
                        mode: selectedLevel.index >= 4 ? 'home_and_town' : 'home_only',
                        player: { x: 265, y: 315, angle: -Math.PI * 0.5 },
                        tvOn: false,
                        studyDoorOpen: false,
                        partnerLineIdx: 0,
                        sonLineIdx: 0,
                        soccerTouches: 0,
                      };
                      saveHomeAutosave(initialHomeCp, true);
                      setScreen('HOME_LIFE');
                    } else {
                      setPendingNextLevelIdx(nextIdx);
                    }
                  }}
                  className="flex-1 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-500 whitespace-nowrap"
                >
                  Siguiente Golpe
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    heistAudio.stopAlarm();
                    setHomeNextLevelIdx(selectedLevelIdx);
                    setPaused(false);
                    const initialHomeCp: HomeCheckpoint = {
                      completedLevelIdx: selectedLevelIdx,
                      nextLevelIdx: selectedLevelIdx,
                      mode: 'home_and_town',
                      player: { x: 265, y: 315, angle: -Math.PI * 0.5 },
                      tvOn: false,
                      studyDoorOpen: false,
                      partnerLineIdx: 0,
                      sonLineIdx: 0,
                      soccerTouches: 0,
                    };
                    saveHomeAutosave(initialHomeCp, true);
                    setScreen('HOME_LIFE');
                  }}
                  className="flex-1 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-500 whitespace-nowrap"
                >
                  Volver a Casa (Final)
                </button>
              )}
              <button
                type="button"
                onClick={handleRestartFull}
                className="flex-1 rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-sm font-semibold text-stone-200 hover:bg-stone-700 whitespace-nowrap"
              >
                Repetir Nivel
              </button>
              <button
                type="button"
                onClick={() => setScreen('BRIEFING')}
                className="rounded-lg border border-stone-700 bg-stone-900 px-4 py-2.5 text-sm font-semibold text-stone-300 hover:bg-stone-800 whitespace-nowrap"
              >
                Planos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FAILURE MODAL */}
      {screen === 'FAILED' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-red-900/60 bg-[#171A1E] p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-red-400">
              <ShieldAlert className="h-7 w-7" />
              <h2 className="font-display text-3xl font-bold tracking-wide text-stone-100">
                {hud.alarmTriggered ? '¡ALARMA ACTIVADA!' : 'TIEMPO AGOTADO'}
              </h2>
            </div>
            <p className="mt-2 text-sm text-stone-300">
              {hud.alarmTriggered
                ? hud.alarmReason
                : `Se agotaron los ${Math.round(hud.loopDuration)} segundos para completar el golpe y escapar.`}
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              {hud.canRewind && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRewindFiveSeconds();
                  }}
                  className="flex items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-3 text-sm font-bold text-stone-950 hover:bg-amber-500"
                >
                  <Rewind className="h-4 w-4" />
                  <span>
                    {hud.timeOutFailed && !hud.alarmTriggered
                      ? `Rebobinar -5s y +25s Extra (${hud.rewindsLeft} disp.)`
                      : `Rebobinar 5 Segundos (${hud.rewindsLeft} disp.)`}
                  </span>
                </button>
              )}

              {!hud.canRewind && !hud.bonusRewindUsed && (
                <button
                  type="button"
                  onClick={() => {
                    heistAudio.stopAlarm();
                    setShowAdModal(true);
                  }}
                  className="flex items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 py-3 text-sm font-bold text-stone-950 shadow-md hover:bg-orange-400 transition-colors"
                >
                  <Tv className="h-4 w-4" />
                  <span>
                    {hud.timeOutFailed && !hud.alarmTriggered
                      ? 'VER ANUNCIO: +2 REBOBINADOS Y +25s'
                      : 'VER ANUNCIO: +2 REBOBINADOS EXTRA'}
                  </span>
                </button>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={handleRestartFull}
                  className="flex-1 rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-sm font-semibold text-stone-200 hover:bg-stone-700"
                >
                  Reintentar Golpe
                </button>
                <button
                  type="button"
                  onClick={() => {
                    heistAudio.stopAlarm();
                    setScreen('BRIEFING');
                  }}
                  className="rounded-lg border border-stone-700 bg-stone-900 px-4 py-2.5 text-sm font-semibold text-stone-300 hover:bg-stone-800"
                >
                  Planos
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3-Second Sponsor Ad Modal (Extra Rewinds) */}
      {showAdModal && (
        <AdModal
          onComplete={() => {
            setShowAdModal(false);
            clearAllInputs();
            const eng = getEngine();
            eng.grantBonusRewind();
            setAttemptNonce((n) => n + 1);
            setHud(eng.getHudSnapshot());
            setScreen('PLAYING');
          }}
        />
      )}

      {/* 4-Second Inter-Level Download & Sponsor Ad Screen */}
      {pendingNextLevelIdx !== null && LEVELS[pendingNextLevelIdx] && (
        <NextHeistDownloadModal
          nextLevel={LEVELS[pendingNextLevelIdx]}
          onEnterNextLevel={() => {
            const targetIdx = pendingNextLevelIdx;
            setPendingNextLevelIdx(null);
            setSelectedLevelIdx(targetIdx);
            startHeist(targetIdx);
          }}
        />
      )}
    </div>
  );
}
