type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'landscape-secondary' | 'any') => Promise<void>;
};

export function isTouchMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
}

export function isLandscapeLockSupported(): boolean {
  if (typeof screen === 'undefined') return false;
  const orientation = screen.orientation as LockableOrientation | undefined;
  return typeof orientation?.lock === 'function';
}

/**
 * Request fullscreen + landscape orientation lock.
 * Must be called from an explicit user gesture (click/tap) — never automatically.
 */
export async function enterLandscapeFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
    }
  } catch {
    // Fullscreen can be declined or unsupported (e.g. iOS Safari)
  }

  try {
    const orientation = screen.orientation as LockableOrientation | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
      return true;
    }
  } catch {
    // Orientation lock is unsupported or rejected by the browser
  }
  return false;
}
