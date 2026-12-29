import type { LevelBlock, MaterialType, WorldId } from '../types';
import { GROUND_Y, WORLD_WIDTH } from '../config/constants';
import { mulberry32 } from '../levels/worldBuilders';
import type { StructureLayout } from '../levels/levelDesigns';

/**
 * PROJECT CHAOS — LEVEL STRUCTURE BUILDER (Spec §3)
 *
 * Turns a level's declared STRUCTURAL LAYOUT into real geometry: 23 distinct
 * battlefield archetypes (giant towers, suspended bridges, circular fortresses,
 * bunkers, labs, floating platforms, mechanical gates, pipelines, stations …).
 * Each layout also exports a list of PERCHES — the standing surfaces the
 * EnemyFormationController uses to position defenders, so geometry and enemy
 * placement stay decoupled and both can be authored independently.
 *
 * Pure module: no Phaser dependency.
 */

export interface Perch {
  x: number;
  y: number;
}

export interface StructureBuild {
  blocks: LevelBlock[];
  perches: Perch[];
}

export interface StructureContext {
  worldId: WorldId;
  localIdx: number;
  primary: MaterialType;
  secondary: MaterialType;
  accent: MaterialType;
  seed: number;
  rampT: number;
}

const clampX = (x: number) => Math.max(430, Math.min(WORLD_WIDTH - 70, Math.round(x)));

/** Horizontal slab whose TOP face sits at `topY`. */
function slab(blocks: LevelBlock[], cx: number, topY: number, w: number, h: number, material: MaterialType, isStatic = true) {
  blocks.push({
    x: clampX(cx),
    y: Math.round(topY + h / 2),
    w: Math.round(w),
    h: Math.round(h),
    material,
    ...(isStatic ? { isStatic: true } : {}),
  });
}

/** Vertical leg whose BOTTOM sits at `bottomY`. */
function leg(blocks: LevelBlock[], x: number, bottomY: number, w: number, h: number, material: MaterialType, isStatic = false) {
  blocks.push({
    x: clampX(x),
    y: Math.round(bottomY - h / 2),
    w: Math.round(w),
    h: Math.round(h),
    material,
    ...(isStatic ? { isStatic: true } : {}),
  });
}

/** A standing bay: two legs + a beam. Returns the top surface Y. */
function bay(
  blocks: LevelBlock[],
  perches: Perch[],
  cx: number,
  baseY: number,
  span: number,
  pillarH: number,
  pillarW: number,
  beamH: number,
  pillarMat: MaterialType,
  beamMat: MaterialType,
  addPerch = true
): number {
  const leftX = cx - span / 2 + pillarW / 2;
  const rightX = cx + span / 2 - pillarW / 2;
  leg(blocks, leftX, baseY, pillarW, pillarH, pillarMat);
  leg(blocks, rightX, baseY, pillarW, pillarH, pillarMat);
  const beamTop = baseY - pillarH - beamH;
  slab(blocks, cx, beamTop, span + 8, beamH, beamMat, true);
  if (addPerch) perches.push({ x: clampX(cx), y: Math.round(beamTop) });
  return beamTop;
}

