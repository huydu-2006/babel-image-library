import type { Universe } from '../core/types.ts';
import { IconArrowLeft, IconArrowRight, IconBookmark, IconDice, IconPause, IconPlay } from './icons.tsx';

export const SPEEDS = [
  { ms: 700, label: '0,7 giây' },
  { ms: 1400, label: '1,4 giây' },
  { ms: 2600, label: '2,6 giây' },
  { ms: 5000, label: '5 giây' },
] as const;

interface ControlBarProps {
  universe: Universe;
  playing: boolean;
  speed: number;
  bookmarked: boolean;
  onStep: (delta: number) => void;
  onRandom: () => void;
  onTogglePlay: () => void;
  onSpeedChange: (ms: number) => void;
  onToggleBookmark: () => void;
}

export function ControlBar({
  universe,
  playing,
  speed,
  bookmarked,
  onStep,
  onRandom,
  onTogglePlay,
  onSpeedChange,
  onToggleBookmark,
}: ControlBarProps) {
  return (
    <div className="controls" role="group" aria-label="Điều hướng thư viện">
      <div className="controls__cluster">
        <button type="button" className="btn btn--icon" onClick={() => onStep(-1)} aria-label="Bảng trước, lùi một vị trí" title="Trước (←)">
          <IconArrowLeft />
        </button>
        <button type="button" className="btn btn--icon" onClick={() => onStep(1)} aria-label="Bảng sau, tiến một vị trí" title="Sau (→)">
          <IconArrowRight />
        </button>
      </div>

      <div className="controls__cluster">
        <button type="button" className="btn" onClick={onRandom} title="Ngẫu nhiên (R)">
          <IconDice size={16} />
          Ngẫu nhiên
        </button>
        <button
          type="button"
          className={`btn${playing ? ' btn--active' : ''}`}
          onClick={onTogglePlay}
          aria-pressed={playing}
          title="Chạy qua thư viện (Space)"
        >
          {playing ? <IconPause size={16} /> : <IconPlay size={16} />}
          {playing ? 'Dừng' : 'Chạy'}
        </button>
        <label className="speed">
          <span className="speed__label">Nhịp</span>
          <select
            className="speed__select"
            value={speed}
            onChange={(event) => onSpeedChange(Number(event.target.value))}
            aria-label={`Tốc độ chạy, ${universe.name}`}
          >
            {SPEEDS.map((option) => (
              <option key={option.ms} value={option.ms}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="controls__cluster controls__cluster--end">
        <button
          type="button"
          className={`btn${bookmarked ? ' btn--active' : ''}`}
          onClick={onToggleBookmark}
          aria-pressed={bookmarked}
          title="Đánh dấu bảng này (B)"
        >
          <IconBookmark size={16} filled={bookmarked} />
          {bookmarked ? 'Đã đánh dấu' : 'Đánh dấu'}
        </button>
      </div>
    </div>
  );
}
