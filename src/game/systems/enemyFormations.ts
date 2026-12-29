import type { EnemyAiRole, EnemyType, LevelEnemy, WorldId } from '../types';
import { ENEMIES, WORLD_WIDTH } from '../config/constants';
import { mulberry32 } from '../levels/worldBuilders';
import type { EnemyFormation } from '../levels/levelDesigns';
import type { Perch } from './levelStructure';

/**
 * PROJECT CHAOS — ENEMY FORMATION CONTROLLER (Spec §4)
 *
 * Composes a defender line-up from a formation archetype. Formations are not
 * cosmetic re-orderings: each changes WHERE enemies stand, HOW they are layered
 * and WHICH AI role they take, so the tactical problem the player solves changes
 * level to level.
 *
 *   basic              — a loose skirmish line
 *   protectedCommander — a rallying commander ringed by shields
 *   artilleryLine      — snipers massed on the deepest, highest ground
 *   hunterSquad        — fast chasers patrolling the front lane
 *   repairNetwork      — engineers parked behind the structure
 *   flyingSwarm        — drones attacking from above and behind cover
 *   armouredFortress   — multiple armoured layers, deepest first
 *   ambush             — concealed defenders on the rear edges
 *   mobileArmy         — patrolling defenders that shift between platforms
 *   multiDirectional   — simultaneous front / rear / air pressure
 *   bossEscort         — a strong core flanked by escorts
 *
 * Pure module: no Phaser dependency.
 */

export interface FormationContext {
  worldId: WorldId;
  localIdx: number;
  rampT: number;
  seed: number;
  mix: EnemyType[];
}

const clampX = (x: number) => Math.max(400, Math.min(WORLD_WIDTH - 60, Math.round(x)));

function isFlying(type: EnemyType): boolean {
  return ENEMIES[type].flying === true;
}

function flyingType(mix: EnemyType[]): EnemyType {
  return mix.find((t) => isFlying(t)) ?? 'drone';
}

