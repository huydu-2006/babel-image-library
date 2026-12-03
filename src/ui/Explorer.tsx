import { useEffect, useMemo, useRef, useState } from 'react';
import {
  addToDigits,
  addressToDigits,
  digitsToAddress,
  normalizeAddress,
  randomDigits,
} from '../core/address.ts';
import { AddressError } from '../core/types.ts';
import type { Universe } from '../core/types.ts';
import { embedPath, hrefFor, navigate, viewPath } from '../router.ts';
import { AddressLedger } from './AddressLedger.tsx';
import { ControlBar } from './ControlBar.tsx';
import { BookmarkList, HistoryStrip } from './HistoryStrip.tsx';
import { Plate } from './Plate.tsx';
import { UniverseRail } from './UniverseRail.tsx';
import { absoluteLink, copyText } from './clipboard.ts';
import { fmt, magnitudeParts, shortHex } from './format.ts';
import { useInterval, usePlateList, type PlateRecord } from './hooks.ts';
import { IconExternal, IconLink } from './icons.tsx';
import { liveThumbnail, plateStem } from './samples.ts';
import { useToast } from './Toast.tsx';

interface ExplorerProps {
  universe: Universe;
  address: string;
}

interface Location {
  universeId: string;
  digits: Uint16Array;
  hex: string;
}

function readLocation(universe: Universe, address: string): Location | null {
  try {
    const hex = normalizeAddress(universe, address);
    return { universeId: universe.id, digits: addressToDigits(universe, hex), hex };
  } catch {
    return null;
  }
}

function Magnitude({ log10 }: { log10: number }) {
  const { mantissa, exponent } = magnitudeParts(log10);
  return (
    <span className="magnitude">
      {mantissa}
      {exponent && <sup>{exponent}</sup>}
    </span>
  );
}

