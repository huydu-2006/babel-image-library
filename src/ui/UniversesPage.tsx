import { UNIVERSES } from '../core/palette.ts';
import { digitsToAddress } from '../core/address.ts';
import { fmt, magnitudeParts, roman } from './format.ts';
import { hrefFor, viewPath } from '../router.ts';
import { sampleDigits, sampleThumbnail } from './samples.ts';

export function UniversesPage() {
  return (
    <div className="page">
      <header className="page__head">
        <h1 className="page__title">Các kệ của thư viện</h1>
        <p className="page__lead">
          Mỗi kệ là một lưới điểm ảnh và một bảng màu cố định. Số bảng trên một kệ là <em>bảng màu mũ số điểm ảnh</em> —
          một con số lớn đến mức mọi ảnh từng được chụp ở lưới đó đều nằm trong đó, cùng với mọi ảnh không bao giờ được
          chụp.
        </p>
      </header>

      <ul className="shelf-table" aria-label="Danh sách các kệ">
        {UNIVERSES.map((universe, index) => {
          const { mantissa, exponent } = magnitudeParts(universe.magnitudeLog10);
          const sampleAddress = digitsToAddress(universe, sampleDigits(universe));
          return (
            <li key={universe.id} className="shelf-row">
              <span className="shelf-row__index">{roman(index + 1)}</span>
              <img className="shelf-row__thumb" src={sampleThumbnail(universe, 112)} alt="" width={72} height={72} />
              <div className="shelf-row__body">
                <h2 className="shelf-row__name">{universe.name}</h2>
                <p className="shelf-row__tagline">{universe.tagline}</p>
                <p className="shelf-row__address" title={sampleAddress}>
                  bảng mẫu · {sampleAddress.slice(0, 22)}…
                </p>
              </div>
              <dl className="shelf-row__facts">
                <div>
                  <dt>Lưới</dt>
                  <dd>
                    {universe.width}×{universe.height}
                  </dd>
                </div>
                <div>
                  <dt>Màu</dt>
                  <dd>{universe.paletteSize.toLocaleString('vi-VN')}</dd>
                </div>
                <div>
                  <dt>Địa chỉ</dt>
                  <dd>{fmt(universe.addressLength)} hex</dd>
                </div>
                <div>
                  <dt>Số bảng</dt>
                  <dd>
                    {mantissa}
                    {exponent && <sup>{exponent}</sup>}
                  </dd>
                </div>
              </dl>
              <a className="btn btn--ghost btn--small shelf-row__open" href={viewPath(universe.id, 'random')}>
                Mở ngẫu nhiên
              </a>
            </li>
          );
        })}
      </ul>

      <p className="page__footnote">
        Kệ <strong>Babel</strong> dùng đúng kích thước của Babel Image Archives: 640×416 điểm ảnh, 4096 màu. Địa chỉ của nó
        dài {fmt(UNIVERSES.at(-1)!.addressLength)} ký tự hex — vẫn là một chuỗi ký tự, chỉ là một chuỗi rất dài. Kệ này
        chậm hơn trên máy yếu; các kệ nhỏ dùng cùng thuật toán với chi phí thấp hơn nhiều.
      </p>

      <p className="page__footnote">
        <a className="text-link" href={hrefFor({ name: 'about' })}>
          Đọc cách hoạt động và cách nhúng thư viện vào trang khác
        </a>
        .
      </p>
    </div>
  );
}
