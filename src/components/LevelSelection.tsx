import { ArrowLeft, Lock, Skull, Sparkles, Unlock } from 'lucide-react';
import { WORLD_LIST } from '../game/config/constants';
import { getLevelsByWorld, SECRET_LEVELS } from '../game/levels';
import { getWorldCompletion, useGameStore } from '../store/gameStore';
import { StarBadge } from './StarBadge';
import { soundEngine } from '../game/audio/soundEngine';
import { enterLandscapeFullscreen, isTouchMobile } from '../utils/orientation';
import { WorldId } from '../game/types';

export function LevelSelection() {
  const {
    selectedWorld,
    setSelectedWorld,
    setScreen,
    startLevel,
    progress,
    unlockedLevel,
    unlockAllLevelsDev,
  } = useGameStore();

  const currentWorld = WORLD_LIST.find((w) => w.id === selectedWorld) ?? WORLD_LIST[0];
  const worldLevels = getLevelsByWorld(currentWorld.id as WorldId);
  const comp = getWorldCompletion(progress, currentWorld.id);

  return (
    <div
      className="overlay-layer"
      style={{
        justifyContent: 'flex-start',
        padding: '22px max(24px, env(safe-area-inset-right)) max(36px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left))',
        background: `linear-gradient(180deg, rgba(5,8,20,0.82), rgba(5,8,20,0.95)), url(${currentWorld.bgAsset}) center/cover no-repeat`,
      }}
    >
      <div style={{ width: '100%', maxWidth: 1180, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Header */}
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
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, letterSpacing: '0.08em', color: '#fff' }}>
                CAMPAIGN SECTORS
              </h2>
              <p style={{ color: 'var(--text-dim)', fontSize: 14 }}>
                10 Worlds • 100 Campaign Levels • 5 Secret Bonus Stages
              </p>
            </div>
          </div>

          <button
            className="btn-secondary"
            style={{ fontSize: 12, padding: '8px 14px', borderColor: 'rgba(250,204,21,0.35)' }}
            onClick={() => {
              soundEngine.playUiClick();
              unlockAllLevelsDev();
            }}
            title="Unlock every level for instant exploration"
          >
            <Unlock size={14} color="#facc15" /> UNLOCK ALL
          </button>
        </div>

        {/* World selector ribbon */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))',
            gap: 8,
          }}
        >
          {WORLD_LIST.map((w) => {
            const wc = getWorldCompletion(progress, w.id);
            const active = w.id === selectedWorld;
            return (
              <button
                key={w.id}
                onClick={() => {
                  soundEngine.playUiClick();
                  setSelectedWorld(w.id);
                }}
                style={{
                  cursor: 'pointer',
                  padding: '9px 8px',
                  borderRadius: 12,
                  border: active ? `1.5px solid ${w.themeColor}` : '1px solid rgba(148,163,184,0.2)',
                  background: active ? `linear-gradient(135deg, ${w.themeColor}2a, rgba(9,15,34,0.92))` : 'rgba(9,15,34,0.72)',
                  color: '#fff',
                  textAlign: 'left',
                  transition: 'all 0.16s ease',
                  boxShadow: active ? `0 0 18px ${w.themeColor}38` : 'none',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: w.themeColor, fontFamily: 'var(--font-display)', fontWeight: 700 }}>
                  <span>W{w.id}</span>
                  <span>{wc.stars}/30★</span>
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
                  {w.name.split(' ')[0]}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected World Banner */}
        <div
          className="glass-panel"
          style={{
            padding: '16px 22px',
            borderColor: `${currentWorld.themeColor}66`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  padding: '3px 10px',
                  borderRadius: 99,
                  fontSize: 11,
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  background: `${currentWorld.themeColor}24`,
                  color: currentWorld.themeColor,
                  border: `1px solid ${currentWorld.themeColor}66`,
                }}
              >
                {currentWorld.mechanicTag}
              </span>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 22, color: '#fff', letterSpacing: '0.07em' }}>
                WORLD {currentWorld.id}: {currentWorld.name}
              </h3>
            </div>
            <p style={{ color: '#cbd5e1', fontSize: 14, marginTop: 4 }}>{currentWorld.description}</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 800, color: '#facc15' }}>
              {comp.stars} / {comp.maxStars} ★
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>{comp.completed}/10 COMPLETED</div>
          </div>
        </div>

        {/* 10 Level Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))',
            gap: 12,
          }}
        >
          {worldLevels.map((lvl) => {
            const p = progress[lvl.id];
            const unlocked = lvl.id <= unlockedLevel;
            return (
              <button
                key={lvl.id}
                disabled={!unlocked}
                onClick={() => {
                  soundEngine.playUiClick();
                  if (isTouchMobile()) void enterLandscapeFullscreen();
                  startLevel(lvl.id);
                }}
                style={{
                  cursor: unlocked ? 'pointer' : 'not-allowed',
                  padding: 15,
                  borderRadius: 15,
                  border: lvl.isBossLevel
                    ? '1.5px solid #ef4444'
                    : p?.completed
                    ? `1.5px solid ${currentWorld.themeColor}88`
                    : '1px solid rgba(148,163,184,0.22)',
                  background: unlocked
                    ? lvl.isBossLevel
                      ? 'linear-gradient(145deg, rgba(127,29,29,0.55), rgba(9,15,34,0.92))'
                      : 'rgba(11,18,38,0.88)'
                    : 'rgba(9,15,34,0.5)',
                  opacity: unlocked ? 1 : 0.56,
                  textAlign: 'left',
                  color: '#fff',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  transition: 'transform 0.14s ease, border-color 0.14s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 900, color: lvl.isBossLevel ? '#f87171' : currentWorld.themeColor }}>
                    {lvl.code}
                  </span>
                  {!unlocked ? (
                    <Lock size={16} color="#64748b" />
                  ) : lvl.isBossLevel ? (
                    <Skull size={18} color="#f87171" />
                  ) : (
                    <StarBadge stars={p?.stars ?? 0} size={15} />
                  )}
                </div>
                <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.15 }}>{lvl.name}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-dim)' }}>
                  <span>{lvl.enemies.length} targets</span>
                  {p?.bestScore ? <span style={{ color: '#facc15' }}>{p.bestScore.toLocaleString()}</span> : <span>{lvl.projectiles.length} shots</span>}
                </div>
              </button>
            );
          })}
        </div>

        {/* Secret Bonus Stages */}
        <div className="glass-panel" style={{ padding: 16, borderColor: 'rgba(192,132,252,0.4)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Sparkles size={18} color="#c084fc" />
            <h4 style={{ fontFamily: 'var(--font-display)', fontSize: 15, letterSpacing: '0.09em', color: '#e9d5ff' }}>
              SECRET ANOMALY CHALLENGES (101–105)
            </h4>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: 10 }}>
            {SECRET_LEVELS.map((lvl) => {
              const p = progress[lvl.id];
              return (
                <button
                  key={lvl.id}
                  onClick={() => {
                    soundEngine.playUiClick();
                    if (isTouchMobile()) void enterLandscapeFullscreen();
                    startLevel(lvl.id);
                  }}
                  style={{
                    cursor: 'pointer',
                    padding: 12,
                    borderRadius: 12,
                    border: lvl.isBossLevel ? '1.5px solid #facc15' : '1px solid rgba(192,132,252,0.45)',
                    background: 'rgba(30, 12, 54, 0.72)',
                    color: '#fff',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: lvl.isBossLevel ? '#facc15' : '#c084fc' }}>{lvl.code}</span>
                    <StarBadge stars={p?.stars ?? 0} size={14} />
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{lvl.name}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
