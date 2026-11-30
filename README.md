# BOT-COC-LIO

Kho lưu trữ **Private** dùng để sao lưu mã nguồn và ghi chú thay đổi của Discord bot `bot-coc-lio`.

## Vai trò của từng nền tảng

- **Cloudflare Workers** là nơi chạy bot và là nơi triển khai phiên bản đang hoạt động.
- **GitHub** là nơi lưu bản sao mã nguồn, yêu cầu, ghi chú và lịch sử thay đổi.
- Repo này **không kết nối tự động với Cloudflare Workers Builds**. Việc commit mã nguồn vào GitHub chỉ tạo bản sao lưu, không triển khai bot.

## Bản sao mã nguồn hiện tại

- Worker: `bot-coc-lio`
- Phiên bản Cloudflare đang chạy: **283**
- Live Version ID: `fbf81352-e42c-4a76-b36b-0fdd3811aaab`
- Live Deployment ID: `c3288ab3-e71b-445f-b06b-886a7c84ca55`
- Tỷ lệ traffic đã xác minh: **100%**
- Quy tắc chức năng: bot Discord chỉ theo dõi Player/Clan và gửi thông báo; tra cứu nằm trong web app.
- Ngày cập nhật: 2026-11-30
- `worker/index.js` đã được đồng bộ theo bundle live v283; bản này bao gồm sửa lỗi cập nhật interaction Components V2. File là bundle JavaScript, không phải cấu trúc module nguồn ban đầu.
- File: [worker/index.js](worker/index.js)

`worker/index.js` là bản bundle JavaScript lấy từ Worker đang chạy trên Cloudflare, không phải cấu trúc file mã nguồn ban đầu theo từng module.

## Bảo mật và cấu hình

Không đưa giá trị bí mật vào GitHub. Các Cloudflare Secret bindings được giữ trên Cloudflare, không sao chép giá trị vào repo. Các tên secret hiện có:

- `BOT_CONTROL_SECRET`
- `CLOUDFLARE_ANALYTICS_TOKEN`
- `COC_API_TOKEN`
- `DISCORD_APPLICATION_ID`
- `DISCORD_BOT_TOKEN`
- `DISCORD_PUBLIC_KEY`
- `DISCORD_CLIENT_SECRET`

Binding Durable Object `BOT_GATEWAY`, các biến cấu hình thường và Cron Trigger cũng được quản lý trên Cloudflare; file mã nguồn này không chứa bản sao dữ liệu Durable Object. Khi khôi phục Worker cần cấu hình lại bindings, secrets và Cron phù hợp. Không reset hoặc tạo Durable Object mới thay cho namespace đang có nếu muốn giữ dữ liệu vận hành.

## Quy trình sao lưu

1. Lấy mã nguồn từ phiên bản Worker đang hoạt động trên Cloudflare.
2. Kiểm tra mã nguồn để tránh đưa credential vào repo.
3. Lưu vào `worker/index.js`.
4. Cập nhật `CHANGELOG.md` và `TODO.md` khi có yêu cầu hoặc thay đổi.
5. Chỉ triển khai lên Cloudflare khi có yêu cầu cập nhật bot; commit GitHub tự nó không làm thay đổi Worker.

## Các chức năng cần bảo toàn

- Giữ slash command `/coc` làm điểm vào duy nhất của bot Discord.
- Bot Discord chỉ phục vụ theo dõi Player/Clan, danh sách, lịch sử thay đổi và cài đặt thông báo DM.
- Kênh thông báo của chủ bot nhận một thông báo đầy đủ cho mỗi thay đổi, độc lập với bộ lọc DM của từng người.
- Tra cứu dữ liệu Clash of Clans nằm trong web app riêng, không đăng ký thành lệnh tra cứu trong bot Discord.
- Không xóa hoặc thay namespace Durable Object và dữ liệu vận hành khi chỉ sửa giao diện hay logic không liên quan.

Xem [CHANGELOG.md](CHANGELOG.md) để biết lịch sử phiên bản và [TODO.md](TODO.md) để theo dõi yêu cầu tiếp theo.

## Phát triển và kiểm tra

Mã nguồn đang được tái cấu trúc trên nhánh `work/complete-bot-spec`. Bốn module đã tách:
- `src/tracking/subscribers.js`: subscriber và 10 nhóm DM.
- `src/notifications/tracking_filters.js`: phân loại thay đổi và lọc thông báo.
- `src/security/control_security.js`: kiểm tra shared secret.
- `src/security/discord_interaction.js`: xác minh chữ ký Ed25519 và timestamp interaction Discord.
- `src/ui/components_v2.js`: tạo component, container, phân trang và payload Discord Components V2.
- `src/notifications/delivery_targets.js`: tách DM cá nhân và kênh chủ bot thành các đích gửi độc lập.
- `src/notifications/delivery_policy.js`: ID sự kiện ổn định, nonce, retry backoff và trạng thái cuối của hàng đợi thông báo.

Các lệnh dự án:
- `npm install`: cài phụ thuộc đã pin.
- `npm run check`: kiểm tra cú pháp và chạy test.
- `npm run build`: Wrangler dry-run build, không deploy.
- `npm run verify`: chạy check và build.
- `npm run deploy`: triển khai thủ công lên Cloudflare.

`wrangler.jsonc` được dựng theo metadata production đã đọc: tên Worker, entrypoint, compatibility date, binding `BOT_GATEWAY`, lớp `DiscordGateway`, migration tag hiện tại `v1`, Cron và observability. `keep_vars: true` giúp giữ biến dashboard; không ghi giá trị secret vào repo.

**Cảnh báo:** `npm run deploy` là thao tác production. Chỉ chạy sau khi `npm run verify` đạt, đã xác minh binding/namespace và có yêu cầu triển khai. CI hiện đã chạy thành công với 75 Node tests + 13 Workers integration tests và Wrangler dry-run. Chưa triển khai phiên bản mới từ nhánh phát triển.

### Cloudflare validation

Nhánh phát triển đã được Cloudflare tiếp nhận thành version 284 để xác thực module graph. Version này chưa được triển khai. Deployment đang hoạt động vẫn giữ Worker v283 với 100% traffic; Durable Object namespace và dữ liệu hiện tại không bị thay đổi. CI GitHub đã chạy thành công: 75 Node tests, 13 Workers integration tests và Wrangler dry-run đều PASS. Discord thật end-to-end và smoke test trên preview vẫn chưa nghiệm thu.


Cloudflare đã chấp nhận module graph 8 file thành version 288 để kiểm tra upload. Version này chưa được deploy và không có preview runtime. Worker v283 vẫn nhận 100% production traffic; namespace SQLite và dữ liệu theo dõi không thay đổi.


Module Components V2 đã được tách thành `src/ui/components_v2.js` và Cloudflare tiếp nhận module graph thành version 288 để kiểm tra. Version 288 chưa triển khai và không có preview runtime; production vẫn là v283 ở 100% traffic. Đã chạy 13 tình huống trực tiếp trên đúng module Components V2 bằng Node.js 22.16.0 (13/13 đạt); GitHub Actions đã chạy 75 Node tests + 13 Workers integration tests (88/88 PASS), gồm outbox, DM/owner delivery, 503/429/403, retry và nonce idempotency. Discord thật end-to-end vẫn chưa chạy.
