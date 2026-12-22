import type { FolderApi, Pane } from 'tweakpane';
import type { Engine } from './Engine';

type Container = Pane | FolderApi;

/** Binds every number / color / vector of a config object, recursively, one folder per group. */
function bindAll(parent: Container, obj: Record<string, unknown>, onChange: () => void): void {
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'number') {
      parent.addBinding(obj, key).on('change', onChange);
    } else if (typeof value === 'string') {
      parent.addBinding(obj, key, { view: 'color' }).on('change', onChange);
    } else if (value && typeof value === 'object') {
      if ('isColor' in value) parent.addBinding(obj, key, { color: { type: 'float' } }).on('change', onChange);
      else if ('isVector3' in value || 'isVector2' in value) parent.addBinding(obj, key).on('change', onChange);
      else bindAll(parent.addFolder({ title: key, expanded: false }), value as Record<string, unknown>, onChange);
    }
  }
}

export interface DebugHooks {
  /** Back to the landing from anywhere (UI + engine), replaying the full intro reveal. */
  replayLanding: () => void;
  /** Landing config changed (e.g. DOM-side values such as the flash color). */
  onLandingChange: () => void;
}

function addLandingFolder(pane: Pane, engine: Engine, hooks: DebugHooks): void {
  const folder = pane.addFolder({ title: 'Landing', expanded: false });
  folder.addButton({ title: 'Replay intro' }).on('click', hooks.replayLanding);
  bindAll(folder, engine.landingConfig as unknown as Record<string, unknown>, () => {
    engine.syncLanding();
    hooks.onLandingChange();
  });
}

/** Dev-only Tweakpane panel. Returns a disposer. */
export async function mountDebugPanel(engine: Engine, hooks: DebugHooks): Promise<() => void> {
  const { Pane } = await import('tweakpane');
  // Own container so the panel stacks above the fixed site header.
  const container = document.createElement('div');
  container.style.cssText = 'position:fixed;top:4.5rem;right:0.75rem;width:280px;z-index:1000;';
  container.dataset.debug = '';
  document.body.append(container);
  const pane = new Pane({ title: 'Particles (dev)', expanded: false, container });

  pane.addBinding(engine.stats, 'fps', { readonly: true, view: 'graph', min: 0, max: 120 });
  pane.addBinding(engine.stats, 'quality', { readonly: true, format: (v: number) => v.toFixed(0) });
  addLandingFolder(pane, engine, hooks);
  // Counts (stream / objects / ambient sizes) are read at startup; the rest applies live.
  bindAll(pane.addFolder({ title: 'Journey', expanded: false }), engine.journeyConfig as unknown as Record<string, unknown>, () =>
    engine.syncJourney(),
  );

  return () => {
    pane.dispose();
    container.remove();
  };
}
