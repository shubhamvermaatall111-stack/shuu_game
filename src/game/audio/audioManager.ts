import { soundEngine } from './soundEngine';
import { ELITE_BIRD_TYPES, ProjectileType } from '../types';

/** Named cinematic beats the AudioManager knows how to punctuate. */
export type CinematicCue = 'bossIntro' | 'bossPhase' | 'finisher' | 'victory' | 'defeat';

/**
 * PROJECT CHAOS AudioManager — the director that sits above the low-level
 * SoundEngine synth. It owns the "big beat" routing: elite-aware launch/ability
 * colour, named cinematic cue points (boss reveal, phase breaks, finishers) and
 * dynamic music ducking so the score breathes under the moment instead of
 * fighting it. All synthesis still funnels through the single SoundEngine so the
 * music bed and duck state stay in one place.
 */
class AudioManager {
  /** Route a launch cue, boosting elites so unlocked birds sound harder-hitting. */
  public launch(type: ProjectileType) {
    if (ELITE_BIRD_TYPES.includes(type)) soundEngine.duckMusic(0.5, 0.7);
    soundEngine.playLaunch(type);
  }

  /** Route a signature ability; elite abilities duck the score for extra impact. */
  public ability(type: ProjectileType) {
    if (ELITE_BIRD_TYPES.includes(type)) soundEngine.duckMusic(1.4, 0.5);
    soundEngine.playAbility(type);
  }

  /** Punctuate a named cinematic story beat with the right accent + duck window. */
  public cue(cue: CinematicCue) {
    switch (cue) {
      case 'bossIntro':
        soundEngine.duckMusic(2.6, 0.28);
        soundEngine.playExplosion(1.45);
        break;
      case 'bossPhase':
        soundEngine.duckMusic(1.0, 0.4);
        soundEngine.playExplosion(1.15);
        break;
      case 'finisher':
        // The kill itself already booms via playEnemyDefeat — just clear the bed.
        soundEngine.duckMusic(1.8, 0.3);
        break;
      case 'victory':
        soundEngine.duckMusic(2.2, 0.25);
        soundEngine.playVictory();
        break;
      case 'defeat':
        soundEngine.duckMusic(2.0, 0.3);
        soundEngine.playFailure();
        break;
    }
  }
}

export const audioManager = new AudioManager();
