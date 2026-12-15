import { heistAudio } from '../audio/heistAudio';
import { NavGrid } from './pathfinding';
import {
  buildCollisionSegments,
  buildOcclusionSegments,
  hasLineOfSight,
  isPointInVisionCone,
  normalizeAngleDiff,
  pointToSegmentDist,
  resolveCircleCollisions,
} from './raycast';
import type {
  ActiveClueModalData,
  ActiveKeypadData,
  CameraRuntime,
  CluePart,
  DiscoveredClue,
  DoorRuntime,
  FloorType,
  GuardRuntime,
  HudSnapshot,
  InteractableRuntime,
  LaserRuntime,
  LevelDef,
  LootBagRuntime,
  NoiseRipple,
  OperativeEntity,
} from './types';

export const LOOP_DURATION_SEC = 75;
export const FIXED_DT = 1 / 60;
export const MAX_TICKS = LOOP_DURATION_SEC * 60; // 4500 ticks (75s)
export const REWIND_SECONDS = 5;
export const REWIND_TICKS = REWIND_SECONDS * 60; // 300 ticks
export const DEFAULT_MAX_REWINDS = 3;
export const ESCAPE_DURATION = 2.0;

const OP_RADIUS = 9.5; // Smaller circular hitbox so player slides cleanly through doorways and corners
const WALK_SPEED = 148;
const SPRINT_SPEED = 236;

export interface InputState {
  moveX: number;
  moveY: number;
  sprint: boolean;
  interact: boolean;
}

interface WorldSnapshot {
  tick: number;
  op: {
    x: number;
    y: number;
    angle: number;
    carryingLootId: string | null;
    hasKeycards: string[];
  };
  doors: {
    isOpen: boolean;
    openProgress: number;
    unlocked: boolean;
    crackProgress: number;
    discoveredOpenByGuard: boolean;
  }[];
  interactables: {
    completed: boolean;
    progress: number;
    takenByOpId: number | null;
  }[];
  cameras: {
    disabled: boolean;
    currentAngle: number;
    alertProgress: number;
  }[];
  lasers: {
    disabled: boolean;
    activeNow: boolean;
  }[];
  guards: {
    x: number;
    y: number;
    angle: number;
    waypointIndex: number;
    waitTimer: number;
    state: GuardRuntime['state'];
    suspicion: number;
    investigateTarget: { x: number; y: number } | null;
    investigateTimer: number;
    investigateReason?: string;
    investigateDoorId?: string | null;
    radioCooldown: number;
  }[];
  lootBags: {
    x: number;
    y: number;
    carrierOpId: number | null;
    extracted: boolean;
    inOriginalSpot: boolean;
  }[];
  cluesDiscovered: DiscoveredClue[];
}

export interface HeistCheckpoint {
  levelId: string;
  tick: number;
  rewindsLeft: number;
  maxRewinds: number;
  bonusRewindUsed: boolean;
  bonusTimeSec: number;
  vaultCode: string;
  alarmTriggered: boolean;
  alarmReason: string;
  timeOutFailed: boolean;
  stealthImmunitySec?: number;
  snapshot: WorldSnapshot;
  recentHistory: WorldSnapshot[];
}

export class HeistEngine {
  public level: LevelDef;
  public tick = 0;
  public rewindsLeft = DEFAULT_MAX_REWINDS;
  public maxRewinds = DEFAULT_MAX_REWINDS;
  public bonusRewindUsed = false;

  public activeOp!: OperativeEntity;
  public vaultCode = '4819';
  public cluesDiscovered: DiscoveredClue[] = [];
  public activeClueModal: ActiveClueModalData | null = null;
  public activeKeypad: ActiveKeypadData | null = null;

  public doors: DoorRuntime[] = [];
  public interactables: InteractableRuntime[] = [];
  public cameras: CameraRuntime[] = [];
  public lasers: LaserRuntime[] = [];
  public guards: GuardRuntime[] = [];
  public lootBags: LootBagRuntime[] = [];
  public ripples: NoiseRipple[] = [];

  public alarmTriggered = false;
  public alarmReason = '';
  public victory = false;
  public escaping = false;
  public escapeTimer = 0;
  private escapeStartPos = { x: 0, y: 0 };
  public timeOutFailed = false;
  public bonusTimeSec = 0;
  public rewindFlash = 0;
  public stealthImmunityTimer = 0;

  private history: WorldSnapshot[] = [];
  private navGrid!: NavGrid;
  private navDirty = true;
  private sprintNoiseTimer = 0;
  private interactAudioTimer = 0;
  private interactPrevTarget: string | null = null;

  constructor(level: LevelDef) {
    this.level = level;
    this.resetFullHeist(level);
  }

  public getLoopDurationSec(): number {
    return (this.level.durationSec ?? LOOP_DURATION_SEC) + this.bonusTimeSec;
  }

  public getMaxTicks(): number {
    return Math.round(this.getLoopDurationSec() * 60);
  }

  private generateVaultCode(): string {
    const digits: number[] = [
      1 + Math.floor(Math.random() * 9), // D1: 1..9 so D1·D2 is always 2 digits >= 10
      Math.floor(Math.random() * 10),    // D2: 0..9
      1 + Math.floor(Math.random() * 9), // D3: 1..9 so D3·D4 is always 2 digits >= 10
      Math.floor(Math.random() * 10),    // D4: 0..9
    ];
    if (digits.every((d) => d === digits[0])) {
      digits[3] = (digits[3] + 3) % 10;
    }
    const forward = digits.join('');
    if (forward === digits.slice().reverse().join('')) {
      digits[3] = (digits[3] + 1) % 10;
    }
    return digits.join('');
  }

  public resetFullHeist(level?: LevelDef) {
    if (level) this.level = level;
    this.tick = 0;
    this.maxRewinds = DEFAULT_MAX_REWINDS;
    this.rewindsLeft = DEFAULT_MAX_REWINDS;
    this.bonusRewindUsed = false;
    this.history = [];
    this.vaultCode = this.generateVaultCode();
    this.cluesDiscovered = [];
    this.activeClueModal = null;
    this.activeKeypad = null;
    this.alarmTriggered = false;
    this.alarmReason = '';
    this.victory = false;
    this.escaping = false;
    this.escapeTimer = 0;
    this.timeOutFailed = false;
    this.bonusTimeSec = 0;
    this.rewindFlash = 0;
    this.stealthImmunityTimer = 0;
    this.sprintNoiseTimer = 0;
    this.interactAudioTimer = 0;
    this.interactPrevTarget = null;
    this.ripples = [];
    heistAudio.stopAlarm();

    this.doors = this.level.doors.map((d) => ({
      ...d,
      isOpen: false,
      openProgress: 0,
      unlocked: d.kind === 'standard',
      crackProgress: 0,
      discoveredOpenByGuard: false,
    }));

    this.navGrid = new NavGrid(
      this.level.width,
      this.level.height,
      this.level.walls,
      this.doors,
      this.level.props
    );
    this.navDirty = false;

    this.interactables = this.level.interactables.map((it) => ({
      ...it,
      completed: false,
      progress: 0,
      takenByOpId: null,
    }));

    this.lootBags = this.level.interactables
      .filter((it) => it.kind === 'loot')
      .map((it) => ({
        id: it.id,
        name: it.lootName || it.label,
        value: it.lootValue || this.level.baseReward,
        x: it.x,
        y: it.y,
        carrierOpId: null,
        extracted: false,
        inOriginalSpot: true,
      }));

    this.cameras = this.level.cameras.map((c) => ({
      ...c,
      disabled: false,
      currentAngle: c.baseAngle,
      alertProgress: 0,
    }));

    this.lasers = this.level.lasers.map((l) => ({
      ...l,
      disabled: false,
      activeNow: true,
    }));

    this.guards = this.level.guards.map((g) => {
      const start = g.waypoints[0];
      const next = g.waypoints[1] || start;
      const angle = start.lookAngle ?? Math.atan2(next.y - start.y, next.x - start.x);
      return {
        ...g,
        x: start.x,
        y: start.y,
        angle,
        waypointIndex: 0,
        waitTimer: start.waitTime * 0.5,
        state: 'patrol',
        suspicion: 0,
        investigateTarget: null,
        investigateTimer: 0,
        investigateReason: undefined,
        investigateDoorId: null,
        radioCooldown: 0,
      };
    });

    this.activeOp = {
      id: 1,
      x: this.level.spawn.x,
      y: this.level.spawn.y,
      angle: this.level.spawn.angle,
      sprinting: false,
      moving: false,
      interactingId: null,
      interactProgress: 0,
      carryingLootId: null,
      hasKeycards: [],
      stepTimer: 0,
      walkPhase: 0,
    };

    this.pushSnapshot();
  }

