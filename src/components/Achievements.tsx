import { ArrowLeft, Trophy, CheckCircle2, Lock } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/config/achievements';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../game/audio/soundEngine';

export function Achievements() {
  const { setScreen, achievements, stats } = useGameStore();
  const unlockedSet = new Set(achievements);

  return (
    <div
      className="overlay-layer"
      style={{
        justifyContent: 'flex-start',
        padding: '22px max(24px, env(safe-area-inset-right)) max(36px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left))',
        background: 'radial-gradient(circle at 50% 0%, #3b0764 0%, #050814 68%)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 1080, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button
              className="btn-secondary"
              onClick={() => {
                soundEngine.playUiClick();
                setScreen('menu');
              }}
            >
              <ArrowLeft size={16} /> MENU
            </button>
            <div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, letterSpacing: '0.08em' }}>
                ACHIEVEMENTS & STATS
              </h2>
              <p style={{ color: 'var(--text-dim)', fontSize: 14 }}>
                {achievements.length} / {ACHIEVEMENTS.length} Unlocked
              </p>
            </div>
          </div>
        </div>

        {/* Lifetime Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
          {[
            ['TOTAL SCORE', stats.totalScore.toLocaleString(), '#facc15'],
            ['BLOCKS SHATTERED', stats.totalBlocksDestroyed.toLocaleString(), '#38bdf8'],
            ['ENEMIES DEFEATED', stats.totalEnemiesDefeated.toLocaleString(), '#fb7185'],
            ['BOSSES TOPPLED', `${stats.totalBossesDefeated}`, '#c084fc'],
            ['MAX COMBO', `${stats.maxCombo}X`, '#34d399'],
            ['ABILITIES USED', `${stats.totalAbilitiesUsed}`, '#fb923c'],
          ].map(([label, val, col]) => (
            <div key={label} className="glass-panel" style={{ padding: 14, textAlign: 'center' }}>
              <div style={{ fontSize: 10, fontFamily: 'var(--font-display)', color: '#94a3b8' }}>{label}</div>
              <div style={{ fontSize: 22, fontFamily: 'var(--font-display)', fontWeight: 900, color: col, marginTop: 4 }}>{val}</div>
            </div>
          ))}
        </div>

        {/* Achievement Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 }}>
          {ACHIEVEMENTS.map((a) => {
            const done = unlockedSet.has(a.id);
            return (
              <div
                key={a.id}
                className="glass-panel"
                style={{
                  padding: 16,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  borderColor: done ? `${a.color}88` : 'rgba(148,163,184,0.18)',
                  opacity: done ? 1 : 0.65,
                }}
              >
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    background: done ? `${a.color}24` : 'rgba(30,41,59,0.7)',
                    border: `1px solid ${done ? a.color : 'rgba(148,163,184,0.28)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {done ? <Trophy size={22} color={a.color} /> : <Lock size={19} color="#64748b" />}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 800, color: done ? '#fff' : '#cbd5e1' }}>
                      {a.title}
                    </span>
                    {done && <CheckCircle2 size={16} color="#34d399" />}
                  </div>
                  <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 2 }}>{a.description}</div>
                  <div style={{ fontSize: 11, color: a.color, marginTop: 4, fontWeight: 700 }}>Reward: {a.rewardText}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
