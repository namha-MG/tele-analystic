# TeleScope

[Mở TeleScope](https://namha-mg.github.io/tele-analystic/) · [GitHub Actions](https://github.com/namha-MG/tele-analystic/actions)

## Dùng trực tiếp trên GitHub Pages

Mở trang công khai và bấm Đăng nhập Telegram. Trên điện thoại, nhập số đã đăng ký, bấm Nhận mã rồi quay lại cùng tab để nhập mã Telegram gửi. Nếu bật xác minh hai bước, nhập mật khẩu khi được hỏi. Trên máy tính, có thể quét QR hoặc chọn Dùng số điện thoại. Không cần Python hoặc nhập thông tin ứng dụng. Mỗi người dùng tài khoản Telegram riêng. Cấu hình ứng dụng dùng chung có thể được trích xuất từ bản build Pages. Biến PUBLIC_TELEGRAM_APP_KEY được đưa vào mã JavaScript công khai.

Sau khi đăng nhập, trình duyệt lưu phiên Telegram trong IndexedDB. Dùng trình duyệt riêng trên thiết bị tin cậy. Người khác mở cùng hồ sơ trình duyệt có thể sử dụng phiên này. Đăng xuất trong TeleScope để xóa phiên và dữ liệu trên trình duyệt đó. Có thể kết thúc phiên từ Telegram → Thiết bị. Không tải .env, tệp phiên hay thông tin cá nhân lên GitHub.

## Cập nhật và thư viện

Mở **Cấu hình nhóm**, chọn Bảng vàng hoặc thêm ít nhất một nhóm thường rồi bấm **Lưu và đồng bộ**. Có thể chọn thêm tối đa ba nhóm giá. Đổi Bảng vàng sẽ xóa các mục đánh dấu lưu sau khi đồng bộ thành công.

Tab **Tổng hợp đào** gom hồ sơ từ các nhóm giá và nhóm thường theo @username. Thêm nhóm đã tham gia bằng danh sách chọn hoặc dán nhiều link vào ô **Nhóm thường**, mỗi dòng một link. Có thể ghi khu vực mặc định sau dấu | như `https://t.me/ten_nhom | Hà Đông`. Ứng dụng ưu tiên địa điểm trong bài, sau đó dùng khu vực mặc định hoặc tên nhóm. Một hồ sơ xuất hiện ở nhiều khu vực có thể lọc theo từng khu vực. Chọn **Chưa rõ khu vực** để xem các hồ sơ còn thiếu địa điểm.

Ô **Link nhóm review** cũng nhận nhiều dòng. Cả hai ô hỗ trợ link mời, link nhóm công khai hoặc @username nhóm. Ứng dụng chỉ đọc nhóm đã tham gia. Link và ID nhóm lưu trong trình duyệt theo tài khoản sau khi đồng bộ thành công. Xóa dòng rồi lưu lại để bỏ nhóm. Nếu nhóm đã lưu không còn truy cập được, hãy cập nhật cấu hình.

Tab **Review đào** gom bài theo @username, kể cả người chưa có hồ sơ Bảng vàng. Có thể lọc theo nhóm và tìm trong nội dung. Ứng dụng đối chiếu tên tài khoản trong bài, tin được trả lời hoặc chủ topic. Bài có dấu hiệu review nhưng không rõ người được đưa vào mục riêng. Việc nhận diện dựa vào từ khóa nên có thể lẫn trò chuyện hoặc bỏ sót bài.

Mở **Tiến trình từng nhóm** trên trang chính hoặc trong **Cấu hình nhóm** để xem nhóm đang đọc, số tin và thời gian của từng nhóm trong lần chạy hiện tại. Lần cập nhật chỉ đếm tin mới. Đóng cửa sổ đồng bộ vẫn tiếp tục chạy nếu giữ trang mở. Nút lưu được bật lại khi hoàn tất. Khi bỏ bớt nhóm, ứng dụng giữ mốc đọc của các nhóm còn lại nếu Bảng vàng không đổi. Chọn **Quét lại toàn bộ** khi cần đọc lại lịch sử.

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

Nhóm thường và nhóm giá chỉ đọc tin trong 24 giờ gần nhất, kể cả khi quét lại toàn bộ. Tin cũ hơn được loại khỏi dữ liệu tổng hợp khi mở lại hoặc đồng bộ. Lần đầu, ứng dụng đọc lịch sử có quyền xem của Bảng vàng, các topic và tất cả nhóm review đã chọn. Nhóm lớn có thể mất nhiều thời gian và dung lượng lưu trữ. Các nhóm phụ không tạo hồ sơ mới. Chọn nguồn theo tên trong danh sách nhóm đã tham gia. Mỗi bài hồ sơ cần một username dạng @ hoặc t.me. Thẻ hiển thị mức giá đầu tiên trong bài mới nhất có giá trên các nguồn của hồ sơ. Với tin trong topic, ứng dụng dựa vào tên tài khoản hoặc dấu hiệu bảng giá như gói, thời lượng và dịch vụ để hạn chế nhầm số tiền trong tin trò chuyện. Ví dụ, 1m5 và 1tr5 đều được hiểu là 1.500.000 đ. Mở chi tiết để so sánh theo nguồn. Ứng dụng lọc lời chào, quảng cáo và câu hỏi xin review trước khi tìm dấu hiệu người viết đã trải nghiệm hoặc nhận xét. Chỉ nhắc @username chưa đủ để tính là review. Giá trung bình bỏ qua hồ sơ thiếu giá. Kiểm tra bài gốc vì giá, giờ và tên được suy ra từ văn bản. Không tự tham gia nhóm.

## Giá và lịch theo hồ sơ

Hồ sơ chưa có giá được tìm theo @username trong từng nhóm giá (tối đa 50 kết quả mỗi nhóm), sau đó tìm trong bio và các nhóm hoặc kênh liên kết nếu vẫn thiếu. Có thể dừng tra cứu hoặc dùng nút Tra giá theo @. Trong chi tiết một hồ sơ, chọn Đọc bio để làm mới. Chọn kênh cá nhân, liên kết trong bio hoặc nhóm lịch đã tham gia, rồi bấm Đọc bảng giá và lịch. Chỉ chọn nhóm riêng dành cho đúng hồ sơ đó. Web đọc mô tả, tin ghim và 100 tin mới nhất. Mở lại khi cần làm mới.

Lịch hiển thị từ hôm nay theo giờ Việt Nam. Ví dụ "Ngày 22/12 còn trống 14h-16h" hoặc "Mai đã đặt 10:00-11:30". Lấy trạng thái mới nhất cho khoảng giờ trùng khớp. Không suy ra giờ trống từ khoảng thiếu tin. Tin không ghi ngày hoặc chỉ ghi một mốc giờ sẽ không tạo khung lịch. Giá và lịch có thể thay đổi, cần kiểm tra lại nguồn.

## CI/CD

Chọn GitHub Actions trong Settings → Pages. Push lên main sẽ kiểm tra JavaScript, bộ phân tích, máy chủ Python rồi build trang tĩnh bằng Node 24, pnpm install --frozen-lockfile --ignore-scripts và node build.mjs. Backend Python là tùy chọn. Sau khi cập nhật mã cục bộ, khởi động lại start.cmd.
