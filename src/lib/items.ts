import { copyValue, kindOf, nodeById } from '../content/structure';
import { journey } from './state/journey.svelte';
import { scene } from './state/scene.svelte';

const COPIED_MS = 2000;
let copiedTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Click / Enter on an object or its card, by item kind: a group opens, a detail card toggles, a link
 * opens in a new tab, a value is copied, a file is downloaded. Must run inside the user gesture.
 */
export function activateItem(id: string): void {
  const node = nodeById(id);
  if (!node || node.kids?.length) return journey.activate(id);
  switch (kindOf(node)) {
    case 'link':
      if (node.href) window.open(node.href, '_blank', 'noopener,noreferrer');
      return;
    case 'download':
      if (node.href) download(node.href, node.filename);
      return;
    case 'copy':
      void copyItem(id, copyValue(node));
      return;
    default:
      journey.activate(id);
  }
}

async function copyItem(id: string, text: string): Promise<void> {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    // No Clipboard API (insecure context, old browser) or permission denied.
    ok = legacyCopy(text);
  }
  journey.copied = { id, ok };
  if (ok) scene.engine?.pulse(id);
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => (journey.copied = null), COPIED_MS);
}

function legacyCopy(text: string): boolean {
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.append(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  focused?.focus();
  return ok;
}

function download(href: string, filename = ''): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
}
