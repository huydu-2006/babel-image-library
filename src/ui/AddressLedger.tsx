import { useMemo, useState } from 'react';
import { AddressError, type Universe } from '../core/types.ts';
import { normalizeAddress, segmentAddress } from '../core/address.ts';
import { absoluteLink, copyText } from './clipboard.ts';
import { viewPath } from '../router.ts';
import { useToast } from './Toast.tsx';
import { charCount, fmt } from './format.ts';
import { IconCopy, IconLink } from './icons.tsx';

interface AddressLedgerProps {
  universe: Universe;
  hex: string;
  onGoto: (hex: string) => void;
}

const PAGE_PREVIEW = 512;

/**
 * The location ledger: the five Borges segments of the address, the exact
 * character count, and a way to open a pasted address.
 */
export function AddressLedger({ universe, hex, onGoto }: AddressLedgerProps) {
  const { toast } = useToast();
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const segments = useMemo(() => segmentAddress(universe, hex), [universe, hex]);

  const copyAddress = async () => {
    const ok = await copyText(hex);
    toast(
      ok ? 'Đã sao chép địa chỉ.' : 'Trình duyệt chặn sao chép — hãy bôi đen một đoạn địa chỉ và sao chép thủ công.',
      ok ? 'info' : 'error',
    );
  };

  const copyLink = async () => {
    const ok = await copyText(absoluteLink(viewPath(universe.id, hex)));
    toast(
      ok ? 'Đã sao chép liên kết.' : 'Trình duyệt chặn sao chép — hãy sao chép địa chỉ thanh trình duyệt.',
      ok ? 'info' : 'error',
    );
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const next = normalizeAddress(universe, input);
      setError(null);
      setInput('');
      onGoto(next);
    } catch (err) {
      setError(err instanceof AddressError ? err.message : 'Địa chỉ không hợp lệ.');
    }
  };

  return (
    <section className="ledger" aria-label="Địa chỉ của bảng">
      <div className="ledger__head">
        <h2 className="ledger__title">Địa chỉ</h2>
        <span className="ledger__count">{charCount(universe.addressLength)}</span>
        <div className="ledger__actions">
          <button type="button" className="btn btn--ghost btn--small" onClick={copyAddress}>
            <IconCopy size={14} />
            Địa chỉ
          </button>
          <button type="button" className="btn btn--ghost btn--small" onClick={copyLink}>
            <IconLink size={14} />
            Liên kết
          </button>
        </div>
      </div>

      <div className="ledger__rows">
        {segments.map((segment) => {
          const isPage = segment.key === 'page';
          const clipped = isPage && !expanded && segment.chars.length > PAGE_PREVIEW;
          return (
            <div key={segment.key} className="ledger__row">
              <span className="ledger__label">{segment.label}</span>
              <span className="ledger__meta">{fmt(segment.chars.length)}</span>
              <code className="ledger__chars">
                {clipped ? segment.chars.slice(0, PAGE_PREVIEW) : segment.chars}
                {clipped && (
                  <>
                    <span className="ledger__ellipsis">…</span>
                    <button type="button" className="ledger__expand" onClick={() => setExpanded(true)}>
                      hiện tất cả
                    </button>
                  </>
                )}
              </code>
            </div>
          );
        })}
      </div>

      <form className="jump" onSubmit={submit}>
        <label className="jump__label" htmlFor="jump-input">
          Mở một địa chỉ khác
        </label>
        <textarea
          id="jump-input"
          className="jump__input"
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            if (error) setError(null);
          }}
          placeholder={`Dán ${universe.addressLength.toLocaleString('vi-VN')} ký tự hex của ${universe.name}…`}
          rows={2}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
        />
        <div className="jump__foot">
          {error ? (
            <p className="jump__error" role="alert">
              {error}
            </p>
          ) : (
            <p className="jump__hint">Chấp nhận chữ hoa, dấu cách, dấu chấm hoặc gạch nối.</p>
          )}
          <button type="submit" className="btn btn--primary btn--small" disabled={!input.trim()}>
            Mở vị trí
          </button>
        </div>
      </form>
    </section>
  );
}
