import { heistAudio } from '../audio/heistAudio';
import { normalizeAngleDiff, resolveCircleCollisions } from './raycast';
import type { FloorType, Rect, WallSegment } from './types';

export type HomeMode = 'home_only' | 'home_and_town';

export type HomeInteractKind =
  | 'partner'
  | 'son'
  | 'soccer'
  | 'garden_pool'
  | 'study_door'
  | 'tv'
  | 'trophy_cabinet'
  | 'study_pc'
  | 'stash'
  | 'biz_cafe'
  | 'biz_taller'
  | 'biz_lavadero'
  | 'town_bank'
  | 'town_hall'
  | 'shop_boutique'
  | 'shop_furniture'
  | 'shop_realestate'
  | 'town_casino'
  | 'shop_supermarket'
  | 'hotel_resort'
  | 'shop_nautical'
  | 'marina_dock'
  | 'dock_boat'
  | 'island_palmera_dock'
  | 'island_coral_dock'
  | 'island_palmera_chiringuito'
  | 'island_coral_chiringuito'
  | 'island_elena'
  | 'island_lucas'
  | 'beach_elena'
  | 'beach_lucas'
  | 'beach_sandcastle'
  | 'beach_paddles';

export type OutfitId = 'casual' | 'suit_blue' | 'leather_black' | 'sport_track';
export type HomeUpgradeId = 'tv_85' | 'luxury_sofa' | 'garden_pool' | 'sports_car';
export type SupermarketItemId =
  | 'picnic_basket'
  | 'beach_coolers'
  | 'seafood_feast'
  | 'gourmet_coffee';
export type HotelSuiteId = 'suite_mar' | 'suite_presidential';
export type BoatId = 'boat_speedboat' | 'boat_yacht';
export type MarineGearId = 'dive_gear' | 'marine_sonar';

export interface SupermarketItemSpec {
  id: SupermarketItemId;
  name: string;
  subtitle: string;
  price: number;
  accent: string;
}

export const SUPERMARKET_ITEMS: SupermarketItemSpec[] = [
  {
    id: 'picnic_basket',
    name: 'Cesta de Picnic Familiar',
    subtitle: 'Bocadillos artesanales, fruta fresca y mantel para la playa',
    price: 4500,
    accent: '#F59E0B',
  },
  {
    id: 'beach_coolers',
    name: 'Nevera con Refrescos y Helados',
    subtitle: 'Bebidas frías y polos de fruta para Elena y Lucas bajo el sol',
    price: 3200,
    accent: '#38BDF8',
  },
  {
    id: 'seafood_feast',
    name: 'Mariscada Costa Dorada',
    subtitle: 'Selección fresca de lonja para cenar frente al mar',
    price: 8500,
    accent: '#EF4444',
  },
  {
    id: 'gourmet_coffee',
    name: 'Desayuno Artesanal de Domingo',
    subtitle: 'Croissants recién horneados, café y zumo natural',
    price: 2400,
    accent: '#D97706',
  },
];

export interface HotelSuiteSpec {
  id: HotelSuiteId;
  name: string;
  subtitle: string;
  price: number;
  accent: string;
}

export const HOTEL_SUITES: HotelSuiteSpec[] = [
  {
    id: 'suite_mar',
    name: 'Suite Familiar Vista al Mar',
    subtitle: 'Terraza privada sobre la playa, spa y desayuno incluido',
    price: 25000,
    accent: '#38BDF8',
  },
  {
    id: 'suite_presidential',
    name: 'Penthouse Presidencial VIP',
    subtitle: 'Ático panorámico con piscina privada y servicio 24h',
    price: 65000,
    accent: '#F59E0B',
  },
];

export type InvestBizId = 'hotel' | 'marina' | 'supermarket' | 'casino';
export type BusinessShares = Record<InvestBizId, number>;

export interface PartnerInvestmentSpec {
  id: InvestBizId;
  saleBizId: 'biz_hotel' | 'biz_marina' | 'biz_supermarket' | 'biz_casino';
  name: string;
  shortName: string;
  subtitle: string;
  tierTotals: Record<25 | 50 | 100, number>;
  dividendAt100: number;
  touristSaleAt100: number;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
}

export const PARTNER_INVESTMENTS: Record<InvestBizId, PartnerInvestmentSpec> = {
  hotel: {
    id: 'hotel',
    saleBizId: 'biz_hotel',
    name: 'Hotel & Resort Costa Dorada',
    shortName: 'Hotel Costa Dorada',
    subtitle: 'Dividendos automáticos en el Banco por reservas de turistas y eventos.',
    tierTotals: { 25: 350000, 50: 800000, 100: 1700000 },
    dividendAt100: 48000,
    touristSaleAt100: 24000,
    x: 2290,
    y: 965,
    w: 220,
    h: 195,
    accent: '#38BDF8',
  },
  marina: {
    id: 'marina',
    saleBizId: 'biz_marina',
    name: 'Puerto Deportivo & Náutica',
    shortName: 'Puerto Deportivo',
    subtitle: 'Alquiler de motos de agua, barcos, yates y equipos de buceo.',
    tierTotals: { 25: 280000, 50: 640000, 100: 1360000 },
    dividendAt100: 40000,
    touristSaleAt100: 20000,
    x: 2555,
    y: 965,
    w: 175,
    h: 195,
    accent: '#06B6D4',
  },
  supermarket: {
    id: 'supermarket',
    saleBizId: 'biz_supermarket',
    name: 'Supermercado El Faro',
    shortName: 'Supermercado El Faro',
    subtitle: 'Ventas diarias de helados, bebidas frías y cestas de playa a turistas.',
    tierTotals: { 25: 180000, 50: 420000, 100: 900000 },
    dividendAt100: 28000,
    touristSaleAt100: 14000,
    x: 2015,
    y: 965,
    w: 220,
    h: 195,
    accent: '#10B981',
  },
  casino: {
    id: 'casino',
    saleBizId: 'biz_casino',
    name: 'Casino del Pueblo',
    shortName: 'Casino del Pueblo',
    subtitle: 'Participación en mesas de Ruleta, Blackjack y Máquinas 777.',
    tierTotals: { 25: 420000, 50: 1000000, 100: 2100000 },
    dividendAt100: 64000,
    touristSaleAt100: 32000,
    x: 1740,
    y: 965,
    w: 220,
    h: 195,
    accent: '#FACC15',
  },
};

export function getPartnerUpgradeCost(id: InvestBizId, currentShare: number, targetShare: 25 | 50 | 100): number {
  const spec = PARTNER_INVESTMENTS[id];
  const paidSoFar =
    currentShare >= 100
      ? spec.tierTotals[100]
      : currentShare >= 50
        ? spec.tierTotals[50]
        : currentShare >= 25
          ? spec.tierTotals[25]
          : 0;
  return Math.max(0, spec.tierTotals[targetShare] - paidSoFar);
}

export type RealEstateId =
  | 'prop_beach_apt'
  | 'prop_center_duplex'
  | 'prop_garden_chalet'
  | 'prop_luxury_villa';
export type PropertyStatus = 'available' | 'owned' | 'renting' | 'sold';
export type PropertyStates = Record<RealEstateId, PropertyStatus>;

export interface RealEstateSpec {
  id: RealEstateId;
  name: string;
  subtitle: string;
  buyPrice: number;
  rentPerCycle: number;
  sellRenovatedPrice: number;
  accent: string;
}

export const REAL_ESTATE_PROPERTIES: RealEstateSpec[] = [
  {
    id: 'prop_beach_apt',
    name: 'Apartamento Playa',
    subtitle: 'Ático luminoso con terraza frente al Paseo Marítimo de Costa Dorada',
    buyPrice: 180000,
    rentPerCycle: 16000,
    sellRenovatedPrice: 295000,
    accent: '#38BDF8',
  },
  {
    id: 'prop_center_duplex',
    name: 'Dúplex Centro',
    subtitle: 'Dúplex de diseño en la Calle Mayor junto al Parque del Barrio',
    buyPrice: 360000,
    rentPerCycle: 34000,
    sellRenovatedPrice: 590000,
    accent: '#A855F7',
  },
  {
    id: 'prop_garden_chalet',
    name: 'Chalet con Jardín',
    subtitle: 'Residencia independiente con porche privado y zona ajardinada',
    buyPrice: 680000,
    rentPerCycle: 65000,
    sellRenovatedPrice: 1120000,
    accent: '#10B981',
  },
  {
    id: 'prop_luxury_villa',
    name: 'Villa de Lujo',
    subtitle: 'Mansión acristalada con vistas panorámicas a la bahía y las islas',
    buyPrice: 1250000,
    rentPerCycle: 125000,
    sellRenovatedPrice: 2100000,
    accent: '#F59E0B',
  },
];

export const TOWN_CONCESSION_SPEC = {
  name: 'Concesión Turística del Pueblo',
  price: 2500000,
  cycleDividend: 110000,
};

export const TOWN_TOTAL_DEED_SPEC = {
  name: 'Escritura Total del Pueblo Costa Dorada',
  price: 3500000,
  discountPriceIfConcession: 1500000,
  cycleDividend: 220000,
};

export const HOTEL_SHARE_SPEC = {
  id: 'biz_hotel' as const,
  name: 'Hotel & Resort Costa Dorada (25%)',
  price: 350000,
  guestIncome: 18000,
  launderBatch: 500000,
  launderBonus: 75000,
  x: 2290,
  y: 965,
  w: 220,
  h: 195,
};

export interface BoatSpec {
  id: BoatId;
  name: string;
  subtitle: string;
  price: number;
  maxSpeed: number;
  accent: string;
}

export const NAUTICAL_BOATS: BoatSpec[] = [
  {
    id: 'boat_speedboat',
    name: 'Lancha Rápida "Relámpago"',
    subtitle: 'Fueraborda ágil de 350 CV lista para surcar la bahía',
    price: 160000,
    maxSpeed: 235,
    accent: '#EF4444',
  },
  {
    id: 'boat_yacht',
    name: 'Yate de Lujo "Estrella del Sur"',
    subtitle: 'Yate privado de cubierta de teca, solárium y camarote',
    price: 480000,
    maxSpeed: 265,
    accent: '#F59E0B',
  },
];

export interface MarineGearSpec {
  id: MarineGearId;
  name: string;
  subtitle: string;
  price: number;
  accent: string;
}

export const NAUTICAL_GEAR: MarineGearSpec[] = [
  {
    id: 'dive_gear',
    name: 'Equipo de Buceo & Aletas Pro',
    subtitle: 'Aumenta tu velocidad al nadar en la Playa Familiar',
    price: 14000,
    accent: '#06B6D4',
  },
  {
    id: 'marine_sonar',
    name: 'Sonda GPS & Piloto Marino',
    subtitle: 'Potencia el motor y la maniobrabilidad de tu embarcación',
    price: 38000,
    accent: '#10B981',
  },
];

export interface OutfitSpec {
  id: OutfitId;
  name: string;
  subtitle: string;
  price: number;
  swatchPrimary: string;
  swatchSecondary: string;
}

export const TOWN_OUTFITS: OutfitSpec[] = [
  {
    id: 'casual',
    name: 'Ropa Casual',
    subtitle: 'Sudadera verde grisácea y camisa clásica de diario',
    price: 0,
    swatchPrimary: '#3F4E4F',
    swatchSecondary: '#EAE6DC',
  },
  {
    id: 'suit_blue',
    name: 'Traje Ejecutivo Azul',
    subtitle: 'Sastrería azul marino, camisa blanca y corbata dorada',
    price: 45000,
    swatchPrimary: '#1E3A8A',
    swatchSecondary: '#F59E0B',
  },
  {
    id: 'leather_black',
    name: 'Chaqueta de Cuero Negra',
    subtitle: 'Cazadora biker negra con solapas plateadas y pantalón oscuro',
    price: 32000,
    swatchPrimary: '#18181B',
    swatchSecondary: '#94A3B8',
  },
  {
    id: 'sport_track',
    name: 'Conjunto Deportivo',
    subtitle: 'Chándal esmeralda con franjas blancas y zapatillas deportivas',
    price: 18000,
    swatchPrimary: '#047857',
    swatchSecondary: '#FDE047',
  },
];

export interface HomeUpgradeSpec {
  id: HomeUpgradeId;
  name: string;
  subtitle: string;
  locationLabel: string;
  price: number;
  accent: string;
}

export const HOME_UPGRADES: HomeUpgradeSpec[] = [
  {
    id: 'tv_85',
    name: 'Televisión Gigante 85"',
    subtitle: 'Pantalla OLED panorámica con retroiluminación ambiental en el salón',
    locationLabel: 'Salón Familiar',
    price: 35000,
    accent: '#38BDF8',
  },
  {
    id: 'luxury_sofa',
    name: 'Sofá de Lujo',
    subtitle: 'Sofá rinconera italiano en piel marfil y cojines de terciopelo',
    locationLabel: 'Salón Familiar',
    price: 48000,
    accent: '#F59E0B',
  },
  {
    id: 'garden_pool',
    name: 'Piscina en el Jardín',
    subtitle: 'Piscina iluminada de gresite azul con escalera de acero inoxidable',
    locationLabel: 'Jardín Familiar',
    price: 120000,
    accent: '#0EA5E9',
  },
  {
    id: 'sports_car',
    name: 'Coche Deportivo en la Entrada',
    subtitle: 'Cupé V8 rojo carmesí con doble franja aparcado frente a tu casa',
    locationLabel: 'Entrada de la Casa',
    price: 185000,
    accent: '#EF4444',
  },
];

export interface BusinessSpec {
  id: 'biz_cafe' | 'biz_taller' | 'biz_lavadero';
  name: string;
  subtitle: string;
  price: number;
  launderBatch: number;
  launderBonus: number;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
}

export const TOWN_BUSINESSES: BusinessSpec[] = [
  {
    id: 'biz_cafe',
    name: 'Cafetería "El Grano"',
    subtitle: 'Desayunos, café de especialidad y caja diaria en efectivo',
    price: 250000,
    launderBatch: 200000,
    launderBonus: 30000,
    x: 90,
    y: 965,
    w: 220,
    h: 195,
    accent: '#D97706',
  },
  {
    id: 'biz_taller',
    name: 'Taller Mecánico "Motor Sur"',
    subtitle: 'Reparaciones y chapa sin preguntas ni facturas digitales',
    price: 450000,
    launderBatch: 400000,
    launderBonus: 55000,
    x: 365,
    y: 965,
    w: 220,
    h: 195,
    accent: '#DC2626',
  },
  {
    id: 'biz_lavadero',
    name: 'Lavadero "AquaClean"',
    subtitle: 'Túnel de lavado automático 24h ideal para blanquear efectivo',
    price: 650000,
    launderBatch: 600000,
    launderBonus: 80000,
    x: 640,
    y: 965,
    w: 220,
    h: 195,
    accent: '#0284C7',
  },
];

export interface HomeProp {
  id: string;
  kind:
    | 'sofa'
    | 'coffee_table'
    | 'tv_console'
    | 'trophy_cabinet'
    | 'rug'
    | 'bookshelf'
    | 'kitchen_counter'
    | 'fridge'
    | 'dining_table'
    | 'bed'
    | 'nightstand'
    | 'wardrobe'
    | 'study_desk'
    | 'study_safe'
    | 'armchair'
    | 'patio_table'
    | 'bbq'
    | 'tree'
    | 'flowerbed'
    | 'plant'
    | 'bench'
    | 'streetlamp'
    | 'fountain'
    | 'palm_tree'
    | 'beach_umbrella';
  x: number;
  y: number;
  w: number;
  h: number;
  solid: boolean;
}

export interface HomeRoom extends Rect {
  id: string;
  label: string;
  floor: FloorType;
}

export interface HomeNpc {
  id: 'partner' | 'son';
  name: string;
  x: number;
  y: number;
  angle: number;
  baseX: number;
  baseY: number;
}

export const DOLPHIN_RESERVE = {
  x: 3615,
  y: 945,
  radius: 142,
} as const;

export type PedAIState = 'disembarking' | 'stroll' | 'walking_to_shop' | 'shopping' | 'exiting_shop';

export type ShopBizId =
  | 'biz_cafe'
  | 'biz_taller'
  | 'biz_lavadero'
  | 'biz_hotel'
  | 'biz_marina'
  | 'biz_supermarket'
  | 'biz_casino'
  | 'biz_dolphins'
  | 'biz_cruise';

export interface ShopSaleEvent {
  id: number;
  bizId: ShopBizId;
  bizName: string;
  amount: number;
  isBankDividend?: boolean;
  x: number;
  y: number;
  timer: number;
}

