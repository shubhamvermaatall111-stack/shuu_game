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

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public setShakeEnabled(enabled: boolean) {
    this.shakeEnabled = enabled;
  }

  public shake(intensity = 0.008, duration = 180) {
    if (!this.shakeEnabled) return;
    this.scene.cameras.main.shake(duration, intensity);
  }

  public hitFlash(x: number, y: number, color = 0x00f0ff, radius = 36) {
    const flash = this.scene.add.image(x, y, 'fx_glow').setDepth(45);
    flash.setTint(color).setAlpha(0.9).setScale(radius / 16).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      scale: (radius / 16) * 2.1,
      duration: 180,
      ease: 'Quad.easeOut',
      onComplete: () => flash.destroy(),
    });
  }

  public shockwave(x: number, y: number, maxRadius = 180, color = 0x00f0ff, duration = 380) {
    const ring = this.scene.add.image(x, y, 'fx_ring').setDepth(44);
    ring.setTint(color).setAlpha(0.95).setScale(0.18).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: ring,
      scale: maxRadius / 54,
      alpha: 0,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    const core = this.scene.add.image(x, y, 'fx_glow').setDepth(43);
    core.setTint(color).setAlpha(0.55).setScale(0.6).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: core,
      scale: maxRadius / 24,
      alpha: 0,
      duration: duration * 0.72,
      ease: 'Quad.easeOut',
      onComplete: () => core.destroy(),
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
    const emitter = this.scene.add.particles(x, y, texture, {
      speed: { min: speedMin, max: speedMax },
      angle: { min: 0, max: 360 },
      scale: { start: texture === 'fx_smoke' ? 0.85 : 0.75, end: 0.05 },
      alpha: { start: texture === 'fx_smoke' ? 0.5 : 1, end: 0 },
      lifespan: { min: 280, max: 720 },
      gravityY,
      rotate: { min: 0, max: 360 },
      tint: color,
      blendMode: texture === 'fx_smoke' ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD,
      emitting: false,
    }).setDepth(42);

    emitter.explode(count, 0, 0);
    this.scene.time.delayedCall(900, () => emitter.destroy());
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
    this.hitFlash(x, y, mainCol, 30 * sizeFactor);
  }

  public explosion(x: number, y: number, radius = 180, colorHex = '#fb923c') {
    const col = Phaser.Display.Color.HexStringToColor(colorHex).color;
    this.shockwave(x, y, radius, col, 420);
    this.shockwave(x, y, radius * 0.65, 0xfef08a, 280);
    this.burstParticles(x, y, col, 28, 120, 480, 'fx_spark', 260);
    this.burstParticles(x, y, 0xfef08a, 18, 90, 360, 'fx_glow', 160);
    this.burstParticles(x, y, 0x334155, 14, 40, 190, 'fx_smoke', -90);
    this.shake(Math.min(0.022, radius / 11000), 300);
  }

  public lightningArc(x1: number, y1: number, x2: number, y2: number, color = 0x60a5fa) {
    const g = this.scene.add.graphics().setDepth(50);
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

    drawBolt(0.55, 10, color);
    drawBolt(1, 3.2, 0xffffff);
    this.hitFlash(x2, y2, color, 42);

    this.scene.tweens.add({
      targets: g,
      alpha: 0,
      duration: 260,
      onComplete: () => g.destroy(),
    });
  }

  public floatingText(x: number, y: number, text: string, color = '#facc15', fontSize = 24) {
    const txt = this.scene.add
      .text(x, y, text, {
        fontFamily: 'Orbitron, sans-serif',
        fontSize: `${fontSize}px`,
        fontStyle: 'bold',
        color,
        stroke: '#040712',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(60);

    this.scene.tweens.add({
      targets: txt,
      y: y - 72,
      scale: { from: 0.7, to: 1.15 },
      alpha: { from: 1, to: 0 },
      duration: 950,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  public trailDot(x: number, y: number, color: number, radius = 8) {
    const dot = this.scene.add.image(x, y, 'fx_glow').setDepth(18);
    dot.setTint(color).setAlpha(0.75).setScale(radius / 16).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: dot,
      alpha: 0,
      scale: 0.08,
      duration: 380,
      onComplete: () => dot.destroy(),
    });
  }
}
