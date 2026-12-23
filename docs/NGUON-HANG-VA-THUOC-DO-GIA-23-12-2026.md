# KK-MALL - NGUỒN HÀNG MỚI VÀ THƯỚC ĐO GIÁ THỊ TRƯỜNG (23/12/2026)

CÔNG TY TNHH KK-MALL · www.kk-mall.com · Tài liệu vận hành nội bộ

## 1. Tóm tắt

| Hạng mục | Kết quả |
|---|---|
| Nguồn bán lẻ mới đưa vào danh bạ | **23 website** (đạt đo kỹ thuật trong 71 ứng viên của 3 đợt thăm dò) |
| Chu kỳ làm mới hàng hóa, giá, ảnh | Giữ nguyên: thu thập tổng 3 giờ/lần; săn giá theo mã chạy liên tục; chuỗi bán lẻ 4 giờ/lần |
| Kiểm định nguồn mới | **Tự động** mỗi chu kỳ (trước đây phải rà tay) |
| Phương thức chứng minh trực quan thứ 2 | **Thước đo giá thị trường** niêm phong SHA-256, khách tự kiểm ngay trên trình duyệt |
| Sự cố backend 07/12 - 23/12 | Đã khắc phục ngày 23/12, giám sát xanh trở lại |
| Chu kỳ thu thập 23/12 15:00 (UTC) | 5.185 SP có thước đo · 957 SP giá KK thấp hơn trung vị · 0 SP thấp nhất · root `e25b4e34…` |

## 2. Sự cố backend (07/12 - 23/12/2026)

- Hiện tượng: quy trình giám sát 30 phút báo lỗi liên tục; backend Apps Script không chạy lần nào trong 7 ngày.
- Nguyên nhân: Google thu hồi ủy quyền của dự án Apps Script "KK-MALL Backend", đường dẫn exec trả trang "Authorization needed".
- Khắc phục: chủ tài khoản cấp lại quyền; chạy lại hàm `hourly`; `?a=config` trả JSON bình thường; giám sát chạy lại thành công, sự cố #23 tự đóng.
- Phòng ngừa: giám sát đã phát hiện đúng sự cố; khi gặp lại chỉ cần mở trình soạn thảo Apps Script, chọn hàm `hourly` (không chọn hàm đầu danh sách) và cấp quyền.
- Tài khoản nhận tiền vẫn ở trạng thái **tạm gỡ** (`bank_paused = true`) theo quyết định trước đó.

## 3. Nguồn hàng mới

### 3.1 Quy trình thăm dò (mới): `Source probe (manual)`

- Tệp: `.github/workflows/source-probe.yml`, chạy tay với 2 đầu vào: `at` (tên miền AccessTrade) và `sites` (mã ứng viên trong `collector/hunt-candidates.js`).
- Bước 1 - AccessTrade: chỉ in siêu dữ liệu (tổng bản ghi, tuổi bản ghi mới nhất, trạng thái file datafeed tĩnh). Không in tên, giá sản phẩm.
- Bước 2 - Website bán lẻ: đọc robots.txt (từ chối là dừng), sitemap, đếm trang trùng mã model với chỉ mục KK-MALL, đọc 4 trang mẫu xem có giá và tình trạng hàng trong dữ liệu chuẩn schema.org hay không.
- Tiêu chí đạt: robots cho phép + có trang trùng mã + trang mẫu có giá.

### 3.2 Kết quả 3 đợt thăm dò ngày 23/12

| Đợt | Ứng viên | Đạt | Ghi chú |
|---|---|---|---|
| 3 | 34 | 11 | 11 chặn kết nối / robots, 5 không có dữ liệu giá, 7 không trùng mã |
| 4 | 22 | 7 | Hoàng Hà Mobile đạt nhưng trùng nguồn đã có; CellphoneS trang SP không có giá |
| 5 | 13 | 5 | Chiaki đạt kỹ thuật nhưng là sàn TMĐT nhiều gian hàng - không đưa vào |
| **Tổng** | **69 website + 1 tên miền AccessTrade** | **23** | |

### 3.3 Danh sách 23 nguồn mới (collector/hunt-sites.js, mục "DOT 3 (23/12/2026)")

