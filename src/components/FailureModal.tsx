import { RotateCcw, Grid, AlertTriangle } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../game/audio/soundEngine';
import type { LevelResult } from '../game/types';

/**
 * Reports why the mission actually failed. The old copy always blamed remaining
 * targets, which is wrong for every objective except 'eliminate' — on a
 * generator / demolish / basket-gated level all defenders can be down and the
 * mission still fails, so we key the reason off the level's real objective.
 */
function failReason(result: LevelResult): string {
  const remaining = Math.max(0, result.enemiesTotal - result.enemiesDefeated);
  // Mandatory basket gate — no objective counts until the hoop is threaded.
  if ((result.swishCount ?? 1) === 0) {
    return 'The basket was never cleared — every mission needs a swish. Thread the hoop to bank the win!';
  }
  switch (result.objectiveKind) {
    case 'demolish':
      return `Structure only ${result.destructionPct}% wrecked — ${result.demolishPct ?? 60}% was required. Crush the supports!`;
    case 'generator':
      return 'Power generators still online. Shut every generator down to cut the grid!';
    case 'crystals':
      return `Only ${result.bonusCollected}/${result.bonusTotal} crystals collected. Sweep the whole arena!`;
    case 'rescue':
      return 'Your ally is still caged. Tear the cage apart to set them free!';
    case 'portal':
      return 'The exit portal never opened. Fly a shot through the portal!';
    case 'survive':
      return 'You were overrun before the timer ran out. Keep the launcher alive!';
    case 'protect':
      return 'The energy core was destroyed. Shield it from incoming fire!';
    default:
      return remaining > 0
        ? `${remaining} target(s) still active. Adjust your trajectory and trigger abilities mid-flight!`
        : 'Out of birds before the objective was met. Line up your next shot!';
  }
}

export function FailureModal() {
  const { lastResult, startLevel, startMode, activeMode, setScreen, isDailyMode } = useGameStore();
  if (!lastResult) return null;
  const isArcade = Boolean(lastResult.isArcade);

  return (
    <div className="overlay-layer" style={{ background: 'rgba(10, 4, 12, 0.78)', backdropFilter: 'blur(8px)', padding: 18 }}>
      <div
        className="glass-panel animate-slide-up"
        style={{
          maxWidth: 420,
          width: '100%',
          padding: '28px 24px',
          textAlign: 'center',
          borderColor: 'rgba(244,63,94,0.55)',
          boxShadow: '0 0 50px rgba(244,63,94,0.2)',
        }}
      >
        <AlertTriangle size={48} color="#fb7185" style={{ marginBottom: 10 }} />
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 900, color: '#fda4af', letterSpacing: '0.1em', marginBottom: 6 }}>
          MISSION FAILED
        </h2>
        <p style={{ color: '#cbd5e1', fontSize: 15, marginBottom: 20 }}>
          {failReason(lastResult)}
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 22 }}>
          <div style={{ padding: 10, borderRadius: 12, background: 'rgba(15,23,42,0.8)' }}>
            <div style={{ color: '#94a3b8', fontSize: 11 }}>SCORE</div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 19, color: '#fff' }}>
              {lastResult.score.toLocaleString()}
            </div>
          </div>
          <div style={{ padding: 10, borderRadius: 12, background: 'rgba(15,23,42,0.8)' }}>
            <div style={{ color: '#94a3b8', fontSize: 11 }}>DESTRUCTION</div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 19, color: '#fb923c' }}>
              {lastResult.destructionPct}%
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button
            className="btn-secondary"
            onClick={() => {
              soundEngine.playUiClick();
              setScreen(isArcade ? 'modes' : 'levels');
            }}
          >
            <Grid size={16} /> {isArcade ? 'MODES' : 'LEVELS'}
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              soundEngine.playUiClick();
              if (isArcade) startMode(activeMode);
              else startLevel(lastResult.levelId, isDailyMode);
            }}
          >
            <RotateCcw size={18} /> RETRY
          </button>
        </div>
      </div>
    </div>
  );
}
