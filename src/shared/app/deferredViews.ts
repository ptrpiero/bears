/** Lazy UI chunks share a cached import, for both an early visit and idle preloading. */
import { createElement, lazy, Suspense, useEffect, useState, type ComponentType } from 'react';

const views: Array<{ preload: () => Promise<unknown>; ready: () => boolean }> = [];

export function deferredView<Props extends object>(load: () => Promise<{ default: ComponentType<Props> }>) {
  let loaded: ComponentType<Props> | undefined;
  let pending: ReturnType<typeof load> | undefined;
  function preload() {
    return pending ??= load().then(module => {
      loaded = module.default;
      return module;
    }).catch(error => {
      pending = undefined;
      throw error;
    });
  }
  const Lazy = lazy(preload);
  views.push({ preload, ready: () => loaded !== undefined });

  function DeferredView(props: Props) {
    // Keep the same component for the lifetime of the wrapper even when the idle import resolves.
    const [View] = useState(() => loaded ?? Lazy);
    return createElement(Suspense, { fallback: null }, createElement(View, props));
  }
  return Object.assign(DeferredView, { preload });
}

export async function preloadViews(): Promise<void> {
  await Promise.all(views.map(view => view.preload()));
}

export function useIdlePreload(): boolean {
  const [ready, setReady] = useState(() => views.every(view => view.ready()));
  useEffect(() => {
    if (ready) return;
    let mounted = true;
    const load = () => {
      void preloadViews().then(() => { if (mounted) setReady(true); }, () => undefined);
    };
    const idle = typeof window.requestIdleCallback === 'function';
    const handle = idle ? window.requestIdleCallback(load, { timeout: 1500 }) : window.setTimeout(load, 200);
    return () => {
      mounted = false;
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
    };
  }, [ready]);
  return ready;
}
