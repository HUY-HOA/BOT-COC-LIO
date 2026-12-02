# BOT-COC-LIO

Kho lưu trữ mã nguồn dùng để sao lưu mã nguồn và ghi chú thay đổi của Discord bot `bot-coc-lio`.

## Vai trò của từng nền tảng

- **Cloudflare Workers** là nơi chạy bot và là nơi triển khai phiên bản đang hoạt động.
- **GitHub** là nơi lưu bản sao mã nguồn, yêu cầu, ghi chú và lịch sử thay đổi.
- Repo này **không kết nối tự động với Cloudflare Workers Builds**. Việc commit mã nguồn vào GitHub chỉ tạo bản sao lưu, không triển khai bot.

## Bản triển khai production hiện tại

- Worker: `bot-coc-lio`
- Phiên bản Cloudflare đang chạy: **315**
- Live Version ID: `3517f4fb-81ea-4d51-a183-908fe9e8b9da`
- Live Deployment ID: `d6137995-df9f-40c5-a91c-1c686201bc2c`
- Tỷ lệ traffic đã xác minh: **100% vào v315**
- Deployment lúc `2026-12-02T01:03:39.583556Z` (08:03:39 giờ Việt Nam).
- Mã nguồn `worker/index.js` trên `main` có blob SHA `20eb54f4f71e29f0af139be5494d46682b604539`; PR [#29](https://github.com/HUY-HOA/BOT-COC-LIO/pull/29), merge commit `06398a2e3d1c112784dcc311fd1d2b322d58359a`.
- **Chuẩn thông báo v315:** mọi thông báo Player/Clan, join/leave, báo cáo ngày/tuần/CWL và thông báo kỹ thuật liên quan đều được thiết kế hiển thị tiếng Việt + English đồng thời trong cùng một tin nhắn; không có nút chọn ngôn ngữ thông báo.
- Thay đổi gameplay Player/Clan được tách khỏi recursive API/schema diff. Schema/API diff được lưu trong audit history riêng, có dedupe và retention 90 ngày; báo cáo kỹ thuật dùng nhãn song ngữ dễ hiểu thay vì đường dẫn JSON thô.
- Chuyển hạng dùng ngữ pháp tiếng Anh đúng: `1 place`, `2 places`.
- Các quy tắc silent baseline vẫn giữ: chỉ thông báo thay đổi mới sau mốc live; không phát lại backlog/historical data; War Log và Capital Raid dùng trang hiện tại cho diff, trang cũ chỉ lưu tra cứu.
- Alarm thường là **60 giây khi Gateway online**, 15 giây khi Gateway offline. Cron production là `*/5 * * * *`; batch Player/Clan giữ nguyên.
- CI PR #29 đạt Worker syntax, regression/integration, Durable Object SQLite, Wrangler dry-run và secret scan.
- Cloudflare xác nhận giữ nguyên **16/16 bindings**: 7 secret-text, 8 plain-text và 1 Durable Object namespace. `DiscordGateway` vẫn dùng SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57d`, migration `v1`, compatibility date `2026-11-24`, usage model `standard`, observability và Cron. Không đọc hoặc ghi đè giá trị secret; không reset/thay namespace.
- **Hậu kiểm còn mở:** lần kiểm tra này xác nhận deployment/configuration trên Cloudflare nhưng chưa xác nhận được HTTP smoke test/Discord E2E trực tiếp do môi trường kiểm tra không phân giải được DNS tới workers.dev. Vì vậy không coi kiểm tra API cấu hình là bằng chứng Discord đã gửi thành công. Cần đối chiếu lần gửi Discord mới tiếp theo và queue/outbox khi quota Durable Objects hoạt động bình thường. Tuyệt đối không phát bù history.

## Đặc tả tổng thể

- [BOT_SPEC.md](BOT_SPEC.md) là đặc tả chuẩn duy nhất gồm 29 chương, giữ đủ 20 chương yêu cầu gốc và bổ sung các quy tắc vận hành, schema động, phân trang, outbox và cổng nghiệm thu. Phiên bản này **không tích hợp AI** và không phụ thuộc AI API/service.

## Đặc tả theo dõi toàn bộ API

- [API_CATALOG.md](API_CATALOG.md) kiểm kê 35 thao tác API v1 theo tài liệu route tham chiếu; Supercell Developer Portal vẫn là nguồn có thẩm quyền cuối cùng. Từng route cần được xác minh lại về method, quyền token, query và response trước khi bật collector.
- [V298_AUDIT.md](V298_AUDIT.md) ghi nhận đối chiếu bundle production v298, các route/field đã thấy, giới hạn thực tế và các blocker cần sửa.
- [FIELD_COVERAGE_GAP.md](FIELD_COVERAGE_GAP.md) đối chiếu từng field Player/Clan/War/CWL/Raid với snapshot và collector thực tế.
- Bộ giám sát API-wide/no-loss đã được tích hợp qua [PR #8](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8) và đang chạy trong Worker production v315: Player/Clan/War/CWL/Global collectors, schema snapshot/diff, event history, phân trang, báo cáo ngày/tuần/CWL và durable multipart outbox.
- Bản ứng viên đã sửa logic Player rời/chuyển Clan khi profile thành công không còn trường `clan`; đã thêm kho Battle Log bền vững ngoài cửa sổ 30 trận gần đây, dedupe, lưu mặc định 365 ngày và API đọc phân trang được bảo vệ.
- CI PR #10 đạt **76/76 regression tests + 4/4 Durable Object SQLite tests**. PR #12 bổ sung kiểm thử retry Battle Log/League History; CI PR #12 đã hoàn tất thành công gồm regression tests, SQLite tests, Worker syntax check, Wrangler dry-run và secret scanning (runs `46617037392`, `46617037411`). Các kiểm thử này không thay thế live API/Discord E2E.
- PR #8, #10, #12–#22, #26, #28 và [#29](https://github.com/HUY-HOA/BOT-COC-LIO/pull/29) đã merge; Worker production hiện là **v315**. Live Clash API, Discord thật và đo tài nguyên dưới tải thật vẫn là các mục theo dõi/nghiệm thu còn mở.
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


## Ghi chú lịch sử — prototype theo dõi API và thông báo không mất dữ liệu

- Nhánh kiểm thử riêng: `work/spec-completion-main-reconciled`.
- Worker thử nghiệm bổ sung snapshot JSON đệ quy theo endpoint, catalogue toàn cục, ranking cấu hình, thu thập các vòng CWL/War Tag, phân trang War Log/Capital Raid và outbox chia phần có thể tiếp tục sau restart.
- Đã sửa hai trường hợp dễ làm sai lịch sử: collection Player trả mảng rỗng phải xóa phần tử đã biến mất; collection bị thiếu trong payload không hoàn chỉnh thì giữ snapshot cũ. Battle Log thiếu timestamp vẫn được giữ bằng khóa dự phòng.
- Đã bổ sung event history riêng cho thay đổi catalogue/ranking toàn cục, chống trùng và đưa các sự kiện đó vào báo cáo ngày của kênh owner; báo cáo cũng tổng hợp Player/Clan, schema/ranking và metrics Clash API theo route template/mã HTTP/độ trễ, dùng multipart outbox và retry cùng nonce sau restart.
- GitHub Actions ở PR #21: **96/96 regression tests + 4/4 Durable Object SQLite tests đạt**, Worker syntax check, Wrangler local dry-run và secret scan đều thành công. Đây vẫn không thay thế kiểm thử gửi Discord thật sau khi quota phục hồi.
- `worker/index.js` trên `main` là Worker bundle đã triển khai production v315; `wrangler.local.jsonc` chỉ phục vụ kiểm thử local, không dùng để deploy production.