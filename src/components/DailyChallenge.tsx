import { ArrowLeft, Calendar, Flame, Play, CheckCircle2 } from 'lucide-react';
import { getDailyChallengeLevel } from '../game/levels';
import { PROJECTILES, WORLDS } from '../game/config/constants';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../game/audio/soundEngine';

export function DailyChallenge() {
  const { setScreen, startLevel, stats, isDailyCompletedToday } = useGameStore();
  const daily = getDailyChallengeLevel();
  const world = WORLDS[daily.worldId];
  const completed = isDailyCompletedToday();

  return (
    <div
      className="overlay-layer"
      style={{
        padding: 24,
        background: `linear-gradient(180deg, rgba(5,8,20,0.78), rgba(5,8,20,0.95)), url(${world.bgAsset}) center/cover no-repeat`,
      }}
    >
      <div className="glass-panel animate-slide-up" style={{ maxWidth: 580, width: '100%', padding: 28, borderColor: `${world.themeColor}66` }}>
        <button
          className="btn-secondary"
          style={{ marginBottom: 18, padding: '8px 14px', fontSize: 12 }}
          onClick={() => {
            soundEngine.playUiClick();
            setScreen('menu');
          }}
        >
          <ArrowLeft size={14} /> MENU
        </button>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Calendar size={26} color="#ff3dc8" />
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 11, color: '#ff3dc8', letterSpacing: '0.18em' }}>
                DAILY ANOMALY
              </div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 900 }}>{daily.name}</h2>
            </div>
          </div>

          <div className="hud-pill" style={{ borderColor: 'rgba(251,146,60,0.45)' }}>
            <Flame size={18} color="#fb923c" />
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800 }}>{stats.dailyStreak} DAY STREAK</span>
          </div>
        </div>

        <p style={{ color: '#cbd5e1', fontSize: 15, margin: '14px 0 18px' }}>
          Sector hosted inside <strong style={{ color: world.themeColor }}>{world.name}</strong> ({world.mechanicTag}).
          Includes {daily.enemies.length} fortified targets and {daily.blocks.length} destructible blocks.
        </p>

        <div style={{ marginBottom: 20 }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 11, color: '#94a3b8', marginBottom: 8 }}>
            ISSUED LOADOUT
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {daily.projectiles.map((p, i) => {
              const spec = PROJECTILES[p];
              return (
                <div
                  key={`${p}_${i}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    borderRadius: 12,
                    border: `1px solid ${spec.color}66`,
                    background: 'rgba(15,23,42,0.85)',
                  }}
                >
                  <img src={spec.asset} alt={spec.name} style={{ width: 26, height: 26 }} />
                  <span style={{ fontSize: 12, fontWeight: 700, color: spec.color }}>{spec.shortName}</span>
                </div>
              );
            })}
          </div>
        </div>

        {completed && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#34d399', marginBottom: 14, fontWeight: 700 }}>
            <CheckCircle2 size={18} /> Completed today! You can replay for a higher score.
          </div>
        )}

        <button
          className="btn-primary"
          style={{ width: '100%', padding: 15 }}
          onClick={() => {
            soundEngine.playUiClick();
            startLevel(9999, true);
          }}
        >
          <Play size={20} fill="#030712" /> {completed ? 'REPLAY DAILY STRIKE' : 'LAUNCH DAILY STRIKE'}
        </button>
      </div>
    </div>
  );
}
