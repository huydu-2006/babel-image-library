import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { UNIVERSES, defaultUniverse, getUniverse } from '../core/palette.ts';
import type { Universe } from '../core/types.ts';
import type { FitMode } from '../core/decode.ts';
import { randomDigits } from '../core/address.ts';
import { digitsToDataURL, locateImageAsync, renderDigitsToCanvas } from '../lib/browser.ts';
import type { LocatePayload } from '../lib/locate.ts';
import { navigate, viewPath } from '../router.ts';
import { Plate } from './Plate.tsx';
import { absoluteLink, copyText } from './clipboard.ts';
import { fmt, magnitudeParts, shortHex } from './format.ts';
import { IconCheck, IconCopy, IconDice, IconExternal, IconUpload } from './icons.tsx';
import { sampleThumbnail } from './samples.ts';
import { useToast } from './Toast.tsx';

const MODES: { value: FitMode; label: string; hint: string }[] = [
  { value: 'stretch', label: 'Kéo giãn', hint: 'Ép toàn bộ ảnh vào lưới, giữ mọi điểm ảnh.' },
  { value: 'cover', label: 'Phủ kín', hint: 'Cắt phần thừa quanh tâm ảnh, giữ tỉ lệ.' },
  { value: 'contain', label: 'Vừa khung', hint: 'Giữ toàn bộ ảnh, thêm viền đen.' },
];

interface SearchResult extends LocatePayload {
  file: File;
}

interface SearchSource {
  name: string;
  file: Promise<File | null>;
}

interface SearchOutcome {
  source: SearchSource;
  universe: Universe;
  mode: FitMode;
  value: { result: SearchResult } | { error: string };
}

async function sampleFile(universe: Universe, name: string): Promise<File> {
  const canvas = document.createElement('canvas');
  renderDigitsToCanvas(universe, randomDigits(universe), canvas);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error('Không tạo được PNG.'))), 'image/png');
  });
  return new File([blob], name, { type: 'image/png' });
}

function SourcePreview({ file }: { file: File }) {
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (imageRef.current) imageRef.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return <img ref={imageRef} className="duo__image" alt="Ảnh bạn đã tải lên" />;
}