export function buildFormation(formation: EnemyFormation, perches: Perch[], ctx: FormationContext): LevelEnemy[] {
  const rand = mulberry32(ctx.seed * 7 + 11);
  const mix = ctx.mix.length ? ctx.mix : (['robo'] as EnemyType[]);
  const sorted = [...perches].sort((a, b) => a.x - b.x);
  const ground: Perch[] = sorted.length ? sorted : [{ x: 1040, y: 700 }];
  const deepest: Perch[] = [...ground].sort((a, b) => b.y - a.y || b.x - a.x).reverse();
  const enemies: LevelEnemy[] = [];
  const jitter = () => Math.round((rand() - 0.5) * 26);

  const mk = (perch: Perch, type: EnemyType, extra: Partial<LevelEnemy> = {}): LevelEnemy => {
    const spec = ENEMIES[type];
    const scale = extra.scale ?? 1;
    const r = spec.radius * scale;
    const y = isFlying(type)
      ? Math.max(70, Math.min(500, perch.y - 150))
      : Math.max(60, perch.y - r - 1);
    return {
      x: clampX(perch.x + jitter()),
      y: Math.round(y),
      type,
      scale,
      ...extra,
    };
  };

  const takeGround = (i: number): Perch => ground[i % ground.length];

  switch (formation) {
    case 'basic': {
      mix.forEach((t, i) => enemies.push(mk(takeGround(i), t)));
      break;
    }

    case 'armouredFortress': {
      // Deepest, highest ground first — a stacked wall of defenders.
      mix.forEach((t, i) => enemies.push(mk(deepest[i % deepest.length], t)));
      break;
    }

    case 'artilleryLine': {
      // The back half of the battlefield, spread out and elevated.
      const rear = ground.slice(Math.floor(ground.length / 2)).reverse();
      mix.forEach((t, i) => {
        const role: EnemyAiRole | undefined = i % 2 === 0 ? 'sniper' : undefined;
        enemies.push(mk(rear.length ? rear[i % rear.length] : takeGround(i), t, { aiRole: role, scale: 1 }));
      });
      break;
    }

    case 'protectedCommander': {
      // Strongest unit rallies from the protected centre; shields ring it.
      const byStrength = [...mix].sort((a, b) => (ENEMIES[b].hp ?? 0) - (ENEMIES[a].hp ?? 0));
      const core = byStrength[0];
      const centre = ground[Math.floor(ground.length / 2)] ?? takeGround(0);
      enemies.push(mk(centre, core, { aiRole: 'commander', scale: 1.06 }));
      const ring = mix.filter((t) => t !== core).length ? mix.filter((t) => t !== core) : mix;
      ring.forEach((t, i) => {
        const p = ground[(i + 1) % ground.length] ?? centre;
        enemies.push(mk(p, t, { aiRole: i % 2 === 0 ? 'guardian' : undefined }));
      });
      break;
    }

    case 'hunterSquad': {
      // Fast chasers in the front lane, actively pressing the launcher.
      mix.forEach((t, i) => {
        const p = ground[i % Math.max(1, Math.ceil(ground.length / 2))] ?? takeGround(i);
        enemies.push(mk(p, t, { aiRole: 'hunter', patrolAmp: 34 + i * 6, patrolSpeed: 0.7 + i * 0.12 }));
      });
      break;
    }

    case 'repairNetwork': {
      // Engineers tucked behind the structure, mending everything around them.
      mix.forEach((t, i) => {
        const p = deepest[i % deepest.length];
        enemies.push(mk(p, t, { aiRole: i < Math.max(1, mix.length - 1) ? 'engineer' : undefined }));
      });
      break;
    }

    case 'flyingSwarm': {
      // Drones attacking from above / behind the defenders.
      const ft = flyingType(mix);
      mix.forEach((t, i) => {
        const p = ground[i % ground.length];
        enemies.push(mk({ x: p.x + (i % 2 === 0 ? 40 : -40), y: p.y - 60 }, isFlying(t) ? t : ft));
      });
      break;
    }

    case 'ambush': {
      // Concealed defenders massed on the rear edges, ready to lunge.
      const rear = ground.slice().reverse();
      mix.forEach((t, i) => {
        const p = rear[i % rear.length];
        enemies.push(mk({ x: p.x + (i % 2 === 0 ? 34 : -34), y: p.y }, t, { aiRole: 'scout' }));
      });
      break;
    }

    case 'mobileArmy': {
      // Patrolling defenders that shift between platforms.
      mix.forEach((t, i) => {
        const p = takeGround(i);
        enemies.push(mk(p, t, { patrolAmp: 44 + i * 8, patrolSpeed: 0.55 + i * 0.1 }));
      });
      break;
    }

    case 'multiDirectional': {
      // Simultaneous ground pressure from both flanks plus an air wing.
      mix.forEach((t, i) => {
        if (isFlying(t) || i % 3 === 2) {
          const p = takeGround(i);
          enemies.push(mk({ x: p.x, y: p.y - 70 }, isFlying(t) ? t : flyingType(mix)));
        } else {
          const p = i % 2 === 0 ? ground[i % Math.ceil(ground.length / 2)] : deepest[i % deepest.length];
          enemies.push(mk(p ?? takeGround(i), t, { aiRole: i % 2 === 0 ? 'hunter' : 'sniper' }));
        }
      });
      break;
    }

    case 'bossEscort': {
      // A strong core flanked by two escorts on either side.
      const centre = ground[Math.floor(ground.length / 2)] ?? takeGround(0);
      enemies.push(mk(centre, mix[0] ?? 'iron', { aiRole: 'commander' }));
      mix.slice(1).forEach((t, i) => {
        const p = ground[(i + 1) % ground.length] ?? centre;
        enemies.push(mk({ x: p.x + (i % 2 === 0 ? 60 : -60), y: p.y }, t));
      });
      break;
    }
  }

  // Progressive reinforcement ramp — later levels station extra sentries so the
  // pressure visibly climbs without ever inflating raw health.
  const extra = ctx.rampT >= 0.84 ? 2 : ctx.rampT >= 0.5 ? 1 : 0;
  for (let i = 0; i < extra; i++) {
    const t = mix[(mix.length - 1 - i + mix.length) % mix.length];
    const p = ground[(i * 3 + 1) % ground.length];
    enemies.push(mk({ x: p.x + (i % 2 === 0 ? -70 : 70), y: p.y }, t));
  }

  return enemies.slice(0, 9);
}