| # | Nguồn | Nhóm hàng chính | Phạm vi giao đã xác minh |
|---|---|---|---|
| 1 | LocknLock Việt Nam (chính hãng) | Gia dụng | Giao tận nơi (`vn`) |
| 2 | XTmobile | Điện thoại, Apple | Chưa xác minh (`check`) |
| 3 | Đức Huy Mobile | Điện thoại | `check` (có hàng xách tay / like new) |
| 4 | Playzone | Máy chơi game, phụ kiện | `check` |
| 5 | Bình Minh Digital | Máy ảnh, ống kính | `check` |
| 6 | Zshop | Máy ảnh | `check` |
| 7 | TechOne | Điện thoại, laptop | `check` |
| 8 | Viễn Thông A | Điện thoại, điện máy | `check` |
| 9 | Malloca (chính hãng) | Thiết bị bếp | `check` |
| 10 | Kocher (chính hãng) | Thiết bị bếp | `check` |
| 11 | Điện Quang (chính hãng) | Đèn, thiết bị điện | `check` |
| 12 | Anh Khuê Watch | Đồng hồ | `check` |
| 13 | Mega Technology | Máy tính, linh kiện | `check` |
| 14 | Điện Thoại Vui | Điện thoại, phụ kiện | `check` |
| 15 | 3K Shop | Âm thanh, phụ kiện | `check` |
| 16 | Nagakawa (chính hãng) | Điện lạnh, gia dụng | `check` |
| 17 | Bếp Hoàng Cương | Thiết bị bếp | `check` |
| 18 | My Kingdom | Đồ chơi | `check` |
| 19 | Sony Store Việt Nam (chính hãng) | Âm thanh, máy ảnh, TV | `check` |
| 20 | Mac24h | Apple | `check` |
| 21 | Viettablet | Điện thoại, máy tính bảng | `check` |
| 22 | Bibo Mart | Mẹ và bé | `check` |
| 23 | Kids Plaza | Mẹ và bé | `check` |

Ý nghĩa phạm vi giao:
- `vn`: giao toàn quốc đã đọc được chính sách công bố → được dùng định giá công khai.
- `check`: chưa đọc được chính sách giao toàn quốc → offer rẻ hơn vào tab Duyệt cho quản trị; vẫn là điểm giá trên thước đo thị trường.
- Đổi một nguồn sang `vn` khi đã đọc được chính sách giao hàng: sửa `reach: 'vn'` và thêm `ship: { tiers, bulky, note }` trong `collector/hunt-sites.js`.

Không đưa vào (có lý do):
- Chiaki: sàn TMĐT nhiều gian hàng - nguyên tắc chỉ lấy kênh chính thức, không lấy dữ liệu sàn.
- Hoàng Hà Mobile: đã có trong `collector/retail.js` (nguồn `hoangha`).
- CellphoneS (trang SP): dữ liệu chuẩn không có giá.
- Các website robots/sitemap từ chối (403, lỗi chứng chỉ, từ chối kết nối): tôn trọng, không vượt.

### 3.4 Tự kiểm định nguồn mới (thay cho rà tay)

- Nguồn mới vào danh bạ với `hold: 1`. Mỗi chu kỳ thu thập, hệ thống so giá trùng mã của nguồn đó với giá nguồn đang dùng của chính sản phẩm (chu kỳ trước).
- **Đạt** khi có ≥ 15 sản phẩm trùng mã có giá đối chứng và ≥ 85% giá nằm trong biên 0,6 - 1,6 lần → nguồn "tốt nghiệp" ngay chu kỳ đó, dùng phạm vi giao đã khai.
- Tính lại mỗi chu kỳ: chất lượng tụt → tự quay về chế độ kiểm định. Nhật ký công khai chỉ in số lượng, không in tên nguồn.
- Tham số: `HOLD_AUTO_MIN` (mặc định 15), `HOLD_AUTO_OK` (mặc định 0.85).
- Nguồn mới cần vài vòng săn giá (chạy liên tục) mới đủ dữ liệu; kỳ vọng các nguồn lớn tốt nghiệp trong 24 - 48 giờ.

### 3.5 Kênh AccessTrade (datafeed đối tác)

| Nguồn | Tình trạng 23/12 | Hệ quả |
|---|---|---|
| Thế Giới Di Động, Điện Máy Xanh | Datafeed 52 ngày không cập nhật | Đã bỏ khỏi so giá (ngưỡng 45 ngày); giá vẫn lấy qua săn giá theo mã |
| CellphoneS | Datafeed 35,6 ngày | **Sẽ bị bỏ khoảng 01/01/2027** khi quá 45 ngày |
| Vascara | Mới (0,8 ngày, 1.514 bản ghi) | Chưa đưa vào: thời trang không có mã model, cần thiết kế riêng |
| Các nhà bán khác đã thử | 145 - 1.948 ngày | Không dùng |

## 4. Thước đo giá thị trường - phương thức chứng minh trực quan thứ 2

### 4.1 Khách hàng thấy gì

