import { UNIVERSES } from '../core/palette.ts';
import type { Universe } from '../core/types.ts';
import { roman } from './format.ts';
import { sampleThumbnail } from './samples.ts';

interface UniverseRailProps {
  current: Universe;
  onPick: (universe: Universe) => void;
}

/** The six shelves of the library, listed like an atlas index. */
export function UniverseRail({ current, onPick }: UniverseRailProps) {
  return (
    <section className="rail__section" aria-labelledby="rail-shelves">
      <h2 className="rail__title" id="rail-shelves">
        Các kệ
      </h2>
      <ul className="shelves">
        {UNIVERSES.map((universe, index) => {
          const active = universe.id === current.id;
          return (
            <li key={universe.id}>
              <button
                type="button"
                className={`shelf${active ? ' shelf--active' : ''}`}
                onClick={() => onPick(universe)}
                aria-current={active ? 'true' : undefined}
                title={`Mở ${universe.name}: ${universe.width}×${universe.height}, ${universe.paletteSize} màu`}
              >
                <img className="shelf__thumb" src={sampleThumbnail(universe)} alt="" width={44} height={44} />
                <span className="shelf__body">
                  <span className="shelf__name">
                    <span className="shelf__index">{roman(index + 1)}</span>
                    {universe.name}
                  </span>
                  <span className="shelf__meta">
                    {universe.width}×{universe.height} · {universe.paletteSize.toLocaleString('vi-VN')} màu
                  </span>
                </span>
                {universe.heavy && <span className="shelf__flag" title="Kệ lớn: địa chỉ rất dài">nặng</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
