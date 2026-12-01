# BOT-COC-LIO

Kho lưu trữ mã nguồn dùng để sao lưu mã nguồn và ghi chú thay đổi của Discord bot `bot-coc-lio`.

## Vai trò của từng nền tảng

- **Cloudflare Workers** là nơi chạy bot và là nơi triển khai phiên bản đang hoạt động.
- **GitHub** là nơi lưu bản sao mã nguồn, yêu cầu, ghi chú và lịch sử thay đổi.
- Repo này **không kết nối tự động với Cloudflare Workers Builds**. Việc commit mã nguồn vào GitHub chỉ tạo bản sao lưu, không triển khai bot.

## Bản triển khai production hiện tại

- Worker: `bot-coc-lio`
- Phiên bản Cloudflare đang chạy: **314**
- Live Version ID: `e8d04805-58da-426c-b9b5-a0b67eaeb10d`
- Live Deployment ID: `75b6ac45-e6da-4b7c-a3b0-89211bb58a6c`
- Tỷ lệ traffic đã xác minh: **100% vào v314**
- Deployment lúc `2026-12-01T19:26:02.220392Z` (03:26:02 ngày 02/12/2026 giờ Singapore; 02:26:02 giờ Việt Nam).
- Mã nguồn `worker/index.js` trên `main` có blob SHA `b30c4ae4a1856750853eabb125491061e68706e4`; PR [#28](https://github.com/HUY-HOA/BOT-COC-LIO/pull/28), merge commit `d92647a1578b4f5852dc8431690b31d54151a08a`.
- **Chỉ báo thay đổi mới sau mốc live:** snapshot Player/Clan hiện có được lấy làm baseline im lặng sau nâng cấp/hết quota; các lần poll tiếp theo chỉ so sánh trạng thái mới với snapshot đã chấp nhận trước đó.
- Baseline riêng cho Battle Log, League History, ranked league groups, War Log, Capital Raid, CWL group/war và Global API. Lần lấy thành công đầu tiên của mỗi endpoint sau mốc live chỉ đồng bộ nền, không biến dữ liệu lịch sử thành sự kiện mới.
- War Log và Capital Raid: trang 0 là cửa sổ hiện tại để so sánh; trang cũ vẫn được lưu để tra cứu/archival, không tạo cảnh báo như thay đổi hiện tại.
- Outbox cũ, báo cáo ngày/tuần cũ và CWL report trước mốc live bị hủy/skip khỏi hàng gửi; lịch sử vẫn được giữ để tra cứu. Daily/weekly digest chỉ tổng hợp sự kiện có `detectedAt` sau mốc live và không gửi báo cáo rỗng.
- Báo cáo CWL mùa chỉ được tạo khi trạng thái nhóm thực sự chuyển sang `ended` sau baseline; không tạo báo cáo muộn chỉ vì đọc lại mùa đã kết thúc từ trước.
- Nếu chưa ghi được mốc live do hết quota, Worker dừng poll/flush và thử lại ở Alarm tiếp theo; không phát dồn backlog.
- Alarm thường là **60 giây khi Gateway online**, 15 giây khi Gateway offline. Cron production là `*/5 * * * *` (5 phút/lần); batch Player/Clan giữ nguyên.
- CI PR #28 trên commit cuối đạt regression/integration, Durable Object SQLite, Worker syntax, Wrangler dry-run và secret scan (tests [46725896678](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46725896678), secret scan [46725922855](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46725922855)).
- Giữ nguyên **16/16 bindings**: 7 secret-text, 8 plain-text và 1 Durable Object namespace. Class `DiscordGateway`, SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57d`, migration `v1`, compatibility date `2026-11-24`, usage model `standard`, observability và Cron đều được giữ.
- Không reset/thay thế namespace, không xóa snapshot/history/archive, không ghi đè secret values.
- **Hậu kiểm còn mở:** telemetry trước đây ghi nhận 102.471 rows written/ngày so với Free limit 100.000. Chưa đọc được số outbox pending thực tế và chưa xác nhận Discord E2E sau khi v314 chạy; cần kiểm tra delivery/queue khi Durable Objects storage hoạt động bình thường. Tuyệt đối không phát bù history.

## Đặc tả tổng thể

- [BOT_SPEC.md](BOT_SPEC.md) là đặc tả chuẩn duy nhất gồm 29 chương, giữ đủ 20 chương yêu cầu gốc và bổ sung các quy tắc vận hành, schema động, phân trang, outbox và cổng nghiệm thu. Phiên bản này **không tích hợp AI** và không phụ thuộc AI API/service.

## Đặc tả theo dõi toàn bộ API

- [API_CATALOG.md](API_CATALOG.md) kiểm kê 35 thao tác API v1 theo tài liệu route tham chiếu; Supercell Developer Portal vẫn là nguồn có thẩm quyền cuối cùng. Từng route cần được xác minh lại về method, quyền token, query và response trước khi bật collector.
- [V298_AUDIT.md](V298_AUDIT.md) ghi nhận đối chiếu bundle production v298, các route/field đã thấy, giới hạn thực tế và các blocker cần sửa.
- [FIELD_COVERAGE_GAP.md](FIELD_COVERAGE_GAP.md) đối chiếu từng field Player/Clan/War/CWL/Raid với snapshot và collector thực tế.
- Bộ giám sát API-wide/no-loss đã được tích hợp qua [PR #8](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8) và đang chạy trong Worker production v314: Player/Clan/War/CWL/Global collectors, schema snapshot/diff, event history, phân trang, báo cáo ngày/tuần/CWL và durable multipart outbox.
- Bản ứng viên đã sửa logic Player rời/chuyển Clan khi profile thành công không còn trường `clan`; đã thêm kho Battle Log bền vững ngoài cửa sổ 30 trận gần đây, dedupe, lưu mặc định 365 ngày và API đọc phân trang được bảo vệ.
- CI PR #10 đạt **76/76 regression tests + 4/4 Durable Object SQLite tests**. PR #12 bổ sung kiểm thử retry Battle Log/League History; CI PR #12 đã hoàn tất thành công gồm regression tests, SQLite tests, Worker syntax check, Wrangler dry-run và secret scanning (runs `46617037392`, `46617037411`). Các kiểm thử này không thay thế live API/Discord E2E.
- PR #8, #10, #12–#22, #26 và #28 đã merge; Worker production hiện là **v314**. Live Clash API, Discord thật và đo tài nguyên dưới tải thật vẫn là các mục theo dõi/nghiệm thu còn mở.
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
- GitHub Actions ở PR #21: **96/96 regression tests + 4/4 Durable Object SQLite tests đạt**, Worker syntax check, Wrangler local dry-run và secret scan đều thành công. Đây vẫn không thay thế kiểm thử gửi Discord thật sau khi quota phục hồi.
- `worker/index.js` trên `main` là Worker bundle đang chạy trong production v311; không dùng `wrangler.local.jsonc` để deploy production.