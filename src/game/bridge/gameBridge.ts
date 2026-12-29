import { GameHudSnapshot, LevelDefinition, LevelResult, ProjectileType } from '../types';
import type { AssistSignal } from '../systems/difficultyDirector';

export interface GameController {
  loadLevel: (level: LevelDefinition) => void;
  restartLevel: () => void;
  togglePause: () => void;
  setPaused: (paused: boolean) => void;
  triggerAbility: () => void;
  adjustZoom: (delta: number) => void;
  resetCamera: () => void;
  selectNextProjectile?: () => void;
  setScreenShake: (enabled: boolean) => void;
  setTrajectoryLength: (len: number) => void;
  /** Push the player's per-bird evolution stages so the physics uses them. */
  setBirdStages?: (stages: Record<string, number>) => void;
  /** Push the player's equipped elite-bird loadout (bonus ammo each level). */
  setLoadout?: (birds: ProjectileType[]) => void;
  /** Push the player's prior performance on the level about to be played. */
  setAssistSignal?: (signal: AssistSignal | null) => void;
}

class GameBridge {
  private controller: GameController | null = null;
  private onHudUpdate: ((snap: GameHudSnapshot) => void) | null = null;
  private onLevelResult: ((result: LevelResult) => void) | null = null;
  private onAbilityUsed: ((type: ProjectileType) => void) | null = null;
  private onProjectileFired: ((type: ProjectileType) => void) | null = null;
  private onReady: (() => void) | null = null;
  private pendingLevel: LevelDefinition | null = null;
  private assistSignal: AssistSignal | null = null;

  public registerController(ctrl: GameController) {
    this.controller = ctrl;
    if (this.assistSignal) ctrl.setAssistSignal?.(this.assistSignal);
    this.onReady?.();
    if (this.pendingLevel) {
      const lvl = this.pendingLevel;
      this.pendingLevel = null;
      ctrl.loadLevel(lvl);
    }
  }

  public unregisterController() {
    this.controller = null;
  }

  public subscribe(handlers: {
    onHudUpdate?: (snap: GameHudSnapshot) => void;
    onLevelResult?: (result: LevelResult) => void;
    onAbilityUsed?: (type: ProjectileType) => void;
    onProjectileFired?: (type: ProjectileType) => void;
    onReady?: () => void;
  }) {
    this.onHudUpdate = handlers.onHudUpdate ?? null;
    this.onLevelResult = handlers.onLevelResult ?? null;
    this.onAbilityUsed = handlers.onAbilityUsed ?? null;
    this.onProjectileFired = handlers.onProjectileFired ?? null;
    this.onReady = handlers.onReady ?? null;
  }

  public emitHud(snap: GameHudSnapshot) {
    this.onHudUpdate?.(snap);
  }

  public emitResult(result: LevelResult) {
    this.onLevelResult?.(result);
  }

  public emitAbilityUsed(type: ProjectileType) {
    this.onAbilityUsed?.(type);
  }

  public emitProjectileFired(type: ProjectileType) {
    this.onProjectileFired?.(type);
  }

  public loadLevel(level: LevelDefinition) {
    if (this.controller) {
      this.controller.loadLevel(level);
    } else {
      this.pendingLevel = level;
    }
  }

  public restartLevel() {
    this.controller?.restartLevel();
  }

  public togglePause() {
    this.controller?.togglePause();
  }

  public setPaused(paused: boolean) {
    this.controller?.setPaused(paused);
  }

  public triggerAbility() {
    this.controller?.triggerAbility();
  }

  public adjustZoom(delta: number) {
    this.controller?.adjustZoom(delta);
  }

  public resetCamera() {
    this.controller?.resetCamera();
  }

  public setScreenShake(enabled: boolean) {
    this.controller?.setScreenShake(enabled);
  }

  public setTrajectoryLength(len: number) {
    this.controller?.setTrajectoryLength(len);
  }

  public setBirdStages(stages: Record<string, number>) {
    this.controller?.setBirdStages?.(stages);
  }

  public setLoadout(birds: ProjectileType[]) {
    this.controller?.setLoadout?.(birds);
  }

  public setAssistSignal(signal: AssistSignal | null) {
    this.assistSignal = signal;
    this.controller?.setAssistSignal?.(signal);
  }
}

export const gameBridge = new GameBridge();