export function Explorer({ universe, address }: ExplorerProps) {
  const { toast } = useToast();
  const [loc, setLoc] = useState<Location | null>(() => readLocation(universe, address));
  /**
   * Render-time truth: a route change with a different universe re-renders before
   * the syncing effect runs, so the state can briefly belong to the previous shelf.
   * Everything below reads `effective`, never the raw state, to avoid decoding an
   * address against the wrong universe.
   */
  const effective = useMemo<Location | null>(() => {
    if (loc && loc.universeId === universe.id && loc.hex === address.toLowerCase()) return loc;
    return readLocation(universe, address);
  }, [loc, universe.id, address]);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1400);
  const history = usePlateList('history', 24);
  const bookmarks = usePlateList('bookmarks', 64);
  const lastRecordRef = useRef(0);
  /** hex we committed ourselves: a slideshow step must not stop the slideshow */
  const selfCommittedHex = useRef<string | null>(null);

  // the URL is the source of truth; external navigation lands here
  useEffect(() => {
    setLoc((prev) => {
      if (prev && prev.universeId === universe.id && prev.hex === address.toLowerCase()) return prev;
      return readLocation(universe, address);
    });
    if (selfCommittedHex.current !== address.toLowerCase()) {
      selfCommittedHex.current = null;
      setPlaying(false);
    }
  }, [universe, address]);

  const persist = (target: Universe, digits: Uint16Array, hex: string, force = false) => {
    const now = Date.now();
    if (!force && now - lastRecordRef.current < 1500) return;
    lastRecordRef.current = now;
    try {
      history.add({ universe: target.id, address: hex, thumb: liveThumbnail(target, digits, 64), ts: now });
    } catch {
      // thumbnails are a convenience; the library never depends on storage
    }
  };

  const commit = (digits: Uint16Array, forceRecord = false) => {
    const hex = digitsToAddress(universe, digits);
    selfCommittedHex.current = hex;
    setLoc({ universeId: universe.id, digits, hex });
    navigate(viewPath(universe.id, hex), true);
    persist(universe, digits, hex, forceRecord);
  };

  // record the first plate of a visit
  const recordedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!loc) return;
    const key = `${loc.universeId}:${loc.hex}`;
    if (recordedRef.current === key) return;
    const first = recordedRef.current === null;
    recordedRef.current = key;
    persist(universe, loc.digits, loc.hex, first);
  }, [loc, universe]);

  const step = (delta: number) => {
    if (!effective) return;
    const next = Uint16Array.from(effective.digits);
    addToDigits(universe, next, delta);
    commit(next);
  };

  const randomize = () => {
    commit(randomDigits(universe));
  };

  const goto = (hex: string) => {
    try {
      commit(addressToDigits(universe, hex));
    } catch (error) {
      toast(error instanceof AddressError ? error.message : 'Không mở được địa chỉ này.', 'error');
    }
  };

  const togglePlay = () => setPlaying((value) => !value);

  const toggleBookmark = () => {
    if (!effective) return;
    if (bookmarkActive) {
      bookmarks.remove(universe.id, effective.hex);
      toast('Đã bỏ đánh dấu.');
    } else {
      bookmarks.add({
        universe: universe.id,
        address: effective.hex,
        thumb: liveThumbnail(universe, effective.digits, 72),
        ts: Date.now(),
      });
      toast('Đã đánh dấu bảng này.');
    }
  };

  const copyAddress = async () => {
    if (!effective) return;
    const ok = await copyText(effective.hex);
    toast(
      ok ? 'Đã sao chép địa chỉ.' : 'Trình duyệt chặn sao chép — hãy bôi đen địa chỉ trong sổ bên dưới.',
      ok ? 'info' : 'error',
    );
  };

  const copyEmbed = async () => {
    if (!effective) return;
    const width = 560;
    const height = Math.round((width * universe.height) / universe.width) + 104;
    const url = absoluteLink(embedPath(universe.id, effective.hex));
    const snippet = `<iframe src="${url}" width="${width}" height="${height}" loading="lazy" style="border:0" title="Babel — ${universe.name}"></iframe>`;
    const ok = await copyText(snippet);
    if (!ok) {
      window.prompt('Trình duyệt chặn sao chép tự động. Sao chép mã nhúng ở đây:', snippet);
      toast('Trình duyệt chặn sao chép — mã nhúng đã mở để sao chép thủ công.', 'error');
      return;
    }
    toast('Đã sao chép mã nhúng iframe.');
  };

  const openInTab = () => {
    if (!effective) return;
    window.open(absoluteLink(viewPath(universe.id, effective.hex)), '_blank', 'noopener');
  };

  const openRecord = (record: PlateRecord) => {
    navigate(viewPath(record.universe, record.address), true);
  };

  // keyboard-first navigation, ignored while typing in the ledger or search
  const actionsRef = useRef({ step, randomize, togglePlay, toggleBookmark, copyAddress });
  actionsRef.current = { step, randomize, togglePlay, toggleBookmark, copyAddress };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // Space belongs to the focused control (native activation), never to the shortcut
      const focusedControl = target?.closest?.('button, a, [role="button"], summary') ?? null;
      const actions = actionsRef.current;
      switch (event.key) {
        case 'ArrowLeft':
          event.preventDefault();
          actions.step(-1);
          break;
        case 'ArrowRight':
          event.preventDefault();
          actions.step(1);
          break;
        case 'r':
        case 'R':
          actions.randomize();
          break;
        case ' ':
          if (focusedControl) return;
          event.preventDefault();
          actions.togglePlay();
          break;
        case 'b':
        case 'B':
          actions.toggleBookmark();
          break;
        case 'c':
        case 'C':
          void actions.copyAddress();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useInterval(() => {
    if (!effective) return;
    const next = Uint16Array.from(effective.digits);
    addToDigits(universe, next, 1);
    commit(next);
  }, playing ? speed : null);

  const bookmarkActive = !!effective && bookmarks.has(universe.id, effective.hex);

  if (!effective) return <InvalidLocation universe={universe} address={address} />;

  return (
    <div className="explorer">
      <div className="explorer__main">
        <div className="stage-head">
          <div>
            <h1 className="stage-title">{universe.name}</h1>
            <p className="stage-sub">
              {plateStem(universe)} · <Magnitude log10={universe.magnitudeLog10} /> bức ảnh khả dĩ
            </p>
          </div>
          <div className="stage-head__actions">
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={openInTab}
              title="Mở bảng này trong tab mới"
              aria-label="Mở bảng này trong tab mới"
            >
              <IconExternal size={14} />
              <span className="btn__label">Tab mới</span>
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={copyEmbed}
              title="Sao chép mã iframe để nhúng"
              aria-label="Sao chép mã iframe để nhúng"
            >
              <IconLink size={14} />
              <span className="btn__label">Mã nhúng</span>
            </button>
          </div>
        </div>

        <div className="stage">
          <Plate
            universe={universe}
            digits={effective.digits}
            sweepKey={effective.hex}
            label={`Bảng ${universe.name} tại vị trí ${shortHex(effective.hex, 16, 10)}`}
          />

          <p className="stage-caption">
            <span className="stage-caption__label">Vị trí</span>
            <code className="stage-caption__hex">{shortHex(effective.hex, 20, 12)}</code>
            <span className="stage-caption__note">{fmt(universe.addressLength)} ký tự hex</span>
          </p>
        </div>

        <ControlBar
          universe={universe}
          playing={playing}
          speed={speed}
          bookmarked={bookmarkActive}
          onStep={step}
          onRandom={randomize}
          onTogglePlay={togglePlay}
          onSpeedChange={setSpeed}
          onToggleBookmark={toggleBookmark}
        />

        <p className="shortcuts">
          <kbd>←</kbd> <kbd>→</kbd> lùi / tiến · <kbd>R</kbd> ngẫu nhiên · <kbd>Space</kbd> chạy · <kbd>B</kbd> đánh dấu ·{' '}
          <kbd>C</kbd> sao chép địa chỉ
        </p>

        <AddressLedger universe={universe} hex={effective.hex} onGoto={goto} />
      </div>

      <aside className="explorer__rail" aria-label="Danh mục và lịch sử">
        <UniverseRail current={universe} onPick={(next) => navigate(viewPath(next.id, 'random'), true)} />
        <HistoryStrip items={history.items} onOpen={openRecord} onClear={history.clear} />
        <BookmarkList items={bookmarks.items} onOpen={openRecord} onRemove={(record) => bookmarks.remove(record.universe, record.address)} />
        {universe.heavy && (
          <p className="rail-note">
            Kệ này nặng: mỗi bước giải mã {fmt(universe.addressLength)} ký tự hex. Trình duyệt vẫn làm được, chỉ chậm hơn
            một nhịp thở.
          </p>
        )}
      </aside>
    </div>
  );
}

function InvalidLocation({ universe, address }: { universe: Universe; address: string }) {
  return (
    <div className="page page--narrow">
      <h1 className="page__title">Địa chỉ không mở được</h1>
      <p className="page__lead">
        <code>{shortHex(address, 24, 24)}</code> không phải địa chỉ hợp lệ của {universe.name}: kệ này cần đúng{' '}
        {fmt(universe.addressLength)} ký tự hex.
      </p>
      <div className="page__actions">
        <button type="button" className="btn btn--primary" onClick={() => navigate(viewPath(universe.id, 'random'), true)}>
          Mở một bảng ngẫu nhiên
        </button>
        <a className="btn btn--ghost" href={hrefFor({ name: 'universes' })}>
          Xem các kệ
        </a>
      </div>
    </div>
  );
}
