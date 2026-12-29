import { useEffect, useState } from 'react';
import { RotateCw, Maximize2 } from 'lucide-react';
import { enterLandscapeFullscreen, isLandscapeLockSupported } from '../utils/orientation';

/**
 * Shown only on touch/mobile devices held in portrait orientation.
 * Requests fullscreen + landscape lock solely when the user taps the button.
 */
export function LandscapeGuard() {
  const [needsRotate, setNeedsRotate] = useState(false);

  useEffect(() => {
    const check = () => {
      const isCoarse = window.matchMedia('(pointer: coarse)').matches;
      const isPortrait = window.matchMedia('(orientation: portrait)').matches;
      setNeedsRotate(isCoarse && isPortrait);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    const mqPortrait = window.matchMedia('(orientation: portrait)');
    mqPortrait.addEventListener?.('change', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
      mqPortrait.removeEventListener?.('change', check);
    };
  }, []);

  if (!needsRotate) return null;

  const canLock = isLandscapeLockSupported();

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
        padding: 28,
        textAlign: 'center',
        background: 'rgba(7, 10, 18, 0.96)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
      }}
    >
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: 16,
          border: '1px solid rgba(255,255,255,0.14)',
          background: 'rgba(255,255,255,0.05)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <RotateCw size={28} color="#f8fafc" strokeWidth={1.8} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 300 }}>
        <h2
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 20,
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: '#f8fafc',
          }}
        >
          Rotate to Landscape
        </h2>
        <p style={{ fontSize: 14, color: '#94a3b8', lineHeight: 1.45 }}>
          Turn your phone horizontally for the full widescreen arena and accurate touch aiming.
        </p>
      </div>

      {canLock && (
        <button
          className="btn-primary"
          style={{ padding: '12px 22px', fontSize: 13 }}
          onClick={() => {
            void enterLandscapeFullscreen();
          }}
        >
          <Maximize2 size={15} />
          Switch to Landscape
        </button>
      )}
    </div>
  );
}
