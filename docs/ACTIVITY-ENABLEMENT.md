# COC-LIO Activity — cấu hình và phát hành

Cập nhật: **2026-11-30**.

## Đã xác minh

- Cloudflare Worker `bot-coc-lio` đang ở version **262**, nhận **100% traffic**.
- Secret binding `DISCORD_CLIENT_SECRET` có trong Worker; giá trị không được đọc ngược hoặc đưa vào GitHub.
- Chủ dự án đã cấu hình qua Discord Developer Portal theo ảnh:
  - Root Prefix `/` → `bot-coc-lio.coc-lio-bot.workers.dev`.
  - Proxy Prefix `/sdk` → `esm.sh`.
- Bundle GitHub `ui-redesign/worker/index.js` khớp byte-for-byte với module tải từ Cloudflare.
- HTML/CSS/JS Activity trên GitHub khớp chính xác với nội dung nhúng trong Worker.

## Còn cần xác nhận trong Discord Developer Portal

1. Mở đúng Discord Application đang dùng cho bot.
2. Vào **OAuth2 → Redirects**, kiểm tra Redirect URI `https://127.0.0.1` đã được thêm. Nếu thiếu, thêm URI này theo hướng dẫn Activity của Discord.
3. Vào **Activities → Settings**, bật **Enable Activities**.
4. Bật các **Supported Platforms** muốn dùng.
5. Thử bằng tài khoản application owner hoặc app tester trước.

Discord lưu ý không thể bật Activities khi ứng dụng chưa có URL Mapping. Tham khảo [Introducing the Embedded App SDK](https://support-dev.discord.com/hc/en-us/articles/21204423970071-Introducing-the-Embedded-App-SDK) và [Building an Activity](https://discord.com/developers/docs/activities/building-an-activity).

## Kiểm thử

Thực hiện toàn bộ checklist trong [ACTIVITY-TEST-PLAN.md](ACTIVITY-TEST-PLAN.md). Tra cứu công khai ngoài browser chỉ kiểm tra UI; OAuth và theo dõi phải được thử bên trong Discord Activity iframe.

## Bảo mật

- OAuth Client Secret nằm trong Cloudflare Worker Secret, không đưa vào repo hoặc chat.
- Activity hiện chỉ cần scopes `identify` và `guilds`.
- Giữ nguyên các Secret khác, `BOT_GATEWAY`, Cron và compatibility settings.
- Không reset Durable Object hoặc dữ liệu người dùng.
