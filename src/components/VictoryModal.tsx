import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ArrowRight, RotateCcw, Grid, Trophy, Gem, Award, Sparkles } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { ACHIEVEMENTS } from '../game/config/achievements';
import { PROJECTILES } from '../game/config/constants';
import { StarBadge } from './StarBadge';
import { soundEngine } from '../game/audio/soundEngine';

export function VictoryModal() {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const { lastResult, recentAchievements, recentRewards, clearRecentRewards, startLevel, startMode, activeMode, setScreen, isDailyMode } = useGameStore();

  useEffect(() => {
    if (!cardRef.current) return;
    gsap.fromTo(cardRef.current, { opacity: 0, scale: 0.86, y: 24 }, { opacity: 1, scale: 1, y: 0, duration: 0.42, ease: 'back.out(1.6)' });
  }, []);

  if (!lastResult) return null;

  const isArcade = Boolean(lastResult.isArcade);
  const hasNext = !isDailyMode && !isArcade && lastResult.levelId < 105;

  const chaosLabel =
    lastResult.chaosScore >= 900 ? 'APOCALYPSE'
    : lastResult.chaosScore >= 500 ? 'DEVASTATION'
    : lastResult.chaosScore >= 250 ? 'RAMPAGE'
    : lastResult.chaosScore >= 100 ? 'UNREST'
    : lastResult.chaosScore >= 30 ? 'CHAOS'
    : 'CALM';
  const chaosColor =
    chaosLabel === 'APOCALYPSE' ? '#ef4444'
    : chaosLabel === 'DEVASTATION' ? '#f97316'
    : chaosLabel === 'RAMPAGE' ? '#facc15'
    : chaosLabel === 'UNREST' ? '#a78bfa'
    : chaosLabel === 'CHAOS' ? '#38bdf8'
    : '#64748b';

  return (
    <div
      className="overlay-layer"
      style={{
        background: 'rgba(3, 6, 18, 0.72)',
        backdropFilter: 'blur(8px)',
        // compact vertical padding on short landscape phones, full safe-area on the sides
        padding:
          'clamp(10px, 2.4vh, 18px) max(18px, env(safe-area-inset-right)) clamp(10px, 2.4vh, 18px) max(18px, env(safe-area-inset-left))',
      }}
    >
      <div
        ref={cardRef}
        className="glass-panel score-card"
        style={{
          maxWidth: 460,
          width: '100%',
          padding: 'clamp(16px, 3.4vh, 28px) clamp(16px, 4.5vw, 26px)',
          textAlign: 'center',
          borderColor: 'rgba(250,204,21,0.55)',
          boxShadow: '0 0 60px rgba(0,240,255,0.22), 0 24px 60px rgba(0,0,0,0.65)',
        }}
      >
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 12, color: '#00f0ff', letterSpacing: '0.2em', marginBottom: 4 }}>
          {isArcade ? 'ARCADE MODE CLEARED' : isDailyMode ? 'DAILY ANOMALY CLEARED' : 'SECTOR DOMINATED'}
        </div>
        <h2 className="neon-title" style={{ fontSize: 'clamp(22px, 7vh, 34px)', marginBottom: 'clamp(8px, 1.6vh, 14px)' }}>
          VICTORY!
        </h2>

        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 'clamp(10px, 2vh, 18px)' }}>
          <StarBadge stars={lastResult.stars} size={42} />
        </div>

        <div
          style={{
            padding: 'clamp(9px, 1.8vh, 14px) clamp(10px, 2.5vw, 16px)',
            borderRadius: 14,
            background: 'rgba(0,0,0,0.34)',
            border: '1px solid rgba(148,163,184,0.2)',
            marginBottom: 'clamp(10px, 2vh, 16px)',
          }}
        >
          <div style={{ fontSize: 12, color: '#94a3b8', fontFamily: 'var(--font-display)' }}>FINAL SCORE</div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(24px, 8vh, 36px)', fontWeight: 900, color: '#fef08a', lineHeight: 1.15 }}>
            {lastResult.score.toLocaleString()}
          </div>
          {lastResult.isNewBest && (
            <span style={{ fontSize: 11, color: '#34d399', fontFamily: 'var(--font-display)', letterSpacing: '0.12em' }}>
              ★ NEW PERSONAL BEST
            </span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'clamp(7px, 1.5vh, 10px)', marginBottom: 'clamp(10px, 2vh, 16px)', fontSize: 13 }}>
          <div style={{ padding: 'clamp(7px, 1.6vh, 10px)', borderRadius: 11, background: 'rgba(15,23,42,0.75)' }}>
            <div style={{ color: '#94a3b8', fontSize: 11 }}>DESTRUCTION</div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, color: '#38bdf8' }}>
              {lastResult.destructionPct}%
            </div>
          </div>
          <div style={{ padding: 'clamp(7px, 1.6vh, 10px)', borderRadius: 11, background: 'rgba(15,23,42,0.75)' }}>
            <div style={{ color: '#94a3b8', fontSize: 11 }}>ACCURACY</div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, color: '#34d399' }}>
              {lastResult.accuracy}%
            </div>
          </div>
          <div style={{ padding: 'clamp(7px, 1.6vh, 10px)', borderRadius: 11, background: 'rgba(15,23,42,0.75)' }}>
            <div style={{ color: '#94a3b8', fontSize: 11 }}>AMMO BONUS</div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 17, color: '#facc15' }}>
              +{lastResult.projectilesLeftBonus.toLocaleString()}
            </div>
          </div>
          <div style={{ padding: 'clamp(7px, 1.6vh, 10px)', borderRadius: 11, background: 'rgba(15,23,42,0.75)' }}>
            <div style={{ color: '#94a3b8', fontSize: 11 }}>MAX COMBO</div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, color: '#c084fc' }}>
              {lastResult.maxCombo}X
            </div>
          </div>
          <div style={{ padding: 'clamp(7px, 1.6vh, 10px)', borderRadius: 11, background: 'rgba(15,23,42,0.75)' }}>
            <div style={{ color: '#94a3b8', fontSize: 11 }}>CHAOS SCORE</div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, color: chaosColor }}>
              {lastResult.chaosScore.toLocaleString()}
            </div>
            <div style={{ fontSize: 9, fontFamily: 'var(--font-display)', letterSpacing: '0.1em', color: chaosColor }}>
              {chaosLabel}
            </div>
          </div>
          <div style={{ padding: 'clamp(7px, 1.6vh, 10px)', borderRadius: 11, background: 'rgba(15,23,42,0.75)' }}>
            <div style={{ color: '#94a3b8', fontSize: 11 }}>ENEMIES DOWN</div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, color: '#fb7185' }}>
              {lastResult.enemiesDefeated}/{lastResult.enemiesTotal}
            </div>
          </div>
        </div>

        {lastResult.bonusTotal > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13, color: '#67e8f9', marginBottom: 14 }}>
            <Gem size={15} /> Relics Collected: {lastResult.bonusCollected}/{lastResult.bonusTotal}
          </div>
        )}

        {recentAchievements.length > 0 && (
          <div style={{ marginBottom: 16, padding: 10, borderRadius: 12, background: 'rgba(250,204,21,0.12)', border: '1px solid rgba(250,204,21,0.4)' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 11, color: '#facc15', marginBottom: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Trophy size={13} /> ACHIEVEMENT UNLOCKED
            </div>
            {recentAchievements.map((id) => {
              const def = ACHIEVEMENTS.find((a) => a.id === id);
              return def ? (
                <div key={id} style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{def.title}</div>
              ) : null;
            })}
          </div>
        )}

        {recentRewards && (recentRewards.birds.length > 0 || recentRewards.trophies.length > 0) && (
          <div
            style={{
              marginBottom: 16,
              padding: 12,
              borderRadius: 12,
              background: 'linear-gradient(135deg, rgba(240,171,252,0.16), rgba(0,240,255,0.12))',
              border: '1px solid rgba(240,171,252,0.5)',
            }}
          >
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 11, color: '#f0abfc', marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, letterSpacing: '0.1em' }}>
              <Sparkles size={13} /> REWARDS EARNED
            </div>
            {recentRewards.birds.map((b) => {
              const spec = PROJECTILES[b];
              return (
                <div key={b} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 4 }}>
                  <img src={spec.asset} alt={spec.name} style={{ width: 26, height: 26, objectFit: 'contain' }} />
                  <span style={{ fontSize: 13, fontWeight: 800, color: spec.color }}>{spec.name}</span>
                  <span style={{ fontSize: 11, color: '#e2e8f0' }}>BIRD UNLOCKED</span>
                </div>
              );
            })}
            {recentRewards.trophies.map((t) => (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 3 }}>
                <Award size={15} color={t.color} />
                <span style={{ fontSize: 13, fontWeight: 700, color: t.color }}>{t.title}</span>
              </div>
            ))}
            <button
              className="btn-secondary"
              style={{ marginTop: 8, width: '100%', justifyContent: 'center', fontSize: 11, padding: '6px 10px' }}
              onClick={() => clearRecentRewards()}
            >
              DISMISS
            </button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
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
            className="btn-secondary"
            onClick={() => {
              soundEngine.playUiClick();
              if (isArcade) startMode(activeMode);
              else startLevel(lastResult.levelId, isDailyMode);
            }}
          >
            <RotateCcw size={16} /> REPLAY
          </button>
          {hasNext && (
            <button
              className="btn-primary"
              onClick={() => {
                soundEngine.playUiClick();
                startLevel(lastResult.levelId + 1);
              }}
            >
              NEXT <ArrowRight size={18} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