Trong cửa sổ mỗi sản phẩm có ≥ 2 người bán cùng mã model:
- Một trục giá: mỗi chấm là một người bán (tên được ẩn), màu theo hạng kênh (xanh lá: chuỗi bán lẻ / chính hãng; xanh dương: nhà bán uy tín; xám: khác); chấm rỗng là giá đọc hơn 3 ngày.
- Mốc đỏ là giá KK-MALL; vạch đứt là trung vị thị trường; hai đầu là giá thấp nhất và cao nhất.
- Dòng kết luận trung thực, tự chọn 1 trong 3:
  - "Giá KK-MALL thấp nhất trong n người bán cùng mã model" (chỉ khi đúng);
  - "Thấp hơn trung vị thị trường x% · cao hơn giá thấp nhất y đ" kèm giải thích phần chênh là phí dịch vụ mua hộ (giao tận nhà, hóa đơn, kiểm hàng thật, hoàn tiền 100% nếu nguồn hết hàng);
  - "Giá KK-MALL so với n người bán cùng mã model".
- Dấu niêm phong: trình duyệt của khách **tự tính lại SHA-256** từ dữ liệu gốc và báo "Niêm phong SHA-256 khớp" hoặc cảnh báo không khớp; có liên kết "Dữ liệu gốc".

### 4.2 Điểm dữ liệu nào được đưa lên thước đo

Chỉ điểm giá đã kiểm chứng:
- Offer đã qua bộ lọc tin cậy (trùng mã, còn hàng, bán online, không ngoại lai);
- Offer trùng mã của nguồn chỉ còn thiếu xác minh phạm vi giao (`check`).

Không đưa: nguồn đang kiểm định, nguồn chỉ giao theo vùng, ghép chéo rẻ bất thường, offer bị bộ lọc lịch sử giữ, giá đại lý đối tác. Mỗi người bán 1 điểm (giá tới tay thấp nhất, đã gồm phí giao ước tính); tối đa 12 điểm (11 rẻ nhất + đắt nhất).

### 4.3 Niêm phong và kiểm chứng

- Chuỗi niêm phong mỗi sản phẩm: `MKT|<mã SP>|<thời điểm>|<giá KK>|<giá:hạng:độ tươi>,...` → SHA-256.
- Dữ liệu công khai: `site/api/mkt/00.json` … `99.json` (chia theo 2 số cuối mã SP), gồm `at`, `root`, `mode`, `algo`, `items`.
- Gốc tổng: `root = SHA-256("MKTROOT|" + at + "|" + nối các hash)`; ghi vào sổ cái `ledger-roots.json` (trường `mr`, `mn`) cùng gốc giá → không sửa lùi được.
- Tóm tắt trong `meta.json` → `meta.mkt = { root, n, at, mode, cmp, below, min }`.

### 4.4 Chế độ hiển thị (`MKT_RULER`, đặt trong Secret/biến môi trường của quy trình thu thập)

| Giá trị | Hiển thị cho |
|---|---|
| `all` (mặc định đang dùng) | Mọi sản phẩm có ≥ 2 người bán - minh bạch tối đa |
| `median` | Chỉ sản phẩm có giá KK thấp hơn trung vị thị trường |
| `min` | Chỉ sản phẩm có giá KK thấp nhất |
| `off` | Tắt |

### 4.5 Ranh giới pháp lý và trung thực

- Giá KK-MALL = giá tới tay rẻ nhất của nguồn mua được + phí dịch vụ (18.000 / 26.000 / 32.000 đ). Vì vậy giá KK thường **không** thấp hơn mọi nguồn, trừ khi dùng giá đại lý đối tác.
- Luật Quảng cáo cấm dùng từ "nhất" khi không có tài liệu hợp pháp chứng minh. Website **không** tuyên bố "rẻ nhất Việt Nam"; mọi kết luận giới hạn trong "các người bán cùng mã model KK-MALL đối chiếu", kèm thời điểm và dữ liệu niêm phong.
- Hai phương thức chứng minh bổ trợ nhau: (1) Sổ cái giá niêm phong SHA-256 + Merkle (chống sửa lịch sử giá); (2) Thước đo giá thị trường (khách thấy ngay vị trí giá KK giữa thị trường và tự kiểm).
- Cách hợp pháp để giá KK thực sự thấp nhất: mở rộng **giá đại lý đối tác** (`collector/partners.js`) - khi đó dòng "thấp nhất trong n người bán" tự xuất hiện.

## 5. Tệp đã thay đổi

| Tệp | Nội dung |
|---|---|
| `collector/quality.js` | `rulerOf`, `rulerShow`, `rulerStr`, `rulerHash`, `rulerRoot` |
| `collector/collect.js` | Ghi 100 phân mảnh thước đo, `meta.mkt`, chế độ `MKT_RULER`; tự kiểm định nguồn mới |
| `collector/publish.js` | Sổ cái gốc lưu thêm `mr`, `mn` |
| `collector/hunt-sites.js` | 23 nguồn mới |
| `collector/hunt-candidates.js` | Ứng viên đợt 3 - 5 |
| `collector/feeds.js` | Lệnh `probe-at` thăm dò AccessTrade |
| `.github/workflows/source-probe.yml` | Quy trình thăm dò nguồn (chạy tay) |
| `site/kk-smart.js`, `site/index.html`, `site/demo-shim.js`, `site/sw.js` | Biểu đồ thước đo, tự kiểm SHA-256, tuyến `/api/mkt/xx`, phiên bản bộ nhớ đệm |
| `tests/collector/quality.test.js`, `tests/collector/match.test.js` | Kiểm thử thước đo; test datafeed không còn hỏng theo ngày thật |

