import { ArrowLeft, Award, Lock, CheckCircle2, Crosshair, Skull } from 'lucide-react';
import { PROJECTILES, PROJECTILE_LIST } from '../game/config/constants';
import { ELITE_BIRD_TYPES } from '../game/types';
import { BIRD_UNLOCKS, bossTrophy, worldTrophy } from '../game/systems/rewardSystem';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../game/audio/soundEngine';

interface TrophyCardData {
  id: string;
  title: string;
  description: string;
  color: string;
  icon: 'world' | 'boss';
}

export function Trophies() {
  const { setScreen, trophies, isBirdUnlocked } = useGameStore();
  const ownedTrophies = new Set(trophies);

  const allTrophies: TrophyCardData[] = [];
  for (let w = 1; w <= 10; w++) {
    const boss = bossTrophy(w);
    const world = worldTrophy(w);
    allTrophies.push({ ...boss, icon: 'boss' });
    allTrophies.push({ ...world, icon: 'world' });
  }
  const earnedCount = allTrophies.filter((t) => ownedTrophies.has(t.id)).length;
  const ownedBirds = ELITE_BIRD_TYPES.filter((b) => isBirdUnlocked(b)).length;

  return (
    <div
      className="overlay-layer"
      style={{
        justifyContent: 'flex-start',
        padding: '22px max(24px, env(safe-area-inset-right)) max(36px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left))',
        background: 'radial-gradient(circle at 50% 0%, #422006 0%, #050814 68%)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 1120, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <button
            className="btn-secondary"
            onClick={() => {
              soundEngine.playUiClick();
              setScreen('menu');
            }}
          >
            <ArrowLeft size={16} /> MENU
          </button>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, letterSpacing: '0.08em' }}>
              TROPHY ROOM
            </h2>
            <p style={{ color: 'var(--text-dim)', fontSize: 14 }}>
              Elite birds unlocked and campaign trophies claimed. {earnedCount}/{allTrophies.length} trophies •{' '}
              {ownedBirds}/{ELITE_BIRD_TYPES.length} elite birds.
            </p>
          </div>
        </div>

        {/* Elite bird unlocks */}
        <div>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, letterSpacing: '0.08em', marginBottom: 12, color: '#c7d2fe' }}>
            ELITE BIRD UNLOCKS
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12 }}>
            {BIRD_UNLOCKS.map((def) => {
              const owned = isBirdUnlocked(def.type);
              const spec = PROJECTILES[def.type];
              return (
                <div
                  key={def.type}
                  className="glass-panel"
                  style={{
                    padding: 14,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    borderColor: owned ? `${spec.color}66` : 'rgba(100,116,139,0.35)',
                    filter: owned ? 'none' : 'grayscale(0.85)',
                  }}
                >
                  <div style={{ width: 54, height: 54, borderRadius: 14, background: `radial-gradient(circle, ${spec.color}30, rgba(9,15,34,0.9))`, border: `1px solid ${spec.color}66`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <img src={spec.asset} alt={spec.name} style={{ width: 46, height: 46, objectFit: 'contain' }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 800, color: owned ? spec.color : '#64748b', display: 'flex', alignItems: 'center', gap: 6 }}>
                      {owned ? <CheckCircle2 size={13} color="#34d399" /> : <Lock size={13} />}
                      {spec.name}
                    </div>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 3 }}>{owned ? def.hint : def.requirement}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* World + boss trophies */}
        <div>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, letterSpacing: '0.08em', marginBottom: 12, color: '#fcd34d' }}>
            CAMPAIGN TROPHIES
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 12 }}>
            {allTrophies.map((t) => {
              const owned = ownedTrophies.has(t.id);
              const Icon = t.icon === 'boss' ? Skull : Crosshair;
              return (
                <div
                  key={t.id}
                  className="glass-panel"
                  style={{
                    padding: 14,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    borderColor: owned ? `${t.color}66` : 'rgba(100,116,139,0.35)',
                    filter: owned ? 'none' : 'grayscale(0.9)',
                  }}
                >
                  <div style={{ width: 46, height: 46, borderRadius: 12, background: owned ? `${t.color}22` : 'rgba(9,15,34,0.9)', border: `1px solid ${owned ? t.color : 'rgba(100,116,139,0.4)'}66`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {owned ? <Icon size={22} color={t.color} /> : <Award size={20} color="#64748b" />}
                  </div>
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 800, color: owned ? t.color : '#64748b' }}>
                      {owned ? t.title : 'LOCKED'}
                    </div>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{t.description}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ fontSize: 12, color: '#64748b' }}>
          {PROJECTILE_LIST.length} playable birds in the arsenal. Equip elite birds in the ARSENAL screen to carry
          them as reserve ammunition on any level.
        </div>
      </div>
    </div>
  );
}
