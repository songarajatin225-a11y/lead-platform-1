'use client';

import { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';

const STORAGE_KEY = 'teal.exhibition_mode';
const EVENT = 'teal:exhibition-mode';

/** Read the flag without subscribing — for one-off checks in event handlers. */
export function isExhibitionMode(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(STORAGE_KEY) === '1';
}

export function setExhibitionMode(on: boolean) {
  window.localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
  document.documentElement.dataset.xmode = on ? 'on' : 'off';
  window.dispatchEvent(new CustomEvent(EVENT, { detail: on }));
}

/** Subscribe to the flag from any client component. */
export function useExhibitionMode(): boolean {
  const [on, setOn] = useState(false);

  useEffect(() => {
    setOn(isExhibitionMode());
    const handler = (e: Event) => setOn((e as CustomEvent<boolean>).detail);
    window.addEventListener(EVENT, handler);
    // `storage` fires for other tabs — keeps a phone and a booth tablet
    // showing the same mode when both are signed in as the same user.
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setOn(e.newValue === '1');
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EVENT, handler);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return on;
}

/**
 * Exhibition Mode strips the interface down for booth use: larger targets,
 * secondary navigation hidden, capture form opening straight to the fast path.
 * The flag is device-local, so a manager on a laptop and a salesperson on a
 * phone can run different modes against the same account.
 */
export function ExhibitionModeToggle() {
  const on = useExhibitionMode();

  // Apply the attribute on first paint so CSS does not flash the wrong size.
  useEffect(() => {
    document.documentElement.dataset.xmode = isExhibitionMode() ? 'on' : 'off';
  }, []);

  return (
    <button
      type="button"
      onClick={() => setExhibitionMode(!on)}
      aria-pressed={on}
      title={on ? 'Exhibition Mode is on' : 'Turn on Exhibition Mode for booth use'}
      className={`flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
        on
          ? 'border-beam-400/50 bg-beam-400/15 text-beam-300'
          : 'border-ink-700 bg-ink-850 text-mist-500 hover:text-mist-100'
      }`}
    >
      <Zap className={`size-4 ${on ? 'fill-current' : ''}`} aria-hidden />
      <span className="sr-only">Exhibition Mode</span>
    </button>
  );
}
