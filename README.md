# TeleScope

[Mở TeleScope](https://namha-mg.github.io/tele-analystic/) · [GitHub Actions](https://github.com/namha-MG/tele-analystic/actions)

## Dùng trực tiếp trên GitHub Pages

Mở trang công khai và bấm Đăng nhập Telegram. Trên điện thoại, nhập số đã đăng ký, bấm Nhận mã rồi quay lại cùng tab để nhập mã Telegram gửi. Nếu bật xác minh hai bước, nhập mật khẩu khi được hỏi. Trên máy tính, có thể quét QR hoặc chọn Dùng số điện thoại. Không cần Python hoặc nhập thông tin ứng dụng. Mỗi người dùng tài khoản Telegram riêng. Cấu hình ứng dụng dùng chung có thể được trích xuất từ bản build Pages. Biến PUBLIC_TELEGRAM_APP_KEY được đưa vào mã JavaScript công khai.

Mỗi tab chạy một phiên Telegram trong bộ nhớ và kết nối tới Telegram bằng WebSocket. Đăng xuất trước khi đóng tab. Nếu quên, hãy kết thúc phiên trong Telegram → Thiết bị. Không chia sẻ QR hoặc liên kết riêng. Chỉ sử dụng khi tin cậy mã đang được triển khai. Không tải .env và TeleScope-private.txt lên GitHub.

## Chạy máy chủ riêng trên Windows

1. Cài Python 3.13. Chạy start.cmd trong thư mục mã nguồn rồi mở http://127.0.0.1:8765/.
2. Bấm Đăng nhập Telegram. Lấy API ID và API Hash của chính bạn tại [API development tools](https://my.telegram.org). Hoặc đặt TELEGRAM_API_ID và TELEGRAM_API_HASH trong .env cùng thư mục server.py.
3. Quét QR từ Telegram → Cài đặt → Thiết bị. Nếu đã bật xác minh hai bước, nhập mật khẩu trên máy.
4. Chọn nhóm bảng vàng và nhóm review bạn có quyền đọc. Bấm Đồng bộ. Bấm Cập nhật để đọc lại khi cần.
5. Đăng xuất từ nút tài khoản trước khi đóng máy chủ. Nếu máy chủ bị tắt đột ngột, kiểm tra và kết thúc phiên Tele Analytic Local trong Telegram → Thiết bị.

Dùng trên máy riêng. Mọi người dùng trên cùng máy có thể mở trang cục bộ khi máy chủ chạy. Phiên Telegram nằm trong RAM của tiến trình. Đóng tab không đăng xuất. Ảnh, bài đăng và mục đã lưu trên trang mất khi tải lại. Không công khai cổng 8765. Chỉ xử lý nội dung được phép sử dụng.

## Giới hạn

Nếu Bảng vàng là diễn đàn, duyệt danh sách topic và đọc từng topic từ mới đến cũ cho tới khi nhận diện được tài khoản. Nếu không có topic, đọc 500 tin Bảng vàng. Đối chiếu với 500 tin mỗi nhóm giá và 1.000 tin nhóm review tùy chọn. Các nhóm phụ không tạo hồ sơ mới. Chọn nguồn theo tên trong danh sách nhóm đã tham gia. Mỗi bài hồ sơ cần một username dạng @ hoặc t.me. Hiển thị giá đầu tiên nhận diện được từ bài mới nhất có giá. Mở chi tiết để so sánh theo nguồn. Tin nhóm review khớp một hồ sơ được tính là review, có thể gồm cả trò chuyện. Giá trung bình bỏ qua hồ sơ thiếu giá. Kiểm tra bài gốc vì giá, giờ và tên được suy ra từ văn bản. Không tự tham gia nhóm.

## Giá và lịch theo hồ sơ

Hồ sơ chưa có giá được tìm theo @username trong từng nhóm giá (tối đa 50 kết quả mỗi nhóm), sau đó tìm trong bio và các nhóm hoặc kênh liên kết nếu vẫn thiếu. Có thể dừng tra cứu hoặc dùng nút Tra giá theo @. Trong chi tiết một hồ sơ, chọn Đọc bio để làm mới. Chọn kênh cá nhân, liên kết trong bio hoặc nhóm lịch đã tham gia, rồi bấm Đọc bảng giá và lịch. Chỉ chọn nhóm riêng dành cho đúng hồ sơ đó. Web đọc mô tả, tin ghim và 100 tin mới nhất. Mở lại khi cần làm mới.

Lịch hiển thị từ hôm nay theo giờ Việt Nam. Ví dụ "Ngày 22/12 còn trống 14h-16h" hoặc "Mai đã đặt 10:00-11:30". Lấy trạng thái mới nhất cho khoảng giờ trùng khớp. Không suy ra giờ trống từ khoảng thiếu tin. Tin không ghi ngày hoặc chỉ ghi một mốc giờ sẽ không tạo khung lịch. Giá và lịch có thể thay đổi, cần kiểm tra lại nguồn.

## CI/CD

Chọn GitHub Actions trong Settings → Pages. Push lên main sẽ kiểm tra JavaScript, bộ phân tích, máy chủ Python rồi build trang tĩnh bằng Node 24, pnpm install --frozen-lockfile --ignore-scripts và node build.mjs. Backend Python là tùy chọn. Sau khi cập nhật mã cục bộ, khởi động lại start.cmd.
