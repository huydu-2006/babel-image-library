# DESIGN.md — Babel, đài thiên văn giấy

Hệ thống thiết kế của Babel Image Library, chốt từ bản dựng đã ship. Mọi token ở đây là nguồn sự thật
cho `src/styles.css`.

## Thế giới

Một **đài thiên văn giấy** đọc bản đồ sao vào ban đêm: nền mực xanh đen, lưới toạ độ khắc mờ, mỗi ảnh là
một bản khắc được gắn trên khung có dấu góc, số đo và địa chỉ viết bằng chữ mono như ký hiệu trên thước
đo. Đồng điếu (bronze) là mực dùng cho dấu khắc, toạ độ và trạng thái đang chọn — không dùng cho trang trí
rải rác.

Sáng/tối được chọn từ cảnh sử dụng: người đọc bản đồ sao vào ban đêm; bản khắc chỉ hiện ra dưới ánh sáng
yếu. Không có chế độ sáng.

## Màu

| Token | Giá trị | Vai trò |
|---|---|---|
| `--ink` | `#060910` | nền toàn trang |
| `--ink-raised` | `#0a0f19` | khung bảng, panel |
| `--ink-panel` | `#0d1421` | toast, lớp nổi |
| `--ink-line` | `#131c2b` | đường kẻ phụ |
| `--paper` | `#ece6d6` | chữ chính |
| `--paper-dim` | `#c6c0b0` | chữ phụ, mô tả |
| `--muted` | `#969eac` | metadata, nhãn nhỏ |
| `--bronze` | `#c9a35c` | nhãn khắc, trạng thái active, link |
| `--bronze-bright` | `#e8cd93` | hover, focus ring, vệt phơi sáng |
| `--bronze-deep` | `#8c6f3a` | scrollbar hover, dấu phụ |
| `--line` | `rgba(236,230,214,.13)` | hairline |
| `--line-strong` | `rgba(236,230,214,.3)` | viền khung chính |
| `--error` | `#e0917a` | lỗi |

Tương phản: `paper` trên `ink` ≈ 15:1; `paper-dim` ≈ 11:1; `muted` ≈ 8:1; `bronze` ≈ 7:1 trên `ink` và
`#141008` trên `bronze` ≈ 7:1 (nút primary). Không dùng chữ xám thuần trên nền màu.

## Chữ

| Token | Giá trị |
|---|---|
| `--font-serif` | `'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif` |
| `--font-sans` | `'Avenir Next', Avenir, 'Helvetica Neue', system-ui, -apple-system, sans-serif` |
| `--font-mono` | `ui-monospace, 'SF Mono', SFMono-Regular, Menlo, Consolas, monospace` |

- Serif: tên kệ, tiêu đề trang, phần đọc dài, lời dẫn (`1.02rem/1.75` cho thân bài; display
  `clamp(2.1rem, 4.6vw, 3.4rem)`, letter-spacing ≥ −0.025em).
- Sans: nhãn UI in hoa, tracking `0.16–0.22em`, `9–10.5px`, weight 500–600.
- Mono: địa chỉ, số đo, magnitude, nhãn `kbd`. Không dùng mono cho câu văn.
- Thân bài giới hạn `--measure: 68ch`.

## Khung & khoảng cách

- Không bo góc đáng kể (`2px` tối đa): đây là bản khắc, không phải card.
- Hairline `1px` cho mọi đường; không dùng `border-left` màu > 1px; không dùng shadow cứng offset.
- Nhịp dọc: `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 88px`; tiêu đề có nhiều khoảng trên hơn dưới.
- Bố cục trình xem: cột nội dung tối đa `1060px` căn giữa, lưới `minmax(0,1fr) 304px`, gap `64px`;
  khung bảng tối đa `min(100%, 54vh)` để thanh điều khiển luôn nằm trong màn hình đầu.
- Nền: lưới khắc hai trục — kinh tuyến nhỏ mỗi 96px, kinh tuyến lớn mỗi 480px, vĩ tuyến mỗi 480px ở
  cường độ thấp hơn; đây là graticule của bản đồ sao, không phải hoạ tiết lặp đều.
