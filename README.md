# 📸 Photobooth

Ứng dụng chụp ảnh photobooth chạy ngay trên trình duyệt điện thoại, máy tính bảng hoặc laptop. Không cần cài đặt, không cần tài khoản.

**Mở app:** https://dhdh05.github.io/photobooth/

*A browser-based photobooth: shoot 9 photos, pick 4, drop them into a frame and save as JPG/PDF. Runs entirely on your device.*

---

## Tính năng

| | |
|---|---|
| **Chụp liên tiếp** | Chụp 9 tấm, rồi chọn 4 tấm đẹp nhất để ghép vào frame |
| **Hẹn giờ** | Đếm ngược 0 / 5 / 8 / 10 giây, hoặc bấm máy từ một thiết bị khác |
| **50 frame** | Khổ dọc 4 ảnh, khổ ngang 6×4, chủ đề Tết và văn hóa Việt, hoạt hình, thú cưng, đại dương, pixel… |
| **14 màu phim** | Ấm 90s, Phim lạnh, Kem sữa, Máy ảnh dùng 1 lần, Đen trắng hạt, Hoài cổ 70s, Rực rỡ 60s, Phim hết hạn, Ảnh lấy liền, Tráng chéo, Hồng pastel, Điện ảnh, Ảnh xưa nâu, Đen trắng mềm |
| **Lưu ảnh** | Tải về JPG hoặc PDF (khổ dọc hoặc ngang tự chọn theo frame) |
| **Video tua nhanh** | Ghép cả buổi chụp thành một đoạn video ngắn |
| **Xem camera từ máy khác** | Dùng camera sau của điện thoại để chụp, máy khác quét mã QR hoặc nhập mã 6 số để xem trực tiếp, bấm máy và tự ghép ảnh riêng |
| **Tính năng thêm** (tự bật) | Gợi ý tạo dáng, chụp bằng cử chỉ tay, sticker theo khuôn mặt, thay hoặc làm mờ nền |
| **Dùng offline** | Cài lên màn hình chính (Add to Home Screen); mở lại vẫn chạy khi không có mạng |

## Cách dùng nhanh

1. Mở https://dhdh05.github.io/photobooth/ bằng Safari (iPhone/iPad) hoặc Chrome (Android/máy tính), cho phép dùng camera.
2. Bấm **Bắt đầu**, tạo dáng theo đếm ngược.
3. Chọn ảnh, chọn frame và màu phim, rồi **Lưu ảnh**.

**Dùng điện thoại làm máy ảnh, máy khác để xem:** trên điện thoại làm camera, mở phần xem từ xa để hiện mã QR hoặc mã 6 số. Máy còn lại quét mã hoặc nhập mã. Hai máy nên dùng chung wifi nhà. VPN như 1.1.1.1/WARP có thể làm hỏng kết nối, nên tắt đi.

**Ở quán cà phê, khách sạn:** wifi công cộng thường chặn các máy nói chuyện với nhau. Cho một laptop phát wifi riêng rồi cả hai máy cùng vào:

- *Windows:* Cài đặt → Mạng & Internet → Điểm phát sóng di động → Chia sẻ qua **Wi‑Fi** → bật. Laptop vẫn dùng wifi quán để có internet. Nên tắt *Tiết kiệm điện*.
- *macOS:* Mac không phát lại được wifi đang dùng. Cắm iPhone bằng cáp (hoặc dây mạng) làm nguồn internet, rồi vào Cài đặt hệ thống → Cài đặt chung → Chia sẻ → **Chia sẻ Internet**: chia sẻ từ iPhone USB/Ethernet tới thiết bị dùng **Wi‑Fi**.
- *Hoặc* một điện thoại thứ ba phát 4G cho cả hai máy (máy làm camera đừng tự phát).

> Mẹo cho iPhone/iPad/Mac: khi bật *Chụp bằng cử chỉ*, nên tắt **Phản ứng** (Trung tâm điều khiển → Hiệu ứng video), nếu không giơ ✌️/👍 sẽ làm bóng bay, pháo hoa hiện lên trong hình.

## Quyền riêng tư

- Ảnh và video được xử lý **ngay trên thiết bị của bạn**, không tải lên máy chủ nào.
- Xem camera từ máy khác dùng WebRTC, hình truyền trực tiếp giữa hai máy. Chỉ bước "bắt tay" ban đầu đi qua máy chủ PeerJS công cộng.
- Các tính năng nhận diện (cử chỉ, khuôn mặt, tách nền) chạy MediaPipe ngay trong trình duyệt. Mô hình được tải về một lần khi bạn bật tính năng.

## Mã nguồn

Repo này là **bản build tĩnh** để chạy trên GitHub Pages, được xuất tự động từ dự án photobooth chính. Dự án chính còn có máy chủ FastAPI, kết nối máy ảnh Canon qua gphoto2, chế độ kiosk trên iPad, in ảnh và slideshow trên TV. Vì vậy đừng sửa file trực tiếp ở đây, lần xuất sau sẽ ghi đè.

Thư viện bên thứ ba có trong `vendor/`:

- [PeerJS](https://github.com/peers/peerjs) (MIT): kết nối WebRTC
- [jsPDF](https://github.com/parallax/jsPDF) (MIT): xuất PDF
- [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) (Apache-2.0): nhận diện cử chỉ, khuôn mặt, tách nền

Phông chữ trong frame thuộc giấy phép SIL Open Font License, qua [Fontsource](https://fontsource.org).

## Bản quyền

© 2026 dhdh05. Giữ toàn bộ quyền. Bạn được dùng app cho mục đích cá nhân, nhưng không được sao chép, chỉnh sửa hay phân phối lại mã nguồn và thiết kế khi chưa được đồng ý. Thư viện trong `vendor/` và phông chữ giữ giấy phép gốc của chúng. Xem chi tiết ở [LICENSE](LICENSE).

---

Làm bởi [@dhdh05](https://github.com/dhdh05) cho những buổi chụp ảnh gia đình dịp Giáng sinh và Tết.