export interface TownPedestrian {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeY: number;
  minX: number;
  maxX: number;
  shirtColor: string;
  hairColor: string;
  walkPhase: number;
  aiState: PedAIState;
  targetBizId: ShopBizId | null;
  targetX: number;
  targetY: number;
  shopTimer: number;
  carryingBag: boolean;
  carryKind?: 'bag' | 'icecream' | 'divegear' | 'jetski';
  bagTimer: number;
  saleCooldown: number;
  isCruiseTourist?: boolean;
}

export interface CruiseShipState {
  phase: 'docked' | 'departing' | 'at_sea' | 'arriving';
  timer: number;
  x: number;
  y: number;
  angle: number;
  gangwayOpen: boolean;
  waveCount: number;
}

export interface BeachSwimmer {
  id: string;
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
  speed: number;
  phase: number;
  x: number;
  y: number;
  angle: number;
  swimsuitColor: string;
  hairColor: string;
  hasFloat: boolean;
}

export interface BeachSunbather {
  id: string;
  x: number;
  y: number;
  towelColorA: string;
  towelColorB: string;
  swimsuitColor: string;
  hairColor: string;
  angle: number;
  hasDrink: boolean;
}

export interface HarborCruiser {
  id: string;
  kind: 'jetski' | 'rental_boat' | 'tour_boat';
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
  speed: number;
  phase: number;
  x: number;
  y: number;
  angle: number;
  hullColor: string;
  riderColor: string;
  routeMode?: 'orbit' | 'dolphin_excursion';
  excursionProgress?: number;
  excursionRewarded?: boolean;
  cameraFlashTimer?: number;
}

export interface DolphinDiver {
  id: string;
  phase: number;
  orbitRx: number;
  orbitRy: number;
  speed: number;
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
  angle: number;
  suitColor: string;
  maskColor: string;
  hairColor: string;
}

export interface SoccerBallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  touches: number;
  reactionTimer: number;
  reactionText: string;
  lucasReturnTimer: number;
}

export interface HomeInteractable {
  id: HomeInteractKind;
  x: number;
  y: number;
  radius: number;
  label: string;
}

export interface HomeInput {
  moveX: number;
  moveY: number;
  sprint: boolean;
  interact: boolean;
}

export interface HomeCheckpoint {
  completedLevelIdx: number;
  nextLevelIdx: number;
  mode: HomeMode;
  player: {
    x: number;
    y: number;
    angle: number;
  };
  tvOn: boolean;
  studyDoorOpen: boolean;
  partnerLineIdx: number;
  sonLineIdx: number;
  soccerTouches: number;
}

export class HomeLifeEngine {
  public width = 1220;
  public height = 720;
  public mode: HomeMode = 'home_only';
  public tick = 0;

  public player = {
    x: 265,
    y: 315,
    angle: -Math.PI * 0.5,
    moving: false,
    sprinting: false,
    walkPhase: 0,
    stepTimer: 0,
    swimming: false,
    inBoat: false,
  };

  public boat = {
    x: 2920,
    y: 628,
    angle: 0,
    speed: 0,
    wakePhase: 0,
  };

  public tvOn = false;
  public studyDoorOpen = false;
  public activeDialogue: HomeInteractKind | null = null;
  public partnerLineIdx = 0;
  public sonLineIdx = 0;
  public beachSandcastleTier = 0;
  public familyPoolSwim = false;
  public poolReactionTimer = 0;
  public poolReactionText = '';
  public poolSplashTimer = 0;
  public familyOnBoat = false;
  public playerOnIsland: 'palmera' | 'coral' | null = null;
  public dockedAtIsland: 'palmera' | 'coral' | null = null;
  public inDolphinReserve = false;
  public divingWithDolphins = false;
  public dolphinFamilyBannerTimer = 0;
  public dolphinFamilyIncomeCooldown = 0;
  public diveElena = { x: DOLPHIN_RESERVE.x + 28, y: DOLPHIN_RESERVE.y - 24, angle: Math.PI };
  public diveLucas = { x: DOLPHIN_RESERVE.x - 28, y: DOLPHIN_RESERVE.y + 24, angle: 0 };
  public dolphinDivers: DolphinDiver[] = [];
  public cruiseShip: CruiseShipState = {
    phase: 'docked',
    timer: 18,
    x: 3235,
    y: 824,
    angle: Math.PI,
    gangwayOpen: true,
    waveCount: 1,
  };

  public partner: HomeNpc = {
    id: 'partner',
    name: 'Elena',
    x: 565,
    y: 235,
    angle: Math.PI,
    baseX: 565,
    baseY: 235,
  };

  public son: HomeNpc = {
    id: 'son',
    name: 'Lucas',
    x: 1020,
    y: 330,
    angle: Math.PI * 0.75,
    baseX: 1020,
    baseY: 330,
  };

  public beachElena: HomeNpc = {
    id: 'partner',
    name: 'Elena',
    x: 2150,
    y: 465,
    angle: -Math.PI * 0.5,
    baseX: 2150,
    baseY: 465,
  };

  public beachLucas: HomeNpc = {
    id: 'son',
    name: 'Lucas',
    x: 2435,
    y: 425,
    angle: Math.PI * 0.65,
    baseX: 2435,
    baseY: 425,
  };

  public soccerBall: SoccerBallState = {
    x: 975,
    y: 382,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    touches: 0,
    reactionTimer: 0,
    reactionText: '',
    lucasReturnTimer: 0,
  };

  public beachBall: SoccerBallState = {
    x: 2375,
    y: 470,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    touches: 0,
    reactionTimer: 0,
    reactionText: '',
    lucasReturnTimer: 0,
  };

  public townPedestrians: TownPedestrian[] = [];
  public beachSwimmers: BeachSwimmer[] = [];
  public beachSunbathers: BeachSunbather[] = [];
  public harborCruisers: HarborCruiser[] = [];
  public recentSales: ShopSaleEvent[] = [];
  private saleSeq = 0;

  public rooms: HomeRoom[] = [];
  public walls: WallSegment[] = [];
  public props: HomeProp[] = [];
  public interactables: HomeInteractable[] = [];

  private prevInteract = false;

  constructor(mode: HomeMode = 'home_only') {
    this.configure(mode);
  }

