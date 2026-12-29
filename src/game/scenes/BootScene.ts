import Phaser from 'phaser';
import { ENEMIES, MATERIALS, PROJECTILE_LIST, WORLD_LIST } from '../config/constants';
import { createParticleTextures } from '../effects/vfx';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    // Load projectiles
    for (const p of PROJECTILE_LIST) {
      this.load.image(`proj_${p.id}`, p.asset);
    }

    // Load enemies
    for (const e of Object.values(ENEMIES)) {
      this.load.image(`enemy_${e.id}`, e.asset);
    }

    // Load block material textures
    for (const m of Object.values(MATERIALS)) {
      this.load.image(`mat_${m.id}`, m.asset);
    }

    // Load launcher sprite
    this.load.image('launcher_base', './assets/launcher/launcher-base.png');

    // Load all 10 world backgrounds
    for (const w of WORLD_LIST) {
      this.load.image(`bg_world_${w.id}`, w.bgAsset);
    }

    // Gracefully handle any missing optional background/asset without crashing
    this.load.on('loaderror', (fileObj: Phaser.Loader.File) => {
      // Fallback textures are created in create() for any missing key
      void fileObj;
    });
  }

  create() {
    createParticleTextures(this);
    this.ensureFallbackTextures();
    this.scene.start('GameScene');
  }

  private ensureFallbackTextures() {
    // Only generate a procedural fallback texture if a PNG failed to load
    for (const p of PROJECTILE_LIST) {
      const key = `proj_${p.id}`;
      if (!this.textures.exists(key) || this.textures.get(key).key === '__MISSING') {
        const g = this.make.graphics({ x: 0, y: 0 });
        const c = Phaser.Display.Color.HexStringToColor(p.color).color;
        const sc = Phaser.Display.Color.HexStringToColor(p.secondaryColor).color;
        g.fillStyle(0x0b1224, 1);
        g.fillCircle(48, 48, 44);
        g.fillStyle(c, 1);
        g.fillCircle(48, 48, 36);
        g.fillStyle(sc, 0.75);
        g.fillCircle(38, 38, 16);
        g.fillStyle(0xffffff, 0.95);
        g.fillEllipse(38, 46, 14, 9);
        g.fillEllipse(60, 46, 14, 9);
        g.generateTexture(key, 96, 96);
        g.destroy();
      }
    }

    for (const e of Object.values(ENEMIES)) {
      const key = `enemy_${e.id}`;
      if (!this.textures.exists(key) || this.textures.get(key).key === '__MISSING') {
        const g = this.make.graphics({ x: 0, y: 0 });
        const c = Phaser.Display.Color.HexStringToColor(e.color).color;
        g.fillStyle(0x0b1224, 1);
        g.fillRoundedRect(4, 8, 88, 80, 22);
        g.fillStyle(c, 1);
        g.fillRoundedRect(10, 14, 76, 68, 18);
        g.fillStyle(0x0f172a, 1);
        g.fillRoundedRect(18, 30, 60, 24, 8);
        g.fillStyle(0xfef08a, 1);
        g.fillCircle(35, 42, 7);
        g.fillCircle(61, 42, 7);
        g.generateTexture(key, 96, 96);
        g.destroy();
      }
    }

    for (const m of Object.values(MATERIALS)) {
      const key = `mat_${m.id}`;
      if (!this.textures.exists(key) || this.textures.get(key).key === '__MISSING') {
        const g = this.make.graphics({ x: 0, y: 0 });
        const c = Phaser.Display.Color.HexStringToColor(m.color).color;
        const sc = Phaser.Display.Color.HexStringToColor(m.secondaryColor).color;
        g.fillStyle(sc, 1);
        g.fillRoundedRect(0, 0, 128, 128, 10);
        g.fillStyle(c, 1);
        g.fillRoundedRect(6, 6, 116, 116, 8);
        g.lineStyle(4, 0xffffff, 0.25);
        g.strokeRoundedRect(12, 12, 104, 104, 6);
        g.lineStyle(3, sc, 0.65);
        if (m.id === 'wood') {
          g.lineBetween(10, 42, 118, 42);
          g.lineBetween(10, 84, 118, 84);
        } else if (m.id === 'glass' || m.id === 'crystal') {
          g.lineBetween(18, 110, 110, 18);
          g.lineBetween(18, 72, 72, 18);
        } else if (m.id === 'metal' || m.id === 'alloy') {
          g.fillStyle(0xe2e8f0, 0.7);
          for (const [rx, ry] of [[18, 18], [110, 18], [18, 110], [110, 110]]) {
            g.fillCircle(rx, ry, 5);
          }
        }
        g.generateTexture(key, 128, 128);
        g.destroy();
      }
    }

    if (!this.textures.exists('launcher_base') || this.textures.get('launcher_base').key === '__MISSING') {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x1e293b, 1);
      g.fillRoundedRect(38, 118, 84, 34, 10);
      g.fillStyle(0x334155, 1);
      g.fillRoundedRect(54, 42, 18, 86, 8);
      g.fillRoundedRect(88, 42, 18, 86, 8);
      g.fillStyle(0x00f0ff, 0.9);
      g.fillCircle(63, 38, 9);
      g.fillCircle(97, 38, 9);
      g.generateTexture('launcher_base', 160, 160);
      g.destroy();
    }
  }
}
