import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    emit();
  });
}

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Dispositivo y navegador, solo para mostrar los pasos de instalación que corresponden. */
export type Plataforma = 'android' | 'ios-safari' | 'ios-otro' | 'chrome' | 'edge' | 'safari-mac' | 'firefox' | 'otro';

function detectarPlataforma(): Plataforma {
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1); // iPad nuevo se presenta como Mac
  if (ios) return /crios|fxios|edgios/i.test(ua) ? 'ios-otro' : 'ios-safari';
  if (/android/i.test(ua)) return 'android';
  if (/edg\//i.test(ua)) return 'edge';
  if (/firefox/i.test(ua)) return 'firefox';
  if (/chrome|chromium|crios/i.test(ua)) return 'chrome';
  if (/safari/i.test(ua) && /macintosh/i.test(ua)) return 'safari-mac';
  return 'otro';
}

/**
 * Instalar la app en el teléfono o la PC.
 * - Chrome/Edge/Android: si el navegador lo permite, abre su diálogo de instalación.
 * - Si no (iPhone, Safari, o el navegador todavía no lo ofrece): se muestran los pasos a mano.
 */
export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);

  const instalada = isStandalone();

  /** Abre el diálogo del navegador. Devuelve false si no hay diálogo (hay que mostrar los pasos). */
  const install = async () => {
    if (!deferred) return false;
    await deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    emit();
    return true;
  };

  return { instalada, dialogo: !instalada && deferred !== null, plataforma: detectarPlataforma(), install };
}