  public configure(mode: HomeMode, keepTv = false) {
    this.mode = mode;
    this.width = mode === 'home_and_town' ? 4650 : 1220;
    this.height = mode === 'home_and_town' ? 1220 : 720;
    this.tick = 0;
    this.player.x = 265;
    this.player.y = 315;
    this.player.angle = -Math.PI * 0.5;
    this.player.moving = false;
    this.player.sprinting = false;
    this.player.walkPhase = 0;
    this.player.stepTimer = 0;
    this.player.swimming = false;
    this.player.inBoat = false;
    this.boat = { x: 2920, y: 628, angle: 0, speed: 0, wakePhase: 0 };
    if (!keepTv) this.tvOn = false;
    this.studyDoorOpen = false;
    this.activeDialogue = null;
    this.prevInteract = false;
    this.familyPoolSwim = false;
    this.poolReactionTimer = 0;
    this.poolReactionText = '';
    this.poolSplashTimer = 0;
    this.familyOnBoat = false;
    this.playerOnIsland = null;
    this.dockedAtIsland = null;
    this.inDolphinReserve = false;
    this.divingWithDolphins = false;
    this.dolphinFamilyBannerTimer = 0;
    this.dolphinFamilyIncomeCooldown = 0;
    this.diveElena = { x: DOLPHIN_RESERVE.x + 28, y: DOLPHIN_RESERVE.y - 24, angle: Math.PI };
    this.diveLucas = { x: DOLPHIN_RESERVE.x - 28, y: DOLPHIN_RESERVE.y + 24, angle: 0 };
    this.cruiseShip = {
      phase: 'docked',
      timer: 18,
      x: 3235,
      y: 824,
      angle: Math.PI,
      gangwayOpen: true,
      waveCount: 1,
    };

    this.beachBall = {
      x: 2375,
      y: 470,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      touches: 0,
      reactionTimer: 0,
      reactionText: '',
      lucasReturnTimer: 0,
    };
    this.beachSandcastleTier = 0;

    this.soccerBall = {
      x: 975,
      y: 382,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      touches: 0,
      reactionTimer: 0,
      reactionText: '',
      lucasReturnTimer: 0,
    };

    this.rooms = [
      { id: 'salon', label: 'SALÓN FAMILIAR', x: 60, y: 60, w: 460, h: 310, floor: 'wood' },
      { id: 'cocina', label: 'COCINA Y COMEDOR', x: 520, y: 60, w: 360, h: 310, floor: 'tile' },
      { id: 'dormitorio', label: 'DORMITORIO PRINCIPAL', x: 60, y: 370, w: 360, h: 290, floor: 'carpet' },
      { id: 'estudio', label: 'ESTUDIO SECRETO (SOLO TÚ)', x: 420, y: 370, w: 460, h: 290, floor: 'wood' },
      { id: 'jardin', label: 'JARDÍN FAMILIAR', x: 880, y: 60, w: 280, h: 600, floor: 'garden' },
    ];

    // Base Walls: Estudio Secreto is isolated from Dormitorio & Jardín and only accessible via locked Cocina door (x=595..715, y=370)
    const southOuter: WallSegment[] =
      mode === 'home_and_town'
        ? [
            // Front street gate in Dormitorio/Salón exit (x=190..290) and Garden gate (x=965..1065)
            { x1: 60, y1: 660, x2: 190, y2: 660, thickness: 14 },
            { x1: 290, y1: 660, x2: 880, y2: 660, thickness: 14 },
            { x1: 880, y1: 660, x2: 965, y2: 660, thickness: 10 },
            { x1: 1065, y1: 660, x2: 1160, y2: 660, thickness: 10 },
          ]
        : [
            { x1: 60, y1: 660, x2: 880, y2: 660, thickness: 14 },
            { x1: 880, y1: 660, x2: 1160, y2: 660, thickness: 10 },
          ];

    this.walls = [
      // North Perimeter
      { x1: 60, y1: 60, x2: 880, y2: 60, thickness: 14 },
      { x1: 60, y1: 60, x2: 60, y2: 660, thickness: 14 },
      ...southOuter,

      // Garden Wooden Fence North & East
      { x1: 880, y1: 60, x2: 1160, y2: 60, thickness: 10 },
      { x1: 1160, y1: 60, x2: 1160, y2: 660, thickness: 10 },

      // East Wall to Garden x=880 (only north patio door 155..285 from Cocina; Estudio wall 285..660 sealed)
      { x1: 880, y1: 60, x2: 880, y2: 155, thickness: 14 },
      { x1: 880, y1: 285, x2: 880, y2: 660, thickness: 14 },

      // Salon / Cocina Divider x=520 (doorway 170..290)
      { x1: 520, y1: 60, x2: 520, y2: 170, thickness: 10 },
      { x1: 520, y1: 290, x2: 520, y2: 370, thickness: 10 },

      // North / South Divider y=370 (Salon->Dormitorio 180..300 open; Cocina->Estudio 595..715 locked by door)
      { x1: 60, y1: 370, x2: 180, y2: 370, thickness: 10 },
      { x1: 300, y1: 370, x2: 595, y2: 370, thickness: 10 },
      { x1: 715, y1: 370, x2: 880, y2: 370, thickness: 10 },

      // Dormitorio / Estudio Divider x=420 (completely sealed so Lucas can't walk around into Estudio)
      { x1: 420, y1: 370, x2: 420, y2: 660, thickness: 10 },
    ];

    this.props = [
      // Salón Familiar
      { id: 'h_rug', kind: 'rug', x: 165, y: 155, w: 205, h: 145, solid: false },
      { id: 'h_tv_console', kind: 'tv_console', x: 200, y: 82, w: 135, h: 36, solid: true },
      { id: 'h_trophy_cabinet', kind: 'trophy_cabinet', x: 358, y: 74, w: 92, h: 32, solid: true },
      { id: 'h_coffee', kind: 'coffee_table', x: 225, y: 178, w: 86, h: 36, solid: true },
      { id: 'h_sofa', kind: 'sofa', x: 192, y: 232, w: 150, h: 46, solid: true },
      { id: 'h_books', kind: 'bookshelf', x: 76, y: 92, w: 34, h: 112, solid: true },
      { id: 'h_plant_1', kind: 'plant', x: 84, y: 315, w: 30, h: 30, solid: false },
      { id: 'h_plant_2', kind: 'plant', x: 462, y: 82, w: 30, h: 30, solid: false },

      // Cocina y Comedor
      { id: 'h_counter', kind: 'kitchen_counter', x: 545, y: 78, w: 215, h: 42, solid: true },
      { id: 'h_fridge', kind: 'fridge', x: 782, y: 78, w: 56, h: 46, solid: true },
      { id: 'h_dining', kind: 'dining_table', x: 670, y: 196, w: 112, h: 72, solid: true },

      // Dormitorio Principal
      { id: 'h_bed', kind: 'bed', x: 110, y: 470, w: 130, h: 120, solid: true },
      { id: 'h_night_l', kind: 'nightstand', x: 76, y: 540, w: 28, h: 32, solid: true },
      { id: 'h_night_r', kind: 'nightstand', x: 248, y: 540, w: 28, h: 32, solid: true },
      { id: 'h_wardrobe', kind: 'wardrobe', x: 310, y: 392, w: 84, h: 40, solid: true },

      // Estudio Secreto (detrás de puerta cerrada con llave)
      { id: 'h_study_desk', kind: 'study_desk', x: 590, y: 565, w: 146, h: 54, solid: true },
      { id: 'h_study_safe', kind: 'study_safe', x: 792, y: 410, w: 58, h: 48, solid: true },
      { id: 'h_armchair', kind: 'armchair', x: 460, y: 410, w: 54, h: 48, solid: true },
      { id: 'h_books_study', kind: 'bookshelf', x: 455, y: 515, w: 36, h: 92, solid: true },
      { id: 'h_plant_3', kind: 'plant', x: 822, y: 604, w: 30, h: 30, solid: false },

      // Jardín Familiar
      { id: 'h_patio', kind: 'patio_table', x: 965, y: 140, w: 96, h: 96, solid: true },
      { id: 'h_bbq', kind: 'bbq', x: 1085, y: 92, w: 48, h: 36, solid: true },
      { id: 'h_flowers_1', kind: 'flowerbed', x: 902, y: 595, w: 54, h: 32, solid: true },
      { id: 'h_tree_1', kind: 'tree', x: 1080, y: 485, w: 66, h: 66, solid: true },
    ];

    this.interactables = [
      { id: 'tv', x: 268, y: 132, radius: 64, label: 'Encender TV (Ver Telediario)' },
      { id: 'trophy_cabinet', x: 404, y: 124, radius: 64, label: 'Ver Vitrina de Medallas Legales' },
      { id: 'partner', x: 565, y: 235, radius: 66, label: 'Hablar con Elena (Pareja)' },
      { id: 'son', x: 1020, y: 330, radius: 66, label: 'Hablar con Lucas (Hijo)' },
      { id: 'soccer', x: 975, y: 382, radius: 58, label: 'Dar toque al balón con Lucas' },
      { id: 'garden_pool', x: 981, y: 514, radius: 115, label: 'BAÑARSE EN FAMILIA' },
      { id: 'study_door', x: 655, y: 370, radius: 56, label: 'Abrir Estudio Secreto (Con llave)' },
      { id: 'stash', x: 820, y: 458, radius: 64, label: 'Abrir Caja Fuerte (Botín y Trofeos Secretos)' },
      { id: 'study_pc', x: 663, y: 546, radius: 74, label: 'PLANIFICAR SIGUIENTE GOLPE' },
    ];

    if (mode === 'home_and_town') {
      this.props.push(
        { id: 't_lamp_1', kind: 'streetlamp', x: 140, y: 684, w: 16, h: 16, solid: true },
        { id: 't_lamp_2', kind: 'streetlamp', x: 480, y: 684, w: 16, h: 16, solid: true },
        { id: 't_lamp_3', kind: 'streetlamp', x: 840, y: 684, w: 16, h: 16, solid: true },
        { id: 't_lamp_4', kind: 'streetlamp', x: 1220, y: 684, w: 16, h: 16, solid: true },
        { id: 't_lamp_5', kind: 'streetlamp', x: 1580, y: 684, w: 16, h: 16, solid: true },
        { id: 't_lamp_6', kind: 'streetlamp', x: 1920, y: 684, w: 16, h: 16, solid: true },
        { id: 't_lamp_7', kind: 'streetlamp', x: 2180, y: 684, w: 16, h: 16, solid: true },
        { id: 't_lamp_8', kind: 'streetlamp', x: 2480, y: 684, w: 16, h: 16, solid: true },
        { id: 't_lamp_9', kind: 'streetlamp', x: 2690, y: 684, w: 16, h: 16, solid: true },
        { id: 't_bench_1', kind: 'bench', x: 585, y: 684, w: 68, h: 24, solid: true },
        { id: 't_bench_2', kind: 'bench', x: 350, y: 922, w: 68, h: 24, solid: true },
        { id: 't_bench_3', kind: 'bench', x: 1380, y: 922, w: 68, h: 24, solid: true },
        { id: 't_bench_4', kind: 'bench', x: 1665, y: 922, w: 68, h: 24, solid: true },
        { id: 't_bench_5', kind: 'bench', x: 2180, y: 922, w: 68, h: 24, solid: true },
        { id: 't_tree_town_1', kind: 'tree', x: 20, y: 900, w: 54, h: 54, solid: true },
        { id: 't_tree_town_2', kind: 'tree', x: 1146, y: 900, w: 54, h: 54, solid: true },
        { id: 't_tree_town_3', kind: 'tree', x: 1958, y: 900, w: 54, h: 54, solid: true },
        // Parque del Barrio (x=1185..1980, y=60..660) — leaves south-west strip (x=1235..1455, y=465..650) open for Inmobiliaria Costa
        { id: 'p_fountain', kind: 'fountain', x: 1525, y: 225, w: 96, h: 96, solid: true },
        { id: 'p_bench_1', kind: 'bench', x: 1365, y: 262, w: 68, h: 24, solid: true },
        { id: 'p_bench_2', kind: 'bench', x: 1715, y: 262, w: 68, h: 24, solid: true },
        { id: 'p_tree_1', kind: 'tree', x: 1215, y: 100, w: 68, h: 68, solid: true },
        { id: 'p_tree_2', kind: 'tree', x: 1850, y: 100, w: 68, h: 68, solid: true },
        { id: 'p_tree_3', kind: 'tree', x: 1210, y: 315, w: 64, h: 64, solid: true },
        { id: 'p_tree_4', kind: 'tree', x: 1882, y: 305, w: 66, h: 66, solid: true },
        { id: 'p_flowers_1', kind: 'flowerbed', x: 1545, y: 130, w: 56, h: 32, solid: true },
        { id: 'p_flowers_2', kind: 'flowerbed', x: 1545, y: 425, w: 56, h: 32, solid: true },
        // Zona Costa & Playa Familiar (x=2005..2740)
        { id: 'c_palm_1', kind: 'palm_tree', x: 2045, y: 560, w: 58, h: 58, solid: true },
        { id: 'c_palm_2', kind: 'palm_tree', x: 2280, y: 345, w: 54, h: 54, solid: true },
        { id: 'c_palm_3', kind: 'palm_tree', x: 2595, y: 565, w: 58, h: 58, solid: true },
        { id: 'c_palm_4', kind: 'palm_tree', x: 2685, y: 355, w: 52, h: 52, solid: true },
        { id: 'c_umbrella_1', kind: 'beach_umbrella', x: 2124, y: 424, w: 56, h: 56, solid: false },
        { id: 'c_umbrella_2', kind: 'beach_umbrella', x: 2534, y: 420, w: 56, h: 56, solid: false },
        // Islas Paradisíacas (Isla Palmera & Isla Coral)
        { id: 'ip_palm_1', kind: 'palm_tree', x: 3520, y: 205, w: 56, h: 56, solid: true },
        { id: 'ip_palm_2', kind: 'palm_tree', x: 3805, y: 215, w: 56, h: 56, solid: true },
        { id: 'ip_palm_3', kind: 'palm_tree', x: 3530, y: 375, w: 52, h: 52, solid: true },
        { id: 'ip_umbrella_1', kind: 'beach_umbrella', x: 3765, y: 365, w: 54, h: 54, solid: false },
        { id: 'ic_palm_1', kind: 'palm_tree', x: 4050, y: 715, w: 56, h: 56, solid: true },
        { id: 'ic_palm_2', kind: 'palm_tree', x: 4355, y: 725, w: 56, h: 56, solid: true },
        { id: 'ic_palm_3', kind: 'palm_tree', x: 4340, y: 925, w: 54, h: 54, solid: true },
        { id: 'ic_umbrella_1', kind: 'beach_umbrella', x: 4075, y: 905, w: 54, h: 54, solid: false }
      );

      // Coastal seawalls, swim bay buoy boundaries, and marina pier guardrails
      this.walls.push(
        // Partial hedge/railing between Parque del Barrio north water & sea bay (keeps x=2005, y=315..660 open to walk onto sand)
        { x1: 2005, y1: 60, x2: 2005, y2: 315, thickness: 10 },
        // Swim bay north & east buoy ropes (prevents player swimming outside bay on foot)
        { x1: 2005, y1: 60, x2: 2735, y2: 60, thickness: 10 },
        { x1: 2735, y1: 60, x2: 2735, y2: 310, thickness: 10 },
        // East harbor seawall (leaves pier entrance y=685..775 completely open!)
        { x1: 2740, y1: 310, x2: 2740, y2: 685, thickness: 12 },
        { x1: 2740, y1: 775, x2: 2740, y2: 1220, thickness: 12 },
        // Wooden Marina Pier + Muelle de Cruceros guardrails (x=2740..3340, y=685..775)
        { x1: 2740, y1: 685, x2: 3340, y2: 685, thickness: 8 },
        { x1: 2740, y1: 775, x2: 3340, y2: 775, thickness: 8 },
        { x1: 3340, y1: 685, x2: 3340, y2: 775, thickness: 8 }
      );

      // Solid storefront footprints so player stands right at each storefront entrance
      for (const b of TOWN_BUSINESSES) {
        this.walls.push(
          { x1: b.x, y1: b.y, x2: b.x + b.w, y2: b.y, thickness: 10 },
          { x1: b.x, y1: b.y + b.h, x2: b.x + b.w, y2: b.y + b.h, thickness: 10 },
          { x1: b.x, y1: b.y, x2: b.x, y2: b.y + b.h, thickness: 10 },
          { x1: b.x + b.w, y1: b.y, x2: b.x + b.w, y2: b.y + b.h, thickness: 10 }
        );
        this.interactables.push({
          id: b.id,
          x: b.x + b.w * 0.5,
          y: b.y - 6,
          radius: 74,
          label: `${b.name}`,
        });
      }

      // Banco del Pueblo, Boutique, Muebles, Casino + New Coastal Shops (Supermercado, Hotel, Náutica)
      const serviceBuildings: Array<{
        id: HomeInteractKind;
        x: number;
        y: number;
        w: number;
        h: number;
        label: string;
      }> = [
        { id: 'town_bank', x: 915, y: 965, w: 220, h: 195, label: 'Entrar al Banco del Pueblo' },
        { id: 'shop_boutique', x: 1190, y: 965, w: 220, h: 195, label: 'Boutique Elegante (Comprar Ropa)' },
        { id: 'shop_furniture', x: 1465, y: 965, w: 220, h: 195, label: 'Muebles & Hogar (Mejorar Casa)' },
        { id: 'town_casino', x: 1740, y: 965, w: 220, h: 195, label: 'Casino del Pueblo (Jugar)' },
        { id: 'shop_supermarket', x: 2015, y: 965, w: 220, h: 195, label: 'Supermercado El Faro (Compras)' },
        { id: 'hotel_resort', x: 2290, y: 965, w: 220, h: 195, label: 'Hotel & Resort Costa Dorada' },
        { id: 'shop_nautical', x: 2555, y: 965, w: 175, h: 195, label: 'Tienda Náutica Puerto Azul' },
      ];

      for (const sb of serviceBuildings) {
        this.walls.push(
          { x1: sb.x, y1: sb.y, x2: sb.x + sb.w, y2: sb.y, thickness: 10 },
          { x1: sb.x, y1: sb.y + sb.h, x2: sb.x + sb.w, y2: sb.y + sb.h, thickness: 10 },
          { x1: sb.x, y1: sb.y, x2: sb.x, y2: sb.y + sb.h, thickness: 10 },
          { x1: sb.x + sb.w, y1: sb.y, x2: sb.x + sb.w, y2: sb.y + sb.h, thickness: 10 }
        );
        this.interactables.push({
          id: sb.id,
          x: sb.x + sb.w * 0.5,
          y: sb.y - 6,
          radius: 76,
          label: sb.label,
        });
      }

      // Inmobiliaria Costa on north side of Calle Mayor (x=1235..1455, y=465..650, facing sidewalk y=660)
      const realEstate = { x: 1235, y: 465, w: 220, h: 185 };
      this.walls.push(
        { x1: realEstate.x, y1: realEstate.y, x2: realEstate.x + realEstate.w, y2: realEstate.y, thickness: 10 },
        { x1: realEstate.x, y1: realEstate.y + realEstate.h, x2: realEstate.x + realEstate.w, y2: realEstate.y + realEstate.h, thickness: 10 },
        { x1: realEstate.x, y1: realEstate.y, x2: realEstate.x, y2: realEstate.y + realEstate.h, thickness: 10 },
        { x1: realEstate.x + realEstate.w, y1: realEstate.y, x2: realEstate.x + realEstate.w, y2: realEstate.y + realEstate.h, thickness: 10 }
      );
      this.interactables.push({
        id: 'shop_realestate',
        x: realEstate.x + realEstate.w * 0.5,
        y: realEstate.y + realEstate.h + 10,
        radius: 78,
        label: 'Inmobiliaria Costa (Pisos y Villas)',
      });

      // Ayuntamiento / Registro de la Propiedad on north side of Calle Mayor (x=1665..1925, y=455..650, facing sidewalk y=660)
      const townHall = { x: 1665, y: 455, w: 260, h: 195 };
      this.walls.push(
        { x1: townHall.x, y1: townHall.y, x2: townHall.x + townHall.w, y2: townHall.y, thickness: 10 },
        { x1: townHall.x, y1: townHall.y + townHall.h, x2: townHall.x + townHall.w, y2: townHall.y + townHall.h, thickness: 10 },
        { x1: townHall.x, y1: townHall.y, x2: townHall.x, y2: townHall.y + townHall.h, thickness: 10 },
        { x1: townHall.x + townHall.w, y1: townHall.y, x2: townHall.x + townHall.w, y2: townHall.y + townHall.h, thickness: 10 }
      );
      this.interactables.push({
        id: 'town_hall',
        x: townHall.x + townHall.w * 0.5,
        y: townHall.y + townHall.h + 10,
        radius: 82,
        label: 'Ayuntamiento / Registro de la Propiedad',
      });

      // Beach family activities, Marina dock boarding point & Island docks/chiringuitos
      this.interactables.push(
        { id: 'beach_elena', x: 2150, y: 465, radius: 66, label: 'Hablar con Elena en la playa' },
        { id: 'beach_lucas', x: 2435, y: 425, radius: 66, label: 'Hablar con Lucas en la arena' },
        { id: 'beach_sandcastle', x: 2235, y: 505, radius: 66, label: 'Construir castillo de arena con Lucas' },
        { id: 'beach_paddles', x: 2375, y: 470, radius: 66, label: 'Jugar a las palas de playa con Lucas' },
        { id: 'marina_dock', x: 2920, y: 712, radius: 82, label: 'Muelle del Puerto Deportivo' },
        { id: 'island_palmera_dock', x: 3680, y: 505, radius: 78, label: 'Subir al barco con Elena y Lucas' },
        { id: 'island_palmera_chiringuito', x: 3680, y: 255, radius: 74, label: 'Chiringuito Coco Loco (Isla Palmera)' },
        { id: 'island_coral_dock', x: 3945, y: 830, radius: 78, label: 'Subir al barco con Elena y Lucas' },
        { id: 'island_coral_chiringuito', x: 4205, y: 765, radius: 74, label: 'Chiringuito Coral Azul (Isla Coral)' },
        { id: 'island_elena', x: 3600, y: 315, radius: 68, label: 'Hablar con Elena en la isla' },
        { id: 'island_lucas', x: 3765, y: 335, radius: 68, label: 'Hablar con Lucas en la isla' }
      );

      this.townPedestrians = [
        {
          id: 'ped1',
          name: 'Vecina Marta',
          x: 240,
          y: 702,
          vx: 42,
          vy: 0,
          homeY: 702,
          minX: 90,
          maxX: 1450,
          shirtColor: '#B91C1C',
          hairColor: '#451A03',
          walkPhase: 0,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 240,
          targetY: 702,
          shopTimer: 0,
          carryingBag: false,
          bagTimer: 0,
          saleCooldown: 1.4,
        },
        {
          id: 'ped2',
          name: 'Don Carlos',
          x: 740,
          y: 705,
          vx: -38,
          vy: 0,
          homeY: 705,
          minX: 140,
          maxX: 1850,
          shirtColor: '#1D4ED8',
          hairColor: '#CBD5E1',
          walkPhase: 1.5,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 740,
          targetY: 705,
          shopTimer: 0,
          carryingBag: false,
          bagTimer: 0,
          saleCooldown: 2.6,
        },
        {
          id: 'ped3',
          name: 'Sofía',
          x: 205,
          y: 928,
          vx: 44,
          vy: 0,
          homeY: 928,
          minX: 85,
          maxX: 1620,
          shirtColor: '#047857',
          hairColor: '#78350F',
          walkPhase: 2.3,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 205,
          targetY: 928,
          shopTimer: 0,
          carryingBag: false,
          bagTimer: 0,
          saleCooldown: 0.6,
        },
        {
          id: 'ped4',
          name: 'Mecánico Dani',
          x: 560,
          y: 932,
          vx: -42,
          vy: 0,
          homeY: 932,
          minX: 100,
          maxX: 1880,
          shirtColor: '#C2410C',
          hairColor: '#18181B',
          walkPhase: 0.8,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 560,
          targetY: 932,
          shopTimer: 0,
          carryingBag: false,
          bagTimer: 0,
          saleCooldown: 1.5,
        },
        {
          id: 'ped5',
          name: 'Cliente Lucía',
          x: 760,
          y: 926,
          vx: 40,
          vy: 0,
          homeY: 926,
          minX: 110,
          maxX: 2460,
          shirtColor: '#7C3AED',
          hairColor: '#292524',
          walkPhase: 3.1,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 760,
          targetY: 926,
          shopTimer: 0,
          carryingBag: false,
          bagTimer: 0,
          saleCooldown: 2.1,
        },
        {
          id: 'ped6',
          name: 'Modista Clara',
          x: 1320,
          y: 930,
          vx: 42,
          vy: 0,
          homeY: 930,
          minX: 680,
          maxX: 2640,
          shirtColor: '#DB2777',
          hairColor: '#78350F',
          walkPhase: 1.1,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 1320,
          targetY: 930,
          shopTimer: 0,
          carryingBag: false,
          bagTimer: 0,
          saleCooldown: 2.8,
        },
        {
          id: 'ped7',
          name: 'Señor Hugo',
          x: 1620,
          y: 704,
          vx: -40,
          vy: 0,
          homeY: 704,
          minX: 860,
          maxX: 2660,
          shirtColor: '#0F766E',
          hairColor: '#3F3F46',
          walkPhase: 2.7,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 1620,
          targetY: 704,
          shopTimer: 0,
          carryingBag: false,
          bagTimer: 0,
          saleCooldown: 3.4,
        },
        {
          id: 'ped8',
          name: 'Turista Valeria',
          x: 2160,
          y: 702,
          vx: 38,
          vy: 0,
          homeY: 702,
          minX: 1700,
          maxX: 2690,
          shirtColor: '#EA580C',
          hairColor: '#78350F',
          walkPhase: 0.4,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2160,
          targetY: 702,
          shopTimer: 0,
          carryingBag: false,
          bagTimer: 0,
          saleCooldown: 1.8,
        },
        {
          id: 'ped9',
          name: 'Capitán Mateo',
          x: 2380,
          y: 930,
          vx: -42,
          vy: 0,
          homeY: 930,
          minX: 1720,
          maxX: 2680,
          shirtColor: '#0284C7',
          hairColor: '#CBD5E1',
          walkPhase: 1.9,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2380,
          targetY: 930,
          shopTimer: 0,
          carryingBag: false,
          bagTimer: 0,
          saleCooldown: 2.4,
        },
        {
          id: 'ped10',
          name: 'Turista Leo',
          x: 2110,
          y: 926,
          vx: 44,
          vy: 0,
          homeY: 926,
          minX: 1960,
          maxX: 2690,
          shirtColor: '#F59E0B',
          hairColor: '#451A03',
          walkPhase: 0.7,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2110,
          targetY: 926,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'icecream',
          bagTimer: 0,
          saleCooldown: 0.9,
        },
        {
          id: 'ped11',
          name: 'Bañista Sara',
          x: 2295,
          y: 704,
          vx: 40,
          vy: 0,
          homeY: 704,
          minX: 1995,
          maxX: 2705,
          shirtColor: '#EC4899',
          hairColor: '#713F12',
          walkPhase: 2.1,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2295,
          targetY: 704,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'icecream',
          bagTimer: 0,
          saleCooldown: 1.3,
        },
        {
          id: 'ped12',
          name: 'Navegante Marcos',
          x: 2835,
          y: 726,
          vx: 34,
          vy: 0,
          homeY: 726,
          minX: 2560,
          maxX: 3060,
          shirtColor: '#06B6D4',
          hairColor: '#1E293B',
          walkPhase: 1.2,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2835,
          targetY: 726,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'divegear',
          bagTimer: 0,
          saleCooldown: 1.1,
        },
        {
          id: 'ped13',
          name: 'Turista Paula',
          x: 2595,
          y: 928,
          vx: 41,
          vy: 0,
          homeY: 928,
          minX: 2010,
          maxX: 3010,
          shirtColor: '#8B5CF6',
          hairColor: '#92400E',
          walkPhase: 2.8,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2595,
          targetY: 928,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'jetski',
          bagTimer: 0,
          saleCooldown: 1.7,
        },
        {
          id: 'ped14',
          name: 'Turista Alba',
          x: 2040,
          y: 706,
          vx: 46,
          vy: 0,
          homeY: 706,
          minX: 1820,
          maxX: 2715,
          shirtColor: '#F43F5E',
          hairColor: '#451A03',
          walkPhase: 0.5,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2040,
          targetY: 706,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'icecream',
          bagTimer: 0,
          saleCooldown: 1.0,
        },
        {
          id: 'ped15',
          name: 'Turista Hugo',
          x: 2475,
          y: 702,
          vx: -43,
          vy: 0,
          homeY: 702,
          minX: 1960,
          maxX: 2720,
          shirtColor: '#14B8A6',
          hairColor: '#1E293B',
          walkPhase: 1.6,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2475,
          targetY: 702,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'bag',
          bagTimer: 0,
          saleCooldown: 1.5,
        },
        {
          id: 'ped16',
          name: 'Turista Clara',
          x: 2225,
          y: 928,
          vx: 41,
          vy: 0,
          homeY: 928,
          minX: 1980,
          maxX: 2700,
          shirtColor: '#D946EF',
          hairColor: '#78350F',
          walkPhase: 2.4,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2225,
          targetY: 928,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'icecream',
          bagTimer: 0,
          saleCooldown: 0.8,
        },
        {
          id: 'ped17',
          name: 'Turista Bruno',
          x: 2665,
          y: 706,
          vx: -39,
          vy: 0,
          homeY: 706,
          minX: 2020,
          maxX: 2990,
          shirtColor: '#2563EB',
          hairColor: '#27272A',
          walkPhase: 0.9,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2665,
          targetY: 706,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'jetski',
          bagTimer: 0,
          saleCooldown: 1.4,
        },
        {
          id: 'ped18',
          name: 'Turista Noa',
          x: 2955,
          y: 730,
          vx: -34,
          vy: 0,
          homeY: 730,
          minX: 2580,
          maxX: 3090,
          shirtColor: '#FB923C',
          hairColor: '#92400E',
          walkPhase: 2.0,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2955,
          targetY: 730,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'divegear',
          bagTimer: 0,
          saleCooldown: 1.2,
        },
        {
          id: 'ped19',
          name: 'Turista Diego',
          x: 1795,
          y: 704,
          vx: 44,
          vy: 0,
          homeY: 704,
          minX: 1220,
          maxX: 2560,
          shirtColor: '#10B981',
          hairColor: '#0F172A',
          walkPhase: 1.1,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 1795,
          targetY: 704,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'bag',
          bagTimer: 0,
          saleCooldown: 1.9,
        },
        // Cruise Ship disembarking families & tourists walking off Muelle de Cruceros into Town & Playa Familiar
        {
          id: 'cruise1',
          name: 'Familia Crucero 1',
          x: 3215,
          y: 730,
          vx: -48,
          vy: 0,
          homeY: 704,
          minX: 480,
          maxX: 2660,
          shirtColor: '#F43F5E',
          hairColor: '#451A03',
          walkPhase: 0.2,
          aiState: 'disembarking',
          targetBizId: null,
          targetX: 2690,
          targetY: 726,
          shopTimer: 0,
          carryingBag: true,
          carryKind: 'bag',
          bagTimer: 8,
          saleCooldown: 1.2,
          isCruiseTourist: true,
        },
        {
          id: 'cruise2',
          name: 'Familia Crucero 2',
          x: 3155,
          y: 742,
          vx: -46,
          vy: 0,
          homeY: 928,
          minX: 320,
          maxX: 2640,
          shirtColor: '#0EA5E9',
          hairColor: '#1E293B',
          walkPhase: 1.4,
          aiState: 'disembarking',
          targetBizId: null,
          targetX: 2690,
          targetY: 734,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'bag',
          bagTimer: 0,
          saleCooldown: 1.8,
          isCruiseTourist: true,
        },
        {
          id: 'cruise3',
          name: 'Turista Crucero Ana',
          x: 3060,
          y: 722,
          vx: -50,
          vy: 0,
          homeY: 575,
          minX: 2045,
          maxX: 2665,
          shirtColor: '#FACC15',
          hairColor: '#92400E',
          walkPhase: 2.3,
          aiState: 'disembarking',
          targetBizId: null,
          targetX: 2690,
          targetY: 722,
          shopTimer: 0,
          carryingBag: true,
          carryKind: 'icecream',
          bagTimer: 9,
          saleCooldown: 2.4,
          isCruiseTourist: true,
        },
        {
          id: 'cruise4',
          name: 'Turista Crucero Marco',
          x: 2980,
          y: 736,
          vx: -48,
          vy: 0,
          homeY: 932,
          minX: 160,
          maxX: 2590,
          shirtColor: '#14B8A6',
          hairColor: '#0F172A',
          walkPhase: 3.1,
          aiState: 'disembarking',
          targetBizId: null,
          targetX: 2690,
          targetY: 736,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'bag',
          bagTimer: 0,
          saleCooldown: 1.5,
          isCruiseTourist: true,
        },
        {
          id: 'cruise5',
          name: 'Turista Playa Sofía',
          x: 2120,
          y: 545,
          vx: 36,
          vy: 0,
          homeY: 545,
          minX: 2035,
          maxX: 2680,
          shirtColor: '#EC4899',
          hairColor: '#78350F',
          walkPhase: 0.7,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2120,
          targetY: 545,
          shopTimer: 0,
          carryingBag: true,
          carryKind: 'icecream',
          bagTimer: 12,
          saleCooldown: 3.2,
          isCruiseTourist: true,
        },
        {
          id: 'cruise6',
          name: 'Turista Playa Hugo',
          x: 2490,
          y: 385,
          vx: -38,
          vy: 0,
          homeY: 385,
          minX: 2050,
          maxX: 2690,
          shirtColor: '#FB923C',
          hairColor: '#18181B',
          walkPhase: 2.0,
          aiState: 'stroll',
          targetBizId: null,
          targetX: 2490,
          targetY: 385,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'bag',
          bagTimer: 0,
          saleCooldown: 3.8,
          isCruiseTourist: true,
        },
        {
          id: 'cruise7',
          name: 'Familia Crucero 3',
          x: 2860,
          y: 726,
          vx: -46,
          vy: 0,
          homeY: 706,
          minX: 220,
          maxX: 2620,
          shirtColor: '#A855F7',
          hairColor: '#451A03',
          walkPhase: 4.1,
          aiState: 'disembarking',
          targetBizId: null,
          targetX: 2690,
          targetY: 726,
          shopTimer: 0,
          carryingBag: true,
          carryKind: 'bag',
          bagTimer: 10,
          saleCooldown: 1.6,
          isCruiseTourist: true,
        },
        {
          id: 'cruise8',
          name: 'Turista Crucero Leo',
          x: 3260,
          y: 744,
          vx: -48,
          vy: 0,
          homeY: 495,
          minX: 2040,
          maxX: 2685,
          shirtColor: '#22C55E',
          hairColor: '#713F12',
          walkPhase: 1.9,
          aiState: 'disembarking',
          targetBizId: null,
          targetX: 2690,
          targetY: 744,
          shopTimer: 0,
          carryingBag: false,
          carryKind: 'icecream',
          bagTimer: 0,
          saleCooldown: 2.2,
          isCruiseTourist: true,
        },
      ];

      this.beachSwimmers = [
        {
          id: 'swim1',
          centerX: 2150,
          centerY: 185,
          radiusX: 78,
          radiusY: 36,
          speed: 0.55,
          phase: 0.4,
          x: 2150,
          y: 185,
          angle: 0,
          swimsuitColor: '#F43F5E',
          hairColor: '#451A03',
          hasFloat: false,
        },
        {
          id: 'swim2',
          centerX: 2345,
          centerY: 145,
          radiusX: 95,
          radiusY: 32,
          speed: -0.48,
          phase: 2.1,
          x: 2345,
          y: 145,
          angle: Math.PI,
          swimsuitColor: '#0EA5E9',
          hairColor: '#1E293B',
          hasFloat: true,
        },
        {
          id: 'swim3',
          centerX: 2535,
          centerY: 210,
          radiusX: 82,
          radiusY: 38,
          speed: 0.62,
          phase: 3.9,
          x: 2535,
          y: 210,
          angle: 0,
          swimsuitColor: '#FACC15',
          hairColor: '#78350F',
          hasFloat: false,
        },
        {
          id: 'swim4',
          centerX: 2645,
          centerY: 132,
          radiusX: 52,
          radiusY: 34,
          speed: -0.58,
          phase: 1.2,
          x: 2645,
          y: 132,
          angle: Math.PI,
          swimsuitColor: '#10B981',
          hairColor: '#0F172A',
          hasFloat: true,
        },
        {
          id: 'swim5',
          centerX: 2245,
          centerY: 235,
          radiusX: 74,
          radiusY: 28,
          speed: 0.51,
          phase: 5.0,
          x: 2245,
          y: 235,
          angle: 0,
          swimsuitColor: '#EC4899',
          hairColor: '#713F12',
          hasFloat: true,
        },
        {
          id: 'swim6',
          centerX: 2450,
          centerY: 118,
          radiusX: 68,
          radiusY: 26,
          speed: -0.54,
          phase: 3.1,
          x: 2450,
          y: 118,
          angle: Math.PI,
          swimsuitColor: '#F97316',
          hairColor: '#18181B',
          hasFloat: false,
        },
        {
          id: 'swim7',
          centerX: 3425,
          centerY: 315,
          radiusX: 28,
          radiusY: 56,
          speed: 0.45,
          phase: 0.9,
          x: 3425,
          y: 315,
          angle: 0,
          swimsuitColor: '#38BDF8',
          hairColor: '#451A03',
          hasFloat: true,
        },
        {
          id: 'swim8',
          centerX: 4312,
          centerY: 846,
          radiusX: 30,
          radiusY: 20,
          speed: -0.62,
          phase: 2.3,
          x: 4312,
          y: 846,
          angle: Math.PI,
          swimsuitColor: '#F43F5E',
          hairColor: '#1E293B',
          hasFloat: false,
        },
        {
          id: 'swim9',
          centerX: 2075,
          centerY: 130,
          radiusX: 48,
          radiusY: 28,
          speed: 0.56,
          phase: 1.7,
          x: 2075,
          y: 130,
          angle: 0,
          swimsuitColor: '#A855F7',
          hairColor: '#451A03',
          hasFloat: true,
        },
        {
          id: 'swim10',
          centerX: 2415,
          centerY: 242,
          radiusX: 84,
          radiusY: 24,
          speed: -0.49,
          phase: 4.1,
          x: 2415,
          y: 242,
          angle: Math.PI,
          swimsuitColor: '#22C55E',
          hairColor: '#78350F',
          hasFloat: false,
        },
        {
          id: 'swim11',
          centerX: 3915,
          centerY: 315,
          radiusX: 28,
          radiusY: 54,
          speed: -0.47,
          phase: 2.9,
          x: 3915,
          y: 315,
          angle: Math.PI,
          swimsuitColor: '#FACC15',
          hairColor: '#18181B',
          hasFloat: true,
        },
        {
          id: 'swim12',
          centerX: 2605,
          centerY: 252,
          radiusX: 62,
          radiusY: 22,
          speed: 0.53,
          phase: 0.3,
          x: 2605,
          y: 252,
          angle: 0,
          swimsuitColor: '#06B6D4',
          hairColor: '#92400E',
          hasFloat: true,
        },
      ];

      this.beachSunbathers = [
        {
          id: 'sun1',
          x: 2075,
          y: 385,
          towelColorA: '#EC4899',
          towelColorB: '#FDF2F8',
          swimsuitColor: '#BE185D',
          hairColor: '#451A03',
          angle: -Math.PI * 0.5,
          hasDrink: true,
        },
        {
          id: 'sun2',
          x: 2212,
          y: 376,
          towelColorA: '#0284C7',
          towelColorB: '#E0F2FE',
          swimsuitColor: '#0369A1',
          hairColor: '#1C1917',
          angle: -Math.PI * 0.5,
          hasDrink: false,
        },
        {
          id: 'sun3',
          x: 2345,
          y: 608,
          towelColorA: '#F59E0B',
          towelColorB: '#FEF3C7',
          swimsuitColor: '#EA580C',
          hairColor: '#78350F',
          angle: -Math.PI * 0.5,
          hasDrink: true,
        },
        {
          id: 'sun4',
          x: 2545,
          y: 486,
          towelColorA: '#10B981',
          towelColorB: '#D1FAE5',
          swimsuitColor: '#047857',
          hairColor: '#0F172A',
          angle: -Math.PI * 0.5,
          hasDrink: true,
        },
        {
          id: 'sun5',
          x: 2656,
          y: 504,
          towelColorA: '#8B5CF6',
          towelColorB: '#EDE9FE',
          swimsuitColor: '#6D28D9',
          hairColor: '#92400E',
          angle: -Math.PI * 0.5,
          hasDrink: false,
        },
        {
          id: 'sun6',
          x: 2450,
          y: 356,
          towelColorA: '#EF4444',
          towelColorB: '#FEE2E2',
          swimsuitColor: '#B91C1C',
          hairColor: '#292524',
          angle: -Math.PI * 0.5,
          hasDrink: true,
        },
        {
          id: 'sun7',
          x: 2628,
          y: 392,
          towelColorA: '#06B6D4',
          towelColorB: '#CFFAFE',
          swimsuitColor: '#0891B2',
          hairColor: '#78350F',
          angle: -Math.PI * 0.5,
          hasDrink: true,
        },
        {
          id: 'sun8',
          x: 2152,
          y: 598,
          towelColorA: '#D946EF',
          towelColorB: '#FAE8FF',
          swimsuitColor: '#A21CAF',
          hairColor: '#451A03',
          angle: -Math.PI * 0.5,
          hasDrink: false,
        },
        {
          id: 'sun9',
          x: 2505,
          y: 596,
          towelColorA: '#14B8A6',
          towelColorB: '#CCFBF1',
          swimsuitColor: '#0F766E',
          hairColor: '#1E293B',
          angle: -Math.PI * 0.5,
          hasDrink: true,
        },
        {
          id: 'sun10',
          x: 2052,
          y: 528,
          towelColorA: '#F43F5E',
          towelColorB: '#FFE4E6',
          swimsuitColor: '#E11D48',
          hairColor: '#451A03',
          angle: -Math.PI * 0.5,
          hasDrink: true,
        },
        {
          id: 'sun11',
          x: 2295,
          y: 590,
          towelColorA: '#3B82F6',
          towelColorB: '#DBEAFE',
          swimsuitColor: '#1D4ED8',
          hairColor: '#78350F',
          angle: -Math.PI * 0.5,
          hasDrink: false,
        },
        {
          id: 'sun12',
          x: 2418,
          y: 552,
          towelColorA: '#FACC15',
          towelColorB: '#FEF9C3',
          swimsuitColor: '#CA8A04',
          hairColor: '#18181B',
          angle: -Math.PI * 0.5,
          hasDrink: true,
        },
        {
          id: 'sun13',
          x: 2635,
          y: 445,
          towelColorA: '#10B981',
          towelColorB: '#D1FAE5',
          swimsuitColor: '#047857',
          hairColor: '#92400E',
          angle: -Math.PI * 0.5,
          hasDrink: true,
        },
        {
          id: 'sun14',
          x: 2665,
          y: 525,
          towelColorA: '#FB923C',
          towelColorB: '#FFEDD5',
          swimsuitColor: '#EA580C',
          hairColor: '#27272A',
          angle: -Math.PI * 0.5,
          hasDrink: false,
        },
      ];

      this.harborCruisers = [
        {
          id: 'jet1',
          kind: 'jetski',
          centerX: 3225,
          centerY: 365,
          radiusX: 72,
          radiusY: 165,
          speed: 0.72,
          phase: 0.5,
          x: 3225,
          y: 365,
          angle: Math.PI * 0.5,
          hullColor: '#EF4444',
          riderColor: '#FACC15',
        },
        {
          id: 'jet2',
          kind: 'jetski',
          centerX: 3295,
          centerY: 880,
          radiusX: 55,
          radiusY: 140,
          speed: -0.68,
          phase: 2.6,
          x: 3295,
          y: 880,
          angle: -Math.PI * 0.5,
          hullColor: '#06B6D4',
          riderColor: '#F97316',
        },
        {
          id: 'jet3',
          kind: 'jetski',
          centerX: 3040,
          centerY: 280,
          radiusX: 95,
          radiusY: 115,
          speed: 0.78,
          phase: 1.4,
          x: 3040,
          y: 280,
          angle: 0,
          hullColor: '#F59E0B',
          riderColor: '#EC4899',
        },
        {
          id: 'jet4',
          kind: 'jetski',
          centerX: 3985,
          centerY: 465,
          radiusX: 90,
          radiusY: 105,
          speed: -0.74,
          phase: 3.7,
          x: 3985,
          y: 465,
          angle: Math.PI,
          hullColor: '#10B981',
          riderColor: '#FDE047',
        },
        {
          id: 'rb1',
          kind: 'rental_boat',
          centerX: 3175,
          centerY: 1020,
          radiusX: 85,
          radiusY: 110,
          speed: 0.36,
          phase: 1.7,
          x: 3175,
          y: 1020,
          angle: 0,
          hullColor: '#F8FAFC',
          riderColor: '#0284C7',
        },
        {
          id: 'rb2',
          kind: 'rental_boat',
          centerX: 2945,
          centerY: 455,
          radiusX: 82,
          radiusY: 98,
          speed: -0.42,
          phase: 4.1,
          x: 2945,
          y: 455,
          angle: Math.PI,
          hullColor: '#E0F2FE',
          riderColor: '#EF4444',
        },
        {
          id: 'rb3',
          kind: 'rental_boat',
          centerX: 4330,
          centerY: 345,
          radiusX: 115,
          radiusY: 155,
          speed: 0.34,
          phase: 2.8,
          x: 4330,
          y: 345,
          angle: 0,
          hullColor: '#F8FAFC',
          riderColor: '#8B5CF6',
        },
        {
          id: 'tour1',
          kind: 'tour_boat',
          centerX: 3330,
          centerY: 460,
          radiusX: 125,
          radiusY: 145,
          speed: 0.28,
          phase: 0.3,
          x: 3330,
          y: 460,
          angle: 0,
          hullColor: '#F8FAFC',
          riderColor: '#10B981',
        },
        {
          id: 'tour2',
          kind: 'tour_boat',
          centerX: 3630,
          centerY: 850,
          radiusX: 155,
          radiusY: 165,
          speed: -0.26,
          phase: 2.2,
          x: 3630,
          y: 850,
          angle: Math.PI,
          hullColor: '#FEF3C7',
          riderColor: '#F59E0B',
        },
        {
          id: 'tour3',
          kind: 'tour_boat',
          centerX: 3560,
          centerY: 1095,
          radiusX: 195,
          radiusY: 62,
          speed: 0.25,
          phase: 4.9,
          x: 3560,
          y: 1095,
          angle: 0,
          hullColor: '#F8FAFC',
          riderColor: '#0284C7',
        },
        // Dedicated Tourist Excursion Boats sailing from Puerto Deportivo to the Reserva de Delfines & back!
        {
          id: 'tour_dolphin_1',
          kind: 'tour_boat',
          centerX: 3615,
          centerY: 945,
          radiusX: 92,
          radiusY: 72,
          speed: 0.32,
          phase: 0,
          x: 3380,
          y: 745,
          angle: 0.4,
          hullColor: '#FEF9C3',
          riderColor: '#EAB308',
          routeMode: 'dolphin_excursion',
          excursionProgress: 0.12,
          excursionRewarded: false,
          cameraFlashTimer: 0,
        },
        {
          id: 'tour_dolphin_2',
          kind: 'tour_boat',
          centerX: 3615,
          centerY: 945,
          radiusX: 84,
          radiusY: 66,
          speed: 0.3,
          phase: Math.PI,
          x: 3615,
          y: 880,
          angle: 0,
          hullColor: '#E0F2FE',
          riderColor: '#0EA5E9',
          routeMode: 'dolphin_excursion',
          excursionProgress: 0.6,
          excursionRewarded: false,
          cameraFlashTimer: 0,
        },
        {
          id: 'jet5',
          kind: 'jetski',
          centerX: 3320,
          centerY: 1095,
          radiusX: 110,
          radiusY: 56,
          speed: 0.72,
          phase: 0.8,
          x: 3320,
          y: 1095,
          angle: 0,
          hullColor: '#EC4899',
          riderColor: '#FDE047',
        },
        {
          id: 'rb4',
          kind: 'rental_boat',
          centerX: 4185,
          centerY: 525,
          radiusX: 120,
          radiusY: 85,
          speed: -0.36,
          phase: 1.5,
          x: 4185,
          y: 525,
          angle: Math.PI,
          hullColor: '#F8FAFC',
          riderColor: '#10B981',
        },
      ];
      this.dolphinDivers = [
        {
          id: 'diver1',
          phase: 0.4,
          orbitRx: 78,
          orbitRy: 58,
          speed: 0.42,
          offsetX: -12,
          offsetY: -8,
          x: DOLPHIN_RESERVE.x + 66,
          y: DOLPHIN_RESERVE.y - 8,
          angle: Math.PI * 0.5,
          suitColor: '#0EA5E9',
          maskColor: '#FACC15',
          hairColor: '#451A03',
        },
        {
          id: 'diver2',
          phase: 2.1,
          orbitRx: 88,
          orbitRy: 64,
          speed: -0.38,
          offsetX: 10,
          offsetY: 10,
          x: DOLPHIN_RESERVE.x - 42,
          y: DOLPHIN_RESERVE.y + 52,
          angle: -Math.PI * 0.4,
          suitColor: '#EC4899',
          maskColor: '#38BDF8',
          hairColor: '#1E293B',
        },
        {
          id: 'diver3',
          phase: 3.9,
          orbitRx: 66,
          orbitRy: 74,
          speed: 0.46,
          offsetX: 16,
          offsetY: -14,
          x: DOLPHIN_RESERVE.x - 32,
          y: DOLPHIN_RESERVE.y - 54,
          angle: 0.2,
          suitColor: '#10B981',
          maskColor: '#FB923C',
          hairColor: '#78350F',
        },
        {
          id: 'diver4',
          phase: 5.2,
          orbitRx: 94,
          orbitRy: 50,
          speed: -0.44,
          offsetX: -14,
          offsetY: 16,
          x: DOLPHIN_RESERVE.x + 48,
          y: DOLPHIN_RESERVE.y + 44,
          angle: Math.PI,
          suitColor: '#8B5CF6',
          maskColor: '#FDE047',
          hairColor: '#0F172A',
        },
      ];
      this.recentSales = [];
    } else {
      this.townPedestrians = [];
      this.beachSwimmers = [];
      this.beachSunbathers = [];
      this.harborCruisers = [];
      this.dolphinDivers = [];
      this.recentSales = [];
    }
  }

