import { ArrowLeft, Zap, Lock, CheckCircle2, Plus } from 'lucide-react';
import { ENEMIES, PROJECTILE_LIST } from '../game/config/constants';
import { ELITE_BIRD_TYPES, ProjectileType } from '../game/types';
import { unlockDefFor } from '../game/systems/rewardSystem';
import { MAX_LOADOUT, useGameStore } from '../store/gameStore';
import { soundEngine } from '../game/audio/soundEngine';

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
      <span style={{ width: 58, color: '#94a3b8', fontFamily: 'var(--font-display)', fontSize: 10 }}>{label}</span>
      <div style={{ flex: 1, height: 6, borderRadius: 99, background: 'rgba(148,163,184,0.16)', overflow: 'hidden' }}>
        <div style={{ width: `${value}%`, height: '100%', background: color, boxShadow: `0 0 8px ${color}` }} />
      </div>
    </div>
  );
}

export function ProjectileCollection() {
  const { setScreen, stats, isBirdUnlocked, loadout, toggleLoadoutBird } = useGameStore();

  return (
    <div
      className="overlay-layer"
      style={{
        justifyContent: 'flex-start',
        padding: '22px max(24px, env(safe-area-inset-right)) max(36px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left))',
        background: 'radial-gradient(circle at 50% 0%, #172554 0%, #050814 68%)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 1180, display: 'flex', flexDirection: 'column', gap: 22 }}>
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
              FUTURISTIC ARSENAL
            </h2>
            <p style={{ color: 'var(--text-dim)', fontSize: 14 }}>
              {PROJECTILE_LIST.length} Projectiles & {Object.values(ENEMIES).length} Enemy Units — equip up to{' '}
              {MAX_LOADOUT} elite birds as reserve ammo
            </p>
          </div>
          <div className="hud-pill" style={{ fontFamily: 'var(--font-display)', fontSize: 13 }}>
            LOADOUT {loadout.length}/{MAX_LOADOUT}
          </div>
        </div>

        {/* Projectiles Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {PROJECTILE_LIST.map((p) => {
            const fired = stats.projectilesUsedTypes[p.id] ?? 0;
            const owned = isBirdUnlocked(p.id);
            const isElite = ELITE_BIRD_TYPES.includes(p.id);
            const equipped = loadout.includes(p.id);
            const unlockDef = isElite ? unlockDefFor(p.id as ProjectileType) : undefined;
            return (
              <div
                key={p.id}
                className="glass-panel"
                style={{
                  padding: 18,
                  borderColor: owned ? `${p.color}55` : 'rgba(100,116,139,0.35)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  filter: owned ? 'none' : 'grayscale(0.85)',
                  position: 'relative',
                }}
              >
                {isElite && (
                  <span
                    style={{
                      position: 'absolute',
                      top: 12,
                      right: 12,
                      fontSize: 10,
                      fontFamily: 'var(--font-display)',
                      letterSpacing: '0.1em',
                      padding: '3px 8px',
                      borderRadius: 99,
                      background: owned ? 'rgba(52,211,153,0.18)' : 'rgba(244,63,94,0.18)',
                      border: `1px solid ${owned ? 'rgba(52,211,153,0.5)' : 'rgba(244,63,94,0.5)'}`,
                      color: owned ? '#6ee7b7' : '#fda4af',
                    }}
                  >
                    {owned ? 'ELITE • OWNED' : 'ELITE • LOCKED'}
                  </span>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: 16,
                      background: `radial-gradient(circle, ${p.color}30, rgba(9,15,34,0.9))`,
                      border: `1px solid ${p.color}66`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <img src={p.asset} alt={p.name} style={{ width: 60, height: 60, objectFit: 'contain' }} />
                  </div>
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 800, color: p.color }}>
                      {p.name}
                    </div>
                    <div style={{ fontSize: 12, color: '#cbd5e1', fontWeight: 600 }}>{p.tagline}</div>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>Fired: {fired}x</div>
                  </div>
                </div>

                <p style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.35 }}>{p.description}</p>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#fef08a', fontFamily: 'var(--font-display)' }}>
                  <Zap size={13} /> ABILITY: {p.abilityName.toUpperCase()}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <StatBar label="ENERGY" value={Math.min(100, Math.round((p.energy / 220) * 100))} color="#f5c451" />
                  <StatBar label="POWER" value={p.stats.power} color={p.color} />
                  <StatBar label="SPEED" value={p.stats.speed} color="#38bdf8" />
                  <StatBar label="BLAST" value={p.stats.radius} color="#fb923c" />
                  <StatBar label="CTRL" value={p.stats.control} color="#34d399" />
                </div>

                {!owned && unlockDef && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      fontSize: 12,
                      color: '#fda4af',
                      padding: '7px 10px',
                      borderRadius: 10,
                      background: 'rgba(244,63,94,0.1)',
                      border: '1px solid rgba(244,63,94,0.3)',
                    }}
                  >
                    <Lock size={13} /> {unlockDef.requirement}
                  </div>
                )}

                {owned && isElite && (
                  <button
                    className={equipped ? 'btn-primary' : 'btn-secondary'}
                    style={{ justifyContent: 'center', fontSize: 13, opacity: equipped || loadout.length < MAX_LOADOUT ? 1 : 0.5 }}
                    disabled={!equipped && loadout.length >= MAX_LOADOUT}
                    onClick={() => {
                      soundEngine.playUiClick();
                      toggleLoadoutBird(p.id);
                    }}
                  >
                    {equipped ? <CheckCircle2 size={14} /> : <Plus size={14} />}
                    {equipped ? 'EQUIPPED — RESERVE AMMO' : 'EQUIP TO LOADOUT'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Enemy Intel */}
        <div>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, letterSpacing: '0.08em', marginBottom: 12, color: '#fca5a5' }}>
            ENEMY TARGET INTEL (10 TYPES)
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
            {Object.values(ENEMIES).map((e) => (
              <div key={e.id} className="glass-panel" style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 12, borderColor: `${e.color}44` }}>
                <img src={e.asset} alt={e.name} style={{ width: 54, height: 54, objectFit: 'contain', flexShrink: 0 }} />
                <div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700, color: e.color }}>{e.name}</div>
                  <div style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.25, marginTop: 2 }}>{e.description}</div>
                  <div style={{ fontSize: 11, color: '#facc15', marginTop: 4 }}>+{e.score.toLocaleString()} PTS</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
