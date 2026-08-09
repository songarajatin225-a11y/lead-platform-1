'use client';

import { useEffect } from 'react';

/**
 * Registers the service worker that makes the app installable and lets the
 * shell boot with no network at the booth.
 *
 * Registration is deliberately deferred to the `load` event — during initial
 * paint the phone's radio is better spent on the app shell itself, and the
 * first visit is the one most likely to be on venue wifi.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;
    // A stale worker in dev serves cached bundles and makes edits look like
    // they did nothing, so only register in production builds.
    if (process.env.NODE_ENV !== 'production') return;

    const register = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Installation is an enhancement — capture still works without it.
      });
    };

    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });

    return () => window.removeEventListener('load', register);
  }, []);

  return null;
}
