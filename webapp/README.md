# BOT-COC-LIO Web Dashboard

Bảng điều khiển web riêng cho BOT-COC-LIO. Worker web độc lập với Worker bot đang chạy; không thay thế slash command `/coc`, Discord Gateway hoặc Durable Object hiện tại.

## Truy cập

- Web app: https://bot-coc-lio-dashboard.coc-lio-bot.workers.dev/
- Health check: https://bot-coc-lio-dashboard.coc-lio-bot.workers.dev/health
- Worker: `bot-coc-lio-dashboard`
- Dữ liệu bộ đếm: Cloudflare D1 `bot-coc-lio-dashboard`

Nếu đường dẫn không mở ngay sau triển khai, thử tải lại trang. Worker web được triển khai riêng, chưa tự thay URL Mapping của Discord Activity hiện có.

## Chức năng trong bản đầu

- Tra cứu hồ sơ người chơi theo Player Tag.
- Tìm bang hội bằng Clan Tag hoặc tên bang hội; xem danh sách thành viên.
- Xem War hiện tại, War Log và Raid Weekend.
- Bảng xếp hạng người chơi/bang hội theo location.
- Danh sách tag yêu thích lưu trong trình duyệt.
- Nhập JSON bằng cách dán hoặc chọn tệp (giới hạn 512 KB).
- Phân tích các nhóm dữ liệu Nhà chính và Căn cứ thợ xây; phát hiện timer nâng cấp, hiển thị thời gian còn lại.
- Lưu timer lên máy chủ; hỗ trợ tạm dừng, tiếp tục và xóa.
- Cron chạy mỗi phút; khi đến hạn, gửi tin nhắn tới Discord webhook đã cấu hình.
- Webhook được mã hóa AES-GCM trong Worker trước khi lưu vào D1; khóa mã hóa chỉ nằm trong Cloudflare Secret binding `ENCRYPTION_KEY`.

## Cách sử dụng JSON và thông báo

1. Trong Clash of Clans, mở Cài đặt → Cài đặt khác → Data Export → Sao chép.
2. Mở mục **JSON & Nâng cấp**, dán JSON hoặc chọn tệp, rồi chọn **Phân tích & lưu**.
3. Mở **Cài đặt**, dán Discord Webhook URL của kênh muốn nhận thông báo và bấm **Lưu**.
4. Bấm **Gửi thử** để kiểm tra webhook.
5. Bộ đếm sẽ tiếp tục ở máy chủ ngay cả khi đóng trình duyệt. Khi đến hạn, Cron kiểm tra theo chu kỳ một phút và gửi tin nhắn Discord.

Webhook chỉ nên được tạo trong kênh do quản trị viên kiểm soát. URL webhook là bí mật có quyền gửi tin nhắn vào kênh. Không chia sẻ URL hoặc mã truy cập ứng dụng cho người khác.

## Dữ liệu và giới hạn

- JSON thô được phân tích trong trình duyệt; app không gửi toàn bộ JSON lên máy chủ.
- Máy chủ chỉ lưu các trường cần cho nhắc nâng cấp: tag làng, tên làng (nếu JSON có), khu vực, nhóm dữ liệu, mã dữ liệu, cấp và thời điểm dự kiến hoàn thành.
- Thời gian được tính từ `timestamp + timer` trong JSON. Khi hết giờ, thông báo chỉ xác nhận bộ đếm đã đến hạn; không chứng minh rằng nâng cấp đã hoàn thành trong game. Nhập JSON mới để đối chiếu trạng thái thực tế.
- Sử dụng một mã truy cập ngẫu nhiên 256-bit lưu trong localStorage. Hãy sao lưu mã trong mục **Cài đặt** khi đổi thiết bị; ai có mã đều có thể đọc và điều khiển bộ đếm thuộc mã đó.
- Tag yêu thích chỉ lưu cục bộ trên trình duyệt.
- Tra cứu dữ liệu công khai dùng proxy API Clash of Clans `https://cocproxy.royaleapi.dev/v1`. API bên ngoài có thể giới hạn hoặc thay đổi dữ liệu.
- Giao diện hiện không tải artwork Clash of Clans từ nguồn bên thứ ba. Chưa thêm ảnh game vào bản đầu; khi bổ sung chỉ dùng tài nguyên chính thức và kiểm tra Fan Content Policy.
- Web app chưa được cấu hình vào URL Mapping của Discord Activity. Có thể mở trực tiếp bằng trình duyệt qua đường dẫn ở trên.

## Triển khai

Nguồn:
- `webapp/index.html`: giao diện.
- `webapp/worker.js`: API, D1 access, webhook encryption và scheduled reminders.

Bindings:
- D1 `DB` → database `bot-coc-lio-dashboard`.
- Secret `ENCRYPTION_KEY`.

Cron:
- `*/1 * * * *`.

Không commit webhook URL, mã truy cập người dùng, khóa mã hóa, bot token hoặc API token vào GitHub.
