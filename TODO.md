# TODO — BOT-COC-LIO

## Bot Discord gốc — phải bảo toàn

- [ ] Xác nhận danh sách slash command thật trên Discord sau đồng bộ; mã nguồn hiện đăng ký `/coc` là slash command chính.
- [ ] Kiểm thử trên Discord điện thoại: mở `/coc` v283; thử theo dõi Player/Clan, danh sách theo dõi, Thông báo DM và Quản trị bot. Không có tra cứu Player/Clan trong bot.
- [ ] Điều tra lỗi `GUILD_ACCESS_DENIED` của Activity cũ; chưa xử lý trong giao diện v283.
- [ ] Kết nối web dashboard mới vào Discord Activity/URL Mapping khi có cấu hình ứng dụng và quyền tương ứng; hiện web app vẫn mở bằng URL riêng.
- [ ] Không thay Worker `bot-coc-lio`, slash command `/coc`, Durable Object `BOT_GATEWAY`, namespace hoặc dữ liệu bot gốc khi chỉ sửa dashboard.

## Discord bot — giao diện /coc v283 (2026-11-30)

- [x] Bỏ các thẻ mô tả dài và phần chân trang trong bảng điều khiển chính; giữ một tiêu đề và dòng mô tả ngắn.
- [x] Bot Discord chỉ có nút Theo dõi người chơi, Theo dõi bang hội, Danh sách người chơi, Danh sách bang hội, Thông báo DM và Làm mới.
- [x] Tra cứu Player/Clan ở web app; bot Discord không cung cấp chức năng tra cứu.
- [x] Danh sách người chơi/bang hội mở trực tiếp từ bảng điều khiển.
- [x] Giữ nút quản trị chỉ cho chủ bot và nút mở Activity nếu cấu hình Activity được bật.
- [x] Deploy Cloudflare Worker version 283, version ID `fbf81352-e42c-4a76-b36b-0fdd3811aaab`, deployment ID `c3288ab3-e71b-445f-b06b-886a7c84ca55`, 100% traffic.
- [x] Giữ nguyên cả 16 bindings và Durable Object namespace SQLite `BOT_GATEWAY` (namespace ID `0dfe7b03a3824d6eb0bcee830927b57d`).
- [ ] Kiểm thử thao tác thật trên Discord mobile: theo dõi, danh sách, thông báo DM và quyền chủ bot.
- [x] v281: kênh chủ bot nhận một thông báo đầy đủ cho mỗi sự kiện, độc lập với bộ lọc DM của từng người đăng ký.
- [x] v281: bỏ gửi bản sao theo từng DM; tránh trùng lặp và không làm mất nhóm thay đổi khi người đăng ký tắt DM category.
- [x] v282: sửa mô tả dashboard và nhãn kênh chủ bot cho đúng vai trò tracking-only.
- [x] v283: giữ cờ Components V2 khi cập nhật tin nhắn gốc V2; chuyển embed/nội dung legacy thành Components V2 và giữ các nút thao tác.
- [x] Đồng bộ bundle Worker live v283 vào `worker/index.js` trên GitHub; không đưa secret hoặc dữ liệu Durable Object vào repo.
- [ ] Kiểm thử thật trên Discord: một thay đổi có nhiều người theo dõi chỉ tạo một tin ở kênh chủ bot; các DM vẫn tuân theo từng bộ lọc riêng.
- [ ] Kiểm thử thật trên Discord: người dùng thêm/xóa theo dõi Player/Clan, xem danh sách, xem lịch sử, bật/tắt từng nhóm DM.
- [ ] Kiểm thử quyền chủ bot: đổi/xóa kênh thông báo chung, mở trang người dùng, xem chẩn đoán; tài khoản thường không truy cập được chức năng quản trị.
- [ ] Kiểm thử gửi lỗi: DM bị chặn, bot thiếu quyền ở kênh, Discord 429/5xx; xác nhận retry, trạng thái thất bại và không gửi trùng.
- [ ] Kiểm thử poll với API Clash of Clans: tag sai/không tồn tại, rate limit 429, API 5xx, timeout và phục hồi sau khi API hoạt động lại.

## Web dashboard riêng — trạng thái 2026-11-30

