# Changelog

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

- Đây là lịch sử các thay đổi đã được xác nhận trong phiên làm việc; không suy diễn rằng các trạng thái Discord hoặc thao tác dọn dữ liệu đã được xác minh độc lập nếu chưa có kết quả kiểm tra riêng.
