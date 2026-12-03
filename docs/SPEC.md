# Đặc tả kỹ thuật — Babel Image Library

Phiên bản engine 1.0.0. Tài liệu này là nguồn sự thật cho các bất biến toán học và định dạng dữ liệu;
mọi thay đổi hành vi phải cập nhật file này.

## 1. Không gian ảnh

Một **kệ (universe)** là bộ ba cố định `(width, height, palette)`.

- `pixelCount P = width × height`
- `bitsPerPixel b` bằng độ sâu bit của bảng xám, hoặc `b = lr + lg + lb` với bảng RGB.
- `paletteSize = 2^b` (luôn là luỹ thừa của 2; nhờ vậy chỉ số màu vừa khít `b` bit).
- Số bức ảnh khả dĩ `N = paletteSize^P = 2^(b·P)`.

Sáu kệ hiện có:

| id | w×h | palette | b | P | N (≈) | địa chỉ (hex) |
|---|---|---|---|---|---|---|
| lumen | 48×48 | rgb [3,3,2] | 8 | 2.304 | 10^5.549 | 4.608 |
| noir | 64×64 | gray 1 | 1 | 4.096 | 10^1.233 | 1.024 |
| silver | 48×48 | gray 4 | 4 | 2.304 | 10^2.774 | 2.304 |
| aurora | 96×96 | rgb [2,2,2] | 6 | 9.216 | 10^16.646 | 13.824 |
| atlas | 128×128 | rgb [4,4,4] | 12 | 16.384 | 10^59.185 | 49.152 |
| babel | 640×416 | rgb [4,4,4] | 12 | 266.240 | 10^961.755 | 798.720 |

`địa chỉ = ceil(P · b / 4)` ký tự hex.

## 2. Bijection: ảnh ↔ địa chỉ

### 2.1 Điểm ảnh → chữ số

Điểm ảnh xếp theo hàng (row-major): `i = y·width + x`, `0 ≤ i < P`.

Với bảng RGB `(lr, lg, lb)`:

```
digit = (rIdx << (lg + lb)) | (gIdx << lb) | bIdx
rIdx  = round(r · (2^lr − 1) / 255)      (và tương tự cho g, b)
```

Với bảng xám `b` bit:

```
luma  = (2126·r + 7152·g + 722·b) / 10000        // Rec. 709
digit = round(luma · (2^b − 1) / 255)
```

### 2.2 Chữ số → bit → hex

Nối `b` bit của từng điểm ảnh theo thứ tự tăng dần của `i`, bit cao trước (MSB-first). Tổng cộng
`T = b·P` bit. Nếu `T % 4 ≠ 0`, đệm `pad = (4 − T % 4) % 4` bit 0 vào **đầu** chuỗi bit, rồi viết toàn bộ
thành chữ số hex thường (0–9, a–f). Độ dài kết quả luôn đúng `ceil(T/4)`.

Địa chỉ chuẩn (canonical) là chuỗi hex thường, không dấu phân cách, có đúng độ dài của kệ. Các bit đệm ở
đầu bắt buộc bằng 0 — nếu không, địa chỉ bị coi là không chuẩn.

Ví dụ với kệ một điểm ảnh 1 bit, `pad = 3`, nên pixel = 1 (0b1) → địa chỉ `"1"`; pixel = 0 → `"0"`.
Với 9 điểm ảnh 1 bit (`T = 9`, `pad = 3`), 9 bit được đệm thành 3 nibble; địa chỉ `"7ff"` bị từ chối vì
3 bit đệm đầu khác 0.

### 2.3 Số học

Địa chỉ tương ứng một số nguyên `s ∈ [0, N)`. Chữ số cuối cùng là bit thấp nhất (pixel cuối cùng, góc
dưới-phải). Do đó:

```
address(s + 1) = địa chỉ của ảnh mà chỉ điểm ảnh cuối cùng tăng 1
```

Cộng/trừ trong không gian modulo `N` được thực hiện trên mảng chữ số cơ số `paletteSize`, carry từ cuối
về đầu; carry tràn ra ngoài được bỏ (đây chính là modulo `N`). Nhảy `±k` với `k` là số nguyên an toàn
trong JavaScript cũng dùng thuật toán này.

### 2.4 Ngẫu nhiên

Sinh `ceil(b·P/8) + 1` byte từ `crypto.getRandomValues` (chia lô 65.536 byte vì API giới hạn), đọc `b` bit
mỗi điểm ảnh. Vì `paletteSize = 2^b`, phép lấy bit không tạo thiên lệch: mọi địa chỉ đồng xác suất.

### 2.5 Đoạn Borges

Địa chỉ được chia thành 5 đoạn liên tiếp với tỉ lệ `5% · 10% · 15% · 20% · 50%` (làm tròn, mỗi đoạn ít
nhất 1 ký tự) và gắn nhãn *Lục giác · Vách · Kệ · Tập · Trang*. Đây thuần tuý là cách trình bày; phép
parse ghép các đoạn theo thứ tự nên không mất thông tin.

### 2.6 Kiểm tra & chuẩn hoá

- Độ dài phải đúng `ceil(P·b/4)`.
- Chỉ nhận `[0-9a-fA-F]` sau khi bỏ các ký tự ngăn cách.
- Bỏ khoảng trắng, `.`, `_`, `-`, `–`, `—`, `:`, `/`, `·`, `•`, `|`, `,`; bỏ tiền tố `0x`; chuyển chữ
  thường.
- Ném `AddressError` với mã `length | alphabet | canonical | empty`; thông điệp nêu vị trí hoặc số ký tự
  cần có.

