import {
  DOLPHIN_RESERVE,
  HOTEL_SHARE_SPEC,
  TOWN_BUSINESSES,
  type BoatId,
  type BusinessShares,
  type HomeLifeEngine,
  type HomeProp,
  type OutfitId,
  type PropertyStates,
  type RealEstateId,
  type TownPedestrian,
} from './homeEngine';
import type { FloorType } from './types';

export class HomeLifeRenderer {
  private patterns: Partial<Record<FloorType, CanvasPattern>> = {};
  private camX: number | null = null;
  private camY: number | null = null;

  public resetCamera() {
    this.camX = null;
    this.camY = null;
  }

  private ensurePatterns(ctx: CanvasRenderingContext2D) {
    if (this.patterns.wood) return;

    this.patterns.wood = this.makePattern(ctx, 96, (p) => {
      p.fillStyle = '#8C5F3F';
      p.fillRect(0, 0, 96, 96);
      for (let row = 0; row < 6; row++) {
        p.fillStyle = row % 3 === 0 ? '#84583A' : row % 2 === 0 ? '#976846' : '#8F6241';
        p.fillRect(0, row * 16, 96, 15);
        p.fillStyle = 'rgba(255, 228, 188, 0.08)';
        p.fillRect(6, row * 16 + 2, 70, 1);
        p.fillStyle = 'rgba(46, 26, 12, 0.24)';
        p.fillRect(10, row * 16 + 7, 46, 1);
        p.fillStyle = 'rgba(42, 24, 11, 0.34)';
        p.fillRect(0, (row + 1) * 16 - 1, 96, 1.1);
        p.fillRect((row * 37) % 96, row * 16, 1.2, 16);
      }
    });

    this.patterns.tile = this.makePattern(ctx, 64, (p) => {
      p.fillStyle = '#EBE5D8';
      p.fillRect(0, 0, 64, 64);
      p.fillStyle = '#D7CFC0';
      p.fillRect(0, 0, 32, 32);
      p.fillRect(32, 32, 32, 32);
      // Porcelain specular top-left bevels
      p.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      p.lineWidth = 1;
      p.strokeRect(1, 1, 30, 30);
      p.strokeRect(33, 33, 30, 30);
      p.strokeStyle = 'rgba(110, 102, 92, 0.28)';
      p.strokeRect(0, 0, 64, 64);
    });

    this.patterns.carpet = this.makePattern(ctx, 64, (p) => {
      p.fillStyle = '#4B5563';
      p.fillRect(0, 0, 64, 64);
      p.fillStyle = 'rgba(255,255,255,0.04)';
      for (let y = 0; y < 64; y += 4) {
        p.fillRect(0, y, 64, 1);
      }
      p.fillStyle = 'rgba(0,0,0,0.07)';
      for (let x = 0; x < 64; x += 6) {
        p.fillRect(x, 0, 1, 64);
      }
    });

    this.patterns.garden = this.makePattern(ctx, 80, (p) => {
      p.fillStyle = '#2E6735';
      p.fillRect(0, 0, 80, 80);
      p.fillStyle = '#36763E';
      p.fillRect(0, 0, 40, 80);
      p.fillStyle = 'rgba(187, 247, 208, 0.06)';
      for (let i = 0; i < 30; i++) {
        p.fillRect((i * 19) % 80, (i * 29) % 80, 2, 3);
      }
      p.fillStyle = 'rgba(12, 32, 16, 0.14)';
      for (let i = 0; i < 18; i++) {
        p.fillRect((i * 23) % 80, (i * 13) % 80, 2, 3);
      }
    });
  }