export function buildStructure(layout: StructureLayout, ctx: StructureContext): StructureBuild {
  const rand = mulberry32(ctx.seed);
  const blocks: LevelBlock[] = [];
  const perches: Perch[] = [];
  const P = ctx.primary;
  const S = ctx.secondary;
  const A = ctx.accent;
  const baseX = 990 + Math.round((rand() - 0.5) * 70);
  const v = ctx.localIdx % 3; // 0,1,2 variety knob

  switch (layout) {
    case 'outpost': {
      const span = 132 + v * 12;
      const top1 = bay(blocks, perches, baseX, GROUND_Y, span, 96, 20, 20, P, S);
      const top2 = bay(blocks, perches, baseX, top1, span - 20, 74, 18, 18, S, P);
      perches.push({ x: clampX(baseX), y: top2 });
      leg(blocks, baseX + span / 2 + 42, GROUND_Y, 26, 96, A);
      perches.push({ x: clampX(baseX + span / 2 + 42), y: GROUND_Y - 96 });
      break;
    }

    case 'glassSpire': {
      // Tall glass cathedral — fragile vertical columns that chain-collapse.
      const cols = 3 + (ctx.localIdx % 2);
      const spacing = 96;
      const startX = baseX - ((cols - 1) * spacing) / 2;
      for (let i = 0; i < cols; i++) {
        const cx = startX + i * spacing;
        const h1 = 120 + (i % 2) * 44;
        leg(blocks, cx, GROUND_Y, 26, h1, 'glass');
        slab(blocks, cx, GROUND_Y - h1 - 16, 84, 16, 'crystal', true);
        perches.push({ x: clampX(cx), y: GROUND_Y - h1 - 16 });
        if (i === 1) leg(blocks, cx, GROUND_Y - h1 - 16, 22, 84, 'glass');
      }
      slab(blocks, baseX, GROUND_Y - 96, 150, 18, 'crystal', true);
      perches.push({ x: clampX(baseX), y: GROUND_Y - 114 });
      break;
    }

    case 'bastion': {
      const gap = 190 + v * 20;
      const leftX = baseX - gap / 2;
      const rightX = baseX + gap / 2;
      const tL = bay(blocks, perches, leftX, GROUND_Y, 108, 104, 18, 18, P, S);
      const tR = bay(blocks, perches, rightX, GROUND_Y, 108, 104, 18, 18, P, S);
      slab(blocks, baseX, tL, gap + 20, 18, A, true);
      perches.push({ x: clampX(baseX), y: tL - 18 });
      bay(blocks, perches, baseX, tL - 18, 100, 66, 16, 16, S, A);
      break;
    }

    case 'pyramid': {
      const x1 = baseX - 118;
      const x3 = baseX + 118;
      const t1 = bay(blocks, perches, x1, GROUND_Y, 96, 84, 18, 18, P, S);
      bay(blocks, perches, baseX, GROUND_Y, 96, 84, 18, 18, A, P);
      bay(blocks, perches, x3, GROUND_Y, 96, 84, 18, 18, P, S);
      const mid = bay(blocks, perches, baseX - 58, t1, 96, 74, 16, 16, S, A);
      bay(blocks, perches, baseX + 58, t1, 96, 74, 16, 16, S, A);
      slab(blocks, baseX, mid, 126, 16, P, true);
      perches.push({ x: clampX(baseX), y: mid - 16 });
      break;
    }

    case 'ziggurat': {
      const t1 = bay(blocks, perches, baseX - 112, GROUND_Y, 128, 86, 18, 18, P, S);
      bay(blocks, perches, baseX + 112, GROUND_Y, 128, 86, 18, 18, P, S);
      const t2 = bay(blocks, perches, baseX, t1, 144, 82, 18, 18, S, A);
      const t3 = bay(blocks, perches, baseX, t2, 98, 70, 16, 16, A, P);
      perches.push({ x: clampX(baseX), y: t3 });
      break;
    }

    case 'skyDeck': {
      const deckY = 520 - v * 24;
      slab(blocks, baseX, deckY, 300, 22, A, true);
      perches.push({ x: clampX(baseX - 70), y: deckY });
      perches.push({ x: clampX(baseX + 70), y: deckY });
      bay(blocks, perches, baseX - 78, deckY, 100, 78, 16, 16, P, A);
      bay(blocks, perches, baseX + 78, deckY, 100, 78, 16, 16, S, P);
      bay(blocks, perches, baseX, GROUND_Y, 146, 92, 20, 18, P, S);
      break;
    }

    case 'reactor': {
      const sep = 216;
      const lx = baseX - sep / 2;
      const rx = baseX + sep / 2;
      const l1 = bay(blocks, perches, lx, GROUND_Y, 96, 92, 18, 16, P, S);
      bay(blocks, perches, lx, l1, 84, 74, 16, 16, A, P);
      const r1 = bay(blocks, perches, rx, GROUND_Y, 96, 92, 18, 16, P, S);
      bay(blocks, perches, rx, r1, 84, 74, 16, 16, A, P);
      slab(blocks, baseX, GROUND_Y - 50, 60, 16, S, true);
      perches.push({ x: clampX(baseX), y: GROUND_Y - 66 });
      break;
    }

    case 'gatehouse': {
      const tA = bay(blocks, perches, baseX - 138, GROUND_Y, 100, 110, 20, 18, S, P);
      const tB = bay(blocks, perches, baseX + 138, GROUND_Y, 100, 110, 20, 18, S, P);
      slab(blocks, baseX, tA, 220, 20, A, true);
      perches.push({ x: clampX(baseX), y: tA - 20 });
      leg(blocks, baseX, GROUND_Y, 24, 52, A);
      perches.push({ x: clampX(baseX - 138), y: tA });
      break;
    }

    case 'domino': {
      const count = 5;
      const spacing = 72;
      const startX = baseX - ((count - 1) * spacing) / 2;
      for (let i = 0; i < count; i++) {
        const cx = startX + i * spacing;
        const h = 116 + (i % 2) * 34;
        const mat = i === 0 ? A : i % 2 === 0 ? P : S;
        leg(blocks, cx, GROUND_Y, 22, h, mat);
        if (i % 2 === 1) perches.push({ x: clampX(cx), y: GROUND_Y - h });
        else perches.push({ x: clampX(cx + spacing / 2), y: GROUND_Y });
      }
      break;
    }

    case 'citadel': {
      const g1 = bay(blocks, perches, baseX - 126, GROUND_Y, 116, 92, 20, 18, P, S);
      const g2 = bay(blocks, perches, baseX, GROUND_Y, 116, 92, 20, 18, S, A);
      bay(blocks, perches, baseX + 126, GROUND_Y, 116, 92, 20, 18, P, S);
      const m1 = bay(blocks, perches, baseX - 62, g1, 106, 74, 16, 16, A, P);
      bay(blocks, perches, baseX + 62, g2, 106, 74, 16, 16, A, P);
      slab(blocks, baseX, m1, 138, 18, S, true);
      perches.push({ x: clampX(baseX), y: m1 - 18 });
      break;
    }

    case 'tripleRow': {
      for (let i = 0; i < 3; i++) {
        const bx = baseX - 168 + i * 168;
        const h = 86 + (i === 1 ? 32 : 0);
        const top = bay(blocks, perches, bx, GROUND_Y, 114, h, 18, 18, i === 1 ? A : P, S);
        if (i === 1) bay(blocks, perches, bx, top, 92, 70, 16, 16, S, A);
        else perches.push({ x: clampX(bx), y: top });
      }
      break;
    }

    case 'verticalTower': {
      // Giant vertical tower — five stacked floors, one clean firing spine.
      let y = GROUND_Y;
      const floors = 5;
      for (let f = 0; f < floors; f++) {
        const span = 150 - f * 16;
        const pillarH = 78;
        y = bay(blocks, perches, baseX, y, span, pillarH, 18, 16, f % 2 === 0 ? P : S, f % 2 === 0 ? S : A);
        if (f === 2) perches.push({ x: clampX(baseX - span / 2 - 40), y: y });
      }
      break;
    }

    case 'suspension': {
      // Two pylons + a collapsible suspended deck.
      const pL = baseX - 190;
      const pR = baseX + 190;
      leg(blocks, pL, GROUND_Y, 26, 240, S);
      leg(blocks, pR, GROUND_Y, 26, 240, S);
      perches.push({ x: clampX(pL), y: GROUND_Y - 240 });
      perches.push({ x: clampX(pR), y: GROUND_Y - 240 });
      slab(blocks, baseX, GROUND_Y - 150, 380, 16, A, true);
      perches.push({ x: clampX(baseX - 90), y: GROUND_Y - 150 });
      perches.push({ x: clampX(baseX + 90), y: GROUND_Y - 150 });
      slab(blocks, baseX, GROUND_Y - 46, 220, 18, P, true);
      perches.push({ x: clampX(baseX), y: GROUND_Y - 46 });
      break;
    }

    case 'circularFortress': {
      const cx = baseX;
      const cy = GROUND_Y - 30;
      const r = 168;
      const ring = 8;
      for (let i = 0; i < ring; i++) {
        const ang = (i / ring) * Math.PI * 2;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r * 0.42;
        leg(blocks, px, GROUND_Y, 20, Math.max(48, GROUND_Y - py), P);
        perches.push({ x: clampX(px), y: Math.round(Math.max(120, py)) });
      }
      slab(blocks, cx, GROUND_Y - 150, 150, 18, A, true);
      perches.push({ x: clampX(cx), y: GROUND_Y - 168 });
      break;
    }

    case 'undergroundBunker': {
      // Low-ceiling bunker: a heavy roof over ground-level interior perches.
      slab(blocks, baseX, 560, 420, 26, S, true);
      perches.push({ x: clampX(baseX), y: 560 });
      leg(blocks, baseX - 200, GROUND_Y, 26, GROUND_Y - 586, P);
      leg(blocks, baseX + 200, GROUND_Y, 26, GROUND_Y - 586, P);
      for (let i = -1; i <= 1; i++) perches.push({ x: clampX(baseX + i * 110), y: GROUND_Y });
      slab(blocks, baseX - 120, GROUND_Y - 150, 120, 16, A, true);
      perches.push({ x: clampX(baseX - 120), y: GROUND_Y - 150 });
      break;
    }

    case 'labFloors': {
      const floors = 3;
      for (let f = 0; f < floors; f++) {
        const fy = 640 - f * 132;
        slab(blocks, baseX, fy, 420 - f * 40, 20, f === 1 ? A : P, true);
        perches.push({ x: clampX(baseX - 110), y: fy });
        perches.push({ x: clampX(baseX + 110), y: fy });
        leg(blocks, baseX - 210 + f * 20, f === 0 ? GROUND_Y : fy + 20 + 132, 22, f === 0 ? GROUND_Y - fy : 120, S);
        leg(blocks, baseX + 210 - f * 20, f === 0 ? GROUND_Y : fy + 20 + 132, 22, f === 0 ? GROUND_Y - fy : 120, S);
      }
      break;
    }

    case 'floatingPlatforms': {
      const shelfCount = 5;
      for (let i = 0; i < shelfCount; i++) {
        const px = baseX - 300 + i * 150 + (i % 2) * 30;
        const py = 300 + ((i * 3 + v) % 4) * 62;
        slab(blocks, px, py, 108, 18, i % 2 === 0 ? P : S, true);
        perches.push({ x: clampX(px), y: py - 18 });
      }
      break;
    }

    case 'rotatingFortress': {
      // Central deck framed by four struts; a rotating hazard lives on top.
      slab(blocks, baseX, GROUND_Y - 170, 230, 20, A, true);
      perches.push({ x: clampX(baseX - 80), y: GROUND_Y - 170 });
      perches.push({ x: clampX(baseX + 80), y: GROUND_Y - 170 });
      for (const dx of [-105, -35, 35, 105]) leg(blocks, baseX + dx, GROUND_Y, 18, 150, P);
      bay(blocks, perches, baseX - 190, GROUND_Y, 96, 84, 18, 16, P, S);
      bay(blocks, perches, baseX + 190, GROUND_Y, 96, 84, 18, 16, P, S);
      break;
    }

    case 'elevatorShaft': {
      // Tall shaft rails + multiple landing decks (real elevators come from machinery).
      leg(blocks, baseX - 190, GROUND_Y, 22, 660, S, true);
      leg(blocks, baseX + 190, GROUND_Y, 22, 660, S, true);
      const desks = [660, 520, 380, 250];
      for (let i = 0; i < desks.length; i++) {
        slab(blocks, baseX, desks[i], 170, 16, i % 2 === 0 ? P : A, true);
        perches.push({ x: clampX(baseX), y: desks[i] });
      }
      break;
    }

    case 'mechGate': {
      // Massive mechanical gate — two monolith towers + an overhead gate bar.
      leg(blocks, baseX - 150, GROUND_Y, 52, 300, 'metal');
      leg(blocks, baseX + 150, GROUND_Y, 52, 300, 'metal');
      perches.push({ x: clampX(baseX - 150), y: GROUND_Y - 300 });
      perches.push({ x: clampX(baseX + 150), y: GROUND_Y - 300 });
      slab(blocks, baseX, GROUND_Y - 300, 340, 26, A, true);
      perches.push({ x: clampX(baseX), y: GROUND_Y - 326 });
      bay(blocks, perches, baseX, GROUND_Y, 150, 90, 20, 18, P, S);
      break;
    }

    case 'pipeline': {
      // Interconnected industrial pipelines at several heights.
      const rows = [700, 560, 430, 320];
      for (let i = 0; i < rows.length; i++) {
        slab(blocks, baseX, rows[i], 300 - i * 30, 20, i % 2 === 0 ? P : S, true);
        perches.push({ x: clampX(baseX - 90), y: rows[i] });
        perches.push({ x: clampX(baseX + 90), y: rows[i] });
      }
      leg(blocks, baseX - 160, GROUND_Y, 22, GROUND_Y - 720, A);
      leg(blocks, baseX + 160, GROUND_Y, 22, GROUND_Y - 720, A);
      break;
    }

    case 'spaceStation': {
      // Destructible modular station — glass modules on metal framing.
      const modules = [
        { x: baseX - 180, y: GROUND_Y - 60, w: 120, h: 120 },
        { x: baseX + 20, y: GROUND_Y - 210, w: 150, h: 130 },
        { x: baseX + 210, y: GROUND_Y - 90, w: 120, h: 150 },
      ];
      for (const m of modules) {
        slab(blocks, m.x, m.y - m.h, m.w, 18, 'metal', true);
        leg(blocks, m.x - m.w / 2 + 10, GROUND_Y, 16, GROUND_Y - (m.y - m.h), 'glass');
        leg(blocks, m.x + m.w / 2 - 10, GROUND_Y, 16, GROUND_Y - (m.y - m.h), 'glass');
        perches.push({ x: clampX(m.x), y: m.y - m.h });
      }
      break;
    }

    case 'transportConvoy': {
      // Moving transport vehicles ferry defenders across the battlefield.
      slab(blocks, baseX - 240, GROUND_Y - 130, 150, 20, 'alloy', true);
      perches.push({ x: clampX(baseX - 240), y: GROUND_Y - 130 });
      slab(blocks, baseX + 40, GROUND_Y - 260, 170, 20, 'alloy', true);
      perches.push({ x: clampX(baseX + 40), y: GROUND_Y - 260 });
      slab(blocks, baseX + 280, GROUND_Y - 110, 150, 20, 'alloy', true);
      perches.push({ x: clampX(baseX + 280), y: GROUND_Y - 110 });
      slab(blocks, baseX, GROUND_Y - 40, 200, 20, P, true);
      perches.push({ x: clampX(baseX), y: GROUND_Y - 40 });
      break;
    }
  }

  // Guarantee a valid, non-trivial battlefield even if a layout under-produces.
  if (blocks.length < 3) {
    bay(blocks, perches, baseX, GROUND_Y, 130, 96, 20, 20, P, S);
    bay(blocks, perches, baseX, GROUND_Y - 116, 110, 76, 16, 16, S, A);
  }
  if (perches.length < 4) {
    perches.push({ x: clampX(baseX - 150), y: GROUND_Y });
    perches.push({ x: clampX(baseX + 150), y: GROUND_Y });
  }

  return { blocks, perches };
}
