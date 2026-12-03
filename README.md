# Babel — Thư viện ảnh vô hạn

> Mọi bức ảnh có thể tồn tại, mỗi bức có một địa chỉ — và bức ảnh được tính ra từ chính địa chỉ đó.
> Không máy chủ, không cơ sở dữ liệu, không lưu trữ, không gọi mạng.

![Trang xem một bảng](docs/screenshots/explorer.png)

## Ý tưởng

Năm 1941, Jorge Luis Borges viết về một thư viện chứa mọi cuốn sách có thể viết ra. Dự án này làm điều
tương tự với **ảnh**: chọn một lưới điểm ảnh và một bảng màu cố định, khi đó số bức ảnh khả dĩ là
`bảng_màu ^ số_điểm_ảnh`. Địa chỉ của mỗi bức là con số thứ tự của nó viết ở hệ mười sáu.

Vì địa chỉ **chính là** nội dung, ở đây không có nén, không có hàm băm và không có bảng tra:

- đọc một địa chỉ → có đúng một bức ảnh,
- một bức ảnh → có đúng một địa chỉ,
- cộng 1 vào địa chỉ → chỉ đổi những điểm ảnh cuối (như lật sang trang bên cạnh).

Hệ quả thú vị: **tìm vị trí của một ảnh không phải là dò hàng tỉ bảng** — vị trí được tính trực tiếp.
Và hệ quả thật thà: phần lớn bảng là nhiễu tĩnh, vì không gian này lớn hơn mọi thứ con người từng chụp.
Trang *Về thư viện* nói rõ điều đó thay vì giấu đi.

## Tính năng

- **Xem theo địa chỉ** — dán địa chỉ hex, mở đúng bảng đó; URL chia sẻ được, cùng địa chỉ thì cùng ảnh
  trên mọi máy.
- **Điều hướng ±1** — nút trước/sau, phím `←` `→`, nhảy ngẫu nhiên, và chế độ chạy quét qua thư viện.
- **Tìm vị trí ảnh** — kéo thả một ảnh; thư viện đưa ảnh về lưới, lượng tử hoá về bảng màu rồi trả về
  địa chỉ chính xác của **bản đã lượng tử hoá**, kèm ảnh nguồn để so sánh. Không có ảnh sẵn? Nút
  *Tìm vị trí một bảng mẫu* tự sinh một bảng của kệ đang chọn và tìm vị trí ngay. Định dạng lạ (SVG,
  HEIC…) được thử thêm qua bộ giải mã `<img>` dự phòng của trình duyệt; nếu vẫn không đọc được, thư viện
  báo rõ tên tệp và gợi ý định dạng nên dùng.
- **Sáu kệ** — cùng một thuật toán trên sáu không gian khác nhau, từ 1-bit đơn sắc đến 640×416 / 4096 màu.
- **Đánh dấu & lịch sử** — chỉ trong `localStorage` của trình duyệt bạn.
- **Nhúng** — iframe tối giản cho từng bảng, hoặc dùng engine như một module ES / API `window.babel`.
- **CLI** — sinh PNG, tìm vị trí ảnh, in thông tin kệ, không cần trình duyệt.