  private pushSnapshot() {
    this.history.push({
      tick: this.tick,
      op: {
        x: this.activeOp.x,
        y: this.activeOp.y,
        angle: this.activeOp.angle,
        carryingLootId: this.activeOp.carryingLootId,
        hasKeycards: [...this.activeOp.hasKeycards],
      },
      doors: this.doors.map((d) => ({
        isOpen: d.isOpen,
        openProgress: d.openProgress,
        unlocked: d.unlocked,
        crackProgress: d.crackProgress,
        discoveredOpenByGuard: d.discoveredOpenByGuard,
      })),
      interactables: this.interactables.map((it) => ({
        completed: it.completed,
        progress: it.progress,
        takenByOpId: it.takenByOpId,
      })),
      cameras: this.cameras.map((c) => ({
        disabled: c.disabled,
        currentAngle: c.currentAngle,
        alertProgress: c.alertProgress,
      })),
      lasers: this.lasers.map((l) => ({
        disabled: l.disabled,
        activeNow: l.activeNow,
      })),
      guards: this.guards.map((g) => ({
        x: g.x,
        y: g.y,
        angle: g.angle,
        waypointIndex: g.waypointIndex,
        waitTimer: g.waitTimer,
        state: g.state,
        suspicion: g.suspicion,
        investigateTarget: g.investigateTarget ? { ...g.investigateTarget } : null,
        investigateTimer: g.investigateTimer,
        investigateReason: g.investigateReason,
        investigateDoorId: g.investigateDoorId,
        radioCooldown: g.radioCooldown,
      })),
      lootBags: this.lootBags.map((b) => ({
        x: b.x,
        y: b.y,
        carrierOpId: b.carrierOpId,
        extracted: b.extracted,
        inOriginalSpot: b.inOriginalSpot,
      })),
      cluesDiscovered: this.cluesDiscovered.map((c) => ({ ...c })),
    });
  }

  private restoreSnapshotFromHistory(): boolean {
    if (this.history.length <= 1) return false;
    const targetIndex = Math.max(0, this.history.length - 1 - REWIND_TICKS);
    const snap = this.history[targetIndex];
    if (!snap) return false;

    this.tick = snap.tick;
    this.history = this.history.slice(0, targetIndex + 1);

    // Restore Operative
    this.activeOp.x = snap.op.x;
    this.activeOp.y = snap.op.y;
    this.activeOp.angle = snap.op.angle;
    this.activeOp.carryingLootId = snap.op.carryingLootId;
    this.activeOp.hasKeycards = [...snap.op.hasKeycards];
    this.activeOp.moving = false;
    this.activeOp.sprinting = false;
    this.activeOp.interactingId = null;
    this.activeOp.interactProgress = 0;

    // Restore Doors
    snap.doors.forEach((sd, i) => {
      const d = this.doors[i];
      if (!d) return;
      d.isOpen = sd.isOpen;
      d.openProgress = sd.openProgress;
      d.unlocked = sd.unlocked;
      d.crackProgress = sd.crackProgress;
      d.discoveredOpenByGuard = sd.discoveredOpenByGuard;
    });

    // Restore Interactables
    snap.interactables.forEach((sit, i) => {
      const it = this.interactables[i];
      if (!it) return;
      it.completed = sit.completed;
      it.progress = sit.progress;
      it.takenByOpId = sit.takenByOpId;
    });

    // Restore Cameras (reset alert so rewinding 5s grants clean breathing room)
    snap.cameras.forEach((sc, i) => {
      const c = this.cameras[i];
      if (!c) return;
      c.disabled = sc.disabled;
      c.currentAngle = sc.currentAngle;
      c.alertProgress = 0;
    });

    // Restore Lasers
    snap.lasers.forEach((sl, i) => {
      const l = this.lasers[i];
      if (!l) return;
      l.disabled = sl.disabled;
      l.activeNow = sl.activeNow;
    });

    // Restore Guards (reset suspicion/intruder chase so player gets clean escape room)
    snap.guards.forEach((sg, i) => {
      const g = this.guards[i];
      if (!g) return;
      g.x = sg.x;
      g.y = sg.y;
      g.angle = sg.angle;
      g.waypointIndex = sg.waypointIndex;
      g.waitTimer = sg.waitTimer;
      const wasChasingPlayer = sg.state === 'suspicious' || sg.state === 'alert' || sg.investigateReason === 'INTRUSO';
      g.state = wasChasingPlayer ? 'patrol' : sg.state;
      g.suspicion = 0;
      g.investigateTarget = wasChasingPlayer ? null : sg.investigateTarget ? { ...sg.investigateTarget } : null;
      g.investigateTimer = wasChasingPlayer ? 0 : sg.investigateTimer;
      g.investigateReason = wasChasingPlayer ? undefined : sg.investigateReason;
      g.investigateDoorId = wasChasingPlayer ? null : sg.investigateDoorId;
      g.radioCooldown = sg.radioCooldown;
    });

    // Restore Loot Bags
    snap.lootBags.forEach((sb, i) => {
      const b = this.lootBags[i];
      if (!b) return;
      b.x = sb.x;
      b.y = sb.y;
      b.carrierOpId = sb.carrierOpId;
      b.extracted = sb.extracted;
      b.inOriginalSpot = sb.inOriginalSpot;
    });

    this.cluesDiscovered = snap.cluesDiscovered.map((c) => ({ ...c }));
    this.activeClueModal = null;
    this.activeKeypad = null;
    this.alarmTriggered = false;
    this.alarmReason = '';
    this.timeOutFailed = false;
    this.escaping = false;
    this.escapeTimer = 0;
    this.interactAudioTimer = 0;
    this.interactPrevTarget = null;
    this.ripples = [];
    this.navGrid.rebuild(this.level.walls, this.doors, this.level.props);
    this.navDirty = false;
    this.rewindFlash = 1;
    this.stealthImmunityTimer = 2.0;
    heistAudio.stopAlarm();
    heistAudio.playTapeRewind();
    return true;
  }

