import { fmt, magnitudeParts } from './format.ts';
import { UNIVERSES, defaultUniverse } from '../core/palette.ts';

export function AboutPage() {
  const lumen = defaultUniverse();
  const { exponent } = magnitudeParts(lumen.magnitudeLog10);
  const last = UNIVERSES.at(-1)!;

  return (
    <div className="page page--read">
      <header className="page__head">
        <h1 className="page__title">Về thư viện</h1>
        <p className="page__lead">
          Năm 1941, Jorge Luis Borges viết về một thư viện chứa mọi cuốn sách có thể viết ra — mọi cách sắp xếp của 25 ký
          hiệu trên mỗi trang. Thư viện này làm điều tương tự với ảnh, và nói thật về cái giá của nó.
        </p>
      </header>

      <section>
        <h2>Một địa chỉ, một bức ảnh</h2>
        <p>
          Kệ <strong>{lumen.name}</strong> có lưới {lumen.width}×{lumen.height} điểm ảnh, mỗi điểm chọn một trong{' '}
          {lumen.paletteSize.toLocaleString('vi-VN')} màu. Số bức ảnh khả dĩ là{' '}
          <span className="mono">256^{fmt(lumen.pixelCount)}</span>, tức khoảng{' '}
          <span className="mono">10^{exponent}</span> bảng. Địa chỉ của mỗi bảng là con số thứ tự của nó viết ở hệ mười
          sáu, dài đúng {fmt(lumen.addressLength)} ký tự hex.
        </p>
        <p>
          Vì địa chỉ <em>chính là</em> con số đó, không có nén, không có hàm băm, không có bảng tra: đọc địa chỉ là có ảnh,
          và mỗi bức ảnh có đúng một địa chỉ. Cộng một vào địa chỉ chỉ đổi những điểm ảnh cuối cùng — như lật sang trang
          bên cạnh của cùng một cuốn sách.
        </p>
        <p>
          Hệ quả là: mọi bức ảnh đã được đưa về đúng lưới và đúng bảng màu này đều nằm trong thư viện, kể cả những bức
          chưa từng được chụp. Nhưng phần lớn bảng trông không giống gì cả — chúng là nhiễu. Đó là tính chất của một không
          gian quá lớn, không phải lỗi của chương trình, và nó được nói ra thay vì giấu đi.
        </p>
      </section>

      <section>
        <h2>Vì sao tìm được vị trí của một bức ảnh</h2>
        <p>
          Trong một thư viện song ánh, tìm kiếm không phải là dò hàng tỉ bảng — vị trí được tính trực tiếp. Khi bạn tải một
          ảnh lên, thư viện làm bốn bước, tất cả trong trình duyệt, không tệp nào được gửi đi:
        </p>
        <ol className="steps">
          <li>
            <strong>Giải mã</strong> tệp ảnh thành lưới điểm ảnh gốc.
          </li>
          <li>
            <strong>Đưa về lưới</strong> của kệ bằng bộ lọc trung bình vùng viết tay (không dùng phép co giãn của canvas, vốn
            cho kết quả khác nhau giữa các trình duyệt).
          </li>
          <li>
            <strong>Lượng tử hoá</strong> từng điểm ảnh về màu gần nhất trong bảng màu của kệ.
          </li>
          <li>
            <strong>Đọc</strong> mỗi điểm ảnh thành chữ số hex và ghép thành địa chỉ.
          </li>
        </ol>
        <p>
          Kết quả là vị trí của <em>bản đã lượng tử hoá</em>, không phải của tệp gốc — vì tệp gốc nhiều khả năng không có
          trong thư viện. Mức mất mát được hiển thị cạnh kết quả, cùng ảnh nguồn để so sánh. Cùng một ảnh vào, cùng một
          địa chỉ ra, trên mọi máy.
        </p>
      </section>

      <section>
        <h2>Những gì không có ở đây</h2>
        <p>
          Không có AI, không có máy chủ, không có cơ sở dữ liệu, không có cookie, không có theo dõi. Không có tài khoản.
          Thư viện chỉ nhớ vài thứ trong <span className="mono">localStorage</span> của chính trình duyệt bạn: lịch sử đã
          ghé và những bảng bạn đánh dấu. Xoá dữ liệu trang là thư viện quên hết.
        </p>
      </section>

      <section>
        <h2>Nhúng vào trang khác</h2>
        <p>
          Mỗi bảng có một chế độ nhúng tối giản. Dán iframe này vào bất kỳ trang nào, thay địa chỉ bằng địa chỉ của kệ bạn
          muốn:
        </p>
        <pre className="code-block">
          <code>{`<iframe
  src="https://example.org/babel/#/embed/lumen/<địa-chỉ-hex>"
  width="380" height="440" loading="lazy" style="border:0"
  title="Babel — Lumen"></iframe>`}</code>
        </pre>
        <p>
          Nút <em>Mã nhúng</em> trong trang xem tự tạo đoạn mã này với địa chỉ hiện tại.
        </p>
        <p>
          Phần engine là module ES thuần, không phụ thuộc React hay DOM:{' '}
          <span className="mono">npm run build:lib</span> sinh ra{' '}
          <span className="mono">dist-lib/babel-image-library.mjs</span>.
        </p>
        <pre className="code-block">
          <code>{`import {
  getUniverse, addressToDigits, digitsToRgba,
  digitsToAddress, randomAddress,
} from './babel-image-library.mjs';

const u = getUniverse('atlas');
const digits = addressToDigits(u, randomAddress(u));
const rgba = digitsToRgba(u, digits); // Uint8ClampedArray, u.width * u.height * 4`}</code>
        </pre>
        <p>
          Trong trang đang mở, engine cũng có mặt ở <span className="mono">window.babel</span>:{' '}
          <span className="mono">babel.universes</span>, <span className="mono">babel.randomAddress(id)</span>,{' '}
          <span className="mono">babel.render(id, địa_chỉ)</span>, <span className="mono">babel.toDataURL(id, địa_chỉ)</span>,{' '}
          <span className="mono">babel.step(id, địa_chỉ, ±n)</span>, <span className="mono">babel.locationOfRgba(...)</span>.
        </p>
      </section>

      <section>
        <h2>Dòng lệnh</h2>
        <p>Engine chạy được cả ngoài trình duyệt, không cần canvas:</p>
        <pre className="code-block">
          <code>{`npm run cli -- info
npm run cli -- random --universe noir --out /tmp/noir.png --scale 4
npm run cli -- render --universe lumen --address <hex> --out /tmp/lumen.png
npm run cli -- search --universe atlas --input photo.png --mode cover`}</code>
        </pre>
      </section>

      <section>
        <h2>Phím tắt</h2>
        <table className="keys">
          <thead>
            <tr>
              <th scope="col">Phím</th>
              <th scope="col">Việc</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <kbd>←</kbd> <kbd>→</kbd>
              </td>
              <td>Lùi / tiến một vị trí trong thư viện</td>
            </tr>
            <tr>
              <td>
                <kbd>R</kbd>
              </td>
              <td>Mở một vị trí ngẫu nhiên</td>
            </tr>
            <tr>
              <td>
                <kbd>Space</kbd>
              </td>
              <td>Chạy / dừng vòng quét qua thư viện</td>
            </tr>
            <tr>
              <td>
                <kbd>B</kbd>
              </td>
              <td>Đánh dấu / bỏ đánh dấu bảng hiện tại</td>
            </tr>
            <tr>
              <td>
                <kbd>C</kbd>
              </td>
              <td>Sao chép địa chỉ đầy đủ</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section>
        <h2>Kệ lớn nhất</h2>
        <p>
          Kệ <strong>{last.name}</strong> dùng đúng kích thước của{' '}
          <a className="text-link" href="https://babelia.libraryofbabel.info/about" target="_blank" rel="noreferrer noopener">
            Babel Image Archives
          </a>
          : {last.width}×{last.height} điểm ảnh, {fmt(last.paletteSize)} màu. Địa chỉ của nó dài {fmt(last.addressLength)}{' '}
          ký tự hex; mỗi bước đi phải giải mã toàn bộ chuỗi đó. Các kệ nhỏ dùng cùng thuật toán, cùng tính chất, với chi phí
          thấp hơn nhiều.
        </p>
      </section>

      <section>
        <h2>Nguồn và tham khảo</h2>
        <ul className="sources">
          <li>
            <a className="text-link" href="https://babelia.libraryofbabel.info/about" target="_blank" rel="noreferrer noopener">
              Babel Image Archives
            </a>{' '}
            — phiên bản ảnh của thư viện Borges, nguồn cảm hứng trực tiếp cho kệ Babel.
          </li>
          <li>
            <a
              className="text-link"
              href="https://en.wikipedia.org/wiki/The_Library_of_Babel"
              target="_blank"
              rel="noreferrer noopener"
            >
              The Library of Babel (Borges, 1941)
            </a>{' '}
            — truyện ngắn gốc.
          </li>
          <li>
            <a
              className="text-link"
              href="https://law.stackexchange.com/questions/100984/library-of-babel-image-archives-copyright-and-illegal-images"
              target="_blank"
              rel="noreferrer noopener"
            >
              Thảo luận về bản quyền và nội dung trong thư viện ảnh Babel
            </a>{' '}
            — vì sao “mọi ảnh có thể” là một phép toán chứ không phải một kho tư liệu.
          </li>
          <li>
            <a className="text-link" href="https://github.com/a22Dv/gallery-of-babel" target="_blank" rel="noreferrer noopener">
              gallery-of-babel
            </a>{' '}
            — một cách diễn giải khác: duyệt tuần tự qua mọi ảnh 720p.
          </li>
        </ul>
      </section>
    </div>
  );
}
