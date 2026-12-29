import { useEffect } from 'react';
import { PhaserCanvas } from './components/PhaserCanvas';
import { MainMenu } from './components/MainMenu';
import { LevelSelection } from './components/LevelSelection';
import { ProjectileCollection } from './components/ProjectileCollection';
import { BirdLab } from './components/BirdLab';
import { DailyChallenge } from './components/DailyChallenge';
import { Achievements } from './components/Achievements';
import { Trophies } from './components/Trophies';
import { SettingsModal } from './components/SettingsModal';
import { GameHUD } from './components/GameHUD';
import { VictoryModal } from './components/VictoryModal';
import { FailureModal } from './components/FailureModal';
import { PauseMenu } from './components/PauseMenu';
import { buildBirdStages, useGameStore } from './store/gameStore';
import { gameBridge } from './game/bridge/gameBridge';
import { getDailyChallengeLevel, getLevelById } from './game/levels';
import { buildModeLevel } from './game/modes/gameModes';
import { Modes } from './components/Modes';
import { LandscapeGuard } from './components/LandscapeGuard';

export function App() {
  const {
    screen,
    currentLevelId,
    activeMode,
    settingsOpen,
    pauseOpen,
    settings,
    stats,
    loadout,
    setHud,
    recordProjectileFired,
    recordAbilityUsed,
    completeLevel,
    setPauseOpen,
  } = useGameStore();

  // Subscribe to Phaser bridge events
  useEffect(() => {
    gameBridge.subscribe({
      onHudUpdate: (snap) => setHud(snap),
      onProjectileFired: (type) => recordProjectileFired(type),
      onAbilityUsed: (type) => recordAbilityUsed(type),
      onLevelResult: (result) => {
        const levelDef = result.isArcade
          ? buildModeLevel(useGameStore.getState().activeMode)
          : result.isDaily
          ? getDailyChallengeLevel()
          : getLevelById(result.levelId);
        completeLevel(result, Boolean(levelDef.isBossLevel));
      },
      onReady: () => {
        gameBridge.setScreenShake(settings.screenShake);
        gameBridge.setTrajectoryLength(settings.trajectoryLength);
      },
    });
  }, [setHud, recordProjectileFired, recordAbilityUsed, completeLevel, settings.screenShake, settings.trajectoryLength]);

  // Keep the physics layer in sync with the player's bird evolution stages.
  useEffect(() => {
    gameBridge.setBirdStages(buildBirdStages(stats));
  }, [stats]);

  // Push the equipped elite-bird loadout so unlocked birds become bonus ammo.
  useEffect(() => {
    gameBridge.setLoadout(loadout);
  }, [loadout]);

  // Load level whenever entering playing screen or switching levelId
  useEffect(() => {
    if (screen !== 'playing') return;
    const lvl =
      activeMode === 'daily'
        ? getDailyChallengeLevel()
        : activeMode === 'campaign'
        ? getLevelById(currentLevelId)
        : buildModeLevel(activeMode);
    gameBridge.setScreenShake(settings.screenShake);
    gameBridge.setTrajectoryLength(settings.trajectoryLength);
    gameBridge.setBirdStages(buildBirdStages(useGameStore.getState().stats));
    // DIFFICULTY DIRECTOR: hand the physics layer the player's prior performance
    // on this exact campaign level so a struggling player is gently eased.
    const priorProgress =
      activeMode === 'campaign' ? useGameStore.getState().progress[currentLevelId] : undefined;
    gameBridge.setAssistSignal(
      priorProgress ? { attempts: priorProgress.attempts, bestAccuracy: priorProgress.bestAccuracy } : null
    );
    gameBridge.loadLevel(lvl);
  }, [screen, currentLevelId, activeMode, settings.screenShake, settings.trajectoryLength]);

  // Global keyboard shortcuts (Space = pause, R = restart, Escape = pause menu)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'playing') return;
      if (e.code === 'Space') {
        e.preventDefault();
        const next = !useGameStore.getState().pauseOpen;
        gameBridge.setPaused(next);
        setPauseOpen(next);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        const next = !useGameStore.getState().pauseOpen;
        gameBridge.setPaused(next);
        setPauseOpen(next);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        gameBridge.setPaused(false);
        setPauseOpen(false);
        gameBridge.restartLevel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, setPauseOpen]);

  const showCanvas = screen === 'playing' || screen === 'victory' || screen === 'failure';

  return (
    <div className="app-root">
      {showCanvas && <PhaserCanvas />}

      {screen === 'playing' && <GameHUD />}
      {screen === 'menu' && <MainMenu />}
      {screen === 'levels' && <LevelSelection />}
      {screen === 'collection' && <ProjectileCollection />}
      {screen === 'lab' && <BirdLab />}
      {screen === 'daily' && <DailyChallenge />}
      {screen === 'modes' && <Modes />}
      {screen === 'achievements' && <Achievements />}
      {screen === 'trophies' && <Trophies />}
      {screen === 'victory' && <VictoryModal />}
      {screen === 'failure' && <FailureModal />}
      {screen === 'playing' && pauseOpen && <PauseMenu />}
      {settingsOpen && <SettingsModal />}
      <LandscapeGuard />
    </div>
  );
}

export default App;