  public getFloorAt(x: number, y: number): FloorType {
    if (this.mode === 'home_and_town') {
      if (x >= 2740 && x <= 3345 && y >= 685 && y <= 775) return 'wood';
      if (x > 2005 && y < 660) return 'garden';
      if (x > 1185 && y <= 665) return 'garden';
      if (y > 665) return 'concrete';
    } else if (y > 665) {
      return 'concrete';
    }
    for (let i = this.rooms.length - 1; i >= 0; i--) {
      const r = this.rooms[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return r.floor;
      }
    }
    return 'wood';
  }

  public getNearestPrompt(
    ownedBusinesses: string[] = [],
    opts: {
      hotelShareOwned?: boolean;
      equippedBoat?: BoatId | null;
      businessShares?: Partial<BusinessShares>;
      ownedHomeUpgrades?: string[];
      townConcessionOwned?: boolean;
      townDeedOwned?: boolean;
    } = {}
  ): HomeInteractable | null {
    if (this.player.inBoat) {
      const dockTarget = this.getDockableTarget();
      const label =
        dockTarget === 'palmera'
          ? 'Atracar y bajar en Isla Palmera (con Elena y Lucas)'
          : dockTarget === 'coral'
            ? 'Atracar y bajar en Isla Coral (con Elena y Lucas)'
            : Math.hypot(this.boat.x - 2920, this.boat.y - 628) < 220
              ? 'Atracar en el Muelle Deportivo'
              : 'Volver y atracar en el Muelle Deportivo';
      return {
        id: 'dock_boat',
        x: this.boat.x,
        y: this.boat.y,
        radius: 999,
        label,
      };
    }

    const hasPool = (opts.ownedHomeUpgrades || []).includes('garden_pool');
    let best: HomeInteractable | null = null;
    let bestD = Infinity;
    for (const it of this.interactables) {
      if (it.id === 'garden_pool' && !hasPool) continue;
      if (
        (it.id === 'island_palmera_dock' || it.id === 'island_palmera_chiringuito') &&
        this.playerOnIsland !== 'palmera'
      ) {
        continue;
      }
      if (
        (it.id === 'island_coral_dock' || it.id === 'island_coral_chiringuito') &&
        this.playerOnIsland !== 'coral'
      ) {
        continue;
      }
      if ((it.id === 'island_elena' || it.id === 'island_lucas') && !this.playerOnIsland) {
        continue;
      }

      const islandElenaX = this.playerOnIsland === 'coral' ? 4135 : 3590;
      const islandElenaY = this.playerOnIsland === 'coral' ? 845 : 315;
      const islandLucasX = this.playerOnIsland === 'coral' ? 4285 : 3765;
      const islandLucasY = this.playerOnIsland === 'coral' ? 875 : 335;

      const ix =
        it.id === 'partner'
          ? this.partner.x
          : it.id === 'son'
          ? this.son.x
          : it.id === 'soccer'
          ? this.soccerBall.x
          : it.id === 'beach_elena'
          ? this.beachElena.x
          : it.id === 'beach_lucas'
          ? this.beachLucas.x
          : it.id === 'beach_paddles'
          ? this.beachBall.x
          : it.id === 'island_elena'
          ? islandElenaX
          : it.id === 'island_lucas'
          ? islandLucasX
          : it.x;
      const iy =
        it.id === 'partner'
          ? this.partner.y
          : it.id === 'son'
          ? this.son.y
          : it.id === 'soccer'
          ? this.soccerBall.y
          : it.id === 'beach_elena'
          ? this.beachElena.y
          : it.id === 'beach_lucas'
          ? this.beachLucas.y
          : it.id === 'beach_paddles'
          ? this.beachBall.y
          : it.id === 'island_elena'
          ? islandElenaY
          : it.id === 'island_lucas'
          ? islandLucasY
          : it.y;

      const d = Math.hypot(this.player.x - ix, this.player.y - iy);
      if (d <= it.radius && d < bestD) {
        if (it.id === 'study_door' && this.studyDoorOpen && d > 44) continue;
        // Prefer specific conversations/ball over pool toggle unless close to pool water
        if (it.id === 'garden_pool' && d > 72 && best) continue;

        const isAbsolute = Boolean(opts.townDeedOwned);
        const hotelPct = isAbsolute ? 100 : (opts.businessShares?.hotel ?? (opts.hotelShareOwned ? 25 : 0));
        const marinaPct = isAbsolute ? 100 : (opts.businessShares?.marina ?? 0);
        const superPct = isAbsolute ? 100 : (opts.businessShares?.supermarket ?? 0);
        const casinoPct = isAbsolute ? 100 : (opts.businessShares?.casino ?? 0);

        let label = it.label;
        if (it.id === 'tv' && this.tvOn) {
          label = 'Ver Telediario en la TV';
        } else if (it.id === 'garden_pool') {
          label = this.familyPoolSwim ? 'Salir de la piscina en familia' : 'BAÑARSE EN FAMILIA';
        } else if (it.id === 'study_door') {
          label = this.studyDoorOpen
            ? 'Cerrar Puerta del Estudio (Con llave)'
            : 'Abrir Estudio Secreto (Con llave)';
        } else if (it.id === 'biz_cafe' || it.id === 'biz_taller' || it.id === 'biz_lavadero') {
          const spec = TOWN_BUSINESSES.find((b) => b.id === it.id);
          if (spec) {
            label = isAbsolute
              ? `${spec.name} (100% DE TU PROPIEDAD)`
              : ownedBusinesses.includes(spec.id)
                ? `Gestionar ${spec.name}`
                : `Comprar ${spec.name} ($${spec.price.toLocaleString('es-ES')})`;
          }
        } else if (it.id === 'town_hall') {
          label = isAbsolute
            ? 'Ayuntamiento · Escritura Total (PROPIETARIO ABSOLUTO)'
            : 'Ayuntamiento / Registro de la Propiedad (Escritura Total)';
        } else if (it.id === 'town_bank') {
          label = isAbsolute
            ? 'Banco del Pueblo (Propietario Absoluto)'
            : opts.townConcessionOwned
              ? 'Banco del Pueblo (Dueño de Costa Dorada)'
              : 'Banco del Pueblo / Concesión Turística';
        } else if (it.id === 'shop_realestate') {
          label = isAbsolute
            ? 'Inmobiliaria Costa (100% DE TU PROPIEDAD)'
            : 'Inmobiliaria Costa (Comprar, Alquilar o Vender Pisos)';
        } else if (it.id === 'hotel_resort') {
          label = isAbsolute
            ? 'Hotel Costa Dorada (100% DE TU PROPIEDAD)'
            : hotelPct > 0
              ? `Hotel Costa Dorada (Socio ${hotelPct}% · Suites / Invertir)`
              : 'Hotel & Resort Costa Dorada (Suites / Invertir)';
        } else if (it.id === 'shop_supermarket') {
          label = isAbsolute
            ? 'Supermercado El Faro (100% DE TU PROPIEDAD)'
            : superPct > 0
              ? `Supermercado El Faro (Socio ${superPct}% · Compras)`
              : 'Supermercado El Faro (Compras / Invertir)';
        } else if (it.id === 'shop_nautical') {
          label = isAbsolute
            ? 'Puerto Deportivo & Náutica (100% DE TU PROPIEDAD)'
            : marinaPct > 0
              ? `Puerto Deportivo & Náutica (Socio ${marinaPct}%)`
              : 'Tienda Náutica & Puerto Deportivo (Barcos / Invertir)';
        } else if (it.id === 'town_casino') {
          label = isAbsolute
            ? 'Casino del Pueblo (100% DE TU PROPIEDAD)'
            : casinoPct > 0
              ? `Casino del Pueblo (Socio ${casinoPct}% · Jugar)`
              : 'Casino del Pueblo (Jugar / Invertir)';
        } else if (it.id === 'island_palmera_chiringuito') {
          label = isAbsolute
            ? 'Chiringuito "Coco Loco" (100% DE TU PROPIEDAD)'
            : 'Chiringuito "Coco Loco" (Isla Palmera)';
        } else if (it.id === 'island_coral_chiringuito') {
          label = isAbsolute
            ? 'Chiringuito "Coral Azul" (100% DE TU PROPIEDAD)'
            : 'Chiringuito "Coral Azul" (Isla Coral)';
        } else if (it.id === 'marina_dock') {
          label = opts.equippedBoat
            ? 'Subir al barco con Elena y Lucas (Ir a las islas)'
            : 'Muelle Deportivo (Compra un barco o invierte en Náutica)';
        } else if (it.id === 'beach_sandcastle') {
          label =
            this.beachSandcastleTier === 0
              ? 'Construir castillo de arena con Lucas'
              : this.beachSandcastleTier < 3
                ? `Ampliar castillo de arena (Nivel ${this.beachSandcastleTier}/3)`
                : 'Admira tu Gran Fortaleza de Arena (Reiniciar)';
        } else if (it.id === 'beach_paddles') {
          label = `Dar golpe de pala con Lucas (${this.beachBall.touches} toques)`;
        }
        bestD = d;
        best = { ...it, label };
      }
    }
    return best;
  }

