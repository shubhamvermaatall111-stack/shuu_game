import Phaser from 'phaser';
import type { WorldId } from '../types';
import { GROUND_Y, WORLD_WIDTH } from '../config/constants';
import { mulberry32 } from '../levels/worldBuilders';

/**
 * PROJECT CHAOS — Subtle Atmospheric Parallax Layer.
 *
 * Designed to complement high-resolution illustrated world backdrops without
 * obscuring them with primitive geometry. Adds restrained depth via:
 *   • faint angled atmospheric light shafts
 *   • soft drifting ground-line mist/haze
 *   • subtle ambient spark motes near the horizon deck
 */

export interface ParallaxOptions {
  worldId: WorldId;
  levelId: number;
  palette: { theme: number; wash: number; deep: number };
}

interface Haze {
  img: Phaser.GameObjects.Image;
  vx: number;
}

const PAD = 320;
const SPAN = WORLD_WIDTH + PAD * 2;
const TOP = -220;

export class ParallaxEnvironment {
  private scene: Phaser.Scene;
  private rnd: () => number;
  private parts: Phaser.GameObjects.GameObject[] = [];
  private haze: Haze[] = [];
  private sparkEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private sparkTimer = 2.4;
  private sparkXs: number[] = [];

  constructor(scene: Phaser.Scene, opts: ParallaxOptions) {
    this.scene = scene;
    this.rnd = mulberry32(((opts.levelId * 2654435761) ^ (opts.worldId * 40503) ^ 0x9e3779b9) >>> 0);
    this.build(opts);
  }

  private mix(a: number, b: number, t: number): number {
    const ca = Phaser.Display.Color.IntegerToColor(a);
    const cb = Phaser.Display.Color.IntegerToColor(b);
    return Phaser.Display.Color.GetColor(
      Math.round(Phaser.Math.Linear(ca.red, cb.red, t)),
      Math.round(Phaser.Math.Linear(ca.green, cb.green, t)),
      Math.round(Phaser.Math.Linear(ca.blue, cb.blue, t))
    );
  }

  private g(depth: number, sfX: number): Phaser.GameObjects.Graphics {
    const gfx = this.scene.add.graphics();
    gfx.setDepth(depth).setScrollFactor(sfX, 1);
    this.parts.push(gfx);
    return gfx;
  }

  private build(opts: ParallaxOptions) {
    const { theme, wash, deep } = opts.palette;
    const horizon = GROUND_Y + 6;

    // 1. Subtle angled atmospheric light shafts (low opacity, no harsh edges)
    for (let i = 0; i < 2; i++) {
      const gfx = this.g(2.2, 0.14);
      gfx.setBlendMode(Phaser.BlendModes.ADD);
      const bx = 260 + this.rnd() * (WORLD_WIDTH - 520);
      const topW = 140 + this.rnd() * 180;
      gfx.fillStyle(this.mix(theme, 0xffffff, 0.6), 0.025);
      gfx.fillTriangle(bx, TOP, bx + topW, TOP, bx - 220, horizon + 40);
      gfx.setAlpha(0.55);
      this.scene.tweens.add({
        targets: gfx,
        alpha: 1,
        duration: 4200 + this.rnd() * 2800,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // 2. Soft low-lying ground mist along the horizon deck
    for (let i = 0; i < 3; i++) {
      const img = this.scene.add
        .image(-PAD + this.rnd() * SPAN, horizon - 28 + i * 32, 'fx_glow')
        .setDepth(3.1)
        .setScrollFactor(0.88, 1)
        .setDisplaySize(1600 + this.rnd() * 600, 120 + this.rnd() * 70)
        .setTint(this.mix(deep, wash, 0.35))
        .setAlpha(0.04 + this.rnd() * 0.03)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.parts.push(img);
      this.haze.push({ img, vx: (6 + this.rnd() * 14) * (this.rnd() > 0.5 ? 1 : -1) });
    }

    // 3. Restrained distant ambient sparks near the deck line
    for (let i = 0; i < 4; i++) this.sparkXs.push(380 + this.rnd() * (WORLD_WIDTH - 560));
    this.sparkEmitter = this.scene.add
      .particles(0, 0, 'fx_spark', {
        speed: { min: 25, max: 110 },
        angle: { min: 220, max: 320 },
        scale: { start: 0.32, end: 0 },
        alpha: { start: 0.55, end: 0 },
        lifespan: { min: 320, max: 700 },
        gravityY: 360,
        rotate: { min: 0, max: 360 },
        tint: this.mix(theme, 0xffffff, 0.5),
        blendMode: Phaser.BlendModes.ADD,
        emitting: false,
      })
      .setDepth(2.8);
  }

  public update(dt: number) {
    if (dt <= 0) return;

    for (const h of this.haze) {
      h.img.x += h.vx * dt;
      if (h.img.x - 900 > WORLD_WIDTH + PAD) h.img.x = -PAD;
      else if (h.img.x + 900 < -PAD) h.img.x = WORLD_WIDTH + PAD;
    }

    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0 && this.sparkEmitter) {
      this.sparkTimer = 2.8 + this.rnd() * 3.8;
      const x = this.sparkXs[Math.floor(this.rnd() * this.sparkXs.length)];
      const y = GROUND_Y - 18 - this.rnd() * 120;
      this.sparkEmitter.explode(3 + Math.floor(this.rnd() * 3), x, y);
    }
  }

  public destroy() {
    this.scene.tweens.killTweensOf(this.parts);
    for (const p of this.parts) p.destroy();
    this.parts = [];
    for (const h of this.haze) h.img.destroy();
    this.haze = [];
    this.sparkEmitter?.destroy();
    this.sparkEmitter = null;
  }
}