- Mobile: xuống một cột ở `1080px`; bảng full chiều ngang; `<=640px` nút phụ co về icon (nhãn ẩn, vẫn có
  `title`/`aria-label`), controls xuống dòng.

## Thành phần

| Thành phần | Quy ước |
|---|---|
| `.plate` | khung bảng: nền `ink-raised`, viền `line-strong`, padding 16px, bóng mờ sâu một lớp; canvas `image-rendering: pixelated`; 4 dấu góc đồng điếu |
| `.plate__sweep` | vệt phơi sáng chạy dọc khi đổi vị trí, 640ms, ease-out; tắt khi `prefers-reduced-motion` |
| `.stage-caption` | hàng chú thích: nhãn in hoa đồng điếu + hex mono + số ký tự |
| `.btn` | chữ in hoa 10.5px tracking .15em, viền hairline; hover → đồng điếu sáng; `--primary` nền đồng điếu chữ mực; `--icon` 44×44; `disabled` giảm 42% |
| `.controls` | thanh điều khiển kiểu dụng cụ: prev/next, random, chạy/dừng, nhịp, đánh dấu |
| `.ledger` | sổ địa chỉ 5 dòng (Lục giác…Trang), số ký tự mỗi đoạn, nút copy |
| `.jump` | form dán địa chỉ: textarea mono, lỗi in đỏ ngay dưới, nút primary |
| `.shelf` | một dòng kệ trong rail: thumb 40px, tên serif, meta mono, active có vạch đồng điếu 1px bên trái |
| `.duo` | so sánh ảnh nguồn / ảnh trong kệ, khung đen cao `clamp(200px,32vh,360px)`, canvas `object-fit: contain` |
| `.dropzone` | vùng thả nét đứt, hover/active viền đồng điếu, `--busy` đổi con trỏ |
| `.toast` | thông báo đáy màn hình, viền đồng điếu (info) hoặc đỏ (error), tự tắt 3,2s |
| `kbd` | viền hairline, nền ink-raised, mono 9.5px |
| `:focus-visible` | outline 2px `bronze-bright`, offset 2px |

## Chuyển động

Một khoảnh khắc duy nhất được tác giả: **vệt phơi sáng** quét qua bản khắc khi vị trí thay đổi
(`plate-sweep`, 640ms, `cubic-bezier(.22,.61,.36,1)`). Toast trượt 220ms. Không có animation vào trang
lặp lại cho mọi section. `prefers-reduced-motion: reduce` tắt toàn bộ và ẩn vệt sáng.

## Trạng thái

- Hover: đồng điếu sáng + viền đồng điếu, không đổi kích thước.
- Focus: ring 2px, luôn hiện khi bàn phím; dropzone nhận viền focus qua `:has(input:focus-visible)` vì
  input thật là hộp 1×1 bị cắt.
- Disabled: opacity .42, cursor not-allowed.
- Loading: nút chạy đổi thành "Dừng"; dropzone đổi sang "Đang đọc ảnh…".
- Error: khối `form-error` viền đỏ + chữ đỏ; lỗi địa chỉ nêu số ký tự cần.
- Empty: rail "Đã ghé"/"Đã đánh dấu" có lời giải thích thay vì khoảng trống.

## Bề mặt trình duyệt

`::selection` đồng điếu mờ; scrollbar mảnh nền mực, thumb xanh đậm, hover đồng điếu sâu; `kbd` có viền;
link có `text-underline-offset: 3px` và màu gạch chân theo đồng điếu; `color-scheme: dark`.

## Giọng văn (tiếng Việt)

- Nút đặt tên hành động: "Ngẫu nhiên", "Mở vị trí", "Sao chép địa chỉ", "Mã nhúng".
- Lỗi nêu vấn đề và cách sửa: "Địa chỉ dài 3 ký tự, nhưng Lumen cần đúng 4.608 ký tự hex."
- Không hứa hẹn thần bí: nói thẳng phần lớn thư viện là nhiễu và ảnh tìm được là bản đã lượng tử hoá.
- Xưng "thư viện", gọi người đọc là "bạn"; câu ngắn, không emoji, không dấu chấm than.
