import { Play, RotateCcw, Volume2, Music, Home, Grid } from 'lucide-react';
import { gameBridge } from '../game/bridge/gameBridge';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../game/audio/soundEngine';

export function PauseMenu() {
  const { settings, updateSettings, setPauseOpen, setScreen } = useGameStore();

  const resume = () => {
    soundEngine.playUiClick();
    setPauseOpen(false);
    gameBridge.setPaused(false);
  };

  return (
    <div className="overlay-layer" style={{ background: 'rgba(3, 6, 18, 0.72)', backdropFilter: 'blur(8px)', padding: 18, zIndex: 35 }}>
      <div className="glass-panel animate-slide-up" style={{ maxWidth: 380, width: '100%', padding: '26px 24px', textAlign: 'center' }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 900, letterSpacing: '0.14em', color: '#00f0ff', marginBottom: 20 }}>
          PAUSED
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn-primary" onClick={resume}>
            <Play size={18} fill="#030712" /> RESUME
          </button>

          <button
            className="btn-secondary"
            onClick={() => {
              soundEngine.playUiClick();
              setPauseOpen(false);
              gameBridge.setPaused(false);
              gameBridge.restartLevel();
            }}
          >
            <RotateCcw size={16} /> RESTART LEVEL
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 4 }}>
            <button
              className="btn-secondary"
              style={{
                borderColor: settings.sfxEnabled ? '#00f0ff' : 'rgba(148,163,184,0.25)',
                color: settings.sfxEnabled ? '#67e8f9' : '#64748b',
              }}
              onClick={() => updateSettings({ sfxEnabled: !settings.sfxEnabled })}
            >
              <Volume2 size={15} /> SFX {settings.sfxEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              className="btn-secondary"
              style={{
                borderColor: settings.musicEnabled ? '#a855f7' : 'rgba(148,163,184,0.25)',
                color: settings.musicEnabled ? '#d8b4fe' : '#64748b',
              }}
              onClick={() => updateSettings({ musicEnabled: !settings.musicEnabled })}
            >
              <Music size={15} /> BGM {settings.musicEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <button
            className="btn-secondary"
            onClick={() => {
              soundEngine.playUiClick();
              gameBridge.setPaused(false);
              setScreen('levels');
            }}
          >
            <Grid size={16} /> LEVEL SELECT
          </button>

          <button
            className="btn-secondary"
            style={{ borderColor: 'rgba(244,63,94,0.4)', color: '#fda4af' }}
            onClick={() => {
              soundEngine.playUiClick();
              gameBridge.setPaused(false);
              setScreen('menu');
            }}
          >
            <Home size={16} /> MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}
