# Changelog

## 2026-11-30 — Web dashboard v1

- Thêm mã nguồn giao diện `webapp/index.html` và Worker API `webapp/worker.js`.
- Triển khai Worker riêng `bot-coc-lio-dashboard`; URL: https://bot-coc-lio-dashboard.coc-lio-bot.workers.dev/
- Tạo D1 riêng `bot-coc-lio-dashboard` và bảng lưu webhook đã mã hóa/bộ đếm nâng cấp; không dùng chung Durable Object của bot chính.
- Bổ sung Cron `*/1 * * * *`, xử lý timer đến hạn và gửi Discord webhook sau khi người dùng cấu hình kênh nhận.
- Giao diện responsive: tra cứu người chơi, bang hội, War/Raid, xếp hạng, danh sách tag theo dõi, nhập JSON và quản lý timer.
- JSON thô được phân tích ở trình duyệt; chỉ các trường cần thiết của timer được gửi lên D1.
- Worker version `3148e9c9-13fc-4a7c-9b70-098cbcde7de1` được cấu hình nhận 100% traffic tại thời điểm ghi nhận.
- Chưa xác minh end-to-end bằng trình duyệt/Discord do chưa có webhook nhận thử; Discord Activity URL Mapping cũng chưa được cập nhật. Xem `webapp/README.md` và `TODO.md` để biết các bước còn lại.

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

- Lịch sử ghi nhận các thay đổi đã được xác nhận; không suy diễn rằng trạng thái Discord hoặc thao tác gửi webhook đã được xác minh độc lập nếu chưa có kết quả kiểm thử riêng.
