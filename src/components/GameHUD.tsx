import {
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Zap,
  Skull,
  Gem,
  Heart,
  Target,
  Wind,
  Check,
  CircleDot,
} from 'lucide-react';
import { PROJECTILES } from '../game/config/constants';
import { gameBridge } from '../game/bridge/gameBridge';
import { useGameStore } from '../store/gameStore';
import { StarBadge } from './StarBadge';
import { soundEngine } from '../game/audio/soundEngine';

const DIFFICULTY_LABELS = ['Easy', 'Normal', 'Hard', 'Expert', 'Apex'];

export function GameHUD() {
  const { hud, settings, updateSettings, setPauseOpen } = useGameStore();
  if (!hud) return null;

  const activeSpec = hud.activeProjectile ? PROJECTILES[hud.activeProjectile] : null;
  const maxThreshold = hud.starThresholds[2];
  const progressPct = Math.min(100, Math.round((hud.score / Math.max(1, maxThreshold)) * 100));
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100)));
  const lowHp = hpPct <= 34;
  const diffLabel = DIFFICULTY_LABELS[Math.max(0, Math.min(4, hud.difficulty - 1))];
  const objPct = Math.max(0, Math.min(100, Math.round(hud.objectiveProgress * 100)));
  const shortObjective = hud.objectiveLabel
    .replace(/\s+OF THE STRUCTURE/i, '')
    .replace(/\s+ALL DEFENDERS/i, ' defenders');

  return (
    <div className="hud-layer">
      {/* Top Bar — Single clean row on desktop, wraps cleanly with zero overlap on narrow panes */}
      <div
        className="hud-topbar"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        {/* Left: Compact Level Title & Key Stats */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 auto', minWidth: 0 }}>
          <div className="hud-pill" style={{ gap: 11, padding: '6px 12px', minWidth: 0, maxWidth: '100%' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: '0.09em',
                  textTransform: 'uppercase',
                  color: 'rgba(203,213,225,0.68)',
                  whiteSpace: 'nowrap',
                }}
              >
                {hud.worldName} · {diffLabel}
              </span>
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#f8fafc',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {hud.levelCode} &nbsp;{hud.levelName}
              </span>
            </div>

            <div className="hud-divider" />

            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }} title="Targets remaining">
              <Skull size={14} color="#f4667e" strokeWidth={2.2} />
              <span style={{ fontSize: 13, fontWeight: 700, color: '#f1f5f9', fontVariantNumeric: 'tabular-nums' }}>
                {hud.enemiesRemaining}/{hud.enemiesTotal}
              </span>
            </div>

            <div className="hud-divider" />

            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }} title="Integrity">
              <Heart size={13} color={lowHp ? '#ef4444' : '#f4667e'} fill={lowHp ? '#ef4444' : '#f4667e'} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: lowHp ? '#fca5a5' : '#e2e8f0', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                  {hud.playerHp}
                </span>
                <div style={{ width: 42, height: 3, borderRadius: 99, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${hpPct}%`,
                      height: '100%',
                      background: lowHp ? '#ef4444' : '#f4667e',
                      transition: 'width 0.2s ease',
                    }}
                  />
                </div>
              </div>
            </div>

            {hud.bonusTotal > 0 && (
              <>
                <div className="hud-divider" />
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }} title="Crystals">
                  <Gem size={13} color="#67e8f9" />
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
                    {hud.bonusCollected}/{hud.bonusTotal}
                  </span>
                </div>
              </>
            )}

            {Math.abs(hud.windForce) >= 0.05 && (
              <>
                <div className="hud-divider" />
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} title="Wind">
                  <Wind size={13} color="#7dd3fc" />
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#bae6fd', fontVariantNumeric: 'tabular-nums' }}>
                    {hud.windForce > 0 ? '→' : '←'} {Math.abs(hud.windForce * 10).toFixed(1)}
                  </span>
                </div>
              </>
            )}
          </div>

          {hud.modeLabel && (
            <div className="hud-pill" style={{ gap: 8, padding: '7px 12px' }}>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: '#c4b5fd', textTransform: 'uppercase' }}>
                {hud.modeLabel}
              </span>
              {typeof hud.modeTimer === 'number' && (
                <span style={{ fontSize: 12, fontWeight: 700, color: hud.modeTimer <= 10 ? '#f87171' : '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
                  {hud.modeTimer}s
                </span>
              )}
              {typeof hud.modeWave === 'number' && hud.modeWave > 0 && (
                <span style={{ fontSize: 11, fontWeight: 700, color: '#6ee7b7' }}>
                  W{hud.modeWave}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Center: Objective strip (or Boss HP bar) */}
        <div className="hud-objective-wrap" style={{ display: 'flex', justifyContent: 'center', flex: '0 0 auto' }}>
          {hud.isBossLevel && hud.bossMaxHp && hud.bossMaxHp > 0 ? (() => {
            const vuln = Boolean(hud.bossVulnerable);
            const accent = vuln ? '#f5c451' : (hud.bossPhase ?? 1) >= 2 ? '#ef4444' : '#f5c451';
            return (
              <div
                className="hud-pill"
                style={{
                  minWidth: 260,
                  flexDirection: 'column',
                  alignItems: 'stretch',
                  gap: 4,
                  padding: '7px 14px',
                  borderColor: vuln ? 'rgba(245,196,81,0.55)' : undefined,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 11, fontWeight: 700 }}>
                  <span style={{ color: accent, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    {hud.bossName ?? 'Commander'}
                  </span>
                  <span style={{ color: 'rgba(203,213,225,0.72)', fontSize: 10, letterSpacing: '0.06em' }}>
                    P{hud.bossPhase ?? 1}/{hud.bossPhaseCount ?? 1}
                    {hud.bossWeakness ? ` · ${hud.bossWeakness}` : ''}
                  </span>
                </div>
                <div style={{ width: '100%', height: 5, borderRadius: 99, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.round(((hud.bossHp ?? 0) / hud.bossMaxHp) * 100)}%`,
                      height: '100%',
                      background: accent,
                      transition: 'width 0.16s ease',
                    }}
                  />
                </div>
                {(hud.bossArmor ?? 0) > 0 && (
                  <div style={{ width: '100%', height: 3, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${Math.round((hud.bossArmor ?? 0) * 100)}%`,
                        height: '100%',
                        background: '#38bdf8',
                        transition: 'width 0.16s ease',
                      }}
                    />
                  </div>
                )}
              </div>
            );
          })() : (
            <div
              className="hud-pill"
              style={{
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
                padding: '7px 16px',
                minWidth: 200,
                borderColor: hud.objectiveComplete ? 'rgba(52,211,153,0.4)' : undefined,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                {hud.objectiveComplete ? (
                  <Check size={13} color="#34d399" strokeWidth={2.5} />
                ) : (
                  <Target size={13} color="#f5c451" strokeWidth={2.2} />
                )}
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: hud.objectiveComplete ? '#6ee7b7' : '#e2e8f0',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {shortObjective}
                </span>
                {hud.ringCount > 0 && (
                  <span
                    title={hud.basketCleared ? 'Ring cleared' : 'Pass through ring'}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: '0.05em',
                      padding: '1px 6px',
                      borderRadius: 99,
                      color: hud.basketCleared ? '#6ee7b7' : '#fdba74',
                      background: hud.basketCleared ? 'rgba(52,211,153,0.14)' : 'rgba(249,115,22,0.16)',
                    }}
                  >
                    <CircleDot size={10} />
                    {hud.basketCleared ? 'RING' : 'RING'}
                  </span>
                )}
              </div>
              <div style={{ width: '100%', height: 2.5, borderRadius: 99, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${objPct}%`,
                    height: '100%',
                    background: hud.objectiveComplete ? '#34d399' : '#f5c451',
                    transition: 'width 0.2s ease',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Right: Score, Stars & Controls */}
        <div className="hud-right-wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, flex: '0 0 auto' }}>
          {hud.swishCount > 0 && (
            <div className="hud-pill" style={{ padding: '6px 10px', gap: 5 }}>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', color: hud.onFire ? '#fb923c' : '#fde68a' }}>
                {hud.swishCount}× {hud.hoopScoreMultiplier > 1 ? `(${hud.hoopScoreMultiplier}x)` : 'SWISH'}
              </span>
            </div>
          )}

          <div className="hud-pill" style={{ flexDirection: 'column', alignItems: 'flex-end', gap: 3, padding: '6px 12px', minWidth: 118 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <StarBadge stars={hud.currentStars} size={12} />
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, color: '#f8fafc', fontVariantNumeric: 'tabular-nums' }}>
                {hud.score.toLocaleString()}
              </span>
            </div>
            <div style={{ width: '100%', height: 2.5, borderRadius: 99, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
              <div style={{ width: `${progressPct}%`, height: '100%', background: '#f5c451', transition: 'width 0.2s ease' }} />
            </div>
          </div>

          <div className="hud-interactive" style={{ display: 'flex', gap: 5 }}>
            <button
              className="btn-icon"
              title="Restart (R)"
              onClick={() => {
                soundEngine.playUiClick();
                gameBridge.restartLevel();
              }}
            >
              <RotateCcw size={15} />
            </button>
            <button
              className="btn-icon"
              title={settings.sfxEnabled ? 'Mute' : 'Unmute'}
              onClick={() => updateSettings({ sfxEnabled: !settings.sfxEnabled, musicEnabled: !settings.musicEnabled })}
            >
              {settings.sfxEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
            <button
              className="btn-icon"
              title="Pause (Space / Esc)"
              onClick={() => {
                soundEngine.playUiClick();
                gameBridge.setPaused(true);
                setPauseOpen(true);
              }}
            >
              <Pause size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Transient Combo Badge */}
      {hud.comboCount >= 2 && (
        <div
          style={{
            position: 'absolute',
            top: 66,
            right: 20,
            padding: '5px 12px',
            borderRadius: 8,
            background: 'rgba(10,14,24,0.78)',
            border: '1px solid rgba(245,196,81,0.45)',
            fontFamily: 'var(--font-display)',
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '0.08em',
            color: '#f5c451',
          }}
        >
          {hud.comboCount}× COMBO
        </div>
      )}

      {/* Bottom Bar — Clean & minimal */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        {/* Left: Projectile Queue + Unique Active Bird Energy */}
        <div className="hud-pill" style={{ gap: 10, padding: '6px 11px' }}>
          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            {hud.projectilesRemaining.map((pType, i) => {
              const spec = PROJECTILES[pType];
              const isCurrent = i === 0;
              return (
                <div
                  key={`${pType}_${i}`}
                  title={`${spec.name} — ${spec.abilityName} (${spec.energy} Energy)`}
                  style={{
                    width: isCurrent ? 38 : 30,
                    height: isCurrent ? 38 : 30,
                    borderRadius: 8,
                    border: isCurrent ? '1px solid rgba(255,255,255,0.42)' : '1px solid rgba(255,255,255,0.08)',
                    background: isCurrent ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.03)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.16s ease',
                  }}
                >
                  <img
                    src={spec.asset}
                    alt={spec.name}
                    style={{
                      width: '82%',
                      height: '82%',
                      objectFit: 'contain',
                      opacity: isCurrent ? 1 : 0.72,
                    }}
                  />
                </div>
              );
            })}
            {hud.projectilesRemaining.length === 0 && (
              <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: '#f4667e', padding: '0 6px' }}>
                EMPTY
              </span>
            )}
          </div>

          {hud.activeBirdType && hud.activeBirdMaxEnergy > 0 && (() => {
            const bSpec = PROJECTILES[hud.activeBirdType];
            const bPct = Math.max(0, Math.min(100, Math.round((hud.activeBirdEnergy / hud.activeBirdMaxEnergy) * 100)));
            const low = bPct <= 35;
            return (
              <>
                <div className="hud-divider" />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 74 }} title={`${bSpec.name} Energy`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 }}>
                    <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.08em', color: bSpec.color }}>
                      {bSpec.shortName}
                    </span>
                    <span style={{ fontSize: 10, fontWeight: 700, color: low ? '#fca5a5' : '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
                      {hud.activeBirdEnergy}/{hud.activeBirdMaxEnergy}
                    </span>
                  </div>
                  <div style={{ width: '100%', height: 3, borderRadius: 99, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${bPct}%`,
                        height: '100%',
                        background: low ? '#ef4444' : bSpec.color,
                        transition: 'width 0.16s ease',
                      }}
                    />
                  </div>
                </div>
              </>
            );
          })()}
        </div>

        {/* Center: Ability trigger only while airborne */}
        {hud.abilityReady && activeSpec ? (
          <button
            className="btn-primary hud-interactive animate-pulse-glow"
            style={{ padding: '10px 20px', fontSize: 12 }}
            onClick={() => gameBridge.triggerAbility()}
          >
            <Zap size={15} fill="#060911" />
            {activeSpec.abilityName}
          </button>
        ) : (
          <div />
        )}

        {/* Right: Minimal Camera Controls */}
        <div className="hud-interactive" style={{ display: 'flex', gap: 5 }}>
          <button className="btn-icon" title="Zoom Out" onClick={() => gameBridge.adjustZoom(-0.14)}>
            <ZoomOut size={15} />
          </button>
          <button className="btn-icon" title="Reset Camera" onClick={() => gameBridge.resetCamera()}>
            <Maximize2 size={14} />
          </button>
          <button className="btn-icon" title="Zoom In" onClick={() => gameBridge.adjustZoom(0.14)}>
            <ZoomIn size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
