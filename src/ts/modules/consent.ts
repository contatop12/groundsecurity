import { $, prefersReducedMotion } from '../utils';

/**
 * Aviso de cookies (padrão P12): a medição (Google Tag Manager → GA4) roda desde a primeira visita.
 * O aviso aparece até o visitante escolher. "Recusar" guarda a recusa, apaga os cookies de medição e recarrega a página
 * (um contêiner já carregado não se descarrega de outro jeito). Com recusa guardada, o snippet do <head> nem injeta o GTM.
 * Sem Consent Mode neste site. Chave: ground-cookie-consent = accepted | denied.
 */
const KEY = 'ground-cookie-consent';
const TRACKING_COOKIE = /^(_ga.*|_gid|_gat.*|_gcl.*|_gac.*|_fbp|_fbc)$/;

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function write(value: 'accepted' | 'denied'): boolean {
  try {
    localStorage.setItem(KEY, value);
    return localStorage.getItem(KEY) === value;
  } catch {
    return false;
  }
}

/** Apaga os cookies de medição no host e em cada domínio pai (a.b.c.com → .b.c.com, .c.com). */
function clearTrackingCookies(): void {
  const names = document.cookie
    .split(';')
    .map((c) => c.split('=')[0]?.trim() ?? '')
    .filter((n) => TRACKING_COOKIE.test(n));
  if (!names.length) return;
  const parts = location.hostname.split('.');
  const domains: (string | null)[] = [null];
  for (let i = 0; i < parts.length - 1; i++) domains.push('.' + parts.slice(i).join('.'));
  domains.push(location.hostname);
  for (const name of names) {
    for (const domain of domains) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain ? `; domain=${domain}` : ''}`;
    }
  }
}

/** Há tag de medição já carregada nesta página? */
const tagLoaded = (): boolean =>
  Boolean((window as unknown as { google_tag_manager?: unknown }).google_tag_manager) ||
  Boolean(document.querySelector('script[src*="googletagmanager.com/gtm.js"]'));

export function initConsent(): void {
  const box = $('[data-cookie-notice]');
  if (!box || read()) return;

  const root = document.documentElement;
  const hide = (): void => {
    box.classList.remove('is-visible');
    document.body.classList.remove('has-cookie-notice');
    root.style.removeProperty('--cookie-h');
    box.hidden = true;
  };

  box.hidden = false;
  document.body.classList.add('has-cookie-notice');
  root.style.setProperty('--cookie-h', `${box.offsetHeight}px`);
  // Dois quadros: o primeiro pinta já oculto, o segundo dispara a transição
  if (prefersReducedMotion()) box.classList.add('is-visible');
  else requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('is-visible')));

  $('[data-cookie-accept]', box)?.addEventListener('click', () => {
    write('accepted');
    hide();
  });

  $('[data-cookie-deny]', box)?.addEventListener('click', () => {
    const saved = write('denied');
    clearTrackingCookies();
    hide();
    // Sem armazenamento a recusa não persiste: recarregar só traria a tag de volta
    if (saved && tagLoaded()) location.reload();
  });
}
