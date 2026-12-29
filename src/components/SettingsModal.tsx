import { X, Volume2, Music, Sparkles, Trash2 } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { gameBridge } from '../game/bridge/gameBridge';
import { soundEngine } from '../game/audio/soundEngine';

export function SettingsModal() {
  const { settings, updateSettings, setSettingsOpen, resetAllProgress } = useGameStore();

  return (
    <div className="overlay-layer" style={{ background: 'rgba(3, 6, 18, 0.76)', backdropFilter: 'blur(8px)', padding: 18, zIndex: 45 }}>
      <div className="glass-panel animate-slide-up" style={{ maxWidth: 440, width: '100%', padding: 26 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800, letterSpacing: '0.1em' }}>
            SETTINGS
          </h2>
          <button
            className="btn-icon"
            onClick={() => {
              soundEngine.playUiClick();
              setSettingsOpen(false);
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Volume2 size={16} color="#00f0ff" /> Sound Effects</span>
              <span>{settings.sfxEnabled ? `${Math.round(settings.sfxVolume * 100)}%` : 'OFF'}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value), sfxEnabled: true })}
              style={{ width: '100%', accentColor: '#00f0ff' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Music size={16} color="#a855f7" /> Music Volume</span>
              <span>{settings.musicEnabled ? `${Math.round(settings.musicVolume * 100)}%` : 'OFF'}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => updateSettings({ musicVolume: Number(e.target.value), musicEnabled: true })}
              style={{ width: '100%', accentColor: '#a855f7' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
              <span>Trajectory Preview Length</span>
              <span>{settings.trajectoryLength} dots</span>
            </div>
            <input
              type="range"
              min={10}
              max={38}
              step={2}
              value={settings.trajectoryLength}
              onChange={(e) => {
                const len = Number(e.target.value);
                updateSettings({ trajectoryLength: len });
                gameBridge.setTrajectoryLength(len);
              }}
              style={{ width: '100%', accentColor: '#38bdf8' }}
            />
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              className="btn-secondary"
              style={{ flex: 1, borderColor: settings.screenShake ? '#00f0ff' : undefined }}
              onClick={() => {
                const next = !settings.screenShake;
                updateSettings({ screenShake: next });
                gameBridge.setScreenShake(next);
              }}
            >
              <Sparkles size={15} /> SHAKE: {settings.screenShake ? 'ON' : 'OFF'}
            </button>
            <button
              className="btn-secondary"
              style={{ flex: 1, borderColor: settings.showTips ? '#34d399' : undefined }}
              onClick={() => updateSettings({ showTips: !settings.showTips })}
            >
              TIPS: {settings.showTips ? 'ON' : 'OFF'}
            </button>
          </div>

          <button
            className="btn-secondary"
            style={{ borderColor: 'rgba(244,63,94,0.45)', color: '#fda4af', marginTop: 6 }}
            onClick={() => {
              if (window.confirm('Reset all campaign progress, stars, and achievements?')) {
                resetAllProgress();
                setSettingsOpen(false);
              }
            }}
          >
            <Trash2 size={15} /> RESET SAVE DATA
          </button>
        </div>
      </div>
    </div>
  );
}