  private makePattern(
    targetCtx: CanvasRenderingContext2D,
    size: number,
    fn: (ctx: CanvasRenderingContext2D) => void
  ): CanvasPattern | undefined {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) return undefined;
    fn(g);
    return targetCtx.createPattern(c, 'repeat') || undefined;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    engine: HomeLifeEngine,
    viewW: number,
    viewH: number,
    ownedBusinesses: string[] = [],
    equippedOutfit: OutfitId = 'casual',
    ownedHomeUpgrades: string[] = [],
    opts: {
      supermarketItems?: Record<string, number>;
      hotelShareOwned?: boolean;
      equippedBoat?: BoatId | null;
      ownedMarineGear?: string[];
      businessShares?: Partial<BusinessShares>;
      propertyStates?: Partial<PropertyStates>;
      townConcessionOwned?: boolean;
      townDeedOwned?: boolean;
      legalMedalsUnlocked?: number;
    } = {}
  ) {
    this.ensurePatterns(ctx);

    ctx.save();
    ctx.fillStyle = '#1B221D';
    ctx.fillRect(0, 0, viewW, viewH);

    const isTown = engine.mode === 'home_and_town';
    const fitScale = Math.min(viewW / engine.width, viewH / (isTown ? 760 : engine.height));
    const scale =
      viewW < 768
        ? Math.max(0.76, Math.min(1.05, viewW / 470))
        : Math.max(0.84, Math.min(1.08, fitScale * 1.04));

    const halfVisW = viewW / (2 * scale);
    const halfVisH = viewH / (2 * scale);

    const targetX =
      engine.width * scale <= viewW
        ? engine.width * 0.5
        : Math.max(halfVisW - 20, Math.min(engine.width - halfVisW + 20, engine.player.x));
    const targetY =
      engine.height * scale <= viewH
        ? engine.height * 0.5
        : Math.max(halfVisH - 20, Math.min(engine.height - halfVisH + 20, engine.player.y));

    if (this.camX === null || this.camY === null) {
      this.camX = targetX;
      this.camY = targetY;
    } else {
      this.camX += (targetX - this.camX) * 0.14;
      this.camY += (targetY - this.camY) * 0.14;
    }

    ctx.translate(viewW * 0.5, viewH * 0.5);
    ctx.scale(scale, scale);
    ctx.translate(-this.camX, -this.camY);

    // 0. Town Street, Sidewalks, Park, Coast, Marina & Tropical Islands when in Home + Town mode
    if (isTown) {
      this.drawTownGround(ctx, ownedBusinesses, engine.width, engine.tick / 60, opts);
    }

    // 1. Rooms, Wall Ambient Occlusion & Warm Interior Ceiling Lighting
    for (const r of engine.rooms) {
      ctx.fillStyle = this.patterns[r.floor] || '#555';
      ctx.fillRect(r.x, r.y, r.w, r.h);

      if (r.floor !== 'garden') {
        const warmGlow = ctx.createRadialGradient(
          r.x + r.w * 0.5,
          r.y + r.h * 0.5,
          16,
          r.x + r.w * 0.5,
          r.y + r.h * 0.5,
          Math.max(r.w, r.h) * 0.72
        );
        warmGlow.addColorStop(0, r.id === 'estudio' ? 'rgba(253, 224, 71, 0.14)' : 'rgba(254, 243, 199, 0.24)');
        warmGlow.addColorStop(0.6, 'rgba(254, 243, 199, 0.06)');
        warmGlow.addColorStop(1, 'rgba(20, 14, 10, 0.28)');
        ctx.fillStyle = warmGlow;
        ctx.fillRect(r.x, r.y, r.w, r.h);

        // Top & left wall ambient occlusion strip
        const aoTop = ctx.createLinearGradient(r.x, r.y, r.x, r.y + 18);
        aoTop.addColorStop(0, 'rgba(18, 13, 8, 0.28)');
        aoTop.addColorStop(1, 'rgba(18, 13, 8, 0)');
        ctx.fillStyle = aoTop;
        ctx.fillRect(r.x, r.y, r.w, 18);
      } else {
        // Warm golden-hour sunlit garden vignette
        const sunGrad = ctx.createRadialGradient(1020, 240, 30, 1020, 340, 340);
        sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.16)');
        sunGrad.addColorStop(1, 'rgba(10, 25, 14, 0.18)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }

      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(r.x, r.y, r.w, r.h);

      ctx.fillStyle = r.floor === 'tile' ? 'rgba(68, 64, 60, 0.62)' : 'rgba(254, 249, 231, 0.54)';
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.fillText(r.label, r.x + 14, r.y + 22);
    }

    // Garden patio wooden deck with cast shadow & stone stepping path
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.fillRect(890, 121, 195, 165);
    ctx.fillStyle = '#785032';
    ctx.fillRect(885, 115, 195, 165);
    ctx.strokeStyle = '#53341E';
    ctx.lineWidth = 1.4;
    for (let y = 123; y < 276; y += 12) {
      ctx.beginPath();
      ctx.moveTo(885, y);
      ctx.lineTo(1080, y);
      ctx.stroke();
    }
    // Garden flagstone stepping stones down toward soccer lawn
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(988 + (i % 2) * 14, 294 + i * 24, 14, 7, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9CA3AF';
      ctx.beginPath();
      ctx.ellipse(986 + (i % 2) * 14, 292 + i * 24, 14, 7, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isTown) {
      // Flagstone garden walkway to Town street gate & front house exit path
      ctx.fillStyle = '#A8A29E';
      ctx.fillRect(202, 650, 76, 36);
      ctx.fillRect(977, 650, 76, 36);
      ctx.fillStyle = '#E7E5E4';
      ctx.font = '700 10px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SALIDA AL PUEBLO', 240, 654);
      ctx.fillText('SALIDA AL PUEBLO', 1015, 654);
      ctx.textAlign = 'left';
    }

    // 1b. Owned Garden Pool Upgrade (shimmering blue tiled pool in Jardín Familiar)
    if (ownedHomeUpgrades.includes('garden_pool')) {
      this.drawGardenPool(ctx, engine.tick / 60, engine);
    }

    // 2. Non-solid floor props then solid props
    for (const prop of engine.props) {
      if (!prop.solid) this.drawProp(ctx, prop, engine, ownedHomeUpgrades, opts.legalMedalsUnlocked ?? 0);
    }
    for (const prop of engine.props) {
      if (prop.solid) this.drawProp(ctx, prop, engine, ownedHomeUpgrades, opts.legalMedalsUnlocked ?? 0);
    }

    // 2b. Owned Sports Car parked at front driveway outside house entrance
    if (isTown && ownedHomeUpgrades.includes('sports_car')) {
      this.drawSportsCar(ctx);
    }

    // 2c. Interactive bouncing soccer ball in the garden
    this.drawSoccerBall(ctx, engine);

    // 2d. Beach Zone Items, Tourists (Sunbathers, Swimmers, Rental Jet-Skis), Dolphin Reserve, Cruise Ship & Player Boat
    if (isTown) {
      this.drawBeachSunbathers(ctx, engine, engine.tick / 60);
      this.drawBeachZoneObjects(ctx, engine, opts);
      this.drawBeachSwimmers(ctx, engine, engine.tick / 60);
      this.drawDolphinReserve(ctx, engine, engine.tick / 60);
      this.drawCruiseShip(ctx, engine, engine.tick / 60);
      this.drawHarborCruisers(ctx, engine, engine.tick / 60);
      this.drawPlayerBoat(ctx, engine, opts.equippedBoat || null, engine.tick / 60, equippedOutfit);
    }

    // 3. TV Floor Illumination Cone when TV is switched ON (wider if 85" OLED owned)
    if (engine.tvOn) {
      const hasTv85 = ownedHomeUpgrades.includes('tv_85');
      const flicker = (hasTv85 ? 0.28 : 0.22) + Math.sin(engine.tick * 0.35) * 0.04;
      const tvGlow = ctx.createRadialGradient(268, 122, 6, 268, 215, hasTv85 ? 185 : 140);
      tvGlow.addColorStop(0, `rgba(96, 165, 250, ${flicker + 0.16})`);
      tvGlow.addColorStop(0.55, `rgba(56, 189, 248, ${flicker * 0.65})`);
      tvGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = tvGlow;
      ctx.beginPath();
      ctx.moveTo(hasTv85 ? 206 : 232, 118);
      ctx.lineTo(hasTv85 ? 330 : 304, 118);
      ctx.lineTo(hasTv85 ? 404 : 368, 255);
      ctx.lineTo(hasTv85 ? 132 : 168, 255);
      ctx.closePath();
      ctx.fill();
    }

    // 3b. Warm golden museum spotlight cone spilling from Vitrina de Medallas Legales onto Salon floor
    {
      const medalCount = opts.legalMedalsUnlocked ?? 0;
      const pulse = 0.2 + Math.sin(engine.tick * 0.08) * 0.04;
      const vGlow = ctx.createRadialGradient(404, 108, 6, 404, 148, 86);
      vGlow.addColorStop(0, `rgba(253, 224, 71, ${pulse + (medalCount > 0 ? 0.16 : 0.04)})`);
      vGlow.addColorStop(0.55, `rgba(245, 158, 11, ${pulse * 0.55})`);
      vGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = vGlow;
      ctx.beginPath();
      ctx.moveTo(358, 104);
      ctx.lineTo(450, 104);
      ctx.lineTo(476, 186);
      ctx.lineTo(332, 186);
      ctx.closePath();
      ctx.fill();
    }

    // 4. Walls (warm plaster interior, brick exterior, wood garden fence, pier rails & town buildings)
    ctx.save();
    ctx.lineCap = 'square';
    for (const w of engine.walls) {
      // Swim bay buoy ropes are drawn as floating buoys in drawTownGround
      const isBuoyLine =
        (w.y1 === 60 && w.y2 === 60 && w.x1 >= 2005) ||
        (w.x1 === 2735 && w.x2 === 2735 && w.y2 <= 315);
      if (isBuoyLine) continue;

      const isPierRail = w.x1 >= 2740 && w.y1 >= 685 && w.y2 <= 775;
      const isTownWall = !isPierRail && (w.y1 >= 960 && w.y2 >= 960 || (w.x1 === 2740 && w.x2 === 2740));
      const isFence = !isTownWall && !isPierRail && w.thickness <= 10 && w.x1 >= 880 && w.x2 >= 880;
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = w.thickness + 6;
      ctx.beginPath();
      ctx.moveTo(w.x1 + 3, w.y1 + 5);
      ctx.lineTo(w.x2 + 3, w.y2 + 5);
      ctx.stroke();

      ctx.strokeStyle = isPierRail ? '#451A03' : isTownWall ? '#1E293B' : isFence ? '#4A311D' : '#3E362E';
      ctx.lineWidth = w.thickness;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1 + 2);
      ctx.lineTo(w.x2, w.y2 + 2);
      ctx.stroke();

      ctx.strokeStyle = isPierRail ? '#92400E' : isTownWall ? '#64748B' : isFence ? '#785133' : '#D6CFC2';
      ctx.lineWidth = Math.max(4, w.thickness - 3);
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1 - 2);
      ctx.lineTo(w.x2, w.y2 - 2);
      ctx.stroke();
    }
    ctx.restore();

    // 4b. Locked Estudio Secreto Door (x=595..715, y=370)
    this.drawStudyDoor(ctx, engine);

    // 5. Interactive Halo Markers
    const nearest = engine.getNearestPrompt(ownedBusinesses, {
      ...opts,
      ownedHomeUpgrades,
    });
    const tSec = engine.tick / 60;
    if (!engine.player.inBoat) {
      for (const it of engine.interactables) {
        if (it.id === 'garden_pool' && !ownedHomeUpgrades.includes('garden_pool')) continue;
        if (
          (it.id === 'island_palmera_dock' || it.id === 'island_palmera_chiringuito') &&
          engine.playerOnIsland !== 'palmera'
        ) {
          continue;
        }
        if (
          (it.id === 'island_coral_dock' || it.id === 'island_coral_chiringuito') &&
          engine.playerOnIsland !== 'coral'
        ) {
          continue;
        }
        if ((it.id === 'island_elena' || it.id === 'island_lucas') && !engine.playerOnIsland) {
          continue;
        }
        const islandElenaX = engine.playerOnIsland === 'coral' ? 4135 : 3590;
        const islandElenaY = engine.playerOnIsland === 'coral' ? 845 : 315;
        const islandLucasX = engine.playerOnIsland === 'coral' ? 4285 : 3765;
        const islandLucasY = engine.playerOnIsland === 'coral' ? 875 : 335;
        const ix =
          it.id === 'partner'
            ? engine.partner.x
            : it.id === 'son'
            ? engine.son.x
            : it.id === 'soccer'
            ? engine.soccerBall.x
            : it.id === 'beach_elena'
            ? engine.beachElena.x
            : it.id === 'beach_lucas'
            ? engine.beachLucas.x
            : it.id === 'beach_paddles'
            ? engine.beachBall.x
            : it.id === 'island_elena'
            ? islandElenaX
            : it.id === 'island_lucas'
            ? islandLucasX
            : it.x;
        const iy =
          it.id === 'partner'
            ? engine.partner.y
            : it.id === 'son'
            ? engine.son.y
            : it.id === 'soccer'
            ? engine.soccerBall.y
            : it.id === 'beach_elena'
            ? engine.beachElena.y
            : it.id === 'beach_lucas'
            ? engine.beachLucas.y
            : it.id === 'beach_paddles'
            ? engine.beachBall.y
            : it.id === 'island_elena'
            ? islandElenaY
            : it.id === 'island_lucas'
            ? islandLucasY
            : it.y;
        const isNear = nearest?.id === it.id;
        const pulse = 1 + Math.sin(tSec * 4) * 0.12;
        ctx.save();
        ctx.strokeStyle = isNear ? '#FBBF24' : 'rgba(251, 191, 36, 0.42)';
        ctx.lineWidth = isNear ? 2.2 : 1.4;
        ctx.beginPath();
        ctx.arc(
          ix,
          iy + 2,
          (it.id === 'study_pc' ||
          it.id.startsWith('biz_') ||
          it.id === 'town_bank' ||
          it.id === 'town_hall' ||
          it.id.startsWith('shop_') ||
          it.id === 'town_casino' ||
          it.id === 'hotel_resort' ||
          it.id === 'marina_dock'
            ? 19
            : 14) * pulse,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }
    }

    // 6. Y-Sorted Characters: Player, Elena, Lucas, Beach Family & Town Pedestrians
    type ActorItem =
      | { kind: 'player'; y: number }
      | { kind: 'partner'; y: number }
      | { kind: 'son'; y: number }
      | { kind: 'beach_elena'; y: number }
      | { kind: 'beach_lucas'; y: number }
      | { kind: 'ped'; y: number; ped: TownPedestrian };

    const showBeachFamily = isTown && !engine.familyOnBoat && !engine.playerOnIsland;
    const showIslandFamily = isTown && Boolean(engine.playerOnIsland);
    const actors: ActorItem[] = (
      [
        { kind: 'player' as const, y: engine.player.y },
        { kind: 'partner' as const, y: engine.partner.y },
        { kind: 'son' as const, y: engine.son.y },
        ...(showBeachFamily
          ? [
              { kind: 'beach_elena' as const, y: engine.beachElena.y },
              { kind: 'beach_lucas' as const, y: engine.beachLucas.y },
            ]
          : []),
        ...(showIslandFamily
          ? [
              {
                kind: 'beach_elena' as const,
                y: engine.playerOnIsland === 'coral' ? 845 : 315,
              },
              {
                kind: 'beach_lucas' as const,
                y: engine.playerOnIsland === 'coral' ? 875 : 335,
              },
            ]
          : []),
        ...engine.townPedestrians.map((ped) => ({ kind: 'ped' as const, y: ped.y, ped })),
      ] as ActorItem[]
    ).sort((a, b) => a.y - b.y);

    for (const a of actors) {
      if (a.kind === 'player') {
        if (!engine.player.inBoat) {
          this.drawCivilianPlayer(ctx, engine, equippedOutfit);
        }
      } else if (a.kind === 'partner') {
        this.drawPartner(ctx, engine, tSec);
      } else if (a.kind === 'son') {
        this.drawSon(ctx, engine, tSec);
      } else if (a.kind === 'beach_elena') {
        this.drawBeachPartner(ctx, engine, tSec);
      } else if (a.kind === 'beach_lucas') {
        this.drawBeachSon(ctx, engine, tSec);
      } else {
        this.drawTownPedestrian(ctx, a.ped);
      }
    }

    // Floating shop register income popups (+$4.500 / +$8.500 / +$12.500)
    if (isTown && engine.recentSales.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      for (const sale of engine.recentSales) {
        const progress = 1 - Math.min(1, sale.timer / 2.6);
        const alpha = sale.timer < 0.5 ? sale.timer / 0.5 : 1;
        const floatY = sale.y - progress * 34;
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.fillStyle = 'rgba(6, 78, 59, 0.92)';
        ctx.beginPath();
        ctx.roundRect(sale.x - 42, floatY - 15, 84, 21, 6);
        ctx.fill();
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#A7F3D0';
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillText(`+$${sale.amount.toLocaleString('es-ES')}`, sale.x, floatY);
      }
      ctx.restore();
    }

    // Floating warm firefly motes
    ctx.save();
    for (let i = 0; i < 20; i++) {
      const px = (i * 173 + tSec * 7) % engine.width;
      const py = (i * 109 + Math.sin(tSec + i) * 14) % 680;
      ctx.fillStyle = px > 880 ? 'rgba(253, 224, 71, 0.25)' : 'rgba(254, 243, 199, 0.14)';
      ctx.beginPath();
      ctx.arc(px, py, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }

  private drawTownGround(
    ctx: CanvasRenderingContext2D,
    ownedBusinesses: string[],
    worldW: number,
    tSec: number,
    opts: {
      hotelShareOwned?: boolean;
      equippedBoat?: BoatId | null;
      businessShares?: Partial<BusinessShares>;
      propertyStates?: Partial<PropertyStates>;
      townConcessionOwned?: boolean;
      townDeedOwned?: boolean;
    } = {}
  ) {
    const isAbsolute = Boolean(opts.townDeedOwned);
    ctx.save();

    // Neighborhood lawn surrounding town block & park
    ctx.fillStyle = '#253928';
    ctx.fillRect(0, 660, Math.min(worldW, 2740), 560);

    // Parque del Barrio (x=1185..1980, y=60..660) east of Family Garden
    if (worldW > 1300) {
      ctx.fillStyle = this.patterns.garden || '#2E6735';
      ctx.fillRect(1185, 60, 795, 600);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1185, 60, 795, 600);

      // Paved gravel park promenade loop (raised slightly so Inmobiliaria Costa sits cleanly at x=1235..1455, y=465..650)
      ctx.fillStyle = '#78716C';
      ctx.beginPath();
      ctx.roundRect(1310, 102, 525, 348, 42);
      ctx.fill();
      ctx.fillStyle = this.patterns.garden || '#2E6735';
      ctx.beginPath();
      ctx.roundRect(1365, 154, 415, 244, 28);
      ctx.fill();
      // Connecting walk from north sidewalk
      ctx.fillStyle = '#78716C';
      ctx.fillRect(1542, 450, 64, 210);

      ctx.fillStyle = 'rgba(254, 249, 231, 0.56)';
      ctx.font = '700 12px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('PARQUE DEL BARRIO', 1205, 84);

      // Inmobiliaria Costa (x=1235..1455, y=465..650, facing Calle Mayor sidewalk)
      const rx = 1235;
      const ry = 465;
      const rw = 220;
      const rh = 185;
      const propStates = opts.propertyStates || {};
      const propIds: RealEstateId[] = [
        'prop_beach_apt',
        'prop_center_duplex',
        'prop_garden_chalet',
        'prop_luxury_villa',
      ];
      const rentedCount = propIds.filter((id) => propStates[id] === 'renting').length;

      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(rx + 6, ry + 8, rw, rh);
      const rGlow = ctx.createRadialGradient(rx + rw * 0.5, ry + rh + 4, 8, rx + rw * 0.5, ry + rh + 8, 90);
      rGlow.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
      rGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rGlow;
      ctx.beginPath();
      ctx.arc(rx + rw * 0.5, ry + rh + 6, 90, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(rx, ry, rw, rh);
      // Warm architectural roof panels & window blueprints
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(rx + 18, ry + 20, rw - 36, 78);
      for (let i = 0; i < 4; i++) {
        const st = propStates[propIds[i]] || 'available';
        ctx.fillStyle = st === 'renting' ? '#10B981' : st === 'sold' ? '#F59E0B' : '#38BDF8';
        ctx.beginPath();
        ctx.roundRect(rx + 28 + i * 44, ry + 34, 34, 48, 4);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(rx + 36 + i * 44, ry + 56, 18, 18);
      }
      // Header sign
      ctx.fillStyle = '#020617';
      ctx.fillRect(rx + 14, ry + 110, rw - 28, 28);
      ctx.strokeStyle = isAbsolute ? '#FACC15' : '#38BDF8';
      ctx.lineWidth = isAbsolute ? 2 : 1.6;
      ctx.strokeRect(rx + 14, ry + 110, rw - 28, 28);
      ctx.fillStyle = isAbsolute ? '#FEF08A' : '#E0F2FE';
      ctx.font = '700 13px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('INMOBILIARIA COSTA', rx + rw * 0.5, ry + 128);

      ctx.fillStyle = isAbsolute ? '#CA8A04' : rentedCount > 0 ? '#15803D' : '#0284C7';
      ctx.beginPath();
      ctx.roundRect(rx + 16, ry + 146, rw - 32, 24, 5);
      ctx.fill();
      ctx.fillStyle = isAbsolute ? '#09090B' : '#FFFFFF';
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.fillText(
        isAbsolute
          ? '★ 100% DE TU PROPIEDAD ★'
          : rentedCount > 0
            ? `${rentedCount}/4 PISOS EN ALQUILER`
            : 'PISOS, CHALETS Y VILLAS',
        rx + rw * 0.5,
        ry + 162
      );
      // Entrance step facing south sidewalk (y=650)
      ctx.fillStyle = isAbsolute ? '#FACC15' : '#38BDF8';
      ctx.fillRect(rx + rw * 0.5 - 20, ry + rh - 4, 40, 10);

      // Ayuntamiento / Registro de la Propiedad (x=1665..1925, y=455..650, facing Calle Mayor)
      const thx = 1665;
      const thy = 455;
      const thw = 260;
      const thh = 195;
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(thx + 7, thy + 9, thw, thh);
      const thGlow = ctx.createRadialGradient(
        thx + thw * 0.5,
        thy + thh + 4,
        10,
        thx + thw * 0.5,
        thy + thh + 8,
        105
      );
      thGlow.addColorStop(0, isAbsolute ? 'rgba(250, 204, 21, 0.42)' : 'rgba(251, 191, 36, 0.28)');
      thGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = thGlow;
      ctx.beginPath();
      ctx.arc(thx + thw * 0.5, thy + thh + 6, 105, 0, Math.PI * 2);
      ctx.fill();

      // Classical marble civic hall body
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(thx, thy, thw, thh);
      ctx.strokeStyle = isAbsolute ? '#FACC15' : '#94A3B8';
      ctx.lineWidth = isAbsolute ? 2.5 : 1.5;
      ctx.strokeRect(thx, thy, thw, thh);

      // Terracotta / slate civic roof & gilded dome clock
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(thx + 12, thy + 12, thw - 24, 86);
      ctx.fillStyle = '#334155';
      ctx.fillRect(thx + 24, thy + 20, thw - 48, 70);
      // Central golden civic clock / seal
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(thx + thw * 0.5, thy + 55, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(thx + thw * 0.5, thy + 55, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(thx + thw * 0.5, thy + 55);
      ctx.lineTo(thx + thw * 0.5, thy + 44);
      ctx.moveTo(thx + thw * 0.5, thy + 55);
      ctx.lineTo(thx + thw * 0.5 + 8, thy + 58);
      ctx.stroke();

      // 6 classical marble pillars along south facade
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(thx + 30 + i * 40, thy + thh - 6, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Header sign
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(thx + 12, thy + 106, thw - 24, 30);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(thx + 12, thy + 106, thw - 24, 30);
      ctx.fillStyle = '#FEF08A';
      ctx.font = '700 13px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('AYUNTAMIENTO · REGISTRO', thx + thw * 0.5, thy + 125);

      ctx.fillStyle = isAbsolute ? '#CA8A04' : '#1E3A8A';
      ctx.beginPath();
      ctx.roundRect(thx + 18, thy + 144, thw - 36, 26, 5);
      ctx.fill();
      ctx.fillStyle = isAbsolute ? '#09090B' : '#FEF08A';
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.fillText(
        isAbsolute ? '★ PROPIETARIO ABSOLUTO · 100% ★' : 'ESCRITURA TOTAL DEL PUEBLO',
        thx + thw * 0.5,
        thy + 161
      );
      // Red carpet steps facing Calle Mayor sidewalk (y=650)
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(thx + thw * 0.5 - 24, thy + thh - 4, 48, 12);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(thx + thw * 0.5 - 24, thy + thh - 4, 4, 12);
      ctx.fillRect(thx + thw * 0.5 + 20, thy + thh - 4, 4, 12);
    }

    // Coastline, Playa Familiar, Puerto Deportivo & Paradise Islands (x=1980..worldW)
    if (worldW > 2100) {
      // Deep Eastern Harbor & Northern Swim Bay ocean gradient
      const deepSeaGrad = ctx.createLinearGradient(2005, 0, worldW, 1000);
      deepSeaGrad.addColorStop(0, '#0284C7');
      deepSeaGrad.addColorStop(0.55, '#0369A1');
      deepSeaGrad.addColorStop(1, '#0C4A6E');
      ctx.fillStyle = deepSeaGrad;
      ctx.fillRect(2005, 0, 735, 315);
      ctx.fillRect(2740, 0, worldW - 2740, 1220);

      // Subtle animated ocean wave crests
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
      ctx.lineWidth = 1.6;
      for (let wy = 40; wy < 1180; wy += 52) {
        const startX = wy < 300 ? 2030 : 2770;
        for (let wx = startX; wx < worldW - 60; wx += 140) {
          const sway = Math.sin(tSec * 1.8 + wx * 0.02 + wy * 0.03) * 7;
          ctx.beginPath();
          ctx.moveTo(wx, wy + sway);
          ctx.quadraticCurveTo(wx + 24, wy - 5 + sway, wx + 48, wy + sway);
          ctx.stroke();
        }
      }

      // Colorful tropical fish schools & breaching dolphins in clear Playa Familiar & island waters
      this.drawMarineLife(ctx, tSec);

      // Swim bay floating buoy rope (y=60, x=2005..2735 and x=2735, y=60..310)
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(2005, 60);
      ctx.lineTo(2735, 60);
      ctx.lineTo(2735, 310);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let bx = 2040; bx <= 2720; bx += 68) {
        ctx.fillStyle = bx % 136 === 0 ? '#EF4444' : '#FACC15';
        ctx.beginPath();
        ctx.arc(bx, 60 + Math.sin(tSec * 2.5 + bx * 0.05) * 1.5, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let by = 95; by <= 290; by += 55) {
        ctx.fillStyle = by % 110 === 0 ? '#EF4444' : '#FACC15';
        ctx.beginPath();
        ctx.arc(2735, by + Math.cos(tSec * 2.5 + by * 0.05) * 1.5, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Golden sand Playa Familiar (x=2005..2740, y=310..660)
      const sandGrad = ctx.createLinearGradient(2005, 310, 2005, 660);
      sandGrad.addColorStop(0, '#FCD34D');
      sandGrad.addColorStop(0.25, '#FDE68A');
      sandGrad.addColorStop(1, '#F59E0B');
      ctx.fillStyle = sandGrad;
      ctx.fillRect(2005, 310, 735, 350);

      // Gentle shoreline surf foam lapping against sand
      const foamOffset = Math.sin(tSec * 2.1) * 6;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.beginPath();
      ctx.moveTo(2005, 314);
      for (let sx = 2005; sx <= 2740; sx += 35) {
        ctx.lineTo(sx, 310 + foamOffset + Math.sin(sx * 0.04 + tSec * 2.6) * 4);
      }
      ctx.lineTo(2740, 298);
      ctx.lineTo(2005, 298);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(120, 53, 15, 0.7)';
      ctx.font = '700 13px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('PLAYA FAMILIAR · BAHÍA COSTA DORADA', 2026, 344);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.75)';
      ctx.fillText('ZONA DE BAÑO (CAMINA AL AGUA PARA NADAR)', 2026, 92);

      // East harbor concrete seawall cap
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(2732, 310, 14, 910);

      // Wooden Marina Pier (x=2740..3130) + Stone & Teak Muelle de Cruceros (x=3130..3340, y=685..775)
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(2744, 693, 602, 88);
      ctx.fillStyle = '#78350F';
      ctx.fillRect(2740, 685, 390, 90);
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.4;
      for (let px = 2748; px < 3126; px += 14) {
        ctx.beginPath();
        ctx.moveTo(px, 687);
        ctx.lineTo(px, 773);
        ctx.stroke();
      }
      // Muelle de Cruceros terminal deck (x=3130..3340, y=685..775)
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(3130, 685, 210, 90);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(3130, 685, 210, 8);
      ctx.fillRect(3130, 767, 210, 8);
      // Red welcome carpet down the center of Muelle de Cruceros
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(3138, 720, 192, 20);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(3138, 720, 192, 20);
      // Cruise Terminal canopy badge
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.beginPath();
      ctx.roundRect(3146, 695, 176, 20, 4);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.font = '700 10.5px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ MUELLE DE CRUCEROS ★', 3234, 709);

      // Pier mooring bollards (iron on marina, golden on cruise terminal)
      for (const mx of [2815, 2920, 3035, 3115]) {
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(mx, 691, 4.5, 0, Math.PI * 2);
        ctx.arc(mx, 769, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const mx of [3165, 3235, 3310]) {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(mx, 691, 5, 0, Math.PI * 2);
        ctx.arc(mx, 769, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FEF3C7';
      ctx.font = '700 12px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PUERTO DEPORTIVO · MUELLE', 2935, 735);

      // Decorative moored yachts/sailboats & jet-ski rental buoy dock on marina pier
      this.drawDecorativeHarborBoat(ctx, 2842, 815, '#F8FAFC', '#0284C7', 74);
      this.drawDecorativeHarborBoat(ctx, 3028, 817, '#F1F5F9', '#DC2626', 86);
      // Rental jet-skis moored at north pier slip (west of player's boat mooring)
      this.drawRentalJetskiMoored(ctx, 2810, 650, '#F59E0B');
      this.drawRentalJetskiMoored(ctx, 2852, 650, '#06B6D4');

      // Paradise Islands east of Puerto Deportivo (Isla Palmera & Isla Coral)
      if (worldW > 3600) {
        this.drawParadiseIslands(ctx, tSec, Boolean(opts.townConcessionOwned), isAbsolute);
      }
    }

    const landW = Math.min(worldW - 40, 2715);
    // North Sidewalk (along front of house, garden, park & playa)
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(20, 660, landW, 75);
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1;
    for (let x = 20; x < 20 + landW; x += 44) {
      ctx.strokeRect(x, 660, 44, 75);
    }

    // Paved Street (Calle Mayor -> Paseo Marítimo ending at Marina Seawall x=2740)
    const roadW = Math.min(worldW, 2740);
    ctx.fillStyle = '#272B30';
    ctx.fillRect(0, 735, roadW, 165);
    // Curbs
    ctx.fillStyle = '#64748B';
    ctx.fillRect(0, 735, roadW, 5);
    ctx.fillRect(0, 895, roadW, 5);
    // Dashed Center Lane Markings
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 3;
    ctx.setLineDash([28, 22]);
    ctx.beginPath();
    ctx.moveTo(0, 817);
    ctx.lineTo(roadW - 20, 817);
    ctx.stroke();
    ctx.setLineDash([]);

    // Zebra Crosswalks
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    for (const cx of [215, 990, 1430, 1705, 1956, 2238]) {
      if (cx + 48 < roadW) {
        for (let sy = 746; sy < 888; sy += 22) {
          ctx.fillRect(cx, sy, 48, 12);
        }
      }
    }

    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.font = '700 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CALLE MAYOR · BARRIO COMERCIAL', 610, 795);
    ctx.fillText('CALLE MAYOR · ZONA COMERCIAL Y OCIO', 1560, 795);
    if (worldW > 2200) {
      ctx.fillText('PASEO MARÍTIMO · COSTA DORADA', 2380, 795);
    }

    // South Commercial Sidewalk
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(20, 900, landW, 65);
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1;
    for (let x = 20; x < 20 + landW; x += 44) {
      ctx.strokeRect(x, 900, 44, 65);
    }

    // 3 Businesses for Sale / Owned with 3D building cast shadows & warm facade lights
    for (const b of TOWN_BUSINESSES) {
      const owned = ownedBusinesses.includes(b.id);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(b.x + 8, b.y + 10, b.w, b.h);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.fillRect(b.x + 4, b.y + 5, b.w, b.h);

      const porchGlow = ctx.createRadialGradient(
        b.x + b.w * 0.5,
        b.y - 4,
        6,
        b.x + b.w * 0.5,
        b.y - 8,
        85
      );
      porchGlow.addColorStop(0, owned ? 'rgba(74, 222, 128, 0.22)' : 'rgba(253, 224, 71, 0.22)');
      porchGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = porchGlow;
      ctx.beginPath();
      ctx.arc(b.x + b.w * 0.5, b.y - 6, 85, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = b.id === 'biz_cafe' ? '#451A03' : b.id === 'biz_taller' ? '#1E293B' : '#0C4A6E';
      ctx.fillRect(b.x, b.y, b.w, b.h);

      if (b.id === 'biz_cafe') {
        for (let i = 0; i < 11; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#D97706' : '#FEF3C7';
          ctx.fillRect(b.x + i * 20, b.y - 14, 20, 14);
        }
        ctx.fillStyle = '#78350F';
        ctx.fillRect(b.x + 28, b.y + 42, b.w - 56, 26);
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(b.x + 65, b.y + 125, 18, 0, Math.PI * 2);
        ctx.arc(b.x + 155, b.y + 125, 18, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.id === 'biz_taller') {
        ctx.fillStyle = '#334155';
        ctx.fillRect(b.x + 24, b.y - 10, b.w - 48, 12);
        ctx.fillStyle = '#475569';
        ctx.fillRect(b.x + 48, b.y + 52, 124, 88);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(b.x + 66, b.y + 68, 88, 46);
      } else {
        ctx.fillStyle = '#0369A1';
        ctx.fillRect(b.x + 26, b.y - 10, b.w - 52, 12);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(b.x + 36, b.y + 46, b.w - 72, 92);
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(b.x + 75, b.y + 92, 14, 0, Math.PI * 2);
        ctx.arc(b.x + 110, b.y + 88, 18, 0, Math.PI * 2);
        ctx.arc(b.x + 145, b.y + 92, 14, 0, Math.PI * 2);
        ctx.fill();
      }

      const bizOwned = isAbsolute || owned;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(b.x + 16, b.y + 12, b.w - 32, 26);
      ctx.strokeStyle = isAbsolute ? '#FACC15' : bizOwned ? '#22C55E' : '#F59E0B';
      ctx.lineWidth = isAbsolute ? 2 : 1.6;
      ctx.strokeRect(b.x + 16, b.y + 12, b.w - 32, 26);
      ctx.fillStyle = isAbsolute ? '#FEF08A' : '#F8FAFC';
      ctx.font = '700 12px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.name.toUpperCase(), b.x + b.w * 0.5, b.y + 29);

      ctx.fillStyle = isAbsolute ? '#CA8A04' : bizOwned ? '#15803D' : '#B45309';
      ctx.beginPath();
      ctx.roundRect(b.x + 20, b.y + b.h - 40, b.w - 40, 24, 5);
      ctx.fill();
      ctx.fillStyle = isAbsolute ? '#09090B' : '#FFFFFF';
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.fillText(
        isAbsolute
          ? '★ 100% DE TU PROPIEDAD ★'
          : bizOwned
            ? 'TU NEGOCIO · ABIERTO'
            : `EN VENTA · $${b.price.toLocaleString('es-ES')}`,
        b.x + b.w * 0.5,
        b.y + b.h - 24
      );

      const doorCx = b.x + b.w * 0.5;
      ctx.fillStyle = isAbsolute ? '#EAB308' : bizOwned ? '#059669' : '#475569';
      ctx.fillRect(doorCx - 20, b.y - 6, 40, 10);
      ctx.fillStyle = bizOwned ? '#ECFDF5' : '#CBD5E1';
      ctx.fillRect(doorCx - 16, b.y - 2, 32, 6);
    }

    // Banco del Pueblo (x=915..1135, y=965..1160)
    const bx = 915;
    const by = 965;
    const bw = 220;
    const bh = 195;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(bx + 8, by + 10, bw, bh);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillRect(bx + 4, by + 5, bw, bh);
    const bankGlow = ctx.createRadialGradient(bx + bw * 0.5, by - 4, 8, bx + bw * 0.5, by - 8, 92);
    bankGlow.addColorStop(0, 'rgba(125, 211, 252, 0.24)');
    bankGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bankGlow;
    ctx.beginPath();
    ctx.arc(bx + bw * 0.5, by - 6, 92, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(bx + 30, by - 14, bw - 60, 14);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(bx + 48 + i * 41, by - 6, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(bx + 18, by + 16, bw - 36, 30);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(bx + 18, by + 16, bw - 36, 30);
    ctx.fillStyle = '#BAE6FD';
    ctx.font = '700 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BANCO DEL PUEBLO', bx + bw * 0.5, by + 35);

    ctx.fillStyle = '#334155';
    ctx.fillRect(bx + 36, by + 64, bw - 72, 68);
    ctx.fillStyle = isAbsolute ? '#CA8A04' : '#10B981';
    ctx.beginPath();
    ctx.roundRect(bx + 22, by + bh - 40, bw - 44, 24, 5);
    ctx.fill();
    ctx.fillStyle = isAbsolute ? '#09090B' : '#052E16';
    ctx.font = '700 11px "Barlow Condensed", sans-serif';
    ctx.fillText(
      isAbsolute
        ? '★ PROPIETARIO ABSOLUTO ★'
        : opts.townConcessionOwned
          ? 'DUEÑO DE COSTA DORADA'
          : 'BANCO Y CONCESIÓN',
      bx + bw * 0.5,
      by + bh - 24
    );

    // 3 New Stores: Boutique Elegante (1190), Muebles & Hogar (1465), Casino del Pueblo (1740)
    if (worldW > 1300) {
      // 1) Boutique Elegante (x=1190..1410)
      const qx = 1190;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(qx + 6, by + 8, bw, bh);
      const qGlow = ctx.createRadialGradient(qx + bw * 0.5, by - 4, 8, qx + bw * 0.5, by - 8, 90);
      qGlow.addColorStop(0, 'rgba(244, 114, 182, 0.28)');
      qGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = qGlow;
      ctx.beginPath();
      ctx.arc(qx + bw * 0.5, by - 6, 90, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3B0764';
      ctx.fillRect(qx, by, bw, bh);
      for (let i = 0; i < 11; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#DB2777' : '#FDF2F8';
        ctx.fillRect(qx + i * 20, by - 14, 20, 14);
      }
      // Fashion showcase mannequins & display racks
      ctx.fillStyle = '#581C87';
      ctx.fillRect(qx + 24, by + 56, bw - 48, 84);
      for (const [mx, col] of [
        [qx + 62, '#1E3A8A'],
        [qx + 110, '#18181B'],
        [qx + 158, '#047857'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(mx, by + 94, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#F9A8D4';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(qx + 16, by + 12, bw - 32, 28);
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(qx + 16, by + 12, bw - 32, 28);
      ctx.fillStyle = '#FCE7F3';
      ctx.font = '700 13px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BOUTIQUE ELEGANTE', qx + bw * 0.5, by + 30);
      ctx.fillStyle = '#BE185D';
      ctx.beginPath();
      ctx.roundRect(qx + 26, by + bh - 40, bw - 52, 24, 5);
      ctx.fill();
      ctx.fillStyle = '#FFF1F2';
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.fillText('ROPA Y TRAJES · ABIERTO', qx + bw * 0.5, by + bh - 24);

      // 2) Muebles & Hogar (x=1465..1685)
      const fx = 1465;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(fx + 6, by + 8, bw, bh);
      const fGlow = ctx.createRadialGradient(fx + bw * 0.5, by - 4, 8, fx + bw * 0.5, by - 8, 90);
      fGlow.addColorStop(0, 'rgba(251, 191, 36, 0.28)');
      fGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fGlow;
      ctx.beginPath();
      ctx.arc(fx + bw * 0.5, by - 6, 90, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#422006';
      ctx.fillRect(fx, by, bw, bh);
      ctx.fillStyle = '#78350F';
      ctx.fillRect(fx + 18, by - 12, bw - 36, 12);
      // Showroom floor with miniature furniture displays
      ctx.fillStyle = '#713F12';
      ctx.fillRect(fx + 24, by + 56, bw - 48, 84);
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(fx + 38, by + 74, 54, 24); // showroom sofa
      ctx.fillStyle = '#0EA5E9';
      ctx.fillRect(fx + 114, by + 72, 64, 34); // showroom pool tile preview
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(fx + 16, by + 12, bw - 32, 28);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(fx + 16, by + 12, bw - 32, 28);
      ctx.fillStyle = '#FEF3C7';
      ctx.font = '700 13px "Barlow Condensed", sans-serif';
      ctx.fillText('MUEBLES & HOGAR', fx + bw * 0.5, by + 30);
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.roundRect(fx + 26, by + bh - 40, bw - 52, 24, 5);
      ctx.fill();
      ctx.fillStyle = '#1C1917';
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.fillText('MEJORAS PARA CASA · ABIERTO', fx + bw * 0.5, by + bh - 24);

      // 3) Casino del Pueblo (x=1740..1960)
      const cx = 1740;
      const casinoShare = opts.businessShares?.casino || 0;
      const neonPulse = 0.25 + Math.sin(tSec * 4.5) * 0.1;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(cx + 6, by + 8, bw, bh);
      const cGlow = ctx.createRadialGradient(cx + bw * 0.5, by - 4, 8, cx + bw * 0.5, by - 8, 98);
      cGlow.addColorStop(
        0,
        casinoShare > 0 ? `rgba(52, 211, 153, ${neonPulse + 0.16})` : `rgba(250, 204, 21, ${neonPulse + 0.14})`
      );
      cGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cGlow;
      ctx.beginPath();
      ctx.arc(cx + bw * 0.5, by - 6, 98, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#18181B';
      ctx.fillRect(cx, by, bw, bh);
      // Red carpet entrance awning
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(cx + 55, by - 14, bw - 110, 14);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(cx + 88, by - 14, 44, 14);
      // Roulette / Felt table motif on roof showroom
      ctx.fillStyle = '#064E3B';
      ctx.fillRect(cx + 26, by + 56, bw - 52, 84);
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(cx + 76, by + 98, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(cx + 76, by + 98, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText('777', cx + 150, by + 104);

      ctx.fillStyle = '#09090B';
      ctx.fillRect(cx + 16, by + 12, bw - 32, 28);
      ctx.strokeStyle = isAbsolute ? '#FACC15' : casinoShare > 0 ? '#22C55E' : '#FACC15';
      ctx.lineWidth = isAbsolute ? 2.2 : 1.8;
      ctx.strokeRect(cx + 16, by + 12, bw - 32, 28);
      ctx.fillStyle = '#FEF08A';
      ctx.font = '700 13px "Barlow Condensed", sans-serif';
      ctx.fillText('CASINO DEL PUEBLO', cx + bw * 0.5, by + 30);
      ctx.fillStyle = isAbsolute ? '#CA8A04' : casinoShare > 0 ? '#15803D' : '#CA8A04';
      ctx.beginPath();
      ctx.roundRect(cx + 18, by + bh - 40, bw - 36, 24, 5);
      ctx.fill();
      ctx.fillStyle = isAbsolute ? '#09090B' : casinoShare > 0 ? '#FFFFFF' : '#09090B';
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.fillText(
        isAbsolute
          ? '★ 100% DE TU PROPIEDAD ★'
          : casinoShare > 0
            ? `TU CASINO (SOCIO ${casinoShare}%)`
            : 'JUGAR · INVERTIR COMO SOCIO',
        cx + bw * 0.5,
        by + bh - 24
      );
    }

    // 4) Coastal Strip Buildings: Supermercado El Faro (2015), Hotel Costa Dorada (2290), Náutica Puerto Azul (2555)
    if (worldW > 2100) {
      // a) Supermercado El Faro (x=2015..2235)
      const sx = 2015;
      const superShare = opts.businessShares?.supermarket || 0;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(sx + 6, by + 8, bw, bh);
      const sGlow = ctx.createRadialGradient(sx + bw * 0.5, by - 4, 8, sx + bw * 0.5, by - 8, 90);
      sGlow.addColorStop(0, 'rgba(52, 211, 153, 0.28)');
      sGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sGlow;
      ctx.beginPath();
      ctx.arc(sx + bw * 0.5, by - 6, 90, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#064E3B';
      ctx.fillRect(sx, by, bw, bh);
      for (let i = 0; i < 11; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#10B981' : '#ECFDF5';
        ctx.fillRect(sx + i * 20, by - 14, 20, 14);
      }
      ctx.fillStyle = '#065F46';
      ctx.fillRect(sx + 22, by + 56, bw - 44, 84);
      // Fresh fruit & grocery crates preview
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(sx + 38, by + 74, 34, 24);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(sx + 88, by + 74, 34, 24);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(sx + 138, by + 74, 42, 24);

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(sx + 16, by + 12, bw - 32, 28);
      ctx.strokeStyle = isAbsolute ? '#FACC15' : superShare > 0 ? '#22C55E' : '#34D399';
      ctx.lineWidth = isAbsolute ? 2 : 1.6;
      ctx.strokeRect(sx + 16, by + 12, bw - 32, 28);
      ctx.fillStyle = isAbsolute ? '#FEF08A' : '#D1FAE5';
      ctx.font = '700 13px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SUPERMERCADO EL FARO', sx + bw * 0.5, by + 30);
      ctx.fillStyle = isAbsolute ? '#CA8A04' : superShare > 0 ? '#15803D' : '#059669';
      ctx.beginPath();
      ctx.roundRect(sx + 18, by + bh - 40, bw - 36, 24, 5);
      ctx.fill();
      ctx.fillStyle = isAbsolute ? '#09090B' : '#ECFDF5';
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.fillText(
        isAbsolute
          ? '★ 100% DE TU PROPIEDAD ★'
          : superShare > 0
            ? `SOCIO ${superShare}% · VENTAS ACTIVAS`
            : 'HELADOS, PICNIC E INVERSIÓN',
        sx + bw * 0.5,
        by + bh - 24
      );

      // b) Hotel & Resort Costa Dorada (x=2290..2510)
      const hx = HOTEL_SHARE_SPEC.x;
      const hotelShare = isAbsolute ? 100 : (opts.businessShares?.hotel ?? (opts.hotelShareOwned ? 25 : 0));
      const hotelOwned = hotelShare > 0;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(hx + 6, by + 8, bw, bh);
      const hGlow = ctx.createRadialGradient(hx + bw * 0.5, by - 4, 8, hx + bw * 0.5, by - 8, 96);
      hGlow.addColorStop(0, isAbsolute ? 'rgba(250, 204, 21, 0.36)' : hotelOwned ? 'rgba(56, 189, 248, 0.34)' : 'rgba(251, 191, 36, 0.28)');
      hGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hGlow;
      ctx.beginPath();
      ctx.arc(hx + bw * 0.5, by - 6, 96, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(hx, by, bw, bh);
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(hx + 46, by - 14, bw - 92, 14);
      // Rooftop pool & lounge deck motif
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(hx + 18, by + 54, bw - 36, 90);
      ctx.fillStyle = '#0EA5E9';
      ctx.fillRect(hx + 40, by + 68, bw - 80, 56);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(hx + 52, by + 82, 42, 4);
      ctx.fillRect(hx + 108, by + 102, 46, 4);

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(hx + 14, by + 12, bw - 28, 28);
      ctx.strokeStyle = isAbsolute ? '#FACC15' : hotelOwned ? '#22C55E' : '#38BDF8';
      ctx.lineWidth = isAbsolute ? 2 : 1.6;
      ctx.strokeRect(hx + 14, by + 12, bw - 28, 28);
      ctx.fillStyle = isAbsolute ? '#FEF08A' : '#E0F2FE';
      ctx.font = '700 12.5px "Barlow Condensed", sans-serif';
      ctx.fillText('HOTEL & RESORT COSTA DORADA', hx + bw * 0.5, by + 30);
      ctx.fillStyle = isAbsolute ? '#CA8A04' : hotelOwned ? '#15803D' : '#0369A1';
      ctx.beginPath();
      ctx.roundRect(hx + 18, by + bh - 40, bw - 36, 24, 5);
      ctx.fill();
      ctx.fillStyle = isAbsolute ? '#09090B' : '#FFFFFF';
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.fillText(
        isAbsolute
          ? '★ 100% DE TU PROPIEDAD ★'
          : hotelOwned
            ? `TU HOTEL (SOCIO ${hotelShare}%)`
            : 'SUITES LUJO / INVERTIR',
        hx + bw * 0.5,
        by + bh - 24
      );

      // c) Tienda Náutica Puerto Azul (x=2555..2730, w=175)
      const nx = 2555;
      const nw = 175;
      const marinaShare = isAbsolute ? 100 : (opts.businessShares?.marina || 0);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(nx + 6, by + 8, nw, bh);
      ctx.fillStyle = '#0C4A6E';
      ctx.fillRect(nx, by, nw, bh);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#0284C7' : '#F8FAFC';
        ctx.fillRect(nx + 7 + i * 20, by - 13, 20, 13);
      }
      // Showboat miniature inside rooftop glass display
      ctx.fillStyle = '#075985';
      ctx.fillRect(nx + 18, by + 56, nw - 36, 84);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(nx + 42, by + 98);
      ctx.lineTo(nx + 120, by + 84);
      ctx.lineTo(nx + 138, by + 98);
      ctx.lineTo(nx + 120, by + 112);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(nx + 62, by + 91, 44, 14);

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(nx + 12, by + 12, nw - 24, 28);
      ctx.strokeStyle = isAbsolute ? '#FACC15' : marinaShare > 0 ? '#22C55E' : '#38BDF8';
      ctx.lineWidth = isAbsolute ? 2 : 1.6;
      ctx.strokeRect(nx + 12, by + 12, nw - 24, 28);
      ctx.fillStyle = isAbsolute ? '#FEF08A' : '#BAE6FD';
      ctx.font = '700 12px "Barlow Condensed", sans-serif';
      ctx.fillText('NÁUTICA PUERTO AZUL', nx + nw * 0.5, by + 30);
      ctx.fillStyle = isAbsolute ? '#CA8A04' : marinaShare > 0 ? '#15803D' : '#0284C7';
      ctx.beginPath();
      ctx.roundRect(nx + 12, by + bh - 40, nw - 24, 24, 5);
      ctx.fill();
      ctx.fillStyle = isAbsolute ? '#09090B' : '#FFFFFF';
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.fillText(
        isAbsolute
          ? '★ 100% DE TU PROPIEDAD ★'
          : marinaShare > 0
            ? `PUERTO (SOCIO ${marinaShare}%)`
            : 'BARCOS, MOTOS E INVERSIÓN',
        nx + nw * 0.5,
        by + bh - 24
      );
    }

    ctx.restore();
  }

  private drawDecorativeHarborBoat(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    hullColor: string,
    trimColor: string,
    len: number
  ) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(2, 4, len * 0.5, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hullColor;
    ctx.beginPath();
    ctx.moveTo(-len * 0.45, -13);
    ctx.lineTo(len * 0.25, -13);
    ctx.quadraticCurveTo(len * 0.52, 0, len * 0.25, 13);
    ctx.lineTo(-len * 0.45, 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = trimColor;
    ctx.beginPath();
    ctx.roundRect(-len * 0.26, -8, len * 0.44, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(len * 0.06, -6, 9, 12);
    ctx.restore();
  }

  private drawRentalJetskiMoored(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    color: string
  ) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(2, 3, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(8, -5.5);
    ctx.quadraticCurveTo(16, 0, 8, 5.5);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }

  private drawBeachSunbathers(ctx: CanvasRenderingContext2D, engine: HomeLifeEngine, tSec: number) {
    if (engine.beachSunbathers.length === 0) return;
    ctx.save();
    for (let i = 0; i < engine.beachSunbathers.length; i++) {
      const sb = engine.beachSunbathers[i];
      ctx.save();
      ctx.translate(sb.x, sb.y);
      // Beach towel
      ctx.fillStyle = sb.towelColorA;
      ctx.beginPath();
      ctx.roundRect(-20, -11, 40, 22, 3);
      ctx.fill();
      ctx.fillStyle = sb.towelColorB;
      ctx.fillRect(-13, -11, 7, 22);
      ctx.fillRect(6, -11, 7, 22);

      // Sunbathing tourist torso & legs lying on towel
      ctx.fillStyle = '#DDA882';
      ctx.fillRect(-14, -4, 12, 3.2);
      ctx.fillRect(-14, 1, 12, 3.2);
      ctx.fillStyle = sb.swimsuitColor;
      ctx.beginPath();
      ctx.roundRect(-3, -5, 13, 10, 3);
      ctx.fill();

      // Relaxed breathing / waving arm motion
      const armWave = Math.sin(tSec * 1.4 + i * 1.7) * 2;
      ctx.strokeStyle = '#DDA882';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(4, -5);
      ctx.lineTo(10, -8 + armWave * 0.4);
      ctx.stroke();

      // Head & sunglasses
      ctx.fillStyle = '#DDA882';
      ctx.beginPath();
      ctx.arc(13, 0, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sb.hairColor;
      ctx.beginPath();
      ctx.arc(14.5, 0, 4.8, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(11, -2.5, 2, 5);

      if (sb.hasDrink) {
        // Cold drink cup beside towel
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(-18, 15, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-18, 12, 1.5, 4);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawBeachSwimmers(ctx: CanvasRenderingContext2D, engine: HomeLifeEngine, tSec: number) {
    if (engine.beachSwimmers.length === 0) return;
    ctx.save();
    for (let i = 0; i < engine.beachSwimmers.length; i++) {
      const sw = engine.beachSwimmers[i];
      const cosA = Math.cos(sw.angle);
      const sinA = Math.sin(sw.angle);
      const stroke = Math.sin(tSec * 5.2 + i * 1.9) * 5;

      ctx.save();
      ctx.translate(sw.x, sw.y);

      // Water rings
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12 + Math.sin(tSec * 3.5 + i) * 1.8, 7.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (sw.hasFloat) {
        // Bright swim ring
        ctx.strokeStyle = i % 2 === 0 ? '#F472B6' : '#FACC15';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Crawl shoulders & arms
        ctx.fillStyle = sw.swimsuitColor;
        ctx.beginPath();
        ctx.ellipse(-cosA * 3, -sinA * 3, 6.8, 4.2, sw.angle, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#DDA882';
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -3.5);
        ctx.lineTo(cosA * 8 + stroke * 0.35, -5.5 + sinA * 6);
        ctx.moveTo(0, 3.5);
        ctx.lineTo(cosA * 8 - stroke * 0.35, 5.5 + sinA * 6);
        ctx.stroke();
      }

      // Swimmer head
      ctx.fillStyle = '#DDA882';
      ctx.beginPath();
      ctx.arc(cosA * 2.5, sinA * 2.5 - 2.5, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sw.hairColor;
      ctx.beginPath();
      ctx.arc(cosA * 2.5, sinA * 2.5 - 3.8, 4.6, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawHarborCruisers(ctx: CanvasRenderingContext2D, engine: HomeLifeEngine, tSec: number) {
    if (engine.harborCruisers.length === 0) return;
    ctx.save();
    for (let i = 0; i < engine.harborCruisers.length; i++) {
      const hc = engine.harborCruisers[i];
      ctx.save();
      ctx.translate(hc.x, hc.y);
      ctx.rotate(hc.angle);

      // Wake trails
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 2;
      const wOff = ((tSec * 40 + i * 11) % 24) + 6;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-16 - wOff, -8 - wOff * 0.25);
      ctx.moveTo(-16, 0);
      ctx.lineTo(-16 - wOff, 8 + wOff * 0.25);
      ctx.stroke();

      if (hc.kind === 'jetski') {
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(2, 3, 17, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hc.hullColor;
        ctx.beginPath();
        ctx.moveTo(-15, -6);
        ctx.lineTo(10, -6.5);
        ctx.quadraticCurveTo(19, 0, 10, 6.5);
        ctx.lineTo(-15, 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = hc.riderColor;
        ctx.beginPath();
        ctx.arc(-2, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#DDA882';
        ctx.beginPath();
        ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(2, 4, 28, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hc.hullColor;
        ctx.beginPath();
        ctx.moveTo(-24, -10);
        ctx.lineTo(14, -10);
        ctx.quadraticCurveTo(30, 0, 14, 10);
        ctx.lineTo(-24, 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = hc.riderColor;
        ctx.beginPath();
        ctx.roundRect(-14, -6, 24, 12, 3);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(6, -5, 5, 10);
      }
      if (hc.kind === 'tour_boat') {
        // Double canopy + happy tourist passengers on excursion catamaran
        ctx.fillStyle = hc.routeMode === 'dolphin_excursion' ? '#B45309' : '#0F766E';
        ctx.beginPath();
        ctx.roundRect(-18, -8, 28, 16, 4);
        ctx.fill();
        if (hc.routeMode === 'dolphin_excursion') {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(-10, -3, 2.5, 0, Math.PI * 2);
        ctx.arc(-2, 3, 2.5, 0, Math.PI * 2);
        ctx.arc(4, -2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        if (hc.cameraFlashTimer && hc.cameraFlashTimer > 0) {
          // Tourist camera flash sparkle taking photos of dolphins!
          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.beginPath();
          ctx.arc(10, -6, 6.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawDolphinReserve(ctx: CanvasRenderingContext2D, engine: HomeLifeEngine, tSec: number) {
    const cx = DOLPHIN_RESERVE.x;
    const cy = DOLPHIN_RESERVE.y;
    const r = DOLPHIN_RESERVE.radius;

    ctx.save();

    // 1. Luminous crystal-turquoise dolphin sanctuary lagoon + visible underwater coral reefs
    const lagGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, r + 28);
    lagGrad.addColorStop(0, engine.divingWithDolphins ? 'rgba(45, 212, 191, 0.62)' : 'rgba(34, 211, 238, 0.48)');
    lagGrad.addColorStop(0.62, 'rgba(56, 189, 248, 0.28)');
    lagGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = lagGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 28, 0, Math.PI * 2);
    ctx.fill();

    // 1b. Colorful underwater coral reefs visible through crystal-clear sanctuary water
    const coralReefs = [
      { x: cx - 72, y: cy - 52, r: 22, c1: '#F472B6', c2: '#EC4899', c3: '#FDE047' },
      { x: cx + 68, y: cy - 48, r: 24, c1: '#FB923C', c2: '#F97316', c3: '#38BDF8' },
      { x: cx - 82, y: cy + 42, r: 25, c1: '#A855F7', c2: '#C084FC', c3: '#F472B6' },
      { x: cx + 76, y: cy + 48, r: 23, c1: '#F43F5E', c2: '#FB7185', c3: '#FACC15' },
      { x: cx - 10, y: cy + 78, r: 20, c1: '#2DD4BF', c2: '#14B8A6', c3: '#FB923C' },
      { x: cx + 12, y: cy - 78, r: 19, c1: '#FACC15', c2: '#F59E0B', c3: '#EC4899' },
    ];
    for (let c = 0; c < coralReefs.length; c++) {
      const cr = coralReefs[c];
      // Sandy reef bed halo beneath coral
      ctx.fillStyle = 'rgba(253, 230, 138, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cr.x, cr.y, cr.r + 9, cr.r * 0.78 + 6, c * 0.4, 0, Math.PI * 2);
      ctx.fill();
      // Main brain coral & branching polyps
      ctx.fillStyle = cr.c1;
      ctx.globalAlpha = 0.58;
      ctx.beginPath();
      ctx.arc(cr.x - 5, cr.y - 2, cr.r * 0.55, 0, Math.PI * 2);
      ctx.arc(cr.x + 7, cr.y + 4, cr.r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cr.c2;
      ctx.beginPath();
      ctx.arc(cr.x + 4, cr.y - 7, cr.r * 0.4, 0, Math.PI * 2);
      ctx.arc(cr.x - 8, cr.y + 7, cr.r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cr.c3;
      for (let p = 0; p < 4; p++) {
        const pa = (p / 4) * Math.PI * 2 + c;
        ctx.beginPath();
        ctx.arc(cr.x + Math.cos(pa) * (cr.r * 0.45), cr.y + Math.sin(pa) * (cr.r * 0.35), 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 1c. 3 Graceful Sea Turtles (Tortugas Marinas) gliding over the coral reefs!
    const turtles = [
      { ox: -36, oy: 18, rx: 58, ry: 42, speed: 0.26, phase: 0.5 },
      { ox: 42, oy: -24, rx: 52, ry: 38, speed: -0.22, phase: 2.7 },
      { ox: 4, oy: 36, rx: 64, ry: 30, speed: 0.24, phase: 4.3 },
    ];
    for (let t = 0; t < turtles.length; t++) {
      const tu = turtles[t];
      const th = tSec * tu.speed + tu.phase;
      const tx = cx + tu.ox + Math.cos(th) * tu.rx;
      const ty = cy + tu.oy + Math.sin(th) * tu.ry;
      const ta = Math.atan2(Math.cos(th) * tu.ry * tu.speed, -Math.sin(th) * tu.rx * tu.speed);
      const flap = Math.sin(tSec * 4.2 + t * 2) * 0.38;

      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(ta);
      // Underwater shadow
      ctx.fillStyle = 'rgba(8, 47, 73, 0.32)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 12, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Animated swimming front & rear flippers
      ctx.fillStyle = '#4ADE80';
      ctx.save();
      ctx.rotate(flap);
      ctx.beginPath();
      ctx.ellipse(3, -9, 6.5, 2.8, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.rotate(-flap);
      ctx.beginPath();
      ctx.ellipse(3, 9, 6.5, 2.8, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(-9, -5.5, 4.2, 2.1, 0.5, 0, Math.PI * 2);
      ctx.ellipse(-9, 5.5, 4.2, 2.1, -0.5, 0, Math.PI * 2);
      ctx.fill();
      // Head
      ctx.fillStyle = '#86EFAC';
      ctx.beginPath();
      ctx.ellipse(11.5, 0, 4.2, 2.9, 0, 0, Math.PI * 2);
      ctx.fill();
      // Patterned emerald-olive carapace shell
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, 4.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Shimmering golden buoy rope ring + 14 floating golden buoys
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const buoyCount = 14;
    for (let i = 0; i < buoyCount; i++) {
      const a = (i / buoyCount) * Math.PI * 2 + Math.sin(tSec * 0.4) * 0.015;
      const bx = cx + Math.cos(a) * r;
      const by = cy + Math.sin(a) * r + Math.sin(tSec * 2.8 + i) * 2;
      // Water ripple around buoy
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.42)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(bx, by + 2, 10 + Math.sin(tSec * 3.2 + i) * 2, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Golden buoy body
      ctx.fillStyle = '#CA8A04';
      ctx.beginPath();
      ctx.arc(bx, by, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(bx - 1, by - 1, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(bx - 2, by - 2.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 6 Sanctuary Dolphins swimming and leaping high out of the water with realistic splashes!
    const pod = [
      { ox: -22, oy: -10, rx: 68, ry: 44, speed: 0.62, phase: 0.2, freq: 0.85 },
      { ox: 18, oy: 12, rx: 74, ry: 48, speed: -0.56, phase: 1.8, freq: 0.78 },
      { ox: 0, oy: -18, rx: 52, ry: 34, speed: 0.7, phase: 3.1, freq: 0.92 },
      { ox: -28, oy: 24, rx: 56, ry: 38, speed: -0.64, phase: 4.4, freq: 0.88 },
      { ox: 34, oy: -16, rx: 48, ry: 36, speed: 0.58, phase: 5.2, freq: 0.81 },
      { ox: 8, oy: 28, rx: 60, ry: 32, speed: -0.68, phase: 2.6, freq: 0.95 },
    ];
    const extraEnergy = engine.inDolphinReserve ? 1.25 : 1.0;

    for (let i = 0; i < pod.length; i++) {
      const p = pod[i];
      const th = tSec * p.speed + p.phase;
      const dx = cx + p.ox + Math.cos(th) * p.rx;
      const dy = cy + p.oy + Math.sin(th) * p.ry;
      const angle = Math.atan2(Math.cos(th) * p.ry * p.speed, -Math.sin(th) * p.rx * p.speed);
      const jumpCycle = (tSec * p.freq * extraEnergy + i * 0.73) % 1;
      const isLeaping = jumpCycle < 0.58;
      const jumpArc = isLeaping ? Math.sin((jumpCycle / 0.58) * Math.PI) : 0;
      const liftY = jumpArc * 22;
      const scale = 0.92 + jumpArc * 0.42;
      const tailSwish = Math.sin(tSec * 9 + i * 1.9) * 3.4;

      ctx.save();
      ctx.translate(dx, dy);

      // Realistic launch & splashdown water crown rings + flying white droplets
      if (isLeaping && (jumpCycle < 0.16 || jumpCycle > 0.42)) {
        const burst = jumpCycle < 0.16 ? jumpCycle / 0.16 : (jumpCycle - 0.42) / 0.16;
        const splashAlpha = Math.max(0, 1 - burst);
        ctx.strokeStyle = `rgba(255, 255, 255, ${(splashAlpha * 0.92).toFixed(2)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 2, 12 + burst * 22, 7 + burst * 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(224, 242, 254, ${(splashAlpha * 0.9).toFixed(2)})`;
        for (let k = 0; k < 7; k++) {
          const ka = (k / 7) * Math.PI * 2 + i;
          const kr = 8 + burst * 18;
          ctx.beginPath();
          ctx.arc(Math.cos(ka) * kr, Math.sin(ka) * kr * 0.55 - burst * 8, 2.2 * splashAlpha + 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.48)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 2, 15 + jumpArc * 8, 8 + jumpArc * 4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Underwater shadow stays on water surface while dolphin leaps above!
      ctx.fillStyle = `rgba(8, 47, 73, ${(0.34 - jumpArc * 0.12).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(0, 4, 15, 5.5, angle, 0, Math.PI * 2);
      ctx.fill();

      // Translate upward for the mid-air leap!
      ctx.translate(0, -liftY);
      ctx.rotate(angle);
      ctx.scale(scale, scale);

      const dGrad = ctx.createLinearGradient(-15, -6, 15, 6);
      dGrad.addColorStop(0, '#334155');
      dGrad.addColorStop(0.5, '#94A3B8');
      dGrad.addColorStop(1, '#F1F5F9');
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.quadraticCurveTo(8, -7, -6, -4.8);
      ctx.lineTo(-17, tailSwish * 0.35);
      ctx.lineTo(-6, 4.8);
      ctx.quadraticCurveTo(8, 7, 16, 0);
      ctx.closePath();
      ctx.fill();

      // Pectoral fins & tail flukes
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(2, -4);
      ctx.lineTo(-4, -10.5);
      ctx.lineTo(-4, -3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(2, 4);
      ctx.lineTo(-4, 10.5);
      ctx.lineTo(-4, 3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-15, tailSwish * 0.3);
      ctx.lineTo(-22, -6 + tailSwish);
      ctx.lineTo(-18.5, tailSwish * 0.4);
      ctx.lineTo(-22, 6 + tailSwish);
      ctx.closePath();
      ctx.fill();

      // Glossy sunlit dorsal highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.ellipse(5, -1.8, 5, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3b. Tourist Snorkelers / Divers + Elena & Lucas when diving with the dolphins!
    const drawSnorkelDiver = (
      dx: number,
      dy: number,
      ang: number,
      suitColor: string,
      maskColor: string,
      hairColor: string,
      seed: number,
      label?: string,
      labelColor?: string
    ) => {
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const kick = Math.sin(tSec * 7.2 + seed) * 3.2;

      ctx.save();
      ctx.translate(dx, dy);

      // Rising shimmer air bubbles floating up from snorkel!
      for (let b = 0; b < 4; b++) {
        const bp = (tSec * 0.9 + seed * 0.37 + b * 0.25) % 1;
        const bx = cosA * 5 + Math.sin(tSec * 5 + b + seed) * 4;
        const by = -6 - bp * 22;
        ctx.strokeStyle = `rgba(224, 242, 254, ${(0.85 * (1 - bp)).toFixed(2)})`;
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.35 * (1 - bp)).toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(bx, by, 1.5 + bp * 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Subtle water surface ring
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.58)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14 + Math.sin(tSec * 4 + seed) * 2, 9.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.rotate(ang);
      // Swim fins kicking behind diver
      ctx.fillStyle = maskColor;
      ctx.beginPath();
      ctx.ellipse(-12, -3 + kick * 0.4, 5, 2.2, 0.15, 0, Math.PI * 2);
      ctx.ellipse(-12, 3 - kick * 0.4, 5, 2.2, -0.15, 0, Math.PI * 2);
      ctx.fill();
      // Diver wetsuit / swimsuit torso
      ctx.fillStyle = suitColor;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 8.2, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // Swimming arms
      ctx.strokeStyle = '#E5B28E';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(1, -4);
      ctx.lineTo(7 + kick * 0.5, -6.5);
      ctx.moveTo(1, 4);
      ctx.lineTo(7 - kick * 0.5, 6.5);
      ctx.stroke();
      // Head, hair, scuba diving goggles & snorkel tube!
      ctx.fillStyle = '#E5B28E';
      ctx.beginPath();
      ctx.arc(5, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.arc(3.5, 0, 5.2, Math.PI * 0.5, Math.PI * 1.5);
      ctx.fill();
      // Diving mask goggles
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = maskColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(7, -3.8, 3.6, 7.6, 1.5);
      ctx.fill();
      ctx.stroke();
      // Snorkel breathing tube curving upward
      ctx.strokeStyle = maskColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(7, -4.5);
      ctx.lineTo(2, -9.5);
      ctx.stroke();
      ctx.restore();

      if (label) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(-35, -28, 70, 14, 4);
        ctx.fill();
        ctx.fillStyle = labelColor || '#FEF08A';
        ctx.font = '700 9.5px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, -18);
      }
      ctx.restore();
    };

    for (let i = 0; i < engine.dolphinDivers.length; i++) {
      const dv = engine.dolphinDivers[i];
      drawSnorkelDiver(dv.x, dv.y, dv.angle, dv.suitColor, dv.maskColor, dv.hairColor, i * 1.9);
    }

    if (engine.divingWithDolphins) {
      drawSnorkelDiver(
        engine.diveElena.x,
        engine.diveElena.y,
        engine.diveElena.angle,
        '#F43F5E',
        '#FACC15',
        '#451A03',
        7.4,
        'ELENA · BUCEO',
        '#FDA4AF'
      );
      drawSnorkelDiver(
        engine.diveLucas.x,
        engine.diveLucas.y,
        engine.diveLucas.angle,
        '#F97316',
        '#38BDF8',
        '#3E2723',
        11.2,
        'LUCAS · BUCEO',
        '#FEF08A'
      );
    }

    // 4. Floating Golden Signage Banner for Reserva de Delfines
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(cx - 122, cy - r - 38, 244, 32, 8);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.font = '700 12.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ RESERVA DE DELFINES · AVISTAMIENTO ★', cx, cy - r - 23);
    ctx.fillStyle = '#7DD3FC';
    ctx.font = '700 10px "Barlow Condensed", sans-serif';
    ctx.fillText(
      engine.divingWithDolphins
        ? '¡BUCEANDO CON DELFINES, TORTUGAS Y CORALES!'
        : engine.inDolphinReserve
          ? '¡BIENVENIDOS EN FAMILIA · PULSA «BUCEAR CON DELFINES»!'
          : 'BOYAS DORADAS · NAVEGA HASTA AQUÍ CON TU BARCO',
      cx,
      cy - r - 11
    );

    ctx.restore();
  }

  private drawCruiseShip(ctx: CanvasRenderingContext2D, engine: HomeLifeEngine, tSec: number) {
    const cs = engine.cruiseShip;
    ctx.save();

    // Red-carpet boarding gangway bridging Cruise Ship to Muelle de Cruceros when docked
    if (cs.gangwayOpen) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(3218, 766, 34, 36);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(3223, 766, 24, 36);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(3220, 766);
      ctx.lineTo(3220, 802);
      ctx.moveTo(3250, 766);
      ctx.lineTo(3250, 802);
      ctx.stroke();
    }

    ctx.translate(cs.x, cs.y);
    ctx.rotate(cs.angle);

    // Foam wake when arriving or departing
    if (cs.phase === 'arriving' || cs.phase === 'departing') {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const wOff = ((tSec * 45 + i * 22) % 62) + 12;
        ctx.beginPath();
        ctx.moveTo(-98, 0);
        ctx.lineTo(-98 - wOff, -20 - wOff * 0.35);
        ctx.moveTo(-98, 0);
        ctx.lineTo(-98 - wOff, 20 + wOff * 0.35);
        ctx.stroke();
      }
    }

    // Deep water shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(3, 6, 106, 36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Giant Luxury Cruise Hull (white upper hull, navy blue lower trim)
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(-98, -28);
    ctx.lineTo(62, -30);
    ctx.quadraticCurveTo(112, 0, 62, 30);
    ctx.lineTo(-98, 28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(-94, -24);
    ctx.lineTo(58, -26);
    ctx.quadraticCurveTo(104, 0, 58, 26);
    ctx.lineTo(-94, 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Gold luxury hull stripe
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-88, -21);
    ctx.lineTo(58, -21);
    ctx.moveTo(-88, 21);
    ctx.lineTo(58, 21);
    ctx.stroke();

    // Multi-tier Lido Sun Deck & Turquoise Cruise Pool
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(-78, -18, 132, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.roundRect(-48, -10, 32, 20, 4);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Upper panoramic bridge & glass deck
    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.roundRect(26, -15, 34, 30, 6);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(46, -12, 10, 24);

    // Twin iconic Navy & Gold Smokestacks
    for (const fx of [-8, 10]) {
      ctx.fillStyle = '#1E3A8A';
      ctx.beginPath();
      ctx.roundRect(fx - 6, -8, 12, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(fx - 5, -3, 10, 6);
    }

    // Colorful tourists waving on deck!
    const deckTourists = [
      { x: -66, y: -11, c: '#F43F5E' },
      { x: -58, y: 11, c: '#FACC15' },
      { x: -24, y: -13, c: '#10B981' },
      { x: -16, y: 13, c: '#EC4899' },
      { x: 18, y: -13, c: '#38BDF8' },
      { x: 16, y: 13, c: '#FB923C' },
    ];
    for (const dt of deckTourists) {
      ctx.fillStyle = dt.c;
      ctx.beginPath();
      ctx.arc(dt.x, dt.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Crisp floating label above Cruise Ship (unrotated so always readable)
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(cs.x - 86, cs.y + 36, 172, 20, 5);
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.font = '700 10.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      cs.phase === 'docked'
        ? 'CRUCERO COSTA DORADA · DESEMBARCANDO'
        : 'CRUCERO TURÍSTICO COSTA DORADA',
      cs.x,
      cs.y + 50
    );
    ctx.restore();
  }

  private drawMarineLife(ctx: CanvasRenderingContext2D, tSec: number) {
    ctx.save();

    // 1. 16 Abundant Schools of Colorful Tropical Fish along Playa Familiar shoreline, Marina, Islands & Dolphin Reserve
    const schools = [
      // Entire Playa Familiar shallow shoreline & bay (x=2030..2715, y=95..295)
      { cx: 2085, cy: 255, rx: 48, ry: 22, speed: 0.64, colors: ['#FACC15', '#FB923C', '#FDE047'], count: 8 },
      { cx: 2180, cy: 190, rx: 75, ry: 34, speed: 0.55, colors: ['#FACC15', '#FB923C', '#FDE047'], count: 8 },
      { cx: 2295, cy: 268, rx: 64, ry: 20, speed: -0.62, colors: ['#F472B6', '#FACC15', '#38BDF8'], count: 9 },
      { cx: 2425, cy: 258, rx: 72, ry: 22, speed: 0.58, colors: ['#4ADE80', '#22D3EE', '#FDE047'], count: 8 },
      { cx: 2515, cy: 160, rx: 90, ry: 38, speed: -0.48, colors: ['#22D3EE', '#38BDF8', '#A5F3FC'], count: 9 },
      { cx: 2635, cy: 262, rx: 56, ry: 20, speed: 0.66, colors: ['#FB923C', '#F43F5E', '#FACC15'], count: 8 },
      { cx: 2350, cy: 112, rx: 85, ry: 26, speed: 0.52, colors: ['#A855F7', '#F472B6', '#38BDF8'], count: 7 },
      // Harbor & open channel reefs
      { cx: 2945, cy: 520, rx: 78, ry: 42, speed: -0.54, colors: ['#FACC15', '#22D3EE', '#34D399'], count: 8 },
      { cx: 3180, cy: 485, rx: 72, ry: 48, speed: 0.5, colors: ['#FB923C', '#FDE047', '#F472B6'], count: 7 },
      // Around Isla Palmera (N, S, E, W reefs)
      { cx: 3435, cy: 295, rx: 52, ry: 78, speed: 0.62, colors: ['#FB923C', '#F472B6', '#FACC15'], count: 9 },
      { cx: 3685, cy: 112, rx: 95, ry: 26, speed: 0.57, colors: ['#22D3EE', '#FACC15', '#4ADE80'], count: 8 },
      { cx: 3915, cy: 270, rx: 58, ry: 72, speed: -0.52, colors: ['#4ADE80', '#22D3EE', '#FDE047'], count: 9 },
      // Around Isla Coral (N, S, E, W reefs)
      { cx: 3980, cy: 960, rx: 85, ry: 48, speed: 0.58, colors: ['#F472B6', '#FACC15', '#FB7185'], count: 9 },
      { cx: 4240, cy: 615, rx: 92, ry: 34, speed: -0.55, colors: ['#38BDF8', '#FACC15', '#34D399'], count: 8 },
      { cx: 4465, cy: 845, rx: 46, ry: 82, speed: -0.6, colors: ['#22D3EE', '#FACC15', '#FB923C'], count: 9 },
      // Inside & around Reserva de Delfines
      { cx: 3615, cy: 945, rx: 98, ry: 68, speed: 0.64, colors: ['#FDE047', '#38BDF8', '#F472B6'], count: 9 },
    ];

    for (let s = 0; s < schools.length; s++) {
      const sc = schools[s];
      const baseTheta = tSec * sc.speed + s * 1.4;
      const sx = sc.cx + Math.cos(baseTheta) * sc.rx;
      const sy = sc.cy + Math.sin(baseTheta) * sc.ry;
      const heading = Math.atan2(
        Math.cos(baseTheta) * sc.ry * sc.speed,
        -Math.sin(baseTheta) * sc.rx * sc.speed
      );

      for (let f = 0; f < sc.count; f++) {
        const lag = f * 0.14;
        const spreadX = ((f % 3) - 1) * 10 + Math.sin(tSec * 4 + f + s) * 2.5;
        const spreadY = (Math.floor(f / 3) - 1) * 9 + Math.cos(tSec * 3.6 + f) * 2.5;
        const fx = sx + Math.cos(heading + Math.PI) * lag * 32 + spreadX;
        const fy = sy + Math.sin(heading + Math.PI) * lag * 32 + spreadY;
        const wag = Math.sin(tSec * 12 + f * 1.7) * 0.25;

        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(heading + wag * 0.25);
        // Subtle water shimmer beneath fish
        ctx.fillStyle = 'rgba(12, 74, 110, 0.28)';
        ctx.beginPath();
        ctx.ellipse(0, 2, 6, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        // Colorful tropical fish body
        ctx.fillStyle = sc.colors[f % sc.colors.length];
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.2, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Striped accent & forked tail
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-1, -2.2, 1.4, 4.4);
        ctx.fillStyle = sc.colors[(f + 1) % sc.colors.length];
        ctx.beginPath();
        ctx.moveTo(-4.5, 0);
        ctx.lineTo(-8.5, -3 + wag * 5);
        ctx.lineTo(-8.5, 3 + wag * 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. Swimming & breaching dolphins in Playa Familiar bay, Marina approaches & around both islands
    const dolphins = [
      { cx: 2330, cy: 145, rx: 145, ry: 46, speed: 0.44, phase: 0.2 },
      { cx: 2565, cy: 215, rx: 105, ry: 34, speed: -0.5, phase: 2.1 },
      { cx: 3320, cy: 315, rx: 115, ry: 85, speed: 0.42, phase: 0.9 },
      { cx: 3730, cy: 105, rx: 140, ry: 36, speed: -0.46, phase: 3.4 },
      { cx: 3660, cy: 765, rx: 125, ry: 78, speed: 0.4, phase: 1.8 },
      { cx: 4210, cy: 1058, rx: 165, ry: 42, speed: -0.45, phase: 4.5 },
    ];

    for (let i = 0; i < dolphins.length; i++) {
      const d = dolphins[i];
      const th = tSec * d.speed + d.phase;
      const dx = d.cx + Math.cos(th) * d.rx;
      const dy = d.cy + Math.sin(th) * d.ry;
      const angle = Math.atan2(Math.cos(th) * d.ry * d.speed, -Math.sin(th) * d.rx * d.speed);
      const breachCycle = (tSec * 0.72 + i * 1.15) % 1;
      const breachHeight = breachCycle < 0.48 ? Math.sin((breachCycle / 0.48) * Math.PI) : 0;
      const scale = 0.88 + breachHeight * 0.34;
      const tailSwish = Math.sin(tSec * 7.5 + i * 2) * 3;

      ctx.save();
      ctx.translate(dx, dy);

      // Expanding white water splash rings when breaching / diving
      if (breachHeight > 0.06) {
        const ringR = 14 + (1 - breachHeight) * 14;
        ctx.strokeStyle = `rgba(224, 242, 254, ${(0.72 * breachHeight).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, ringR, ringR * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.36)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 7.5, angle, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.rotate(angle);
      ctx.scale(scale, scale);

      // Underwater shadow
      ctx.fillStyle = 'rgba(8, 47, 73, 0.36)';
      ctx.beginPath();
      ctx.ellipse(-2, 4 + breachHeight * 6, 15, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sleek silvery-blue dolphin body
      const dGrad = ctx.createLinearGradient(-14, -5, 14, 5);
      dGrad.addColorStop(0, '#475569');
      dGrad.addColorStop(0.5, '#94A3B8');
      dGrad.addColorStop(1, '#E2E8F0');
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.moveTo(15, 0); // rostrum / snout
      ctx.quadraticCurveTo(8, -6.5, -6, -4.5);
      ctx.lineTo(-16, tailSwish * 0.35);
      ctx.lineTo(-6, 4.5);
      ctx.quadraticCurveTo(8, 6.5, 15, 0);
      ctx.closePath();
      ctx.fill();

      // Pectoral fins
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.moveTo(2, -4);
      ctx.lineTo(-4, -10);
      ctx.lineTo(-4, -3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(2, 4);
      ctx.lineTo(-4, 10);
      ctx.lineTo(-4, 3);
      ctx.closePath();
      ctx.fill();

      // Tail flukes
      ctx.beginPath();
      ctx.moveTo(-14, tailSwish * 0.3);
      ctx.lineTo(-21, -5.5 + tailSwish);
      ctx.lineTo(-18, tailSwish * 0.4);
      ctx.lineTo(-21, 5.5 + tailSwish);
      ctx.closePath();
      ctx.fill();

      // Prominent curved dorsal fin & sunlit highlight
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.quadraticCurveTo(-3, -2.5, -7, -0.5);
      ctx.quadraticCurveTo(-2, 1.5, 2, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(5, -1.5, 4.5, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
  }

  private drawParadiseIslands(
    ctx: CanvasRenderingContext2D,
    tSec: number,
    townConcessionOwned: boolean,
    townDeedOwned: boolean = false
  ) {
    ctx.save();

    // Town Ownership gold crest banner above coastal promenade when owned
    if (townDeedOwned || townConcessionOwned) {
      ctx.fillStyle = townDeedOwned ? 'rgba(113, 63, 18, 0.96)' : 'rgba(120, 53, 15, 0.9)';
      ctx.beginPath();
      ctx.roundRect(2205, 670, 350, 26, 7);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = townDeedOwned ? 2.2 : 1.6;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.font = '700 12.5px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        townDeedOwned
          ? '★ PROPIETARIO ABSOLUTO DE COSTA DORADA · 100% ★'
          : '★ CONCESIÓN OFICIAL: TU FAMILIA ES DUEÑA DE COSTA DORADA ★',
        2380,
        687
      );
    }

    // 1. ISLA PALMERA (Northeast Paradise Island: x=3470..3890, y=158..456)
    const pLagoon = ctx.createRadialGradient(3680, 307, 130, 3680, 307, 275);
    pLagoon.addColorStop(0, 'rgba(34, 211, 238, 0.55)');
    pLagoon.addColorStop(0.65, 'rgba(56, 189, 248, 0.25)');
    pLagoon.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = pLagoon;
    ctx.beginPath();
    ctx.ellipse(3680, 307, 275, 200, 0, 0, Math.PI * 2);
    ctx.fill();

    // Island sandy shore
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.roundRect(3470, 158, 420, 298, 92);
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Lush tropical green center
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.roundRect(3510, 194, 340, 224, 68);
    ctx.fill();
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.roundRect(3535, 214, 290, 184, 52);
    ctx.fill();

    // Wooden Pier on south shore of Isla Palmera (x=3625..3735, y=456..534)
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(3631, 460, 108, 78);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(3625, 456, 110, 78);
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 1.4;
    for (let py = 466; py < 530; py += 12) {
      ctx.beginPath();
      ctx.moveTo(3628, py);
      ctx.lineTo(3732, py);
      ctx.stroke();
    }

    // Chiringuito "Coco Loco" (x=3638, y=204, w=84, h=48)
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(3642, 209, 84, 48);
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.roundRect(3638, 204, 84, 48, 8);
    ctx.fill();
    if (townDeedOwned) {
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(3644, 210, 72, 20);
    ctx.fillStyle = '#FEF3C7';
    ctx.font = '700 10.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(townDeedOwned ? 'COCO LOCO · 100% TUYO' : 'CHIRINGUITO COCO', 3680, 245);

    ctx.fillStyle = '#FEF3C7';
    ctx.font = '700 14px "Barlow Condensed", sans-serif';
    ctx.fillText('ISLA PALMERA · MUELLE', 3680, 444);

    // Colorful beach towels & umbrellas on Isla Palmera
    for (const tw of [
      { x: 3530, y: 242, c: '#F43F5E' },
      { x: 3808, y: 248, c: '#0284C7' },
      { x: 3542, y: 382, c: '#FACC15' },
    ]) {
      ctx.fillStyle = tw.c;
      ctx.fillRect(tw.x, tw.y, 26, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(tw.x + 8, tw.y, 6, 14);
    }

    // 12 animated island tourists & families enjoying Isla Palmera
    const pTourists = [
      { x: 3585, y: 270, col: '#EC4899', hair: '#451A03' },
      { x: 3765, y: 285, col: '#0284C7', hair: '#18181B' },
      { x: 3680, y: 360, col: '#FACC15', hair: '#92400E' },
      { x: 3550, y: 345, col: '#14B8A6', hair: '#B45309' },
      { x: 3812, y: 358, col: '#F97316', hair: '#27272A' },
      { x: 3622, y: 274, col: '#A855F7', hair: '#78350F' },
      { x: 3732, y: 392, col: '#EF4444', hair: '#1E293B' },
      { x: 3560, y: 215, col: '#38BDF8', hair: '#451A03' },
      { x: 3745, y: 228, col: '#22C55E', hair: '#713F12' },
      { x: 3640, y: 404, col: '#F43F5E', hair: '#18181B' },
      { x: 3838, y: 304, col: '#F59E0B', hair: '#78350F' },
      { x: 3512, y: 302, col: '#06B6D4', hair: '#0F172A' },
    ];
    for (let i = 0; i < pTourists.length; i++) {
      const pt = pTourists[i];
      const swayX = Math.sin(tSec * 1.9 + i * 1.3) * 6;
      const swayY = Math.cos(tSec * 1.5 + i) * 3;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(pt.x + swayX, pt.y + swayY + 5, 6.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pt.col;
      ctx.beginPath();
      ctx.arc(pt.x + swayX, pt.y + swayY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DDA882';
      ctx.beginPath();
      ctx.arc(pt.x + swayX, pt.y + swayY - 5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pt.hair;
      ctx.beginPath();
      ctx.arc(pt.x + swayX, pt.y + swayY - 6.4, 4.2, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // 2. ISLA CORAL (Southeast Paradise Island: x=3992..4452, y=670..1002)
    const cLagoon = ctx.createRadialGradient(4222, 836, 150, 4222, 836, 305);
    cLagoon.addColorStop(0, 'rgba(45, 212, 191, 0.56)');
    cLagoon.addColorStop(0.68, 'rgba(34, 211, 238, 0.25)');
    cLagoon.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = cLagoon;
    ctx.beginPath();
    ctx.ellipse(4222, 836, 305, 225, 0, 0, Math.PI * 2);
    ctx.fill();

    // Island coral sand
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.roundRect(3992, 670, 460, 332, 100);
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Coral lagoon turquoise pool & tropical palms center
    ctx.fillStyle = '#34D399';
    ctx.beginPath();
    ctx.roundRect(4036, 706, 372, 260, 74);
    ctx.fill();
    ctx.fillStyle = '#06B6D4';
    ctx.beginPath();
    ctx.ellipse(4310, 845, 58, 44, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Wooden Pier on west shore of Isla Coral (x=3905..3992, y=785..875)
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(3909, 790, 86, 90);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(3905, 785, 87, 90);
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 1.4;
    for (let px = 3914; px < 3988; px += 12) {
      ctx.beginPath();
      ctx.moveTo(px, 788);
      ctx.lineTo(px, 872);
      ctx.stroke();
    }

    // Chiringuito "Coral Azul" (x=4165, y=714, w=84, h=48)
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(4169, 719, 84, 48);
    ctx.fillStyle = '#0369A1';
    ctx.beginPath();
    ctx.roundRect(4165, 714, 84, 48, 8);
    ctx.fill();
    if (townDeedOwned) {
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(4171, 720, 72, 20);
    ctx.fillStyle = '#E0F2FE';
    ctx.font = '700 10.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(townDeedOwned ? 'CORAL AZUL · 100% TUYO' : 'CHIRINGUITO CORAL', 4207, 755);

    ctx.fillStyle = '#FEF3C7';
    ctx.font = '700 14px "Barlow Condensed", sans-serif';
    ctx.fillText('ISLA CORAL · LAGUNA', 4222, 696);

    // Beach towels on Isla Coral
    for (const tw of [
      { x: 4062, y: 744, c: '#EC4899' },
      { x: 4088, y: 924, c: '#38BDF8' },
      { x: 4342, y: 912, c: '#F97316' },
    ]) {
      ctx.fillStyle = tw.c;
      ctx.fillRect(tw.x, tw.y, 26, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(tw.x + 8, tw.y, 6, 14);
    }

    // 12 animated tourists & families on Isla Coral & swimming in its turquoise lagoon
    const cTourists = [
      { x: 4105, y: 805, col: '#F97316', hair: '#451A03' },
      { x: 4235, y: 920, col: '#A855F7', hair: '#1E293B' },
      { x: 4315, y: 835, col: '#EF4444', hair: '#78350F' },
      { x: 4286, y: 858, col: '#FACC15', hair: '#27272A' },
      { x: 4070, y: 896, col: '#10B981', hair: '#B45309' },
      { x: 4356, y: 765, col: '#EC4899', hair: '#18181B' },
      { x: 4195, y: 794, col: '#0284C7', hair: '#713F12' },
      { x: 4140, y: 742, col: '#F43F5E', hair: '#451A03' },
      { x: 4295, y: 730, col: '#22C55E', hair: '#0F172A' },
      { x: 4395, y: 858, col: '#38BDF8', hair: '#78350F' },
      { x: 4158, y: 944, col: '#F59E0B', hair: '#1E293B' },
      { x: 4332, y: 948, col: '#14B8A6', hair: '#451A03' },
    ];
    for (let i = 0; i < cTourists.length; i++) {
      const ct = cTourists[i];
      const swayX = Math.cos(tSec * 2.0 + i * 1.4) * 6;
      const swayY = Math.sin(tSec * 1.7 + i) * 3;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(ct.x + swayX, ct.y + swayY + 5, 6.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ct.col;
      ctx.beginPath();
      ctx.arc(ct.x + swayX, ct.y + swayY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DDA882';
      ctx.beginPath();
      ctx.arc(ct.x + swayX, ct.y + swayY - 5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ct.hair;
      ctx.beginPath();
      ctx.arc(ct.x + swayX, ct.y + swayY - 6.4, 4.2, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawBeachZoneObjects(
    ctx: CanvasRenderingContext2D,
    engine: HomeLifeEngine,
    opts: { supermarketItems?: Record<string, number> }
  ) {
    ctx.save();
    // Striped beach towels
    const towels = [
      { x: 2124, y: 472, c1: '#F43F5E', c2: '#FFF1F2' },
      { x: 2534, y: 468, c1: '#0284C7', c2: '#E0F2FE' },
    ];
    for (const tw of towels) {
      ctx.fillStyle = tw.c1;
      ctx.fillRect(tw.x, tw.y, 44, 24);
      ctx.fillStyle = tw.c2;
      ctx.fillRect(tw.x + 8, tw.y, 8, 24);
      ctx.fillRect(tw.x + 28, tw.y, 8, 24);
    }

    // Purchased Supermarket Picnic Basket & Coolers on Playa Familiar!
    const items = opts.supermarketItems || {};
    if ((items.picnic_basket || 0) > 0) {
      // Red & white picnic blanket + woven wicker basket
      ctx.fillStyle = '#FEF2F2';
      ctx.fillRect(2182, 456, 36, 28);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(2182, 456, 18, 14);
      ctx.fillRect(2200, 470, 18, 14);
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.roundRect(2190, 461, 18, 13, 3);
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    if ((items.beach_coolers || 0) > 0) {
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.roundRect(2102, 474, 18, 14, 3);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(2102, 474, 18, 4);
    }

    // Progressive Sandcastle (beachSandcastleTier 0..3) at (2235, 505)
    const cx = 2235;
    const cy = 505;
    const tier = engine.beachSandcastleTier;
    ctx.fillStyle = 'rgba(146, 64, 14, 0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    if (tier === 0) {
      // Small sand mound + red plastic bucket waiting to be built
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(cx + 10, cy - 3, 8, 8);
    } else {
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.roundRect(cx - 17, cy - 9, 34, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(cx - 14, cy - 6, 28, 14);
      if (tier >= 2) {
        // 4 corner sand towers
        for (const [tx, ty] of [
          [cx - 17, cy - 11],
          [cx + 11, cy - 11],
          [cx - 17, cy + 4],
          [cx + 11, cy + 4],
        ]) {
          ctx.fillStyle = '#B45309';
          ctx.fillRect(tx, ty, 7, 7);
        }
      }
      if (tier >= 3) {
        // Central grand keep + fluttering red flag
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.arc(cx, cy - 2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 2);
        ctx.lineTo(cx, cy - 19);
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 19);
        ctx.lineTo(cx + 11, cy - 15);
        ctx.lineTo(cx, cy - 11);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Beach Paddleball & Rally Reaction Bubble
    const bb = engine.beachBall;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    const bShadow = Math.max(0.55, 1 - bb.z / 120);
    ctx.beginPath();
    ctx.ellipse(bb.x, bb.y + 4, 7.5 * bShadow, 3.8 * bShadow, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = bb.y - bb.z * 0.35;
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(bb.x, by, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(bb.x - 2, by - 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(bb.x, by, 7.5, 0, Math.PI * 2);
    ctx.stroke();

    if (bb.reactionTimer > 0 && bb.reactionText) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(engine.beachLucas.x - 68, engine.beachLucas.y - 62, 136, 20, 6);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.font = '700 10.5px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(bb.reactionText, engine.beachLucas.x, engine.beachLucas.y - 48);
    }

    ctx.restore();
  }

  private drawPlayerBoat(
    ctx: CanvasRenderingContext2D,
    engine: HomeLifeEngine,
    equippedBoat: BoatId | null,
    tSec: number,
    equippedOutfit: OutfitId
  ) {
    if (!equippedBoat) return;
    const b = engine.boat;
    const isYacht = equippedBoat === 'boat_yacht';
    const len = isYacht ? 88 : 64;
    const halfW = isYacht ? 19 : 14;

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);

    // Animated wake foam behind stern when cruising
    if (engine.player.inBoat && Math.abs(b.speed) > 12) {
      const wakeAlpha = Math.min(0.65, Math.abs(b.speed) / 220);
      ctx.strokeStyle = `rgba(224, 242, 254, ${wakeAlpha})`;
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        const wOff = ((b.wakePhase * 18 + i * 16) % 48) + 8;
        ctx.beginPath();
        ctx.moveTo(-len * 0.45, 0);
        ctx.lineTo(-len * 0.45 - wOff, -halfW * 0.7 - wOff * 0.35);
        ctx.moveTo(-len * 0.45, 0);
        ctx.lineTo(-len * 0.45 - wOff, halfW * 0.7 + wOff * 0.35);
        ctx.stroke();
      }
    } else {
      const bob = Math.sin(tSec * 2.2) * 1.2;
      ctx.translate(0, bob);
    }

    // Water shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 4, len * 0.5, halfW + 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hull
    ctx.fillStyle = isYacht ? '#F8FAFC' : '#DC2626';
    ctx.beginPath();
    ctx.moveTo(-len * 0.48, -halfW * 0.88);
    ctx.lineTo(len * 0.24, -halfW);
    ctx.quadraticCurveTo(len * 0.56, 0, len * 0.24, halfW);
    ctx.lineTo(-len * 0.48, halfW * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Teak or sport deck
    ctx.fillStyle = isYacht ? '#B45309' : '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(-len * 0.34, -halfW * 0.65, len * 0.56, halfW * 1.3, 6);
    ctx.fill();

    // Cabin / Windshield
    ctx.fillStyle = isYacht ? '#FEF3C7' : '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-len * 0.08, -halfW * 0.55, len * 0.28, halfW * 1.1, 4);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(len * 0.14, -halfW * 0.45, 5, halfW * 0.9);

    // Draw player + Elena & Lucas onboard when piloting/cruising together!
    if (engine.player.inBoat) {
      const jacket =
        equippedOutfit === 'suit_blue'
          ? '#2563EB'
          : equippedOutfit === 'leather_black'
            ? '#18181B'
            : equippedOutfit === 'sport_track'
              ? '#10B981'
              : '#475569';
      ctx.fillStyle = jacket;
      ctx.beginPath();
      ctx.arc(-len * 0.12, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ECC09B';
      ctx.beginPath();
      ctx.arc(-len * 0.1, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#291D16';
      ctx.beginPath();
      ctx.arc(-len * 0.13, 0, 5.2, Math.PI * 0.5, Math.PI * 1.5);
      ctx.fill();

      if (engine.familyOnBoat) {
        // Elena seated beside starboard rail
        ctx.fillStyle = '#06B6D4';
        ctx.beginPath();
        ctx.arc(-len * 0.24, -halfW * 0.34, 6.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E5B28E';
        ctx.beginPath();
        ctx.arc(-len * 0.23, -halfW * 0.34, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#451A03';
        ctx.beginPath();
        ctx.arc(-len * 0.25, -halfW * 0.34, 4.4, Math.PI * 0.5, Math.PI * 1.5);
        ctx.fill();

        // Lucas excited on port bow seat
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(-len * 0.24, halfW * 0.34, 5.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E5B28E';
        ctx.beginPath();
        ctx.arc(-len * 0.23, halfW * 0.34, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3E2723';
        ctx.beginPath();
        ctx.arc(-len * 0.25, halfW * 0.34, 3.8, Math.PI * 0.5, Math.PI * 1.5);
        ctx.fill();
      }
    }

    ctx.restore();

    // Joyful family speech bubble when visiting the Reserva de Delfines with Elena & Lucas!
    if (engine.player.inBoat && (engine.dolphinFamilyBannerTimer > 0 || engine.inDolphinReserve)) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.beginPath();
      ctx.roundRect(b.x - 118, b.y - 54, 236, 24, 7);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.font = '700 11px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Elena y Lucas: «¡Mira los delfines saltando! ¡Qué pasada!»', b.x, b.y - 38);
      ctx.restore();
    }
  }

  private drawGardenPool(ctx: CanvasRenderingContext2D, tSec: number, engine: HomeLifeEngine) {
    const px = 898;
    const py = 448;
    const pw = 166;
    const ph = 132;
    ctx.save();
    // Stone coping deck
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(px - 4, py - 2, pw + 10, ph + 10);
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.roundRect(px - 6, py - 6, pw + 12, ph + 12, 8);
    ctx.fill();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Crystal clear turquoise water basin
    const waterGrad = ctx.createLinearGradient(px, py, px + pw, py + ph);
    waterGrad.addColorStop(0, '#0284C7');
    waterGrad.addColorStop(0.5, '#22D3EE');
    waterGrad.addColorStop(1, '#0369A1');
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.roundRect(px + 2, py + 2, pw - 4, ph - 4, 5);
    ctx.fill();

    // Tiled grid lines & shimmering sun caustics
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.28)';
    ctx.lineWidth = 1;
    for (let x = px + 22; x < px + pw - 6; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, py + 3);
      ctx.lineTo(x, py + ph - 3);
      ctx.stroke();
    }
    for (let y = py + 22; y < py + ph - 6; y += 22) {
      ctx.beginPath();
      ctx.moveTo(px + 3, y);
      ctx.lineTo(px + pw - 3, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.62)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const rx = px + 28 + i * 28 + Math.sin(tSec * 2.2 + i) * 5;
      const ry = py + 26 + ((i * 25) % 82) + Math.cos(tSec * 1.8 + i) * 3;
      ctx.beginPath();
      ctx.arc(rx, ry, 7.5 + Math.sin(tSec * 2.6 + i) * 2, 0, Math.PI);
      ctx.stroke();
    }

    // Steel pool ladder
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(px + 18, py - 4);
    ctx.lineTo(px + 18, py + 20);
    ctx.moveTo(px + 30, py - 4);
    ctx.lineTo(px + 30, py + 20);
    ctx.moveTo(px + 18, py + 8);
    ctx.lineTo(px + 30, py + 8);
    ctx.stroke();

    // Colorful bobbing beach ball when family is swimming together
    if (engine.familyPoolSwim) {
      const bx = px + pw * 0.54 + Math.sin(tSec * 1.6) * 16;
      const by = py + ph * 0.5 + Math.cos(tSec * 1.3) * 12;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(bx, by + 2, 10 + Math.sin(tSec * 4) * 1.5, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.arc(bx, by, 7, 0, Math.PI * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.arc(bx, by, 7, Math.PI * 0.65, Math.PI * 1.35);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.arc(bx, by, 7, Math.PI * 1.35, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
    }

    // Expanding splash bursts when everyone jumps into the pool!
    if (engine.poolSplashTimer > 0) {
      const progress = 1 - engine.poolSplashTimer;
      const alpha = Math.max(0, engine.poolSplashTimer);
      const pts = [
        { x: engine.player.x, y: engine.player.y },
        { x: engine.partner.x, y: engine.partner.y },
        { x: engine.son.x, y: engine.son.y },
      ];
      for (const pt of pts) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.92).toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, 12 + progress * 26, 8 + progress * 17, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(224, 242, 254, ${(alpha * 0.85).toFixed(2)})`;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI * 2) / 6 + progress * 1.2;
          const r = 10 + progress * 20;
          ctx.beginPath();
          ctx.arc(pt.x + Math.cos(a) * r, pt.y + Math.sin(a) * r * 0.75, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  private drawSportsCar(ctx: CanvasRenderingContext2D) {
    const cx = 318;
    const cy = 672;
    const cw = 132;
    const ch = 52;
    ctx.save();
    // Driveway concrete pad
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(cx - 10, cy - 6, cw + 20, ch + 12, 6);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Car shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.roundRect(cx + 4, cy + 5, cw, ch, 14);
    ctx.fill();

    // Tires
    ctx.fillStyle = '#09090B';
    ctx.fillRect(cx + 16, cy - 2, 22, 6);
    ctx.fillRect(cx + cw - 38, cy - 2, 22, 6);
    ctx.fillRect(cx + 16, cy + ch - 4, 22, 6);
    ctx.fillRect(cx + cw - 38, cy + ch - 4, 22, 6);

    // Crimson sports car body
    const bodyGrad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
    bodyGrad.addColorStop(0, '#DC2626');
    bodyGrad.addColorStop(0.5, '#EF4444');
    bodyGrad.addColorStop(1, '#991B1B');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cw, ch, 15);
    ctx.fill();

    // Twin white racing stripes
    ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.fillRect(cx + 6, cy + ch * 0.5 - 5, cw - 12, 3);
    ctx.fillRect(cx + 6, cy + ch * 0.5 + 2, cw - 12, 3);

    // Tinted panoramic cabin & windshield
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(cx + 34, cy + 8, 56, ch - 16, 8);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.globalAlpha = 0.25;
    ctx.fillRect(cx + 74, cy + 10, 12, ch - 20);
    ctx.globalAlpha = 1;

    // Rear spoiler & front LED headlights
    ctx.fillStyle = '#18181B';
    ctx.fillRect(cx + 4, cy + 5, 7, ch - 10);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(cx + cw - 5, cy + 7, 4, 9);
    ctx.fillRect(cx + cw - 5, cy + ch - 16, 4, 9);
    ctx.restore();
  }

  private drawStudyDoor(ctx: CanvasRenderingContext2D, engine: HomeLifeEngine) {
    ctx.save();
    const x1 = 595;
    const x2 = 715;
    const y = 370;

    if (!engine.studyDoorOpen) {
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(x1, y + 3);
      ctx.lineTo(x2, y + 3);
      ctx.stroke();

      ctx.strokeStyle = '#5C3A21';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();

      // Padlock badge on locked door
      const mx = (x1 + x2) * 0.5;
      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      ctx.roundRect(mx - 42, y - 11, 84, 20, 5);
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#FEF3C7';
      ctx.font = '700 10px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CERRADA CON LLAVE', mx, y + 3);
    } else {
      // Swung-open wooden door leaf into Estudio
      ctx.strokeStyle = '#785032';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x1 + 26, y + 92);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSoccerBall(ctx: CanvasRenderingContext2D, engine: HomeLifeEngine) {
    const sb = engine.soccerBall;
    ctx.save();
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    const shadowScale = Math.max(0.55, 1 - sb.z / 120);
    ctx.beginPath();
    ctx.ellipse(sb.x, sb.y + 4, 8 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Elevated ball position based on bounce height z
    const by = sb.y - sb.z * 0.35;
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(sb.x, by, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(sb.x - 2.2, by - 1.5, 2.5, 0, Math.PI * 2);
    ctx.arc(sb.x + 3, by + 2, 2.2, 0, Math.PI * 2);
    ctx.fill();

    if (sb.reactionTimer > 0 && sb.reactionText) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(engine.son.x - 68, engine.son.y - 62, 136, 20, 6);
      ctx.fill();
      ctx.fillStyle = '#7DD3FC';
      ctx.font = '700 10.5px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sb.reactionText, engine.son.x, engine.son.y - 48);
    }
    ctx.restore();
  }

  private drawProp(
    ctx: CanvasRenderingContext2D,
    p: HomeProp,
    engine: HomeLifeEngine,
    ownedHomeUpgrades: string[] = [],
    legalMedalsUnlocked = 0
  ) {
    ctx.save();
    if (p.solid) {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(p.x + 8, p.y + 10, p.w, p.h);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(p.x + 4, p.y + 6, p.w, p.h);
    }

    switch (p.kind) {
      case 'rug': {
        ctx.fillStyle = '#7C2D12';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 6);
        ctx.fill();
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x + 8, p.y + 8, p.w - 16, p.h - 16);
        break;
      }
      case 'sofa': {
        if (ownedHomeUpgrades.includes('luxury_sofa')) {
          // Luxury cream-ivory & gold tufted sectional sofa
          ctx.fillStyle = '#B45309';
          ctx.beginPath();
          ctx.roundRect(p.x - 10, p.y - 2, p.w + 20, p.h + 4, 10);
          ctx.fill();
          ctx.fillStyle = '#F5EFE6';
          ctx.beginPath();
          ctx.roundRect(p.x - 6, p.y + 2, p.w + 12, p.h - 10, 8);
          ctx.fill();
          // Chaise extension on left
          ctx.fillStyle = '#E7DEC8';
          ctx.beginPath();
          ctx.roundRect(p.x - 6, p.y - 14, 42, 22, 6);
          ctx.fill();
          ctx.fillStyle = '#D6C7A9';
          ctx.fillRect(p.x, p.y + p.h - 11, p.w, 10);
          // Burgundy & gold velvet cushions
          ctx.fillStyle = '#9F1239';
          ctx.fillRect(p.x + 6, p.y + 8, 16, 15);
          ctx.fillRect(p.x + p.w - 22, p.y + 8, 16, 15);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(p.x + p.w * 0.5 - 8, p.y + 8, 16, 14);
        } else {
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, p.w, p.h, 8);
          ctx.fill();
          ctx.fillStyle = '#475569';
          ctx.beginPath();
          ctx.roundRect(p.x + 6, p.y + 4, p.w - 12, p.h - 14, 5);
          ctx.fill();
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(p.x + 8, p.y + p.h - 11, p.w - 16, 9);
          ctx.fillStyle = '#D97706';
          ctx.fillRect(p.x + 12, p.y + 10, 14, 14);
          ctx.fillRect(p.x + p.w - 26, p.y + 10, 14, 14);
        }
        break;
      }
      case 'coffee_table': {
        ctx.fillStyle = '#5C3A21';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 5);
        ctx.fill();
        ctx.strokeStyle = '#382112';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(p.x + 24, p.y + 16, 4.5, 0, Math.PI * 2);
        ctx.arc(p.x + 38, p.y + 20, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(p.x + 56, p.y + 14, 14, 5);
        break;
      }
      case 'tv_console': {
        const hasTv85 = ownedHomeUpgrades.includes('tv_85');
        ctx.fillStyle = hasTv85 ? '#292524' : '#452A18';
        ctx.fillRect(p.x - (hasTv85 ? 16 : 0), p.y, p.w + (hasTv85 ? 32 : 0), p.h);
        ctx.strokeStyle = hasTv85 ? '#F59E0B' : '#2A180D';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(p.x - (hasTv85 ? 16 : 0), p.y, p.w + (hasTv85 ? 32 : 0), p.h);
        if (hasTv85) {
          // Huge 85" OLED Cinema Display with ambient cyan wall backlight
          ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.fillRect(p.x - 14, p.y + 2, p.w + 28, 18);
          ctx.fillStyle = '#020617';
          ctx.fillRect(p.x - 10, p.y + 6, p.w + 20, 14);
          ctx.fillStyle = engine.tvOn ? '#38BDF8' : '#0F172A';
          ctx.fillRect(p.x - 7, p.y + 12, p.w + 14, 7);
          ctx.fillStyle = '#F59E0B';
          ctx.font = '700 8px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('85" OLED', p.x + p.w * 0.5, p.y + 30);
        } else {
          ctx.fillStyle = '#090B0E';
          ctx.fillRect(p.x + 22, p.y + 8, p.w - 44, 11);
          ctx.fillStyle = engine.tvOn ? '#38BDF8' : '#1E293B';
          ctx.fillRect(p.x + 25, p.y + 14, p.w - 50, 5);
          ctx.fillStyle = engine.tvOn ? '#EF4444' : '#475569';
          ctx.fillRect(p.x + p.w - 30, p.y + 10, 4, 2);
        }
        break;
      }
      case 'trophy_cabinet': {
        // Illuminated wall trophy showcase in Salón Familiar (visible to Elena & Lucas)
        ctx.fillStyle = '#3B2314';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 4);
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Velvet dark showcase interior
        ctx.fillStyle = '#181E2C';
        ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, p.h - 10);

        // Warm recessed LED top strip inside cabinet
        ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
        ctx.fillRect(p.x + 8, p.y + 5, p.w - 16, 2.5);

        // 6 legal medals / trophies displayed across the illuminated shelf
        const unlocked = Math.max(0, Math.min(6, legalMedalsUnlocked));
        for (let i = 0; i < 6; i++) {
          const mx = p.x + 12 + i * 13.6;
          const my = p.y + 15;
          if (i < unlocked) {
            const shimmer = 0.72 + Math.sin(engine.tick * 0.1 + i * 1.1) * 0.28;
            // Golden aura
            ctx.fillStyle = `rgba(250, 204, 21, ${0.28 * shimmer})`;
            ctx.beginPath();
            ctx.arc(mx, my, 6.2, 0, Math.PI * 2);
            ctx.fill();
            // Ribbon & golden medal disc
            ctx.fillStyle = i % 2 === 0 ? '#0EA5E9' : '#10B981';
            ctx.fillRect(mx - 2, my - 6.5, 4, 3);
            ctx.fillStyle = '#FACC15';
            ctx.beginPath();
            ctx.arc(mx, my, 4.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FEF9C3';
            ctx.beginPath();
            ctx.arc(mx - 1.2, my - 1.2, 1.4, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Empty dark recessed slot
            ctx.fillStyle = '#334155';
            ctx.beginPath();
            ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Glass reflection sheen & brass plaque
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.beginPath();
        ctx.moveTo(p.x + 8, p.y + 5);
        ctx.lineTo(p.x + 26, p.y + 5);
        ctx.lineTo(p.x + 16, p.y + p.h - 6);
        ctx.lineTo(p.x + 6, p.y + p.h - 6);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FDE68A';
        ctx.font = '700 6.5px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('VITRINA LEGAL', p.x + p.w * 0.5, p.y + p.h - 1.2);
        ctx.textAlign = 'left';
        break;
      }
      case 'bookshelf': {
        ctx.fillStyle = '#593720';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = '#2B190D';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        const colors = ['#DC2626', '#2563EB', '#D97706', '#059669', '#EAE6DC'];
        if (p.w < p.h) {
          for (let i = 0; i < 8; i++) {
            ctx.fillStyle = colors[i % colors.length];
            ctx.fillRect(p.x + 5, p.y + 6 + i * 10, p.w - 10, 7);
          }
        } else {
          for (let i = 0; i < 8; i++) {
            ctx.fillStyle = colors[i % colors.length];
            ctx.fillRect(p.x + 6 + i * 8.5, p.y + 5, 6, p.h - 10);
          }
        }
        break;
      }
      case 'kitchen_counter': {
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(p.x + 24, p.y + 8, 36, 24);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(p.x + 30, p.y + 12, 24, 16);
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(p.x + 128, p.y + 6, 52, 30);
        ctx.fillStyle = '#475569';
        for (const [bx, by] of [
          [141, 14],
          [165, 14],
          [141, 27],
          [165, 27],
        ]) {
          ctx.beginPath();
          ctx.arc(p.x + bx, p.y + by, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'fridge': {
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 4);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, p.h - 12);
        break;
      }
      case 'dining_table': {
        ctx.fillStyle = '#6B4226';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 6);
        ctx.fill();
        ctx.strokeStyle = '#3B2212';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#4B2D19';
        ctx.fillRect(p.x + 18, p.y - 10, 24, 10);
        ctx.fillRect(p.x + p.w - 42, p.y - 10, 24, 10);
        ctx.fillRect(p.x + 18, p.y + p.h, 24, 10);
        ctx.fillRect(p.x + p.w - 42, p.y + p.h, 24, 10);
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(p.x + p.w * 0.5, p.y + p.h * 0.5, 9, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'bed': {
        ctx.fillStyle = '#4B2E1E';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 6);
        ctx.fill();
        ctx.fillStyle = '#F1F5F9';
        ctx.fillRect(p.x + 6, p.y + 8, p.w - 12, p.h - 16);
        ctx.fillStyle = '#1E3A5F';
        ctx.fillRect(p.x + 6, p.y + 8, p.w - 12, p.h * 0.55);
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.roundRect(p.x + 12, p.y + p.h - 32, 46, 22, 4);
        ctx.roundRect(p.x + p.w - 58, p.y + p.h - 32, 46, 22, 4);
        ctx.fill();
        break;
      }
      case 'nightstand': {
        ctx.fillStyle = '#593720';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(p.x + p.w * 0.5, p.y + p.h * 0.5, 6, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'wardrobe': {
        ctx.fillStyle = '#4A2C19';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);
        break;
      }
      case 'study_safe': {
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 5);
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(p.x + p.w * 0.42, p.y + p.h * 0.5, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#10B981';
        ctx.fillRect(p.x + p.w - 16, p.y + 12, 8, 8);
        break;
      }
      case 'study_desk': {
        ctx.fillStyle = '#4A2D1B';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 5);
        ctx.fill();
        ctx.strokeStyle = '#25150B';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#1E3A8A';
        ctx.fillRect(p.x + 14, p.y + 12, 40, 28);
        ctx.strokeStyle = '#93C5FD';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(p.x + 17, p.y + 15, 34, 22);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(p.x + 62, p.y + 12, 34, 20);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(p.x + 65, p.y + 15, 28, 13);
        ctx.fillStyle = '#111827';
        ctx.fillRect(p.x + 108, p.y + 16, 22, 18);
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.arc(p.x + 124, p.y + 20, 2.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'armchair': {
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 8);
        ctx.fill();
        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.roundRect(p.x + 7, p.y + 7, p.w - 14, p.h - 12, 5);
        ctx.fill();
        break;
      }
      case 'patio_table': {
        const cx = p.x + p.w * 0.5;
        const cy = p.y + p.h * 0.5;
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.arc(cx, cy, p.w * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, p.w * 0.44, i * Math.PI * 0.5, i * Math.PI * 0.5 + Math.PI * 0.25);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'bbq': {
        ctx.fillStyle = '#1F2937';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 6);
        ctx.fill();
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(p.x + 8, p.y + 8, p.w - 16, p.h - 16);
        break;
      }
      case 'flowerbed': {
        ctx.fillStyle = '#4A2E1A';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 6);
        ctx.fill();
        const cols = ['#F43F5E', '#FBBF24', '#A855F7', '#EC4899'];
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = cols[i % cols.length];
          ctx.beginPath();
          ctx.arc(p.x + 12 + i * 15, p.y + p.h * 0.5, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'tree': {
        const cx = p.x + p.w * 0.5;
        const cy = p.y + p.h * 0.5;
        ctx.fillStyle = '#14532D';
        ctx.beginPath();
        ctx.arc(cx, cy, p.w * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#166534';
        ctx.beginPath();
        ctx.arc(cx - 5, cy - 6, p.w * 0.36, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'plant': {
        const cx = p.x + p.w * 0.5;
        const cy = p.y + p.h * 0.5;
        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#15803D';
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.ellipse(cx + Math.cos(a) * 6, cy - 2 + Math.sin(a) * 5, 7, 3.5, a, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'bench': {
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 4);
        ctx.fill();
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
      }
      case 'streetlamp': {
        const cx = p.x + p.w * 0.5;
        const cy = p.y + p.h * 0.5;
        const lampGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 98);
        lampGlow.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
        lampGlow.addColorStop(0.5, 'rgba(253, 224, 71, 0.14)');
        lampGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = lampGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, 98, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'fountain': {
        const cx = p.x + p.w * 0.5;
        const cy = p.y + p.h * 0.5;
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(cx, cy, p.w * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0284C7';
        ctx.beginPath();
        ctx.arc(cx, cy, p.w * 0.39, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#BAE6FD';
        ctx.beginPath();
        ctx.arc(cx, cy, p.w * 0.18 + Math.sin(engine.tick * 0.12) * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'palm_tree': {
        const cx = p.x + p.w * 0.5;
        const cy = p.y + p.h * 0.5;
        // Trunk shadow & base
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        // Palm fronds
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI * 2) / 6 + 0.25;
          ctx.fillStyle = i % 2 === 0 ? '#15803D' : '#16A34A';
          ctx.beginPath();
          ctx.ellipse(
            cx + Math.cos(a) * 14,
            cy + Math.sin(a) * 14,
            15,
            5.5,
            a,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.fillStyle = '#713F12';
        ctx.beginPath();
        ctx.arc(cx + 3, cy + 2, 3, 0, Math.PI * 2);
        ctx.arc(cx - 3, cy + 3, 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'beach_umbrella': {
        const cx = p.x + p.w * 0.5;
        const cy = p.y + p.h * 0.5;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.arc(cx + 5, cy + 6, p.w * 0.44, 0, Math.PI * 2);
        ctx.fill();
        const cols = ['#EF4444', '#F8FAFC', '#0284C7', '#FACC15'];
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = cols[i % 2 === 0 ? 0 : 1];
          if (p.id === 'c_umbrella_2') ctx.fillStyle = cols[i % 2 === 0 ? 2 : 1];
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, p.w * 0.44, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }

  private drawTownPedestrian(ctx: CanvasRenderingContext2D, ped: TownPedestrian) {
    if (ped.aiState === 'shopping') return;

    const dir = ped.vx >= 0 ? 1 : -1;
    const stride = Math.sin(ped.walkPhase) * 4.5;
    const bob = Math.abs(Math.cos(ped.walkPhase)) * 1.2;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(ped.x, ped.y + 2, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(ped.x, ped.y);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -9 - bob);
    ctx.lineTo(-2 - stride * 0.6, -1);
    ctx.moveTo(2, -9 - bob);
    ctx.lineTo(2 + stride * 0.6, -1);
    ctx.stroke();

    ctx.fillStyle = ped.shirtColor;
    ctx.beginPath();
    ctx.roundRect(-6.5, -22 - bob, 13, 14, 3.5);
    ctx.fill();

    // Shopping bag / Ice Cream / Marine gear held when exiting an owned business or coastal venue
    if (ped.carryingBag) {
      const itemX = dir * 8.5;
      if (ped.carryKind === 'icecream') {
        // Waffle cone + pink/yellow scoop
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.moveTo(itemX - 2.5, -13 - bob);
        ctx.lineTo(itemX + 2.5, -13 - bob);
        ctx.lineTo(itemX, -6.5 - bob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.arc(itemX, -15 - bob, 3.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (ped.carryKind === 'jetski' || ped.carryKind === 'divegear') {
        // Bright orange lifejacket / dive fins & snorkel look
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.roundRect(-6.8, -22 - bob, 13.6, 10, 3);
        ctx.fill();
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(itemX - 3, -15 - bob, 6, 8);
      } else {
        ctx.fillStyle = '#D97706';
        ctx.fillRect(itemX - 3.5, -16 - bob, 7, 8.5);
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(itemX, -16 - bob, 2.2, Math.PI, 0);
        ctx.stroke();
      }
    }

    const headY = -27 - bob;
    ctx.fillStyle = '#DDA882';
    ctx.beginPath();
    ctx.arc(0, headY, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ped.hairColor;
    ctx.beginPath();
    ctx.arc(0, headY - 1.5, 5.6, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#18181B';
    ctx.fillRect(dir * 1.5 - 1.2, headY - 0.5, 1.2, 1.3);
    ctx.fillRect(dir * 1.5 + 1.2, headY - 0.5, 1.2, 1.3);

    // Floating "$" icon above satisfied customers carrying a bag/icecream/rental gear
    if (ped.carryingBag) {
      ctx.fillStyle = '#065F46';
      ctx.beginPath();
      ctx.arc(0, -41 - bob, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('$', 0, -37.5 - bob);
    }

    ctx.restore();
  }

  private drawCivilianPlayer(
    ctx: CanvasRenderingContext2D,
    engine: HomeLifeEngine,
    equippedOutfit: OutfitId = 'casual'
  ) {
    const p = engine.player;
    const cosA = Math.cos(p.angle);
    const sinA = Math.sin(p.angle);
    const stride = p.moving ? Math.sin(p.walkPhase) * 6 : 0;
    const bob = p.moving ? Math.abs(Math.cos(p.walkPhase)) * 1.8 : 0;

    // Swimming mode in Playa Familiar bay or Garden Pool
    if (p.swimming) {
      const tSec = engine.tick / 60;
      const stroke = p.moving ? Math.sin(p.walkPhase) * 7 : Math.sin(tSec * 3.8) * 3.5;
      ctx.save();
      ctx.translate(p.x, p.y);
      // Crisp double concentric water rings + kicking foam bubbles
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14 + Math.sin(tSec * 4.5) * 2.2, 9.5 + Math.cos(tSec * 4.5) * 1.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.56)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 21 + Math.cos(tSec * 3.8) * 2.4, 14, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Kicking splash foam behind swimmer
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (let b = 0; b < 3; b++) {
        const bx = -cosA * (11 + b * 4) + Math.sin(tSec * 9 + b) * 3;
        const by = -sinA * (11 + b * 4) + Math.cos(tSec * 9 + b) * 2;
        ctx.beginPath();
        ctx.arc(bx, by, 2.2 - b * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Swim trunks / shoulders & animated crawl arms
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.ellipse(-cosA * 6, -sinA * 6, 5.5, 4.2, p.angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#C58E69';
      ctx.beginPath();
      ctx.ellipse(-cosA * 1.5, -sinA * 1.5, 8.2, 5.5, p.angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ECC09B';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(cosA * 10 + stroke * 0.45, -7 + sinA * 8);
      ctx.moveTo(0, 4);
      ctx.lineTo(cosA * 10 - stroke * 0.45, 7 + sinA * 8);
      ctx.stroke();

      // Head above water + Snorkel mask, breathing tube & rising bubbles when diving with dolphins!
      if (engine.divingWithDolphins) {
        // Rising air bubbles floating upward
        for (let b = 0; b < 5; b++) {
          const bp = (tSec * 1.05 + b * 0.2) % 1;
          const bx = cosA * 4 + Math.sin(tSec * 6 + b * 1.7) * 4.5;
          const by = -8 - bp * 26;
          ctx.strokeStyle = `rgba(224, 242, 254, ${(0.9 * (1 - bp)).toFixed(2)})`;
          ctx.fillStyle = `rgba(255, 255, 255, ${(0.4 * (1 - bp)).toFixed(2)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(bx, by, 1.6 + bp * 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Swim fins kicking behind
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.ellipse(-cosA * 12, -sinA * 12 - 3, 5.2, 2.4, p.angle, 0, Math.PI * 2);
        ctx.ellipse(-cosA * 12, -sinA * 12 + 3, 5.2, 2.4, p.angle, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#ECC09B';
      ctx.beginPath();
      ctx.arc(cosA * 3, sinA * 3 - 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#291D16';
      ctx.beginPath();
      ctx.arc(cosA * 3, sinA * 3 - 5.5, 6, Math.PI, Math.PI * 2);
      ctx.fill();

      if (engine.divingWithDolphins) {
        // Bright dive mask & yellow snorkel tube
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(cosA * 3 - 4.5, sinA * 3 - 6, 9, 4.2, 1.5);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cosA * 3 + 4.5, sinA * 3 - 4);
        ctx.lineTo(cosA * 3 + 8.5, sinA * 3 - 13);
        ctx.stroke();
      }

      const inPool = p.x >= 896 && p.x <= 1066 && p.y >= 446 && p.y <= 582;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-38, -31, 76, 14, 4);
      ctx.fill();
      ctx.fillStyle = engine.divingWithDolphins ? '#7DD3FC' : '#FDE68A';
      ctx.font = '700 9.5px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        engine.divingWithDolphins ? 'TÚ · BUCEANDO' : inPool ? 'TÚ · PISCINA' : 'TÚ · NADANDO',
        0,
        -21
      );
      ctx.restore();
      return;
    }

    const palette =
      equippedOutfit === 'suit_blue'
        ? {
            pants: '#1E3A8A',
            shoes: '#09090B',
            topA: '#3B82F6',
            topB: '#2563EB',
            topC: '#1D4ED8',
            shirt: '#FFFFFF',
            tie: '#FACC15',
            arm: '#2563EB',
          }
        : equippedOutfit === 'leather_black'
          ? {
              pants: '#18181B',
              shoes: '#09090B',
              topA: '#27272A',
              topB: '#09090B',
              topC: '#020617',
              shirt: '#EF4444',
              tie: null,
              arm: '#18181B',
            }
          : equippedOutfit === 'sport_track'
            ? {
                pants: '#047857',
                shoes: '#F8FAFC',
                topA: '#34D399',
                topB: '#10B981',
                topC: '#059669',
                shirt: '#FACC15',
                tie: null,
                arm: '#10B981',
              }
            : {
                pants: '#334155',
                shoes: '#F1F5F9',
                topA: '#78716C',
                topB: '#57534E',
                topC: '#44403C',
                shirt: '#F5F5F4',
                tie: null,
                arm: '#57534E',
              };

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(p.x + 4, p.y + 4, 13, 5.8, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, 10.5, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(p.x, p.y);
    const strideX = cosA * stride * 0.65;
    const strideY = sinA * stride * 0.35;

    ctx.strokeStyle = palette.pants;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2.5, -10 - bob);
    ctx.lineTo(-2.5 - strideX, -2 - strideY);
    ctx.moveTo(2.5, -10 - bob);
    ctx.lineTo(2.5 + strideX, -1 + strideY);
    ctx.stroke();
    ctx.fillStyle = palette.shoes;
    ctx.fillRect(-5 - strideX, -3 - strideY, 5.5, 3);
    ctx.fillRect(0 + strideX, -2 + strideY, 5.5, 3);

    // Torso with broader shoulders and high-contrast outfit details
    const jacketGrad = ctx.createLinearGradient(-8, -24 - bob, 8, -9 - bob);
    jacketGrad.addColorStop(0, palette.topA);
    jacketGrad.addColorStop(0.55, palette.topB);
    jacketGrad.addColorStop(1, palette.topC);
    ctx.fillStyle = jacketGrad;
    ctx.beginPath();
    ctx.roundRect(-8, -24 - bob, 16, 15, 4);
    ctx.fill();

    if (equippedOutfit === 'suit_blue') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-2.8, -23.5 - bob, 5.6, 11);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-1.1, -22.5 - bob, 2.2, 9.5);
      // Crisp suit lapels
      ctx.strokeStyle = '#93C5FD';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-7.5, -23.5 - bob, 15, 14);
    } else if (equippedOutfit === 'leather_black') {
      // Crimson inner tee + diagonal silver motorcycle zipper & lapels
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-2.5, -23 - bob, 5, 12);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, -23 - bob);
      ctx.lineTo(1, -11 - bob);
      ctx.stroke();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(-7.5, -23.5 - bob, 15, 14);
    } else if (equippedOutfit === 'sport_track') {
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-2, -23.5 - bob, 4, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-7.6, -23.5 - bob, 2, 13.5);
      ctx.fillRect(5.6, -23.5 - bob, 2, 13.5);
    } else {
      ctx.fillStyle = palette.shirt;
      ctx.fillRect(-2.5, -23 - bob, 5, 12);
    }

    ctx.strokeStyle = palette.arm;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-6.5, -21 - bob);
    ctx.lineTo(-6.5 - cosA * stride * 0.5, -12 - bob);
    ctx.moveTo(6.5, -21 - bob);
    ctx.lineTo(6.5 + cosA * stride * 0.5, -12 - bob);
    ctx.stroke();

    const headY = -29 - bob;
    const faceGrad = ctx.createRadialGradient(-1.8, headY - 2, 1, 0, headY, 6.2);
    faceGrad.addColorStop(0, '#ECC09B');
    faceGrad.addColorStop(1, '#C58E69');
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.arc(0, headY, 6.2, 0, Math.PI * 2);
    ctx.fill();
    if (equippedOutfit === 'sport_track') {
      // Sporty white cap
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(0, headY - 2, 6.4, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-4, headY - 3, 9, 2);
    } else {
      ctx.fillStyle = '#291D16';
      ctx.beginPath();
      ctx.arc(0, headY - 2, 6.2, Math.PI, Math.PI * 2);
      ctx.fill();
    }
    if (sinA > -0.7) {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(cosA * 2.5 - 2, headY - 0.8 + sinA, 1.4, 1.5);
      ctx.fillRect(cosA * 2.5 + 0.8, headY - 0.8 + sinA, 1.4, 1.5);
    }

    ctx.fillStyle = '#FDE68A';
    ctx.font = '700 10px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TÚ', 0, -40 - bob);
    ctx.restore();
  }

  private drawPartner(ctx: CanvasRenderingContext2D, engine: HomeLifeEngine, tSec: number) {
    const npc = engine.partner;
    const cosA = Math.cos(npc.angle);
    const sinA = Math.sin(npc.angle);

    if (engine.familyPoolSwim) {
      ctx.save();
      ctx.translate(npc.x, npc.y);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15 + Math.sin(tSec * 4.2) * 2.2, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.6)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22 + Math.cos(tSec * 3.6) * 2, 14, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Kicking splash foam
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(-cosA * 11 + Math.sin(tSec * 8) * 2.5, -sinA * 11, 2.4, 0, Math.PI * 2);
      ctx.arc(-cosA * 15, -sinA * 15 + Math.cos(tSec * 8) * 2, 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Vivid coral-red swimsuit contrasting sharply against turquoise pool water!
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.ellipse(-cosA * 2.5, -sinA * 2.5, 9, 6, npc.angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Animated swimming arms
      ctx.strokeStyle = '#E5B28E';
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      const stroke = Math.sin(tSec * 5.2) * 5;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(cosA * 9.5 + stroke * 0.4, -7.5 + sinA * 6);
      ctx.moveTo(0, 4);
      ctx.lineTo(cosA * 9.5 - stroke * 0.4, 7.5 + sinA * 6);
      ctx.stroke();

      // Head, chestnut hair & eyes clearly above water
      ctx.fillStyle = '#E5B28E';
      ctx.beginPath();
      ctx.arc(cosA * 2.5, sinA * 2.5 - 3.5, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.arc(cosA * 2.5, sinA * 2.5 - 5.2, 6.4, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cosA * 2.5 - 3, sinA * 2.5 - 8.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.fillRect(cosA * 2.5 - 2, sinA * 2.5 - 4, 1.3, 1.4);
      ctx.fillRect(cosA * 2.5 + 1, sinA * 2.5 - 4, 1.3, 1.4);

      // High-contrast label pill so Elena is unmistakably spotted in the pool
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-36, -29, 72, 14, 4);
      ctx.fill();
      ctx.fillStyle = '#FDA4AF';
      ctx.font = '700 9.5px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ELENA · PISCINA', 0, -19);

      if (engine.poolReactionTimer > 0 && engine.poolReactionText) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.beginPath();
        ctx.roundRect(-118, -54, 236, 20, 6);
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#7DD3FC';
        ctx.font = '700 10px "Barlow Condensed", sans-serif';
        ctx.fillText(engine.poolReactionText, 0, -40);
      }
      ctx.restore();
      return;
    }

    const bob = Math.abs(Math.sin(tSec * 2.1)) * 0.7;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(npc.x, npc.y + 2, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(npc.x, npc.y);

    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -10 - bob);
    ctx.lineTo(-2, -2);
    ctx.moveTo(2, -10 - bob);
    ctx.lineTo(2, -2);
    ctx.stroke();

    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.roundRect(-7, -24 - bob, 14, 15, 4);
    ctx.fill();

    const headY = -29 - bob;
    ctx.fillStyle = '#E5B28E';
    ctx.beginPath();
    ctx.arc(0, headY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#451A03';
    ctx.beginPath();
    ctx.arc(0, headY - 1.5, 6.4, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();
    ctx.fillRect(-6, headY - 1, 2.5, 7);
    ctx.fillRect(3.5, headY - 1, 2.5, 7);

    if (sinA > -0.7) {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(cosA * 2.2 - 1.8, headY - 0.5 + sinA, 1.3, 1.4);
      ctx.fillRect(cosA * 2.2 + 0.6, headY - 0.5 + sinA, 1.3, 1.4);
    }

    ctx.fillStyle = '#FED7AA';
    ctx.font = '700 10.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ELENA (PAREJA)', 0, -40 - bob);
    ctx.restore();
  }

  private drawSon(ctx: CanvasRenderingContext2D, engine: HomeLifeEngine, tSec: number) {
    const npc = engine.son;
    const cosA = Math.cos(npc.angle);
    const sinA = Math.sin(npc.angle);

    if (engine.familyPoolSwim) {
      ctx.save();
      ctx.translate(npc.x, npc.y);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14 + Math.cos(tSec * 4.8) * 2.2, 9.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.6)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20 + Math.sin(tSec * 4) * 2, 13, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Splashing playful arms & bright yellow-and-red striped inflatable swim ring for Lucas
      const splashArm = Math.sin(tSec * 7.5) * 4;
      ctx.strokeStyle = '#E5B28E';
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.lineTo(-10, -7 + splashArm);
      ctx.moveTo(4, -2);
      ctx.lineTo(10, -7 - splashArm);
      ctx.stroke();

      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 0.2, 1.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 3.3, 4.2);
      ctx.stroke();

      // Head, hair & eyes above float ring
      ctx.fillStyle = '#E5B28E';
      ctx.beginPath();
      ctx.arc(cosA * 1.5, sinA * 1.5 - 3, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3E2723';
      ctx.beginPath();
      ctx.arc(cosA * 1.5, sinA * 1.5 - 4.6, 5.5, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.fillRect(cosA * 1.5 - 1.8, sinA * 1.5 - 3.2, 1.2, 1.3);
      ctx.fillRect(cosA * 1.5 + 0.8, sinA * 1.5 - 3.2, 1.2, 1.3);

      // High-contrast label pill so Lucas is unmistakably spotted in the pool
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-36, -27, 72, 14, 4);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.font = '700 9.5px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LUCAS · PISCINA', 0, -17);
      ctx.restore();
      return;
    }

    const bob = Math.abs(Math.sin(tSec * 4.2)) * 1.4;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(npc.x, npc.y + 2, 8.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(npc.x, npc.y);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -8 - bob);
    ctx.lineTo(-2.5, -1);
    ctx.moveTo(2, -8 - bob);
    ctx.lineTo(2.5, -1);
    ctx.stroke();

    ctx.fillStyle = '#0284C7';
    ctx.beginPath();
    ctx.roundRect(-6, -19 - bob, 12, 12, 3.5);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-6, -15 - bob, 12, 2.5);

    const headY = -24 - bob;
    ctx.fillStyle = '#E5B28E';
    ctx.beginPath();
    ctx.arc(0, headY, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3E2723';
    ctx.beginPath();
    ctx.arc(0, headY - 1.8, 5.3, Math.PI, Math.PI * 2);
    ctx.fill();

    if (sinA > -0.7) {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(cosA * 2 - 1.5, headY - 0.4 + sinA, 1.2, 1.3);
      ctx.fillRect(cosA * 2 + 0.5, headY - 0.4 + sinA, 1.2, 1.3);
    }

    ctx.fillStyle = '#BAE6FD';
    ctx.font = '700 10.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LUCAS (HIJO)', 0, -34 - bob);
    ctx.restore();
  }

  private drawBeachPartner(ctx: CanvasRenderingContext2D, engine: HomeLifeEngine, tSec: number) {
    const npc = engine.beachElena;
    const drawX =
      engine.playerOnIsland === 'coral'
        ? 4135 + Math.sin(tSec * 0.6) * 6
        : engine.playerOnIsland === 'palmera'
          ? 3590 + Math.sin(tSec * 0.6) * 6
          : npc.x;
    const drawY =
      engine.playerOnIsland === 'coral'
        ? 845 + Math.cos(tSec * 0.5) * 4
        : engine.playerOnIsland === 'palmera'
          ? 315 + Math.cos(tSec * 0.5) * 4
          : npc.y;
    const cosA = Math.cos(npc.angle);
    const sinA = Math.sin(npc.angle);
    const bob = Math.abs(Math.sin(tSec * 1.9)) * 0.6;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(drawX, drawY + 2, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(drawX, drawY);

    ctx.strokeStyle = '#E5B28E';
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -10 - bob);
    ctx.lineTo(-2, -2);
    ctx.moveTo(2, -10 - bob);
    ctx.lineTo(2, -2);
    ctx.stroke();

    // Bright turquoise summer sundress
    ctx.fillStyle = '#06B6D4';
    ctx.beginPath();
    ctx.roundRect(-7, -23 - bob, 14, 14, 4);
    ctx.fill();

    const headY = -28 - bob;
    ctx.fillStyle = '#E5B28E';
    ctx.beginPath();
    ctx.arc(0, headY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#451A03';
    ctx.beginPath();
    ctx.arc(0, headY - 1.5, 6.4, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();
    if (sinA > -0.7) {
      ctx.fillStyle = '#0F172A'; // Sunglasses
      ctx.fillRect(cosA * 2 - 4, headY - 1 + sinA, 8, 2.2);
    }

    ctx.fillStyle = '#FEF3C7';
    ctx.font = '700 10.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(engine.playerOnIsland ? 'ELENA · ISLA' : 'ELENA · PLAYA', 0, -39 - bob);
    ctx.restore();
  }

  private drawBeachSon(ctx: CanvasRenderingContext2D, engine: HomeLifeEngine, tSec: number) {
    const npc = engine.beachLucas;
    const drawX =
      engine.playerOnIsland === 'coral'
        ? 4285 + Math.sin(tSec * 1.3) * 10
        : engine.playerOnIsland === 'palmera'
          ? 3765 + Math.sin(tSec * 1.3) * 10
          : npc.x;
    const drawY =
      engine.playerOnIsland === 'coral'
        ? 875 + Math.cos(tSec * 1.9) * 5
        : engine.playerOnIsland === 'palmera'
          ? 335 + Math.cos(tSec * 1.9) * 5
          : npc.y;
    const cosA = Math.cos(npc.angle);
    const sinA = Math.sin(npc.angle);
    const bob = Math.abs(Math.sin(tSec * 4.5)) * 1.3;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(drawX, drawY + 2, 8.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(drawX, drawY);

    ctx.strokeStyle = '#E5B28E';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -8 - bob);
    ctx.lineTo(-2.5, -1);
    ctx.moveTo(2, -8 - bob);
    ctx.lineTo(2.5, -1);
    ctx.stroke();

    // Bright orange swim trunks & white tee
    ctx.fillStyle = '#F97316';
    ctx.fillRect(-5.5, -13 - bob, 11, 5.5);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(-6, -20 - bob, 12, 8, 3);
    ctx.fill();

    // Red beach paddle in Lucas's hand
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(8, -14 - bob, 4.2, 0, Math.PI * 2);
    ctx.fill();

    const headY = -24 - bob;
    ctx.fillStyle = '#E5B28E';
    ctx.beginPath();
    ctx.arc(0, headY, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3E2723';
    ctx.beginPath();
    ctx.arc(0, headY - 1.8, 5.3, Math.PI, Math.PI * 2);
    ctx.fill();
    if (sinA > -0.7) {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(cosA * 2 - 1.5, headY - 0.4 + sinA, 1.2, 1.3);
      ctx.fillRect(cosA * 2 + 0.5, headY - 0.4 + sinA, 1.2, 1.3);
    }

    ctx.fillStyle = '#BAE6FD';
    ctx.font = '700 10.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(engine.playerOnIsland ? 'LUCAS · ISLA' : 'LUCAS · PLAYA', 0, -34 - bob);
    ctx.restore();
  }
}
