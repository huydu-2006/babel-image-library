import { useEffect, useRef, useState } from 'react';

export interface PlateRecord {
  universe: string;
  address: string;
  thumb: string;
  ts: number;
}

const STORAGE_PREFIX = 'babel:v1:';

function readList(key: string): PlateRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PlateRecord =>
        !!item &&
        typeof item === 'object' &&
        typeof (item as PlateRecord).universe === 'string' &&
        typeof (item as PlateRecord).address === 'string' &&
        typeof (item as PlateRecord).thumb === 'string',
    );
  } catch {
    return [];
  }
}

function writeList(key: string, items: PlateRecord[]): void {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(items));
  } catch {
    // storage full or disabled: the library still works, it just forgets
  }
}

export function usePlateList(key: string, limit: number) {
  const [items, setItems] = useState<PlateRecord[]>(() => readList(key));

  useEffect(() => {
    writeList(key, items);
  }, [key, items]);

  const add = (record: PlateRecord): void => {
    setItems((current) => {
      const next = [record, ...current.filter((r) => !(r.universe === record.universe && r.address === record.address))];
      return next.slice(0, limit);
    });
  };

  const remove = (universe: string, address: string): void => {
    setItems((current) => current.filter((r) => !(r.universe === universe && r.address === address)));
  };

  const has = (universe: string, address: string): boolean =>
    items.some((r) => r.universe === universe && r.address === address);

  const clear = (): void => setItems([]);

  return { items, add, remove, clear, has };
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

/** Interval that pauses when delay is null. */
export function useInterval(callback: () => void, delay: number | null): void {
  const ref = useRef(callback);
  useEffect(() => {
    ref.current = callback;
  }, [callback]);
  useEffect(() => {
    if (delay === null) return;
    const id = window.setInterval(() => ref.current(), delay);
    return () => window.clearInterval(id);
  }, [delay]);
}
