import Phaser from 'phaser';
import { MaterialType } from '../types';
import { MATERIALS } from '../config/constants';

export function createParticleTextures(scene: Phaser.Scene) {
  // Soft glow circle
  if (!scene.textures.exists('fx_glow')) {
    const g = scene.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff, 1);
    g.fillCircle(16, 16, 16);
    g.generateTexture('fx_glow', 32, 32);
    g.destroy();
  }
  // Sharp spark diamond
  if (!scene.textures.exists('fx_spark')) {
    const g = scene.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff, 1);
    g.fillPoints(
      [
        { x: 10, y: 0 },
        { x: 20, y: 10 },
        { x: 10, y: 20 },
        { x: 0, y: 10 },
      ],
      true
    );
    g.generateTexture('fx_spark', 20, 20);
    g.destroy();
  }
  // Shard triangle
  if (!scene.textures.exists('fx_shard')) {
    const g = scene.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(0, 14, 9, 0, 18, 12);
    g.generateTexture('fx_shard', 18, 14);
    g.destroy();
  }
  // Shockwave ring — crisp thin core with soft outer halo
  if (!scene.textures.exists('fx_ring')) {
    const g = scene.make.graphics({ x: 0, y: 0 });
    g.lineStyle(12, 0xffffff, 0.16);
    g.strokeCircle(64, 64, 54);
    g.lineStyle(4, 0xffffff, 0.42);
    g.strokeCircle(64, 64, 54);
    g.lineStyle(1.8, 0xffffff, 0.92);
    g.strokeCircle(64, 64, 54);
    g.generateTexture('fx_ring', 128, 128);
    g.destroy();
  }
  // Smoke puff
  if (!scene.textures.exists('fx_smoke')) {
    const g = scene.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff, 0.75);
    g.fillCircle(24, 24, 22);
    g.fillStyle(0xe2e8f0, 0.55);
    g.fillCircle(16, 18, 14);
    g.generateTexture('fx_smoke', 48, 48);
    g.destroy();
  }
}