  public kickSoccerBallFromPlayer() {
    const sb = this.soccerBall;
    const dx = this.son.x - sb.x;
    const dy = this.son.y + 18 - sb.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    sb.vx = (dx / d) * 145;
    sb.vy = (dy / d) * 145;
    sb.vz = 148;
    sb.touches += 1;
    sb.lucasReturnTimer = 0.72;
    sb.reactionTimer = 1.9;
    const cheers = ['¡Buen pase, papá!', '¡Toma toque!', '¡Vamos, golazo!', '¡Qué control!'];
    sb.reactionText = `${cheers[sb.touches % cheers.length]} (${sb.touches})`;
    heistAudio.playFootstep('garden', true, false);
  }

  public hitBeachPaddleBall() {
    const bb = this.beachBall;
    const dx = this.beachLucas.x - bb.x;
    const dy = this.beachLucas.y + 14 - bb.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    bb.vx = (dx / d) * 138;
    bb.vy = (dy / d) * 138;
    bb.vz = 156;
    bb.touches += 1;
    bb.lucasReturnTimer = 0.68;
    bb.reactionTimer = 2.0;
    const cheers = ['¡Qué revés, papá!', '¡Aire, que no caiga!', '¡Punto ganador!', '¡Brutal volea!'];
    bb.reactionText = `${cheers[bb.touches % cheers.length]} (${bb.touches})`;
    heistAudio.playKeycardPickup();
  }

