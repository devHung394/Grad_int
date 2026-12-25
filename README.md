# LUMEN V5.1 — Thiệp mời lễ tốt nghiệp của Nông Quốc Hưng

Thứ Bảy, ngày 09/01/2027, từ 10g30 đến 12g00 theo giờ Việt Nam.

## Chạy trang thiệp

Cần Node.js 18 trở lên. Đặt biến môi trường ADMIN_PASSWORD bằng mật khẩu riêng dài ít nhất 12 ký tự, chạy `npm start` và mở http://localhost:8080. Biến PORT cho phép đổi cổng. Không cần cài thư viện.

Trang gốc hiển thị thiệp chung. Mở trực tiếp dist/index.html chỉ để xem thử trên máy. Trong chế độ này, danh sách được lưu cục bộ và khách có thể sao chép lời xác nhận để gửi trực tiếp.

## Tạo thiệp riêng

1. Mở trang chính trên máy chủ, chọn **Quản lý** và đăng nhập.
2. Tạo từng thiệp kèm lời nhắn hoặc chọn **Nhập danh sách khách mời**. Dùng tệp TXT hoặc CSV một cột mã hóa UTF-8, tối đa 500 khách mỗi lần. Tệp CSV có thể có tiêu đề “Họ và tên”. Mỗi dòng tạo một thiệp mới, kể cả khi nhập lại tệp.
3. Trong **Danh sách khách**, chọn **Tải ảnh thiệp** để lưu PNG của từng người hoặc **Xuất CSV** để lấy các đường dẫn và phản hồi. Hai khách cùng tên Anh Minh có đường dẫn /moi/anh-minh và /moi/anh-minh-2 nếu chưa có tên này.
4. Khách mở đường dẫn riêng có thể tải ảnh mang tên mình và gửi xác nhận. Lần gửi mới thay thế phản hồi trước đó.

## Đưa lên mạng

Chạy một tiến trình Node.js tại tên miền gốc, bật HTTPS và đặt DATA_DIR trên ổ lưu trữ riêng, bền vững, có sao lưu. Mặc định máy chủ dùng data/guests.json. Chỉ tải thư mục dist lên dịch vụ lưu trữ tĩnh sẽ thiếu API. Hãy xuất đường dẫn từ tên miền thật trước khi gửi thiệp.

Ai có đường dẫn riêng cũng có thể đọc lời nhắn và cập nhật phản hồi. Không đưa thông tin nhạy cảm vào thiệp. Đường dẫn dựa trên tên có thể được dùng lại sau khi xóa khách.

Trang dùng Canvas 2D trong fallback.js để dựng cảnh phối cảnh. Phiên bản WebGL trong world.js chưa được kích hoạt.

## Sổ lưu bút

Tại **Lời chúc → Viết lời chúc**, khách có thể ký tên, viết tối đa 600 ký tự và đính kèm một ảnh JPEG, PNG hoặc WebP tối đa 15 MB. Trình duyệt thu nhỏ ảnh trước khi gửi. Khi mở tệp HTML trực tiếp, lời chúc chỉ là bản xem thử đến khi tải lại trang.

Mở **Quản lý → Lời chúc** để xem ảnh, duyệt đăng, ẩn hoặc xóa bài. Khách tải lại trang sẽ thấy các bài đã duyệt. Lời nhắn trong xác nhận tham dự vẫn riêng tư. Hãy sao lưu cả thư mục DATA_DIR, bao gồm wishes.json và các ảnh wish-*.jpg. Khi triển khai cần có cả wishes.mjs bên cạnh server.mjs.
