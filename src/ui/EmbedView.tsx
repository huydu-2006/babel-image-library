import { useMemo } from 'react';
import { addressToDigits, normalizeAddress } from '../core/address.ts';
import type { Universe } from '../core/types.ts';
import { Plate } from './Plate.tsx';
import { shortHex } from './format.ts';
import { viewPath } from '../router.ts';

interface EmbedViewProps {
  universe: Universe;
  address: string;
}

/** Minimal viewer intended for iframes: the plate, a stem line, and one door back. */
export function EmbedView({ universe, address }: EmbedViewProps) {
  const loc = useMemo(() => {
    try {
      const hex = normalizeAddress(universe, address);
      return { hex, digits: addressToDigits(universe, hex) };
    } catch {
      return null;
    }
  }, [universe, address]);

  if (!loc) {
    return (
      <div className="embed embed--error">
        <p>Địa chỉ không hợp lệ cho kệ {universe.name}.</p>
      </div>
    );
  }

  return (
    <div className="embed">
      <Plate universe={universe} digits={loc.digits} sweepKey={loc.hex} framed={false} label={`Babel — ${universe.name} ${shortHex(loc.hex)}`} />
      <div className="embed__foot">
        <span className="embed__meta">
          {universe.name} · {universe.width}×{universe.height} · <code>{shortHex(loc.hex, 10, 8)}</code>
        </span>
        <a className="embed__link" href={viewPath(universe.id, loc.hex)}>
          Babel
        </a>
      </div>
    </div>
  );
}