  public buildSandcastle() {
    this.beachSandcastleTier = (this.beachSandcastleTier + 1) % 4;
    if (this.beachSandcastleTier === 0) this.beachSandcastleTier = 1;
    heistAudio.playTerminalComplete();
  }

  public toggleFamilyPoolSwim() {
    this.familyPoolSwim = !this.familyPoolSwim;
    if (this.familyPoolSwim) {
      this.poolReactionTimer = 5.0;
      this.poolSplashTimer = 1.2;
      this.poolReactionText = '¡Elena y Lucas: ¡Al agua todos! ¡Qué bien se nada juntos!';
      // Immediately place protagonist, Elena & Lucas squarely inside the garden pool water basin (898..1064, 448..580)
      this.player.x = 978;
      this.player.y = 516;
      this.player.swimming = true;
      this.partner.x = 1024;
      this.partner.y = 492;
      this.partner.angle = Math.PI * 0.85;
      this.son.x = 934;
      this.son.y = 538;
      this.son.angle = -Math.PI * 0.25;
      heistAudio.playCoinPickup();
    } else {
      this.poolReactionTimer = 0;
      this.poolSplashTimer = 0;
      this.poolReactionText = '';
      this.player.swimming = false;
      this.partner.x = this.partner.baseX;
      this.partner.y = this.partner.baseY;
      this.son.x = this.son.baseX;
      this.son.y = this.son.baseY;
      if (this.player.x >= 894 && this.player.x <= 1068 && this.player.y >= 444 && this.player.y <= 584) {
        this.player.x = 981;
        this.player.y = 428;
      }
      heistAudio.playDoorOpen(false);
    }
  }

  public getDockableTarget(): 'marina' | 'palmera' | 'coral' {
    if (Math.hypot(this.boat.x - 3680, this.boat.y - 560) < 210) return 'palmera';
    if (Math.hypot(this.boat.x - 3875, this.boat.y - 830) < 210) return 'coral';
    return 'marina';
  }

  public dockBoatToPier() {
    const target = this.getDockableTarget();
    this.player.inBoat = false;
    this.player.swimming = false;
    this.inDolphinReserve = false;
    this.divingWithDolphins = false;
    this.boat.speed = 0;

    if (target === 'palmera') {
      this.boat.x = 3680;
      this.boat.y = 568;
      this.boat.angle = 0;
      this.playerOnIsland = 'palmera';
      this.dockedAtIsland = 'palmera';
      this.player.x = 3680;
      this.player.y = 492;
      this.player.angle = -Math.PI * 0.5;
    } else if (target === 'coral') {
      this.boat.x = 3872;
      this.boat.y = 830;
      this.boat.angle = Math.PI * 0.5;
      this.playerOnIsland = 'coral';
      this.dockedAtIsland = 'coral';
      this.player.x = 3948;
      this.player.y = 830;
      this.player.angle = 0;
    } else {
      this.boat.x = 2920;
      this.boat.y = 628;
      this.boat.angle = 0;
      this.familyOnBoat = false;
      this.playerOnIsland = null;
      this.dockedAtIsland = null;
      this.player.x = 2920;
      this.player.y = 718;
      this.player.angle = -Math.PI * 0.5;
    }
    heistAudio.playDoorOpen(false);
  }

  public startDivingWithDolphins() {
    if (!this.player.inBoat || !this.inDolphinReserve) return false;
    this.divingWithDolphins = true;
    this.player.inBoat = false;
    this.player.swimming = true;
    this.boat.speed = 0;

    // Anchor player right next to the boat inside the golden buoy perimeter
    const dx = this.boat.x - DOLPHIN_RESERVE.x;
    const dy = this.boat.y - DOLPHIN_RESERVE.y;
    const d = Math.hypot(dx, dy);
    const maxR = DOLPHIN_RESERVE.radius - 26;
    const baseX = d > maxR ? DOLPHIN_RESERVE.x + (dx / d) * maxR : this.boat.x;
    const baseY = d > maxR ? DOLPHIN_RESERVE.y + (dy / d) * maxR : this.boat.y;
    this.player.x = baseX + 24;
    this.player.y = baseY + 18;
    this.diveElena.x = baseX - 24;
    this.diveElena.y = baseY - 18;
    this.diveLucas.x = baseX + 18;
    this.diveLucas.y = baseY - 26;
    this.dolphinFamilyBannerTimer = 5.5;
    heistAudio.playCoinPickup();
    return true;
  }

  public boardBoatFromDolphinDive() {
    if (!this.divingWithDolphins) return;
    this.divingWithDolphins = false;
    this.player.inBoat = true;
    this.player.swimming = false;
    this.familyOnBoat = true;
    this.inDolphinReserve = true;
    this.player.x = this.boat.x;
    this.player.y = this.boat.y;
    this.player.angle = this.boat.angle;
    heistAudio.playDoorOpen(false);
  }

