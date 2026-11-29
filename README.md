# BOT-COC-LIO

Kho lưu trữ **Private** dùng để sao lưu mã nguồn và ghi chú thay đổi của Discord bot `bot-coc-lio`.

## Vai trò của từng nền tảng

- **Cloudflare Workers** là nơi chạy bot và là nơi triển khai phiên bản đang hoạt động.
- **GitHub** là nơi lưu bản sao mã nguồn, yêu cầu, ghi chú và lịch sử thay đổi.
- Repo này **không kết nối tự động với Cloudflare Workers Builds**. Việc commit mã nguồn vào GitHub chỉ tạo bản sao lưu, không triển khai bot.

## Bản sao mã nguồn hiện tại

- Worker: `bot-coc-lio`
- Phiên bản Cloudflare: **256**
- Version ID: `81b336be-f6ef-4531-b8a1-8f2dde189ac0`
- Deployment ID: `663a9d45-d7a3-41ab-91f0-1d92c56ff7fb`
- Tỷ lệ traffic của deployment tại thời điểm sao lưu: **100%**
- Ngày sao lưu: 2026-11-29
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

Binding Durable Object `BOT_GATEWAY`, các biến cấu hình thường và Cron Trigger cũng được quản lý trên Cloudflare; file mã nguồn này không chứa bản sao dữ liệu Durable Object. Khi khôi phục Worker cần cấu hình lại bindings, secrets và Cron phù hợp. Không reset hoặc tạo Durable Object mới thay cho namespace đang có nếu muốn giữ dữ liệu vận hành.

## Quy trình sao lưu

1. Lấy mã nguồn từ phiên bản Worker đang hoạt động trên Cloudflare.
2. Kiểm tra mã nguồn để tránh đưa credential vào repo.
3. Lưu vào `worker/index.js`.
4. Cập nhật `CHANGELOG.md` và `TODO.md` khi có yêu cầu hoặc thay đổi.
5. Chỉ triển khai lên Cloudflare khi có yêu cầu cập nhật bot; commit GitHub tự nó không làm thay đổi Worker.

## Các chức năng cần bảo toàn

- Giữ lệnh Discord `/coc` và các mục tra cứu bên trong lệnh.
- Giữ thông tin người chơi, clan, hồ sơ và các luồng thông báo/theo dõi gắn với `/coc`.
- Không xóa hoặc thay namespace Durable Object và dữ liệu vận hành khi chỉ sửa giao diện hay logic không liên quan.

Xem [CHANGELOG.md](CHANGELOG.md) để biết lịch sử phiên bản và [TODO.md](TODO.md) để theo dõi yêu cầu tiếp theo.


## Redesign development branch

The current interface redesign is developed on the separate `ui-redesign` branch. Cloudflare v261 is currently deployed as a 1% canary; 99% of traffic remains on stable v256. It includes a responsive Activity web app, Components V2 dashboard, player/clan/War/ranking lookup APIs, and user-scoped tracking controls. The design branch is not promoted to production until the Discord Developer Portal URL mappings and OAuth secret are configured and client testing passes.

- Development branch: [ui-redesign](https://github.com/HUY-HOA/BOT-COC-LIO/tree/ui-redesign)
- Immutable rollback snapshot: [LIO](https://github.com/HUY-HOA/BOT-COC-LIO/tree/LIO)
- Activity UI entry: `/activity`
- Required Cloudflare Secret for Activity OAuth: `DISCORD_CLIENT_SECRET` (must be entered directly in Cloudflare, never committed)
