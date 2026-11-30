# Changelog

## 2026-11-30 — Discord /coc v277: compact controls

- Rút gọn bảng điều khiển Discord: bỏ hai thẻ mô tả dài và chân trang trang trí; chỉ giữ tiêu đề cùng mô tả một dòng.
- Thay thao tác đi qua menu/dropdown bằng các nút trực tiếp: Tra cứu người chơi, Tra cứu bang hội, Theo dõi người chơi, Theo dõi bang hội, Danh sách người chơi, Danh sách bang hội, Thông báo DM và Làm mới.
- Hai nút tra cứu mở form nhập Player Tag hoặc Clan Tag/tên bang hội trực tiếp, không cần chọn loại tra cứu trong menu trung gian.
- Giữ nguyên các chức năng bot còn lại và quyền chủ bot.
- Deploy Worker version 277: `ef9aeff2-ad10-4a83-bb28-930b190e2785`; deployment `bfa5362e-7afe-4435-91c6-06b98fe47123`; traffic 100%.
- Giữ nguyên 16 bindings và SQLite Durable Object namespace `BOT_GATEWAY`: `0dfe7b03a3824d6eb0bcee830927b57d`.
- Chưa kiểm thử tương tác thực tế trên ứng dụng Discord của người dùng; cần bấm thử các nút trên điện thoại.


## 2026-11-30 — Web dashboard v2: API credential, tracking and history

- Mở rộng web app riêng tại https://bot-coc-lio-dashboard.coc-lio-bot.workers.dev/.
- Bổ sung cấu hình COC API token cho từng mã truy cập; token được mã hóa AES-GCM trong D1 và có nút kiểm tra API. Không sao chép hoặc đọc Secret `COC_API_TOKEN` của Worker bot gốc.
- Thêm API tra cứu Player, Battle Log, League history, Clan, thành viên, War, War Log, Raid, ranking các loại, League, mùa giải và Gold Pass.
- Thay danh sách tag lưu cục bộ bằng hệ thống Theo dõi Player/Clan trên D1 riêng: snapshot ban đầu, poll định kỳ, so sánh thay đổi, lịch sử sự kiện 90 ngày và thông báo Discord webhook.
- Bổ sung hàng đợi thông báo theo dõi có retry; trạng thái gửi được lưu trong D1.
- Sửa việc phân biệt nhiều dòng nâng cấp cùng ID/cấp bằng chỉ số dòng trong JSON; timer cũ vắng mặt trong JSON mới được đánh dấu superseded.
- Giữ nguyên D1, binding `DB`, Secret `ENCRYPTION_KEY` và Cron `*/1 * * * *`.
- Worker version `54d67c5b-b285-442d-b361-badbc99fb17f`, Deployment `9a6a263d-95aa-4bb1-aca3-0b0ddde82a48`, 100% traffic tại thời điểm xác minh.
- Chưa hoàn tất kiểm thử end-to-end: chủ dự án còn phải nhập COC API token và Discord webhook, kiểm tra API, gửi webhook thử, nhập JSON thật và xác nhận một sự kiện theo dõi gửi được. Web app chưa tích hợp Discord OAuth/Guild permissions và chưa thay URL Mapping của Activity cũ.
- Worker bot gốc `bot-coc-lio`, slash command `/coc` và Durable Object `BOT_GATEWAY` không bị thay đổi.

## 2026-11-30 — Web dashboard v1

- Tạo giao diện responsive, nhập JSON cục bộ, timer nâng cấp D1 và thông báo Discord qua webhook.
- Tạo Worker và D1 riêng; không dùng chung Durable Object của bot gốc.

## 2026-11-29 — Cloudflare Worker v256

- Sao lưu mã bundle đang chạy trên Cloudflare vào `worker/index.js`.
- Đổi màu Embed thông báo khung làng và bang hội sang Lime `#00FF00`.
- Deployment `663a9d45-d7a3-41ab-91f0-1d92c56ff7fb` đang nhận 100% traffic tại thời điểm sao lưu.

## 2026-11-29 — Cloudflare Worker v255

- Gỡ 4 nhóm helper hồ sơ Chester không được sử dụng.
- Gỡ 3 phương thức lưu/xóa xác minh Wizard không có call-site.
- Bổ sung cleanup một lần, chỉ nhắm các key cũ có prefix `wizard:verified:` và `wizard:user:`.
- Nâng marker đồng bộ slash command để đăng ký lại danh sách lệnh chỉ còn `/coc`.
- Giữ lại các luồng hồ sơ người chơi, clan, tra cứu, theo dõi và thông báo gốc của `/coc`.

## Ghi chú

- Chỉ ghi nhận chức năng đã được triển khai trong mã và trạng thái deployment đã xác minh. Không coi nút bấm hoặc deployment thành công là kiểm thử end-to-end.