- [x] Trên điện thoại, chừa 150 px phía trên để tránh nút hệ thống che header; header và thanh điều hướng sticky nằm bên dưới vùng này.

### Đã triển khai trên Worker `bot-coc-lio-dashboard`

- [x] Responsive cơ bản cho điện thoại và máy tính; header sticky, thanh điều hướng mobile cuộn ngang, nội dung không dùng toast cố định che chân trang.
- [x] Các trang Tổng quan, Người chơi, Bang hội, War & Raid, Xếp hạng, League & Nhãn, Theo dõi, JSON & Nâng cấp và Cài đặt.
- [x] Tra cứu Player/Clan, tìm bang hội theo tên, thành viên, War hiện tại, War Log, Raid, xếp hạng và một số dữ liệu League/Gold Pass/nhãn.
- [x] Thêm Battle Log và lịch sử League cho Player.
- [x] Nhập JSON bằng dán nội dung hoặc chọn file, giới hạn file 512 KB; JSON thô được phân tích ở trình duyệt, không tải JSON nguyên bản lên D1.
- [x] Đọc Home/Builder Base, timestamp giây/mili-giây, `data`, `lvl`, `timer`, `gear_up`; tạo bộ đếm theo từng dòng dữ liệu, không gộp hai dòng cùng ID/cấp chỉ vì trùng khóa cơ bản.
- [x] Lưu timer vào D1; xem, tạm dừng, tiếp tục và xóa. Nhập JSON mới sẽ thay thế các timer cũ không còn xuất hiện trong snapshot.
- [x] Cron mỗi phút xử lý timer đến hạn; thông báo ghi rõ đó là thời điểm dự kiến từ JSON, không phải xác nhận hoàn thành trong game.
- [x] Cấu hình Discord webhook riêng cho mỗi mã truy cập; URL webhook được mã hóa AES-GCM trước khi lưu. Có nút gửi thử.
- [x] Cấu hình COC API token riêng cho mỗi mã truy cập; token được mã hóa AES-GCM trước khi lưu. Có nút kiểm tra API.
- [x] Theo dõi Player/Clan trên máy chủ: lưu snapshot ban đầu, kiểm tra định kỳ, so sánh thay đổi, lưu lịch sử sự kiện và gửi Discord webhook qua hàng đợi có retry.
- [x] Lịch sử sự kiện theo dõi lưu tối đa 90 ngày; mỗi mã truy cập có giới hạn tối đa 50 Player và 50 Clan.
- [x] D1 riêng `bot-coc-lio-dashboard`; không dùng chung Durable Object của bot Discord gốc.

### Còn cần người dùng cấu hình và kiểm thử

- [ ] Mở web app → Cài đặt → nhập khóa COC API đang được cấp quyền → Lưu khóa → Kiểm tra API.
- [ ] Mở Cài đặt → nhập Discord webhook của kênh muốn nhận tin → Lưu → Gửi thử.
- [ ] Thử tra cứu Player Tag, Clan Tag, War, Raid, ranking và League từ trình duyệt; ghi lại endpoint nào upstream từ chối hoặc không có dữ liệu.
- [ ] Thêm một Player/Clan vào Theo dõi, xác nhận snapshot ban đầu, sau đó kiểm tra lịch sử/thông báo sau lần thay đổi thực tế. Poll Player khoảng 15 phút/lần, Clan khoảng 5 phút/lần; Cron xử lý theo lô tối đa 18 mục mỗi lần chạy.
- [ ] Nhập JSON thật, tải lại trang, thử pause/resume/delete và nhận thông báo khi timer đến hạn.
- [ ] Thử lại trên trình duyệt điện thoại; đường dẫn web app hiện chưa được kiểm chứng bằng phiên trình duyệt thực tế trong môi trường triển khai này.
- [ ] Hoàn thiện bảng tên công trình/quân đội theo ID: hiện một số ID mới có tên cụ thể, ID chưa ánh xạ hiển thị dạng “Mục dữ liệu [ID]”.
- [ ] Kiểm thử JSON thực tế có nhiều bản sao cùng loại/cùng cấp, gear-up, timer đã hết, timestamp mili-giây và Builder Base.
- [ ] Bổ sung lịch sử các lần nhập JSON và báo cáo so sánh snapshot; hiện chưa có màn hình lịch sử import đầy đủ.
- [ ] Bổ sung phân trang và bộ lọc cho bảng xếp hạng, danh sách thành viên và War Log.
- [ ] Thêm Discord OAuth/session và phân quyền theo Guild nếu muốn thay mã truy cập độc lập bằng danh tính Discord.
- [ ] Chỉ thêm artwork Clash of Clans khi lấy được URL từ nguồn chính thức Supercell/Clash of Clans và đã rà soát Fan Content Policy; bản hiện tại không nhúng ảnh game từ bên thứ ba.

