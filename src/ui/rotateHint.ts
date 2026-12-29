import { t } from '../i18n';

// A phone held upright: the yard is wide, so everything would be tiny. The hint covers the page and the match waits.
const upright = typeof matchMedia === 'function' ? matchMedia('(orientation: portrait) and (pointer: coarse) and (max-width: 600px)') : null;

const PHONE_SVG =
  '<svg viewBox="0 0 120 120" width="160" height="160" aria-hidden="true"><rect x="38" y="12" width="44" height="80" rx="9" fill="#fbf3dc" stroke="#24401e" stroke-width="5"/>' +
  '<circle cx="60" cy="82" r="4" fill="#24401e"/><path d="M96 60 Q98 104 54 108" fill="none" stroke="#e0b04a" stroke-width="7" stroke-linecap="round"/>' +
  '<path d="M66 97 L52 108 L67 117" fill="none" stroke="#e0b04a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Whether the hint covers the game now. */
export function isUpright(): boolean {
  return upright?.matches ?? false;
}

/** Creates the hint; it shows and hides itself as the phone turns. */
export function installRotateHint(): void {
  if (!upright) return;
  const box = document.createElement('div');
  box.id = 'rotate-hint';
  document.body.append(box);
  const refresh = () => {
    box.innerHTML = PHONE_SVG;
    box.append(t('phone.rotate'));
    box.style.display = upright.matches ? '' : 'none';
  };
  upright.addEventListener('change', refresh);
  refresh();
}
