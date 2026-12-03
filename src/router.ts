/** Hash router: the whole library lives in the URL fragment, so deep links work offline. */

import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'view'; universe: string; address: string }
  | { name: 'search' }
  | { name: 'universes' }
  | { name: 'about' }
  | { name: 'embed'; universe: string; address: string }
  | { name: 'missing'; raw: string };

const NAV_EVENT = 'babel:navigate';

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#/, '').replace(/^\/+/, '');
  const [path] = raw.split('?');
  const parts = path
    .split('/')
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });

  if (parts.length === 0) return { name: 'home' };
  if (parts[0] === 'u' && parts.length === 3) {
    return { name: 'view', universe: parts[1], address: parts[2] };
  }
  if (parts[0] === 'embed' && parts.length === 3) {
    return { name: 'embed', universe: parts[1], address: parts[2] };
  }
  if (parts[0] === 'search' && parts.length === 1) return { name: 'search' };
  if (parts[0] === 'universes' && parts.length === 1) return { name: 'universes' };
  if (parts[0] === 'about' && parts.length === 1) return { name: 'about' };
  return { name: 'missing', raw };
}

export function hrefFor(route: Route): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'view':
      return `#/u/${route.universe}/${route.address}`;
    case 'embed':
      return `#/embed/${route.universe}/${route.address}`;
    case 'search':
      return '#/search';
    case 'universes':
      return '#/universes';
    case 'about':
      return '#/about';
    case 'missing':
      return `#/${route.raw}`;
  }
}

export function viewPath(universe: string, address: string): string {
  return `#/u/${universe}/${address}`;
}

export function embedPath(universe: string, address: string): string {
  return `#/embed/${universe}/${address}`;
}

/** Navigate without adding a history entry by default (a library has too many doors). */
export function navigate(path: string, replace = true): void {
  const target = path.startsWith('#') ? path : `#${path}`;
  if (window.location.hash === target) return;
  if (replace) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${target}`);
    window.dispatchEvent(new Event(NAV_EVENT));
  } else {
    window.location.hash = target;
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  useEffect(() => {
    const update = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', update);
    window.addEventListener(NAV_EVENT, update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener(NAV_EVENT, update);
    };
  }, []);
  return route;
}