## Phân biệt hai hệ thống — không được nhầm

- Worker bot gốc: `bot-coc-lio`. Dữ liệu theo dõi hiện tại của Discord bot ở Durable Object `BOT_GATEWAY`.
- Web app mới: Worker `bot-coc-lio-dashboard`, D1 riêng `bot-coc-lio-dashboard`, Cron `*/1 * * * *`.
- Theo dõi trong web app là hệ thống riêng, chưa đồng bộ đăng ký, lịch sử, DM preferences hoặc owner dashboard trong Durable Object của bot gốc.
- Web app hiện dùng mã truy cập ngẫu nhiên 256-bit lưu trong localStorage; không phải Discord OAuth và không tự xác minh thành viên Guild. Người có mã truy cập có thể điều khiển dữ liệu gắn với mã đó.
- Commit GitHub không tự deploy. Worker web đã upload thủ công qua Cloudflare API; không thay Worker bot gốc.
- Worker Discord bot mới nhất nhận 100% traffic: version 283 (`fbf81352-e42c-4a76-b36b-0fdd3811aaab`), deployment `c3288ab3-e71b-445f-b06b-886a7c84ca55`. Web dashboard Worker version 5 (`26d26ce7-4099-4ee5-af6e-3031430defd3`), deployment `a5f4162b-df2e-481a-878c-4705dcb5e835`.
- [x] Đồng bộ `worker/index.js` theo snapshot Worker v283; chỉ lưu mã nguồn, không chứa dữ liệu Durable Object hoặc giá trị Secret. Worker live v283 giữ nguyên namespace dữ liệu cũ.

## Bảo mật

- Không commit Secret values, bot token, COC API token, webhook URL, khóa mã hóa hoặc mã truy cập người dùng.
- Không lưu JSON thô, Player Tag trích từ JSON hoặc lịch sử JSON lên máy chủ; D1 chỉ nhận trường timer đã trích xuất để hẹn giờ.
- Không đọc lại, sao chép hoặc thay thế Secret của Worker bot gốc. COC API token của web app phải được chủ dự án nhập riêng và lưu mã hóa.
- Không reset Durable Object `BOT_GATEWAY`, namespace hoặc dữ liệu theo dõi bot gốc.


## BOT-COC-LIO — tự động hóa và nghiệm thu nhánh phát triển

- [x] Tách 8 module: subscriber/DM, notification filters, delivery targets, delivery policy, shared-secret, Discord interaction signature, bot owner authorization và Components V2.
- [x] Node tests: 85/85 PASS trên GitHub Actions.
- [x] Workers runtime integration tests: 27/27 PASS; bao gồm outbox, poll Player/Clan, alarm, DO eviction, retry và Discord nonce idempotency qua MSW.
- [x] Wrangler `4.169.1` dry-run PASS; không deploy.
- [x] Cloudflare chấp nhận staged version v290; xác minh lại binding `BOT_GATEWAY` vẫn dùng namespace SQLite hiện tại.
- [x] Xác minh deployment production vẫn v283 ở 100%; không có thay đổi traffic hoặc dữ liệu.
- [ ] Kiểm thử trên Discord thật: thêm/bỏ Player/Clan, xem danh sách/lịch sử và cấu hình DM.
- [ ] Kiểm thử quyền chủ bot và tài khoản thường trên Discord thật.
- [ ] Kiểm thử DM/kênh thật, thiếu quyền, 429/5xx và phản hồi bị mất; xác nhận không gửi trùng.
- [ ] Chỉ sau khi nghiệm thu và có yêu cầu triển khai mới đưa version mới vào production.


