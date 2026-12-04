# Nhà Nghỉ Bình An (Bình An Motel)

Trang web chính thức và hệ thống quản trị (`/admin`) dành cho **Nhà Nghỉ Bình An** (`https://binhanmotel.page.gd/`).

## Điểm nổi bật

### 1. Trang khách hàng (`index.html`)
- **Giao diện sáng, ấm cúng, dễ nhìn cho mọi lứa tuổi**: Tông màu kem ấm — xanh lục bình an — cam đất có độ tương phản cao, đọc rõ kể cả ngoài trời nắng.
- **Nút bật `A+ Chữ lớn`**: Phóng to chữ toàn trang chỉ với 1 chạm (lưu tự động), giúp người lớn tuổi đọc rất thoải mái.
- **Tối ưu tốc độ phản hồi cực nhanh**: Không dùng video nền nặng hay thư viện cồng kềnh; ảnh được nén tối ưu và tải lười (`lazy loading`).
- **Tự động căn chỉnh mọi thiết bị**: Giao diện linh hoạt từ điện thoại nhỏ, máy tính bảng tới màn hình lớn; tích hợp **thanh thao tác nhanh cố định ở đáy màn hình điện thoại** (`Gọi ngay` • `Zalo` • `Chỉ đường`).
- **Tính năng hỗ trợ khách đặt phòng dễ dàng**:
  - Cập nhật **trực tiếp tình trạng phòng trống / sắp hết / hết phòng** từ trang `/admin`.
  - Bộ lọc nhanh (`Tất cả phòng` / `Đang còn trống` / `Có ban công, cửa sổ`).
  - **Trình xem ảnh toàn màn hình (Lightbox)** hỗ trợ vuốt tay trên điện thoại, phím mũi tên và ảnh thu nhỏ.
  - **Công cụ tính tiền phòng nhanh** (chọn số phòng, số đêm, ngày thường / Lễ - Tết).
  - **3 cách đặt phòng siêu đơn giản**: Bấm gọi trực tiếp, Sao chép tin nhắn mẫu & mở Zalo, hoặc Điền form ngắn để Bình An gọi lại sau 2 phút.
  - Mục Hỏi đáp (FAQ) và lời nhắn thân thương của Bình An.

### 2. Trang quản trị (`https://binhanmotel.page.gd/admin`)
- **Đăng nhập bảo mật**: Xác thực bằng phiên (Session), mật khẩu mã hóa `bcrypt`, bảo vệ CSRF và tự khóa tạm nếu nhập sai quá nhiều lần.
  - **Tài khoản mặc định**: `admin`
  - **Mật khẩu mặc định**: `BinhAn@2026`
  - *(Khuyến nghị đổi ngay trong tab **Tài khoản & Mật khẩu** sau khi đưa lên hosting!)*
- **Quản lý phòng chỉ với 1 chạm**:
  - Chuyển nhanh `Còn phòng` / `Sắp hết` / `Hết phòng` và tăng giảm số phòng trống (`+` / `−`).
  - Bật/tắt nhanh **Chế độ giá Lễ - Tết** toàn trang.
  - Thêm mới, chỉnh sửa giá, tiện nghi hoặc xóa hạng phòng.
- **Quản lý hình ảnh phòng trực quan**:
  - Tải nhiều ảnh trực tiếp từ điện thoại/máy tính (tự động nén gọn trước khi gửi lên máy chủ).
  - Đặt ảnh đại diện (ảnh bìa), đổi thứ tự trái/phải và xóa ảnh cũ.
- **Hộp thư Yêu cầu đặt phòng**: Nhận thông tin khách gửi từ trang web, bấm gọi/nhắn Zalo ngay và cập nhật trạng thái xử lý.
- **Cài đặt thông tin & Ảnh bìa trang chủ**: Chỉnh sửa số điện thoại, Zalo, link Google Maps, thanh thông báo đầu trang, lời chào và thay ảnh bìa Hero.

---

## Hướng dẫn đưa lên InfinityFree (`binhanmotel.page.gd`)

Hệ thống sử dụng **PHP thuần + JSON**, **không cần cấu hình cơ sở dữ liệu MySQL**, chạy trực tiếp trên InfinityFree:

1. Tải toàn bộ các tệp và thư mục trong dự án lên thư mục `htdocs/` của `binhanmotel.page.gd` (qua File Manager hoặc FileZilla FTP).
   - **Lưu ý giữ ảnh thật cũ**: Nếu bạn muốn giữ nguyên các ảnh phòng đang có sẵn trong `htdocs/images/` trên hosting (`101_1.jpg`, `104_1.jpg`, `102_1.jpg`, `intro.jpg`...), hãy **không ghi đè thư mục `images/`** khi upload (hoặc sau đó bạn có thể tải ảnh mới trực tiếp ngay trong `/admin`).
2. Đảm bảo thư mục `data/` và `uploads/rooms/` có quyền ghi (mặc định InfinityFree đã cấp quyền ghi cho PHP).
3. Truy cập:
   - Trang khách hàng: `https://binhanmotel.page.gd/`
   - Trang quản trị: `https://binhanmotel.page.gd/admin`
4. Đăng nhập `/admin` với tài khoản mặc định (`admin` / `BinhAn@2026`) và đổi mật khẩu mới trong mục **Tài khoản & Mật khẩu**.

## Chạy thử trên máy cá nhân (Local)

```bash
php -S 0.0.0.0:8080 router.php
```

Sau đó mở trình duyệt tại `http://localhost:8080` và `http://localhost:8080/admin`.
