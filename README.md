# TeleScope

[Web mẫu](https://namha-mg.github.io/tele-analystic/) · [GitHub Actions](https://github.com/namha-MG/tele-analystic/actions)

## Chạy trên Windows

1. Cài Python 3.13. Chạy start.cmd trong thư mục mã nguồn rồi mở http://127.0.0.1:8765/.
2. Bấm Đăng nhập Telegram. Lấy API ID và API Hash của chính bạn tại [API development tools](https://my.telegram.org). Chỉ nhập ở trang cục bộ.
3. Quét QR từ Telegram → Cài đặt → Thiết bị. Nếu đã bật xác minh hai bước, nhập mật khẩu trên máy.
4. Chọn nhóm bảng vàng và nhóm review bạn có quyền đọc. Bấm Đồng bộ. Bấm Cập nhật để đọc lại khi cần.
5. Đăng xuất từ nút tài khoản trước khi đóng máy chủ. Nếu máy chủ bị tắt đột ngột, kiểm tra và kết thúc phiên Tele Analytic Local trong Telegram → Thiết bị.

Dùng trên máy riêng. Mọi người dùng trên cùng máy có thể mở trang cục bộ khi máy chủ chạy. Phiên Telegram nằm trong RAM của tiến trình. Đóng tab không đăng xuất. Ảnh, bài đăng và mục đã lưu trên trang mất khi tải lại. Không công khai cổng 8765. Chỉ xử lý nội dung được phép sử dụng.

## Giới hạn

Đọc tối đa 500 tin bảng vàng và 1.000 tin nhóm review. Mỗi bài hồ sơ cần một username dạng @ hoặc t.me. Dùng bài mới nhất cho mỗi username. Tin nhóm review khớp một hồ sơ được tính là review, có thể gồm cả trò chuyện. Giá trung bình bỏ qua hồ sơ thiếu giá. Kiểm tra bài gốc vì giá, giờ và tên được suy ra từ văn bản. Không tự tham gia nhóm.

## CI/CD

Chọn GitHub Actions trong Settings → Pages. Push lên main sẽ kiểm tra JavaScript, bộ phân tích, import Python và xuất bản năm tệp giao diện với dữ liệu minh họa. Backend chạy riêng. Sau khi cập nhật mã cục bộ, khởi động lại start.cmd.