### Bổ sung kiểm thử quyền quản trị trong Worker runtime

- [x] Chủ bot mở trang hoạt động người dùng qua Interaction đã ký.
- [x] Người dùng thường bị từ chối trang hoạt động người dùng.
- [x] Người dùng thường không thể xóa kênh thông báo chung.
- [x] Người dùng thường không thể đổi kênh thông báo chung.
- [x] Người dùng thường không thể mở danh sách tracking toàn hệ thống.
- [x] Interaction body bị sửa sau ký bị trả HTTP 401.
- [x] CI cuối run `46408930032`: 85 Node + 22 Workers = 107/107, Wrangler dry-run PASS.

- [x] Chủ bot chọn được kênh cảnh báo chung hợp lệ; Worker xác minh Guild/type trước khi lưu channel ID.


### Kiểm thử dữ liệu tracking theo người dùng trong Durable Object

- [x] Hai subscriber cùng Player: danh sách cá nhân không lộ đăng ký người khác.
- [x] User 1 bỏ theo dõi Player không làm mất đăng ký User 2; người cuối cùng bỏ theo dõi thì record bị xóa.
- [x] Hai subscriber cùng Clan: danh sách cá nhân không lộ đăng ký người khác.
- [x] User 1 bỏ theo dõi Clan không làm mất đăng ký User 2; người cuối cùng bỏ theo dõi thì record bị xóa.
- [x] User không có đăng ký không thể bỏ theo dõi thay người khác.
- [x] CI run `46409912934`: 85 Node + 27 Workers = 112/112, Wrangler dry-run PASS.

### Fail-closed và Worker Interaction ownership — cập nhật 2026-11-30

- [x] renderTrackedPlayers xác minh Discord User ID trước khi truy vấn danh sách cá nhân.
- [x] renderTrackedClans xác minh Discord User ID trước khi truy vấn danh sách cá nhân.
- [x] Thiếu/sai User ID bị từ chối; không dùng getter với User ID rỗng từ danh sách Discord.
- [x] Thêm 6 Worker Interaction tests ký Ed25519: Player/Clan list isolation, missing-user fail-closed và untrack ownership.
- [x] CI run 46411518706: 85 Node + 33 Workers = 118/118 PASS; Wrangler dry-run PASS.
- [ ] Kiểm thử các luồng trên Discord thật bằng tài khoản chủ bot và tài khoản thường.
- [ ] Không deploy staged v290: version này không chứa source mới nhất của nhánh phát triển.


### Đối chiếu đặc tả toàn diện — cập nhật 2026-11-30

- [x] Untrack Player/Clan không có User ID hợp lệ phải fail-closed; bảo toàn subscriber khác.
- [x] Chỉ API điều khiển được xác thực bằng `BOT_CONTROL_SECRET` mới được gọi xóa toàn record Player có chủ đích.
- [x] Các màn hình danh sách/lịch sử/cài đặt theo dõi cá nhân và nút quay về dashboard luôn phản hồi ephemeral khi nguồn là tin nhắn public.
- [x] Discord 429 giữ và áp dụng `Retry-After`; giới hạn giá trị tối đa 24 giờ và vẫn tuân thủ tối đa 8 lần thử.
- [x] Sửa hướng dẫn giới hạn Player thành 100/guild đúng với điều kiện lưu trữ.
- [x] Bảo toàn legacy activity-index snapshot sau khi chuẩn bị rollback.
- [x] CI run `46417650663`: 93 Node + 41 Workers = **134/134 PASS**, Wrangler dry-run PASS.
- [ ] Kiểm thử Discord client thật (mobile/desktop) với tài khoản chủ bot và tài khoản thường.
- [ ] Kiểm thử DM thật, kênh owner, thiếu quyền, 429/5xx và sự cố mất phản hồi trên Discord thật.
- [ ] Kiểm thử Clash of Clans API và Cron/alarm trong môi trường chạy thực tế.
- [ ] Chỉ tạo staging mới sau audit và chỉ triển khai production khi có yêu cầu rõ ràng.
