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
- Bot Discord chỉ phục vụ theo dõi Player/Clan, danh sách, lịch sử thay đổi và cài đặt thông báo DM. Danh sách cá nhân luôn được trả lời riêng tư; untrack thiếu User ID fail-closed; Discord 429 tuân thủ Retry-After.
- Kênh thông báo của chủ bot nhận một thông báo đầy đủ cho mỗi thay đổi, độc lập với bộ lọc DM của từng người.
- Tra cứu dữ liệu Clash of Clans nằm trong web app riêng, không đăng ký thành lệnh tra cứu trong bot Discord.
- Không xóa hoặc thay namespace Durable Object và dữ liệu vận hành khi chỉ sửa giao diện hay logic không liên quan.

Xem [CHANGELOG.md](CHANGELOG.md) để biết lịch sử phiên bản và [TODO.md](TODO.md) để theo dõi yêu cầu tiếp theo.

## Phát triển và kiểm tra

Mã nguồn đang được tái cấu trúc trên nhánh `work/complete-bot-spec`. Chín module đã tách khỏi Worker bundle:
- `src/tracking/subscribers.js`: subscriber và 10 nhóm DM.
- `src/notifications/tracking_filters.js`: phân loại thay đổi và lọc thông báo.
- `src/notifications/delivery_targets.js`: tách DM từng người và kênh chủ bot.
- `src/notifications/delivery_policy.js`: event ID, nonce, retry backoff và trạng thái cuối.
- `src/security/control_security.js`: kiểm tra shared secret.
- `src/security/discord_interaction.js`: xác minh chữ ký Ed25519/timestamp.
- `src/security/bot_owner.js`: xác minh chủ bot/team owner và cache quyền.
- `src/ui/components_v2.js`: component, container, phân trang và payload Components V2.
- `src/admin/user_activity_index.js`: chỉ mục phân trang và cleanup lịch sử hoạt động người dùng.

Các lệnh dự án:
- `npm install`: cài phụ thuộc đã pin.
- `npm run check`: kiểm tra cú pháp và chạy Node tests.
- `npm run test:workers`: kiểm thử Durable Object trong Workers runtime.
- `npm run build`: Wrangler dry-run, không deploy.
- `npm run verify`: chạy tất cả kiểm tra trên.
- `npm run deploy`: triển khai thủ công lên Cloudflare; đây là thao tác production.

CI gần nhất đã PASS: **93 Node tests + 41 Workers integration tests = 134/134**, cùng Wrangler dry-run (`1100.18 KiB`, gzip `236.50 KiB`). [GitHub Actions](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46417650663)

Cloudflare staged version **v290** được upload từ một commit cũ hơn, không chứa toàn bộ thay đổi mới nhất của nhánh phát triển; không triển khai v290. Production vẫn là Worker **v283 ở 100% traffic**; Durable Object `BOT_GATEWAY` vẫn gắn namespace SQLite hiện tại. Source mới nhất đã qua CI và Wrangler dry-run nhưng chưa được upload/deploy lên Cloudflare.

**Chưa nghiệm thu xong:** còn cần kiểm thử thao tác trên Discord thật (mobile/desktop), quyền chủ bot với tài khoản thật, quyền gửi tin trong kênh, DM thật và các sự cố API/cron trong môi trường production. Không chạy `npm run deploy` trước khi các bước nghiệm thu này hoàn tất và có yêu cầu triển khai.