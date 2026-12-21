# TeleScope

[Mở TeleScope](https://namha-mg.github.io/tele-analystic/) · [GitHub Actions](https://github.com/namha-MG/tele-analystic/actions)

## Dùng trực tiếp trên GitHub Pages

Mở liên kết riêng từ TeleScope-private.txt trên máy tin cậy, bấm Tạo mã QR và quét trong Telegram → Cài đặt → Thiết bị. Không cần chạy Python. Liên kết có khóa mở cấu hình ứng dụng Telegram trong phần sau dấu #. Giữ kín như mật khẩu. Khóa được xóa khỏi thanh địa chỉ sau khi mở. Khi tải lại trang hãy mở lại liên kết riêng. Liên kết công khai cho phép nhập thông tin API riêng.

Mỗi tab chạy một phiên Telegram trong bộ nhớ và kết nối tới Telegram bằng WebSocket. Đăng xuất trước khi đóng tab. Nếu quên, hãy kết thúc phiên trong Telegram → Thiết bị. Không chia sẻ QR hoặc liên kết riêng. Chỉ sử dụng khi tin cậy mã đang được triển khai. Không tải .env và TeleScope-private.txt lên GitHub.

## Chạy máy chủ riêng trên Windows

1. Cài Python 3.13. Chạy start.cmd trong thư mục mã nguồn rồi mở http://127.0.0.1:8765/.
2. Bấm Đăng nhập Telegram. Lấy API ID và API Hash của chính bạn tại [API development tools](https://my.telegram.org). Hoặc đặt TELEGRAM_API_ID và TELEGRAM_API_HASH trong .env cùng thư mục server.py.
3. Quét QR từ Telegram → Cài đặt → Thiết bị. Nếu đã bật xác minh hai bước, nhập mật khẩu trên máy.
4. Chọn nhóm bảng vàng và nhóm review bạn có quyền đọc. Bấm Đồng bộ. Bấm Cập nhật để đọc lại khi cần.
5. Đăng xuất từ nút tài khoản trước khi đóng máy chủ. Nếu máy chủ bị tắt đột ngột, kiểm tra và kết thúc phiên Tele Analytic Local trong Telegram → Thiết bị.

Dùng trên máy riêng. Mọi người dùng trên cùng máy có thể mở trang cục bộ khi máy chủ chạy. Phiên Telegram nằm trong RAM của tiến trình. Đóng tab không đăng xuất. Ảnh, bài đăng và mục đã lưu trên trang mất khi tải lại. Không công khai cổng 8765. Chỉ xử lý nội dung được phép sử dụng.

## Giới hạn

Đọc tối đa 500 tin bảng vàng và 1.000 tin nhóm review. Mỗi bài hồ sơ cần một username dạng @ hoặc t.me. Dùng bài mới nhất cho mỗi username. Tin nhóm review khớp một hồ sơ được tính là review, có thể gồm cả trò chuyện. Giá trung bình bỏ qua hồ sơ thiếu giá. Kiểm tra bài gốc vì giá, giờ và tên được suy ra từ văn bản. Không tự tham gia nhóm.

## CI/CD

Chọn GitHub Actions trong Settings → Pages. Push lên main sẽ kiểm tra JavaScript, bộ phân tích, máy chủ Python rồi build trang tĩnh bằng Node 24, pnpm install --frozen-lockfile --ignore-scripts và node build.mjs. Backend Python là tùy chọn. Sau khi cập nhật mã cục bộ, khởi động lại start.cmd.
