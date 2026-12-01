# BOT-COC-LIO

Kho lưu trữ mã nguồn dùng để sao lưu mã nguồn và ghi chú thay đổi của Discord bot `bot-coc-lio`.

## Vai trò của từng nền tảng

- **Cloudflare Workers** là nơi chạy bot và là nơi triển khai phiên bản đang hoạt động.
- **GitHub** là nơi lưu bản sao mã nguồn, yêu cầu, ghi chú và lịch sử thay đổi.
- Repo này **không kết nối tự động với Cloudflare Workers Builds**. Việc commit mã nguồn vào GitHub chỉ tạo bản sao lưu, không triển khai bot.

## Bản sao mã nguồn hiện tại

- Worker: `bot-coc-lio`
- Phiên bản Cloudflare đang chạy: **310**
- Live Version ID: `dc056c33-b9fb-4596-848c-008266b94996`
- Live Deployment ID: `7a5e6eb2-e499-4e7e-8986-1699531ec685`
- Tỷ lệ traffic đã xác minh: **100% vào v310**
- Deployment lúc `2026-12-01T16:26:16.493382Z` (00:26:16 ngày 02/12/2026 giờ Singapore; 23:26:16 ngày 01/12/2026 giờ Việt Nam).
- Bundle `worker/index.js` trên `main` được tạo từ PR [#21](https://github.com/HUY-HOA/BOT-COC-LIO/pull/21), merge commit `071d1c07b91fc0f09f0ec1dd5f0b3bc95be24e73`.
- PR #21 phân loại biến động theo đúng loại dữ liệu: cúp tăng/giảm kèm tỷ lệ tương đối; nâng cấp theo số cấp; thứ hạng tính chiều cải thiện/tụt hạng; phần trăm tính theo điểm phần trăm; sao, quân cho/nhận, thành viên, thắng/thua, điểm và trạng thái dùng đơn vị/nhãn riêng.
- Mỗi trường vẫn nằm trên một dòng `giá trị cũ → giá trị mới`; giữ song ngữ VI/EN, nhóm sự kiện, Embed, icon trái, Markdown, timestamp, outbox, multipart, nonce và retry.
- CI PR #21 đạt **96/96 regression tests + 4/4 Durable Object SQLite tests**, Worker syntax, Wrangler dry-run và secret scan (tests [46690048826](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46690048826), secret scan [46690047726](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46690047726)).
- Giữ nguyên **16/16 bindings** gồm 7 secret bindings và 8 plain-text bindings; Durable Object class `DiscordGateway`, namespace SQLite `0dfe7b03a3824d6eb0bcee830927b57d`, migration `v1`, compatibility date `2026-11-24`, usage model `standard` và observability.
- Cron production đã được đổi qua Cloudflare API từ `*/1` sang `*/5 * * * *`, xác minh lúc `2026-12-01T18:28:34.039351Z` (01:28:34 ngày 02/12 giờ Việt Nam; 02:28:34 giờ Singapore). Thay đổi lịch Cron độc lập với deploy Worker; v310 vẫn là bản code đang chạy.
- Không reset/thay thế namespace, không xóa snapshot/history/outbox và không ghi đè secret values.
- **Cảnh báo quota Free:** ngày 01/12 đã ghi nhận `102,471` rows written, vượt mức `100,000`. Worker v310 vẫn đang chạy; Cron production hiện mỗi 5 phút nhưng các tác vụ cần Durable Object storage sẽ tiếp tục lỗi cho tới khi Cloudflare cấp lại allowance.
- PR #23 bổ sung mốc live bền vững: sau khi triển khai, poll đầu tiên của các entity cũ sẽ chỉ đồng bộ nền; outbox trước mốc được hủy thay vì phát thành một loạt tin cũ. Thay đổi này chưa nằm trong v310 và chưa được deploy.
- Sau khi quota cấp lại, cần xác minh Cron, DO storage, Gateway, Clash API, DM/kênh owner, multipart/retry/nonce và dữ liệu history/outbox.

## Đặc tả tổng thể

- [BOT_SPEC.md](BOT_SPEC.md) là đặc tả chuẩn duy nhất gồm 29 chương, giữ đủ 20 chương yêu cầu gốc và bổ sung các quy tắc vận hành, schema động, phân trang, outbox và cổng nghiệm thu. Phiên bản này **không tích hợp AI** và không phụ thuộc AI API/service.

## Đặc tả theo dõi toàn bộ API

- [API_CATALOG.md](API_CATALOG.md) kiểm kê 35 thao tác API v1 theo tài liệu route tham chiếu; Supercell Developer Portal vẫn là nguồn có thẩm quyền cuối cùng. Từng route cần được xác minh lại về method, quyền token, query và response trước khi bật collector.
- [V298_AUDIT.md](V298_AUDIT.md) ghi nhận đối chiếu bundle production v298, các route/field đã thấy, giới hạn thực tế và các blocker cần sửa.
- [FIELD_COVERAGE_GAP.md](FIELD_COVERAGE_GAP.md) đối chiếu từng field Player/Clan/War/CWL/Raid với snapshot và collector thực tế.
- Bộ giám sát API-wide/no-loss đã được tích hợp qua [PR #8](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8) và đang chạy trong Worker production v310: Player/Clan/War/CWL/Global collectors, schema snapshot/diff, event history, phân trang, báo cáo ngày/tuần/CWL và durable multipart outbox.
- Bản ứng viên đã sửa logic Player rời/chuyển Clan khi profile thành công không còn trường `clan`; đã thêm kho Battle Log bền vững ngoài cửa sổ 30 trận gần đây, dedupe, lưu mặc định 365 ngày và API đọc phân trang được bảo vệ.
- CI PR #10 đạt **76/76 regression tests + 4/4 Durable Object SQLite tests**. PR #12 bổ sung kiểm thử retry Battle Log/League History; CI PR #12 đã hoàn tất thành công gồm regression tests, SQLite tests, Worker syntax check, Wrangler dry-run và secret scanning (runs `46617037392`, `46617037411`). Các kiểm thử này không thay thế live API/Discord E2E.
- PR #8, #10, #12, #13, #14, #15, #16, #17, #18, #19, #20 và #21 đã merge; Worker production hiện là **v310**. Live Clash API, Discord thật và đo tài nguyên dưới tải thật vẫn là các mục theo dõi/nghiệm thu còn mở.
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
- `worker/index.js` trên `main` là Worker bundle đang chạy trong production v310; không dùng `wrangler.local.jsonc` để deploy production.