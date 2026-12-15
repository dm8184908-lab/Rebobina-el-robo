export type FloorType =
  | 'marble'
  | 'wood'
  | 'concrete'
  | 'asphalt'
  | 'tile'
  | 'carpet'
  | 'garden'
  | 'ocean'
  | 'teak'
  | 'tracks'
  | 'skyline';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RoomZone extends Rect {
  id: string;
  label: string;
  floor: FloorType;
}

export interface WallSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
  isGlass?: boolean;
}

export type PropType =
  | 'desk'
  | 'plant'
  | 'couch'
  | 'pillar'
  | 'pedestal'
  | 'van'
  | 'server_rack'
  | 'filing_cabinet'
  | 'teller_counter'
  | 'atm'
  | 'printer'
  | 'vault_shelf'
  | 'painting'
  | 'velvet_rope'
  | 'poker_table'
  | 'roulette_table'
  | 'slot_bank'
  | 'bar_counter'
  | 'statue'
  | 'hedge'
  | 'fountain'
  | 'grand_table'
  | 'pool'
  | 'spotlight'
  | 'stairwell'
  | 'jacuzzi'
  | 'engine_turbine'
  | 'vip_bed'
  | 'auction_stage'
  | 'glass_case'
  | 'helipad_mark';

export interface PropObject {
  id: string;
  type: PropType;
  x: number;
  y: number;
  w: number;
  h: number;
  angle?: number;
  label?: string;
}

export type DoorKind = 'standard' | 'keycard' | 'vault';

export interface DoorDef {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: DoorKind;
  keycardId?: string;
  terminalId?: string;
  openDuration?: number;
  label: string;
}

export type InteractableKind = 'terminal' | 'keycard' | 'safe' | 'loot' | 'clue';

export type CluePart = 'first2' | 'last2' | 'd3' | 'd4' | 'double_reverse';
export type ClueVisualStyle = 'note' | 'postit' | 'frame' | 'cabinet' | 'pc' | 'fusebox';
export type CluePuzzleKind = 'riddle' | 'circuit_puzzle' | 'freq_puzzle';

export interface InteractableDef {
  id: string;
  kind: InteractableKind;
  x: number;
  y: number;
  radius: number;
  label: string;
  duration: number;
  targetIds?: string[];
  requiresKeycardId?: string;
  requiresSafeOpen?: string;
  requiresSafeIds?: string[];
  requiresCodeSlot?: 'primary' | 'reverse';
  cluePart?: CluePart;
  clueVisual?: ClueVisualStyle;
  clueMode?: CluePuzzleKind;
  clueSource?: string;
  lootValue?: number;
  lootName?: string;
}

export interface CameraDef {
  id: string;
  x: number;
  y: number;
  baseAngle: number;
  sweepAngle: number;
  sweepSpeed: number;
  range: number;
  fov: number;
}

export interface LaserDef {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cycleOn?: number;
  cycleOff?: number;
  phaseOffset?: number;
}

export interface GuardWaypoint {
  x: number;
  y: number;
  waitTime: number;
  lookAngle?: number;
}

export interface GuardDef {
  id: string;
  name: string;
  waypoints: GuardWaypoint[];
  speed: number;
  visionRange: number;
  visionFov: number;
}

export interface LevelDef {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  location: string;
  difficulty: 'Media' | 'Alta' | 'Extrema';
  baseReward: number;
  recommendedOps: number;
  durationSec?: number;
  width: number;
  height: number;
  spawn: { x: number; y: number; angle: number };
  extractionZone: Rect;
  briefingNotes: string[];
  rooms: RoomZone[];
  walls: WallSegment[];
  props: PropObject[];
  doors: DoorDef[];
  interactables: InteractableDef[];
  cameras: CameraDef[];
  lasers: LaserDef[];
  guards: GuardDef[];
}

export interface DoorRuntime extends DoorDef {
  isOpen: boolean;
  openProgress: number;
  unlocked: boolean;
  crackProgress: number;
  discoveredOpenByGuard: boolean;
}

export interface InteractableRuntime extends InteractableDef {
  completed: boolean;
  progress: number;
  takenByOpId: number | null;
}

export interface CameraRuntime extends CameraDef {
  disabled: boolean;
  currentAngle: number;
  alertProgress: number;
}

export interface LaserRuntime extends LaserDef {
  disabled: boolean;
  activeNow: boolean;
}

export type GuardAIState = 'patrol' | 'suspicious' | 'investigate' | 'alert';

export interface GuardRuntime extends GuardDef {
  x: number;
  y: number;
  angle: number;
  waypointIndex: number;
  waitTimer: number;
  state: GuardAIState;
  suspicion: number;
  investigateTarget: { x: number; y: number } | null;
  investigateTimer: number;
  investigateReason?: string;
  investigateDoorId?: string | null;
  radioCooldown: number;
}

export interface NoiseRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

export interface LootBagRuntime {
  id: string;
  name: string;
  value: number;
  x: number;
  y: number;
  carrierOpId: number | null;
  extracted: boolean;
  inOriginalSpot: boolean;
}

export interface OperativeEntity {
  id: number;
  x: number;
  y: number;
  angle: number;
  sprinting: boolean;
  moving: boolean;
  interactingId: string | null;
  interactProgress: number;
  carryingLootId: string | null;
  hasKeycards: string[];
  stepTimer: number;
  walkPhase: number;
}

export interface LevelProgressRecord {
  completed: boolean;
  bestCash: number;
  bestTimeUsed: number | null;
  ghostBonus: boolean;
}

export type GameScreen =
  | 'TITLE'
  | 'BRIEFING'
  | 'PLAYING'
  | 'VICTORY'
  | 'FAILED'
  | 'HOME_LIFE'
  | 'SEASON_FINALE';

export interface DiscoveredClue {
  id: string;
  source: string;
  text: string;
  shortHint: string;
  mode: CluePuzzleKind;
}

export interface ActiveClueModalData {
  id: string;
  source: string;
  visual: ClueVisualStyle;
  mode: CluePuzzleKind;
  text: string;
  shortHint: string;
  revealedHint?: string;
}

export interface ActiveKeypadData {
  safeId: string;
  label: string;
  expectedCode: string;
}

export interface HudSnapshot {
  timeRemaining: number;
  loopDuration: number;
  rewindsLeft: number;
  maxRewinds: number;
  canRewind: boolean;
  lootExtracted: boolean;
  escaping: boolean;
  lootName: string;
  carryingLoot: boolean;
  keycardsHeld: string[];
  cluesDiscovered: DiscoveredClue[];
  totalClues: number;
  activeClueModal: ActiveClueModalData | null;
  activeKeypad: ActiveKeypadData | null;
  nearestPrompt: { id: string; label: string; progress: number; blockedReason?: string } | null;
  alarmTriggered: boolean;
  alarmReason: string;
  timeOutFailed: boolean;
  nextTargetLabel: string;
  guardAlertLevel: number;
  bonusRewindUsed: boolean;
  rewindingVisual: boolean;
  stealthImmunityTimer: number;
}