export function SearchPage() {
  const { toast } = useToast();
  const [universe, setUniverse] = useState<Universe>(defaultUniverse);
  const [mode, setMode] = useState<FitMode>('stretch');
  const [source, setSource] = useState<SearchSource | null>(null);
  const [outcome, setOutcome] = useState<SearchOutcome | null>(null);
  const [dragging, setDragging] = useState(false);
  const outcomeMatches = outcome?.source === source && outcome.universe === universe && outcome.mode === mode;
  const current = outcomeMatches ? outcome.value : null;
  const result = current && 'result' in current ? current.result : null;
  const error = current && 'error' in current ? current.error : null;
  const busy = source !== null && current === null;
  const retainedArea = result
    ? (result.crop.width * result.crop.height) / (result.sourceWidth * result.sourceHeight)
    : 0;

  useEffect(() => {
    if (!source) return;
    const controller = new AbortController();
    const { signal } = controller;
    const babel = (window as unknown as { babel?: Record<string, unknown> }).babel;
    if (babel) delete babel.lastUploadSearch;
    setOutcome(null);

    const reportError = (message: string) => {
      setOutcome({ source, universe, mode, value: { error: message } });
      toast(message, 'error');
    };

    void (async () => {
      const file = await source.file;
      if (signal.aborted) return;
      if (!file) {
        reportError('Không tạo được bảng mẫu.');
        return;
      }

      try {
        const located = await locateImageAsync(universe, file, mode, signal);
        if (signal.aborted) return;
        setOutcome({ source, universe, mode, value: { result: { ...located, file } } });
        if (babel) {
          babel.lastUploadSearch = {
            viaWorker: located.viaWorker,
            milliseconds: Math.round(located.milliseconds),
            universe: universe.id,
            mode,
          };
        }
      } catch {
        if (signal.aborted) return;
        reportError(`Không đọc được “${file.name}”. Hãy kiểm tra tệp hoặc xuất lại dưới dạng PNG hay JPEG.`);
      }
    })();

    return () => controller.abort();
  }, [source, universe, mode, toast]);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const image = /\.svg$/i.test(file.name) && file.type !== 'image/svg+xml'
      ? new File([file], file.name, { type: 'image/svg+xml' })
      : file;
    setSource({ name: file.name, file: Promise.resolve(image) });
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    handleFile(event.target.files?.[0]);
    event.target.value = '';
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    handleFile(event.dataTransfer.files?.[0]);
  };

  const copyAddress = async () => {
    if (!result) return;
    const ok = await copyText(result.address);
    toast(
      ok ? 'Đã sao chép vị trí.' : 'Trình duyệt chặn sao chép — hãy bôi đen địa chỉ phía trên và sao chép thủ công.',
      ok ? 'info' : 'error',
    );
  };

  /** One click: generate a plate of the current shelf and locate it right here. */
  const runSample = () => {
    const name = `babel-${universe.id}-sample.png`;
    setSource({ name, file: sampleFile(universe, name).catch(() => null) });
  };

  const downloadSamplePng = () => {
    const digits = randomDigits(universe);
    const url = digitsToDataURL(universe, digits);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `babel-${universe.id}-sample.png`;
    anchor.click();
    toast('Đã tải PNG mẫu — kéo tệp đó vào khung để xem nó thuộc về đâu.');
  };

  const magnitude = magnitudeParts(universe.magnitudeLog10);

  return (
    <div className="page">
      <header className="page__head">
        <h1 className="page__title">Tìm vị trí của một bức ảnh</h1>
        <p className="page__lead">
          Thư viện không đi tìm trong hàng tỉ bảng: mỗi địa chỉ <em>chính là</em> nội dung của nó, nên vị trí của một ảnh
          được tính từ lưới điểm ảnh. Ảnh của bạn được đưa về kích thước và bảng màu của kệ đã chọn.
        </p>
      </header>

      <section className="search-panel" aria-label="Chọn ảnh và kệ">
        <div className="search-panel__controls">
          <label className="field">
            <span className="field__label">Kệ</span>
            <select
              className="field__select"
              value={universe.id}
              onChange={(event) => {
                const next = getUniverse(event.target.value);
                if (next) setUniverse(next);
              }}
            >
              {UNIVERSES.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name} — {option.width}×{option.height}, {option.paletteSize.toLocaleString('vi-VN')} màu
                </option>
              ))}
            </select>
          </label>

          <div className="field">
            <span className="field__label">Cách đưa ảnh vào lưới</span>
            <div className="segmented" role="group" aria-label="Cách đưa ảnh vào lưới">
              {MODES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`segmented__item${mode === option.value ? ' segmented__item--active' : ''}`}
                  onClick={() => setMode(option.value)}
                  aria-pressed={mode === option.value}
                  title={option.hint}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label
          className={`dropzone${dragging ? ' dropzone--active' : ''}${busy ? ' dropzone--busy' : ''}`}
          aria-busy={busy}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <input type="file" accept="image/*" className="visually-hidden" onChange={onPick} />
          <IconUpload size={22} />
          <span className="dropzone__title">
            {busy ? `Đang tìm vị trí của ${source.name}…` : 'Kéo một bức ảnh vào đây, hoặc bấm để chọn'}
          </span>
          <span className="dropzone__hint">
            Ảnh không rời khỏi máy bạn. Không có tệp nào được tải lên — chỉ có phép tính.
          </span>
        </label>

        <div className="search-panel__foot">
          <button type="button" className="btn btn--ghost btn--small" onClick={runSample}>
            <IconDice size={14} />
            Tìm vị trí một bảng mẫu
          </button>
          <button type="button" className="link-button" onClick={downloadSamplePng}>
            hoặc tải PNG mẫu
          </button>
          <span className="search-panel__note">
            Không có ảnh sẵn? Nút đầu tiên tự tạo một bảng của kệ đang chọn và tìm vị trí của nó ngay.
          </span>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>

      {result && (
        <section className="result" aria-labelledby="result-title">
          <div className="result__head">
            <h2 className="result__title" id="result-title">
              Vị trí chính xác
            </h2>
            <span className="result__meta">
              {universe.name} · {universe.width}×{universe.height} · {MODES.find((option) => option.value === mode)?.label}
            </span>
          </div>

          <div className="result__address">
            <code className="result__hex">{result.address}</code>
            <div className="result__actions">
              <button type="button" className="btn btn--primary btn--small" onClick={() => navigate(viewPath(universe.id, result.address), true)}>
                Mở bảng này
              </button>
              <button type="button" className="btn btn--ghost btn--small" onClick={copyAddress}>
                <IconCopy size={14} />
                Sao chép vị trí
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--small"
                onClick={() => window.open(absoluteLink(viewPath(universe.id, result.address)), '_blank', 'noopener')}
              >
                <IconExternal size={14} />
                Tab mới
              </button>
            </div>
          </div>

          <div className="duo">
            <figure className="duo__figure">
              <div className="duo__frame">
                <SourcePreview file={result.file} />
              </div>
              <figcaption className="duo__caption">
                <span className="duo__label">Ảnh nguồn</span>
                <span className="duo__meta">
                  {fmt(result.sourceWidth)}×{fmt(result.sourceHeight)} ·{' '}
                  {retainedArea.toLocaleString('vi-VN', { style: 'percent', maximumFractionDigits: 1 })} diện tích được giữ
                </span>
              </figcaption>
            </figure>

            <figure className="duo__figure">
              <Plate
                universe={universe}
                digits={result.digits}
                sweepKey={result.address}
                label={`Ảnh đã lượng tử hoá tại vị trí ${shortHex(result.address)}`}
              />
              <figcaption className="duo__caption">
                <span className="duo__label">Trong thư viện</span>
                <span className="duo__meta">
                  {universe.width}×{universe.height} · {universe.paletteSize.toLocaleString('vi-VN')} màu ·{' '}
                  {magnitude.mantissa}
                  {magnitude.exponent && <sup>{magnitude.exponent}</sup>} bảng
                </span>
              </figcaption>
            </figure>
          </div>

          <dl className="result__stats">
            <div>
              <dt>Lệch màu trung bình</dt>
              <dd>{result.colorDelta.toFixed(2)} / 255</dd>
            </div>
            <div>
              <dt>Màu được dùng</dt>
              <dd>
                {result.distinctColors.toLocaleString('vi-VN')} / {universe.paletteSize.toLocaleString('vi-VN')}
              </dd>
            </div>
            <div>
              <dt>Địa chỉ</dt>
              <dd>{fmt(universe.addressLength)} ký tự hex</dd>
            </div>
            <div>
              <dt>Điểm ảnh trong bảng</dt>
              <dd>{result.digits.length.toLocaleString('vi-VN')}</dd>
            </div>
          </dl>

          <p className="result__note">
            Địa chỉ trên mở đúng bảng đã lượng tử hoá. Cùng dữ liệu điểm ảnh, kệ và chế độ khớp khung sẽ cho cùng một địa chỉ.
          </p>
        </section>
      )}

      {!result && !busy && (
        <section className="empty-strip" aria-label="Gợi ý">
          <p>
            Thử với ảnh chân dung, ảnh chụp màn hình, hoặc một bảng mẫu. Với kệ nhỏ (Noir, Silver) bức ảnh chỉ còn là cái
            bóng của chính nó — đó là giới hạn thật của thư viện, và nó được nói ra trước.
          </p>
          <div className="empty-strip__samples">
            {UNIVERSES.slice(0, 3).map((option) => (
              <button
                key={option.id}
                type="button"
                className="sample-chip"
                onClick={() => setUniverse(option)}
                title={`Chuyển sang kệ ${option.name}`}
              >
                <img src={sampleThumbnail(option, 48)} alt="" width={28} height={28} />
                <span>{option.name}</span>
                {universe.id === option.id && <IconCheck size={13} />}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