## 6. Việc tiếp theo đề xuất

1. Đọc chính sách giao hàng của các nguồn lớn (Viễn Thông A, Mega, Điện Thoại Vui, Sony Store) để chuyển sang `vn` - mỗi nguồn chuyển là thêm nguồn định giá công khai.
2. Ký giá đại lý với 2 - 3 nhà phân phối ngành hàng bán chạy để có giá KK thấp nhất thật trên thước đo.
3. Trước 01/01/2027: liên hệ AccessTrade về datafeed CellphoneS / Thế Giới Di Động / Điện Máy Xanh không cập nhật.

## 7. Thực hiện đề xuất (23/12/2026, cập nhật)

### 7.1 Xác minh chính sách giao hàng (đã làm, tự động áp dụng)

| Nguồn | Kết quả đọc chính sách | Cấu hình mới |
|---|---|---|
| Sony Store Việt Nam | Giao trong lãnh thổ Việt Nam trừ Trường Sa, Hoàng Sa, Cồn Cỏ; phí không công bố | `vn`, phí dự phòng 40.000đ, cồng kềnh 80.000đ |
| Mega Technology | Giao 63 tỉnh thành; laptop miễn phí; đơn từ 1.000.000đ miễn phí trừ bàn ghế, máy in, case, PC, màn hình, máy chiếu | `vn-small` (hàng cồng kềnh chỉ duyệt tay), dưới 1 triệu dự phòng 40.000đ |
| Viễn Thông A | Trang chủ chỉ ghi "giao miễn phí", không có trang chính sách | Giữ `check` |
| Điện Thoại Vui | Chuỗi sửa chữa, không công bố chính sách giao hàng | Giữ `check` |

Ngay khi Sony Store, Mega qua tự kiểm định, giá của 2 nguồn này vào định giá công khai và thước đo thị trường.

### 7.2 Giá đại lý nhà phân phối

Thư mời DGW, Petrosetco, Synnex FPT đã soạn sẵn từ 15/11 trong mục Thư nháp Gmail. Thư nhắc lại (gửi sau 5 ngày làm việc nếu chưa phản hồi):

> Tiêu đề: KK-MALL - Đề nghị hợp tác đại lý phân phối (nhắc lại)
>
> Kính gửi Phòng Kinh doanh Kênh,
>
> CÔNG TY TNHH KK-MALL (MST 0111694057) đã gửi đề nghị trở thành đại lý bán lẻ trực tuyến cho các dòng sản phẩm Quý công ty phân phối. KK-MALL hiện niêm yết khoảng 48.000 sản phẩm, cập nhật giá 3 giờ/lần, công khai lịch sử giá niêm phong SHA-256 và cam kết tuân thủ giá bán lẻ tối thiểu theo hợp đồng.
>
> Chúng tôi đề nghị: (1) nhận bảng giá đại lý dạng Excel hoặc Google Sheets; (2) điều khoản đặt hàng, thanh toán, giao hàng toàn quốc; (3) một buổi trao đổi trực tuyến 30 phút trong tuần tới.
>
> Trân trọng,
> CÔNG TY TNHH KK-MALL - info@kk-mall.com - www.kk-mall.com

### 7.3 Thư gửi AccessTrade

AccessTrade không công bố email hỗ trợ trên trang công khai: gửi qua mục Hỗ trợ / tạo yêu cầu trong tài khoản Publisher.

> Tiêu đề: Đề nghị kiểm tra datafeed không cập nhật - Thế Giới Di Động, Điện Máy Xanh, CellphoneS
>
> Kính gửi ACCESSTRADE,
>
> Tài khoản Publisher của CÔNG TY TNHH KK-MALL đang dùng API datafeed (v1/datafeeds). Ngày 23/12/2026, bản ghi mới nhất của thegioididong.com và dienmayxanh.com đã 52 ngày, cellphones.com.vn 35,6 ngày; file datafeed tĩnh của các nhà bán trên trả lỗi HTTP. Đề nghị ACCESSTRADE: (1) kiểm tra và khôi phục cập nhật datafeed; (2) cho biết chiến dịch nào đang được duyệt cho tài khoản chúng tôi (API danh sách chiến dịch trả về 0); (3) hướng dẫn đăng ký datafeed các nhà bán điện máy, công nghệ khác.
>
> Trân trọng,
> CÔNG TY TNHH KK-MALL - info@kk-mall.com
