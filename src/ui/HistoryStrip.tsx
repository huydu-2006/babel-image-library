import { getUniverse } from '../core/palette.ts';
import type { PlateRecord } from './hooks.ts';
import { relativeTime, shortHex } from './format.ts';
import { IconClose } from './icons.tsx';

interface HistoryStripProps {
  items: PlateRecord[];
  onOpen: (record: PlateRecord) => void;
  onClear: () => void;
}

export function HistoryStrip({ items, onOpen, onClear }: HistoryStripProps) {
  return (
    <section className="rail__section" aria-labelledby="rail-history">
      <div className="rail__head">
        <h2 className="rail__title" id="rail-history">
          Đã ghé
        </h2>
        {items.length > 0 && (
          <button type="button" className="link-button" onClick={onClear}>
            Xoá
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="rail__empty">Những bảng bạn mở sẽ được ghim ở đây. Thư viện không nhớ gì cả — chính trình duyệt của bạn nhớ.</p>
      ) : (
        <ul className="strip">
          {items.map((record) => {
            const universe = getUniverse(record.universe);
            return (
              <li key={`${record.universe}:${record.address}`}>
                <button
                  type="button"
                  className="strip__item"
                  onClick={() => onOpen(record)}
                  title={`${universe?.name ?? record.universe} · ${shortHex(record.address, 8, 6)}`}
                >
                  <img src={record.thumb} alt="" width={52} height={52} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

interface BookmarkListProps {
  items: PlateRecord[];
  onOpen: (record: PlateRecord) => void;
  onRemove: (record: PlateRecord) => void;
}

export function BookmarkList({ items, onOpen, onRemove }: BookmarkListProps) {
  return (
    <section className="rail__section" aria-labelledby="rail-bookmarks">
      <div className="rail__head">
        <h2 className="rail__title" id="rail-bookmarks">
          Đã đánh dấu
        </h2>
        <span className="rail__count">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="rail__empty">Đánh dấu một bảng để quay lại. Không có tài khoản, không có máy chủ: chỉ có trình duyệt này.</p>
      ) : (
        <ul className="bookmarks">
          {items.map((record) => {
            const universe = getUniverse(record.universe);
            return (
              <li key={`${record.universe}:${record.address}`} className="bookmark-row">
                <button type="button" className="bookmark-row__main" onClick={() => onOpen(record)}>
                  <img src={record.thumb} alt="" width={36} height={36} />
                  <span>
                    <span className="bookmark-row__name">{universe?.name ?? record.universe}</span>
                    <span className="bookmark-row__meta">{relativeTime(record.ts)}</span>
                  </span>
                </button>
                <button
                  type="button"
                  className="bookmark-row__remove"
                  onClick={() => onRemove(record)}
                  aria-label={`Bỏ đánh dấu ${universe?.name ?? record.universe}`}
                >
                  <IconClose size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