## Bắt đầu

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # bundle tĩnh trong dist/
npm run preview      # phục vụ dist/ tại http://localhost:4173
```

Không có biến môi trường, không có backend. `dist/` là bundle tĩnh, chạy được trên bất kỳ static host
nào (routing bằng hash nên không cần cấu hình rewrite).

## Sáu kệ

| Kệ | Lưới | Bảng màu | Địa chỉ | Số bảng |
|---|---|---|---|---|
| **Lumen** (mặc định) | 48×48 | RGB 3/3/2 — 256 màu | 4.608 hex | ~10^5.549 |
| **Noir** | 64×64 | 1-bit đơn sắc | 1.024 hex | ~10^1.233 |
| **Silver** | 48×48 | 16 bậc xám | 2.304 hex | ~10^2.774 |
| **Aurora** | 96×96 | RGB 2/2/2 — 64 màu | 13.824 hex | ~10^16.646 |
| **Atlas** | 128×128 | RGB 4/4/4 — 4.096 màu | 49.152 hex | ~10^59.185 |
| **Babel** | 640×416 | RGB 4/4/4 — 4.096 màu | 798.720 hex | ~10^961.755 |

Kệ **Babel** dùng đúng kích thước của [Babel Image Archives](https://babelia.libraryofbabel.info/about).
Địa chỉ của nó dài gần 800.000 ký tự nên mỗi bước đi chậm hơn các kệ nhỏ; mọi kệ dùng chung một engine.

## Cách hoạt động

### Địa chỉ

Mỗi điểm ảnh có `b` bit (b = bit/điểm ảnh của kệ). Xếp các điểm ảnh theo hàng, nối `b` bit của từng
điểm thành một chuỗi bit dài đúng `rộng × cao × b`, rồi viết chuỗi đó thành chữ số hex. Số ký tự hex là
`ceil(rộng × cao × b / 4)`; nếu tổng số bit không chia hết cho 4 thì một vài bit 0 được đệm ở đầu.

```
lumen: 48×48 = 2.304 điểm ảnh × 8 bit = 18.432 bit → 4.608 ký tự hex
```

Mỗi ký tự hex có thể là chữ hoa/thường, và dấu cách, dấu chấm, gạch nối khi dán địa chỉ đều được bỏ qua.
Địa chỉ được hiển thị thành năm đoạn theo tinh thần Borges — *Lục giác · Vách · Kệ · Tập · Trang* — chỉ để
dễ đọc; về mặt toán học chúng vẫn là một chuỗi duy nhất.

### Tìm vị trí ảnh

1. Giải mã tệp ảnh thành lưới điểm ảnh gốc. `createImageBitmap` là đường chính; nếu nó từ chối định dạng
   (SVG ở một số trình duyệt, HEIC trên Safari…), thư viện thử lại bằng `<img>` rồi đọc pixel từ canvas.
2. Đưa ảnh vào lưới theo chế độ kéo giãn, phủ kín hoặc vừa khung. Bộ lọc tự tính trung bình theo diện
   tích và độ trong suốt của các điểm ảnh nguồn. Chế độ phủ kín cắt quanh tâm ảnh.
3. Lượng tử hoá từng điểm ảnh về màu gần nhất trong bảng màu của kệ.
4. Đọc từng điểm ảnh thành chữ số và ghép thành địa chỉ.

Ảnh được giải mã và xử lý trong **Web Worker** nếu trình duyệt hỗ trợ, hoặc trên luồng chính khi cần.
Thay đổi tệp, kệ hoặc chế độ khớp khung sẽ thay thế lượt tìm đang chạy.

Địa chỉ mở **bản đã lượng tử hoá**. Thư viện hiển thị ảnh nguồn bên cạnh bảng tìm được và báo độ lệch màu
trung bình. Cùng dữ liệu RGBA đã giải mã, kệ và chế độ sẽ cho cùng một địa chỉ.

### Màu

Mỗi bảng màu là một khối lập phương đều (hoặc một thang xám đều), nên lượng tử hoá là phép làm tròn theo
từng kênh. Thứ tự bit: `r | g | b`, kênh đỏ là bit cao nhất. Bảng màu 4.096 màu chính là khối 16×16×16.

## Dùng engine

### Module ES

```bash
npm run build:lib     # → dist-lib/babel-image-library.mjs
```

```js
import {
  getUniverse, randomAddress, addressToDigits, digitsToRgba,
  digitsToAddress, stepAddress, locateRgba,
} from './babel-image-library.mjs';

const u = getUniverse('atlas');
const address = randomAddress(u);            // chuỗi hex
const digits = addressToDigits(u, address);  // Uint16Array
const rgba = digitsToRgba(u, digits);         // Uint8ClampedArray, u.width * u.height * 4
const next = stepAddress(u, address, +1);     // địa chỉ kế tiếp
const found = locateRgba(u, rgba, u.width, u.height); // địa chỉ của chính ảnh vừa render
```

Engine không phụ thuộc React, DOM hay canvas — dùng được trong trình duyệt, Node, worker, CLI.

### API trong trang

```js
babel.version
babel.universes                       // [{ id, name, width, height, paletteSize, addressLength, imagesLog10 }]
babel.getUniverse('lumen')
babel.randomAddress('lumen')
babel.addressToDigits('lumen', address)
babel.digitsToAddress('lumen', digits)
babel.step('lumen', address, +1)      // địa chỉ kế tiếp / trước đó
babel.render('lumen', address)        // { universe, width, height, address, data: Uint8ClampedArray }
babel.toDataURL('lumen', address, 4)  // PNG phóng to 4×, không nội suy
babel.locationOfRgba('lumen', rgba, width, height, 'cover')
```

### CLI

```bash
npm run cli -- info
npm run cli -- random  --universe noir --out /tmp/noir.png --scale 4
npm run cli -- render  --universe lumen --address <hex> --out /tmp/lumen.png
npm run cli -- search  --universe atlas --input photo.png --mode cover --out /tmp/found.png
```

`--json` cho kết quả máy đọc được; `search` chỉ nhận PNG (có bộ giải mã PNG tự viết, không phụ thuộc
thư viện ngoài).

### Nhúng iframe

```html
<iframe
  src="https://example.org/babel/#/embed/lumen/<địa-chỉ-hex>"
  width="380" height="440" loading="lazy" style="border:0"
  title="Babel — Lumen"></iframe>
