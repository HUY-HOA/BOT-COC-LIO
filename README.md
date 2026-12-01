# BOT-COC-LIO

Kho lưu trữ mã nguồn dùng để sao lưu mã nguồn và ghi chú thay đổi của Discord bot `bot-coc-lio`.

## Vai trò của từng nền tảng

- **Cloudflare Workers** là nơi chạy bot và là nơi triển khai phiên bản đang hoạt động.
- **GitHub** là nơi lưu bản sao mã nguồn, yêu cầu, ghi chú và lịch sử thay đổi.
- Repo này **không kết nối tự động với Cloudflare Workers Builds**. Việc commit mã nguồn vào GitHub chỉ tạo bản sao lưu, không triển khai bot.

## Bản sao mã nguồn hiện tại

- Worker: `bot-coc-lio`
- Phiên bản Cloudflare đang chạy: **300**
- Live Version ID: `39dd597a-4d94-4af3-9f61-c658da3be685`
- Live Deployment ID: `5133dfb0-0121-472e-859d-c41bdfba5d5d`
- Tỷ lệ traffic đã xác minh: **100%**
- Merge commit: `ae6d1298b135b9cce55edf0b9fb1e1d0e67b25b9` (PR [#10](https://github.com/HUY-HOA/BOT-COC-LIO/pull/10))
- Ngày cập nhật: 2026-12-01
- v300 đưa ảnh Nhà chính và huy hiệu Clan về embed Discord với biểu tượng nhỏ 96px bên trái tên; bỏ kiểu Media Gallery ảnh lớn khỏi thông báo tracking mới.
- Báo cáo ngày và tuần được tách phần tổng quan, schema/xếp hạng, hoạt động Clash API, từng endpoint, từng Player/Clan và từng thay đổi trước/sau. Các đoạn Unicode dài vẫn được bảo toàn qua multipart continuation.
- Kiểm thử PR #10: **76/76 regression tests**, **4/4 isolated Durable Object SQLite tests**, Worker syntax check, Wrangler local dry-run và repository-history secret scan đều đạt.
- Sau triển khai: Cloudflare xác nhận v300 nhận 100% traffic; 16 bindings, secrets, Durable Object class `DiscordGateway`, SQLite namespace hiện tại, migration tag `v1`, compatibility date/flags, observability và Cron `*/1 * * * *` giữ nguyên.
- Kiểm tra telemetry theo version ID v300 trong cửa sổ 10 phút sau triển khai: 6 event (1 Alarm, 1 Scheduled, 4 JS RPC), tất cả `outcome=ok`; 0 error event. Đây là bằng chứng Worker và Durable Object đang chạy, không thay thế E2E DM/owner Discord.
- `worker/index.js` là Worker bundle đã triển khai, không phải cấu trúc module nguồn ban đầu.

[CHANGELOG.md](CHANGELOG.md) ghi lại các lần triển khai và kiểm tra sau triển khai.

## Đặc tả tổng thể

- [BOT_SPEC.md](BOT_SPEC.md) là đặc tả chuẩn duy nhất gồm 29 chương, giữ đủ 20 chương yêu cầu gốc và bổ sung các quy tắc vận hành, schema động, phân trang, outbox và cổng nghiệm thu. Phiên bản này **không tích hợp AI** và không phụ thuộc AI API/service.

## Đặc tả theo dõi toàn bộ API

- [API_CATALOG.md](API_CATALOG.md) kiểm kê 35 thao tác API v1 theo tài liệu route tham chiếu; Supercell Developer Portal vẫn là nguồn có thẩm quyền cuối cùng. Từng route cần được xác minh lại về method, quyền token, query và response trước khi bật collector.
- [V298_AUDIT.md](V298_AUDIT.md) ghi nhận đối chiếu bundle production v298, các route/field đã thấy, giới hạn thực tế và các blocker cần sửa.
- [FIELD_COVERAGE_GAP.md](FIELD_COVERAGE_GAP.md) đối chiếu từng field Player/Clan/War/CWL/Raid với snapshot và collector thực tế.
- Ứng viên tích hợp API-wide/no-loss notification nằm trên [PR #8](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8), nhánh `work/spec-completion-main-reconciled`; code nhánh hiện có báo cáo ngày, báo cáo CWL theo mùa (chỉ sau khi toàn bộ mùa kết thúc) và báo cáo tuần theo từng Player/Clan, đều dùng durable outbox multipart.
- Bản ứng viên đã sửa logic Player rời/chuyển Clan khi profile thành công không còn trường `clan`; đã thêm kho Battle Log bền vững ngoài cửa sổ 30 trận gần đây, dedupe, lưu mặc định 365 ngày và API đọc phân trang được bảo vệ.
- CI tại code/test commit `bd1620258fc8b875c0cf41d40ec488a473d4ddc7`: **75/75 regression tests + 4/4 isolated Durable Object SQLite tests đạt**, Worker syntax check, Wrangler local dry-run và full-history secret scan thành công (runs `46606170826` và `46606170703`). Đây vẫn là mock/local verification, không phải E2E production.
- PR #8 vẫn là nhánh thử nghiệm Draft, chưa merge/deploy. Live Clash API, Discord thật, compatibility trên dữ liệu SQLite production v298 và đo tài nguyên dưới tải thật vẫn là release gates. Worker production v298 vẫn là baseline.
- Không thể quét toàn bộ Player/Clan toàn cầu bằng API; phạm vi được giới hạn vào tag đăng ký, War Tag tìm thấy, catalogue toàn cục và location/ranking được cấu hình.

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


## Quy chuẩn tài sản hình ảnh dùng chung

BOT-COC-LIO và mọi dự án AILIO phải tuân thủ [Quy chuẩn nguồn tài sản hình ảnh và thương hiệu](https://github.com/HUY-HOA/COC-LIO/blob/main/docs/QUY_CHUAN_NGUON_TAI_SAN_HINH_ANH.md). Với tài sản Clash of Clans, chỉ dùng nguồn Supercell chính thức trong phạm vi Fan Content Policy; không dùng ảnh lấy từ nguồn cộng đồng hoặc nguồn re-upload không xác minh.


## Bản triển khai thử nghiệm — theo dõi API và thông báo không mất dữ liệu

- Nhánh kiểm thử riêng: `work/spec-completion-main-reconciled`.
- Worker thử nghiệm bổ sung snapshot JSON đệ quy theo endpoint, catalogue toàn cục, ranking cấu hình, thu thập các vòng CWL/War Tag, phân trang War Log/Capital Raid và outbox chia phần có thể tiếp tục sau restart.
- Đã sửa hai trường hợp dễ làm sai lịch sử: collection Player trả mảng rỗng phải xóa phần tử đã biến mất; collection bị thiếu trong payload không hoàn chỉnh thì giữ snapshot cũ. Battle Log thiếu timestamp vẫn được giữ bằng khóa dự phòng.
- Đã bổ sung event history riêng cho thay đổi catalogue/ranking toàn cục, chống trùng và đưa các sự kiện đó vào báo cáo ngày của kênh owner; báo cáo cũng tổng hợp Player/Clan, schema/ranking và metrics Clash API theo route template/mã HTTP/độ trễ, dùng multipart outbox và retry cùng nonce sau restart.
- GitHub Actions tại commit kiểm thử mới nhất: **69/69 tests đạt**, Worker syntax check, Wrangler local dry-run và quét secret đều thành công. Đây vẫn không phải kiểm thử gửi Discord thật hay kiểm thử tương thích dữ liệu Durable Object production.
- Worker production vẫn là **v298**; nhánh này chưa được triển khai.