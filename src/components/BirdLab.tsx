import { ArrowLeft, ArrowUpCircle, Zap, Lock } from 'lucide-react';
import { PROJECTILE_LIST } from '../game/config/constants';
import { BIRD_STAGE_NAMES, BIRD_EVOLVE_XP, birdMaxEnergy, birdTuning } from '../game/systems/birdEvolution';
import { unlockDefFor } from '../game/systems/rewardSystem';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../game/audio/soundEngine';

/** Compact labelled progress bar used for XP and derived combat stats. */
function Meter({ label, pct, color, valueText }: { label: string; pct: number; color: string; valueText?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
      <span style={{ width: 62, color: '#94a3b8', fontFamily: 'var(--font-display)', fontSize: 10 }}>{label}</span>
      <div style={{ flex: 1, height: 7, borderRadius: 99, background: 'rgba(148,163,184,0.16)', overflow: 'hidden' }}>
        <div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', background: color, boxShadow: `0 0 8px ${color}` }} />
      </div>
      {valueText && <span style={{ width: 44, textAlign: 'right', color: '#cbd5e1', fontSize: 11 }}>{valueText}</span>}
    </div>
  );
}

export function BirdLab() {
  const { setScreen, stats, evolveBird, isBirdUnlocked } = useGameStore();
  const ownedCount = PROJECTILE_LIST.filter((p) => isBirdUnlocked(p.id)).length;

  return (
    <div
      className="overlay-layer"
      style={{
        justifyContent: 'flex-start',
        padding: '22px max(24px, env(safe-area-inset-right)) max(36px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left))',
        background: 'radial-gradient(circle at 50% 0%, #2a1233 0%, #050814 68%)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 1180, display: 'flex', flexDirection: 'column', gap: 20 }}>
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
              EVOLUTION LABORATORY
            </h2>
            <p style={{ color: 'var(--text-dim)', fontSize: 14 }}>
              Earn XP by firing birds and winning levels, then spend it to evolve each bird through{' '}
              <strong style={{ color: '#f0abfc' }}>INITIAL → ADVANCED → OMEGA</strong> form. Every stage is a real
              combat upgrade. <strong style={{ color: '#67e8f9' }}>{ownedCount}/{PROJECTILE_LIST.length}</strong> birds owned.
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(288px, 1fr))', gap: 14 }}>
          {PROJECTILE_LIST.map((p) => {
            const owned = isBirdUnlocked(p.id);
            const unlockDef = unlockDefFor(p.id);
            if (!owned) {
              return (
                <div
                  key={p.id}
                  className="glass-panel"
                  style={{ padding: 18, borderColor: 'rgba(100,116,139,0.35)', display: 'flex', alignItems: 'center', gap: 14, filter: 'grayscale(0.9)' }}
                >
                  <div style={{ width: 66, height: 66, borderRadius: 16, background: 'rgba(9,15,34,0.9)', border: '1px solid rgba(100,116,139,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Lock size={26} color="#64748b" />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 800, color: '#64748b' }}>???</div>
                    <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                      {unlockDef ? unlockDef.requirement : 'Locked'}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>{unlockDef?.hint}</div>
                  </div>
                </div>
              );
            }
            const prog = stats.birdProgress[p.id] ?? { xp: 0, stage: 1 };
            const stage = Math.max(1, Math.min(3, prog.stage));
            const isOmega = stage >= 3;
            const needed = stage <= 1 ? BIRD_EVOLVE_XP[0] : stage === 2 ? BIRD_EVOLVE_XP[1] : 0;
            const xpPct = isOmega ? 100 : Math.min(100, (prog.xp / needed) * 100);
            const canEvolve = !isOmega && prog.xp >= needed;
            const tune = birdTuning(p, stage);
            const next = isOmega ? tune : birdTuning(p, stage + 1);

            return (
              <div
                key={p.id}
                className="glass-panel"
                style={{ padding: 18, borderColor: `${p.color}55`, display: 'flex', flexDirection: 'column', gap: 12 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div
                    style={{
                      width: 66,
                      height: 66,
                      borderRadius: 16,
                      background: `radial-gradient(circle, ${p.color}30, rgba(9,15,34,0.9))`,
                      border: `1px solid ${p.color}66`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <img src={p.asset} alt={p.name} style={{ width: 56, height: 56, objectFit: 'contain' }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 800, color: p.color }}>
                      {p.name}
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 11,
                        letterSpacing: '0.08em',
                        marginTop: 2,
                        color: isOmega ? '#f0abfc' : stage === 2 ? '#7dd3fc' : '#94a3b8',
                      }}
                    >
                      {isOmega && <Zap size={11} style={{ verticalAlign: -1, marginRight: 3 }} />}
                      {BIRD_STAGE_NAMES[stage - 1]}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <Meter
                    label="ENERGY"
                    pct={(birdMaxEnergy(p, stage) / 300) * 100}
                    color="#f5c451"
                    valueText={`${birdMaxEnergy(p, stage)}`}
                  />
                  <Meter
                    label="POWER"
                    pct={(tune.power / 1.6) * 100}
                    color={p.color}
                    valueText={`${Math.round(tune.power * 100)}`}
                  />
                  <Meter
                    label="BLAST"
                    pct={(tune.blast / 1.6) * 100}
                    color="#fb923c"
                    valueText={`${Math.round(tune.blast * 100)}`}
                  />
                  <Meter
                    label="CONTROL"
                    pct={(1 - tune.drift) * 100}
                    color="#34d399"
                    valueText={`${Math.round((1 - tune.drift) * 100)}`}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <Meter
                    label={isOmega ? 'MAXED' : 'EVOLVE XP'}
                    pct={xpPct}
                    color={canEvolve ? '#f0abfc' : '#a855f7'}
                    valueText={isOmega ? '—' : `${Math.floor(prog.xp)}/${needed}`}
                  />
                </div>

                <button
                  className={canEvolve ? 'btn-primary' : 'btn-secondary'}
                  disabled={!canEvolve}
                  style={{ opacity: canEvolve ? 1 : 0.55, justifyContent: 'center', fontSize: 13 }}
                  onClick={() => {
                    if (!canEvolve) return;
                    soundEngine.playOnFire();
                    evolveBird(p.id);
                  }}
                >
                  {isOmega ? (
                    <>
                      <Lock size={14} /> OMEGA FORM — MAX
                    </>
                  ) : canEvolve ? (
                    <>
                      <ArrowUpCircle size={14} /> EVOLVE TO {BIRD_STAGE_NAMES[stage].toUpperCase()}
                    </>
                  ) : (
                    <>
                      NEED {Math.ceil(needed - prog.xp)} MORE XP
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
