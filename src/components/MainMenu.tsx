import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  Play,
  Grid,
  Crosshair,
  FlaskConical,
  Calendar,
  Trophy,
  Award,
  Settings,
  Star,
  Volume2,
  VolumeX,
  Swords,
} from 'lucide-react';
import { getTotalStars, useGameStore } from '../store/gameStore';
import { PROJECTILE_LIST } from '../game/config/constants';
import { soundEngine } from '../game/audio/soundEngine';
import { enterLandscapeFullscreen, isTouchMobile } from '../utils/orientation';

export function MainMenu() {
  const titleRef = useRef<HTMLDivElement | null>(null);
  const {
    setScreen,
    setSettingsOpen,
    startLevel,
    unlockedLevel,
    progress,
    settings,
    updateSettings,
    isDailyCompletedToday,
  } = useGameStore();

  const totalStars = getTotalStars(progress);
  const completedCount = Object.entries(progress).filter(
    ([id, p]) => Number(id) >= 1 && Number(id) <= 100 && p.completed
  ).length;
  const nextLevel = Math.min(100, Math.max(1, unlockedLevel));

  useEffect(() => {
    if (!titleRef.current) return;
    gsap.fromTo(
      titleRef.current.querySelectorAll('.menu-stagger'),
      { opacity: 0, y: 18 },
      { opacity: 1, y: 0, duration: 0.5, stagger: 0.05, ease: 'power3.out' }
    );
  }, []);

  const handleNav = (fn: () => void) => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    fn();
  };

  return (
    <div
      className="overlay-layer"
      style={{
        background:
          'linear-gradient(180deg, rgba(6,9,17,0.62) 0%, rgba(6,9,17,0.48) 45%, rgba(6,9,17,0.88) 100%), url(./assets/backgrounds/world-1.png) center/cover no-repeat',
      }}
    >
      {/* Top status bar */}
      <div
        style={{
          position: 'absolute',
          top: 20,
          left: 24,
          right: 24,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div className="hud-pill" style={{ gap: 10, padding: '7px 14px' }}>
          <Star size={14} fill="#f5c451" color="#f5c451" />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
            {totalStars} / 300
          </span>
          <div className="hud-divider" />
          <span style={{ color: 'rgba(203,213,225,0.72)', fontSize: 12, fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>
            {completedCount} / 100 Cleared
          </span>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="btn-icon"
            title={settings.sfxEnabled ? 'Mute Audio' : 'Unmute Audio'}
            onClick={() => {
              soundEngine.unlock();
              updateSettings({ sfxEnabled: !settings.sfxEnabled, musicEnabled: !settings.musicEnabled });
            }}
          >
            {settings.sfxEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <button
            className="btn-icon"
            title="Settings"
            onClick={() => handleNav(() => setSettingsOpen(true))}
          >
            <Settings size={16} />
          </button>
        </div>
      </div>

      {/* Center Logo & Actions */}
      <div
        ref={titleRef}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          maxWidth: 680,
          padding: '24px 20px',
          zIndex: 2,
        }}
      >
        <p
          className="menu-stagger"
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.26em',
            textTransform: 'uppercase',
            color: 'rgba(203,213,225,0.75)',
            marginBottom: 14,
          }}
        >
          10 Sectors · 105 Levels · 5 Bosses
        </p>

        <h1
          className="menu-stagger neon-title"
          style={{
            fontSize: 'clamp(2.9rem, 7vw, 5.2rem)',
            lineHeight: 0.96,
            marginBottom: 14,
          }}
        >
          PROJECT CHAOS
        </h1>

        <p
          className="menu-stagger"
          style={{
            fontSize: 'clamp(0.85rem, 1.4vw, 1rem)',
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: 'rgba(226,232,240,0.78)',
            marginBottom: 38,
            fontWeight: 500,
          }}
        >
          Aim. Shatter. Chain React.
        </p>

        <div
          className="menu-stagger"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center', marginBottom: 20 }}
        >
          <button
            className="btn-primary"
            style={{ padding: '14px 36px', fontSize: 14 }}
            onClick={() => handleNav(() => {
              if (isTouchMobile()) void enterLandscapeFullscreen();
              startLevel(nextLevel);
            })}
          >
            <Play size={17} fill="#060911" />
            {completedCount === 0 ? 'Play Campaign' : `Continue ${Math.ceil(nextLevel / 10)}-${((nextLevel - 1) % 10) + 1}`}
          </button>

          <button
            className="btn-secondary"
            style={{ padding: '14px 24px', fontSize: 13 }}
            onClick={() => handleNav(() => setScreen('levels'))}
          >
            <Grid size={16} />
            Levels
          </button>
        </div>

        <div
          className="menu-stagger"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}
        >
          <button className="btn-secondary" onClick={() => handleNav(() => setScreen('collection'))}>
            <Crosshair size={14} />
            Arsenal ({PROJECTILE_LIST.length})
          </button>
          <button className="btn-secondary" onClick={() => handleNav(() => setScreen('lab'))}>
            <FlaskConical size={14} />
            Lab
          </button>
          <button className="btn-secondary" onClick={() => handleNav(() => setScreen('daily'))}>
            <Calendar size={14} />
            Daily {!isDailyCompletedToday() && <span style={{ width: 6, height: 6, borderRadius: 99, background: '#f5c451' }} />}
          </button>
          <button className="btn-secondary" onClick={() => handleNav(() => setScreen('modes'))}>
            <Swords size={14} />
            Modes
          </button>
          <button className="btn-secondary" onClick={() => handleNav(() => setScreen('trophies'))}>
            <Award size={14} />
            Trophies
          </button>
          <button className="btn-secondary" onClick={() => handleNav(() => setScreen('achievements'))}>
            <Trophy size={14} />
            Achievements
          </button>
        </div>
      </div>

      {/* Minimal controls footer */}
      <div
        style={{
          position: 'absolute',
          bottom: 14,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          textAlign: 'center',
          padding: '0 16px',
        }}
      >
        <div
          style={{
            color: 'rgba(148,163,184,0.68)',
            fontSize: 11,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
          }}
        >
          Drag to aim · W/S or ↑/↓ adjust height · F flank · R restart · Space pause
        </div>
        <div
          style={{
            color: 'rgba(148,163,184,0.48)',
            fontSize: 10,
            letterSpacing: '0.12em',
          }}
        >
          Developed by Shubham Verma
        </div>
      </div>
    </div>
  );
}