```

Nút **Mã nhúng** trong trang xem tạo sẵn đoạn mã với địa chỉ hiện tại.

## Kiểm thử

```bash
npm test             # kiểm tra song ánh, số học địa chỉ, lượng tử hoá, resample và PNG
npm run typecheck
npm run build
```

QA giao diện chạy bằng Chrome headless (puppeteer-core + Chrome có sẵn trên máy):

```bash
npm run preview &                 # phục vụ dist/
npm run qa                        # kiểm thử trình duyệt và chụp ảnh vào .impeccable/review/
```

QA kiểm tra: điều hướng ±1 và phím tắt, ngẫu nhiên, slideshow, bookmark/lịch sử, dán địa chỉ, tìm vị trí
ảnh (so sánh chế độ), vị trí tự tìm lại chính nó, kệ Babel, nhúng iframe, mobile 390px, không tràn
ngang, và không có lỗi console / request hỏng.

## Cấu trúc

```
src/
  core/          engine thuần, không DOM
    types.ts     kiểu dữ liệu, lỗi địa chỉ
    palette.ts   sáu kệ, bảng màu, bảng lượng tử hoá
    address.ts   đóng gói bit ↔ hex, số học địa chỉ, ngẫu nhiên, đoạn Borges
    mapper.ts    điểm ảnh ↔ RGBA
    decode.ts    resample trung bình vùng có alpha, ba chế độ khớp khung
  lib/
    browser.ts   canvas, giải mã tệp, client tìm vị trí ảnh (worker + fallback)
    locate.ts    pipeline tìm vị trí thuần, dùng chung cho worker và main thread
    locate.worker.ts  worker giải mã + tính vị trí
    api.ts       window.babel
    index.ts     bề mặt module ES
  ui/            React: Explorer, Plate, AddressLedger, ControlBar, Search, Universes, About, Embed…
  router.ts      hash router (địa chỉ nằm trong URL)
  styles.css     design system của "đài thiên văn giấy"
cli/             PNG codec tự viết + lệnh babel
tests/           unit test
scripts/qa.ts    QA headless Chrome
docs/            SPEC.md, DIRECTION.md, ảnh chụp
```

## Hiệu năng & giới hạn

- Render và mã hoá/giải mã địa chỉ chạy trên main thread; kệ Babel (798.720 ký tự) mất khoảng vài chục
  mili-giây mỗi bước trên máy hiện đại — đủ nhanh cho slider 1,4 giây nhưng không hợp để bấm liên tục.
- Với ảnh RGBA 12 MP (4.000×3.000), bước tính vị trí mất khoảng 43 ms ở Lumen và 70 ms ở Babel
  trong Node.js trên Apple Silicon, chưa tính thời gian giải mã tệp.
- Ảnh upload được xử lý hoàn toàn trong trình duyệt, không có request nào; worker chỉ là luồng phụ.
- Ảnh trong thư viện là ảnh đã lượng tử hoá; mức mất mát phụ thuộc kệ (Noir 2 màu còn giữ được rất ít).
- Lịch sử và đánh dấu nằm trong `localStorage` (tối đa 24 và 64 mục); xoá dữ liệu trang là thư viện quên hết.
- Không có tài khoản, không có máy chủ, không có theo dõi.

## Thiết kế

Giao diện là một **đài thiên văn giấy**: nền mực xanh đen, lưới toạ độ khắc mờ, ảnh được trình bày như một
bản khắc có khung và dấu góc, chữ serif cho tên và lời, mono cho địa chỉ và số đo, đồng điếu (bronze) cho
dấu khắc và trạng thái. Một chuyển động duy nhất — vệt phơi sáng quét qua bản khắc mỗi khi vị trí đổi.
Chi tiết token và quy ước nằm trong [DESIGN.md](DESIGN.md), hợp đồng hướng thiết kế trong
[docs/DIRECTION.md](docs/DIRECTION.md), đặc tả kỹ thuật trong [docs/SPEC.md](docs/SPEC.md).

## Ghi công

- Jorge Luis Borges, *The Library of Babel* (1941) — ý tưởng gốc.
- [Babel Image Archives](https://babelia.libraryofbabel.info/about) — phiên bản ảnh của thư viện, nguồn cảm
  hứng trực tiếp cho kệ Babel.
- [gallery-of-babel](https://github.com/a22Dv/gallery-of-babel) — một cách diễn giải khác.
- [Thảo luận pháp lý về thư viện ảnh Babel](https://law.stackexchange.com/questions/100984/library-of-babel-image-archives-copyright-and-illegal-images)
  — vì sao "mọi ảnh có thể" là một phép toán chứ không phải một kho tư liệu.

## Giấy phép

MIT. Xem [LICENSE](LICENSE).
