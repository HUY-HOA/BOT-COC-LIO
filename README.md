# BOT-COC-LIO

Kho lưu trữ mã nguồn dùng để sao lưu mã nguồn và ghi chú thay đổi của Discord bot `bot-coc-lio`.

## Vai trò của từng nền tảng

- **Cloudflare Workers** là nơi chạy bot và là nơi triển khai phiên bản đang hoạt động.
- **GitHub** là nơi lưu bản sao mã nguồn, yêu cầu, ghi chú và lịch sử thay đổi.
- Repo này **không kết nối tự động với Cloudflare Workers Builds**. Việc commit mã nguồn vào GitHub chỉ tạo bản sao lưu, không triển khai bot.

## Bản sao mã nguồn hiện tại

- Worker: `bot-coc-lio`
- Phiên bản Cloudflare đang chạy: **296**
- Live Version ID: `8e7338da-f6d7-4fe0-ad0f-43b583a87eb9`
- Live Deployment ID: `0885a3f0-ada4-4cf4-bbde-43ef8690c6bc`
- Tỷ lệ traffic đã xác minh: **100%**
- Quy tắc chức năng: bot Discord chỉ theo dõi Player/Clan và gửi thông báo; tra cứu nằm trong web app.
- Ngày cập nhật: 2026-11-30
- `worker/index.js` là bundle live v296 đã được cập nhật bản sửa chia lô Player/Clan theo cặp `Guild ID + Tag` và nhãn điều hướng danh sách về đúng “Bảng chính”. Bản sửa mới hiện chỉ nằm trên GitHub, **chưa triển khai lên Cloudflare**; Worker live vẫn là v296. File là bundle JavaScript, không phải cấu trúc module nguồn ban đầu.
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
- Chủ bot chỉ cần chọn kênh thông báo chung trong Quản trị bot; Worker tự lấy Guild ID từ kênh đó làm máy chủ duy nhất được phép cho người dùng thường. Người dùng thường chỉ được gọi /coc và thao tác các nút/menu/form trong Guild này; chủ bot vẫn dùng bot ở mọi Guild và DM.
- Khi chủ bot chọn kênh thuộc Guild khác, quyền truy cập tự chuyển sang Guild đó; kênh thông báo chung cũ được thay bằng kênh vừa chọn.
- DM cá nhân chỉ được gửi từ các đăng ký thuộc Guild được chọn; DM đang chờ từ Guild khác sẽ bị hủy.
- Kênh thông báo của chủ bot nhận một thông báo đầy đủ cho mỗi thay đổi, độc lập với bộ lọc DM của từng người.
- Tra cứu dữ liệu Clash of Clans nằm trong web app riêng, không đăng ký thành lệnh tra cứu trong bot Discord.
- Không xóa hoặc thay namespace Durable Object và dữ liệu vận hành khi chỉ sửa giao diện hay logic không liên quan.

Xem [CHANGELOG.md](CHANGELOG.md) để biết lịch sử phiên bản và [TODO.md](TODO.md) để theo dõi yêu cầu tiếp theo.
