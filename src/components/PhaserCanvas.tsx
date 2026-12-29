import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { BootScene } from '../game/scenes/BootScene';
import { GameScene } from '../game/scenes/GameScene';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../game/config/constants';
import { gameBridge } from '../game/bridge/gameBridge';

export function PhaserCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
      backgroundColor: '#050814',
      scale: {
        mode: Phaser.Scale.ENVELOP,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      physics: {
        default: 'matter',
        matter: {
          gravity: { x: 0, y: 1.15 },
          enableSleeping: false,
          positionIterations: 8,
          velocityIterations: 6,
          debug: false,
        },
      },
      scene: [BootScene, GameScene],
      render: {
        antialias: true,
        powerPreference: 'high-performance',
      },
    };

    const game = new Phaser.Game(config);
    gameRef.current = game;

    return () => {
      gameBridge.unregisterController();
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);

  return <div ref={containerRef} className="phaser-stage" aria-label="PROJECT CHAOS Game Canvas" />;
}