  public rewindFiveSeconds(): boolean {
    if (this.rewindsLeft <= 0 || this.history.length <= 1 || this.victory || this.escaping) {
      return false;
    }
    const wasTimeOut = this.timeOutFailed;
    if (!this.restoreSnapshotFromHistory()) return false;
    if (wasTimeOut) {
      this.bonusTimeSec += 25;
    }
    this.rewindsLeft -= 1;
    return true;
  }

  public grantBonusRewind() {
    const wasTimeOut = this.timeOutFailed;
    if (!this.bonusRewindUsed) {
      this.bonusRewindUsed = true;
      this.maxRewinds += 2;
      this.rewindsLeft += 2;
    }
    if (this.restoreSnapshotFromHistory() && wasTimeOut) {
      this.bonusTimeSec += 25;
    }
  }

  public getFloorAt(x: number, y: number): FloorType {
    for (let i = this.level.rooms.length - 1; i >= 0; i--) {
      const r = this.level.rooms[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return r.floor;
      }
    }
    return 'marble';
  }

  private getCollisionBoxes() {
    return this.level.props
      .filter(
        (p) =>
          p.type !== 'van' &&
          p.type !== 'plant' &&
          p.type !== 'painting' &&
          p.type !== 'spotlight' &&
          p.type !== 'stairwell' &&
          p.type !== 'helipad_mark'
      )
      .map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h }));
  }

  public step(input: InputState) {
    if (this.rewindFlash > 0) {
      this.rewindFlash = Math.max(0, this.rewindFlash - FIXED_DT * 1.05);
    }

    if (this.escaping) {
      this.escapeTimer += FIXED_DT;
      const van = this.level.props.find((p) => p.type === 'van');
      if (van) {
        const enterDur = 0.62;
        const tEnter = Math.min(1, this.escapeTimer / enterDur);
        const targetX = van.x + van.w * 0.5;
        const targetY = van.y + van.h - 14;
        this.activeOp.x = this.escapeStartPos.x + (targetX - this.escapeStartPos.x) * tEnter;
        this.activeOp.y = this.escapeStartPos.y + (targetY - this.escapeStartPos.y) * tEnter;
        this.activeOp.angle = Math.atan2(targetY - this.escapeStartPos.y, targetX - this.escapeStartPos.x);
        this.activeOp.moving = tEnter < 1;
        this.activeOp.sprinting = tEnter < 1;
        if (tEnter < 1) {
          this.activeOp.walkPhase += FIXED_DT * 14;
        }
      }

      if (this.escapeTimer >= ESCAPE_DURATION) {
        this.escaping = false;
        this.victory = true;
        heistAudio.playLootSuccess();
      }
      return;
    }

    if (this.alarmTriggered || this.victory || this.timeOutFailed) {
      return;
    }

    // Pause stealth simulation & timer while reading an Escape Room clue or dialing keypad
    if (this.activeClueModal || this.activeKeypad) {
      return;
    }

    if (this.tick >= this.getMaxTicks()) {
      this.timeOutFailed = true;
      heistAudio.playWalkieStatic();
      return;
    }

    if (this.stealthImmunityTimer > 0) {
      this.stealthImmunityTimer = Math.max(0, this.stealthImmunityTimer - FIXED_DT);
    }

    // 1. Update Active Operative movement & interaction
    this.updateActiveOperative(input);

    // 2. Rebuild NavGrid if any door changed state
    if (this.navDirty) {
      this.navGrid.rebuild(this.level.walls, this.doors, this.level.props);
      this.navDirty = false;
    }

    // 3. Animate doors
    for (const d of this.doors) {
      const target = d.isOpen ? 1 : 0;
      d.openProgress += (target - d.openProgress) * 0.24;
    }

    // 4. Update noise ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.radius += (rp.maxRadius - rp.radius) * 0.14 + 1.2;
      rp.alpha -= FIXED_DT * 1.35;
      if (rp.alpha <= 0) {
        this.ripples.splice(i, 1);
      }
    }

    // 5. Update Cameras & Lasers
    this.updateCamerasAndLasers();

    // 6. Update Guard Stealth AI & Sightlines
    this.updateGuards();

    // 7. Check Loot Extraction at Van
    this.checkExtraction();

    this.tick += 1;
    this.pushSnapshot();
  }

  private updateActiveOperative(input: InputState) {
    const op = this.activeOp;
    let mx = input.moveX;
    let my = input.moveY;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    const moving = len > 0.08;
    op.moving = moving;
    op.sprinting = moving && input.sprint;

    let speed = op.sprinting ? SPRINT_SPEED : WALK_SPEED;
    if (op.carryingLootId) speed *= 0.9;
    if (input.interact && op.interactingId) speed *= 0.35;

    const rawX = op.x + mx * speed * FIXED_DT;
    const rawY = op.y + my * speed * FIXED_DT;

    const colliders = buildCollisionSegments(this.level.walls, this.doors);
    const boxes = this.getCollisionBoxes();
    const resolved = resolveCircleCollisions(rawX, rawY, OP_RADIUS, colliders, boxes, this.level.width, this.level.height);

    op.x = resolved.x;
    op.y = resolved.y;

    if (moving) {
      const targetAngle = Math.atan2(my, mx);
      const diff = normalizeAngleDiff(targetAngle, op.angle);
      // Smooth angular turn toward joystick direction
      op.angle += diff * 0.24;
      op.walkPhase += FIXED_DT * (op.sprinting ? 14.5 : 9.2);

      op.stepTimer += FIXED_DT * (op.sprinting ? 2.1 : 1.2);
      if (op.stepTimer >= 0.42) {
        op.stepTimer = 0;
        heistAudio.playFootstep(this.getFloorAt(op.x, op.y), op.sprinting, false);
      }

      if (op.sprinting) {
        this.sprintNoiseTimer += FIXED_DT;
        if (this.sprintNoiseTimer >= 0.36) {
          this.sprintNoiseTimer = 0;
          this.emitNoise(op.x, op.y, 185);
        }
      }
    } else {
      this.sprintNoiseTimer = 0.25;
    }

    this.handleActiveInteraction(input.interact);

    if (op.carryingLootId) {
      const bag = this.lootBags.find((b) => b.id === op.carryingLootId);
      if (bag) {
        bag.x = op.x;
        bag.y = op.y;
      }
    }
  }

  public getNearestPromptForActive(): {
    id: string;
    label: string;
    progress: number;
    blockedReason?: string;
    kind: 'door' | 'interactable' | 'bag';
  } | null {
    const op = this.activeOp;
    let bestDist = Infinity;
    let best: {
      id: string;
      label: string;
      progress: number;
      blockedReason?: string;
      kind: 'door' | 'interactable' | 'bag';
    } | null = null;

    for (const bag of this.lootBags) {
      if (bag.extracted || bag.carrierOpId !== null) continue;
      const it = this.interactables.find((x) => x.id === bag.id);
      if (bag.inOriginalSpot && it) {
        if (it.requiresSafeOpen) {
          const safe = this.interactables.find((s) => s.id === it.requiresSafeOpen);
          if (safe && !safe.completed) continue;
        }
        if (it.requiresSafeIds && it.requiresSafeIds.length > 0) {
          const allOpened = it.requiresSafeIds.every(
            (sid) => this.interactables.find((s) => s.id === sid)?.completed
          );
          if (!allOpened) continue;
        }
      }
      const dist = Math.hypot(op.x - bag.x, op.y - bag.y);
      const pickupR = Math.max(54, it?.radius ?? 54);
      if (dist < pickupR && dist < bestDist) {
        bestDist = dist;
        best = {
          id: bag.id,
          label: `Coger ${bag.name}`,
          progress: it ? it.progress : 0,
          kind: 'bag',
        };
      }
    }

    for (const it of this.interactables) {
      if (it.kind === 'loot' || it.completed) continue;
      const dist = Math.hypot(op.x - it.x, op.y - it.y);
      if (dist < it.radius && dist < bestDist) {
        bestDist = dist;
        best = {
          id: it.id,
          label: it.label,
          progress: it.progress,
          kind: 'interactable',
        };
      }
    }

    for (const d of this.doors) {
      const { dist } = pointToSegmentDist(op.x, op.y, d.x1, d.y1, d.x2, d.y2);
      if (dist < 48 && dist < bestDist) {
        let blockedReason: string | undefined;
        let label = d.isOpen ? `Cerrar ${d.label}` : `Abrir ${d.label}`;
        if (d.kind === 'keycard' && !d.unlocked) {
          const hasCard = d.keycardId && op.hasKeycards.includes(d.keycardId);
          if (!hasCard) {
            blockedReason = 'Requiere Tarjeta de Acceso';
          } else {
            label = `Desbloquear ${d.label}`;
          }
        } else if (d.kind === 'vault' && !d.unlocked) {
          label = `Forzar ${d.label}`;
        }
        bestDist = dist;
        best = {
          id: d.id,
          label,
          progress: d.kind === 'vault' && !d.unlocked ? d.crackProgress : 0,
          blockedReason,
          kind: 'door',
        };
      }
    }

    return best;
  }

  private handleActiveInteraction(holdingInteract: boolean) {
    const op = this.activeOp;
    const prompt = this.getNearestPromptForActive();

    if (!holdingInteract || !prompt || prompt.blockedReason) {
      if (!holdingInteract) {
        this.interactPrevTarget = null;
      }
      op.interactingId = null;
      op.interactProgress = 0;
      return;
    }

    if (prompt.kind === 'door') {
      const door = this.doors.find((d) => d.id === prompt.id);
      if (!door) return;

      if (door.kind === 'vault' && !door.unlocked) {
        op.interactingId = door.id;
        const duration = door.keycardId && op.hasKeycards.includes(door.keycardId) ? 1.45 : 1.9;
        door.crackProgress = Math.min(1, door.crackProgress + FIXED_DT / duration);
        op.interactProgress = door.crackProgress;

        this.interactAudioTimer += FIXED_DT;
        if (this.interactAudioTimer >= 0.16) {
          this.interactAudioTimer = 0;
          heistAudio.playSafeTick();
        }

        if (door.crackProgress >= 1) {
          door.unlocked = true;
          door.isOpen = true;
          door.discoveredOpenByGuard = false;
          this.navDirty = true;
          heistAudio.playDoorOpen(true);
          this.emitNoise((door.x1 + door.x2) * 0.5, (door.y1 + door.y2) * 0.5, 200);
          this.interactPrevTarget = door.id;
          op.interactingId = null;
          op.interactProgress = 0;
        }
        return;
      }

      if (this.interactPrevTarget !== door.id) {
        this.interactPrevTarget = door.id;
        if (door.kind === 'keycard' && door.keycardId && op.hasKeycards.includes(door.keycardId)) {
          door.unlocked = true;
          heistAudio.playKeycardPickup();
        }
        if (door.unlocked) {
          door.isOpen = !door.isOpen;
          if (door.isOpen) door.discoveredOpenByGuard = false;
          this.navDirty = true;
          heistAudio.playDoorOpen(door.kind === 'vault');
        }
      }
      return;
    }

    if (prompt.kind === 'bag') {
      const bag = this.lootBags.find((b) => b.id === prompt.id);
      const it = this.interactables.find((x) => x.id === prompt.id);
      if (!bag || !it) return;

      const dur = bag.inOriginalSpot ? it.duration : 0.25;
      op.interactingId = bag.id;
      it.progress = Math.min(1, it.progress + FIXED_DT / Math.max(0.15, dur));
      op.interactProgress = it.progress;

      if (it.progress >= 1) {
        bag.carrierOpId = op.id;
        bag.inOriginalSpot = false;
        op.carryingLootId = bag.id;
        it.completed = true;
        heistAudio.playCoinPickup();
        this.interactPrevTarget = bag.id;
        op.interactingId = null;
        op.interactProgress = 0;
      }
      return;
    }

    if (prompt.kind === 'interactable') {
      const it = this.interactables.find((x) => x.id === prompt.id);
      if (!it || it.completed) return;

      // Instant trigger for Escape Room clues & keypad-locked safes
      if (it.kind === 'clue') {
        if (this.interactPrevTarget !== it.id) {
          this.interactPrevTarget = it.id;
          this.applyInteractComplete(op, it.id);
        }
        return;
      }

      if (it.kind === 'safe' && it.requiresCodeSlot) {
        if (this.interactPrevTarget !== it.id && !this.activeKeypad) {
          this.interactPrevTarget = it.id;
          const reverseCode = this.vaultCode.split('').reverse().join('');
          this.activeKeypad = {
            safeId: it.id,
            label: it.label,
            expectedCode: it.requiresCodeSlot === 'reverse' ? reverseCode : this.vaultCode,
          };
          heistAudio.playKeypadKey(5);
        }
        return;
      }

      op.interactingId = it.id;
      const dur = Math.max(0.25, it.duration);
      it.progress = Math.min(1, it.progress + FIXED_DT / dur);
      op.interactProgress = it.progress;

      this.interactAudioTimer += FIXED_DT;
      if (it.kind === 'terminal' && this.interactAudioTimer >= 0.085) {
        this.interactAudioTimer = 0;
        heistAudio.playKeyboardClick();
      } else if (it.kind === 'safe' && this.interactAudioTimer >= 0.14) {
        this.interactAudioTimer = 0;
        heistAudio.playSafeTick();
      }

      if (it.progress >= 1) {
        this.applyInteractComplete(op, it.id);
        this.interactPrevTarget = it.id;
        op.interactingId = null;
        op.interactProgress = 0;
      }
    }
  }

  private buildClueData(it: InteractableRuntime): {
    mode: 'riddle' | 'circuit_puzzle' | 'freq_puzzle';
    text: string;
    shortHint: string;
    revealedHint?: string;
  } {
    const c = this.vaultCode;
    const part = it.cluePart;
    const visual = it.clueVisual || 'note';
    const mode = it.clueMode || 'riddle';

    if (mode === 'circuit_puzzle' || mode === 'freq_puzzle') {
      let revealedHint = `${c[0]}${c[1]}__`;
      let shortLabel = `D1·D2 = ${c[0]}${c[1]}`;
      if (part === 'last2') {
        revealedHint = `__${c[2]}${c[3]}`;
        shortLabel = `D3·D4 = ${c[2]}${c[3]}`;
      } else if (part === 'd3') {
        revealedHint = `__${c[2]}_`;
        shortLabel = `D3 = ${c[2]}`;
      } else if (part === 'd4') {
        revealedHint = `___${c[3]}`;
        shortLabel = `D4 = ${c[3]}`;
      }

      if (mode === 'circuit_puzzle') {
        return {
          mode: 'circuit_puzzle',
          text: 'Gira las pistas del circuito para llevar corriente continua desde ENTRADA +24V hasta SALIDA VISOR y activar los dígitos.',
          shortHint: shortLabel,
          revealedHint,
        };
      }
      return {
        mode: 'freq_puzzle',
        text: 'Descifra la frecuencia de 4 dígitos únicos (1–6): verde = dígito y posición exactos, ámbar = dígito presente en otra posición.',
        shortHint: shortLabel,
        revealedHint,
      };
    }

    const formatCleanPair = (val: number, slotTag: 'D1·D2' | 'D3·D4', posDesc: string, sourceDesc: string) => {
      if (val >= 26) {
        const a = 11 + (val % 11);
        const b = val - a;
        return {
          mode: 'riddle' as const,
          text: `${sourceDesc} (${posDesc}): «Suma ${a} + ${b}». El resultado de 2 cifras corresponde a ${posDesc}.`,
          shortHint: `${slotTag}: ${a} + ${b}`,
        };
      }
      const sub = 12 + (val % 7);
      const top = val + sub;
      return {
        mode: 'riddle' as const,
        text: `${sourceDesc} (${posDesc}): «Resta ${top} − ${sub}». El resultado de 2 cifras corresponde a ${posDesc}.`,
        shortHint: `${slotTag}: ${top} − ${sub}`,
      };
    };

    if (part === 'first2') {
      const ab = Number(c.slice(0, 2));
      const intro =
        visual === 'cabinet'
          ? 'Expediente de inventario'
          : visual === 'frame'
            ? 'Inscripción detrás del cuadro'
            : 'Nota del despacho';
      return formatCleanPair(ab, 'D1·D2', 'D1 y D2', intro);
    }

    if (part === 'last2') {
      const cd = Number(c.slice(2, 4));
      const intro =
        visual === 'frame'
          ? 'Placa grabada'
          : visual === 'cabinet'
            ? 'Registro contable'
            : 'Nota reservada';
      return formatCleanPair(cd, 'D3·D4', 'D3 y D4', intro);
    }

    if (part === 'd3') {
      const d = Number(c[2]);
      if (d >= 3) {
        const a = Math.max(1, Math.floor(d / 2));
        const b = d - a;
        return {
          mode: 'riddle',
          text: `Registro de control (3.er dígito, D3): «Suma ${a} + ${b} para obtener D3».`,
          shortHint: `D3: ${a} + ${b}`,
        };
      }
      const sub = 12 + (d % 4);
      const top = d + sub;
      return {
        mode: 'riddle',
        text: `Registro de control (3.er dígito, D3): «Resta ${top} − ${sub} para obtener D3».`,
        shortHint: `D3: ${top} − ${sub}`,
      };
    }

    if (part === 'd4') {
      const d = Number(c[3]);
      if (d >= 3) {
        const a = Math.max(1, Math.floor(d / 2));
        const b = d - a;
        return {
          mode: 'riddle',
          text: `${visual === 'pc' ? 'Correo en pantalla' : 'Anotación trasera'} (4.º dígito, D4): «Suma ${a} + ${b} para obtener D4».`,
          shortHint: `D4: ${a} + ${b}`,
        };
      }
      const sub = 14 + (d % 5);
      const top = d + sub;
      return {
        mode: 'riddle',
        text: `${visual === 'pc' ? 'Correo en pantalla' : 'Anotación trasera'} (4.º dígito, D4): «Resta ${top} − ${sub} para obtener D4».`,
        shortHint: `D4: ${top} − ${sub}`,
      };
    }

    return {
      mode: 'riddle',
      text: 'Protocolo de Bóveda Doble: «La Caja Fuerte B usa la combinación de la Caja A al revés (D4·D3·D2·D1)».',
      shortHint: 'Caja B: D4·D3·D2·D1',
    };
  }

  public closeClueModal() {
    this.activeClueModal = null;
  }

  public completeWireClue(clueId: string) {
    const it = this.interactables.find((x) => x.id === clueId);
    if (!it) return;
    it.completed = true;
    it.progress = 1;
    it.takenByOpId = this.activeOp.id;
    const payload = this.buildClueData(it);
    const source = it.clueSource || it.label;
    const solvedText =
      payload.mode === 'freq_puzzle'
        ? `Frecuencia descifrada · Visor muestra: ${payload.revealedHint}`
        : `Circuito restaurado · Visor muestra: ${payload.revealedHint}`;
    if (!this.cluesDiscovered.some((c) => c.id === it.id)) {
      this.cluesDiscovered.push({
        id: it.id,
        source,
        text: solvedText,
        shortHint: payload.shortHint,
        mode: payload.mode,
      });
    }
    heistAudio.playTerminalComplete();
  }

  public closeKeypad() {
    this.activeKeypad = null;
  }

  public submitKeypadCode(code: string): boolean {
    if (!this.activeKeypad) return false;
    if (code === this.activeKeypad.expectedCode) {
      const safe = this.interactables.find((x) => x.id === this.activeKeypad?.safeId);
      if (safe) {
        safe.completed = true;
        safe.progress = 1;
        safe.takenByOpId = this.activeOp.id;
      }
      this.activeKeypad = null;
      heistAudio.playKeypadSuccess();
      return true;
    }
    heistAudio.playKeypadError();
    return false;
  }

  private applyInteractComplete(op: OperativeEntity, interactableId: string) {
    const it = this.interactables.find((x) => x.id === interactableId);
    if (!it) return;

    if (it.kind === 'clue') {
      const payload = this.buildClueData(it);
      const source = it.clueSource || it.label;
      if (payload.mode === 'circuit_puzzle' || payload.mode === 'freq_puzzle') {
        heistAudio.playDoorOpen(false);
        this.activeClueModal = {
          id: it.id,
          source,
          visual: it.clueVisual || (payload.mode === 'freq_puzzle' ? 'pc' : 'fusebox'),
          mode: payload.mode,
          text: payload.text,
          shortHint: payload.shortHint,
          revealedHint: payload.revealedHint,
        };
        return;
      }

      it.completed = true;
      it.progress = 1;
      it.takenByOpId = op.id;
      heistAudio.playPaperClue();
      if (!this.cluesDiscovered.some((c) => c.id === it.id)) {
        this.cluesDiscovered.push({
          id: it.id,
          source,
          text: payload.text,
          shortHint: payload.shortHint,
          mode: 'riddle',
        });
      }
      this.activeClueModal = {
        id: it.id,
        source,
        visual: it.clueVisual || 'note',
        mode: 'riddle',
        text: payload.text,
        shortHint: payload.shortHint,
      };
      return;
    }

    it.completed = true;
    it.progress = 1;
    it.takenByOpId = op.id;

    if (it.kind === 'terminal') {
      heistAudio.playTerminalComplete();
      if (it.targetIds) {
        for (const tid of it.targetIds) {
          const cam = this.cameras.find((c) => c.id === tid);
          if (cam) cam.disabled = true;
          const las = this.lasers.find((l) => l.id === tid);
          if (las) las.disabled = true;
        }
      }
    } else if (it.kind === 'keycard') {
      heistAudio.playKeycardPickup();
      if (!op.hasKeycards.includes(it.id)) {
        op.hasKeycards.push(it.id);
      }
    } else if (it.kind === 'safe') {
      heistAudio.playDoorOpen(true);
    }
  }

  private emitNoise(x: number, y: number, maxRadius: number) {
    this.ripples.push({
      x,
      y,
      radius: 12,
      maxRadius,
      alpha: 0.85,
    });

    for (const g of this.guards) {
      const dist = Math.hypot(g.x - x, g.y - y);
      if (dist <= maxRadius) {
        if (g.radioCooldown <= 0) {
          heistAudio.playWalkieStatic();
          g.radioCooldown = 3.2;
        }
        g.state = 'investigate';
        g.investigateTarget = { x, y };
        g.investigateTimer = 4.6;
        g.investigateReason = 'RUIDO';
        g.investigateDoorId = null;
        g.suspicion = Math.max(g.suspicion, 0.35);
      }
    }
  }

  private updateCamerasAndLasers() {
    const occluders = buildOcclusionSegments(this.level.walls, this.doors, this.level.props);
    const op = this.activeOp;
    const tSec = this.tick * FIXED_DT;
    const immune = this.stealthImmunityTimer > 0;

    for (let idx = 0; idx < this.cameras.length; idx++) {
      const cam = this.cameras[idx];
      if (cam.disabled) {
        cam.alertProgress = 0;
        continue;
      }
      cam.currentAngle = cam.baseAngle + Math.sin(tSec * cam.sweepSpeed + idx * 1.15) * cam.sweepAngle;

      const spotted = !immune && isPointInVisionCone(cam.x, cam.y, cam.currentAngle, cam.fov, cam.range, op.x, op.y, occluders);
      if (spotted) {
        cam.alertProgress += FIXED_DT * 1.4;
        if (cam.alertProgress >= 1) {
          this.triggerAlarm('Cámara CCTV te detectó en el cono de luz roja');
          return;
        }
      } else {
        cam.alertProgress = Math.max(0, cam.alertProgress - FIXED_DT * 0.9);
      }
    }

    for (const las of this.lasers) {
      if (las.disabled) {
        las.activeNow = false;
        continue;
      }
      las.activeNow = true;
      if (immune) continue;
      const { dist } = pointToSegmentDist(op.x, op.y, las.x1, las.y1, las.x2, las.y2);
      if (dist < OP_RADIUS) {
        this.triggerAlarm('Activaste un sensor láser de seguridad');
        return;
      }
    }
  }

  private moveGuardToward(
    g: GuardRuntime,
    tx: number,
    ty: number,
    speed: number,
    colliders: ReturnType<typeof buildCollisionSegments>,
    boxes: { x: number; y: number; w: number; h: number }[]
  ) {
    const occluders = buildOcclusionSegments(this.level.walls, this.doors, this.level.props);
    const directClear =
      Math.hypot(tx - g.x, ty - g.y) < 160 && hasLineOfSight(g.x, g.y, tx, ty, occluders);

    const nextPt = directClear ? { x: tx, y: ty } : this.navGrid.findNextStep(g.x, g.y, tx, ty);
    const dx = nextPt.x - g.x;
    const dy = nextPt.y - g.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 2) {
      const targetAngle = Math.atan2(dy, dx);
      g.angle += normalizeAngleDiff(targetAngle, g.angle) * 0.16;
      const stepDist = Math.min(speed * FIXED_DT, dist);
      const resolved = resolveCircleCollisions(
        g.x + (dx / dist) * stepDist,
        g.y + (dy / dist) * stepDist,
        12,
        colliders,
        boxes,
        this.level.width,
        this.level.height
      );
      g.x = resolved.x;
      g.y = resolved.y;
    }
  }

  private updateGuards() {
    const occluders = buildOcclusionSegments(this.level.walls, this.doors, this.level.props);
    const colliders = buildCollisionSegments(this.level.walls, this.doors);
    const boxes = this.getCollisionBoxes();
    const op = this.activeOp;

    for (const g of this.guards) {
      if (g.radioCooldown > 0) g.radioCooldown = Math.max(0, g.radioCooldown - FIXED_DT);

      let seesActive = false;
      let distToActive = Infinity;

      const inExtractionZone =
        op.x >= this.level.extractionZone.x - 10 &&
        op.x <= this.level.extractionZone.x + this.level.extractionZone.w &&
        op.y >= this.level.extractionZone.y &&
        op.y <= this.level.extractionZone.y + this.level.extractionZone.h;

      if (
        this.stealthImmunityTimer <= 0 &&
        !inExtractionZone &&
        isPointInVisionCone(g.x, g.y, g.angle, g.visionFov, g.visionRange, op.x, op.y, occluders)
      ) {
        seesActive = true;
        distToActive = Math.hypot(op.x - g.x, op.y - g.y);
      }

      if (!seesActive) {
        for (const d of this.doors) {
          if (d.isOpen && !d.discoveredOpenByGuard) {
            const mx = (d.x1 + d.x2) * 0.5;
            const my = (d.y1 + d.y2) * 0.5;
            if (isPointInVisionCone(g.x, g.y, g.angle, g.visionFov, g.visionRange, mx, my, occluders)) {
              d.discoveredOpenByGuard = true;
              if (g.radioCooldown <= 0) {
                heistAudio.playWalkieStatic();
                g.radioCooldown = 4.0;
              }
              g.state = 'investigate';
              g.investigateTarget = { x: mx, y: my };
              g.investigateTimer = d.kind === 'vault' ? 6.0 : 4.2;
              g.investigateReason = d.kind === 'vault' ? 'BÓVEDA ABIERTA' : 'PUERTA ABIERTA';
              g.investigateDoorId = d.id;
              g.suspicion = Math.max(g.suspicion, d.kind === 'vault' ? 0.72 : 0.42);
              break;
            }
          }
        }
      }

      if (seesActive) {
        const distFactor = Math.max(0.7, 1.85 - distToActive / g.visionRange);
        g.suspicion = Math.min(1, g.suspicion + FIXED_DT * 1.45 * distFactor);
        g.state = g.suspicion > 0.35 ? 'suspicious' : g.state;
        g.investigateTarget = { x: op.x, y: op.y };
        g.investigateTimer = 3.8;
        g.investigateReason = 'INTRUSO';
        g.investigateDoorId = null;

        const targetAngle = Math.atan2(op.y - g.y, op.x - g.x);
        g.angle += normalizeAngleDiff(targetAngle, g.angle) * 0.22;

        if (g.suspicion >= 0.4 && g.radioCooldown <= 0) {
          heistAudio.playWalkieStatic();
          g.radioCooldown = 3.5;
        }

        if (g.suspicion >= 1) {
          this.triggerAlarm(`${g.name} te descubrió con su linterna`);
          return;
        }
      } else {
        g.suspicion = Math.max(0, g.suspicion - FIXED_DT * 0.35);

        if (g.state === 'investigate' && g.investigateTarget) {
          const dist = Math.hypot(g.investigateTarget.x - g.x, g.investigateTarget.y - g.y);

          if (dist > 28) {
            this.moveGuardToward(
              g,
              g.investigateTarget.x,
              g.investigateTarget.y,
              g.speed * 1.08,
              colliders,
              boxes
            );
          } else {
            g.angle += Math.sin(this.tick * 0.09) * 0.045;
            if (g.investigateDoorId) {
              const door = this.doors.find((d) => d.id === g.investigateDoorId);
              if (door && door.isOpen && door.kind !== 'vault') {
                door.isOpen = false;
                this.navDirty = true;
                heistAudio.playDoorOpen(false);
              }
              g.investigateDoorId = null;
            }
          }

          g.investigateTimer -= FIXED_DT;
          if (g.investigateTimer <= 0) {
            g.state = 'patrol';
            g.investigateTarget = null;
            g.investigateReason = undefined;
            g.investigateDoorId = null;
          }
        } else {
          g.state = 'patrol';
          g.investigateReason = undefined;
          const wp = g.waypoints[g.waypointIndex];
          const dist = Math.hypot(wp.x - g.x, wp.y - g.y);

          if (dist > 8) {
            this.moveGuardToward(g, wp.x, wp.y, g.speed, colliders, boxes);
          } else {
            if (wp.lookAngle !== undefined) {
              g.angle += normalizeAngleDiff(wp.lookAngle, g.angle) * 0.09;
            }
            g.waitTimer -= FIXED_DT;
            if (g.waitTimer <= 0) {
              g.waypointIndex = (g.waypointIndex + 1) % g.waypoints.length;
              g.waitTimer = g.waypoints[g.waypointIndex].waitTime;
            }
          }
        }
      }
    }
  }

  private triggerAlarm(reason: string) {
    if (this.alarmTriggered) return;
    this.alarmTriggered = true;
    this.alarmReason = reason;
    heistAudio.playWalkieStatic();
    heistAudio.startAlarm();
  }

  private checkExtraction() {
    const ez = this.level.extractionZone;
    for (const bag of this.lootBags) {
      if (bag.extracted || bag.carrierOpId === null) continue;
      if (bag.x >= ez.x && bag.x <= ez.x + ez.w && bag.y >= ez.y && bag.y <= ez.y + ez.h) {
        bag.extracted = true;
        this.escaping = true;
        this.escapeTimer = 0;
        this.escapeStartPos = { x: this.activeOp.x, y: this.activeOp.y };
        heistAudio.stopAlarm();
        heistAudio.playVanEscape();
      }
    }
  }

  public getNextObjectiveTarget(): { x: number; y: number; label: string } {
    const getClueObjectLabel = (it: InteractableRuntime) => {
      switch (it.clueVisual) {
        case 'fusebox':
          return 'Caja de Fusibles';
        case 'cabinet':
          return 'Archivador';
        case 'pc':
          return 'Ordenador';
        case 'frame':
          return 'Placa / Cuadro';
        default:
          return 'Documento';
      }
    };

    const pickClosest = (items: InteractableRuntime[]) => {
      let best = items[0];
      let bestD = Infinity;
      for (const item of items) {
        const d = Math.hypot(item.x - this.activeOp.x, item.y - this.activeOp.y);
        if (d < bestD) {
          bestD = d;
          best = item;
        }
      }
      return best;
    };

    if (this.activeOp.carryingLootId) {
      const ez = this.level.extractionZone;
      const vanProp = this.level.props.find((p) => p.type === 'van');
      const escLabel =
        vanProp?.label === 'LANCHA'
          ? 'Lancha de Huida'
          : vanProp?.label === 'HELICÓPTERO'
            ? 'Helicóptero'
            : 'Furgoneta';
      return { x: ez.x + ez.w * 0.5, y: ez.y + ez.h * 0.5, label: escLabel };
    }

    const uncollectedKey = this.interactables.find((it) => it.kind === 'keycard' && !it.completed);
    if (uncollectedKey) {
      return { x: uncollectedKey.x, y: uncollectedKey.y, label: 'Tarjeta' };
    }

    const lockedKeyDoor = this.doors.find((d) => d.kind === 'keycard' && !d.unlocked);
    const keyDoorWallX = lockedKeyDoor ? Math.max(lockedKeyDoor.x1, lockedKeyDoor.x2) : Infinity;

    const westClues = this.interactables.filter(
      (it) => it.kind === 'clue' && !it.completed && it.x < 560 && Boolean(lockedKeyDoor)
    );
    if (westClues.length > 0) {
      const target = pickClosest(westClues);
      return { x: target.x, y: target.y, label: getClueObjectLabel(target) };
    }

    const activeLaserIds = new Set(this.lasers.filter((l) => !l.disabled).map((l) => l.id));
    const unhackedLaserTerm = this.interactables.find(
      (it) =>
        it.kind === 'terminal' &&
        !it.completed &&
        it.targetIds?.some((tid) => activeLaserIds.has(tid))
    );
    if (unhackedLaserTerm) {
      return { x: unhackedLaserTerm.x, y: unhackedLaserTerm.y, label: 'Anular Láseres' };
    }

    const reachableClues = this.interactables.filter(
      (it) => it.kind === 'clue' && !it.completed && (!lockedKeyDoor || it.x < keyDoorWallX - 8)
    );
    if (reachableClues.length > 0) {
      const target = pickClosest(reachableClues);
      return { x: target.x, y: target.y, label: getClueObjectLabel(target) };
    }

    // Only guide to optional CCTV terminal when there are no laser barriers (e.g. Level 1)
    if (this.lasers.length === 0) {
      const unhackedTerm = this.interactables.find((it) => it.kind === 'terminal' && !it.completed);
      if (unhackedTerm) {
        return { x: unhackedTerm.x, y: unhackedTerm.y, label: 'Terminal' };
      }
    }

    if (lockedKeyDoor && this.activeOp.x <= keyDoorWallX + 8) {
      return {
        x: (lockedKeyDoor.x1 + lockedKeyDoor.x2) * 0.5,
        y: (lockedKeyDoor.y1 + lockedKeyDoor.y2) * 0.5,
        label: lockedKeyDoor.label,
      };
    }

    const anyMissingClue = this.interactables.filter((it) => it.kind === 'clue' && !it.completed);
    if (anyMissingClue.length > 0) {
      const target = pickClosest(anyMissingClue);
      return { x: target.x, y: target.y, label: getClueObjectLabel(target) };
    }

    const closedSafe = this.interactables.find((it) => it.kind === 'safe' && !it.completed);
    const lockedVaultDoors = this.doors.filter((d) => d.kind === 'vault' && !d.unlocked);
    if (lockedVaultDoors.length > 0) {
      let chosenDoor = lockedVaultDoors[0];
      const refTarget = closedSafe ?? this.lootBags.find((b) => !b.extracted && b.carrierOpId === null);
      if (refTarget) {
        let bestDoorDist = Infinity;
        for (const d of lockedVaultDoors) {
          const mx = (d.x1 + d.x2) * 0.5;
          const my = (d.y1 + d.y2) * 0.5;
          const distToGoal = Math.hypot(refTarget.x - mx, refTarget.y - my);
          if (distToGoal < bestDoorDist) {
            bestDoorDist = distToGoal;
            chosenDoor = d;
          }
        }
      }
      return {
        x: (chosenDoor.x1 + chosenDoor.x2) * 0.5,
        y: (chosenDoor.y1 + chosenDoor.y2) * 0.5,
        label: chosenDoor.label || 'Puerta de Bóveda',
      };
    }
    if (closedSafe) {
      const safeLabel =
        closedSafe.id === 'safe_man_1' || closedSafe.id === 'safe_sky_1'
          ? 'Caja Fuerte A'
          : closedSafe.id === 'safe_man_2' || closedSafe.id === 'safe_sky_2'
            ? 'Caja Fuerte B'
            : closedSafe.id === 'safe_bc_1'
              ? 'Bóveda Norte (A)'
              : closedSafe.id === 'safe_bc_2'
                ? 'Bóveda Sur (B)'
                : 'Caja Fuerte';
      return { x: closedSafe.x, y: closedSafe.y, label: safeLabel };
    }
    const freeBag = this.lootBags.find((b) => !b.extracted && b.carrierOpId === null);
    if (freeBag) {
      return { x: freeBag.x, y: freeBag.y, label: freeBag.name };
    }
    const ez = this.level.extractionZone;
    const vanProp = this.level.props.find((p) => p.type === 'van');
    const escLabel =
      vanProp?.label === 'LANCHA'
        ? 'Lancha de Huida'
        : vanProp?.label === 'HELICÓPTERO'
          ? 'Helicóptero'
          : 'Furgoneta';
    return { x: ez.x + ez.w * 0.5, y: ez.y + ez.h * 0.5, label: escLabel };
  }

  public getHudSnapshot(): HudSnapshot {
    const loopDuration = this.getLoopDurationSec();
    const timeRemaining = Math.max(0, (this.getMaxTicks() - this.tick) * FIXED_DT);
    const prompt = this.getNearestPromptForActive();
    const maxGuardSuspicion = this.guards.reduce((m, g) => Math.max(m, g.suspicion), 0);
    const maxCamAlert = this.cameras.reduce((m, c) => Math.max(m, c.alertProgress), 0);
    const mainBag = this.lootBags[0];
    const totalClues = this.interactables.filter((it) => it.kind === 'clue').length;
    const nextTarget = this.getNextObjectiveTarget();

    return {
      timeRemaining,
      loopDuration,
      rewindsLeft: this.rewindsLeft,
      maxRewinds: this.maxRewinds,
      canRewind: this.rewindsLeft > 0 && this.history.length > 1 && !this.escaping,
      lootExtracted: this.victory,
      escaping: this.escaping,
      lootName: mainBag?.name || 'Botín',
      carryingLoot: Boolean(this.activeOp.carryingLootId),
      keycardsHeld: [...this.activeOp.hasKeycards],
      cluesDiscovered: this.cluesDiscovered.map((c) => ({ ...c })),
      totalClues,
      activeClueModal: this.activeClueModal ? { ...this.activeClueModal } : null,
      activeKeypad: this.activeKeypad ? { ...this.activeKeypad } : null,
      nearestPrompt: prompt
        ? { id: prompt.id, label: prompt.label, progress: prompt.progress, blockedReason: prompt.blockedReason }
        : null,
      alarmTriggered: this.alarmTriggered,
      alarmReason: this.alarmReason,
      timeOutFailed: this.timeOutFailed,
      nextTargetLabel: nextTarget.label,
      guardAlertLevel: Math.max(maxGuardSuspicion, maxCamAlert),
      bonusRewindUsed: this.bonusRewindUsed,
      rewindingVisual: this.rewindFlash > 0.05,
      stealthImmunityTimer: this.stealthImmunityTimer,
    };
  }

  public exportCheckpoint(): HeistCheckpoint {
    this.pushSnapshot();
    const latest = this.history[this.history.length - 1];
    // Sample every 6th frame (0.1s resolution) for compact localStorage rewind history (last 5.5s)
    const sampled: WorldSnapshot[] = [];
    const startIdx = Math.max(0, this.history.length - 330);
    for (let i = startIdx; i < this.history.length; i += 6) {
      sampled.push(this.history[i]);
    }
    if (sampled[sampled.length - 1] !== latest) {
      sampled.push(latest);
    }

    return {
      levelId: this.level.id,
      tick: this.tick,
      rewindsLeft: this.rewindsLeft,
      maxRewinds: this.maxRewinds,
      bonusRewindUsed: this.bonusRewindUsed,
      bonusTimeSec: this.bonusTimeSec,
      vaultCode: this.vaultCode,
      alarmTriggered: this.alarmTriggered,
      alarmReason: this.alarmReason,
      timeOutFailed: this.timeOutFailed,
      stealthImmunitySec: this.stealthImmunityTimer,
      snapshot: latest,
      recentHistory: sampled,
    };
  }

  public restoreCheckpoint(cp: HeistCheckpoint, level: LevelDef) {
    this.resetFullHeist(level);
    this.tick = cp.tick;
    this.rewindsLeft = cp.rewindsLeft;
    this.maxRewinds = cp.maxRewinds;
    this.bonusRewindUsed = cp.bonusRewindUsed;
    this.bonusTimeSec = cp.bonusTimeSec;
    this.vaultCode = cp.vaultCode;
    this.alarmTriggered = cp.alarmTriggered;
    this.alarmReason = cp.alarmReason;
    this.timeOutFailed = cp.timeOutFailed;
    this.stealthImmunityTimer = cp.stealthImmunitySec ?? 0;

    const snap = cp.snapshot;
    this.activeOp.x = snap.op.x;
    this.activeOp.y = snap.op.y;
    this.activeOp.angle = snap.op.angle;
    this.activeOp.carryingLootId = snap.op.carryingLootId;
    this.activeOp.hasKeycards = [...snap.op.hasKeycards];

    snap.doors.forEach((sd, i) => {
      const d = this.doors[i];
      if (!d) return;
      d.isOpen = sd.isOpen;
      d.openProgress = sd.openProgress;
      d.unlocked = sd.unlocked;
      d.crackProgress = sd.crackProgress;
      d.discoveredOpenByGuard = sd.discoveredOpenByGuard;
    });
    snap.interactables.forEach((sit, i) => {
      const it = this.interactables[i];
      if (!it) return;
      it.completed = sit.completed;
      it.progress = sit.progress;
      it.takenByOpId = sit.takenByOpId;
    });
    snap.cameras.forEach((sc, i) => {
      const c = this.cameras[i];
      if (!c) return;
      c.disabled = sc.disabled;
      c.currentAngle = sc.currentAngle;
      c.alertProgress = sc.alertProgress;
    });
    snap.lasers.forEach((sl, i) => {
      const l = this.lasers[i];
      if (!l) return;
      l.disabled = sl.disabled;
      l.activeNow = sl.activeNow;
    });
    snap.guards.forEach((sg, i) => {
      const g = this.guards[i];
      if (!g) return;
      g.x = sg.x;
      g.y = sg.y;
      g.angle = sg.angle;
      g.waypointIndex = sg.waypointIndex;
      g.waitTimer = sg.waitTimer;
      g.state = sg.state;
      g.suspicion = sg.suspicion;
      g.investigateTarget = sg.investigateTarget ? { ...sg.investigateTarget } : null;
      g.investigateTimer = sg.investigateTimer;
      g.investigateReason = sg.investigateReason;
      g.investigateDoorId = sg.investigateDoorId;
      g.radioCooldown = sg.radioCooldown;
    });
    snap.lootBags.forEach((sb, i) => {
      const b = this.lootBags[i];
      if (!b) return;
      b.x = sb.x;
      b.y = sb.y;
      b.carrierOpId = sb.carrierOpId;
      b.extracted = sb.extracted;
      b.inOriginalSpot = sb.inOriginalSpot;
    });

    this.cluesDiscovered = snap.cluesDiscovered.map((c) => ({ ...c }));
    // Rebuild dense rewind history from sampled frames so -5s rewind still works after reload
    this.history = [];
    if (cp.recentHistory && cp.recentHistory.length > 0) {
      for (const s of cp.recentHistory) {
        for (let k = 0; k < 6; k++) {
          this.history.push(s);
        }
      }
    } else {
      this.history.push(snap);
    }
    this.navGrid.rebuild(this.level.walls, this.doors, this.level.props);
    this.navDirty = false;
  }
}
