import {
  ArrowLeft,
  Calendar,
  Clock,
  Crosshair,
  FlaskConical,
  Infinity as InfinityIcon,
  Lock,
  Play,
  Skull,
  Swords,
  Trophy,
  Wind,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { GAME_MODES, type GameModeDef } from '../game/modes/gameModes';
import { getTotalStars, useGameStore } from '../store/gameStore';
import { WORLDS } from '../game/config/constants';
import { soundEngine } from '../game/audio/soundEngine';

const MODE_ICONS: Record<string, LucideIcon> = {
  campaign: Trophy,
  daily: Calendar,
  bossRush: Skull,
  survival: Swords,
  precision: Crosshair,
  destructionLab: FlaskConical,
  timeAttack: Clock,
  endless: InfinityIcon,
};

export function Modes() {
  const { setScreen, startMode, progress, modeBest, unlockedLevel } = useGameStore();
  const totalStars = getTotalStars(progress);

  const handlePick = (mode: GameModeDef) => {
    soundEngine.playUiClick();
    if (mode.id === 'campaign') {
      setScreen('levels');
      return;
    }
    if (mode.id === 'daily') {
      setScreen('daily');
      return;
    }
    startMode(mode.id);
  };

  return (
    <div
      className="overlay-layer"
      style={{
        justifyContent: 'flex-start',
        padding: '22px max(24px, env(safe-area-inset-right)) max(36px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left))',
        background: 'radial-gradient(circle at 50% 0%, #1e1b4b 0%, #050814 70%)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 1120, display: 'flex', flexDirection: 'column', gap: 20 }}>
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
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, letterSpacing: '0.08em' }}>GAME MODES</h2>
            <p style={{ color: 'var(--text-dim)', fontSize: 14 }}>
              Campaign progression plus {GAME_MODES.length - 1} escalating challenges. Unlock star gates:{' '}
              <strong style={{ color: '#fcd34d' }}>{totalStars} ★</strong> banked • {unlockedLevel}/105 levels open.
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 14 }}>
          {GAME_MODES.map((mode) => {
            const Icon = MODE_ICONS[mode.id] ?? Trophy;
            const locked = totalStars < mode.starsRequired;
            const best = modeBest[mode.id] ?? 0;
            const world = WORLDS[mode.worldId];
            return (
              <div
                key={mode.id}
                className="glass-panel"
                style={{
                  padding: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  borderColor: locked ? 'rgba(100,116,139,0.35)' : `${mode.color}66`,
                  filter: locked ? 'grayscale(0.7)' : 'none',
                  background: locked
                    ? 'rgba(9,15,34,0.7)'
                    : `linear-gradient(160deg, ${mode.color}18, rgba(9,15,34,0.9))`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 14,
                      background: locked ? 'rgba(9,15,34,0.9)' : `radial-gradient(circle, ${mode.color}33, rgba(9,15,34,0.9))`,
                      border: `1px solid ${locked ? 'rgba(100,116,139,0.4)' : `${mode.color}66`}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {locked ? <Lock size={22} color="#64748b" /> : <Icon size={26} color={mode.color} />}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 900, color: locked ? '#64748b' : mode.color }}>
                      {mode.name}
                    </div>
                    <div style={{ fontSize: 12, color: '#94a3b8' }}>{mode.tagline}</div>
                  </div>
                  {best > 0 && !locked && (
                    <div className="hud-pill" style={{ borderColor: `${mode.color}55` }}>
                      <Trophy size={14} color={mode.color} />
                      <span style={{ fontFamily: 'var(--font-display)', fontSize: 11, fontWeight: 800 }}>
                        {best.toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>

                <p style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.45, minHeight: 40 }}>{mode.description}</p>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#94a3b8' }}>
                    <Wind size={13} color={world.themeColor} /> {world.name}
                  </span>
                  {locked ? (
                    <span style={{ fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 800, color: '#f59e0b' }}>
                      <Lock size={12} /> NEED {mode.starsRequired} ★
                    </span>
                  ) : (
                    <button
                      className="btn-primary"
                      style={{ padding: '9px 18px', fontSize: 13 }}
                      onClick={() => handlePick(mode)}
                    >
                      <Play size={15} fill="#030712" />
                      {mode.id === 'campaign' ? 'OPEN' : mode.id === 'daily' ? 'VIEW' : 'START'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ fontSize: 12, color: '#64748b' }}>
          Arcade runs bank a personal best score per mode and never overwrite your campaign stars. Timed and endless
          modes end when the clock expires or you are overwhelmed.
        </div>
      </div>
    </div>
  );
}
