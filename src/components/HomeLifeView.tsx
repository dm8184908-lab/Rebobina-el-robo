import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Anchor,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  Check,
  Crown,
  DollarSign,
  Heart,
  Home,
  Hotel,
  Key,
  Landmark,
  Laptop,
  Lock,
  MessageCircle,
  Palmtree,
  Pause,
  Play,
  Shirt,
  ShoppingBag,
  SkipForward,
  Sofa,
  Sparkles,
  Trophy,
  Tv,
  User,
  Vault,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { heistAudio } from '../audio/heistAudio';
import { FIXED_DT } from '../game/engine';
import {
  HOME_UPGRADES,
  HOTEL_SHARE_SPEC,
  HOTEL_SUITES,
  HomeLifeEngine,
  NAUTICAL_BOATS,
  NAUTICAL_GEAR,
  PARTNER_INVESTMENTS,
  REAL_ESTATE_PROPERTIES,
  SUPERMARKET_ITEMS,
  TOWN_BUSINESSES,
  TOWN_CONCESSION_SPEC,
  TOWN_OUTFITS,
  TOWN_TOTAL_DEED_SPEC,
  getPartnerUpgradeCost,
  type BoatId,
  type BusinessShares,
  type HomeCheckpoint,
  type HomeInteractKind,
  type HomeMode,
  type HomeUpgradeId,
  type HotelSuiteId,
  type InvestBizId,
  type MarineGearId,
  type OutfitId,
  type PropertyStates,
  type RealEstateId,
  type SupermarketItemId,
} from '../game/homeEngine';
import { HomeLifeRenderer } from '../game/homeRenderer';
import { LEVELS } from '../game/levels';
import type { LevelDef, LevelProgressRecord } from '../game/types';
import { TownCasinoModal } from './TownCasinoModal';
import { VirtualControls } from './VirtualControls';

const LEGAL_MEDAL_DATES_KEY = 'rebobina_legal_medal_dates_v1';

interface DialogueExchange {
  npcLine: string;
  protagonistReply: string;
}

interface HomeLifeViewProps {
  completedHeist: LevelDef;
  nextHeist: LevelDef;
  isSeasonFinale?: boolean;
  totalCash: number;
  cleanCash: number;
  bankDeposit: number;
  ownedBusinesses: string[];
  ownedOutfits: string[];
  equippedOutfit: OutfitId;
  ownedHomeUpgrades: string[];
  supermarketItems?: Record<string, number>;
  ownedHotelSuites?: string[];
  hotelShareOwned?: boolean;
  businessShares?: BusinessShares;
  ownedBoats?: string[];
  equippedBoat?: BoatId | null;
  ownedMarineGear?: string[];
  propertyStates?: PropertyStates;
  townConcessionOwned?: boolean;
  townDeedOwned?: boolean;
  completedHeistsCount?: number;
  totalHeistsCount?: number;
  totalHeistLootEarned?: number;
  divedWithDolphins?: boolean;
  levelRecords?: Record<string, LevelProgressRecord>;
  muted: boolean;
  initialCheckpoint?: HomeCheckpoint | null;
  paused?: boolean;
  onToggleMute: () => void;
  onPauseRequest?: () => void;
  onResumeFromPause?: () => void;
  onExitToTitle?: () => void;
  onCheckpoint?: (cp: HomeCheckpoint) => void;
  onBuyBusiness: (bizId: string, price: number) => void;
  onLaunderCash: (batch: number, bonus: number) => void;
  onDepositToBank: (amount: number) => void;
  onBusinessSale?: (amount: number, bizName: string, toBank?: boolean) => void;
  onBuyPartnerShare?: (bizId: InvestBizId, targetShare: 25 | 50 | 100, cost: number) => void;
  onPartnerDividend?: (amount: number) => void;
  onBuyOutfit: (outfitId: OutfitId, price: number) => void;
  onEquipOutfit: (outfitId: OutfitId) => void;
  onBuyHomeUpgrade: (upgradeId: HomeUpgradeId, price: number) => void;
  onBuySupermarketItem?: (itemId: SupermarketItemId, price: number) => void;
  onBookHotelSuite?: (suiteId: HotelSuiteId, price: number) => void;
  onBuyHotelShare?: (price: number) => void;
  onBuyBoat?: (boatId: BoatId, price: number) => void;
  onEquipBoat?: (boatId: BoatId) => void;
  onBuyMarineGear?: (gearId: MarineGearId, price: number) => void;
  onBuyProperty?: (propId: RealEstateId, price: number) => void;
  onSetPropertyRent?: (propId: RealEstateId) => void;
  onSellProperty?: (propId: RealEstateId, payout: number) => void;
  onBuyTownConcession?: (price: number) => void;
  onBuyTownDeed?: (price: number) => void;
  onDiveWithDolphins?: () => void;
  onCasinoBet: (amount: number) => void;
  onCasinoPayout: (amount: number) => void;
  onContinueNextHeist: () => void;
}