  public step(
    input: HomeInput,
    ownedBusinesses: string[] = [],
    onShopSale?: (sale: ShopSaleEvent) => void,
    ownedHomeUpgrades: string[] = [],
    opts: {
      hotelShareOwned?: boolean;
      equippedBoat?: BoatId | null;
      ownedMarineGear?: string[];
      businessShares?: Partial<BusinessShares>;
      townConcessionOwned?: boolean;
      townDeedOwned?: boolean;
    } = {}
  ) {
    this.tick += 1;
    const dt = 1 / 60;
    const tSec = this.tick * dt;

    if (this.poolReactionTimer > 0) {
      this.poolReactionTimer = Math.max(0, this.poolReactionTimer - dt);
    }
    if (this.poolSplashTimer > 0) {
      this.poolSplashTimer = Math.max(0, this.poolSplashTimer - dt);
    }

    if (this.dolphinFamilyBannerTimer > 0) {
      this.dolphinFamilyBannerTimer = Math.max(0, this.dolphinFamilyBannerTimer - dt);
    }
    if (this.dolphinFamilyIncomeCooldown > 0) {
      this.dolphinFamilyIncomeCooldown = Math.max(0, this.dolphinFamilyIncomeCooldown - dt);
    }

    // Gentle living room & garden idle motion for Elena and Lucas (or literally swimming INSIDE the garden pool with you!)
    if (this.familyPoolSwim) {
      // Keep Elena & Lucas squarely inside the crystal water basin (x: 916..1046, y: 466..564), swimming happily alongside the player
      const pTargetX = Math.max(924, Math.min(1042, 1020 + Math.sin(tSec * 1.15) * 18));
      const pTargetY = Math.max(468, Math.min(558, 492 + Math.cos(tSec * 0.95) * 16));
      const prevPx = this.partner.x;
      const prevPy = this.partner.y;
      this.partner.x += (pTargetX - this.partner.x) * 0.14;
      this.partner.y += (pTargetY - this.partner.y) * 0.14;
      if (Math.hypot(this.partner.x - prevPx, this.partner.y - prevPy) > 0.05) {
        this.partner.angle = Math.atan2(this.partner.y - prevPy, this.partner.x - prevPx);
      }

      const sTargetX = Math.max(918, Math.min(1038, 938 + Math.cos(tSec * 1.45) * 20));
      const sTargetY = Math.max(472, Math.min(560, 540 + Math.sin(tSec * 1.35) * 14));
      const prevSx = this.son.x;
      const prevSy = this.son.y;
      this.son.x += (sTargetX - this.son.x) * 0.14;
      this.son.y += (sTargetY - this.son.y) * 0.14;
      if (Math.hypot(this.son.x - prevSx, this.son.y - prevSy) > 0.05) {
        this.son.angle = Math.atan2(this.son.y - prevSy, this.son.x - prevSx);
      }
    } else {
      this.partner.x = this.partner.baseX + Math.sin(tSec * 0.7) * 14;
      this.partner.y = this.partner.baseY + Math.cos(tSec * 0.5) * 6;
      const dPartner = Math.hypot(this.player.x - this.partner.x, this.player.y - this.partner.y);
      if (dPartner < 110) {
        const a = Math.atan2(this.player.y - this.partner.y, this.player.x - this.partner.x);
        this.partner.angle += normalizeAngleDiff(a, this.partner.angle) * 0.12;
      }

      this.son.x = this.son.baseX + Math.sin(tSec * 1.1) * 18;
      this.son.y = this.son.baseY + Math.sin(tSec * 2.2) * 8;
      const dSon = Math.hypot(this.player.x - this.son.x, this.player.y - this.son.y);
      if (dSon < 115) {
        const a = Math.atan2(this.player.y - this.son.y, this.player.x - this.son.x);
        this.son.angle += normalizeAngleDiff(a, this.son.angle) * 0.14;
      } else {
        const ballA = Math.atan2(this.soccerBall.y - this.son.y, this.soccerBall.x - this.son.x);
        this.son.angle += normalizeAngleDiff(ballA, this.son.angle) * 0.08;
      }
    }

    // Beach Elena & Lucas idle motion (in home_and_town mode)
    if (this.mode === 'home_and_town') {
      this.beachElena.x = this.beachElena.baseX + Math.sin(tSec * 0.55) * 8;
      this.beachElena.y = this.beachElena.baseY + Math.cos(tSec * 0.45) * 4;
      if (Math.hypot(this.player.x - this.beachElena.x, this.player.y - this.beachElena.y) < 115) {
        const a = Math.atan2(this.player.y - this.beachElena.y, this.player.x - this.beachElena.x);
        this.beachElena.angle += normalizeAngleDiff(a, this.beachElena.angle) * 0.12;
      }

      this.beachLucas.x = this.beachLucas.baseX + Math.sin(tSec * 1.35) * 18;
      this.beachLucas.y = this.beachLucas.baseY + Math.cos(tSec * 2.1) * 8;
      if (Math.hypot(this.player.x - this.beachLucas.x, this.player.y - this.beachLucas.y) < 120) {
        const a = Math.atan2(this.player.y - this.beachLucas.y, this.player.x - this.beachLucas.x);
        this.beachLucas.angle += normalizeAngleDiff(a, this.beachLucas.angle) * 0.14;
      } else {
        const ba = Math.atan2(this.beachBall.y - this.beachLucas.y, this.beachBall.x - this.beachLucas.x);
        this.beachLucas.angle += normalizeAngleDiff(ba, this.beachLucas.angle) * 0.08;
      }

      // Beach paddleball rally physics (sand area x=2295..2520, y=345..575)
      const bb = this.beachBall;
      if (bb.reactionTimer > 0) bb.reactionTimer = Math.max(0, bb.reactionTimer - dt);
      if (bb.lucasReturnTimer > 0) {
        bb.lucasReturnTimer -= dt;
        if (bb.lucasReturnTimer <= 0) {
          bb.lucasReturnTimer = 0;
          const onBeach = this.player.x > 2180 && this.player.x < 2580 && this.player.y > 325 && this.player.y < 600;
          const tx = onBeach ? this.player.x : 2375;
          const ty = onBeach ? this.player.y : 470;
          const dx = tx - bb.x;
          const dy = ty - bb.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          bb.vx = (dx / d) * Math.min(130, d * 1.5);
          bb.vy = (dy / d) * Math.min(130, d * 1.5);
          bb.vz = 140;
          heistAudio.playFootstep('garden', false, false);
        }
      }
      bb.x += bb.vx * dt;
      bb.y += bb.vy * dt;
      bb.vx *= 0.945;
      bb.vy *= 0.945;
      bb.z += bb.vz * dt;
      bb.vz -= 430 * dt;
      if (bb.z <= 0) {
        bb.z = 0;
        bb.vz = Math.abs(bb.vz) > 40 ? -bb.vz * 0.5 : 0;
      }
      if (bb.x < 2295) {
        bb.x = 2295;
        bb.vx = Math.abs(bb.vx) * 0.6;
      }
      if (bb.x > 2520) {
        bb.x = 2520;
        bb.vx = -Math.abs(bb.vx) * 0.6;
      }
      if (bb.y < 345) {
        bb.y = 345;
        bb.vy = Math.abs(bb.vy) * 0.6;
      }
      if (bb.y > 575) {
        bb.y = 575;
        bb.vy = -Math.abs(bb.vy) * 0.6;
      }
    }

    // Soccer ball physics in garden (x=895..1140, y=280..585, or <=442 when pool is built)
    const hasPool = ownedHomeUpgrades.includes('garden_pool');
    const ballMaxY = hasPool ? 442 : 575;
    const sb = this.soccerBall;
    if (sb.reactionTimer > 0) sb.reactionTimer = Math.max(0, sb.reactionTimer - dt);
    if (sb.lucasReturnTimer > 0) {
      sb.lucasReturnTimer -= dt;
      if (sb.lucasReturnTimer <= 0) {
        sb.lucasReturnTimer = 0;
        const inUpperLawn = this.player.x > 880 && this.player.x < 1150 && this.player.y < ballMaxY;
        const targetX = inUpperLawn ? this.player.x : 975;
        const targetY = inUpperLawn ? this.player.y : 382;
        const dx = targetX - sb.x;
        const dy = targetY - sb.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        sb.vx = (dx / d) * Math.min(135, d * 1.6);
        sb.vy = (dy / d) * Math.min(135, d * 1.6);
        sb.vz = 128;
        heistAudio.playFootstep('garden', false, false);
      }
    }
    sb.x += sb.vx * dt;
    sb.y += sb.vy * dt;
    sb.vx *= 0.94;
    sb.vy *= 0.94;
    sb.z += sb.vz * dt;
    sb.vz -= 460 * dt;
    if (sb.z <= 0) {
      sb.z = 0;
      if (Math.abs(sb.vz) > 45) {
        sb.vz = -sb.vz * 0.48;
      } else {
        sb.vz = 0;
      }
    }
    if (sb.x < 900) {
      sb.x = 900;
      sb.vx = Math.abs(sb.vx) * 0.6;
    }
    if (sb.x > 1135) {
      sb.x = 1135;
      sb.vx = -Math.abs(sb.vx) * 0.6;
    }
    if (sb.y < 290) {
      sb.y = 290;
      sb.vy = Math.abs(sb.vy) * 0.6;
    }
    if (sb.y > ballMaxY) {
      sb.y = ballMaxY;
      sb.vy = -Math.abs(sb.vy) * 0.6;
    }

    // Beach swimmers, offshore tourist jet-skis/excursion boats & Cruise Ship animation
    const tourMultGlobal = opts.townDeedOwned || opts.townConcessionOwned ? 2 : 1;
    if (this.mode === 'home_and_town') {
      for (const sw of this.beachSwimmers) {
        sw.phase += sw.speed * dt;
        const prevX = sw.x;
        const prevY = sw.y;
        sw.x = sw.centerX + Math.cos(sw.phase) * sw.radiusX;
        sw.y = sw.centerY + Math.sin(sw.phase) * sw.radiusY;
        sw.angle = Math.atan2(sw.y - prevY, sw.x - prevX);
      }
      for (const dv of this.dolphinDivers) {
        dv.phase += dv.speed * dt;
        const prevX = dv.x;
        const prevY = dv.y;
        dv.x = DOLPHIN_RESERVE.x + dv.offsetX + Math.cos(dv.phase) * dv.orbitRx;
        dv.y = DOLPHIN_RESERVE.y + dv.offsetY + Math.sin(dv.phase) * dv.orbitRy;
        dv.angle = Math.atan2(dv.y - prevY, dv.x - prevX);
      }
      for (const hc of this.harborCruisers) {
        if (hc.cameraFlashTimer && hc.cameraFlashTimer > 0) {
          hc.cameraFlashTimer = Math.max(0, hc.cameraFlashTimer - dt);
        }
        if (hc.routeMode === 'dolphin_excursion') {
          // 0..0.32: sail Puerto Deportivo -> Reserva de Delfines
          // 0.32..0.68: slow scenic orbit inside Reserva de Delfines watching dolphins + generating income!
          // 0.68..1.0: sail back to Puerto Deportivo
          const prevP = hc.excursionProgress ?? 0;
          const stepRate = prevP >= 0.32 && prevP <= 0.68 ? 0.042 : 0.055;
          let p = prevP + stepRate * dt;
          if (p >= 1) {
            p -= 1;
            hc.excursionRewarded = false;
          }
          hc.excursionProgress = p;
          const prevX = hc.x;
          const prevY = hc.y;
          const startX = 3355;
          const startY = 720;
          const entryX = DOLPHIN_RESERVE.x - hc.radiusX;
          const entryY = DOLPHIN_RESERVE.y;
          if (p < 0.32) {
            const u = p / 0.32;
            const ease = u * u * (3 - 2 * u);
            hc.x = startX + (entryX - startX) * ease + Math.sin(u * Math.PI) * 35;
            hc.y = startY + (entryY - startY) * ease - Math.sin(u * Math.PI) * 28;
          } else if (p <= 0.68) {
            const u = (p - 0.32) / 0.36;
            const theta = Math.PI + u * Math.PI * 2;
            hc.x = DOLPHIN_RESERVE.x + Math.cos(theta) * hc.radiusX;
            hc.y = DOLPHIN_RESERVE.y + Math.sin(theta) * hc.radiusY;
            if (Math.sin(tSec * 5 + (hc.phase || 0)) > 0.92) {
              hc.cameraFlashTimer = 0.25;
            }
            if (!hc.excursionRewarded && u > 0.28) {
              hc.excursionRewarded = true;
              const income = 12000 * tourMultGlobal;
              this.saleSeq += 1;
              const sale: ShopSaleEvent = {
                id: this.saleSeq,
                bizId: 'biz_dolphins',
                bizName: 'Reserva de Delfines',
                amount: income,
                isBankDividend: true,
                x: DOLPHIN_RESERVE.x,
                y: DOLPHIN_RESERVE.y - 38,
                timer: 3.0,
              };
              this.recentSales.push(sale);
              onShopSale?.(sale);
            }
          } else {
            const u = (p - 0.68) / 0.32;
            const ease = u * u * (3 - 2 * u);
            hc.x = entryX + (startX - entryX) * ease - Math.sin(u * Math.PI) * 30;
            hc.y = entryY + (startY - entryY) * ease + Math.sin(u * Math.PI) * 24;
          }
          if (Math.hypot(hc.x - prevX, hc.y - prevY) > 0.05) {
            hc.angle = Math.atan2(hc.y - prevY, hc.x - prevX);
          }
        } else {
          hc.phase += hc.speed * dt;
          const prevX = hc.x;
          const prevY = hc.y;
          hc.x = hc.centerX + Math.cos(hc.phase) * hc.radiusX;
          hc.y = hc.centerY + Math.sin(hc.phase) * hc.radiusY;
          hc.angle = Math.atan2(hc.y - prevY, hc.x - prevX);
        }
      }

      // Animated Cruise Ship arriving at Muelle de Cruceros & disembarking tourist groups
      const cs = this.cruiseShip;
      cs.timer -= dt;
      if (cs.phase === 'docked') {
        cs.x = 3235;
        cs.y = 824 + Math.sin(tSec * 1.4) * 1.6;
        cs.angle = Math.PI;
        cs.gangwayOpen = true;
        if (cs.timer <= 0) {
          cs.phase = 'departing';
          cs.timer = 7.5;
          cs.gangwayOpen = false;
        }
      } else if (cs.phase === 'departing') {
        const u = 1 - Math.max(0, cs.timer / 7.5);
        const ease = u * u * (3 - 2 * u);
        cs.x = 3235 + (3470 - 3235) * ease;
        cs.y = 824 + (1165 - 824) * ease;
        cs.angle = Math.atan2(1165 - 824, 3470 - 3235);
        if (cs.timer <= 0) {
          cs.phase = 'at_sea';
          cs.timer = 3.5;
        }
      } else if (cs.phase === 'at_sea') {
        cs.x = 3470 + Math.sin(tSec * 0.8) * 18;
        cs.y = 1165;
        cs.angle = Math.PI;
        if (cs.timer <= 0) {
          cs.phase = 'arriving';
          cs.timer = 7.5;
        }
      } else if (cs.phase === 'arriving') {
        const u = 1 - Math.max(0, cs.timer / 7.5);
        const ease = u * u * (3 - 2 * u);
        cs.x = 3470 + (3235 - 3470) * ease;
        cs.y = 1165 + (824 - 1165) * ease;
        cs.angle = Math.atan2(824 - 1165, 3235 - 3470);
        if (cs.timer <= 0) {
          cs.phase = 'docked';
          cs.timer = 20;
          cs.gangwayOpen = true;
          cs.waveCount += 1;
          // Disembark a fresh wave of cruise tourists onto Muelle de Cruceros!
          let respawned = 0;
          for (const ped of this.townPedestrians) {
            if (ped.isCruiseTourist && ped.aiState === 'stroll' && respawned < 4) {
              ped.x = 3225 + respawned * 22;
              ped.y = 732 + (respawned % 2) * 12;
              ped.aiState = 'disembarking';
              ped.targetBizId = null;
              ped.carryingBag = respawned % 2 === 0;
              ped.bagTimer = 8;
              ped.saleCooldown = 1.2 + respawned * 0.5;
              respawned++;
            }
          }
          const portFee = 18000 * tourMultGlobal;
          this.saleSeq += 1;
          const sale: ShopSaleEvent = {
            id: this.saleSeq,
            bizId: 'biz_cruise',
            bizName: 'Muelle de Cruceros',
            amount: portFee,
            isBankDividend: true,
            x: 3235,
            y: 710,
            timer: 3.2,
          };
          this.recentSales.push(sale);
          onShopSale?.(sale);
        }
      }
    }

    // Update floating shop sale popups
    for (let i = this.recentSales.length - 1; i >= 0; i--) {
      this.recentSales[i].timer -= dt;
      if (this.recentSales[i].timer <= 0) {
        this.recentSales.splice(i, 1);
      }
    }

    // Town & Coastal venues where tourists/customers actively walk in, buy, and generate income
    const shares: BusinessShares = {
      hotel: opts.businessShares?.hotel ?? (opts.hotelShareOwned ? 25 : 0),
      marina: opts.businessShares?.marina ?? 0,
      supermarket: opts.businessShares?.supermarket ?? 0,
      casino: opts.businessShares?.casino ?? 0,
    };

    interface VenueTarget {
      id: ShopBizId;
      name: string;
      x: number;
      w: number;
      y: number;
      doorX: number;
      doorY: number;
      income: number;
      isBankDividend: boolean;
      carryKind: 'bag' | 'icecream' | 'divegear' | 'jetski';
    }

    const activeVenues: VenueTarget[] = [
      ...TOWN_BUSINESSES.filter((b) => ownedBusinesses.includes(b.id)).map((b) => ({
        id: b.id as ShopBizId,
        name: b.name,
        x: b.x,
        w: b.w,
        y: b.y,
        doorX: b.x + b.w * 0.5,
        doorY: b.y + 28,
        income: b.id === 'biz_cafe' ? 4500 : b.id === 'biz_taller' ? 8500 : 12500,
        isBankDividend: false,
        carryKind: 'bag' as const,
      })),
    ];

    // Coastal & leisure venues ALWAYS attract animated tourists; when player holds partner shares (>0%), each tourist leaves live bank income!
    if (this.mode === 'home_and_town') {
      const tourMult = opts.townDeedOwned || opts.townConcessionOwned ? 2 : 1;
      const supSpec = PARTNER_INVESTMENTS.supermarket;
      activeVenues.push({
        id: 'biz_supermarket',
        name: supSpec.shortName,
        x: supSpec.x,
        w: supSpec.w,
        y: supSpec.y,
        doorX: supSpec.x + supSpec.w * 0.5,
        doorY: supSpec.y + 28,
        income: Math.round((supSpec.touristSaleAt100 * shares.supermarket) / 100) * tourMult,
        isBankDividend: true,
        carryKind: 'icecream',
      });

      const hotSpec = PARTNER_INVESTMENTS.hotel;
      activeVenues.push({
        id: 'biz_hotel',
        name: hotSpec.shortName,
        x: hotSpec.x,
        w: hotSpec.w,
        y: hotSpec.y,
        doorX: hotSpec.x + hotSpec.w * 0.5,
        doorY: hotSpec.y + 28,
        income: Math.round((hotSpec.touristSaleAt100 * shares.hotel) / 100) * tourMult,
        isBankDividend: true,
        carryKind: 'bag',
      });

      const marSpec = PARTNER_INVESTMENTS.marina;
      activeVenues.push({
        id: 'biz_marina',
        name: marSpec.shortName,
        x: marSpec.x,
        w: marSpec.w,
        y: marSpec.y,
        doorX: 2910, // Tourists walk out onto the Marina Pier to rent jet skis & dive gear
        doorY: 726,
        income: Math.round((marSpec.touristSaleAt100 * shares.marina) / 100) * tourMult,
        isBankDividend: true,
        carryKind: 'jetski',
      });

      if (shares.casino > 0) {
        const casSpec = PARTNER_INVESTMENTS.casino;
        activeVenues.push({
          id: 'biz_casino',
          name: casSpec.shortName,
          x: casSpec.x,
          w: casSpec.w,
          y: casSpec.y,
          doorX: casSpec.x + casSpec.w * 0.5,
          doorY: casSpec.y + 28,
          income: Math.round((casSpec.touristSaleAt100 * shares.casino) / 100) * tourMult,
          isBankDividend: true,
          carryKind: 'bag',
        });
      }
    }

    for (let idx = 0; idx < this.townPedestrians.length; idx++) {
      const ped = this.townPedestrians[idx];
      if (ped.bagTimer > 0) {
        ped.bagTimer = Math.max(0, ped.bagTimer - dt);
        if (ped.bagTimer <= 0) ped.carryingBag = false;
      }
      if (ped.saleCooldown > 0) {
        ped.saleCooldown = Math.max(0, ped.saleCooldown - dt);
      }

      if (ped.aiState === 'disembarking') {
        // Walk west along Muelle de Cruceros (x=3250 -> 2690) then fan out into Playa Familiar & Town shops!
        ped.vx = -54;
        ped.vy = 0;
        ped.x += ped.vx * dt;
        ped.walkPhase += dt * 7.0;
        if (ped.x <= 2695) {
          ped.x = 2695;
          ped.y = ped.homeY < 640 ? ped.homeY : ped.homeY > 850 ? 928 : 706;
          ped.vx = -44;
          ped.vy = 0;
          ped.aiState = 'stroll';
        }
      } else if (ped.aiState === 'stroll') {
        const strollSpeed = 42;
        const dir = ped.vx >= 0 ? 1 : -1;
        ped.vx = dir * strollSpeed;
        ped.vy = 0;
        ped.x += ped.vx * dt;
        ped.walkPhase += dt * 5.8;
        if (ped.x <= ped.minX) {
          ped.x = ped.minX;
          ped.vx = strollSpeed;
        } else if (ped.x >= ped.maxX) {
          ped.x = ped.maxX;
          ped.vx = -strollSpeed;
        }

        if (activeVenues.length > 0 && ped.saleCooldown <= 0 && !ped.carryingBag) {
          // Coastal tourists (ped8..ped13) prefer coastal shops/marina; town residents visit nearby venues
          const pool =
            idx >= 7
              ? activeVenues.filter(
                  (v) =>
                    v.id === 'biz_supermarket' ||
                    v.id === 'biz_hotel' ||
                    v.id === 'biz_marina' ||
                    v.id === 'biz_casino'
                )
              : activeVenues;
          const picks = pool.length > 0 ? pool : activeVenues;
          const chosen = picks[(idx + Math.floor(tSec * 2)) % picks.length];
          ped.aiState = 'walking_to_shop';
          ped.targetBizId = chosen.id;
          ped.targetX = chosen.doorX;
          ped.targetY = chosen.doorY;
        }
      } else if (ped.aiState === 'walking_to_shop') {
        const venue = activeVenues.find((v) => v.id === ped.targetBizId);
        if (!venue) {
          ped.aiState = 'stroll';
          ped.targetBizId = null;
          ped.y = ped.homeY;
          continue;
        }
        const doorX = venue.doorX;
        const doorY = venue.doorY;
        const isPierTarget = venue.id === 'biz_marina';
        const sidewalkY = isPierTarget ? 726 : 930;
        let wpX = doorX;
        let wpY = sidewalkY;

        if (isPierTarget) {
          // Walk north across coastal crosswalk (x=2262) if south of street, then walk east onto wooden pier
          if (ped.y > 760) {
            const crossX = ped.x > 2500 ? 2262 : Math.max(1980, Math.min(2262, ped.x));
            if (Math.abs(ped.x - crossX) > 8 && ped.y > 895) {
              wpX = crossX;
              wpY = ped.y;
            } else {
              wpX = crossX;
              wpY = 726;
            }
          } else {
            wpX = doorX;
            wpY = doorY;
          }
        } else if (ped.y < 895) {
          const crosswalks = [239, 1014, 1454, 1729, 1980, 2262];
          let crossX = crosswalks[0];
          for (const cx of crosswalks) {
            if (Math.abs(ped.x - cx) < Math.abs(ped.x - crossX)) crossX = cx;
          }
          if (Math.abs(ped.x - crossX) > 6 && ped.y < 745) {
            wpX = crossX;
            wpY = ped.y;
          } else {
            wpX = crossX;
            wpY = sidewalkY;
          }
        } else if (Math.abs(ped.x - doorX) > 6) {
          wpX = doorX;
          wpY = sidewalkY;
        } else {
          wpX = doorX;
          wpY = doorY;
        }

        const dx = wpX - ped.x;
        const dy = wpY - ped.y;
        const dist = Math.hypot(dx, dy);
        const speed = 58;
        if (dist > 3) {
          ped.vx = (dx / dist) * speed;
          ped.vy = (dy / dist) * speed;
          ped.x += ped.vx * dt;
          ped.y += ped.vy * dt;
          ped.walkPhase += dt * 7.2;
        }

        if (Math.hypot(ped.x - doorX, ped.y - doorY) <= 7) {
          ped.x = doorX;
          ped.y = doorY;
          ped.vx = 0;
          ped.vy = 0;
          ped.aiState = 'shopping';
          ped.shopTimer = 2.2 + (idx % 3) * 0.65;
        }
      } else if (ped.aiState === 'shopping') {
        ped.shopTimer -= dt;
        if (ped.shopTimer <= 0) {
          const venue = activeVenues.find((v) => v.id === ped.targetBizId);
          if (venue) {
            ped.carryingBag = true;
            ped.carryKind = venue.carryKind;
            ped.bagTimer = 7.5;
            if (venue.income > 0) {
              this.saleSeq += 1;
              const sale: ShopSaleEvent = {
                id: this.saleSeq,
                bizId: venue.id,
                bizName: venue.name,
                amount: venue.income,
                isBankDividend: venue.isBankDividend,
                x: venue.id === 'biz_marina' ? 2910 : venue.x + venue.w * 0.5,
                y: venue.id === 'biz_marina' ? 700 : venue.y - 16,
                timer: 2.6,
              };
              this.recentSales.push(sale);
              onShopSale?.(sale);
              heistAudio.playCoinPickup();
            }
          }
          ped.aiState = 'exiting_shop';
          ped.homeY = venue?.id === 'biz_marina' ? 726 : 928 + (idx % 3) * 4;
          ped.targetY = ped.homeY;
        }
      } else if (ped.aiState === 'exiting_shop') {
        if (ped.targetBizId === 'biz_marina') {
          ped.vx = -52;
          ped.vy = 0;
          ped.x += ped.vx * dt;
          ped.walkPhase += dt * 6.5;
          if (ped.x <= 2680) {
            ped.y = 706;
            ped.homeY = 706;
            ped.vy = 0;
            ped.vx = -42;
            ped.aiState = 'stroll';
            ped.targetBizId = null;
            ped.saleCooldown = 4.5 + (idx % 3) * 1.6;
          }
        } else {
          ped.vx = 0;
          ped.vy = -52;
          ped.y += ped.vy * dt;
          ped.walkPhase += dt * 6.5;
          if (ped.y <= ped.homeY) {
            ped.y = ped.homeY;
            ped.vy = 0;
            ped.vx = idx % 2 === 0 ? 44 : -44;
            ped.aiState = 'stroll';
            ped.targetBizId = null;
            ped.saleCooldown = 4.2 + (idx % 3) * 1.8;
          }
        }
      }
    }

    if (this.activeDialogue) {
      this.player.moving = false;
      this.player.sprinting = false;
      if (!input.interact) this.prevInteract = false;
      return;
    }

    let mx = input.moveX;
    let my = input.moveY;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    const moving = len > 0.08;
    this.player.moving = moving;
    this.player.sprinting = moving && input.sprint;

    // Boating mode in eastern sea / marina harbor
    if (this.mode === 'home_and_town' && this.player.inBoat) {
      this.player.swimming = false;
      const boatSpec = NAUTICAL_BOATS.find((b) => b.id === opts.equippedBoat) || NAUTICAL_BOATS[0];
      const hasSonar = (opts.ownedMarineGear || []).includes('marine_sonar');
      const topSpeed = boatSpec.maxSpeed + (hasSonar ? 45 : 0);
      const boatRadius = boatSpec.id === 'boat_yacht' ? 24 : 18;
      const targetSpeed = moving ? topSpeed * (input.sprint ? 1.15 : 0.85) : 0;
      this.boat.speed += (targetSpeed - this.boat.speed) * (moving ? 0.09 : 0.05);

      if (moving) {
        const targetA = Math.atan2(my, mx);
        this.boat.angle += normalizeAngleDiff(targetA, this.boat.angle) * 0.11;
      }

      const vx = moving ? mx * this.boat.speed : Math.cos(this.boat.angle) * this.boat.speed;
      const vy = moving ? my * this.boat.speed : Math.sin(this.boat.angle) * this.boat.speed;
      const rawBx = this.boat.x + vx * dt;
      const rawBy = this.boat.y + vy * dt;

      const seaBoxes = [
        { x: 0, y: 302, w: 2748, h: 920 }, // Mainland + coastal strip
        { x: 2736, y: 678, w: 608, h: 104 }, // Marina Pier + Muelle de Cruceros
        { x: 2805, y: 798, w: 74, h: 34 }, // Moored decorative sailboat south
        { x: 2985, y: 798, w: 86, h: 38 }, // Moored decorative cruiser south
        ...(this.cruiseShip.phase === 'docked'
          ? [{ x: 3128, y: 786, w: 215, h: 80 }]
          : []),
        { x: 3470, y: 158, w: 420, h: 298 }, // Isla Palmera landmass
        { x: 3625, y: 456, w: 110, h: 78 }, // Isla Palmera pier
        { x: 3992, y: 670, w: 460, h: 332 }, // Isla Coral landmass
        { x: 3905, y: 785, w: 87, h: 90 }, // Isla Coral pier
      ];
      const resolvedBoat = resolveCircleCollisions(
        rawBx,
        rawBy,
        boatRadius,
        [],
        seaBoxes,
        this.width - 28,
        this.height - 28
      );
      this.boat.x = Math.max(2030, Math.min(this.width - 32, resolvedBoat.x));
      this.boat.y = Math.max(48, Math.min(this.height - 32, resolvedBoat.y));
      this.boat.wakePhase += dt * (2.5 + Math.abs(this.boat.speed) * 0.05);

      this.player.x = this.boat.x;
      this.player.y = this.boat.y;
      this.player.angle = this.boat.angle;

      // Detect entering Reserva de Delfines with Elena & Lucas!
      const inReserveNow =
        Math.hypot(this.boat.x - DOLPHIN_RESERVE.x, this.boat.y - DOLPHIN_RESERVE.y) <=
        DOLPHIN_RESERVE.radius + 26;
      if (inReserveNow) {
        if (!this.inDolphinReserve) {
          this.dolphinFamilyBannerTimer = 5.0;
          heistAudio.playCoinPickup();
        }
        if (this.dolphinFamilyIncomeCooldown <= 0) {
          this.dolphinFamilyIncomeCooldown = 13.0;
          const bonus = 15000 * tourMultGlobal;
          this.saleSeq += 1;
          const sale: ShopSaleEvent = {
            id: this.saleSeq,
            bizId: 'biz_dolphins',
            bizName: 'Reserva de Delfines (Familia)',
            amount: bonus,
            isBankDividend: true,
            x: this.boat.x,
            y: this.boat.y - 34,
            timer: 3.0,
          };
          this.recentSales.push(sale);
          onShopSale?.(sale);
        }
      }
      this.inDolphinReserve = inReserveNow;

      if (input.interact && !this.prevInteract) {
        this.prevInteract = true;
        this.dockBoatToPier();
      } else if (!input.interact) {
        this.prevInteract = false;
      }
      return;
    }

    // Free Diving & Snorkeling with Elena, Lucas & Tourist Divers inside the Reserva de Delfines!
    if (this.mode === 'home_and_town' && this.divingWithDolphins) {
      this.player.swimming = true;
      this.inDolphinReserve = true;
      const hasDiveGear = (opts.ownedMarineGear || []).includes('dive_gear');
      const swimSpeed = (hasDiveGear ? 156 : 124) * (this.player.sprinting ? 1.2 : 1.0);
      let nextX = this.player.x + mx * swimSpeed * dt;
      let nextY = this.player.y + my * swimSpeed * dt;

      // Clamp smoothly inside the golden buoy ring of the Reserva de Delfines
      const rdx = nextX - DOLPHIN_RESERVE.x;
      const rdy = nextY - DOLPHIN_RESERVE.y;
      const rDist = Math.hypot(rdx, rdy);
      const maxDiveR = DOLPHIN_RESERVE.radius - 12;
      if (rDist > maxDiveR) {
        nextX = DOLPHIN_RESERVE.x + (rdx / rDist) * maxDiveR;
        nextY = DOLPHIN_RESERVE.y + (rdy / rDist) * maxDiveR;
      }
      this.player.x = nextX;
      this.player.y = nextY;
      if (moving) {
        const targetA = Math.atan2(my, mx);
        this.player.angle += normalizeAngleDiff(targetA, this.player.angle) * 0.2;
        this.player.walkPhase += dt * 8.5;
      }

      // Elena & Lucas swim playfully near you among the dolphins & turtles!
      const eTargetX = DOLPHIN_RESERVE.x + Math.max(-maxDiveR + 14, Math.min(maxDiveR - 14, (this.player.x - DOLPHIN_RESERVE.x) * 0.55 + Math.cos(tSec * 1.1) * 44));
      const eTargetY = DOLPHIN_RESERVE.y + Math.max(-maxDiveR + 14, Math.min(maxDiveR - 14, (this.player.y - DOLPHIN_RESERVE.y) * 0.55 + Math.sin(tSec * 0.95) * 38));
      const prevEx = this.diveElena.x;
      const prevEy = this.diveElena.y;
      this.diveElena.x += (eTargetX - this.diveElena.x) * 0.06;
      this.diveElena.y += (eTargetY - this.diveElena.y) * 0.06;
      if (Math.hypot(this.diveElena.x - prevEx, this.diveElena.y - prevEy) > 0.04) {
        this.diveElena.angle = Math.atan2(this.diveElena.y - prevEy, this.diveElena.x - prevEx);
      }

      const lTargetX = DOLPHIN_RESERVE.x + Math.max(-maxDiveR + 14, Math.min(maxDiveR - 14, (this.player.x - DOLPHIN_RESERVE.x) * 0.55 + Math.sin(tSec * 1.45 + 1.2) * 48));
      const lTargetY = DOLPHIN_RESERVE.y + Math.max(-maxDiveR + 14, Math.min(maxDiveR - 14, (this.player.y - DOLPHIN_RESERVE.y) * 0.55 + Math.cos(tSec * 1.3 + 0.7) * 42));
      const prevLx = this.diveLucas.x;
      const prevLy = this.diveLucas.y;
      this.diveLucas.x += (lTargetX - this.diveLucas.x) * 0.07;
      this.diveLucas.y += (lTargetY - this.diveLucas.y) * 0.07;
      if (Math.hypot(this.diveLucas.x - prevLx, this.diveLucas.y - prevLy) > 0.04) {
        this.diveLucas.angle = Math.atan2(this.diveLucas.y - prevLy, this.diveLucas.x - prevLx);
      }

      // Periodic ecotourism diving income while swimming with the dolphins
      if (this.dolphinFamilyIncomeCooldown <= 0) {
        this.dolphinFamilyIncomeCooldown = 13.0;
        const bonus = 18000 * tourMultGlobal;
        this.saleSeq += 1;
        const sale: ShopSaleEvent = {
          id: this.saleSeq,
          bizId: 'biz_dolphins',
          bizName: 'Buceo con Delfines',
          amount: bonus,
          isBankDividend: true,
          x: this.player.x,
          y: this.player.y - 34,
          timer: 3.0,
        };
        this.recentSales.push(sale);
        onShopSale?.(sale);
      }

      if (input.interact && !this.prevInteract) {
        this.prevInteract = true;
        this.boardBoatFromDolphinDive();
      } else if (!input.interact) {
        this.prevInteract = false;
      }
      return;
    }

    const inBayWater =
      this.mode === 'home_and_town' &&
      !this.playerOnIsland &&
      this.player.x >= 2005 &&
      this.player.x <= 2735 &&
      this.player.y < 306;
    const inGardenPool =
      hasPool &&
      this.player.x >= 898 &&
      this.player.x <= 1064 &&
      this.player.y >= 448 &&
      this.player.y <= 580;
    const inWater = inBayWater || inGardenPool;
    this.player.swimming = inWater;

    const hasDiveGear = (opts.ownedMarineGear || []).includes('dive_gear');
    const baseSpeed = inWater
      ? hasDiveGear
        ? 148
        : 104
      : this.player.sprinting
        ? 215
        : 148;
    const rawX = this.player.x + mx * baseSpeed * dt;
    const rawY = this.player.y + my * baseSpeed * dt;

    // Include locked study door collision when closed so Study stays strictly locked
    const activeWalls: WallSegment[] = this.studyDoorOpen
      ? this.walls
      : [...this.walls, { x1: 595, y1: 370, x2: 715, y2: 370, thickness: 10 }];

    const wallColliders = activeWalls.map((w) => ({
      seg: { x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2 },
      halfThick: w.thickness * 0.5,
    }));
    const boxes = this.props.filter((p) => p.solid).map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h }));
    // Garden pool has NO solid collision so player & family can step freely into the water!
    if (this.mode === 'home_and_town' && ownedHomeUpgrades.includes('sports_car')) {
      boxes.push({ x: 318, y: 672, w: 132, h: 52 });
    }
    if (this.playerOnIsland === 'palmera') {
      boxes.push({ x: 3638, y: 204, w: 84, h: 48 }); // Chiringuito Coco Loco hut
    } else if (this.playerOnIsland === 'coral') {
      boxes.push({ x: 4165, y: 714, w: 84, h: 48 }); // Chiringuito Coral Azul hut
    }

    const resolved = resolveCircleCollisions(rawX, rawY, 10, wallColliders, boxes, this.width, this.height);
    if (this.playerOnIsland === 'palmera') {
      // Constrain player comfortably on Isla Palmera sand + wooden pier
      if (resolved.y > 442) {
        this.player.x = Math.max(3638, Math.min(3722, resolved.x));
        this.player.y = Math.min(522, resolved.y);
      } else {
        this.player.x = Math.max(3488, Math.min(3872, resolved.x));
        this.player.y = Math.max(176, resolved.y);
      }
    } else if (this.playerOnIsland === 'coral') {
      // Constrain player comfortably on Isla Coral sand + wooden pier
      if (resolved.x < 4005) {
        this.player.x = Math.max(3916, resolved.x);
        this.player.y = Math.max(796, Math.min(864, resolved.y));
      } else {
        this.player.x = Math.min(4434, resolved.x);
        this.player.y = Math.max(688, Math.min(984, resolved.y));
      }
    } else {
      this.player.x = resolved.x;
      this.player.y = resolved.y;
    }

    // Auto-lock the secret study door behind the player once they move clear of the doorway
    if (this.studyDoorOpen && Math.hypot(this.player.x - 655, this.player.y - 370) > 68) {
      this.studyDoorOpen = false;
      heistAudio.playDoorOpen(true);
    }

    if (moving) {
      const targetA = Math.atan2(my, mx);
      this.player.angle += normalizeAngleDiff(targetA, this.player.angle) * 0.24;
      this.player.walkPhase += dt * (inWater ? 8.5 : this.player.sprinting ? 13.5 : 8.8);
      this.player.stepTimer += dt * (this.player.sprinting ? 1.8 : 1.05);
      if (this.player.stepTimer >= 0.44) {
        this.player.stepTimer = 0;
        if (!inWater) {
          heistAudio.playFootstep(this.getFloorAt(this.player.x, this.player.y), this.player.sprinting, false);
        }
      }
    }

    // Trigger interaction cleanly on edge
    if (input.interact && !this.prevInteract) {
      this.prevInteract = true;
      const prompt = this.getNearestPrompt(ownedBusinesses, {
        ...opts,
        ownedHomeUpgrades,
      });
      if (prompt) {
        this.triggerInteraction(prompt.id, opts.equippedBoat);
      }
    } else if (!input.interact) {
      this.prevInteract = false;
    }
  }

  public triggerInteraction(kind: HomeInteractKind, equippedBoat: BoatId | null = null) {
    if (kind === 'study_door') {
      this.studyDoorOpen = !this.studyDoorOpen;
      heistAudio.playDoorOpen(!this.studyDoorOpen);
      return;
    }
    if (kind === 'garden_pool') {
      this.toggleFamilyPoolSwim();
      return;
    }
    if (kind === 'soccer') {
      this.kickSoccerBallFromPlayer();
      return;
    }
    if (kind === 'beach_sandcastle') {
      this.buildSandcastle();
      return;
    }
    if (kind === 'beach_paddles') {
      this.hitBeachPaddleBall();
      return;
    }
    if (kind === 'marina_dock') {
      if (equippedBoat) {
        this.player.inBoat = true;
        this.player.swimming = false;
        this.familyOnBoat = true;
        this.playerOnIsland = null;
        this.dockedAtIsland = null;
        this.boat.x = 2920;
        this.boat.y = 628;
        this.boat.angle = 0;
        this.boat.speed = 0;
        this.player.x = this.boat.x;
        this.player.y = this.boat.y;
        heistAudio.playDoorOpen(false);
        return;
      }
      // If no boat owned yet, open shop_nautical notice/modal directly
      heistAudio.playKeycardPickup();
      this.activeDialogue = 'shop_nautical';
      return;
    }
    if (kind === 'island_palmera_dock' || kind === 'island_coral_dock') {
      const fromPalmera = kind === 'island_palmera_dock';
      this.player.inBoat = true;
      this.player.swimming = false;
      this.familyOnBoat = true;
      this.playerOnIsland = null;
      this.boat.x = fromPalmera ? 3680 : 3872;
      this.boat.y = fromPalmera ? 568 : 830;
      this.boat.angle = fromPalmera ? Math.PI : -Math.PI * 0.5;
      this.boat.speed = 0;
      this.player.x = this.boat.x;
      this.player.y = this.boat.y;
      heistAudio.playDoorOpen(false);
      return;
    }
    if (kind === 'dock_boat') {
      this.dockBoatToPier();
      return;
    }
    if (kind === 'tv') {
      this.tvOn = true;
      heistAudio.playKeypadKey(6);
    } else if (kind === 'partner' || kind === 'beach_elena' || kind === 'island_elena') {
      this.partnerLineIdx = (this.partnerLineIdx + 1) % 4;
      heistAudio.playPaperClue();
    } else if (kind === 'son' || kind === 'beach_lucas' || kind === 'island_lucas') {
      this.sonLineIdx = (this.sonLineIdx + 1) % 4;
      heistAudio.playKeycardPickup();
    } else if (kind === 'trophy_cabinet') {
      heistAudio.playTerminalComplete();
    } else if (kind === 'stash') {
      heistAudio.playDoorOpen(false);
    } else if (kind === 'study_pc') {
      heistAudio.playKeyboardClick();
    } else {
      heistAudio.playKeycardPickup();
    }
    this.activeDialogue = kind;
  }

  public exportCheckpoint(completedLevelIdx: number, nextLevelIdx: number): HomeCheckpoint {
    return {
      completedLevelIdx,
      nextLevelIdx,
      mode: this.mode,
      player: {
        x: Math.round(this.player.x * 10) / 10,
        y: Math.round(this.player.y * 10) / 10,
        angle: Math.round(this.player.angle * 1000) / 1000,
      },
      tvOn: this.tvOn,
      studyDoorOpen: this.studyDoorOpen,
      partnerLineIdx: this.partnerLineIdx,
      sonLineIdx: this.sonLineIdx,
      soccerTouches: this.soccerBall.touches,
    };
  }

  public restoreCheckpoint(cp: HomeCheckpoint) {
    this.configure(cp.mode, cp.tvOn);
    // Avoid restoring player stranded in deep sea if saved mid-boating
    if (cp.mode === 'home_and_town' && cp.player.x > 2740) {
      this.player.x = 2640;
      this.player.y = 708;
    } else {
      this.player.x = cp.player.x;
      this.player.y = cp.player.y;
    }
    this.player.angle = cp.player.angle;
    this.tvOn = cp.tvOn;
    this.studyDoorOpen = cp.studyDoorOpen;
    this.partnerLineIdx = cp.partnerLineIdx % 4;
    this.sonLineIdx = cp.sonLineIdx % 4;
    this.soccerBall.touches = cp.soccerTouches || 0;
  }
}