export class VfxManager {
  private scene: Phaser.Scene;
  private shakeEnabled = true;
  private active = new Set<Phaser.GameObjects.GameObject>();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  private track<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.active.add(obj);
    return obj;
  }

  private release(obj: Phaser.GameObjects.GameObject) {
    this.active.delete(obj);
    if (obj.active) obj.destroy();
  }

  /** Destroy every active transient VFX object (rings, flashes, particles, floating text). */
  public clearAll() {
    for (const obj of this.active) {
      this.scene.tweens.killTweensOf(obj);
      obj.destroy();
    }
    this.active.clear();
  }

  public setShakeEnabled(enabled: boolean) {
    this.shakeEnabled = enabled;
  }

  public shake(intensity = 0.008, duration = 180) {
    if (!this.shakeEnabled) return;
    this.scene.cameras.main.shake(duration, intensity);
  }

  public hitFlash(x: number, y: number, color = 0x00f0ff, radius = 26) {
    const flash = this.track(this.scene.add.image(x, y, 'fx_glow').setDepth(45));
    flash.setTint(color).setAlpha(0.75).setScale(radius / 16).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      scale: (radius / 16) * 1.75,
      duration: 180,
      ease: 'Quad.easeOut',
      onComplete: () => this.release(flash),
    });
  }

  public shockwave(x: number, y: number, maxRadius = 150, color = 0x00f0ff, duration = 340) {
    const ring = this.track(this.scene.add.image(x, y, 'fx_ring').setDepth(44));
    ring.setTint(color).setAlpha(0.85).setScale(0.16).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: ring,
      scale: maxRadius / 54,
      alpha: 0,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => this.release(ring),
    });

    const core = this.track(this.scene.add.image(x, y, 'fx_glow').setDepth(43));
    core.setTint(color).setAlpha(0.4).setScale(0.45).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: core,
      scale: maxRadius / 28,
      alpha: 0,
      duration: duration * 0.65,
      ease: 'Quad.easeOut',
      onComplete: () => this.release(core),
    });
  }

  public burstParticles(
    x: number,
    y: number,
    color: number,
    count = 14,
    speedMin = 90,
    speedMax = 320,
    texture: 'fx_spark' | 'fx_shard' | 'fx_glow' | 'fx_smoke' = 'fx_spark',
    gravityY = 420
  ) {
    const emitter = this.track(
      this.scene.add.particles(x, y, texture, {
        speed: { min: speedMin, max: speedMax },
        angle: { min: 0, max: 360 },
        scale: { start: texture === 'fx_smoke' ? 0.85 : 0.72, end: 0.05 },
        alpha: { start: texture === 'fx_smoke' ? 0.45 : 0.95, end: 0 },
        lifespan: { min: 260, max: 680 },
        gravityY,
        rotate: { min: 0, max: 360 },
        tint: color,
        blendMode: texture === 'fx_smoke' ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD,
        emitting: false,
      }).setDepth(42)
    );

    emitter.explode(count, 0, 0);
    this.scene.time.delayedCall(900, () => this.release(emitter));
  }

  public materialDestruction(x: number, y: number, material: MaterialType, sizeFactor = 1) {
    const spec = MATERIALS[material];
    const mainCol = Phaser.Display.Color.HexStringToColor(spec.color).color;
    const secCol = Phaser.Display.Color.HexStringToColor(spec.secondaryColor).color;

    const count = Math.round((material === 'glass' || material === 'crystal' ? 18 : 12) * sizeFactor);
    this.burstParticles(x, y, mainCol, count, 80, 340, 'fx_shard', 560);
    this.burstParticles(x, y, secCol, Math.round(count * 0.55), 50, 220, 'fx_spark', 280);
    if (material === 'wood' || material === 'stone') {
      this.burstParticles(x, y, 0x94a3b8, 6, 30, 120, 'fx_smoke', -40);
    }
    this.hitFlash(x, y, mainCol, 24 * sizeFactor);
  }

  public explosion(x: number, y: number, radius = 160, colorHex = '#fb923c') {
    const col = Phaser.Display.Color.HexStringToColor(colorHex).color;
    this.shockwave(x, y, radius, col, 400);
    this.shockwave(x, y, radius * 0.6, 0xfef08a, 260);
    this.burstParticles(x, y, col, 24, 120, 440, 'fx_spark', 260);
    this.burstParticles(x, y, 0xfef08a, 14, 90, 320, 'fx_glow', 160);
    this.burstParticles(x, y, 0x334155, 12, 40, 180, 'fx_smoke', -90);
    this.shake(Math.min(0.02, radius / 12000), 280);
  }

  public lightningArc(x1: number, y1: number, x2: number, y2: number, color = 0x60a5fa) {
    const g = this.track(this.scene.add.graphics().setDepth(50));
    g.setBlendMode(Phaser.BlendModes.ADD);

    const drawBolt = (alpha: number, width: number, boltColor: number) => {
      g.lineStyle(width, boltColor, alpha);
      g.beginPath();
      g.moveTo(x1, y1);
      const segments = 9;
      for (let i = 1; i < segments; i++) {
        const t = i / segments;
        const bx = Phaser.Math.Linear(x1, x2, t) + (Math.random() - 0.5) * 34;
        const by = Phaser.Math.Linear(y1, y2, t) + (Math.random() - 0.5) * 34;
        g.lineTo(bx, by);
      }
      g.lineTo(x2, y2);
      g.strokePath();
    };

    drawBolt(0.5, 8, color);
    drawBolt(0.95, 2.5, 0xffffff);
    this.hitFlash(x2, y2, color, 28);

    this.scene.tweens.add({
      targets: g,
      alpha: 0,
      duration: 240,
      onComplete: () => this.release(g),
    });
  }

  public floatingText(x: number, y: number, text: string, color = '#facc15', fontSize = 18) {
    const txt = this.track(
      this.scene.add
        .text(x, y, text, {
          fontFamily: 'Space Grotesk, Inter, sans-serif',
          fontSize: `${fontSize}px`,
          fontStyle: 'bold',
          color,
          stroke: '#040712',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(60)
    );

    this.scene.tweens.add({
      targets: txt,
      y: y - 54,
      scale: { from: 0.85, to: 1.05 },
      alpha: { from: 1, to: 0 },
      duration: 820,
      ease: 'Cubic.easeOut',
      onComplete: () => this.release(txt),
    });
  }

  public trailDot(x: number, y: number, color: number, radius = 7) {
    const dot = this.track(this.scene.add.image(x, y, 'fx_glow').setDepth(18));
    dot.setTint(color).setAlpha(0.7).setScale(radius / 16).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: dot,
      alpha: 0,
      scale: 0.08,
      duration: 340,
      onComplete: () => this.release(dot),
    });
  }
}