export const HomeLifeView: React.FC<HomeLifeViewProps> = ({
  completedHeist,
  nextHeist,
  isSeasonFinale = false,
  totalCash,
  cleanCash,
  bankDeposit,
  ownedBusinesses,
  ownedOutfits,
  equippedOutfit,
  ownedHomeUpgrades,
  supermarketItems = {},
  ownedHotelSuites = [],
  hotelShareOwned = false,
  businessShares,
  ownedBoats = [],
  equippedBoat = null,
  ownedMarineGear = [],
  propertyStates,
  townConcessionOwned = false,
  townDeedOwned = false,
  completedHeistsCount = 0,
  totalHeistsCount = 10,
  totalHeistLootEarned = 0,
  divedWithDolphins = false,
  levelRecords = {},
  muted,
  initialCheckpoint = null,
  paused = false,
  onToggleMute,
  onPauseRequest,
  onResumeFromPause,
  onExitToTitle,
  onCheckpoint,
  onBuyBusiness,
  onLaunderCash,
  onDepositToBank,
  onBusinessSale,
  onBuyPartnerShare,
  onPartnerDividend,
  onBuyOutfit,
  onEquipOutfit,
  onBuyHomeUpgrade,
  onBuySupermarketItem,
  onBookHotelSuite,
  onBuyHotelShare,
  onBuyBoat,
  onEquipBoat,
  onBuyMarineGear,
  onBuyProperty,
  onSetPropertyRent,
  onSellProperty,
  onBuyTownConcession,
  onBuyTownDeed,
  onDiveWithDolphins,
  onCasinoBet,
  onCasinoPayout,
  onContinueNextHeist,
}) => {
  const mode: HomeMode = completedHeist.index >= 4 ? 'home_and_town' : 'home_only';
  const resolvedShares: BusinessShares = {
    hotel: townDeedOwned ? 100 : (businessShares?.hotel ?? (hotelShareOwned ? 25 : 0)),
    marina: townDeedOwned ? 100 : (businessShares?.marina ?? 0),
    supermarket: townDeedOwned ? 100 : (businessShares?.supermarket ?? 0),
    casino: townDeedOwned ? 100 : (businessShares?.casino ?? 0),
  };
  const resolvedPropertyStates: PropertyStates = {
    prop_beach_apt: propertyStates?.prop_beach_apt ?? 'available',
    prop_center_duplex: propertyStates?.prop_center_duplex ?? 'available',
    prop_garden_chalet: propertyStates?.prop_garden_chalet ?? 'available',
    prop_luxury_villa: propertyStates?.prop_luxury_villa ?? 'available',
  };

  const engineRef = useRef<HomeLifeEngine | null>(null);
  const rendererRef = useRef<HomeLifeRenderer | null>(null);

  if (!engineRef.current) engineRef.current = new HomeLifeEngine(mode);
  if (!rendererRef.current) rendererRef.current = new HomeLifeRenderer();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ownedBusinessesRef = useRef<string[]>(ownedBusinesses);
  ownedBusinessesRef.current = ownedBusinesses;

  const equippedOutfitRef = useRef<OutfitId>(equippedOutfit);
  equippedOutfitRef.current = equippedOutfit;

  const ownedHomeUpgradesRef = useRef<string[]>(ownedHomeUpgrades);
  ownedHomeUpgradesRef.current = ownedHomeUpgrades;

  const supermarketItemsRef = useRef<Record<string, number>>(supermarketItems);
  supermarketItemsRef.current = supermarketItems;

  const hotelShareOwnedRef = useRef<boolean>(resolvedShares.hotel > 0);
  hotelShareOwnedRef.current = resolvedShares.hotel > 0;

  const businessSharesRef = useRef<BusinessShares>(resolvedShares);
  businessSharesRef.current = resolvedShares;

  const equippedBoatRef = useRef<BoatId | null>(equippedBoat);
  equippedBoatRef.current = equippedBoat;

  const ownedMarineGearRef = useRef<string[]>(ownedMarineGear);
  ownedMarineGearRef.current = ownedMarineGear;

  const propertyStatesRef = useRef<PropertyStates>(resolvedPropertyStates);
  propertyStatesRef.current = resolvedPropertyStates;

  const townConcessionOwnedRef = useRef<boolean>(townConcessionOwned);
  townConcessionOwnedRef.current = townConcessionOwned;

  const townDeedOwnedRef = useRef<boolean>(townDeedOwned);
  townDeedOwnedRef.current = townDeedOwned;

  const legalMedalsUnlockedCount = [
    townDeedOwned,
    Object.values(resolvedPropertyStates).some((st) => st !== 'available'),
    ownedBoats.includes('boat_yacht'),
    divedWithDolphins,
    townDeedOwned ||
      ownedBusinesses.length > 0 ||
      Object.values(resolvedShares).some((pct) => pct > 0),
    ownedHomeUpgrades.length > 0 || completedHeistsCount >= 2 || townDeedOwned,
  ].filter(Boolean).length;

  const legalMedalsUnlockedRef = useRef<number>(legalMedalsUnlockedCount);
  legalMedalsUnlockedRef.current = legalMedalsUnlockedCount;

  const onDiveWithDolphinsRef = useRef(onDiveWithDolphins);
  onDiveWithDolphinsRef.current = onDiveWithDolphins;

  const pausedRef = useRef<boolean>(paused);
  pausedRef.current = paused;

  const onCheckpointRef = useRef(onCheckpoint);
  onCheckpointRef.current = onCheckpoint;

  const onBusinessSaleRef = useRef(onBusinessSale);
  onBusinessSaleRef.current = onBusinessSale;

  const onPartnerDividendRef = useRef(onPartnerDividend);
  onPartnerDividendRef.current = onPartnerDividend;

  const completedIndexRef = useRef(completedHeist.index);
  completedIndexRef.current = completedHeist.index;
  const nextIndexRef = useRef(nextHeist.index);
  nextIndexRef.current = nextHeist.index;

  const keysRef = useRef<Set<string>>(new Set());
  const touchMoveRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const touchSprintRef = useRef<boolean>(false);
  const touchInteractRef = useRef<boolean>(false);

  const [promptLabel, setPromptLabel] = useState<string | null>(null);
  const [activeDialogue, setActiveDialogue] = useState<HomeInteractKind | null>(null);
  const [partnerLineIdx, setPartnerLineIdx] = useState(0);
  const [sonLineIdx, setSonLineIdx] = useState(0);
  const [townNotice, setTownNotice] = useState<string | null>(null);
  const [liveSaleToast, setLiveSaleToast] = useState<string | null>(null);
  const [playerInBoat, setPlayerInBoat] = useState(false);
  const [dockLabel, setDockLabel] = useState('Atracar en el Muelle Deportivo');
  const [nearGardenPool, setNearGardenPool] = useState(false);
  const [familyPoolSwim, setFamilyPoolSwim] = useState(false);
  const [playerOnIsland, setPlayerOnIsland] = useState<'palmera' | 'coral' | null>(null);
  const [inDolphinReserve, setInDolphinReserve] = useState(false);
  const [divingWithDolphins, setDivingWithDolphins] = useState(false);

  const flushCheckpoint = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || !onCheckpointRef.current) return;
    onCheckpointRef.current(
      eng.exportCheckpoint(completedIndexRef.current - 1, nextIndexRef.current - 1)
    );
  }, []);

  const clearInputs = useCallback(() => {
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

  useEffect(() => {
    const eng = engineRef.current!;
    if (
      initialCheckpoint &&
      initialCheckpoint.completedLevelIdx === completedHeist.index - 1 &&
      initialCheckpoint.mode === mode
    ) {
      eng.restoreCheckpoint(initialCheckpoint);
      setPartnerLineIdx(eng.partnerLineIdx);
      setSonLineIdx(eng.sonLineIdx);
    } else {
      eng.configure(mode, false);
    }
    if (isSeasonFinale) {
      const pc = eng.interactables.find((it) => it.id === 'study_pc');
      if (pc) pc.label = 'RETIRAR A TU FAMILIA (FINAL TEMPORADA 1)';
    }
    rendererRef.current!.resetCamera();
    setActiveDialogue(null);
    setPromptLabel(null);
    setTownNotice(null);
    setLiveSaleToast(null);
  }, [completedHeist.id, completedHeist.index, initialCheckpoint, isSeasonFinale, mode]);

  useEffect(() => {
    if (activeDialogue || paused) {
      clearInputs();
      flushCheckpoint();
    }
  }, [activeDialogue, clearInputs, flushCheckpoint, paused]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) {
        if (e.code === 'Escape' && onResumeFromPause) {
          onResumeFromPause();
        }
        return;
      }
      if (activeDialogue) {
        if (e.code === 'Escape') {
          engineRef.current!.activeDialogue = null;
          setActiveDialogue(null);
          setTownNotice(null);
        }
        return;
      }
      if (e.code === 'Escape' && onPauseRequest) {
        onPauseRequest();
        return;
      }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keysRef.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onBlur = () => clearInputs();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [activeDialogue, clearInputs, onPauseRequest, onResumeFromPause]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let acc = 0;
    let syncCounter = 0;
    let saveCounter = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const eng = engineRef.current!;
      const rend = rendererRef.current!;
      const owned = ownedBusinessesRef.current;
      const upgrades = ownedHomeUpgradesRef.current;

      if (!pausedRef.current) {
        acc += dt;
        while (acc >= FIXED_DT) {
          const keys = keysRef.current;
          let kx = 0;
          let ky = 0;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
          if (keys.has('KeyW') || keys.has('ArrowUp')) ky -= 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;

          eng.step(
            {
              moveX: kx !== 0 ? kx : touchMoveRef.current.x,
              moveY: ky !== 0 ? ky : touchMoveRef.current.y,
              sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || touchSprintRef.current,
              interact: keys.has('KeyE') || keys.has('Space') || touchInteractRef.current,
            },
            owned,
            (sale) => {
              onBusinessSaleRef.current?.(sale.amount, sale.bizName, Boolean(sale.isBankDividend));
              setLiveSaleToast(
                sale.bizId === 'biz_dolphins'
                  ? `Avistamiento en ${sale.bizName}: +$${sale.amount.toLocaleString('es-ES')} ingresados en Banco`
                  : sale.bizId === 'biz_cruise'
                    ? `Desembarque en ${sale.bizName}: +$${sale.amount.toLocaleString('es-ES')} ingresados en Banco`
                    : sale.isBankDividend
                      ? `Turista en ${sale.bizName}: +$${sale.amount.toLocaleString('es-ES')} ingresados en Banco`
                      : `Cliente en ${sale.bizName}: +$${sale.amount.toLocaleString('es-ES')} en caja`
              );
            },
            upgrades,
            {
              hotelShareOwned: hotelShareOwnedRef.current,
              equippedBoat: equippedBoatRef.current,
              ownedMarineGear: ownedMarineGearRef.current,
              businessShares: businessSharesRef.current,
              townConcessionOwned: townConcessionOwnedRef.current,
              townDeedOwned: townDeedOwnedRef.current,
            }
          );
          acc -= FIXED_DT;
        }
      } else {
        acc = 0;
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const tw = Math.floor(rect.width * dpr);
        const th = Math.floor(rect.height * dpr);
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          rend.render(ctx, eng, rect.width, rect.height, owned, equippedOutfitRef.current, upgrades, {
            supermarketItems: supermarketItemsRef.current,
            hotelShareOwned: hotelShareOwnedRef.current,
            equippedBoat: equippedBoatRef.current,
            ownedMarineGear: ownedMarineGearRef.current,
            businessShares: businessSharesRef.current,
            propertyStates: propertyStatesRef.current,
            townConcessionOwned: townConcessionOwnedRef.current,
            townDeedOwned: townDeedOwnedRef.current,
            legalMedalsUnlocked: legalMedalsUnlockedRef.current,
          });
        }
      }

      syncCounter++;
      if (syncCounter >= 3) {
        syncCounter = 0;
        const p = eng.getNearestPrompt(owned, {
          hotelShareOwned: hotelShareOwnedRef.current,
          equippedBoat: equippedBoatRef.current,
          businessShares: businessSharesRef.current,
          ownedHomeUpgrades: upgrades,
          townConcessionOwned: townConcessionOwnedRef.current,
          townDeedOwned: townDeedOwnedRef.current,
        });
        const nextLabel = p ? p.label : null;
        setPromptLabel((prev) => (prev === nextLabel ? prev : nextLabel));
        setActiveDialogue((prev) => (prev === eng.activeDialogue ? prev : eng.activeDialogue));
        setPartnerLineIdx((prev) => (prev === eng.partnerLineIdx ? prev : eng.partnerLineIdx));
        setSonLineIdx((prev) => (prev === eng.sonLineIdx ? prev : eng.sonLineIdx));
        setPlayerInBoat((prev) => (prev === eng.player.inBoat ? prev : eng.player.inBoat));
        setFamilyPoolSwim((prev) => (prev === eng.familyPoolSwim ? prev : eng.familyPoolSwim));
        setPlayerOnIsland((prev) => (prev === eng.playerOnIsland ? prev : eng.playerOnIsland));
        setInDolphinReserve((prev) => (prev === eng.inDolphinReserve ? prev : eng.inDolphinReserve));
        setDivingWithDolphins((prev) => (prev === eng.divingWithDolphins ? prev : eng.divingWithDolphins));

        if (eng.player.inBoat) {
          const dtgt = eng.getDockableTarget();
          const nextDock =
            dtgt === 'palmera'
              ? 'Atracar y bajar en Isla Palmera'
              : dtgt === 'coral'
                ? 'Atracar y bajar en Isla Coral'
                : 'Atracar en el Muelle Deportivo';
          setDockLabel((prev) => (prev === nextDock ? prev : nextDock));
        }

        const nearPool =
          !eng.player.inBoat &&
          upgrades.includes('garden_pool') &&
          eng.player.x >= 878 &&
          eng.player.x <= 1162 &&
          eng.player.y >= 240 &&
          eng.player.y <= 655;
        setNearGardenPool((prev) => (prev === nearPool ? prev : nearPool));
      }

      if (!pausedRef.current) {
        saveCounter++;
        if (saveCounter >= 72) {
          saveCounter = 0;
          flushCheckpoint();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      flushCheckpoint();
    };
  }, [flushCheckpoint]);

  // Automatic periodic bank dividends from owned partner equity, real estate rentals, and town concession
  useEffect(() => {
    if (mode !== 'home_and_town') return;
    const id = window.setInterval(() => {
      if (pausedRef.current) return;
      const sh = businessSharesRef.current;
      const partnerDiv = (Object.keys(PARTNER_INVESTMENTS) as InvestBizId[]).reduce((sum, key) => {
        const pct = sh[key] || 0;
        if (pct <= 0) return sum;
        return sum + Math.round((PARTNER_INVESTMENTS[key].dividendAt100 * pct) / 100);
      }, 0);
      const pStates = propertyStatesRef.current;
      const rentDiv = REAL_ESTATE_PROPERTIES.reduce((sum, prop) => {
        return pStates[prop.id] === 'renting' ? sum + prop.rentPerCycle : sum;
      }, 0);
      const municipalDiv = townDeedOwnedRef.current
        ? TOWN_TOTAL_DEED_SPEC.cycleDividend
        : townConcessionOwnedRef.current
          ? TOWN_CONCESSION_SPEC.cycleDividend
          : 0;
      const totalDiv = partnerDiv + rentDiv + municipalDiv;
      if (totalDiv > 0) {
        onPartnerDividendRef.current?.(totalDiv);
        const parts: string[] = [];
        if (partnerDiv > 0) parts.push('socios');
        if (rentDiv > 0) parts.push('alquileres');
        if (municipalDiv > 0) {
          parts.push(townDeedOwnedRef.current ? 'Escritura Total' : 'concesión turística');
        }
        setLiveSaleToast(
          `Ingresos (${parts.join(' + ')}) al Banco: +$${totalDiv.toLocaleString('es-ES')}`
        );
      }
    }, 9000);
    return () => window.clearInterval(id);
  }, [mode]);

  const closeDialogue = () => {
    engineRef.current!.activeDialogue = null;
    setActiveDialogue(null);
    setTownNotice(null);
    clearInputs();
    flushCheckpoint();
  };

  const isAfterLevel2 = completedHeist.index <= 2;
  const isAfterLevel6 = !isSeasonFinale && completedHeist.index === 6;
  const isAfterLevel8 = !isSeasonFinale && completedHeist.index === 8;

  const partnerDialogues: DialogueExchange[] = isSeasonFinale
    ? [
        {
          npcLine:
            '¡Lo conseguimos, amor! Con los $12.000.000 del Rascacielos Corporativo y los 10 golpes completados, no tendremos que volver a arriesgarnos jamás.',
          protagonistReply:
            'Se acabó la doble vida para siempre, Elena. A partir de hoy solo soy tu marido, el padre de Lucas y empresario de Costa Dorada.',
        },
        {
          npcLine:
            '¿Has visto la Calle Mayor y el Puerto? Nuestras empresas, propiedades y negocios turísticos funcionan a pleno rendimiento. ¡Todo es 100% legal!',
          protagonistReply:
            'Cada dólar limpio ya está registrado en el Banco del Pueblo. Por fin tenemos la paz definitiva que te prometí.',
        },
        {
          npcLine:
            'Lucas no sospecha absolutamente nada y es el niño más feliz del pueblo. Gracias por cuidar siempre de nuestra familia.',
          protagonistReply:
            'Eso es lo único que importaba. Voy al ordenador del Estudio Secreto a revisar nuestras propiedades y cerrar esta etapa.',
        },
        {
          npcLine:
            'Cuando quieras celebrar el final definitivo de la Temporada 1, entra al estudio y cierra las operaciones desde tu ordenador.',
          protagonistReply:
            'Vamos a darnos un último baño en familia y paso por el ordenador para el cierre oficial de la Temporada 1.',
        },
      ]
    : isAfterLevel8
      ? [
          {
            npcLine:
              '¡Salió en el telediario lo del Expreso Blindado Nocturno! Me alegra tenerte aquí sano y salvo en Costa Dorada con nosotros.',
            protagonistReply:
              'Fue una noche intensa sobre las vías, Elena, pero ya estoy en casa. Solo quedan dos golpes grandes para cerrar todo.',
          },
          {
            npcLine:
              'Nuestro patrimonio en el pueblo no para de crecer: los turistas llenan la playa, los negocios facturan solos y la cuenta del banco está impecable.',
            protagonistReply:
              'En el ordenador del estudio tengo todo organizado: dinero legal por un lado y cuentas del golpe por otro.',
          },
          {
            npcLine:
              'Lucas quiere salir hoy en barco hasta las islas y bucear con los delfines antes de que vuelvas a viajar.',
            protagonistReply:
              'Claro que sí. Disfrutemos el día en familia antes de preparar la Casa de Subastas Imperial.',
          },
        ]
      : isAfterLevel6
        ? [
            {
              npcLine:
                '¡Los $5.000.000 del Banco Central Nacional han dejado al país entero sin palabras! Qué alivio verte tranquilo aquí con nosotros.',
              protagonistReply:
                'Ya podemos invertir a lo grande en todo Costa Dorada: inmuebles, barcos, socios y hasta la escritura del pueblo.',
            },
            {
              npcLine:
                '¿Has visto cuánta gente viene al Paseo Marítimo y a la Reserva de Delfines? El pueblo está más vivo que nunca.',
              protagonistReply:
                'Y todavía quedan 4 golpes legendarios por delante. Cuando esté listo, abriré el ordenador del estudio para el Yate Millonario.',
            },
            {
              npcLine:
                'Aprovecha para invertir el dinero limpio en el banco, comprar propiedades y disfrutar con Lucas antes de embarcarte en alta mar.',
              protagonistReply:
                'Hecho, Elena. Primero disfrutamos de casa y el pueblo, y luego a por el Nivel 7.',
            },
          ]
        : isAfterLevel2
          ? [
              {
                npcLine:
                  'He guardado todo bajo doble llave dentro del Estudio Secreto. La puerta se queda siempre cerrada para que Lucas no entre nunca por accidente.',
                protagonistReply:
                  'Perfecto, Elena. Con esa cerradura nadie correrá peligro y el niño solo verá una casa normal.',
              },
              {
                npcLine:
                  'Lucas solo sabe que trabajas de noche en consultoría y que los fines de semana son sagrados para estar con nosotros.',
                protagonistReply:
                  'Y así va a seguir siendo siempre. Todo lo que hago es para que a vosotros no os falte nunca de nada.',
              },
              {
                npcLine:
                  'Me encanta veros reír jugando al fútbol en el jardín. Cuando ahorremos un poco más, montaremos negocios reales en el barrio para tener una vida tranquila.',
                protagonistReply:
                  'Tranquila Elena, pronto dejaremos esto atrás y abriremos la cafetería para vivir en paz.',
              },
              {
                npcLine:
                  '¿Has pensado en comprar una cafetería o un taller algún día? Así tendremos ingresos legales y nadie hará preguntas.',
                protagonistReply:
                  'Sí, en cuanto demos los siguientes golpes compraremos nuestros propios locales en la Calle Mayor.',
              },
            ]
          : [
              {
                npcLine:
                  'Con la puerta del Estudio Secreto bien cerrada con llave podemos estar tranquilos con Lucas en casa. ¡Mira qué feliz está jugando fuera!',
                protagonistReply:
                  'Verle así en el jardín me da la vida, Elena. Jamás sospechará nada de mi estudio.',
              },
              {
                npcLine:
                  'Sal a dar una vuelta por la Calle Mayor del pueblo. Tienes tres locales en venta que nos permitirían blanquear e invertir el dinero de forma legal.',
                protagonistReply:
                  'Voy a acercarme ahora mismo a ver la cafetería, el taller y el lavadero para empezar a invertir.',
              },
              {
                npcLine:
                  'Si compras la Cafetería, el Taller o el Lavadero, podrás convertir el efectivo oculto en dinero limpio e ingresarlo en el Banco del Pueblo.',
                protagonistReply:
                  'Buena idea. Así cada dólar quedará declarado y podremos abrir la cuenta familiar en el banco.',
              },
              {
                npcLine:
                  'Ya tenemos suficiente para asegurar nuestro futuro legal y vivir sin miedo. Prométeme que cuidarás siempre de esta familia.',
                protagonistReply:
                  'Te lo prometo, Elena. Cuidaré de ti y de Lucas en cada paso que demos.',
              },
            ];

  const sonDialogues: DialogueExchange[] = isSeasonFinale
    ? [
        {
          npcLine:
            '¡Papá, ganamos la copa del colegio 4-1 y metí dos goles de falta como practicamos en el jardín!',
          protagonistReply:
            '¡Qué orgullo de campeón! Con esa zurda vas directo a jugar en primera división.',
        },
        {
          npcLine:
            '¡Me encanta Costa Dorada! Entre la piscina, el barco, los delfines y nuestra cafetería somos la familia más feliz del mundo.',
          protagonistReply:
            '¡Y ahora que me he retirado del trabajo nocturno vamos a disfrutarlo juntos todos los días, Lucas!',
        },
        {
          npcLine:
            '¿Ahora que tienes todo el tiempo libre vamos a jugar al fútbol, nadar y navegar a las islas todos los fines de semana?',
          protagonistReply:
            'Todos y cada uno de ellos, hijo. Ya no vuelvo a faltar a ni un solo plan contigo y mamá.',
        },
        {
          npcLine:
            '¡Pásame el balón otra vez, papá! A ver si superamos nuestro récord de toques sin que caiga.',
          protagonistReply:
            '¡Ahí va un centro medido! ¡Vamos a por el récord, campeón!',
        },
      ]
    : isAfterLevel2
      ? [
          {
            npcLine:
              '¡Papá! ¿Echamos unos toques al balón en el jardín? En el recreo marqué dos goles de falta y quiero practicar contigo.',
            protagonistReply:
              '¡Vamos Lucas, pásamela que te marco un gol! A ver quién aguanta más toques seguidos.',
          },
          {
            npcLine:
              'Ya terminé todos los deberes de matemáticas y lengua. ¿Me ayudas luego a pasarme el jefe final de mi videojuego?',
            protagonistReply:
              '¡Claro campeón! Qué orgulloso estoy de lo responsable que eres con los deberes.',
          },
          {
            npcLine:
              'En clase de ciencias nos han pedido un dibujo del sistema solar. ¡Cuando descanses salimos un rato al césped!',
            protagonistReply:
              'Luego dibujamos los planetas juntos, pero primero déjame que te enseñe un regate nuevo.',
          },
          {
            npcLine:
              'Mamá ha hecho bizcocho de chocolate para merendar. Dice que tu estudio está cerrado con llave para que no te pierda los libros del trabajo.',
            protagonistReply:
              'Sí hijo, ahí tengo papeles aburridos de la oficina. ¡Mejor comemos bizcocho y jugamos fuera!',
          },
        ]
      : [
          {
            npcLine:
              '¡Papá! Mira cómo domino el balón con la izquierda. El sábado tengo partido con el equipo del colegio y quiero ser titular.',
            protagonistReply:
              '¡Menudo crack estás hecho, Lucas! Con ese toque vas a meter un hat-trick el sábado.',
          },
          {
            npcLine:
              'Hoy la profe me felicitó por el examen de historia. ¡Me encanta ir a la playa, a las islas y a la cafetería contigo y mamá!',
            protagonistReply:
              '¡Enhorabuena por esa nota! Hoy mismo nos damos un homenaje por todo Costa Dorada.',
          },
          {
            npcLine:
              '¿Sabes qué? En el videojuego ya voy por el nivel 20. ¡Cuando tengas un hueco jugamos una partida cooperativa en el salón!',
            protagonistReply:
              'Hecho, en cuanto termine unas llamadas nos echamos un torneo en el sofá.',
          },
          {
            npcLine:
              '¡Pásame el balón en el jardín! Acércate a la pelota y pulsa ACCIÓN para ver cuántos toques seguidos hacemos juntos.',
            protagonistReply:
              '¡Prepárate que ahí va un pase largo! ¡A por nuestro récord de toques, hijo!',
          },
        ];

  const newsHeadline = isSeasonFinale
    ? '¡GOLPE LEGENDARIO EN EL RASCACIELOS CORPORATIVO! DESAPARECEN $12.000.000 EN HELICÓPTERO'
    : isAfterLevel8
      ? 'ASALTO EN MARCHA AL EXPRESO BLINDADO NOCTURNO: DESAPARECEN $7.500.000 DE ORO'
      : isAfterLevel6
        ? '¡GOLPE DEL SIGLO AL BANCO CENTRAL NACIONAL! DESAPARECEN $5.000.000 EN ORO'
        : isAfterLevel2
          ? 'ROBO MILIMÉTRICO EN EL MUSEO DE ARTE: DESAPARECE EL DIAMANTE IMPERIAL'
          : 'GOLPE HISTÓRICO EN EL CASINO ROYAL TRAS EL ASALTO A LA RESERVA FEDERAL';

  const newsCopy = isSeasonFinale
    ? 'El ático de la Torre Apex Global amaneció con su bóveda central completamente vacía tras anular el doble anillo láser y despegar en un helicóptero furtivo sobre la ciudad. Tras diez golpes imposibles, el caso queda cerrado sin pistas mientras Costa Dorada celebra su época de mayor prosperidad.'
    : isAfterLevel8
      ? 'Un especialista fantasma recorrió los cinco vagones del Expreso Blindado Nocturno en plena marcha, descifró el código del vagón acorazado y se esfumó en la oscuridad. Las autoridades refuerzan de urgencia la Casa de Subastas Imperial.'
      : isAfterLevel6
        ? 'Las cámaras del Banco Central Nacional sufrieron un apagón total de madrugada mientras un misterioso especialista vaciaba las dos cámaras acorazadas. Ahora las miradas de seguridad se centran en un yate millonario fondeado en alta mar.'
        : isAfterLevel2
          ? 'La policía metropolitana investiga cómo un único ladrón logró anular los láseres y esquivar las cámaras giratorias del Museo sin activar la alarma. Con este segundo golpe tras la Sucursal Central, el botín oculto asciende ya a cientos de miles de dólares.'
          : 'Conmoción en el Gran Salón Montecarlo: desaparece la Joya del Casino junto a más de $1.200.000 en cuestión de segundos. La brigada antifraude busca una furgoneta negra sin matrícula mientras la calma reina en los barrios residenciales.';

  const activeBiz = TOWN_BUSINESSES.find((b) => b.id === activeDialogue) || null;
  const activeBizOwned = townDeedOwned || (activeBiz ? ownedBusinesses.includes(activeBiz.id) : false);
  const townDeedPrice = townConcessionOwned
    ? TOWN_TOTAL_DEED_SPEC.discountPriceIfConcession
    : TOWN_TOTAL_DEED_SPEC.price;

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#181512] text-[#F5EFE6]">
      {/* Cozy Home & Town Top Bar */}
      <header className="z-20 flex w-full items-center justify-between gap-2 border-b border-amber-900/40 bg-[#1F1A16]/95 px-2.5 pt-[max(14px,env(safe-area-inset-top))] pb-2 sm:px-5 sm:py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-600/20 text-amber-400 shrink-0">
            {townDeedOwned ? <Crown className="h-4 w-4 text-amber-300" /> : <Home className="h-4 w-4" />}
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="font-display truncate text-sm font-bold tracking-wider text-amber-200 sm:text-lg">
              {mode === 'home_and_town' ? 'VIDA COTIDIANA: TU CASA Y EL PUEBLO' : 'VIDA COTIDIANA: TU CASA'}
            </h1>
            {townDeedOwned && (
              <span className="hidden items-center gap-1 rounded-full border border-amber-400/80 bg-gradient-to-r from-amber-500/30 via-yellow-400/25 to-amber-500/30 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-200 shadow lg:inline-flex shrink-0">
                <Crown className="h-3 w-3 text-amber-300" />
                PROPIETARIO ABSOLUTO DE COSTA DORADA
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden items-center gap-1 rounded-md border border-stone-700 bg-stone-900/90 px-2.5 py-1 text-xs md:flex">
            <DollarSign className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-stone-400">Oculto:</span>
            <strong className="font-mono-tabular text-amber-300">
              ${totalCash.toLocaleString('es-ES')}
            </strong>
          </div>

          {mode === 'home_and_town' && (
            <>
              <div className="hidden items-center gap-1 rounded-md border border-emerald-800/60 bg-stone-900/90 px-2.5 py-1 text-xs sm:flex">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-stone-400">Limpio:</span>
                <strong className="font-mono-tabular text-emerald-400">
                  ${cleanCash.toLocaleString('es-ES')}
                </strong>
              </div>
              <div className="hidden items-center gap-1 rounded-md border border-sky-800/60 bg-stone-900/90 px-2.5 py-1 text-xs sm:flex">
                <Landmark className="h-3.5 w-3.5 text-sky-400" />
                <span className="text-stone-400">Banco:</span>
                <strong className="font-mono-tabular text-sky-300">
                  ${bankDeposit.toLocaleString('es-ES')}
                </strong>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              heistAudio.unlock();
              onContinueNextHeist();
            }}
            className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-600/20 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-amber-600/30 whitespace-nowrap sm:px-3 sm:text-xs"
          >
            <SkipForward className="h-3.5 w-3.5" />
            <span>{isSeasonFinale ? 'Finalizar Temporada 1' : 'Saltar descanso'}</span>
          </button>

          {onPauseRequest && (
            <button
              type="button"
              onClick={() => {
                flushCheckpoint();
                onPauseRequest();
              }}
              aria-label="Pausar partida"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700 shrink-0"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700 shrink-0"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Prominent Golden Owner Crest Strip on Mobile/Tablet & Desktop */}
      {townDeedOwned && mode === 'home_and_town' && (
        <div className="z-20 flex items-center justify-center gap-2 border-b border-amber-400/50 bg-gradient-to-r from-amber-950/90 via-amber-800/45 to-amber-950/90 px-3 py-1 text-[11px] font-extrabold tracking-wider text-amber-200 shadow-sm">
          <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span className="truncate">PROPIETARIO ABSOLUTO DE COSTA DORADA · 100% DE TODOS LOS NEGOCIOS</span>
          <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />
        </div>
      )}

      {/* Instruction Strip */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-amber-900/30 bg-[#171310] px-3 py-1 text-[11px] text-stone-300 sm:px-5 sm:text-xs">
        <span className="truncate">
          {liveSaleToast ? (
            <strong className="text-emerald-300">{liveSaleToast}</strong>
          ) : playerOnIsland ? (
            <>
              Navegaste con <strong className="text-amber-300">Elena</strong> y <strong className="text-sky-300">Lucas</strong> a{' '}
              <strong className="text-emerald-300">
                {playerOnIsland === 'palmera' ? 'Isla Palmera' : 'Isla Coral'}
              </strong>
              · Visita el Chiringuito o sube al barco en el muelle.
            </>
          ) : mode === 'home_and_town' ? (
            isSeasonFinale ? (
              <>
                {townDeedOwned ? (
                  <strong className="mr-1.5 text-amber-300">[PROPIETARIO ABSOLUTO]</strong>
                ) : townConcessionOwned ? (
                  <strong className="mr-1.5 text-amber-300">[DUEÑO DE COSTA DORADA]</strong>
                ) : null}
                Disfruta con <strong className="text-amber-300">Elena</strong> y <strong className="text-sky-300">Lucas</strong>, visita el <strong className="text-amber-300">Ayuntamiento</strong> o cierra la Temporada 1 en tu Estudio.
              </>
            ) : (
              <>
                {townDeedOwned ? (
                  <strong className="mr-1.5 text-amber-300">[PROPIETARIO ABSOLUTO]</strong>
                ) : townConcessionOwned ? (
                  <strong className="mr-1.5 text-amber-300">[DUEÑO DE COSTA DORADA]</strong>
                ) : null}
                Visita el <strong className="text-amber-300">Ayuntamiento</strong>, compra viviendas en <strong className="text-sky-300">Inmobiliaria Costa</strong> y navega con tu familia hacia las islas.
              </>
            )
          ) : (
            <>
              Habla con <strong className="text-amber-300">Elena</strong>, juega al fútbol con <strong className="text-sky-300">Lucas</strong>, enciende la <strong className="text-stone-100">TV</strong> o abre el <strong className="text-amber-300">Estudio Secreto</strong>.
            </>
          )}
        </span>
        <span className="font-mono-tabular text-amber-300 md:hidden">
          Oculto: ${totalCash.toLocaleString('es-ES')}
          {mode === 'home_and_town' ? ` · Limpio: $${cleanCash.toLocaleString('es-ES')} · Banco: $${bankDeposit.toLocaleString('es-ES')}` : ''}
        </span>
      </div>

      {/* Main Interactive House + Town Canvas */}
      <div className="relative flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Boating Dock & Dolphin Reserve Dive Quick Actions */}
        {!paused && !activeDialogue && playerInBoat && (
          <div className="fixed inset-x-0 top-24 z-30 flex flex-col items-center gap-2 px-3">
            <div
              className={`rounded-full border px-3 py-0.5 text-center text-[11px] font-semibold shadow ${
                inDolphinReserve
                  ? 'border-amber-400/80 bg-amber-950/90 text-amber-200'
                  : 'border-emerald-400/50 bg-[#0D1E2C]/90 text-emerald-200'
              }`}
            >
              {inDolphinReserve
                ? '★ En la Reserva de Delfines con Elena y Lucas · ¡Delfines, tortugas y corales! ★'
                : 'Navegando con Elena y Lucas · Rumbo a Isla Palmera, Isla Coral o la Reserva de Delfines'}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {inDolphinReserve && (
                <button
                  type="button"
                  onClick={() => {
                    const started = engineRef.current?.startDivingWithDolphins();
                    if (started) {
                      setDivingWithDolphins(true);
                      setPlayerInBoat(false);
                      onDiveWithDolphinsRef.current?.();
                      setLiveSaleToast(
                        '¡Al agua! Buceando con Elena, Lucas, delfines, tortugas y arrecifes de coral'
                      );
                    }
                  }}
                  className="flex min-h-[42px] items-center gap-2 rounded-xl border-2 border-amber-300 bg-gradient-to-r from-cyan-500 to-teal-400 px-4 py-2 text-xs font-extrabold tracking-wide text-stone-950 shadow-[0_8px_24px_rgba(34,211,238,0.45)] transition-transform hover:scale-[1.03] active:scale-[0.98]"
                >
                  <Waves className="h-4 w-4" />
                  <span>BUCEAR CON DELFINES</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  engineRef.current?.dockBoatToPier();
                  setPlayerInBoat(false);
                  setInDolphinReserve(false);
                  setDivingWithDolphins(false);
                  setPlayerOnIsland(engineRef.current?.playerOnIsland ?? null);
                  flushCheckpoint();
                }}
                className="flex min-h-[42px] items-center gap-2 rounded-xl border border-sky-400/60 bg-sky-950/95 px-4 py-2 text-xs font-bold text-sky-200 shadow-xl hover:bg-sky-900"
              >
                <Anchor className="h-4 w-4 text-sky-400" />
                <span>{dockLabel}</span>
              </button>
            </div>
          </div>
        )}

        {/* Active Dolphin Diving Quick Return-to-Boat Bar */}
        {!paused && !activeDialogue && divingWithDolphins && (
          <div className="fixed inset-x-0 top-24 z-30 flex flex-col items-center gap-2 px-3">
            <div className="rounded-full border border-cyan-300/80 bg-cyan-950/92 px-3.5 py-1 text-center text-[11px] font-bold text-cyan-100 shadow-lg">
              ★ Buceando en la Reserva de Delfines · Nada libremente entre delfines, tortugas y corales ★
            </div>
            <button
              type="button"
              onClick={() => {
                engineRef.current?.boardBoatFromDolphinDive();
                setDivingWithDolphins(false);
                setPlayerInBoat(true);
                setInDolphinReserve(true);
              }}
              className="flex min-h-[42px] items-center gap-2 rounded-xl border-2 border-amber-400/80 bg-amber-500 px-5 py-2 text-xs font-extrabold tracking-wide text-stone-950 shadow-xl transition-transform hover:scale-[1.03] hover:bg-amber-400 active:scale-[0.98]"
            >
              <Anchor className="h-4 w-4" />
              <span>SUBIR AL BARCO</span>
            </button>
          </div>
        )}

        {/* Garden Pool Family Swim Quick Button */}
        {!paused && !activeDialogue && !playerInBoat && nearGardenPool && (
          <div className="fixed inset-x-0 top-24 z-30 flex justify-center">
            <button
              type="button"
              onClick={() => {
                engineRef.current?.toggleFamilyPoolSwim();
                const swimmingNow = Boolean(engineRef.current?.familyPoolSwim);
                setFamilyPoolSwim(swimmingNow);
                if (swimmingNow) {
                  setLiveSaleToast('¡Al agua! Tú, Elena y Lucas estáis nadando juntos en la piscina');
                }
                flushCheckpoint();
              }}
              className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold shadow-xl transition-colors ${
                familyPoolSwim
                  ? 'border-amber-400/60 bg-stone-900/95 text-amber-200 hover:bg-stone-800'
                  : 'border-sky-400/70 bg-sky-600/95 text-stone-950 hover:bg-sky-500'
              }`}
            >
              <Waves className="h-4 w-4" />
              <span>
                {familyPoolSwim ? 'Salir de la piscina en familia' : 'BAÑARSE EN FAMILIA'}
              </span>
            </button>
          </div>
        )}

        {/* Desktop Context Prompt */}
        {!paused && !activeDialogue && !playerInBoat && promptLabel && (
          <div
            className={`pointer-events-none fixed inset-x-0 z-20 hidden justify-center md:flex ${
              nearGardenPool ? 'top-36' : 'top-24'
            }`}
          >
            <div className="rounded-lg border border-amber-500/50 bg-[#1F1A16]/95 px-4 py-2 text-xs font-semibold text-amber-200 shadow-lg">
              [E] {promptLabel}
            </div>
          </div>
        )}

        {/* Mobile Virtual Controls */}
        {!paused && !activeDialogue && (
          <VirtualControls
            onMoveVector={handleTouchMove}
            onSprintChange={handleTouchSprint}
            onInteractChange={handleTouchInteract}
            promptLabel={promptLabel}
          />
        )}
      </div>

      {/* PARTNER ELENA TWO-WAY DIALOGUE (HOME, BEACH OR ISLAND) */}
      {!paused &&
        (activeDialogue === 'partner' ||
          activeDialogue === 'beach_elena' ||
          activeDialogue === 'island_elena') && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-600/40 bg-[#1E1A17] p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2 text-amber-300">
              <div className="flex items-center gap-2.5">
                <MessageCircle className="h-5 w-5 shrink-0" />
                <h2 className="font-display text-xl font-bold tracking-wide text-stone-100">
                  {activeDialogue === 'island_elena'
                    ? `ELENA · EN ${playerOnIsland === 'coral' ? 'ISLA CORAL' : 'ISLA PALMERA'}`
                    : activeDialogue === 'beach_elena'
                      ? 'ELENA · EN LA PLAYA FAMILIAR'
                      : 'ELENA · EN LA COCINA Y SALÓN'}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDialogue}
                aria-label="Cerrar"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              <div className="rounded-xl border border-amber-700/35 bg-black/35 p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Elena
                </span>
                <p className="mt-0.5 text-sm leading-relaxed text-stone-100">
                  «
                  {activeDialogue === 'island_elena'
                    ? [
                        '¡Llegar navegando en nuestro propio barco hasta esta isla con vosotros es un sueño hecho realidad!',
                        'Mira qué aguas tan turquesas y qué tranquilo está el chiringuito bajo las palmeras.',
                        townConcessionOwned
                          ? '¡Y pensar que además eres el Dueño Oficial de Costa Dorada! Toda esta bahía prospera contigo.'
                          : 'Cuando volvamos al pueblo podemos pasar por el Banco o la Inmobiliaria a ver nuevas propiedades.',
                        '¡Disfrutemos de este paraíso con Lucas antes de zarpar de regreso al muelle!',
                      ][partnerLineIdx % 4]
                    : activeDialogue === 'beach_elena'
                      ? [
                          '¡Qué maravilla pasar el día aquí en Costa Dorada! Lucas no para de reír en la arena.',
                          (supermarketItems.picnic_basket || 0) > 0
                            ? '¡Gracias por traer la cesta de picnic del Supermercado El Faro! Todo está delicioso frente al mar.'
                            : 'Si pasas por el Supermercado El Faro podemos traer una cesta de picnic y refrescos para la playa.',
                          hotelShareOwned
                            ? 'Además, como ya somos socios del Hotel Costa Dorada, ¡nuestros huéspedes nos dejan beneficios cada día!'
                            : 'Dicen que en el Hotel Costa Dorada puedes reservar una suite familiar o invertir como socio.',
                          '¡Date un chapuzón en el agua o sube al barco con nosotros para ir a las islas!',
                        ][partnerLineIdx % 4]
                      : partnerDialogues[partnerLineIdx].npcLine}
                  »
                </p>
              </div>

              <div className="rounded-xl border border-stone-700/80 bg-[#27231F] p-3">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  <User className="h-3 w-3" />
                  Protagonista (Tú)
                </span>
                <p className="mt-0.5 text-sm leading-relaxed text-stone-200">
                  «
                  {activeDialogue === 'island_elena'
                    ? [
                        'Veros a Lucas y a ti así de felices en esta isla vale más que cualquier bóveda del mundo.',
                        'Vamos a pedir algo fresco en el chiringuito y luego seguimos explorando la costa.',
                        '¡Qué diferencia poder pasear en paz con vosotros por nuestra propia bahía!',
                        'Cuando quieras volvemos al muelle de la isla y ponemos rumbo a la otra isla o a casa.',
                      ][partnerLineIdx % 4]
                    : activeDialogue === 'beach_elena'
                      ? [
                          'Este es el descanso que tanto nos merecíamos, Elena. La brisa del mar lo cura todo.',
                          'Ahora mismo disfruto del sol con vosotros, que para eso trabajamos duro.',
                          'Mira el puerto deportivo de ahí al lado, ¡cualquier día salimos a navegar hacia las islas!',
                          'Voy a echar unos toques a las palas con Lucas o darme un baño rápido.',
                        ][partnerLineIdx % 4]
                      : partnerDialogues[partnerLineIdx].protagonistReply}
                  »
                </p>
              </div>
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  heistAudio.playPaperClue();
                  const next = (partnerLineIdx + 1) % partnerDialogues.length;
                  setPartnerLineIdx(next);
                  engineRef.current!.partnerLineIdx = next;
                  flushCheckpoint();
                }}
                className="flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 px-3 py-2.5 text-xs font-semibold text-stone-200 hover:bg-stone-700"
              >
                Seguir hablando
              </button>
              <button
                type="button"
                onClick={closeDialogue}
                className="flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-amber-600 px-4 py-2.5 text-xs font-bold text-stone-950 hover:bg-amber-500"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SON LUCAS TWO-WAY DIALOGUE (GARDEN, BEACH OR ISLAND — 100% INNOCENT) */}
      {!paused &&
        (activeDialogue === 'son' ||
          activeDialogue === 'beach_lucas' ||
          activeDialogue === 'island_lucas') && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-2xl border border-sky-500/40 bg-[#1B2024] p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2 text-sky-300">
              <div className="flex items-center gap-2.5">
                <MessageCircle className="h-5 w-5 shrink-0" />
                <h2 className="font-display text-xl font-bold tracking-wide text-stone-100">
                  {activeDialogue === 'island_lucas'
                    ? `LUCAS · EN ${playerOnIsland === 'coral' ? 'ISLA CORAL' : 'ISLA PALMERA'}`
                    : activeDialogue === 'beach_lucas'
                      ? 'LUCAS · EN LA PLAYA FAMILIAR'
                      : 'LUCAS · EN EL JARDÍN'}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDialogue}
                aria-label="Cerrar"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              <div className="rounded-xl border border-sky-700/35 bg-black/35 p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  Lucas (Hijo)
                </span>
                <p className="mt-0.5 text-sm leading-relaxed text-stone-100">
                  «
                  {activeDialogue === 'island_lucas'
                    ? [
                        '¡Papá, qué pasada navegar contigo hasta esta isla! ¡Parecemos auténticos exploradores del océano!',
                        'He visto peces de colores nadando junto al muelle de madera. ¡El próximo día traemos gafas de buceo!',
                        '¿Nos tomamos un granizado de coco en el chiringuito antes de volver a subir al barco?',
                        '¡Luego navegamos hasta la otra isla para ver cuál tiene las palmeras más altas!',
                      ][sonLineIdx % 4]
                    : activeDialogue === 'beach_lucas'
                      ? [
                          '¡Papá! ¿Has visto qué arena más buena? ¡Ayúdame a hacer un castillo gigante con torres!',
                          '¡Venga, coge la pala que te reto a ver cuántos toques damos sin que caiga la pelota!',
                          '¡Mira los barcos del muelle! ¡Sube conmigo y llévanos a navegar hasta las islas!',
                          '¡El agua está buenísima! Si te metes en el mar puedes nadar hasta las boyas.',
                        ][sonLineIdx % 4]
                      : sonDialogues[sonLineIdx].npcLine}
                  »
                </p>
              </div>

              <div className="rounded-xl border border-stone-700/80 bg-[#22282D] p-3">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  <User className="h-3 w-3" />
                  Protagonista (Tú)
                </span>
                <p className="mt-0.5 text-sm leading-relaxed text-stone-200">
                  «
                  {activeDialogue === 'island_lucas'
                    ? [
                        '¡Eres el mejor grumete de toda la costa, Lucas! A ver qué descubrimos hoy aquí.',
                        '¡Claro que sí! En la tienda náutica tenemos aletas y gafas de buceo para el próximo viaje.',
                        '¡Hecho! Ahora nos acercamos al chiringuito a pedir un batido bien frío.',
                        '¡Todos a bordo cuando quieras, capitán Lucas!',
                      ][sonLineIdx % 4]
                    : activeDialogue === 'beach_lucas'
                      ? [
                          '¡Va a ser la fortaleza de arena más grande de toda la playa, campeón!',
                          '¡Prepárate que voy con el revés maestro! ¡Que no toque el suelo!',
                          '¡Cuando quieras subimos al muelle y navegamos juntos hacia Isla Palmera e Isla Coral!',
                          '¡Ahora mismo me tiro de cabeza contigo, Lucas!',
                        ][sonLineIdx % 4]
                      : sonDialogues[sonLineIdx].protagonistReply}
                  »
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {activeDialogue === 'beach_lucas' ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      closeDialogue();
                      engineRef.current!.hitBeachPaddleBall();
                      flushCheckpoint();
                    }}
                    className="flex min-h-[42px] items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
                  >
                    Jugar a las palas
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeDialogue();
                      engineRef.current!.buildSandcastle();
                      flushCheckpoint();
                    }}
                    className="flex min-h-[42px] items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/20 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/30"
                  >
                    Hacer castillo
                  </button>
                </div>
              ) : activeDialogue === 'son' ? (
                <button
                  type="button"
                  onClick={() => {
                    closeDialogue();
                    engineRef.current!.kickSoccerBallFromPlayer();
                    flushCheckpoint();
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-600/20 px-4 py-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-600/30"
                >
                  Jugar al fútbol con Lucas (Dar toque al balón)
                </button>
              ) : null}
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    heistAudio.playKeycardPickup();
                    const next = (sonLineIdx + 1) % sonDialogues.length;
                    setSonLineIdx(next);
                    engineRef.current!.sonLineIdx = next;
                    flushCheckpoint();
                  }}
                  className="flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 px-3 py-2.5 text-xs font-semibold text-stone-200 hover:bg-stone-700"
                >
                  Seguir hablando
                </button>
                <button
                  type="button"
                  onClick={closeDialogue}
                  className="flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-sky-500 px-4 py-2.5 text-xs font-bold text-stone-950 hover:bg-sky-400"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TELEVISION NEWS */}
      {activeDialogue === 'tv' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border-2 border-stone-700 bg-[#0D1117] shadow-2xl">
            <div className="flex items-center justify-between bg-red-700 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white">
              <span className="flex items-center gap-1.5">
                <Tv className="h-4 w-4" />
                TELEDIARIO 24H · ÚLTIMA HORA
              </span>
              <span className="font-mono-tabular">EN DIRECTO</span>
            </div>
            <div className="p-5">
              <h2 className="font-display text-xl font-bold leading-snug tracking-wide text-amber-300 sm:text-2xl">
                {newsHeadline}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-stone-300">
                {newsCopy}
              </p>
              <div className="mt-4 rounded border border-red-900/60 bg-red-950/40 px-3 py-2 text-xs font-semibold text-red-200">
                {isSeasonFinale
                  ? 'BOLETÍN FINAL · NO HAY SOSPECHOSOS · TU FAMILIA ESTÁ A SALVO PARA SIEMPRE'
                  : `AVANCE INFORMATIVO · LA POLICÍA REFUERZA LA SEGURIDAD EN ${nextHeist.name.toUpperCase()}`}
              </div>
              <button
                type="button"
                onClick={closeDialogue}
                className="mt-5 w-full rounded-lg bg-stone-100 px-4 py-2.5 text-sm font-bold text-stone-950 hover:bg-white"
              >
                Apagar / Seguir en casa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIVING ROOM ILLUMINATED LEGAL TROPHY CABINET (VISIBLE TO ELENA & LUCAS) */}
      {activeDialogue === 'trophy_cabinet' && (() => {
        const realEstateOwnedCount = Object.values(resolvedPropertyStates).filter(
          (st) => st !== 'available'
        ).length;
        const activeSharesCount = Object.values(resolvedShares).filter((pct) => pct > 0).length;
        const todayStr = new Date().toLocaleDateString('es-ES', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        });

        const legalMedals = [
          {
            id: 'legal_town_owner',
            title: 'Propietario Absoluto de Costa Dorada',
            desc: 'Escritura Total del Pueblo registrada en el Ayuntamiento de Costa Dorada.',
            unlocked: townDeedOwned,
            icon: Crown,
          },
          {
            id: 'legal_real_estate',
            title: 'Magnate Inmobiliario',
            desc: 'Propietario de inmuebles exclusivos en Inmobiliaria Costa.',
            unlocked: realEstateOwnedCount >= 1,
            icon: Home,
          },
          {
            id: 'legal_yacht_captain',
            title: 'Capitán de Yate',
            desc: 'Capitán del Yate de Lujo en Náutica Puerto Azul rumbo a las islas.',
            unlocked: ownedBoats.includes('boat_yacht'),
            icon: Anchor,
          },
          {
            id: 'legal_dolphin_friend',
            title: 'Amigo de los Delfines',
            desc: 'Inmersión inolvidable en familia junto a los delfines de la Reserva Marina.',
            unlocked: divedWithDolphins,
            icon: Waves,
          },
          {
            id: 'legal_entrepreneur',
            title: 'Empresario del Año',
            desc: 'Negocios legales en Calle Mayor y participaciones generando ingresos en el Banco.',
            unlocked: townDeedOwned || ownedBusinesses.length >= 1 || activeSharesCount >= 1,
            icon: Briefcase,
          },
          {
            id: 'legal_happy_family',
            title: 'Familia Feliz',
            desc: 'Hogar familiar cuidado al detalle y momentos inolvidables junto a Elena y Lucas.',
            unlocked:
              ownedHomeUpgrades.length >= 1 ||
              completedHeistsCount >= 2 ||
              townDeedOwned ||
              (engineRef.current?.soccerBall.touches ?? 0) >= 1,
            icon: Heart,
          },
        ];

        // Persist unlock dates in localStorage so each legal medal keeps its date
        let savedDates: Record<string, string> = {};
        try {
          const raw = localStorage.getItem(LEGAL_MEDAL_DATES_KEY);
          if (raw) savedDates = JSON.parse(raw) as Record<string, string>;
          let changed = false;
          for (const m of legalMedals) {
            if (m.unlocked && !savedDates[m.id]) {
              savedDates[m.id] = todayStr;
              changed = true;
            }
          }
          if (changed) {
            localStorage.setItem(LEGAL_MEDAL_DATES_KEY, JSON.stringify(savedDates));
          }
        } catch {
          // Ignore storage error
        }

        const unlockedLegalCount = legalMedals.filter((m) => m.unlocked).length;
        const elenaComment =
          unlockedLegalCount >= 5
            ? '«¡No puedo estar más orgullosa de ti, amor! Cada visita que entra en el salón admira tus logros legales: eres el empresario más querido de Costa Dorada y el mejor padre.»'
            : unlockedLegalCount >= 3
              ? '«¡Qué bonita está quedando esta vitrina en el salón! Me emociona ver cuánto has conseguido de forma legal para nuestra familia.»'
              : '«Aquí iremos colocando todos tus premios y logros legales en el pueblo para que brillen cada día en casa.»';

        const lucasComment =
          unlockedLegalCount >= 5
            ? '«¡Papá, todos mis amigos del cole alucinan cuando ven tu vitrina brillante! Dicen que eres el dueño más genial del pueblo y el mejor capitán de yate.»'
            : unlockedLegalCount >= 3
              ? '«¡Guau, papá, cómo brillan tus medallas en el salón! Cuando sea mayor quiero tener una vitrina igual de chula.»'
              : '«¡Papá, vamos al pueblo y a la playa para llenar toda la vitrina de medallas doradas!»';

        return (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm">
            <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-2 border-amber-400/60 bg-[#14171F] shadow-[0_0_50px_rgba(251,191,36,0.18)]">
              {/* Top Header */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-500/25 bg-gradient-to-r from-[#231C12] via-[#191D26] to-[#231C12] px-4 py-3.5 sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/60 bg-amber-400/20 text-amber-300 shadow">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display truncate text-xl font-bold tracking-wide text-amber-200 sm:text-2xl">
                      VITRINA DE MEDALLAS LEGALES
                    </h2>
                    <p className="text-[11px] font-semibold text-emerald-300">
                      Salón Familiar · {unlockedLegalCount} de {legalMedals.length} trofeos expuestos a Elena y Lucas
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeDialogue}
                  aria-label="Cerrar vitrina"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-400 hover:text-amber-300"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain touch-pan-y px-4 py-4 sm:px-5">
                {/* 6 Legal Medals Grid */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {legalMedals.map((medal) => {
                    const Icon = medal.icon;
                    const unlockDate = savedDates[medal.id] || todayStr;
                    return (
                      <div
                        key={medal.id}
                        className={`flex items-start gap-3 rounded-xl border p-3 transition-all ${
                          medal.unlocked
                            ? 'border-amber-400/70 bg-gradient-to-br from-amber-500/20 via-[#1E1A13] to-stone-900/95 shadow-[0_0_20px_rgba(250,204,21,0.14)]'
                            : 'border-stone-800 bg-black/45 opacity-70'
                        }`}
                      >
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                            medal.unlocked
                              ? 'border-amber-300 bg-gradient-to-br from-amber-300/30 to-yellow-500/20 text-amber-200 shadow-inner'
                              : 'border-stone-700 bg-stone-900 text-stone-500'
                          }`}
                        >
                          {medal.unlocked ? <Icon className="h-5 w-5" /> : <Lock className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3
                            className={`font-display text-sm font-bold leading-snug tracking-wide ${
                              medal.unlocked ? 'text-amber-200' : 'text-stone-400'
                            }`}
                          >
                            {medal.title}
                          </h3>
                          <p className="mt-0.5 text-[11px] leading-snug text-stone-300">
                            {medal.desc}
                          </p>
                          <div className="mt-2">
                            {medal.unlocked ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                <Check className="h-3 w-3" />
                                Desbloqueada · {unlockDate}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md border border-stone-700 bg-stone-900 px-2 py-0.5 text-[10px] font-semibold text-stone-400">
                                Pendiente en el pueblo
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Proud Family Comments from Elena & Lucas */}
                <div className="space-y-2.5 rounded-xl border border-rose-400/35 bg-gradient-to-br from-rose-950/35 via-[#18151B] to-sky-950/30 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Orgullo de tu Familia ante la Vitrina</span>
                  </div>
                  <div className="rounded-lg border border-rose-500/25 bg-black/35 p-2.5">
                    <div className="text-[11px] font-bold text-rose-300">Elena (Tu Pareja)</div>
                    <p className="mt-0.5 text-xs italic leading-relaxed text-stone-200">
                      {elenaComment}
                    </p>
                  </div>
                  <div className="rounded-lg border border-sky-500/25 bg-black/35 p-2.5">
                    <div className="text-[11px] font-bold text-sky-300">Lucas (Tu Hijo)</div>
                    <p className="mt-0.5 text-xs italic leading-relaxed text-stone-200">
                      {lucasComment}
                    </p>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="shrink-0 border-t border-stone-800 bg-[#101319] px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={closeDialogue}
                  className="w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400"
                >
                  Cerrar vitrina
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* SECRET STUDY HIDDEN STASH + 10 MASTER HEIST TROPHIES COLLECTION */}
      {activeDialogue === 'stash' && (() => {
        const completedMasterCount = LEVELS.filter((lvl) => levelRecords[lvl.id]?.completed).length;

        return (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm">
            <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-2 border-emerald-500/45 bg-[#121715] shadow-2xl">
              {/* Top Header */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-emerald-900/50 bg-[#171E1B] px-4 py-3.5 sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/50 bg-emerald-500/15 text-emerald-400">
                    <Vault className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display truncate text-lg font-bold tracking-wide text-stone-100 sm:text-xl">
                      CAJA FUERTE DEL ESTUDIO SECRETO
                    </h2>
                    <p className="flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                      <Lock className="h-3 w-3 shrink-0" />
                      <span className="truncate">Cerrada con llave · Oculta a Lucas para siempre</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeDialogue}
                  aria-label="Cerrar caja fuerte"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-200 hover:border-emerald-400 hover:text-emerald-300"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Interior */}
              <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain touch-pan-y px-4 py-4 sm:px-5">
                {/* Hidden Cash Balance */}
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/35 bg-black/45 px-4 py-3">
                  <div>
                    <span className="block text-xs font-semibold text-stone-300">
                      Dinero oculto en efectivo y lingotes
                    </span>
                    <span className="text-[11px] text-stone-400">
                      A buen recaudo dentro del estudio privado
                    </span>
                  </div>
                  <strong className="font-mono-tabular text-xl font-bold text-emerald-400">
                    ${totalCash.toLocaleString('es-ES')}
                  </strong>
                </div>

                {/* Secret Collection: TROFEOS DE LOS 10 GOLPES MAESTROS */}
                <div className="rounded-xl border border-amber-500/40 bg-gradient-to-b from-[#1B1912] via-[#141715] to-black/60 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Award className="h-4 w-4 text-amber-400" />
                      <h3 className="font-display text-base font-bold tracking-wider text-amber-300">
                        TROFEOS DE LOS 10 GOLPES MAESTROS
                      </h3>
                    </div>
                    <span className="font-mono-tabular rounded-md bg-amber-400 px-2 py-0.5 text-xs font-extrabold text-stone-950">
                      {completedMasterCount} / {LEVELS.length}
                    </span>
                  </div>

                  <p className="mt-2 text-[11px] text-stone-400">
                    Colección secreta de las 10 medallas doradas conmemorativas de cada golpe maestro de la Temporada 1.
                  </p>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {LEVELS.map((lvl) => {
                      const rec = levelRecords[lvl.id];
                      const done = Boolean(rec?.completed);
                      return (
                        <div
                          key={lvl.id}
                          className={`flex items-center gap-2.5 rounded-xl border p-2.5 transition-all ${
                            done
                              ? 'border-amber-400/65 bg-gradient-to-br from-amber-500/20 via-[#221D12] to-stone-950/90 shadow-[0_0_16px_rgba(250,204,21,0.14)]'
                              : 'border-stone-800 bg-black/50 opacity-65'
                          }`}
                        >
                          <div
                            className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-full border-2 ${
                              done
                                ? 'border-yellow-300 bg-gradient-to-br from-amber-300 via-yellow-500 to-amber-700 text-stone-950 shadow-[0_0_12px_rgba(250,204,21,0.45)]'
                                : 'border-stone-700 bg-stone-900 text-stone-500'
                            }`}
                          >
                            {done ? (
                              <>
                                <Trophy className="h-3.5 w-3.5" />
                                <span className="font-mono-tabular text-[9px] font-black leading-none">
                                  #{lvl.index}
                                </span>
                              </>
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`font-display truncate text-xs font-bold tracking-wide ${
                                  done ? 'text-amber-200' : 'text-stone-400'
                                }`}
                              >
                                {lvl.index}. {lvl.name}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px]">
                              <span className="truncate text-stone-400">{lvl.location}</span>
                              {done ? (
                                <strong className="font-mono-tabular shrink-0 text-emerald-300">
                                  ${(rec?.bestCash ?? lvl.baseReward).toLocaleString('es-ES')}
                                </strong>
                              ) : (
                                <span className="shrink-0 text-stone-500">Pendiente</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="shrink-0 border-t border-emerald-900/50 bg-[#141A17] px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={closeDialogue}
                  className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-stone-950 hover:bg-emerald-400"
                >
                  Cerrar caja fuerte
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* SECRET STUDY PLANNING PC · FULL PROPERTIES, FINANCES & MEDALS MONITOR */}
      {activeDialogue === 'study_pc' && (() => {
        const totalLegalMoney = bankDeposit + cleanCash;
        const ownedBizList = TOWN_BUSINESSES.filter(
          (b) => townDeedOwned || ownedBusinesses.includes(b.id)
        );
        const partnerSpecs = Object.values(PARTNER_INVESTMENTS);
        const activePartnerList = partnerSpecs.filter(
          (p) => (resolvedShares[p.id] || 0) > 0
        );
        const ownedRealEstateList = REAL_ESTATE_PROPERTIES.filter(
          (p) => resolvedPropertyStates[p.id] && resolvedPropertyStates[p.id] !== 'available'
        );
        const ownedUpgradesList = HOME_UPGRADES.filter((u) => ownedHomeUpgrades.includes(u.id));
        const ownedBoatsList = NAUTICAL_BOATS.filter((b) => ownedBoats.includes(b.id));
        const unlockedMedalsCount = [
          completedHeistsCount >= 1,
          completedHeistsCount >= totalHeistsCount,
          townDeedOwned,
          ownedRealEstateList.length >= 1,
          ownedBoats.includes('boat_yacht'),
          divedWithDolphins,
        ].filter(Boolean).length;

        return (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm">
            <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-2 border-amber-500/50 bg-[#10141A] shadow-2xl">
              {/* Monitor Header Bar */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800 bg-[#171C24] px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5 text-amber-400">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15">
                    <Laptop className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display truncate text-lg font-bold tracking-wide text-stone-100 sm:text-xl">
                      {isSeasonFinale
                        ? 'ORDENADOR DEL ESTUDIO · CIERRE TEMPORADA 1'
                        : 'ORDENADOR DEL ESTUDIO SECRETO'}
                    </h2>
                    <p className="font-mono-tabular truncate text-[10px] uppercase tracking-widest text-emerald-400">
                      SISTEMA DE PATRIMONIO · {completedHeistsCount}/{totalHeistsCount} GOLPES · {unlockedMedalsCount}/6 MEDALLAS
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeDialogue}
                  aria-label="Cerrar ordenador"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-200 hover:border-amber-400 hover:bg-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Computer Screen Body */}
              <div className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain touch-pan-y px-4 py-4 sm:px-5">
                {/* 1. SEPARATED FINANCES: LEGAL MONEY vs HEIST MONEY */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-emerald-500/45 bg-gradient-to-br from-emerald-950/45 via-[#111917] to-black/60 p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      <span className="flex items-center gap-1.5">
                        <Landmark className="h-3.5 w-3.5 text-sky-400" />
                        DINERO LEGAL DECLARADO
                      </span>
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-200">
                        100% LIMPIO
                      </span>
                    </div>
                    <strong className="font-mono-tabular mt-1.5 block text-2xl font-bold text-emerald-300">
                      ${totalLegalMoney.toLocaleString('es-ES')}
                    </strong>
                    <div className="mt-2 space-y-1 border-t border-emerald-500/20 pt-2 text-[11px] text-stone-300">
                      <div className="flex justify-between">
                        <span>Cuenta oficial en el Banco</span>
                        <span className="font-mono-tabular font-semibold text-sky-300">
                          ${bankDeposit.toLocaleString('es-ES')}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Efectivo limpio en caja</span>
                        <span className="font-mono-tabular font-semibold text-emerald-300">
                          ${cleanCash.toLocaleString('es-ES')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-amber-500/45 bg-gradient-to-br from-amber-950/40 via-[#191611] to-black/60 p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      <span className="flex items-center gap-1.5">
                        <Vault className="h-3.5 w-3.5 text-amber-400" />
                        DINERO DE LOS ATRACOS
                      </span>
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] text-amber-200">
                        OCULTO
                      </span>
                    </div>
                    <strong className="font-mono-tabular mt-1.5 block text-2xl font-bold text-amber-300">
                      ${totalCash.toLocaleString('es-ES')}
                    </strong>
                    <div className="mt-2 space-y-1 border-t border-amber-500/20 pt-2 text-[11px] text-stone-300">
                      <div className="flex justify-between">
                        <span>Efectivo oculto disponible</span>
                        <span className="font-mono-tabular font-semibold text-amber-300">
                          ${totalCash.toLocaleString('es-ES')}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Botín total en {completedHeistsCount} golpes</span>
                        <span className="font-mono-tabular font-semibold text-stone-100">
                          ${totalHeistLootEarned.toLocaleString('es-ES')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. ALL OWNED PROPERTIES & ASSETS REGISTER */}
                <div className="rounded-xl border border-stone-700/80 bg-[#14181F] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-200">
                      <Building2 className="h-4 w-4 text-amber-400" />
                      <span>TODAS TUS PROPIEDADES Y ACTIVOS</span>
                    </div>
                    {townDeedOwned ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/70 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-200">
                        <Crown className="h-3 w-3 text-amber-300" />
                        PROPIETARIO ABSOLUTO DE COSTA DORADA
                      </span>
                    ) : townConcessionOwned ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/60 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-200">
                        CONCESIÓN TURÍSTICA ACTIVA
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    {/* Negocios Calle Mayor */}
                    <div className="rounded-lg border border-stone-800 bg-black/40 p-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        Negocios Calle Mayor ({ownedBizList.length}/{TOWN_BUSINESSES.length})
                      </div>
                      {ownedBizList.length > 0 ? (
                        <ul className="mt-1 space-y-0.5 text-[11px] text-stone-200">
                          {ownedBizList.map((b) => (
                            <li key={b.id} className="flex items-center justify-between gap-2">
                              <span className="truncate">{b.name}</span>
                              <span className="shrink-0 text-[10px] font-semibold text-emerald-400">
                                100%
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-[11px] text-stone-500">Ningún local comprado todavía</p>
                      )}
                    </div>

                    {/* Participaciones Societarias */}
                    <div className="rounded-lg border border-stone-800 bg-black/40 p-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                        Participaciones Societarias ({activePartnerList.length}/{partnerSpecs.length})
                      </div>
                      {activePartnerList.length > 0 ? (
                        <ul className="mt-1 space-y-0.5 text-[11px] text-stone-200">
                          {activePartnerList.map((p) => (
                            <li key={p.id} className="flex items-center justify-between gap-2">
                              <span className="truncate">{p.name}</span>
                              <span className="font-mono-tabular shrink-0 text-[10px] font-bold text-amber-300">
                                {resolvedShares[p.id]}%
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-[11px] text-stone-500">Sin participaciones aún</p>
                      )}
                    </div>

                    {/* Cartera Inmobiliaria */}
                    <div className="rounded-lg border border-stone-800 bg-black/40 p-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                        Inmobiliaria Costa ({ownedRealEstateList.length}/{REAL_ESTATE_PROPERTIES.length})
                      </div>
                      {ownedRealEstateList.length > 0 ? (
                        <ul className="mt-1 space-y-0.5 text-[11px] text-stone-200">
                          {ownedRealEstateList.map((prop) => {
                            const st = resolvedPropertyStates[prop.id];
                            const stLabel =
                              st === 'renting'
                                ? 'Alquiler'
                                : st === 'sold'
                                  ? 'Vendida'
                                  : 'Propia';
                            return (
                              <li key={prop.id} className="flex items-center justify-between gap-2">
                                <span className="truncate">{prop.name}</span>
                                <span
                                  className={`shrink-0 text-[10px] font-semibold ${
                                    st === 'renting'
                                      ? 'text-emerald-400'
                                      : st === 'sold'
                                        ? 'text-sky-300'
                                        : 'text-amber-300'
                                  }`}
                                >
                                  {stLabel}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="mt-1 text-[11px] text-stone-500">Sin propiedades inmobiliarias aún</p>
                      )}
                    </div>

                    {/* Casa Familiar y Flota */}
                    <div className="rounded-lg border border-stone-800 bg-black/40 p-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-purple-300">
                        Casa Familiar & Flota ({ownedUpgradesList.length + ownedBoatsList.length})
                      </div>
                      {ownedUpgradesList.length + ownedBoatsList.length > 0 ? (
                        <ul className="mt-1 space-y-0.5 text-[11px] text-stone-200">
                          {ownedUpgradesList.map((u) => (
                            <li key={u.id} className="truncate text-stone-200">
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
                        <p className="mt-1 text-[11px] text-stone-500">Sin muebles de lujo ni barcos aún</p>
                      )}
                    </div>
                  </div>

                  {/* Medals quick strip */}
                  <div className="mt-2.5 flex items-center justify-between rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px]">
                    <span className="flex items-center gap-1.5 font-semibold text-amber-200">
                      <Trophy className="h-3.5 w-3.5 text-amber-400" />
                      Medallas y Logros desbloqueados
                    </span>
                    <strong className="font-mono-tabular text-amber-300">
                      {unlockedMedalsCount} / 6
                    </strong>
                  </div>
                </div>

                {/* 3. NEXT MISSION OR SEASON FINALE BRIEFING */}
                {isSeasonFinale ? (
                  <div className="rounded-xl border border-amber-400/50 bg-gradient-to-r from-amber-500/15 via-emerald-500/10 to-amber-500/15 p-3.5 text-xs leading-relaxed text-stone-200">
                    <div className="font-display text-sm font-bold tracking-wide text-amber-300">
                      ¡10 DE 10 GOLPES COMPLETADOS · RETIRADA DEFINITIVA!
                    </div>
                    <p className="mt-1">
                      Has superado los {totalHeistsCount} golpes de la Temporada 1 y blindado el futuro legal de Elena y Lucas. Pulsa abajo para ver el resumen completo de tu fortuna, propiedades y medallas.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-stone-700 bg-black/50 p-3.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                      Próximo contrato encriptado · Nivel {nextHeist.index} · {nextHeist.difficulty}
                    </div>
                    <div className="font-display mt-0.5 text-lg font-bold text-stone-100">
                      {nextHeist.name}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-stone-400">
                      <span>{nextHeist.location}</span>
                      <strong className="font-mono-tabular text-amber-300">
                        Botín: ${nextHeist.baseReward.toLocaleString('es-ES')}
                      </strong>
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Footer Actions */}
              <div className="flex shrink-0 flex-col gap-2 border-t border-stone-800 bg-[#14181F] px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => {
                    heistAudio.playTerminalComplete();
                    onContinueNextHeist();
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold tracking-wide text-stone-950 shadow-lg hover:bg-amber-400"
                >
                  <span>
                    {isSeasonFinale
                      ? 'VER FINAL: ¡TEMPORADA 1 COMPLETADA (10/10)!'
                      : 'PLANIFICAR SIGUIENTE GOLPE'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={closeDialogue}
                  className="rounded-lg border border-stone-700 bg-stone-800 px-4 py-2 text-xs font-semibold text-stone-300 hover:bg-stone-700"
                >
                  Seguir disfrutando en casa y el pueblo
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TOWN BUSINESS PURCHASE / LEGALIZATION MODAL (COMPACT SCROLL + X CLOSE) */}
      {activeBiz && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-[#181B20] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800 px-5 py-3.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-amber-400">
                <Building2 className="h-5 w-5 shrink-0" />
                <h2 className="font-display truncate text-xl font-bold tracking-wide text-stone-100">
                  {activeBiz.name.toUpperCase()}
                </h2>
                {townDeedOwned && (
                  <span className="rounded-md border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-200">
                    100% DE TU PROPIEDAD
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={closeDialogue}
                aria-label="Cerrar"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-4">
              <p className="text-xs leading-relaxed text-stone-400">{activeBiz.subtitle}</p>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-stone-800 bg-black/40 p-3">
                  <div className="text-stone-400">Dinero oculto</div>
                  <strong className="font-mono-tabular mt-0.5 block text-base text-amber-300">
                    ${totalCash.toLocaleString('es-ES')}
                  </strong>
                </div>
                <div className="rounded-lg border border-stone-800 bg-black/40 p-3">
                  <div className="text-stone-400">Dinero limpio</div>
                  <strong className="font-mono-tabular mt-0.5 block text-base text-emerald-400">
                    ${cleanCash.toLocaleString('es-ES')}
                  </strong>
                </div>
              </div>

              {townNotice && (
                <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-xs font-semibold text-emerald-200">
                  {townNotice}
                </div>
              )}

              {!activeBizOwned ? (
                <div className="mt-3 rounded-xl border border-stone-700 bg-stone-900/70 p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-stone-300">Precio de compra del local</span>
                    <strong className="font-mono-tabular text-lg text-amber-400">
                      ${activeBiz.price.toLocaleString('es-ES')}
                    </strong>
                  </div>
                  <p className="mt-1.5 text-xs text-stone-400">
                    Una vez comprado, podrás facturar ingresos legales y transformar dinero oculto en dinero limpio (+${activeBiz.launderBonus.toLocaleString('es-ES')} de beneficio extra por operación).
                  </p>
                  <button
                    type="button"
                    disabled={totalCash < activeBiz.price}
                    onClick={() => {
                      onBuyBusiness(activeBiz.id, activeBiz.price);
                      heistAudio.playTerminalComplete();
                      setTownNotice(`¡Has comprado ${activeBiz.name}! Ya es tuyo y está abierto al público.`);
                    }}
                    className={`mt-4 w-full rounded-lg px-4 py-2.5 text-sm font-bold transition-colors ${
                      totalCash >= activeBiz.price
                        ? 'bg-amber-600 text-stone-950 hover:bg-amber-500'
                        : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                    }`}
                  >
                    {totalCash >= activeBiz.price
                      ? `Comprar Negocio ($${activeBiz.price.toLocaleString('es-ES')})`
                      : 'No tienes suficiente dinero oculto'}
                  </button>
                </div>
              ) : (
                <div className="mt-3 rounded-xl border border-emerald-700/40 bg-emerald-950/20 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    TU NEGOCIO · EN FUNCIONAMIENTO
                  </div>
                  <p className="mt-1 text-xs text-stone-300">
                    Declara ventas diarias para legalizar <strong className="text-amber-300">${activeBiz.launderBatch.toLocaleString('es-ES')}</strong> ocultos y obtener <strong className="text-emerald-300">+${(activeBiz.launderBatch + activeBiz.launderBonus).toLocaleString('es-ES')}</strong> limpios (incluye +${activeBiz.launderBonus.toLocaleString('es-ES')} de beneficio comercial).
                  </p>
                  <button
                    type="button"
                    disabled={totalCash < activeBiz.launderBatch}
                    onClick={() => {
                      onLaunderCash(activeBiz.launderBatch, activeBiz.launderBonus);
                      heistAudio.playKeycardPickup();
                      setTownNotice(
                        `Has legalizado $${activeBiz.launderBatch.toLocaleString('es-ES')} + $${activeBiz.launderBonus.toLocaleString('es-ES')} de beneficio en caja.`
                      );
                    }}
                    className={`mt-4 w-full rounded-lg px-4 py-2.5 text-sm font-bold transition-colors ${
                      totalCash >= activeBiz.launderBatch
                        ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                        : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                    }`}
                  >
                    {totalCash >= activeBiz.launderBatch
                      ? `Legalizar $${activeBiz.launderBatch.toLocaleString('es-ES')} (+$${activeBiz.launderBonus.toLocaleString('es-ES')} extra)`
                      : `Necesitas $${activeBiz.launderBatch.toLocaleString('es-ES')} ocultos`}
                  </button>
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-stone-800 bg-[#14171B] px-5 py-3">
              <button
                type="button"
                onClick={closeDialogue}
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-bold text-stone-100 hover:bg-stone-700"
              >
                Salir a la calle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOWN BANK MODAL */}
      {activeDialogue === 'town_bank' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-sky-500/40 bg-[#151A22] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5 text-sky-400">
                <Landmark className="h-5 w-5 shrink-0" />
                <h2 className="font-display truncate text-xl font-bold tracking-wide text-stone-100">
                  BANCO DEL PUEBLO · CUENTA FAMILIAR
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDialogue}
                aria-label="Cerrar"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-4">
              <p className="text-xs leading-relaxed text-stone-400">
                Solo puedes ingresar en el banco dinero ya legalizado a través de tus negocios del pueblo.
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-stone-800 bg-black/40 p-3">
                  <div className="text-stone-400">Dinero limpio en mano</div>
                  <strong className="font-mono-tabular mt-0.5 block text-base text-emerald-400">
                    ${cleanCash.toLocaleString('es-ES')}
                  </strong>
                </div>
                <div className="rounded-lg border border-sky-900/50 bg-black/40 p-3">
                  <div className="text-stone-400">Saldo oficial en Banco</div>
                  <strong className="font-mono-tabular mt-0.5 block text-base text-sky-300">
                    ${bankDeposit.toLocaleString('es-ES')}
                  </strong>
                </div>
              </div>

              {townNotice && (
                <div className="mt-3 rounded-lg border border-sky-500/40 bg-sky-950/50 px-3 py-2 text-xs font-semibold text-sky-200">
                  {townNotice}
                </div>
              )}

              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={cleanCash < 100000}
                  onClick={() => {
                    onDepositToBank(100000);
                    heistAudio.playTerminalComplete();
                    setTownNotice('Ingresados $100.000 limpios en tu cuenta del Banco del Pueblo.');
                  }}
                  className={`w-full rounded-lg px-4 py-2.5 text-xs font-bold ${
                    cleanCash >= 100000
                      ? 'bg-sky-500 text-stone-950 hover:bg-sky-400'
                      : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                  }`}
                >
                  Ingresar $100.000 en la cuenta
                </button>
                <button
                  type="button"
                  disabled={cleanCash <= 0}
                  onClick={() => {
                    const amt = cleanCash;
                    onDepositToBank(amt);
                    heistAudio.playTerminalComplete();
                    setTownNotice(`Ingresados $${amt.toLocaleString('es-ES')} en tu cuenta oficial.`);
                  }}
                  className={`w-full rounded-lg px-4 py-2.5 text-sm font-bold ${
                    cleanCash > 0
                      ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                      : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                  }`}
                >
                  Ingresar todo el dinero limpio (${cleanCash.toLocaleString('es-ES')})
                </button>
              </div>

              {/* Town Tourist Concession Ownership (Ayuntamiento / Dueño de Costa Dorada) */}
              <div
                className={`mt-4 rounded-xl border p-3.5 ${
                  townConcessionOwned
                    ? 'border-amber-400/70 bg-amber-950/35'
                    : 'border-amber-500/45 bg-black/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                    <Crown className="h-4 w-4 text-amber-400" />
                    Ayuntamiento · {TOWN_CONCESSION_SPEC.name}
                  </span>
                  {townConcessionOwned && (
                    <span className="rounded bg-amber-500/25 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                      ACTIVO
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-stone-300">
                  Conviértete en el dueño oficial de la zona turística de Costa Dorada y las islas: cobra{' '}
                  <strong className="text-emerald-300">
                    +${TOWN_CONCESSION_SPEC.cycleDividend.toLocaleString('es-ES')}/ciclo
                  </strong>{' '}
                  y duplica (<strong className="text-amber-300">×2</strong>) las ventas turísticas en playa y puerto.
                </p>
                {townConcessionOwned ? (
                  <div className="mt-2.5 flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-200">
                    <Check className="h-4 w-4" />
                    DUEÑO OFICIAL DE COSTA DORADA (×2 TURISMO)
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={bankDeposit + cleanCash < TOWN_CONCESSION_SPEC.price}
                    onClick={() => {
                      onBuyTownConcession?.(TOWN_CONCESSION_SPEC.price);
                      heistAudio.playVictoryFanfare();
                      setTownNotice(
                        '¡Enhorabuena! Eres el Dueño Oficial de Costa Dorada y sus Islas Turísticas.'
                      );
                    }}
                    className={`mt-3 w-full rounded-lg px-4 py-2.5 text-xs font-bold ${
                      bankDeposit + cleanCash >= TOWN_CONCESSION_SPEC.price
                        ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                        : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                    }`}
                  >
                    {bankDeposit + cleanCash >= TOWN_CONCESSION_SPEC.price
                      ? `Comprar Concesión ($${TOWN_CONCESSION_SPEC.price.toLocaleString('es-ES')} limpios)`
                      : `Necesitas $${TOWN_CONCESSION_SPEC.price.toLocaleString('es-ES')} en Banco o limpio`}
                  </button>
                )}
              </div>

              {/* Partner Dividend & Real Estate Rental Portfolio Summary */}
              <div className="mt-4 rounded-xl border border-emerald-700/35 bg-black/40 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-emerald-300">
                    <Briefcase className="h-3.5 w-3.5" />
                    Dividendos y Rentas al Banco
                  </span>
                  <strong className="font-mono-tabular text-sky-300">
                    +$
                    {(
                      (Object.keys(PARTNER_INVESTMENTS) as InvestBizId[]).reduce(
                        (s, k) =>
                          s + Math.round((PARTNER_INVESTMENTS[k].dividendAt100 * (resolvedShares[k] || 0)) / 100),
                        0
                      ) +
                      REAL_ESTATE_PROPERTIES.reduce(
                        (s, p) => (resolvedPropertyStates[p.id] === 'renting' ? s + p.rentPerCycle : s),
                        0
                      ) +
                      (townDeedOwned
                        ? TOWN_TOTAL_DEED_SPEC.cycleDividend
                        : townConcessionOwned
                          ? TOWN_CONCESSION_SPEC.cycleDividend
                          : 0)
                    ).toLocaleString('es-ES')}
                    /ciclo
                  </strong>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                  {(Object.keys(PARTNER_INVESTMENTS) as InvestBizId[]).map((key) => {
                    const spec = PARTNER_INVESTMENTS[key];
                    const pct = resolvedShares[key] || 0;
                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between rounded-md border border-stone-800 bg-stone-900/80 px-2.5 py-1.5"
                      >
                        <span className="truncate text-stone-300">{spec.shortName}</span>
                        <strong
                          className={`ml-1.5 font-mono-tabular ${
                            pct > 0 ? 'text-emerald-300' : 'text-stone-500'
                          }`}
                        >
                          {pct}%
                        </strong>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex items-center justify-between rounded-md border border-sky-900/50 bg-stone-900/80 px-2.5 py-1.5 text-[11px]">
                  <span className="text-stone-300">
                    Alquileres Inmobiliaria ({REAL_ESTATE_PROPERTIES.filter((p) => resolvedPropertyStates[p.id] === 'renting').length}/4)
                  </span>
                  <strong className="font-mono-tabular text-sky-300">
                    +$
                    {REAL_ESTATE_PROPERTIES.reduce(
                      (s, p) => (resolvedPropertyStates[p.id] === 'renting' ? s + p.rentPerCycle : s),
                      0
                    ).toLocaleString('es-ES')}
                  </strong>
                </div>
              </div>
            </div>

            <div className="shrink-0 border-t border-stone-800 bg-[#12161C] px-5 py-3">
              <button
                type="button"
                onClick={closeDialogue}
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-bold text-stone-100 hover:bg-stone-700"
              >
                Salir a la calle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOUTIQUE ELEGANTE (CLOTHING SHOP — COMPACT SCROLL + INSTANT EQUIP) */}
      {!paused && activeDialogue === 'shop_boutique' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-pink-500/40 bg-[#1B1620] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800/80 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2 text-pink-400">
                <Shirt className="h-5 w-5 shrink-0" />
                <h2 className="font-display truncate text-lg font-bold tracking-wide text-stone-100 sm:text-xl">
                  BOUTIQUE ELEGANTE
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-tabular rounded-md border border-sky-700/50 bg-black/45 px-2.5 py-1 text-xs font-bold text-sky-300">
                  ${(bankDeposit + cleanCash).toLocaleString('es-ES')}
                </span>
                <button
                  type="button"
                  onClick={closeDialogue}
                  aria-label="Cerrar Boutique"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-3.5">
              <p className="text-xs leading-relaxed text-stone-400">
                Compra trajes exclusivos con tu dinero limpio y cámbiate de ropa al instante para lucirlo por el pueblo y la costa.
              </p>

              {townNotice && (
                <div className="mt-3 rounded-lg border border-pink-500/40 bg-pink-950/50 px-3 py-2 text-xs font-semibold text-pink-200">
                  {townNotice}
                </div>
              )}

              <div className="mt-3 space-y-2.5">
                {TOWN_OUTFITS.map((outfit) => {
                  const isOwned = ownedOutfits.includes(outfit.id);
                  const isEquipped = equippedOutfit === outfit.id;
                  const cleanFunds = bankDeposit + cleanCash;
                  const canBuy = cleanFunds >= outfit.price;
                  return (
                    <div
                      key={outfit.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                        isEquipped
                          ? 'border-pink-400/70 bg-pink-950/35'
                          : 'border-stone-800 bg-black/40'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/25 shadow-inner"
                          style={{
                            background: `linear-gradient(135deg, ${outfit.swatchPrimary} 55%, ${outfit.swatchSecondary} 100%)`,
                          }}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-stone-100">
                            {outfit.name}
                          </div>
                          <div className="line-clamp-1 text-[11px] text-stone-400">
                            {outfit.subtitle}
                          </div>
                        </div>
                      </div>

                      {isEquipped ? (
                        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-pink-400/50 bg-pink-500/25 px-3 py-1.5 text-xs font-bold text-pink-200">
                          <Check className="h-3.5 w-3.5" />
                          Puesto
                        </span>
                      ) : isOwned ? (
                        <button
                          type="button"
                          onClick={() => {
                            onEquipOutfit(outfit.id);
                            heistAudio.playKeycardPickup();
                            setTownNotice(`Te has equipado: ${outfit.name}. ¡Mira el cambio en tu personaje!`);
                          }}
                          className="shrink-0 rounded-lg border border-pink-500/40 bg-stone-800 px-3 py-1.5 text-xs font-bold text-pink-200 hover:bg-stone-700"
                        >
                          Equipar
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => {
                            onBuyOutfit(outfit.id, outfit.price);
                            heistAudio.playTerminalComplete();
                            setTownNotice(`¡Has comprado y estrenado ${outfit.name}!`);
                          }}
                          className={`shrink-0 rounded-lg px-3 py-1.5 font-mono-tabular text-xs font-bold ${
                            canBuy
                              ? 'bg-pink-500 text-stone-950 hover:bg-pink-400'
                              : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                          }`}
                        >
                          ${outfit.price.toLocaleString('es-ES')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0 border-t border-stone-800 bg-[#15111A] px-5 py-3">
              <button
                type="button"
                onClick={closeDialogue}
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-bold text-stone-100 hover:bg-stone-700"
              >
                Salir a la calle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MUEBLES & HOGAR (COMPACT SCROLL + LARGE X CLOSE + STICKY SALIR BUTTON) */}
      {!paused && activeDialogue === 'shop_furniture' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-[#1D1914] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800/80 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2 text-amber-400">
                <Sofa className="h-5 w-5 shrink-0" />
                <h2 className="font-display truncate text-lg font-bold tracking-wide text-stone-100 sm:text-xl">
                  MUEBLES & HOGAR
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-tabular rounded-md border border-sky-700/50 bg-black/45 px-2.5 py-1 text-xs font-bold text-sky-300">
                  ${(bankDeposit + cleanCash).toLocaleString('es-ES')}
                </span>
                <button
                  type="button"
                  onClick={closeDialogue}
                  aria-label="Cerrar Muebles y Hogar"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-100 hover:bg-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-3.5">
              <p className="text-xs leading-relaxed text-stone-400">
                Mejora tu casa familiar con dinero limpio. Cada compra aparece al instante en tu hogar.
              </p>

              {townNotice && (
                <div className="mt-3 rounded-lg border border-amber-500/40 bg-amber-950/50 px-3 py-2 text-xs font-semibold text-amber-200">
                  {townNotice}
                </div>
              )}

              <div className="mt-3 space-y-2.5">
                {HOME_UPGRADES.map((upg) => {
                  const isOwned = ownedHomeUpgrades.includes(upg.id);
                  const cleanFunds = bankDeposit + cleanCash;
                  const canBuy = cleanFunds >= upg.price;
                  return (
                    <div
                      key={upg.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                        isOwned
                          ? 'border-emerald-500/45 bg-emerald-950/25'
                          : 'border-stone-800 bg-black/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: upg.accent }}
                          />
                          <span className="truncate text-sm font-bold text-stone-100">
                            {upg.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-stone-400">{upg.subtitle}</div>
                        <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300/80">
                          Instalación: {upg.locationLabel}
                        </div>
                      </div>

                      {isOwned ? (
                        <span className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-300">
                          <Check className="h-3.5 w-3.5" />
                          En casa
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => {
                            onBuyHomeUpgrade(upg.id, upg.price);
                            heistAudio.playTerminalComplete();
                            setTownNotice(`¡Instalado en tu casa: ${upg.name}!`);
                          }}
                          className={`shrink-0 rounded-lg px-3 py-1.5 font-mono-tabular text-xs font-bold ${
                            canBuy
                              ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                              : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                          }`}
                        >
                          ${upg.price.toLocaleString('es-ES')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0 border-t border-stone-800 bg-[#17130F] px-5 py-3">
              <button
                type="button"
                onClick={closeDialogue}
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-bold text-stone-100 hover:bg-stone-700"
              >
                Salir a la calle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUPERMERCADO EL FARO */}
      {!paused && activeDialogue === 'shop_supermarket' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-emerald-500/40 bg-[#121D18] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800/80 px-5 py-3.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-emerald-400">
                <ShoppingBag className="h-5 w-5 shrink-0" />
                <h2 className="font-display truncate text-lg font-bold tracking-wide text-stone-100 sm:text-xl">
                  SUPERMERCADO EL FARO
                </h2>
                {townDeedOwned && (
                  <span className="rounded-md border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-200">
                    100% DE TU PROPIEDAD
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-tabular rounded-md border border-sky-700/50 bg-black/45 px-2.5 py-1 text-xs font-bold text-sky-300">
                  ${(bankDeposit + cleanCash).toLocaleString('es-ES')}
                </span>
                <button
                  type="button"
                  onClick={closeDialogue}
                  aria-label="Cerrar Supermercado"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-100 hover:bg-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-3.5">
              <p className="text-xs leading-relaxed text-stone-400">
                Compra comida, bebidas y cestas de picnic para disfrutar en familia en la Playa Familiar.
              </p>

              {townNotice && (
                <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-xs font-semibold text-emerald-200">
                  {townNotice}
                </div>
              )}

              <div className="mt-3 space-y-2.5">
                {/* Partner Investment Section for Supermercado El Faro */}
                <div className="rounded-xl border border-emerald-500/40 bg-black/45 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                      <Briefcase className="h-3.5 w-3.5" />
                      Invertir como Socio
                    </span>
                    <strong className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono-tabular text-[11px] text-emerald-200">
                      {resolvedShares.supermarket}% tuyo
                    </strong>
                  </div>
                  <p className="mt-1 text-[11px] text-stone-400">
                    Cobra dividendos automáticos en el Banco y por cada turista que compre helados o comida.
                  </p>
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {([25, 50, 100] as const).map((tier) => {
                      const cur = resolvedShares.supermarket;
                      const owned = cur >= tier;
                      const cost = getPartnerUpgradeCost('supermarket', cur, tier);
                      const canBuy = !owned && bankDeposit + cleanCash >= cost;
                      const div = Math.round((PARTNER_INVESTMENTS.supermarket.dividendAt100 * tier) / 100);
                      return (
                        <button
                          key={tier}
                          type="button"
                          disabled={owned || !canBuy}
                          onClick={() => {
                            onBuyPartnerShare?.('supermarket', tier, cost);
                            heistAudio.playVictoryFanfare();
                            setTownNotice(
                              `¡Ahora eres socio del ${tier}% de Supermercado El Faro (+$${div.toLocaleString('es-ES')} por ciclo en Banco)!`
                            );
                          }}
                          className={`flex flex-col items-center rounded-lg border p-2 text-center ${
                            owned
                              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                              : canBuy
                                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25'
                                : 'cursor-not-allowed border-stone-800 bg-black/35 text-stone-500'
                          }`}
                        >
                          <span className="font-display text-base font-bold">{tier}%</span>
                          <span className="font-mono-tabular text-[10px]">
                            {owned ? 'Activo' : `$${cost.toLocaleString('es-ES')}`}
                          </span>
                          <span className="text-[10px] text-sky-300">+${div.toLocaleString('es-ES')}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Compras para la Familia
                </div>
                {SUPERMARKET_ITEMS.map((item) => {
                  const qty = supermarketItems[item.id] || 0;
                  const cleanFunds = bankDeposit + cleanCash;
                  const canBuy = cleanFunds >= item.price;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-stone-800 bg-black/40 p-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.accent }}
                          />
                          <span className="truncate text-sm font-bold text-stone-100">
                            {item.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-stone-400">{item.subtitle}</div>
                        {qty > 0 && (
                          <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                            En tu cesta familiar: ×{qty}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => {
                          onBuySupermarketItem?.(item.id, item.price);
                          heistAudio.playCoinPickup();
                          setTownNotice(`¡Comprado ${item.name}! Ya puedes disfrutarlo con tu familia en la playa.`);
                        }}
                        className={`shrink-0 rounded-lg px-3 py-1.5 font-mono-tabular text-xs font-bold ${
                          canBuy
                            ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                            : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                        }`}
                      >
                        ${item.price.toLocaleString('es-ES')}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0 border-t border-stone-800 bg-[#0F1713] px-5 py-3">
              <button
                type="button"
                onClick={closeDialogue}
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-bold text-stone-100 hover:bg-stone-700"
              >
                Salir a la calle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HOTEL & RESORT COSTA DORADA */}
      {!paused && activeDialogue === 'hotel_resort' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-sky-400/40 bg-[#121A24] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800/80 px-5 py-3.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-sky-300">
                <Hotel className="h-5 w-5 shrink-0" />
                <h2 className="font-display truncate text-lg font-bold tracking-wide text-stone-100 sm:text-xl">
                  HOTEL COSTA DORADA
                </h2>
                {townDeedOwned && (
                  <span className="rounded-md border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-200">
                    100% DE TU PROPIEDAD
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-tabular rounded-md border border-sky-700/50 bg-black/45 px-2.5 py-1 text-xs font-bold text-sky-300">
                  ${(bankDeposit + cleanCash).toLocaleString('es-ES')}
                </span>
                <button
                  type="button"
                  onClick={closeDialogue}
                  aria-label="Cerrar Hotel"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-100 hover:bg-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-3.5">
              <p className="text-xs leading-relaxed text-stone-400">
                Reserva suites privadas frente al mar o conviértete en socio (25%, 50%, 100%) del Resort para cobrar dividendos automáticos en el Banco.
              </p>

              {townNotice && (
                <div className="mt-3 rounded-lg border border-sky-500/40 bg-sky-950/50 px-3 py-2 text-xs font-semibold text-sky-200">
                  {townNotice}
                </div>
              )}

              <div className="mt-3 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  <span>Participación como Socio</span>
                  <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono-tabular text-sky-200">
                    {resolvedShares.hotel}% tuyo
                  </span>
                </div>
                <div
                  className={`rounded-xl border p-3.5 ${
                    resolvedShares.hotel > 0
                      ? 'border-emerald-500/50 bg-emerald-950/25'
                      : 'border-amber-500/40 bg-black/45'
                  }`}
                >
                  <p className="text-[11px] text-stone-300">
                    Los turistas y huéspedes generan ingresos directos en tu Banco cada visita más dividendos periódicos.
                  </p>
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {([25, 50, 100] as const).map((tier) => {
                      const cur = resolvedShares.hotel;
                      const owned = cur >= tier;
                      const cost = getPartnerUpgradeCost('hotel', cur, tier);
                      const canBuy = !owned && bankDeposit + cleanCash >= cost;
                      const div = Math.round((PARTNER_INVESTMENTS.hotel.dividendAt100 * tier) / 100);
                      return (
                        <button
                          key={tier}
                          type="button"
                          disabled={owned || !canBuy}
                          onClick={() => {
                            if (onBuyPartnerShare) {
                              onBuyPartnerShare('hotel', tier, cost);
                            } else {
                              onBuyHotelShare?.(cost);
                            }
                            heistAudio.playVictoryFanfare();
                            setTownNotice(
                              `¡Ya eres socio del ${tier}% del Hotel Costa Dorada (+$${div.toLocaleString('es-ES')} por ciclo en Banco)!`
                            );
                          }}
                          className={`flex flex-col items-center rounded-lg border p-2 text-center ${
                            owned
                              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                              : canBuy
                                ? 'border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                                : 'cursor-not-allowed border-stone-800 bg-black/35 text-stone-500'
                          }`}
                        >
                          <span className="font-display text-base font-bold">{tier}%</span>
                          <span className="font-mono-tabular text-[10px]">
                            {owned ? 'Activo' : `$${cost.toLocaleString('es-ES')}`}
                          </span>
                          <span className="text-[10px] text-sky-300">+${div.toLocaleString('es-ES')}</span>
                        </button>
                      );
                    })}
                  </div>

                  {resolvedShares.hotel > 0 && (
                    <button
                      type="button"
                      disabled={totalCash < HOTEL_SHARE_SPEC.launderBatch}
                      onClick={() => {
                        onLaunderCash(HOTEL_SHARE_SPEC.launderBatch, HOTEL_SHARE_SPEC.launderBonus);
                        heistAudio.playKeycardPickup();
                        setTownNotice(
                          `Declarados $${HOTEL_SHARE_SPEC.launderBatch.toLocaleString('es-ES')} + $${HOTEL_SHARE_SPEC.launderBonus.toLocaleString('es-ES')} extra en el Hotel.`
                        );
                      }}
                      className={`mt-3 w-full rounded-lg px-4 py-2 text-xs font-bold ${
                        totalCash >= HOTEL_SHARE_SPEC.launderBatch
                          ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                          : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                      }`}
                    >
                      {totalCash >= HOTEL_SHARE_SPEC.launderBatch
                        ? `Facturar $${HOTEL_SHARE_SPEC.launderBatch.toLocaleString('es-ES')} ocultos (+$${HOTEL_SHARE_SPEC.launderBonus.toLocaleString('es-ES')})`
                        : `Necesitas $${HOTEL_SHARE_SPEC.launderBatch.toLocaleString('es-ES')} ocultos`}
                    </button>
                  )}
                </div>

                <div className="pt-1 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  Suites para la Familia
                </div>
                {HOTEL_SUITES.map((suite) => {
                  const isOwned = ownedHotelSuites.includes(suite.id);
                  const canBuy = bankDeposit + cleanCash >= suite.price;
                  return (
                    <div
                      key={suite.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                        isOwned
                          ? 'border-sky-400/50 bg-sky-950/30'
                          : 'border-stone-800 bg-black/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-stone-100">
                          {suite.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-stone-400">{suite.subtitle}</div>
                      </div>
                      {isOwned ? (
                        <span className="flex shrink-0 items-center gap-1 rounded-lg bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-300">
                          <Check className="h-3.5 w-3.5" />
                          Reservada
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => {
                            onBookHotelSuite?.(suite.id, suite.price);
                            heistAudio.playTerminalComplete();
                            setTownNotice(`¡Has reservado ${suite.name} para Elena y Lucas!`);
                          }}
                          className={`shrink-0 rounded-lg px-3 py-1.5 font-mono-tabular text-xs font-bold ${
                            canBuy
                              ? 'bg-sky-500 text-stone-950 hover:bg-sky-400'
                              : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                          }`}
                        >
                          ${suite.price.toLocaleString('es-ES')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0 border-t border-stone-800 bg-[#0E151D] px-5 py-3">
              <button
                type="button"
                onClick={closeDialogue}
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-bold text-stone-100 hover:bg-stone-700"
              >
                Salir a la calle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TIENDA NÁUTICA PUERTO AZUL (BOATS, MARINE GEAR & MARINA PARTNER SHARE) */}
      {!paused && activeDialogue === 'shop_nautical' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-cyan-400/40 bg-[#0F1A24] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800/80 px-5 py-3.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-cyan-300">
                <Anchor className="h-5 w-5 shrink-0" />
                <h2 className="font-display truncate text-lg font-bold tracking-wide text-stone-100 sm:text-xl">
                  NÁUTICA PUERTO AZUL
                </h2>
                {townDeedOwned && (
                  <span className="rounded-md border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-200">
                    100% DE TU PROPIEDAD
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-tabular rounded-md border border-sky-700/50 bg-black/45 px-2.5 py-1 text-xs font-bold text-sky-300">
                  ${(bankDeposit + cleanCash).toLocaleString('es-ES')}
                </span>
                <button
                  type="button"
                  onClick={closeDialogue}
                  aria-label="Cerrar Tienda Náutica"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-100 hover:bg-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-3.5">
              <p className="text-xs leading-relaxed text-stone-400">
                Compra tu propio barco o invierte como socio del Puerto Deportivo (25%, 50%, 100%) para cobrar por los alquileres de motos de agua y barcos.
              </p>

              {townNotice && (
                <div className="mt-3 rounded-lg border border-cyan-500/40 bg-cyan-950/50 px-3 py-2 text-xs font-semibold text-cyan-200">
                  {townNotice}
                </div>
              )}

              <div className="mt-3 space-y-2.5">
                {/* Partner Investment Section for Puerto Deportivo & Náutica */}
                <div className="rounded-xl border border-cyan-500/40 bg-black/45 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
                      <Briefcase className="h-3.5 w-3.5" />
                      Invertir en el Puerto Deportivo
                    </span>
                    <strong className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono-tabular text-[11px] text-cyan-200">
                      {resolvedShares.marina}% tuyo
                    </strong>
                  </div>
                  <p className="mt-1 text-[11px] text-stone-400">
                    Cada turista que alquile moto de agua, barco o equipo de buceo en el muelle ingresa beneficios en tu Banco.
                  </p>
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {([25, 50, 100] as const).map((tier) => {
                      const cur = resolvedShares.marina;
                      const owned = cur >= tier;
                      const cost = getPartnerUpgradeCost('marina', cur, tier);
                      const canBuy = !owned && bankDeposit + cleanCash >= cost;
                      const div = Math.round((PARTNER_INVESTMENTS.marina.dividendAt100 * tier) / 100);
                      return (
                        <button
                          key={tier}
                          type="button"
                          disabled={owned || !canBuy}
                          onClick={() => {
                            onBuyPartnerShare?.('marina', tier, cost);
                            heistAudio.playVictoryFanfare();
                            setTownNotice(
                              `¡Ahora eres socio del ${tier}% del Puerto Deportivo (+$${div.toLocaleString('es-ES')} por ciclo en Banco)!`
                            );
                          }}
                          className={`flex flex-col items-center rounded-lg border p-2 text-center ${
                            owned
                              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                              : canBuy
                                ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25'
                                : 'cursor-not-allowed border-stone-800 bg-black/35 text-stone-500'
                          }`}
                        >
                          <span className="font-display text-base font-bold">{tier}%</span>
                          <span className="font-mono-tabular text-[10px]">
                            {owned ? 'Activo' : `$${cost.toLocaleString('es-ES')}`}
                          </span>
                          <span className="text-[10px] text-sky-300">+${div.toLocaleString('es-ES')}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-1 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  Embarcaciones Privadas
                </div>
                {NAUTICAL_BOATS.map((boat) => {
                  const isOwned = ownedBoats.includes(boat.id);
                  const isEquipped = equippedBoat === boat.id;
                  const canBuy = bankDeposit + cleanCash >= boat.price;
                  return (
                    <div
                      key={boat.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                        isEquipped
                          ? 'border-cyan-400/70 bg-cyan-950/35'
                          : 'border-stone-800 bg-black/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: boat.accent }}
                          />
                          <span className="truncate text-sm font-bold text-stone-100">
                            {boat.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-stone-400">{boat.subtitle}</div>
                      </div>
                      {isEquipped ? (
                        <span className="flex shrink-0 items-center gap-1 rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-bold text-cyan-200">
                          <Check className="h-3.5 w-3.5" />
                          Amarrado
                        </span>
                      ) : isOwned ? (
                        <button
                          type="button"
                          onClick={() => {
                            onEquipBoat?.(boat.id);
                            heistAudio.playKeycardPickup();
                            setTownNotice(`${boat.name} preparado en el muelle.`);
                          }}
                          className="shrink-0 rounded-lg border border-cyan-500/40 bg-stone-800 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-stone-700"
                        >
                          Amarrar
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => {
                            onBuyBoat?.(boat.id, boat.price);
                            heistAudio.playTerminalComplete();
                            setTownNotice(`¡Has comprado ${boat.name}! Ya está amarrado en el muelle.`);
                          }}
                          className={`shrink-0 rounded-lg px-3 py-1.5 font-mono-tabular text-xs font-bold ${
                            canBuy
                              ? 'bg-cyan-500 text-stone-950 hover:bg-cyan-400'
                              : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                          }`}
                        >
                          ${boat.price.toLocaleString('es-ES')}
                        </button>
                      )}
                    </div>
                  );
                })}

                <div className="pt-1 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  Equipamiento Marino
                </div>
                {NAUTICAL_GEAR.map((gear) => {
                  const isOwned = ownedMarineGear.includes(gear.id);
                  const canBuy = bankDeposit + cleanCash >= gear.price;
                  return (
                    <div
                      key={gear.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                        isOwned
                          ? 'border-emerald-500/40 bg-emerald-950/25'
                          : 'border-stone-800 bg-black/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-stone-100">
                          <Waves className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                          <span className="truncate">{gear.name}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-stone-400">{gear.subtitle}</div>
                      </div>
                      {isOwned ? (
                        <span className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-300">
                          <Check className="h-3.5 w-3.5" />
                          Activo
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => {
                            onBuyMarineGear?.(gear.id, gear.price);
                            heistAudio.playTerminalComplete();
                            setTownNotice(`¡Equipado ${gear.name}!`);
                          }}
                          className={`shrink-0 rounded-lg px-3 py-1.5 font-mono-tabular text-xs font-bold ${
                            canBuy
                              ? 'bg-cyan-500 text-stone-950 hover:bg-cyan-400'
                              : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                          }`}
                        >
                          ${gear.price.toLocaleString('es-ES')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0 border-t border-stone-800 bg-[#0B141C] px-5 py-3">
              <button
                type="button"
                onClick={closeDialogue}
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-bold text-stone-100 hover:bg-stone-700"
              >
                Salir a la calle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOWN CASINO MODAL */}
      {!paused && activeDialogue === 'town_casino' && (
        <TownCasinoModal
          cleanFunds={bankDeposit + cleanCash}
          casinoShare={resolvedShares.casino}
          townDeedOwned={townDeedOwned}
          onBuyCasinoShare={(tier, cost) => onBuyPartnerShare?.('casino', tier, cost)}
          onBet={onCasinoBet}
          onPayout={onCasinoPayout}
          onClose={closeDialogue}
        />
      )}

      {/* INMOBILIARIA COSTA (BUY, RENT OR RENOVATE & FLIP PROPERTIES) */}
      {!paused && activeDialogue === 'shop_realestate' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-sky-500/40 bg-[#131B24] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800/80 px-5 py-3.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-sky-400">
                <Key className="h-5 w-5 shrink-0" />
                <h2 className="font-display truncate text-lg font-bold tracking-wide text-stone-100 sm:text-xl">
                  INMOBILIARIA COSTA
                </h2>
                {townDeedOwned && (
                  <span className="rounded-md border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-200">
                    100% DE TU PROPIEDAD
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-tabular rounded-md border border-sky-700/50 bg-black/45 px-2.5 py-1 text-xs font-bold text-sky-300">
                  ${(bankDeposit + cleanCash).toLocaleString('es-ES')}
                </span>
                <button
                  type="button"
                  onClick={closeDialogue}
                  aria-label="Cerrar Inmobiliaria Costa"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-100 hover:bg-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-3.5">
              <p className="text-xs leading-relaxed text-stone-400">
                Invierte tu dinero limpio en pisos y villas de Costa Dorada. Ponlos en{' '}
                <strong className="text-sky-300">Alquiler Vacacional</strong> (rentas automáticas al Banco) o{' '}
                <strong className="text-amber-300">Vende Reformado</strong> para lograr una gran ganancia inmediata.
              </p>

              <div className="mt-2.5 flex items-center justify-between rounded-lg border border-sky-800/40 bg-black/40 px-3 py-2 text-xs">
                <span className="text-stone-300">Rentas activas al Banco</span>
                <strong className="font-mono-tabular text-emerald-300">
                  +$
                  {REAL_ESTATE_PROPERTIES.reduce(
                    (s, p) => (resolvedPropertyStates[p.id] === 'renting' ? s + p.rentPerCycle : s),
                    0
                  ).toLocaleString('es-ES')}
                  /ciclo
                </strong>
              </div>

              {townNotice && (
                <div className="mt-3 rounded-lg border border-sky-500/40 bg-sky-950/50 px-3 py-2 text-xs font-semibold text-sky-200">
                  {townNotice}
                </div>
              )}

              <div className="mt-3 space-y-2.5">
                {REAL_ESTATE_PROPERTIES.map((prop) => {
                  const status = resolvedPropertyStates[prop.id] ?? 'available';
                  const cleanFunds = bankDeposit + cleanCash;
                  const canBuy = cleanFunds >= prop.buyPrice;
                  return (
                    <div
                      key={prop.id}
                      className={`rounded-xl border p-3.5 ${
                        status === 'renting'
                          ? 'border-sky-400/55 bg-sky-950/30'
                          : status === 'owned'
                            ? 'border-amber-400/55 bg-amber-950/25'
                            : status === 'sold'
                              ? 'border-emerald-500/45 bg-emerald-950/20'
                              : 'border-stone-800 bg-black/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: prop.accent }}
                            />
                            <span className="truncate text-sm font-bold text-stone-100">
                              {prop.name}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-stone-400">{prop.subtitle}</div>
                        </div>
                        {status === 'renting' && (
                          <span className="shrink-0 rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                            ALQUILADA
                          </span>
                        )}
                        {status === 'sold' && (
                          <span className="shrink-0 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            VENDIDA
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
                        <div className="rounded bg-black/35 px-2.5 py-1.5 text-stone-300">
                          Alquiler: <strong className="font-mono-tabular text-sky-300">+${prop.rentPerCycle.toLocaleString('es-ES')}/ciclo</strong>
                        </div>
                        <div className="rounded bg-black/35 px-2.5 py-1.5 text-stone-300">
                          Venta reformada: <strong className="font-mono-tabular text-amber-300">+${prop.sellRenovatedPrice.toLocaleString('es-ES')}</strong>
                        </div>
                      </div>

                      {status === 'available' && (
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => {
                            onBuyProperty?.(prop.id, prop.buyPrice);
                            heistAudio.playTerminalComplete();
                            setTownNotice(
                              `¡Has escriturado ${prop.name}! Elige ahora entre Alquiler Vacacional o Vender Reformada.`
                            );
                          }}
                          className={`mt-2.5 w-full rounded-lg px-3 py-2 font-mono-tabular text-xs font-bold ${
                            canBuy
                              ? 'bg-sky-500 text-stone-950 hover:bg-sky-400'
                              : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                          }`}
                        >
                          {canBuy
                            ? `Comprar propiedad ($${prop.buyPrice.toLocaleString('es-ES')})`
                            : `Necesitas $${prop.buyPrice.toLocaleString('es-ES')} limpios`}
                        </button>
                      )}

                      {status === 'owned' && (
                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onSetPropertyRent?.(prop.id);
                              heistAudio.playKeycardPickup();
                              setTownNotice(
                                `${prop.name} puesta en Alquiler Vacacional (+$${prop.rentPerCycle.toLocaleString('es-ES')}/ciclo en Banco).`
                              );
                            }}
                            className="rounded-lg bg-sky-500 px-2.5 py-2 text-[11px] font-bold text-stone-950 hover:bg-sky-400"
                          >
                            Alquiler Vacacional
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSellProperty?.(prop.id, prop.sellRenovatedPrice);
                              heistAudio.playVictoryFanfare();
                              setTownNotice(
                                `¡Vendiste ${prop.name} reformada por +$${prop.sellRenovatedPrice.toLocaleString('es-ES')} en Banco!`
                              );
                            }}
                            className="rounded-lg bg-amber-500 px-2.5 py-2 text-[11px] font-bold text-stone-950 hover:bg-amber-400"
                          >
                            Vender Reformada
                          </button>
                        </div>
                      )}

                      {status === 'renting' && (
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                            <Check className="h-3.5 w-3.5" />
                            Generando rentas en Banco
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onSellProperty?.(prop.id, prop.sellRenovatedPrice);
                              heistAudio.playVictoryFanfare();
                              setTownNotice(
                                `¡Reforma completada! Vendiste ${prop.name} por +$${prop.sellRenovatedPrice.toLocaleString('es-ES')} en Banco.`
                              );
                            }}
                            className="shrink-0 rounded-lg border border-amber-500/50 bg-amber-500/20 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
                          >
                            Vender Reformada (+${prop.sellRenovatedPrice.toLocaleString('es-ES')})
                          </button>
                        </div>
                      )}

                      {status === 'sold' && (
                        <div className="mt-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300">
                          <Check className="h-3.5 w-3.5" />
                          Vendida Reformada (+${prop.sellRenovatedPrice.toLocaleString('es-ES')} cobrados)
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0 border-t border-stone-800 bg-[#0D131A] px-5 py-3">
              <button
                type="button"
                onClick={closeDialogue}
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-bold text-stone-100 hover:bg-stone-700"
              >
                Salir a la calle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AYUNTAMIENTO / REGISTRO DE LA PROPIEDAD (ESCRITURA TOTAL DEL PUEBLO) */}
      {!paused && activeDialogue === 'town_hall' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-amber-400/60 bg-[#171510] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-900/50 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2 text-amber-300">
                <Crown className="h-5 w-5 shrink-0 text-amber-400" />
                <h2 className="font-display truncate text-lg font-bold tracking-wide text-stone-100 sm:text-xl">
                  AYUNTAMIENTO · REGISTRO
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-tabular rounded-md border border-sky-700/50 bg-black/45 px-2.5 py-1 text-xs font-bold text-sky-300">
                  ${(bankDeposit + cleanCash).toLocaleString('es-ES')}
                </span>
                <button
                  type="button"
                  onClick={closeDialogue}
                  aria-label="Cerrar Ayuntamiento"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-100 hover:bg-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-4">
              {townDeedOwned ? (
                <div className="rounded-xl border border-amber-400/75 bg-gradient-to-b from-amber-500/20 to-amber-950/35 p-4 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-amber-300/70 bg-amber-500/25 text-amber-300">
                    <Crown className="h-6 w-6" />
                  </div>
                  <div className="mt-2 font-display text-lg font-extrabold tracking-wider text-amber-200">
                    PROPIETARIO ABSOLUTO DE COSTA DORADA
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-stone-200">
                    Escritura Total inscrita oficialmente en el Registro de la Propiedad. Todos los negocios, viviendas, hoteles, casino, puerto y chiringuitos de las islas están al{' '}
                    <strong className="text-amber-300">100% a tu nombre</strong>.
                  </p>
                  <div className="mt-3 rounded-lg border border-emerald-500/40 bg-black/40 px-3 py-2 text-xs font-bold text-emerald-300">
                    Renta municipal directa al Banco: +${TOWN_TOTAL_DEED_SPEC.cycleDividend.toLocaleString('es-ES')}/ciclo + Turismo ×2
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-500/45 bg-black/45 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    {TOWN_TOTAL_DEED_SPEC.name}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
                    Adquiere las escrituras definitivas de todo el pueblo, la bahía y las islas turísticas con tu dinero limpio del Banco.
                    {townConcessionOwned && (
                      <span className="mt-1 block font-semibold text-emerald-300">
                        ¡Descuento aplicado por poseer ya la Concesión Turística!
                      </span>
                    )}
                  </p>
                  <div className="mt-3 flex items-center justify-between rounded-lg border border-stone-800 bg-stone-900/80 px-3 py-2 text-xs">
                    <span className="text-stone-400">Precio Escritura Total</span>
                    <strong className="font-mono-tabular text-base text-amber-300">
                      ${townDeedPrice.toLocaleString('es-ES')}
                    </strong>
                  </div>
                  <button
                    type="button"
                    disabled={bankDeposit + cleanCash < townDeedPrice}
                    onClick={() => {
                      onBuyTownDeed?.(townDeedPrice);
                      heistAudio.playVictoryFanfare();
                      setTownNotice(
                        '¡ESCRITURA FIRMADA! Ya eres el PROPIETARIO ABSOLUTO DE COSTA DORADA (100% de todos los negocios).'
                      );
                    }}
                    className={`mt-3 w-full rounded-xl px-4 py-3 text-xs font-extrabold tracking-wide transition-colors ${
                      bankDeposit + cleanCash >= townDeedPrice
                        ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                        : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                    }`}
                  >
                    {bankDeposit + cleanCash >= townDeedPrice
                      ? `FIRMAR ESCRITURA TOTAL ($${townDeedPrice.toLocaleString('es-ES')})`
                      : `Necesitas $${townDeedPrice.toLocaleString('es-ES')} limpios en Banco`}
                  </button>
                </div>
              )}

              {townNotice && (
                <div className="mt-3 rounded-lg border border-amber-400/50 bg-amber-950/55 px-3 py-2 text-xs font-semibold text-amber-200">
                  {townNotice}
                </div>
              )}

              <div className="mt-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Registro Oficial de Negocios y Propiedades
                </div>
                <div className="mt-2 space-y-1.5 text-xs">
                  {[
                    { name: 'Cafetería, Taller y Lavadero', owned: townDeedOwned || ownedBusinesses.length >= 3 },
                    { name: 'Casino del Pueblo', owned: townDeedOwned || resolvedShares.casino >= 100 },
                    { name: 'Hotel & Resort Costa Dorada', owned: townDeedOwned || resolvedShares.hotel >= 100 },
                    { name: 'Puerto Deportivo & Náutica', owned: townDeedOwned || resolvedShares.marina >= 100 },
                    { name: 'Supermercado El Faro', owned: townDeedOwned || resolvedShares.supermarket >= 100 },
                    {
                      name: 'Inmobiliaria Costa (Viviendas en alquiler)',
                      owned:
                        townDeedOwned ||
                        REAL_ESTATE_PROPERTIES.every((p) => resolvedPropertyStates[p.id] !== 'available'),
                    },
                    { name: 'Chiringuitos de Isla Palmera e Isla Coral', owned: townDeedOwned },
                  ].map((item) => (
                    <div
                      key={item.name}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                        item.owned
                          ? 'border-amber-400/45 bg-amber-500/10 text-stone-100'
                          : 'border-stone-800 bg-black/35 text-stone-400'
                      }`}
                    >
                      <span className="truncate font-medium">{item.name}</span>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold ${
                          item.owned
                            ? 'bg-amber-400/20 text-amber-200'
                            : 'bg-stone-800 text-stone-500'
                        }`}
                      >
                        {item.owned ? '100% DE TU PROPIEDAD' : 'INCLUIDO EN ESCRITURA'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="shrink-0 border-t border-stone-800 bg-[#12100C] px-5 py-3">
              <button
                type="button"
                onClick={closeDialogue}
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-bold text-stone-100 hover:bg-stone-700"
              >
                Salir a la calle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ISLAND CHIRINGUITO MODAL (ISLA PALMERA / ISLA CORAL) */}
      {!paused &&
        (activeDialogue === 'island_palmera_chiringuito' ||
          activeDialogue === 'island_coral_chiringuito') && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-amber-400/45 bg-[#1B1914] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800/80 px-5 py-3.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-amber-300">
                <Palmtree className="h-5 w-5 shrink-0" />
                <h2 className="font-display truncate text-lg font-bold tracking-wide text-stone-100 sm:text-xl">
                  {activeDialogue === 'island_palmera_chiringuito'
                    ? 'CHIRINGUITO COCO LOCO · ISLA PALMERA'
                    : 'CHIRINGUITO CORAL AZUL · ISLA CORAL'}
                </h2>
                {townDeedOwned && (
                  <span className="rounded-md border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-200">
                    100% DE TU PROPIEDAD
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={closeDialogue}
                aria-label="Cerrar Chiringuito"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-100 hover:bg-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-4">
              <p className="text-xs leading-relaxed text-stone-300">
                Brisa marina, música caribeña y vistas de postal junto a Elena y Lucas.
                {townDeedOwned || townConcessionOwned
                  ? ' Como Propietario de Costa Dorada, ¡este chiringuito es 100% tuyo, tu familia no paga nada y los turistas dejan doble beneficio!'
                  : ' Invita a tu familia a un refrigerio paradisíaco frente al mar turquesa.'}
              </p>

              {townNotice && (
                <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-xs font-semibold text-emerald-200">
                  {townNotice}
                </div>
              )}

              <div className="mt-3 space-y-2.5">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-800 bg-black/40 p-3">
                  <div>
                    <div className="text-sm font-bold text-stone-100">Cócteles de Coco y Batidos</div>
                    <div className="text-[11px] text-stone-400">Para Elena, Lucas y para ti bajo la palapa</div>
                  </div>
                  <button
                    type="button"
                    disabled={!(townDeedOwned || townConcessionOwned) && bankDeposit + cleanCash < 1200}
                    onClick={() => {
                      if (!(townDeedOwned || townConcessionOwned)) onCasinoBet(1200);
                      heistAudio.playCoinPickup();
                      setTownNotice('¡Salud! Elena y Lucas brindan con sus batidos tropicales frente al mar.');
                    }}
                    className={`shrink-0 rounded-lg px-3 py-1.5 font-mono-tabular text-xs font-bold ${
                      townDeedOwned || townConcessionOwned || bankDeposit + cleanCash >= 1200
                        ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                        : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                    }`}
                  >
                    {townDeedOwned || townConcessionOwned ? 'Gratis (Dueño)' : '$1.200'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-800 bg-black/40 p-3">
                  <div>
                    <div className="text-sm font-bold text-stone-100">Parrillada Marinera Familiar</div>
                    <div className="text-[11px] text-stone-400">Pesca del día recién hecha en la arena</div>
                  </div>
                  <button
                    type="button"
                    disabled={!(townDeedOwned || townConcessionOwned) && bankDeposit + cleanCash < 2800}
                    onClick={() => {
                      if (!(townDeedOwned || townConcessionOwned)) onCasinoBet(2800);
                      heistAudio.playTerminalComplete();
                      setTownNotice('¡Delicioso! Una comida inolvidable con tu familia en la isla.');
                    }}
                    className={`shrink-0 rounded-lg px-3 py-1.5 font-mono-tabular text-xs font-bold ${
                      townDeedOwned || townConcessionOwned || bankDeposit + cleanCash >= 2800
                        ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                        : 'cursor-not-allowed border border-stone-700 bg-stone-800 text-stone-500'
                    }`}
                  >
                    {townDeedOwned || townConcessionOwned ? 'Gratis (Dueño)' : '$2.800'}
                  </button>
                </div>
              </div>
            </div>

            <div className="shrink-0 border-t border-stone-800 bg-[#14120E] px-5 py-3">
              <button
                type="button"
                onClick={closeDialogue}
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-bold text-stone-100 hover:bg-stone-700"
              >
                Seguir en la isla
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSED OVERLAY (Auto-pause on minimize / tab switch / pause button) */}
      {paused && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-amber-500/40 bg-[#1B1815] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-600/20 text-amber-400">
              <Pause className="h-6 w-6" />
            </div>
            <h2 className="font-display mt-3 text-2xl font-bold tracking-wide text-stone-100">
              PARTIDA PAUSADA
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-400">
              Tu progreso en casa y tus negocios se ha guardado automáticamente.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  heistAudio.unlock();
                  onResumeFromPause?.();
                }}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-3 text-sm font-bold tracking-wide text-stone-950 hover:bg-amber-500"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>CONTINUAR PARTIDA</span>
              </button>
              {onExitToTitle && (
                <button
                  type="button"
                  onClick={() => {
                    flushCheckpoint();
                    onExitToTitle();
                  }}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border border-stone-700 bg-stone-800 px-4 py-2.5 text-xs font-semibold text-stone-200 hover:bg-stone-700"
                >
                  Guardar y salir al menú
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