## 3. Render

`digitsToRgba` tra bảng `paletteLut` (RGBA) và ghi `Uint8ClampedArray` kích thước `P·4`. Không có phép
toán màu nào khác; alpha luôn 255.

## 4. Tìm vị trí ảnh

1. Giải mã tệp bằng `createImageBitmap`, vẽ ở kích thước gốc vào canvas, đọc `ImageData`; nếu
   `createImageBitmap` từ chối định dạng (SVG ở một số trình duyệt, HEIC trên Safari…), thử lại bằng một
   phần tử `<img>` và đọc pixel qua canvas — cùng một đường resample phía sau nên vẫn deterministic.
2. Tính vùng nguồn theo chế độ khớp khung.
   - `stretch` ánh xạ toàn bộ ảnh lên lưới.
   - `cover` cắt quanh tâm theo tỉ lệ lưới, giữ toạ độ lẻ nếu đường cắt đi qua một phần điểm ảnh.
   - `contain` thu vừa lưới và thêm viền đen.
3. Tính trung bình mỗi vùng theo phần diện tích được phủ. Màu được nhân alpha trước khi lấy trung bình,
   rồi hoà lên nền đen. Khi mỗi điểm ảnh đích tương ứng với một khối vuông nguyên điểm ảnh nguồn,
   dùng bộ lọc hộp số nguyên trong một lượt.
4. Lượng tử hoá từng điểm ảnh theo mục 2.1.
5. Đọc điểm ảnh thành chữ số, ghép địa chỉ theo mục 2.2.

Toàn bộ bước 1–5 chạy trong một **Web Worker** riêng (`src/lib/locate.worker.ts`) khi worker hỗ trợ
`createImageBitmap` + `OffscreenCanvas`; nếu không, cùng pipeline thuần (`src/lib/locate.ts`) chạy trên
main thread. Việc đổi tệp, kệ hoặc chế độ khớp khung sẽ thay thế lượt tìm trước. Kết quả chỉ xuất hiện
khi khớp với lựa chọn hiện hành.

Vị trí trả về là của ảnh **sau lượng tử hoá**. Cùng dữ liệu RGBA đã giải mã, kệ và chế độ sẽ cho cùng
địa chỉ trong worker, main thread và CLI. Dữ liệu giải mã có thể thay đổi theo bộ giải mã và cách xử lý màu
của trình duyệt. Các địa chỉ đã lưu vẫn mở đúng bảng. Khi tìm lại một số ảnh nguồn, kết quả có thể đổi do
bộ lọc lấy trung bình trực tiếp trên từng vùng và cắt đúng quanh tâm.

## 5. Bất biến kiểm thử

- `addressToDigits(digitsToAddress(d)) = d` với mọi `d` (round-trip, mọi kệ).
- `digitsToRgba → rgbaToDigits` là song ánh trên không gian chữ số (không mất thông tin).
- `+1` rồi `−1` là đồng nhất; `0 − 1 = max`; `max + 1 = 0`.
- Địa chỉ có bit đệm khác 0 bị từ chối.
- Resample của ảnh đồng màu giữ nguyên màu; thu nhỏ ảnh 2×2 đen-trắng cho giá trị trung bình.
- Tìm lại vị trí của một bảng đã render cho ra đúng địa chỉ ban đầu, kể cả PNG phóng to 5× bằng nội suy lân cận gần nhất.
- PNG codec tự viết round-trip đúng từng byte RGBA.

## 6. Hiệu năng

- Render 48×48: dưới 2 ms; giải mã địa chỉ 4.608 ký tự: dưới 1 ms.
- Kệ Babel: mỗi bước gồm giải mã 798.720 ký tự + mã hoá lại; ngân sách mục tiêu dưới 100 ms trên máy
  hiện đại. Slider mặc định 1,4 giây nên UI luôn kịp; không khuyến khích bấm liên tục ở kệ này.
- Chi phí tìm vị trí ảnh phụ thuộc kích thước lưới nguồn và đích. Với ảnh RGBA 12 MP (4.000×3.000),
  lượt tính trong Node.js trên Apple Silicon mất khoảng 43 ms ở Lumen và 70 ms ở Babel, chưa tính giải mã.
- Không dùng BigInt: toàn bộ địa chỉ được xử lý như chuỗi bit, nên chi phí tuyến tính theo số điểm ảnh.

## 7. URL

```
#/                          → chuyển tới một bảng ngẫu nhiên của kệ mặc định
#/u/<kệ>/<hex|random>       → trình xem
#/embed/<kệ>/<hex>          → trình xem tối giản cho iframe
#/search                    → tìm vị trí ảnh
#/universes                 → danh sách kệ
#/about                     → giải thích
```

Địa chỉ nằm trong fragment nên trang tĩnh không cần rewrite; deep link chia sẻ được.

## 8. Định dạng lỗi

`AddressError { code, message }` báo lỗi khi đọc địa chỉ. CLI in `babel: <message>` ra stderr và thoát với mã 1.
CLI đọc PNG không xen kẽ, gồm ảnh xám, RGB, ảnh có alpha và ảnh bảng màu. Bộ giải mã kiểm tra
checksum và đọc độ trong suốt trong cả kênh alpha lẫn chunk `tRNS`.

## 9. Phụ thuộc

Runtime: React 18 duy nhất. Engine (`src/core`, `src/lib/index.ts`) không phụ thuộc gì ngoài chuẩn
ECMAScript. CLI dùng `node:zlib` và `node:fs`, không thư viện ngoài.
