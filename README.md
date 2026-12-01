# BOT-COC-LIO

Kho lưu trữ mã nguồn dùng để sao lưu mã nguồn và ghi chú thay đổi của Discord bot `bot-coc-lio`.

## Vai trò của từng nền tảng

- **Cloudflare Workers** là nơi chạy bot và là nơi triển khai phiên bản đang hoạt động.
- **GitHub** là nơi lưu bản sao mã nguồn, yêu cầu, ghi chú và lịch sử thay đổi.
- Repo này **không kết nối tự động với Cloudflare Workers Builds**. Việc commit mã nguồn vào GitHub chỉ tạo bản sao lưu, không triển khai bot.

## Bản sao mã nguồn hiện tại

- Worker: `bot-coc-lio`
- Phiên bản Cloudflare đang chạy: **308**
- Live Version ID: `9c7fe9b8-1137-4fe9-896b-0be1ca69efc4`
- Live Deployment ID: `02a0cdc2-3a5f-4236-8277-239cfd0a64e7`
- Tỷ lệ traffic đã xác minh: **100% vào v308**
- Deployment lúc `2026-12-01T14:15:39.256605Z` (21:15:39 giờ Việt Nam).
- Bundle `worker/index.js` trên `main`, blob SHA `bbd6c61dc775a2a08e0b32033d04590579f39ff4`.
- PR [#19](https://github.com/HUY-HOA/BOT-COC-LIO/pull/19), merge commit `7533dc7667d17d8a6fb0efc87f94a89b2fe8499f`, gom API metrics vào buffer giới hạn 5.000 mẫu và ghi daily aggregate một lần mỗi lượt Alarm thay vì ghi từng request. Regression test chứng minh 120 request metrics thành một lần ghi; khi storage lỗi, batch được giữ để retry.
- Buffer metrics chỉ chứa số liệu chẩn đoán; lần eviction trước khi flush có thể làm mất một phần metrics chưa ghi, nhưng không làm mất snapshot, lịch sử thay đổi hoặc notification outbox.
- CI PR #19 đạt **95/95 regression tests**, Durable Object SQLite integration, Worker syntax, Wrangler dry-run và secret scan (test run [46664935758](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46664935758), secret scan [46664935767](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46664935767)).
- PR [#17](https://github.com/HUY-HOA/BOT-COC-LIO/pull/17) và [#18](https://github.com/HUY-HOA/BOT-COC-LIO/pull/18) cũng đã merge: giảm checkpoint SQLite lặp và khôi phục cửa sổ throttle sau Durable Object restart.
- Cloudflare xác nhận **16/16 bindings**, namespace SQLite `0dfe7b03a3824d6eb0bcee830927b57d`, class `DiscordGateway`, migration `v1`, compatibility date `2026-11-24`, usage model `standard` và Cron `*/1 * * * *` không đổi.
- Không reset namespace, không đổi secrets, không xóa snapshot/history/outbox và không tạo Durable Object thay thế.
- **Cảnh báo quota Free:** Cloudflare ghi nhận `102,471` rows written ngày 01/12, vượt mức `100,000`. Sau v308, Cron lúc `21:17:04` vẫn gọi được nhưng các tác vụ cần Durable Object storage tiếp tục báo `Exceeded allowed rows written in Durable Objects free tier.` Vì quota ngày đã cạn, bot chưa thể hoạt động đầy đủ cho tới khi allowance được cấp lại; cần kiểm tra lại ngay sau reset. Không xóa/reset namespace để xử lý quota.
- Còn tiếp tục nghiệm thu: live Clash API route/permission/query/paging; Discord E2E DM/owner, multipart/retry/nonce; xác minh dữ liệu SQLite production và đo CPU/SQLite/storage/outbox dưới tải đại diện.

## Đặc tả tổng thể

- [BOT_SPEC.md](BOT_SPEC.md) là đặc tả chuẩn duy nhất gồm 29 chương, giữ đủ 20 chương yêu cầu gốc và bổ sung các quy tắc vận hành, schema động, phân trang, outbox và cổng nghiệm thu. Phiên bản này **không tích hợp AI** và không phụ thuộc AI API/service.

## Đặc tả theo dõi toàn bộ API

- [API_CATALOG.md](API_CATALOG.md) kiểm kê 35 thao tác API v1 theo tài liệu route tham chiếu; Supercell Developer Portal vẫn là nguồn có thẩm quyền cuối cùng. Từng route cần được xác minh lại về method, quyền token, query và response trước khi bật collector.
- [V298_AUDIT.md](V298_AUDIT.md) ghi nhận đối chiếu bundle production v298, các route/field đã thấy, giới hạn thực tế và các blocker cần sửa.
- [FIELD_COVERAGE_GAP.md](FIELD_COVERAGE_GAP.md) đối chiếu từng field Player/Clan/War/CWL/Raid với snapshot và collector thực tế.
- Bộ giám sát API-wide/no-loss đã được tích hợp qua [PR #8](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8) và đang chạy trong Worker production v308: Player/Clan/War/CWL/Global collectors, schema snapshot/diff, event history, phân trang, báo cáo ngày/tuần/CWL và durable multipart outbox.
- Bản ứng viên đã sửa logic Player rời/chuyển Clan khi profile thành công không còn trường `clan`; đã thêm kho Battle Log bền vững ngoài cửa sổ 30 trận gần đây, dedupe, lưu mặc định 365 ngày và API đọc phân trang được bảo vệ.
- CI PR #10 đạt **76/76 regression tests + 4/4 Durable Object SQLite tests**. PR #12 bổ sung kiểm thử retry Battle Log/League History; CI PR #12 đã hoàn tất thành công gồm regression tests, SQLite tests, Worker syntax check, Wrangler dry-run và secret scanning (runs `46617037392`, `46617037411`). Các kiểm thử này không thay thế live API/Discord E2E.
- PR #8, #10, #12, #13, #14, #15, #16, #17, #18 và #19 đã merge; Worker production hiện là **v308**. Live Clash API, Discord thật và đo tài nguyên dưới tải thật vẫn là các mục theo dõi/nghiệm thu còn mở.
- **Cảnh báo hạn mức:** Cloudflare ghi nhận 102.471 rows written ngày 01/12, vượt Free daily quota 100.000; lỗi bắt đầu trước khi v303 được deploy. v305–v308 giảm ghi lặp ở snapshot, checkpoint và API metrics; mức tiết kiệm thực tế vẫn cần xác minh qua telemetry sau khi quota reset. Không reset namespace vì có nguy cơ mất lịch sử.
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
- GitHub Actions tại commit kiểm thử mới nhất: **91/91 tests đạt**, Worker syntax check, Wrangler local dry-run và quét secret đều thành công. Đây vẫn không phải kiểm thử gửi Discord thật hay kiểm thử tương thích dữ liệu Durable Object production.
- `worker/index.js` trên `main` là Worker bundle đang chạy trong production v307; không dùng `wrangler.local.jsonc` để deploy production.