# BOT-COC-LIO

Kho lưu trữ mã nguồn dùng để sao lưu mã nguồn và ghi chú thay đổi của Discord bot `bot-coc-lio`.

## Vai trò của từng nền tảng

- **Cloudflare Workers** là nơi chạy bot và là nơi triển khai phiên bản đang hoạt động.
- **GitHub** là nơi lưu bản sao mã nguồn, yêu cầu, ghi chú và lịch sử thay đổi.
- Repo này **không kết nối tự động với Cloudflare Workers Builds**. Việc commit mã nguồn vào GitHub chỉ tạo bản sao lưu, không triển khai bot.

## Bản sao mã nguồn hiện tại

- Worker: `bot-coc-lio`
- Phiên bản Cloudflare đang chạy: **302**
- Live Version ID: `0307afb2-92af-47f6-915f-4c96629f5c03`
- Live Deployment ID: `bee71131-f77b-466d-aa91-ed5c631c99ea`
- Tỷ lệ traffic đã xác minh: **100% vào v302**
- Bundle thực tế đang chạy trên Cloudflare v302: `worker/index.js`, blob SHA `3e7c2e7f031574e5a817b451c4ac64a0f6265777` (bản nguồn trước PR #14).
- Mã nguồn GitHub `main` mới nhất sau PR #14: commit `20ad7e585f8cff11c7deaf116b7d2164fe85bc7a`; blob `worker/index.js` là `d04872a066716e5fcb25108066fcf7d1463ec3c3`.
- PR [#14](https://github.com/HUY-HOA/BOT-COC-LIO/pull/14) đã merge vào GitHub `main`, nhưng **chưa nằm trong Worker production v302** và chưa triển khai lên Cloudflare. GitHub commit không tự deploy.
- Trạng thái CI của commit PR #14 chưa có check/run được trả về khi đối chiếu; không ghi nhận là CI đã đạt.
- Triển khai v302: 2026-12-01 11:29:17 UTC. Bao gồm thông báo Player/Clan song ngữ Việt–Anh cho DM và owner channel, nhãn/giá trị Before–After–Difference, xử lý Unicode dài qua multipart và nhãn báo cáo ngày/tuần/CWL song ngữ.
- CI PR #13: regression + SQLite integration + Worker syntax + Wrangler dry-run đều đạt ở run [46633402278](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46633402278); secret scan đạt ở run [46633402288](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46633402288).
- Sau deploy: Cloudflare xác nhận **16/16 bindings** còn đủ (7 secret-text, 8 plain-text, 1 Durable Object namespace); không đưa secret values vào repo hay log.
- Durable Object class `DiscordGateway`, namespace SQLite hiện tại, migration tag `v1`, compatibility date `2026-11-24`, usage model `standard`, observability và Cron `*/1 * * * *` được giữ nguyên.
- Bản upload thử v301 thiếu bindings đã được rollback về v300 ngay; v302 được tạo bằng cách kế thừa rõ ràng từ v300 và chỉ sau khi xác nhận đủ 16 bindings mới chuyển 100% traffic.
- PR #12 và PR #13 đã merge vào GitHub và các thay đổi đó hiện nằm trong Worker production v302. PR #14 chỉ mới cập nhật mã nguồn `main`; chưa được kiểm thử CI xác nhận hoặc phát hành production. Repo không kết nối tự động với Cloudflare Workers Builds: commit GitHub đơn thuần không tự deploy.
- Còn tiếp tục theo dõi/hoàn thiện: xác minh toàn bộ route Clash API live, Discord E2E thực tế và đo CPU/SQLite/storage/outbox dưới tải đại diện. Các mục này chưa được coi là đã nghiệm thu chỉ vì CI đạt.

## Đặc tả tổng thể

- [BOT_SPEC.md](BOT_SPEC.md) là đặc tả chuẩn duy nhất gồm 29 chương, giữ đủ 20 chương yêu cầu gốc và bổ sung các quy tắc vận hành, schema động, phân trang, outbox và cổng nghiệm thu. Phiên bản này **không tích hợp AI** và không phụ thuộc AI API/service.

## Đặc tả theo dõi toàn bộ API

- [API_CATALOG.md](API_CATALOG.md) kiểm kê 35 thao tác API v1 theo tài liệu route tham chiếu; Supercell Developer Portal vẫn là nguồn có thẩm quyền cuối cùng. Từng route cần được xác minh lại về method, quyền token, query và response trước khi bật collector.
- [V298_AUDIT.md](V298_AUDIT.md) ghi nhận đối chiếu bundle production v298, các route/field đã thấy, giới hạn thực tế và các blocker cần sửa.
- [FIELD_COVERAGE_GAP.md](FIELD_COVERAGE_GAP.md) đối chiếu từng field Player/Clan/War/CWL/Raid với snapshot và collector thực tế.
- Bộ giám sát API-wide/no-loss đã được tích hợp qua [PR #8](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8) và đang chạy trong Worker production v302: Player/Clan/War/CWL/Global collectors, schema snapshot/diff, event history, phân trang, báo cáo ngày/tuần/CWL và durable multipart outbox.
- Bản ứng viên đã sửa logic Player rời/chuyển Clan khi profile thành công không còn trường `clan`; đã thêm kho Battle Log bền vững ngoài cửa sổ 30 trận gần đây, dedupe, lưu mặc định 365 ngày và API đọc phân trang được bảo vệ.
- CI PR #10 đạt **76/76 regression tests + 4/4 Durable Object SQLite tests**. PR #12 bổ sung kiểm thử retry Battle Log/League History; CI PR #12 đã hoàn tất thành công gồm regression tests, SQLite tests, Worker syntax check, Wrangler dry-run và secret scanning (runs `46617037392`, `46617037411`). Các kiểm thử này không thay thế live API/Discord E2E.
- PR #8, #10, #12 và #13 đã merge; Worker production hiện là **v302**. PR #12 và #13 đã được đưa vào bundle production. Live Clash API, Discord thật và đo tài nguyên dưới tải thật vẫn là các mục theo dõi/nghiệm thu còn mở.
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
- `worker/index.js` trên `main` là Worker bundle đang chạy trong production v302; không dùng `wrangler.local.jsonc` để deploy production.