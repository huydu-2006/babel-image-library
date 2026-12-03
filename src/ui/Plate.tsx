import { useEffect, useRef } from 'react';
import { renderDigitsToCanvas } from '../lib/browser.ts';
import type { Universe } from '../core/types.ts';

interface PlateProps {
  universe: Universe;
  digits: ArrayLike<number>;
  /** change this value to replay the exposure sweep once */
  sweepKey?: string | number;
  label: string;
  /** show the engraved plate frame (default true) */
  framed?: boolean;
  className?: string;
}

/**
 * The plate: one image rendered on a canvas, framed like an engraved atlas plate.
 * The sweep is the single authored motion of the interface.
 */
export function Plate({ universe, digits, sweepKey, label, framed = true, className }: PlateProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderDigitsToCanvas(universe, digits, canvas);
  }, [universe, digits]);

  return (
    <div className={`plate${framed ? '' : ' plate--bare'}${className ? ` ${className}` : ''}`}>
      <div className="plate__frame">
        <canvas ref={canvasRef} className="plate__canvas" role="img" aria-label={label} />
        {sweepKey !== undefined && <span key={String(sweepKey)} className="plate__sweep" aria-hidden="true" />}
        {framed && (
          <>
            <span className="plate__tick plate__tick--tl" aria-hidden="true" />
            <span className="plate__tick plate__tick--tr" aria-hidden="true" />
            <span className="plate__tick plate__tick--bl" aria-hidden="true" />
            <span className="plate__tick plate__tick--br" aria-hidden="true" />
          </>
        )}
      </div>
    </div>
  );
}
