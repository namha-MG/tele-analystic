# TeleScope

[Mở TeleScope](https://namha-mg.github.io/tele-analystic/) · [GitHub Actions](https://github.com/namha-MG/tele-analystic/actions)

## Dùng trực tiếp trên GitHub Pages

Mở trang công khai và bấm Đăng nhập Telegram. Trên điện thoại, nhập số đã đăng ký, bấm Nhận mã rồi quay lại cùng tab để nhập mã Telegram gửi. Nếu bật xác minh hai bước, nhập mật khẩu khi được hỏi. Trên máy tính, có thể quét QR hoặc chọn Dùng số điện thoại. Không cần Python hoặc nhập thông tin ứng dụng. Mỗi người dùng tài khoản Telegram riêng. Cấu hình ứng dụng dùng chung có thể được trích xuất từ bản build Pages. Biến PUBLIC_TELEGRAM_APP_KEY được đưa vào mã JavaScript công khai.

Sau khi đăng nhập, trình duyệt lưu phiên Telegram trong IndexedDB. Dùng trình duyệt riêng trên thiết bị tin cậy. Người khác mở cùng hồ sơ trình duyệt có thể sử dụng phiên này. Đăng xuất trong TeleScope để xóa phiên và dữ liệu trên trình duyệt đó. Có thể kết thúc phiên từ Telegram → Thiết bị. Không tải .env, tệp phiên hay thông tin cá nhân lên GitHub.

## Cập nhật và thư viện

Lần đầu đăng nhập, chọn một nhóm hồ sơ, tối đa một nhóm review và ba nhóm giá khác nhau rồi bấm **Lưu và đồng bộ**. Bấm **Cấu hình nhóm** để đổi nguồn. Nếu nhóm đã lưu không còn trong danh sách, ứng dụng yêu cầu kiểm tra lại trước khi đồng bộ. Đổi nguồn thành công sẽ xóa các mục đã đánh dấu lưu.

Web lưu lần đồng bộ gần nhất, nguồn đã chọn, hồ sơ, review, mục đã lưu và các ảnh đã tải theo tài khoản. Mở lại trên cùng trình duyệt sẽ kiểm tra phiên rồi tự đồng bộ. Khi giữ nguyên bộ nguồn, web đọc tin có ID mới hơn mốc từng nhóm và chỉ mở topic mới hoặc thay đổi. Web vẫn cần kiểm tra danh sách nhóm và topic. Các tin cũ bị sửa hoặc xóa có thể còn trong bản lưu. Chọn tên tài khoản → Quét lại toàn bộ để đọc lại theo giới hạn ban đầu. Đổi bộ nguồn sẽ thay thế bản lưu sau khi đồng bộ thành công.

Mở hồ sơ để xem thư viện ảnh và video từ các bài đã đọc và các ảnh hồ sơ mà tài khoản có quyền xem. Chọn Làm mới để cập nhật danh sách ảnh đại diện. Video tải theo yêu cầu và không lưu lâu dài. Dữ liệu từng thiết bị độc lập và có thể mất nếu xóa dữ liệu trang hoặc trình duyệt dọn dung lượng.

## Chạy máy chủ riêng trên Windows

1. Cài Python 3.13. Chạy start.cmd trong thư mục mã nguồn rồi mở http://127.0.0.1:8765/.
2. Bấm Đăng nhập Telegram. Lấy API ID và API Hash của chính bạn tại [API development tools](https://my.telegram.org). Hoặc đặt TELEGRAM_API_ID và TELEGRAM_API_HASH trong .env cùng thư mục server.py.
3. Quét QR từ Telegram → Cài đặt → Thiết bị. Nếu đã bật xác minh hai bước, nhập mật khẩu trên máy.
4. Sau đăng nhập, chọn nhóm hồ sơ và các nguồn tùy chọn như hướng dẫn ở trên.
5. Với cấu hình mặc định, phiên cục bộ nằm trong %LOCALAPPDATA%/TeleScope/telegram.session. Nếu tự nhập cấu hình khác, phiên chỉ tồn tại trong tiến trình. Bấm Đăng xuất khi muốn kết thúc phiên.

Dùng trên máy riêng. Mọi người dùng trên cùng máy có thể mở trang cục bộ khi máy chủ chạy. Đóng tab không đăng xuất. Không công khai cổng 8765. Chỉ xử lý nội dung được phép sử dụng.

## Giới hạn

Nếu Bảng vàng là diễn đàn, duyệt danh sách topic và đọc từng topic từ mới đến cũ cho tới khi nhận diện được tài khoản. Nếu không có topic, đọc 500 tin Bảng vàng. Đối chiếu với 500 tin mỗi nhóm giá và 1.000 tin nhóm review tùy chọn. Các nhóm phụ không tạo hồ sơ mới. Chọn nguồn theo tên trong danh sách nhóm đã tham gia. Mỗi bài hồ sơ cần một username dạng @ hoặc t.me. Hiển thị giá đầu tiên nhận diện được từ bài mới nhất có giá. Mở chi tiết để so sánh theo nguồn. Tin nhóm review khớp một hồ sơ được tính là review, có thể gồm cả trò chuyện. Giá trung bình bỏ qua hồ sơ thiếu giá. Kiểm tra bài gốc vì giá, giờ và tên được suy ra từ văn bản. Không tự tham gia nhóm.

## Giá và lịch theo hồ sơ

Hồ sơ chưa có giá được tìm theo @username trong từng nhóm giá (tối đa 50 kết quả mỗi nhóm), sau đó tìm trong bio và các nhóm hoặc kênh liên kết nếu vẫn thiếu. Có thể dừng tra cứu hoặc dùng nút Tra giá theo @. Trong chi tiết một hồ sơ, chọn Đọc bio để làm mới. Chọn kênh cá nhân, liên kết trong bio hoặc nhóm lịch đã tham gia, rồi bấm Đọc bảng giá và lịch. Chỉ chọn nhóm riêng dành cho đúng hồ sơ đó. Web đọc mô tả, tin ghim và 100 tin mới nhất. Mở lại khi cần làm mới.

Lịch hiển thị từ hôm nay theo giờ Việt Nam. Ví dụ "Ngày 22/12 còn trống 14h-16h" hoặc "Mai đã đặt 10:00-11:30". Lấy trạng thái mới nhất cho khoảng giờ trùng khớp. Không suy ra giờ trống từ khoảng thiếu tin. Tin không ghi ngày hoặc chỉ ghi một mốc giờ sẽ không tạo khung lịch. Giá và lịch có thể thay đổi, cần kiểm tra lại nguồn.

## CI/CD

Chọn GitHub Actions trong Settings → Pages. Push lên main sẽ kiểm tra JavaScript, bộ phân tích, máy chủ Python rồi build trang tĩnh bằng Node 24, pnpm install --frozen-lockfile --ignore-scripts và node build.mjs. Backend Python là tùy chọn. Sau khi cập nhật mã cục bộ, khởi động lại start.cmd.
