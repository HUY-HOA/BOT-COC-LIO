## 2026-12-02 — Khôi phục bố cục thông báo v298 trên nền Worker v315

- Khôi phục bố cục Discord Components V2 của v298: Container tiêu đề màu Lime, thumbnail biểu tượng nhỏ bên trái và Container màu riêng cho từng nhóm dữ liệu.
- Giữ nội dung thông báo song ngữ Việt/Anh, nhãn dữ liệu, giá trị trước → sau và chỉ báo biến động của renderer mới.
- Giữ nguyên các bổ sung sau v298: API collectors, snapshot/diff, lịch sử, báo cáo, bộ lọc DM/owner, multipart outbox, chunk không mất dữ liệu, nonce và retry.
- Chỉ thay renderer thông báo Player/Clan; không tua lùi Worker, không reset Durable Object namespace, schema hoặc dữ liệu.

## 2026-12-02 — Production v315: thông báo song ngữ và tách API schema

- PR [#29](https://github.com/HUY-HOA/BOT-COC-LIO/pull/29) đã squash-merge vào `main`: `06398a2e3d1c112784dcc311fd1d2b322d58359a`.
- Worker `bot-coc-lio` triển khai v315, version ID `3517f4fb-81ea-4d51-a183-908fe9e8b9da`, deployment ID `d6137995-df9f-40c5-a91c-1c686201bc2c`, **100% traffic**.
- Mọi thông báo theo dõi Player/Clan, join/leave, báo cáo và thông báo kỹ thuật dùng tiếng Việt + English đồng thời trong cùng một tin nhắn. Gỡ nút chọn ngôn ngữ thông báo khỏi bảng chủ bot; ngôn ngữ phản hồi slash command vẫn theo giao diện Discord.
- Tách recursive API/schema diff khỏi thông báo gameplay Player/Clan. Lưu audit history riêng theo Player/Clan, dedupe theo event identity, retention 90 ngày và cleanup bằng cursor độc lập.
- Báo cáo ngày tách các bản ghi schema cũ đã tồn tại trong Player/Clan history sang mục kỹ thuật; báo cáo tuần chỉ tổng hợp gameplay. Nhãn API được humanize song ngữ, không hiển thị đường dẫn JSON thô; giá trị trước/sau vẫn được giữ.
- Sửa ngữ pháp số ít/số nhiều tiếng Anh của thay đổi thứ hạng (`1 place`, `2 places`).
- CI PR #29: Worker syntax, toàn bộ regression/integration, Durable Object SQLite, Wrangler dry-run và repository-history secret scan đều thành công.
- Cloudflare xác nhận 16/16 binding (7 secret-text, 8 plain-text, 1 Durable Object namespace); giữ nguyên class `DiscordGateway`, SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57d`, migration `v1`, compatibility date `2026-11-24`, usage model `standard`, observability và Cron `*/5 * * * *`. Không reset namespace và không ghi đè secret values.
- Hậu kiểm xác nhận deployment v315 nhận 100% traffic. Chưa xác nhận được HTTP smoke test/Discord E2E trực tiếp trong phiên kiểm tra do DNS tới workers.dev không phân giải trong môi trường; cần kiểm chứng lần gửi mới trong Discord và queue/outbox khi quota Durable Objects ổn định.

## 2026-12-02 — Production v314: baseline riêng cho endpoint lịch sử, chặn gửi bù digest

- PR [#28](https://github.com/HUY-HOA/BOT-COC-LIO/pull/28) đã squash-merge vào `main`: `d92647a1578b4f5852dc8431690b31d54151a08a`.
- Worker `bot-coc-lio` triển khai v314, version ID `e8d04805-58da-426c-b9b5-a0b67eaeb10d`, deployment ID `75b6ac45-e6da-4b7c-a3b0-89211bb58a6c`, **100% traffic**.
- Thêm baseline im lặng riêng cho Player Battle Log, League History, từng Ranked League Group, Clan War Log, Capital Raid, CWL group/per-war và từng Global API catalogue endpoint. Lần lấy thành công đầu tiên sau mốc live lưu snapshot nhưng không tạo diff/notification lịch sử.
- War Log và Capital Raid chỉ dùng trang 0 (cửa sổ mới nhất) cho current-state diff; các trang cũ tiếp tục được lưu cho tra cứu/archive nhưng không biến thành cảnh báo thay đổi mới.
- Global API catalogue chỉ phát event schema sau lần scan baseline đầu tiên; tiến trình phân trang bảo toàn cờ baseline qua restart.
- Daily/weekly reports lọc event từ `tracking_notifications_live_since`, bỏ qua kỳ hoàn toàn trước mốc, hủy outbox cũ và không gửi digest rỗng. CWL season report chỉ được queue khi trạng thái nhóm chuyển thật sự sang `ended` sau baseline; stale CWL outbox bị hủy khỏi hàng gửi.
- Giữ lịch sử Player/Clan/global, Battle Log, War Log, Capital Raid, CWL và snapshots; không reset namespace, không xóa archive hoặc ghi đè secrets.
- CI trên commit cuối: prototype tests [46725896678](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46725896678) và secret scan [46725922855](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46725922855) đều thành công; gồm regression/integration, Durable Object SQLite, Worker syntax, Wrangler dry-run và secret scan.
- Cloudflare xác nhận **16/16 bindings** (7 secret-text, 8 plain-text, 1 Durable Object namespace), giữ nguyên `DiscordGateway`, SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57d`, migration `v1`, compatibility date `2026-11-24`, usage model `standard` và observability.
- Cron production giữ `*/5 * * * *`; Alarm 60 giây khi Gateway online, 15 giây khi offline.
- Chưa xác minh số outbox pending và Discord E2E trong production sau deploy vì cần kiểm tra Durable Objects storage sau sự cố quota Free; không tự động gửi lịch sử cũ.

## 2026-12-02 — Production v313: không phát lại lịch sử, giảm tải Durable Objects

- PR [#26](https://github.com/HUY-HOA/BOT-COC-LIO/pull/26) đã squash-merge vào `main`: `723298bd1845b8d1ea6f16850f940faeda3dad47`.
- Worker `bot-coc-lio` triển khai v313, version ID `ee9fe922-bb73-4f65-9463-c72e0e9b8fad`, deployment ID `f52e7971-34ee-4cb6-a948-edcb158c8c38`, **100% traffic**.
- Mốc `tracking_notifications_live_since` được lưu bền vững một lần. Sau nâng cấp/hết quota, poll thành công đầu tiên của entity cũ chỉ cập nhật baseline; không sinh thông báo cho thay đổi tích lũy trước đó.
- Pending outbox có thời điểm trước mốc live được hủy khỏi hàng gửi và history chuyển trạng thái `cancelled`, nhưng bản ghi lịch sử vẫn được giữ để tra cứu. Nếu chưa ghi được mốc do hết quota, Worker dừng poll/flush và thử lại ở Alarm tiếp theo.
- Player/Clan mới, subscriber mới và legacy snapshot rỗng đều có baseline im lặng. Outbox thuộc entity không còn theo dõi hoặc phiên đăng ký cũ bị hủy; DM đã lọc theo subscriber được bảo toàn.
- Tối ưu lịch chạy: Cron giảm từ mỗi phút xuống mỗi 5 phút (80% ít lượt Cron hơn); Alarm thường giảm từ 15 giây xuống 60 giây khi Gateway online (75% ít lượt Alarm thường hơn), vẫn giữ 15 giây khi offline. Batch Player/Clan giữ nguyên.
- CI PR #26 trên commit merge đạt: regression/integration, 4 Durable Object SQLite tests, Worker syntax, Wrangler dry-run và secret scan (tests [46719917205](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46719917205), secret scan [46719917276](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46719917276)).
- Cloudflare xác nhận 16/16 bindings: 7 secret-text, 8 plain-text và 1 Durable Object namespace. Giữ nguyên class `DiscordGateway`, SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57d`, migration `v1`, compatibility date `2026-11-24`, usage model `standard` và observability. Không reset namespace hoặc ghi đè secret values.
- Cron production được xác minh là `*/5 * * * *`. Chưa xác minh live Discord E2E hoặc số lượng pending thực tế khi quota Free còn cạn; kiểm tra lại sau khi Cloudflare cấp allowance.
 
## 2026-12-02 — Production v311: silent baseline và giảm tần suất Alarm

- PR [#22](https://github.com/HUY-HOA/BOT-COC-LIO/pull/22) đã merge vào `main`: `44539ea0b1f8723981af04c790cd6293011fbf4f`.
- Triển khai Worker `bot-coc-lio` v311, version ID `7327345c-e9e0-47f3-bf45-41daf138f102`, deployment ID `7b3beac3-0b56-4b61-b3e5-7a0bad105e72`, 100% traffic.
- Player/Clan mới và subscriber mới có lượt baseline im lặng; không phát lại thay đổi lịch sử. Pending DM từ phiên theo dõi cũ hoặc trước lần đăng ký lại bị hủy. Nội dung DM đã lọc được bảo toàn từ lúc xếp hàng tới lúc gửi.
- Alarm giảm từ 15 giây xuống 60 giây khi Gateway online; giữ 15 giây khi offline. Cron `*/1 * * * *` và batch size không đổi.
- CI PR #22 đạt regression/integration, Durable Object SQLite, Worker syntax, Wrangler dry-run và secret scan (runs [46704985430](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46704985430), [46704985147](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46704985147)).
- Xác minh giữ nguyên 16 bindings, 7 secret bindings, namespace SQLite `0dfe7b03a3824d6eb0bcee830927b57d`, migration `v1`, compatibility date `2026-11-24`, usage model `standard` và observability.
- Live Discord E2E và số lượng outbox pending chưa xác minh vì sự cố quota Durable Objects Free trước release; kiểm tra lại sau khi allowance được cấp lại. Không reset/xóa dữ liệu.

## 2026-12-02 — Ngăn phát lại lịch sử khi bắt đầu theo dõi, giảm tải Alarm

- Lần theo dõi Player/Clan mới tạo mốc nền im lặng; poll thành công đầu tiên bổ sung dữ liệu endpoint phụ vào snapshot và không gửi biến động lịch sử.
- Subscriber mới trên entity đang theo dõi có mốc nền riêng; event schema/API tồn tại trước thời điểm họ đăng ký không được gửi vào DM mới.
- Chỉ gửi diff mới sau mốc theo dõi; sự kiện schema/API có thời điểm trước khi đăng ký entity/subscriber bị loại khỏi thông báo.
- Pending DM thuộc phiên theo dõi cũ hoặc trước lần đăng ký lại bị hủy; lịch sử chỉ giữ vai trò tra cứu, không tự tạo thông báo phát lại.
- DM dùng nội dung đã lọc theo subscriber thay vì dựng lại từ toàn bộ change list, bảo đảm preferences và mốc đăng ký có hiệu lực.
- Alarm bình thường giảm từ 15 giây xuống 60 giây khi Gateway online (giảm 75% số lần Alarm); Gateway offline vẫn dùng 15 giây để phục hồi nhanh. Cron production là `*/5 * * * *`; batch Player/Clan giữ nguyên.
- PR #26 bổ sung mốc live bền vững, hủy outbox trước mốc nhưng giữ history tra cứu; phần này đã triển khai production v313.

## 2026-12-01 — Triển khai BOT-COC-LIO v310: thông báo biến động theo ngữ nghĩa dữ liệu

- PR [#21](https://github.com/HUY-HOA/BOT-COC-LIO/pull/21) squash-merge vào main: 071d1c07b91fc0f09f0ec1dd5f0b3bc95be24e73.
- Worker bot-coc-lio lên Cloudflare version **310**: version ID dc056c33-b9fb-4596-848c-008266b94996; deployment ID 7a5e6eb2-e499-4e7e-8986-1699531ec685; xác nhận **100% traffic**.
- Cúp thể hiện chiều tăng/giảm, độ lớn chênh lệch và tỷ lệ tương đối; nâng cấp thể hiện số cấp; thứ hạng tính đúng chiều cải thiện/tụt hạng; phần trăm dùng điểm phần trăm.
- Sao, quân cho/nhận, thành viên, trận thắng/thua, điểm, lượt tấn công và trạng thái dùng đơn vị/chỉ báo riêng. Giá trị chữ thông thường giữ nguyên, không bị thêm hậu tố làm thay đổi dữ liệu gốc.
- Giữ bố cục một dòng mỗi trường, song ngữ VI/EN, Embed/icon, nhóm dữ liệu, outbox, multipart, nonce/retry, bộ lọc DM/owner và Durable Object state.
- CI PR #21: **96/96 regression tests + 4/4 Durable Object SQLite tests**, Worker syntax, Wrangler dry-run và secret scan đều thành công (tests https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46690048826; secret scan https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46690047726).
- Cloudflare xác nhận 16/16 bindings giữ nguyên, gồm 7 secret bindings; giữ nguyên lớp DiscordGateway, SQLite namespace, migration v1, compatibility date, usage model, observability và Cron */1 * * * *. Không reset namespace hoặc ghi đè secret values.
- **Quota Free vẫn đang cạn:** telemetry ngày 01/12 ghi nhận 102.471 rows written so với giới hạn 100.000. Code v310 đã triển khai; chưa thể xác minh hoạt động storage và gửi Discord thật cho tới khi Cloudflare cấp lại allowance. Cron mỗi phút được giữ nguyên, nên bot sẽ tự tiếp tục lịch chạy khi quota phục hồi.

## 2026-12-01 — Triển khai BOT-COC-LIO v309: chuẩn hóa thông báo song ngữ gọn

- PR [#20](https://github.com/HUY-HOA/BOT-COC-LIO/pull/20) squash-merge vào `main`: `18e1189f4e2a44652a7f4472df0431572dd4f061`.
- Worker `bot-coc-lio` lên Cloudflare version **309**: version ID `3a55ab54-251d-403c-acf6-2186c59dc0ce`; deployment ID `1b0f04b7-523d-4fef-8c19-fcb644074036`; xác nhận **100% traffic**.
- Mỗi trường thay đổi Player/Clan hiển thị trên một dòng: `giá trị cũ → giá trị mới (+/- chênh lệch)`; bỏ ba dòng lặp “Cũ / Before”, “Mới / After” và “Chênh lệch / Difference”.
- Giữ tiêu đề Embed, icon 96px bên trái tên đối tượng, nhãn và nhóm VI/EN, Markdown, timestamp, tag API và tên riêng. Boolean/enum chỉ dịch khi có ánh xạ xác định; số liệu và định danh không bị dịch phỏng đoán.
- Giữ nguyên outbox, chia multipart, thứ tự phần, nonce, retry, bộ lọc DM/owner, polling, collectors và history.
- CI PR #20: **95/95 regression tests + 4/4 Durable Object SQLite tests**, Worker syntax, Wrangler dry-run và secret scan đều thành công (tests [46674244642](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46674244642), secret scan [46674243886](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46674243886)).
- So sánh version trước/sau triển khai: **16/16 bindings giữ nguyên**, gồm 7 secret bindings và 8 plain-text; DO class `DiscordGateway`, namespace SQLite `0dfe7b03a3824d6eb0bcee830927b57d`, migration `v1`, compatibility date `2026-11-24`, usage model `standard`, observability và Cron `*/1 * * * *` giữ nguyên.
- Không reset namespace, không tạo namespace thay thế, không thay secrets hoặc xóa dữ liệu Durable Object.
- Cloudflare Free quota ngày 01/12 đã ghi nhận 102.471 rows written so với 100.000. v309 đã triển khai nhưng chưa thể xác minh gửi thật trên Discord khi tác vụ storage bị giới hạn; kiểm thử production cần làm lại sau khi quota được cấp lại.

## 2026-12-01 — Triển khai BOT-COC-LIO v308: gom API metrics để giảm SQLite writes

- PR [#19](https://github.com/HUY-HOA/BOT-COC-LIO/pull/19) squash-merge vào `main`: `7533dc7667d17d8a6fb0efc87f94a89b2fe8499f`.
- Worker `bot-coc-lio` lên Cloudflare version **308**: version ID `9c7fe9b8-1137-4fe9-896b-0be1ca69efc4`; deployment ID `02a0cdc2-3a5f-4236-8277-239cfd0a64e7`; xác nhận **100% traffic**.
- API metrics không còn ghi daily aggregate cho từng upstream request. Worker giữ buffer trong bộ nhớ tối đa 5.000 mẫu và flush một lần mỗi lượt Alarm; giữ nguyên nhịp polling, Player/Clan batch, thay đổi snapshots và notification outbox.
- Batch lưu metrics theo ngày nếu lô đi qua ranh giới ngày Việt Nam. Khi storage lỗi, batch được đưa lại hàng đợi và retry ở Alarm sau; khi buffer đạt giới hạn, chỉ loại mẫu metrics chẩn đoán cũ và ghi nhận bộ đếm dropped.
- Regression tests chứng minh **120 API request metrics → 1 lần ghi SQLite**; có kiểm thử storage failure/retry, queue bound và Alarm integration.
- CI PR #19: **95/95 regression tests**, Durable Object SQLite integration, Worker syntax, Wrangler dry-run và secret scan đều thành công (tests [46664935758](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46664935758), secret scan [46664935767](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46664935767)).
- So sánh v308 với v307: **16/16 bindings giống nhau**, giữ nguyên namespace SQLite `0dfe7b03a3824d6eb0bcee830927b57d`, class `DiscordGateway`, migration `v1`, compatibility date, usage model và Cron `*/1 * * * *`.
- Telemetry trong 37 giây đầu không có error; tuy nhiên Cron lúc `2026-12-01T14:17:04Z` (21:17:04 giờ Việt Nam) vẫn gọi được nhưng các RPC cần storage báo `Exceeded allowed rows written in Durable Objects free tier.` Quota ngày vẫn cạn; v308 chưa được coi là nghiệm thu hoạt động đầy đủ cho tới khi allowance reset và kiểm tra lại.

## 2026-12-01 — Triển khai BOT-COC-LIO v307: checkpoint restart-safe

- PR [#18](https://github.com/HUY-HOA/BOT-COC-LIO/pull/18) squash-merge vào `main`: `54a2d0e4dd9cf5ffc952d71baa52ea98e10bcc43`.
- Worker `bot-coc-lio` lên Cloudflare version **307**: version ID `f1d8f76b-8d65-47de-a0c0-e9f5bd203b61`; deployment ID `8f54f33c-5e34-4c68-8080-6923a96d25b7`; xác nhận **100% traffic**.
- Lưu timestamp checkpoint Alarm, Gateway ACK và Gateway session vào trạng thái bền vững; khôi phục các cửa sổ throttle khi Durable Object khởi tạo lại. Session cũ không có `checkpointAt` vẫn tương thích và sẽ checkpoint một lần sau nâng cấp.
- Gộp constructor read của status/session/guilds/alarm status thành multi-key storage read.
- CI PR #18: **91/91 regression tests**, Durable Object SQLite integration, Worker syntax, Wrangler dry-run và secret scan đều thành công (tests [46662745835](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46662745835), secret scan [46662746017](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46662746017)).
- So sánh v307 với v306: **16/16 bindings giống nhau**, cùng namespace SQLite `0dfe7b03a3824d6eb0bcee830927b57d`, class `DiscordGateway`, migration `v1`, compatibility date, usage model và Cron `*/1 * * * *` được giữ nguyên.
- Không reset namespace, không thay secrets, không xóa dữ liệu Durable Object.

## 2026-12-01 — Triển khai BOT-COC-LIO v306: giảm ghi lặp Durable Object SQLite

- PR [#17](https://github.com/HUY-HOA/BOT-COC-LIO/pull/17) squash-merge vào `main`: `9789e36bf4309e939bb83714ddd3958e5c0f5a9d`.
- Worker lên Cloudflare version **306**: version ID `258f4f82-749c-4b9f-911d-5dca70f49453`; deployment ID `5f3e5220-1a5b-4d3a-8028-cbcb2375113a`; xác nhận **100% traffic**.
- Giảm checkpoint cursor Player/Clan xuống tối đa một lần/phút; bỏ ghi state global catalogue khi idle và không đổi; throttle Alarm diagnostics, Gateway heartbeat ACK và Gateway sequence; không đổi nhịp polling/API, schema history/outbox hay định dạng thông báo.
- CI PR #17: **88/88 regression tests**, Durable Object SQLite integration, Worker syntax, Wrangler dry-run và secret scan đều thành công.
- v306 giữ nguyên 16 bindings, namespace SQLite, class `DiscordGateway`, migration `v1`, compatibility date và Cron.

## 2026-12-01 — Triển khai BOT-COC-LIO v304: owner API route coverage

- PR [#15](https://github.com/HUY-HOA/BOT-COC-LIO/pull/15) squash-merge vào `main`: `f0112a6327b2ef094abde8244efc354e678fe597`.
- Worker `bot-coc-lio` lên Cloudflare version **304**: version ID `4f79b7c0-bb0a-4ef3-a155-5fd04141518e`; deployment ID `e1c69413-a224-4c2d-920c-df77b42f2470`; xác nhận **100% traffic**.
- Bundle nguồn `worker/index.js`, blob SHA `f8dde6183e67fce147467dbd354cdcab24f758b8`.
- Thêm endpoint owner-only `GET /health/coc/coverage?days=7`, hỗ trợ 1–30 ngày; tổng hợp 35 operation từ API catalogue dựa trên metrics Durable Object đã lưu. Xác thực qua header `X-Bot-Control: <BOT_CONTROL_SECRET>`; secret không nằm trong URL.
- Kết quả thể hiện observed/not_observed/manual_only, requests, successes, failures, 429, retry, latency và HTTP status. `not_observed` không có nghĩa route unsupported/denied; 5 ranking operations dùng chung một normalized metric template; Player verify-token là manual-only.
- Endpoint chỉ đọc metrics, không gọi Supercell API, không ghi vào snapshot/outbox/history và không thay SQLite schema.
- CI PR #15: tests run [46641274331](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46641274331) và secret scan [46641274334](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46641274334) đều thành công.
- Xác nhận **16/16 bindings** giữ nguyên; Durable Object `DiscordGateway`, SQLite namespace/data, compatibility date `2026-11-24`, usage model `standard`, observability và Cron `*/1 * * * *` không thay đổi.
- Live route permission/schema/paging, Discord E2E và đo tài nguyên dưới tải vẫn là các mục nghiệm thu chưa hoàn tất.

## 2026-12-01 — Triển khai BOT-COC-LIO v303: PR #14 API retry reliability

- PR [#14](https://github.com/HUY-HOA/BOT-COC-LIO/pull/14) squash-merge vào `main`: `20ad7e585f8cff11c7deaf116b7d2164fe85bc7a`.
- Worker `bot-coc-lio` lên Cloudflare version **303**: version ID `7b076682-046e-4940-8dc8-96b1fed0661a`; deployment ID `c936451c-5af5-4d66-8f33-4bce15aee0ab`; lúc `2026-12-01T11:42:41.472741Z`; xác nhận **100% traffic**.
- Bundle nguồn: `worker/index.js` trên `main`, blob SHA `d04872a066716e5fcb25108066fcf7d1463ec3c3`.
- Hỗ trợ `Retry-After` dạng số giây và HTTP-date, giới hạn tối đa 24 giờ; thêm jitter ±10% cho exponential cooldown 429, không retry sớm hơn thời gian server yêu cầu.
- Thêm regression tests chuẩn hóa 35 mẫu route tài liệu thành tên metric ổn định; không coi kiểm thử tên route là xác nhận live permission/API response.
- CI PR #14: **80/80 regression tests**, **4/4 Durable Object SQLite integration tests**, Worker syntax check và Wrangler dry-run đều đạt; secret scan cũng đạt. Runs: [CI — 46638672179](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46638672179), [secret scan — 46638672193](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46638672193).
- Xác nhận **16/16 bindings** giữ nguyên (7 secret-text, 8 plain-text, 1 DO namespace); class `DiscordGateway`, cùng namespace SQLite so với v302, migration tag `v1`, compatibility date `2026-11-24`, usage model `standard` và Cron `*/1 * * * *` không thay đổi.
- Live Clash API permission/schema/paging, Discord E2E thực tế và đo tài nguyên dưới tải vẫn là các mục nghiệm thu chưa hoàn tất.

> Các mục bên dưới là lịch sử theo đúng thời điểm ghi nhận. Trạng thái production hiện tại được xác định bởi mục v303 ở đầu file, không lấy trạng thái v298/v299/v300 trong các ghi chép cũ làm trạng thái hiện tại.

## 2026-12-01 — Triển khai BOT-COC-LIO v302: thông báo song ngữ Player/Clan

- Worker `bot-coc-lio` chuyển sang Cloudflare version **302**: version ID `0307afb2-92af-47f6-915f-4c96629f5c03`; deployment ID `bee71131-f77b-466d-aa91-ed5c631c99ea`; xác nhận **100% traffic**.
- Bundle lấy từ `worker/index.js` trên `main`, blob SHA `3e7c2e7f031574e5a817b451c4ac64a0f6265777`; source commit PR #13: `a3c61b02dcabfcdc7ca0cb20848d4ca339979055`.
- Phát hành thông báo Player/Clan Việt–Anh cho DM và owner channel; nhãn Before/After/Difference; giữ Unicode dài qua multipart; cập nhật báo cáo ngày/tuần/CWL song ngữ.
- CI trước merge PR #13: tests run [46633402278](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46633402278) và secret scan [46633402288](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46633402288) đều đạt.
- Kế thừa và xác nhận đủ **16/16 bindings** từ v300; giữ Durable Object `DiscordGateway`, namespace SQLite hiện tại, migration `v1`, compatibility date `2026-11-24`, usage model `standard`, observability và Cron `*/1 * * * *`. Không đổi/reset namespace hoặc secrets.
- Bản upload thử v301 bị thiếu bindings đã được rollback về v300 ngay; không giữ traffic trên bản đó. v302 được tạo qua Workers Versions API, chỉ deploy sau khi kiểm tra đủ 16 bindings.
- **Còn theo dõi:** live Clash API route/permission/paging, Discord thật DM/owner, retry/nonce sau restart và đo CPU/SQLite/storage/outbox dưới tải. Đây chưa được coi là nghiệm thu chỉ từ CI.

## 2026-12-01 — Merge PR #13: thông báo Player/Clan song ngữ (lúc merge chỉ cập nhật GitHub)

- Squash-merge PR [#13](https://github.com/HUY-HOA/BOT-COC-LIO/pull/13) vào `main`: `a3c61b02dcabfcdc7ca0cb20848d4ca339979055`.
- Chuẩn hóa thông báo Player/Clan VI–EN cho cả DM và owner channel; tách nhãn, giá trị cũ/mới/chênh lệch; giữ toàn bộ Unicode dài qua các phần Discord có đánh số.
- Cập nhật báo cáo ngày/tuần/CWL và các nhãn endpoint/API sang song ngữ.
- CI head PR: tests run `46633402278` thành công (regression, SQLite integration, Worker syntax, Wrangler dry-run); secret scan `46633402288` thành công.
- Tại thời điểm merge, production vẫn v300; phần phát hành sau đó được ghi trong mục triển khai v302 bên trên. Live Clash API từng route, Discord thật DM/owner, xác minh SQLite và đo tài nguyên vẫn là các mục nghiệm thu còn mở.

## 2026-12-01 — Sửa bố cục thông báo Player/Clan và phát hành BOT-COC-LIO v300

- Merge PR [#10](https://github.com/HUY-HOA/BOT-COC-LIO/pull/10) bằng commit `ae6d1298b135b9cce55edf0b9fb1e1d0e67b25b9`.
- Worker `bot-coc-lio` lên Cloudflare version **300**: version ID `39dd597a-4d94-4af3-9f61-c658da3be685`; deployment ID `5133dfb0-0121-472e-859d-c41bdfba5d5d`; Cloudflare xác nhận **100% traffic** vào v300.
- Player tracking dùng ảnh Nhà chính làm embed author icon 96px bên trái tên; Clan tracking dùng huy hiệu Clan nhỏ cùng vị trí. Thông báo tracking mới không còn render ảnh lớn bằng Media Gallery.
- Báo cáo ngày chia rõ Tổng quan, Schema/Xếp hạng, hoạt động Clash API, endpoint và từng event. Báo cáo tuần chia Tổng kết tuần, từng đối tượng Player/Clan, thay đổi thường gặp và các quan sát gần nhất; số liệu và giá trị trước/sau nằm trên các dòng riêng.
- Sửa renderer embed để không cắt giá trị dài hoặc các đoạn Unicode continuation; vẫn giữ giới hạn chia part ở tầng outbox. Tin v298 còn pending được giữ nguyên body/legacy rendering.
- CI PR #10: **76/76 regression tests**, **4/4 isolated Durable Object SQLite tests**, syntax check, Wrangler local dry-run và repository-history secret scan đều thành công (test run [46613423763](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46613423763), secret scan [46613423856](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46613423856)). Wrangler bundle dry-run: 1269.59 KiB, gzip 272.28 KiB.
- Sau deploy: 100% traffic xác nhận; 16 bindings (7 secret-text, 8 plain-text, 1 Durable Object namespace), namespace SQLite, class `DiscordGateway`, migration tag `v1`, compatibility date/flags, observability và Cron `*/1 * * * *` giữ nguyên. Không đọc/đổi secret value, không tạo namespace mới hoặc reset dữ liệu.
- Lần truy vấn đầu theo version v300 chưa có event; truy vấn tiếp theo trong cửa sổ 10 phút ghi nhận 6 event gồm 1 Alarm, 1 Scheduled và 4 JS RPC, tất cả `outcome=ok`, 0 error event. Đây chỉ là xác nhận Worker/DO hoạt động; chưa tuyên bố Discord DM/owner E2E hoàn tất.
- v299 và v298 vẫn còn trong lịch sử deployment để rollback nếu cần.

## 2026-12-01 — Triển khai production BOT-COC-LIO v299 (PR #8)

- Merge PR [#8](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8) vào `main` bằng squash commit `c67f1a0274bc42380f91d6487da3e232bece9691`.
- Đưa Worker `bot-coc-lio` lên Cloudflare version **299**: `312fb7f0-24e1-46f7-aa26-1f527262d77b`; deployment `5763fd8c-e9f0-455c-8adf-b66e3a8f3f57`; Cloudflare xác nhận **100% traffic** vào v299.
- Bundle triển khai lấy từ `worker/index.js` trên `main`, blob SHA `56249f0e9f4cb9d8987f51828ee66c8083a8dcc6` (1,258,750 bytes); metadata ghi merge commit nói trên.
- Giữ nguyên Durable Object class `DiscordGateway`, SQLite migration tag `v1`, namespace đang dùng, 16 bindings (7 secret-text, 8 plain-text, 1 Durable Object namespace), compatibility date/flags, observability và Cron `*/1 * * * *`. Không đọc/đổi giá trị secret, không tạo namespace mới, không reset dữ liệu.
- Kiểm tra sau deploy: v299 100%; schedule và settings giữ nguyên. Telemetry lọc đúng version v299 ghi nhận 1 Alarm và 4 JS RPC với `outcome=ok`, 0 error events trong cửa sổ quan sát 10 phút.
- CI trước merge tại code/test commit `bd1620258fc8b875c0cf41d40ec488a473d4ddc7`: **75/75 regression tests**, **4/4 isolated Durable Object SQLite tests**, syntax check, Wrangler local dry-run và repository-history secret scan đều đạt.
- **Giới hạn còn phải theo dõi:** CI dùng mock/SQLite cô lập; telemetry ngắn chưa chứng minh toàn bộ Clash API routes/permissions/pagination hoặc Discord DM/owner-channel E2E. Tiếp tục theo dõi API metrics, outbox, Discord delivery, storage và tải thực tế. Version v298 vẫn còn trong lịch sử để có thể điều phối rollback nếu cần.

## 2026-12-01 — Clan transition correctness and durable Player Battle Log archive (feature branch only)

- Sửa Player snapshot: successful full profile không có trường `clan` được hiểu là hiện không thuộc Clan; regression test bao phủ Clan A → rời và Clan A → Clan B.
- Thêm Battle Log archive bền vững theo Player ngoài cửa sổ 30 trận API gần đây; hash dedupe, first/last observed timestamps, cursor read API, retention mặc định 365 ngày và cleanup theo batch.
- Thêm SQLite integration test cho rolling API window, duplicate observations, Available Loot, phân trang và phục hồi sau Durable Object eviction.
- Thêm regression fixture v298 outbox v2 → v3, giữ nội dung DM/owner channel riêng biệt sau migration; test xác nhận không gửi sớm target chưa tới hạn.
- CI code/test commit `bd1620258fc8b875c0cf41d40ec488a473d4ddc7`: **75/75 regression tests, 4/4 SQLite tests**, Worker syntax check và Wrangler local dry-run đạt; full-history secret scan cũng đạt (runs `46606170826`, `46606170703`).
- Cập nhật PR #8, README, TODO, API_CATALOG và BOT_SPEC để ghi đúng code/test evidence và các gate còn thiếu.
- **Không áp dụng production:** PR #8 vẫn Draft; Worker production vẫn v298, traffic 100%; không đổi DO namespace/SQLite, secrets, bindings, Cron hoặc Alarm. Live API, Discord thật, fixture SQLite production và resource/load tests vẫn phải nghiệm thu.

## 2026-12-01 — Xác nhận CI trên head tài liệu cuối (feature branch only)

- Workflow [46604570473](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46604570473) trên head PR hiện tại trước ghi chú này: **74/74 regression tests**, **3/3 SQLite integration tests**, Worker syntax check và Wrangler local dry-run đều thành công.
- Workflow [46604570463](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46604570463): secret scan thành công.
- Runtime Worker bundle không đổi kể từ test commit `3f83d34338cc2596ddfdcf28d96d5202868788da`; các commit sau đó chỉ cập nhật TODO/CHANGELOG/PR notes.
- Các bài SQLite chạy trong namespace cô lập với fixture tổng hợp tương thích record v298, chưa đụng tới SQLite production.
- PR #8 vẫn Draft; Worker production vẫn v298. Không merge hoặc deploy.

## 2026-12-01 — Sửa và xác nhận migration outbox v298 trên SQLite (feature branch only)

- Bổ sung integration test dựng record outbox v2 theo dạng v298 trong Durable Object SQLite cô lập, sau đó gọi pipeline thật để xác nhận lazy migration sang v3.
- Test xác nhận content cũ được giữ nguyên thành một phần duy nhất, cursor ở phần 0, event/history không mất sau DO eviction/restart và target chưa tới hạn không bị gửi sớm.
- Lượt CI sau sửa: [run 46604400027](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46604400027) — **74/74 regression tests**, **3/3 SQLite integration tests**, syntax check và Wrangler local dry-run đều đạt.
- Secret scan [run 46604399921](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46604399921) đạt.
- Lần CI trước test mới bị lỗi do test kỳ vọng `checked >= 1` trong khi target có `nextAttemptAt` ở tương lai; sửa kỳ vọng về không gửi sớm và kiểm tra trạng thái migration trực tiếp. Không cần sửa Worker runtime cho lỗi test này.
- Đây vẫn là SQLite test cô lập bằng fixture, chưa phải phép thử trên SQLite production hoặc Discord thật. Production giữ v298; PR #8 vẫn Draft.

## 2026-12-01 — Xác nhận CI cuối sau cập nhật PR (feature branch only)

- Validation run `46604022742`: **74/74** regression tests; **2/2** SQLite integration tests; Worker syntax check; Wrangler local dry-run — tất cả thành công.
- Secret scan run `46604022709`: thành công.
- Đây là test/local SQLite cô lập, không phải live API/Discord hoặc database production.
- TODO đầu file đã được trỏ tới hai run này. Production vẫn v298 và PR #8 vẫn Draft.

## 2026-12-01 — CI xác nhận lại sau khi cập nhật ghi chú (feature branch only)

- Head PR mới nhất sau hai cập nhật tài liệu: `c169a4776710434e4c96459fcd961746f6ea5de1`.
- Workflow [46603856162](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46603856162): thành công; `node --check`, **74/74** regression tests, **2/2** SQLite Durable Object integration tests và Wrangler 4 dry-run đều đạt. Bundle dry-run khoảng 1.26 MiB (gzip khoảng 270 KiB).
- Workflow [46603856148](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46603856148): repository history secret scan thành công.
- Cập nhật đầu `TODO.md` với run mới nhất và 2 SQLite tests để lần sau truy cập nhanh.
- Vẫn là kiểm thử cô lập/mock/local; chưa phải live Clash API, Discord thật hoặc kiểm thử với SQLite production v298. PR #8 vẫn Draft, Worker live vẫn v298.

## 2026-12-01 — Tiếp tục hoàn thiện, ghi trạng thái và cổng phát hành (feature branch only)

- Kiểm tra lại PR #8: `work/spec-completion-main-reconciled`, 72 commit ahead / 0 behind so với `main`, PR Draft chưa merge.
- Xác minh head PR workflow `46598935725`: 74/74 regression tests đạt, 1/1 Durable Object SQLite integration test đạt, Worker syntax check đạt và Wrangler local dry-run đạt.
- Xác minh head PR secret scan `46598935701` thành công.
- Đọc Cloudflare Worker settings/bindings/deployments: `bot-coc-lio` v298 tiếp tục nhận 100% traffic; DO `DiscordGateway` và SQLite namespace hiện hữu giữ nguyên; 16 bindings còn nguyên. Chỉ đọc tên/loại binding, không đọc secret value.
- Thêm mục trạng thái tiếp tục công việc lên đầu `TODO.md`, gồm liên kết PR/run CI, phần đã xác minh, phần còn thiếu và lệnh tìm nhanh.
- Production chưa đổi: chưa merge, chưa deploy, chưa ghi SQLite production, không thay secrets/bindings/Cron/Alarm.
- **Còn chặn phát hành:** API thật từng route bằng credential production mà không lộ token; Discord E2E thật; fixture/migration/failure injection tương thích record v298; đo hiệu năng/tài nguyên; đối chiếu báo cáo/backfill. Chỉ deploy sau khi từng cổng được xác minh.

## 2026-12-01 — Ranked League retry and strict CWL round completeness (feature branch only)

- Ranked League polling now stores last successful fetch separately from failed-attempt state. Successful calls update `lastSuccessAt`; 5xx/network failures use exponential backoff up to 6h; 400/401/403/404 retry after 24h; 429 continues to honor the shared tracking cooldown. Existing numeric poll timestamps remain compatible.
- CWL season report now requires a non-empty, valid, unique roster for every Clan in the group.
- Every CWL round must include enough War Tags for all group Clans, and each Clan must appear exactly once in that round. Partial round/match coverage fails closed.
- Regression coverage added for Ranked League 403 recovery/backoff, missing Clan roster and missing round matchups.
- CI at commit `90bd573000cd952dbbc021629175ab76026c401f`: **74/74 regression tests passed**; Worker syntax check, Wrangler local SQLite dry-run and repository secret scan passed (test runs 46597674041 / 46597663651; secret scan 46597674033).
- Feature branch only; PR #8 remains Draft and production Worker v298 is unchanged. Live API/Discord E2E, production SQLite compatibility and production resource measurement remain open.

## 2026-12-01 — CWL report FIFO, validation and final CI hardening (feature branch only)

- CWL season report now rejects missing final scores, unknown/duplicate group participants, missing tracked-clan attack data and duplicate/invalid round records before queueing.
- Added a durable FIFO pending-report queue so new seasons cannot be hidden behind a stale legacy lexical cursor; legacy queued outboxes remain discoverable through the cursor scan.
- CWL report delivery retains the same multipart part and nonce across Discord failure and Worker restart.
- Weekly Player/Clan report now catches up the most recent fully completed Monday-Sunday week even when the Worker resumes after Monday; queued weeks advance one at a time.
- Ranked League Group current/previous polling now uses identifiers returned by Player profile and includes the required playerTag query; live API permission remains unverified.
- CI at commit `51c1ddf7d35f4993baf2085f64c0434aa82fb428`: **73/73 regression tests passed**, Worker syntax check, Wrangler local SQLite dry-run and repository secret scan passed (tests run 46596519890; secret scan 46596519922).
- Feature branch only; PR #8 remains Draft and production Worker v298 is unchanged. Live API, Discord E2E, production SQLite compatibility and production resource measurement remain open.

## 2026-12-01 — Report outbox retention and bounded cleanup (feature branch only)

- Bổ sung cleanup cho daily, weekly Player/Clan và CWL season report outbox: chỉ xóa record `delivered` quá 90 ngày; giữ pending/retry và CWL report đang được active pointer tham chiếu.
- Cleanup giới hạn 50 record mỗi prefix mỗi alarm mặc định, cursor theo prefix; xử lý chính xác trường hợp trang cuối có đúng kích thước batch mà không lặp vô hạn.
- CI tại commit `1958188d9b5dca17be8da81ef4cd4a03aba8009c`: **69/69 tests passed**, Worker syntax check, Wrangler local SQLite dry-run và secret scan đều thành công (tests run 46550048303; secret scan run 46550048338).

## 2026-12-01 — CWL season and weekly Player/Clan reports (feature branch only)

- Bổ sung báo cáo CWL theo mùa với gate `group.state === "ended"`, xác nhận mọi War Tag/war detail; tổng hợp roster, standings, từng round, kết quả và thống kê đòn đánh thành viên.
- Bảng điểm CWL xếp theo tổng sao rồi tổng phá hủy; các Clan bằng nhau theo hai tiêu chí được đồng hạng.
- Bổ sung báo cáo Player/Clan theo tuần Việt Nam, nhóm theo Guild và tag, đếm sự kiện/thay đổi, trường thay đổi thường gặp và tối đa 5 quan sát gần nhất.
- Cả hai báo cáo có durable multipart outbox, cursor, retry cùng nonce, khôi phục sau restart và chống gửi lặp.
- CI tại commit `588356a30f9f8d312e6639159a79e81027c83ac5`: **67/67 tests passed**, Worker syntax check, Wrangler local SQLite dry-run và secret scan đều thành công (tests run 46549273691; secret scan run 46549273517).
- Chỉ ở nhánh PR #8, chưa merge/deploy; production v298 unchanged. Live API/Discord E2E, production DO SQLite compatibility và resource measurement vẫn là release gates.

## 2026-12-01 — Schema event history idempotency fix (feature branch only)

- Sửa mã định danh sự kiện schema field bị xóa để phân biệt các chu kỳ xóa → xuất hiện lại → xóa; retry cùng chu kỳ vẫn được khử trùng lặp, nhưng chu kỳ mới không bị gộp vào event cũ.
- Bổ sung regression test tích hợp cho hai chu kỳ xóa riêng biệt và replay cùng event.
- CI tại commit `908f09b91061b705fc1b54511ebc30eb7f75e21a`: **64/64 tests passed**, Worker syntax check, Wrangler local SQLite dry-run và secret scan đều thành công (runs 46547531595, 46547531614).
- Chỉ nằm trên nhánh `work/spec-completion-main-reconciled`; chưa merge/deploy. Production vẫn v298. API/Discord E2E thật, SQLite production compatibility và resource measurements vẫn chưa nghiệm thu.

## 2026-12-01 — API tracking and no-loss notification integration (feature branch only)

- Tích hợp recursive endpoint snapshots/schema registry, global catalogue và configured ranking collector; thay đổi API toàn cục được ghi event history chống trùng và vào owner daily digest; CWL round/War Tag queue, War Log/Capital Raid pagination và outbox v3 chia phần có checkpoint.
- Sửa semantics collection Player để không giữ mục đã bị xóa và không suy ra xóa từ collection bị thiếu trong partial response.
- Sửa Battle Log để không bỏ entry thiếu timestamp; giữ khóa nhận diện tương thích cho record cũ và Available Loot.
- GitHub Actions tại implementation commit `6ccce9abe600b64b8ee3cb53e30ed30635eae8b9`: **63/63 regression tests passed**; Worker syntax check, Wrangler local SQLite dry-run và secret scan đều pass.
- Phạm vi phiên bản này không tích hợp AI. Chỉ nằm trên nhánh `work/spec-completion-main-reconciled`; chưa merge hoặc deploy Cloudflare. Discord E2E, API thật, Durable Object SQLite compatibility/failure injection và resource measurement vẫn còn.

# CHANGELOG — BOT-COC-LIO

## 2026-12-01 — Canonical BOT-COC-LIO specification v1.1 (29 chapters)

- Hợp nhất nguyên vẹn 20 chương đặc tả người dùng cung cấp với 9 chương bổ sung về kiến trúc Discord/Guild, owner/DM isolation, song ngữ và bố cục ảnh, field registry đệ quy, stable identity, paging/error handling, scheduler/budget, event store/outbox, ranh giới AI ngoài phạm vi, bảo mật, trạng thái và release gates.
- BOT_SPEC.md trở thành tài liệu chuẩn duy nhất; README và TODO đã được đồng bộ.
- Làm rõ inventory 35 route là danh mục kiểm kê tham chiếu; Supercell Developer Portal và response API thực tế có quyền ưu tiên khi xác nhận endpoint.
- Ghi rõ locale riêng cho owner channel, Durable Object compatibility và Discord E2E vẫn là các hạng mục chưa nghiệm thu.
- Chỉ cập nhật tài liệu trên GitHub main; không sửa Worker production, secrets, bindings, Durable Object namespace/data, Cron hoặc Alarm.


## 2026-12-01 — BOT-COC-LIO specification consolidated

- Bổ sung BOT_SPEC.md làm tài liệu chuẩn hợp nhất: kiến trúc, quyền Guild, theo dõi API chính thức, phát hiện schema, lịch sử, thông báo không mất dữ liệu, song ngữ, bảo mật, ranh giới không tích hợp AI và tiêu chí phát hành.
- Cập nhật README và TODO để phân biệt trạng thái production v298, prototype trên nhánh feature và các hạng mục chưa nghiệm thu.
- Đối chiếu kết quả mới nhất của nhánh prototype: 31/31 helper tests đạt và GitHub Actions syntax-check bundle thành công; chưa thay thế kiểm thử Durable Object/Discord E2E.
- Không thay đổi mã Worker production, secrets, bindings, Durable Object namespace, Cron hoặc Alarm.


## 2026-12-01 — Isolated local build harness (separate branch)

- Added `wrangler.local.jsonc` for `bot-coc-lio-local-test`, with a local SQLite Durable Object binding and no production namespace ID.
- Added local package scripts, a secrets-placeholder template, `.gitignore` for local secrets/state, and `LOCAL_DEVELOPMENT.md`.
- Confirmed package/config JSON syntax and 27 pure helper tests pass. Wrangler dry-run has not been executed because Wrangler is not installed in the current environment.
- Harness exists on `feature/notification-chunking-safe`; production Worker v298 remains unchanged.

## 2026-12-01 — Prototype no-loss notification and schema diff (separate branch)

- Created branch `feature/notification-chunking-safe` with lossless line-based notification splitting, durable per-target part state transitions, recursive JSON field discovery and recursive snapshot diff helpers.
- Added 27 Node.js tests covering content preservation, restart/retry, field discovery, schema changes, stable-key collection comparison and incomplete-page safety; local run: 27 passed, 0 failed.
- Prototype is not merged into `main`, is not imported by the production Worker bundle and has not been deployed. Original source modules, Durable Object integration tests and Discord E2E remain required.

## 2026-12-01 — Audit field coverage v298

- Added FIELD_COVERAGE_GAP.md with direct comparison between published Player/Clan/War/CWL/Capital Raid schemas and the live v298 normalizers/snapshots.
- Documented actual polling limits: Player Battle Log/League History intervals and caps, War Log limit 10, Capital Raid limit 1 season, CWL latest valid round and maximum 8 fetched War Tags.
- Documented omissions in nested item/achievement/label, clan roster, current War, Battle Log availableLoot, CWL and Capital Raid snapshots.
- Identified global catalogues/rankings as user-invoked lookup paths rather than background collectors in the original Discord bot Worker.
- Documentation only; no production bundle or Durable Object data changed.

## 2026-12-01 — Audit live v298 against API-wide specification

- Added V298_AUDIT.md after reading the live Cloudflare Worker bundle and confirming current v298 deployment receives 100% traffic.
- Recorded route coverage, static field allowlists, current snapshot/diff behavior, event history limits and notification delivery behavior.
- Identified a P0 gap: Player alert formatting displays at most 35 changes; message content is clipped; the outbox stores at most 80 change items. Current delivery is not proven to satisfy the no-dropped-changes requirement.
- Recorded remaining work for recursive schema discovery, complete collectors, API-wide history, chunked notifications and real Discord end-to-end tests.
- No Worker code, Durable Object data/schema, bindings, secrets, Alarm/Cron or production deployment changed.

## 2026-12-01 — API-wide monitoring catalogue (documentation only)

- Added API_CATALOG.md with a 35-operation route inventory grouped by Player, Clan, War/CWL, League, Location/Ranking, Gold Pass and Labels.
- Added recursive JSON field-coverage rules, schema discovery, stable collection identity, pagination completeness, error handling, event/outbox semantics and coverage boundaries.
- Added 30 API-wide acceptance tests and five implementation gates.
- Clarified that the official API cannot enumerate every Player or Clan globally; monitoring is limited to subscribed tags, reachable War Tags, global catalogues and configured ranking windows.
- No Worker code, Durable Object schema/data, secrets, bindings or production deployment changed in this documentation update. API-wide collectors remain unimplemented.

## 2026-11-30 — Tối ưu polling và Durable Object Storage (Worker v298 đã deploy)

- Player poller chỉ tải các record đã được chọn trong batch, thay vì đọc hồ sơ của toàn bộ Player được theo dõi trước khi chọn 12 mục.
- Đọc dấu thời gian Battle Log/League History và War Log/Raid/CWL theo lô; không thay đổi chu kỳ gọi các endpoint phụ.
- Gom đọc subscriber hiện hành và cập nhật snapshot Player theo lô; khi commit vẫn đọc trạng thái mới nhất trong storage dưới lock để bảo toàn thao tác thêm/hủy đăng ký đồng thời.
- Clan poller làm mới bản đồ `tracked_clans` một lần sau khi lấy API; cập nhật snapshot của cả batch rồi chỉ ghi bản đồ một lần, vẫn merge trên trạng thái mới nhất dưới lock.
- Gom trạng thái 11 tác vụ Cron vào một lần đọc/ghi `scheduled_tasks`, thay vì ghi riêng sau từng tác vụ.
- Tái sử dụng kết quả đọc cấu hình kênh chủ bot trong cùng lượt gửi outbox.
- Giữ nguyên Alarm mục tiêu 15 giây, Player batch 12, Clan batch 6, concurrency/rate-limit guard, cơ chế gửi DM riêng và thông báo đầy đủ độc lập tại kênh chủ bot. Không đổi schema/key, namespace hoặc bindings.
- Kiểm thử mô phỏng: cùng Tag tại 2 Guild chỉ tạo một lần lấy API cho mỗi game object nhưng xử lý đủ hai Guild; kiểm tra subscriber mới phát sinh đồng thời vẫn được giữ.
- Đã kiểm tra cú pháp JavaScript bundle; Cloudflare API xác thực bundle và tạo version 298. Chưa chạy Wrangler build vì repository không có cấu hình/build manifest Wrangler.
- Đã triển khai version `66ea1ab6-a473-4b06-868d-e796c1670e19` thành deployment `7869a683-617e-41e6-a314-1eb359793e23`, nhận 100% traffic; sau khi thấy DO đang hoạt động liên tục với mã v296, redeploy cùng version ở chế độ `immediate` thành deployment hiện tại `571e164a-f23a-4d40-aefb-aae8a5c63f58` để nạp mã mới ngay.
- Đã xác minh đủ 16 bindings và 7 secret bindings; `DiscordGateway` tiếp tục dùng SQLite, namespace hiện tại và migration tag `v1`. Không đổi key/schema hoặc chạy migration/reset dữ liệu.
- Lượt deploy đầu dùng chế độ deferred tối đa 300 giây; sau đó redeploy cùng version ở chế độ `immediate`. Không đổi class, SQLite namespace, storage schema hoặc migration tag.
- Telemetry sau cập nhật ghi nhận RPC và alarm của version 298 với outcome `ok`; không thấy runtime error trong cửa sổ kiểm tra 3 phút. Cron `*/1 * * * *` vẫn được giữ.
- Giữ version 296 (`8e7338da-f6d7-4fe0-ad0f-43b583a87eb9`) làm mốc hoàn nguyên. Chưa hoàn tất kiểm thử end-to-end trên Discord thật hoặc đo lường tiết kiệm tài nguyên trước/sau.

## 2026-11-30 — Sửa batch selection Player/Clan trong mã nguồn (chưa deploy)

- Sửa hai poller Player và Clan: chọn đúng số bản ghi theo từng cặp `Guild ID + Tag`, thay vì gom theo Tag rồi vô tình lấy thêm bản ghi cùng Tag ở Guild khác.
- Giữ cache/API fetch được khử trùng theo Tag, nên một game object giống nhau trong nhiều Guild không tạo request API trùng trong cùng batch.
- Cursor tiến đúng số bản ghi đã chọn; các lượt quét tiếp theo tiếp tục tuần tự và có xử lý vòng về đầu danh sách.
- Sửa ba nhãn điều hướng cũ ở danh sách Player, lịch sử Player và danh sách Clan: đổi về “Bảng chính” thay vì nhãn Tra cứu/mục Hội không còn đúng với bot tracking-only.
- Không thay đổi schema, key lưu trữ, Durable Object namespace, giới hạn theo dõi, nội dung DM, bộ lọc DM hoặc kênh thông báo chủ bot.
- Đã chạy kiểm tra hành vi cho Tag trùng giữa Guild, batch tiếp theo và trường hợp cursor vòng về đầu.
- **Chưa triển khai lên Cloudflare và chưa kiểm thử Worker/Discord thật.** Worker live vẫn là v296 cho đến khi bản sửa được build, kiểm thử và triển khai riêng.

## 2026-11-30 — Discord bot v296: sửa defer nút quản trị

- Log trên v295 vẫn ghi nhận `404 Unknown Webhook` ở luồng owner panel; lỗi xuất hiện trên tương tác component sau khi đã ACK.
- Chuyển component quản trị từ cập nhật ngay `type 7` sang deferred message update `type 6` khi tin nhắn gốc là ephemeral.
- Dùng chung `completeDeferredInteraction` với các component khác để xử lý kết quả và PATCH phản hồi gốc theo cùng một luồng; giữ nhánh deferred ephemeral `type 5` cho tin nhắn gốc không ephemeral.
- Giữ việc ưu tiên `interaction.application_id` từ v295, quyền chủ bot, giới hạn Guild theo kênh thông báo v294 và toàn bộ chức năng khác.
- Deployment: version `8e7338da-f6d7-4fe0-ad0f-43b583a87eb9`; deployment `0885a3f0-ada4-4cf4-bbde-43ef8690c6bc`; traffic 100%.
- Xác minh đủ 16 bindings, 7 Secret; SQLite Durable Object `DiscordGateway`, namespace `0dfe7b03a3824d6eb0bcee830927b57d` và migration `v1` giữ nguyên.
- Cần kiểm thử lại bằng thao tác Discord thật; chưa thể khẳng định lỗi đã hết cho đến khi chủ bot mở lại Quản trị bot thành công.

## 2026-11-30 — Discord bot v295: sửa phản hồi bảng quản trị bị Unknown Webhook

- Sửa `completeDeferredOwnerManagement`: ưu tiên `interaction.application_id` do Discord gửi, chỉ dùng `DISCORD_APPLICATION_ID` trong Worker làm dự phòng.
- Log v294 ghi nhận Discord API trả `404 Unknown Webhook (10015)` khi Worker PATCH `/webhooks/{application_id}/{interaction_token}/messages/@original`; nguyên nhân là luồng quản trị dùng application ID chỉ từ binding thay vì ID trong interaction.
- Giữ nguyên cơ chế defer component, quyền chủ bot, giới hạn Guild theo kênh thông báo của v294 và luồng chọn một kênh để tự xác định máy chủ.
- Deployment: version `9a6ee15c-9d3e-4794-8849-7f0677c91ca5`; deployment `abef9cd6-e139-46b2-98d1-6536cc7dda88`; traffic 100%.
- Xác minh đủ 16 bindings, 7 Secret; SQLite Durable Object `DiscordGateway`, namespace `0dfe7b03a3824d6eb0bcee830927b57d` và migration `v1` giữ nguyên.
- Cần thử lại nút Quản trị bot trên Discord thật để xác nhận bản vá loại bỏ 404.

## 2026-11-30 — Discord bot v294: chọn kênh để xác định máy chủ được phép

- Bỏ nút chọn Guild riêng trong Quản trị bot. Chủ bot chỉ cần chọn kênh thông báo chung.
- Worker xác minh kênh Discord, tự lấy `guild_id` của kênh làm Guild duy nhất được phép cho người dùng thường, rồi lưu kênh đó làm đích thông báo chung.
- Bộ chọn kênh xuất hiện khi chủ bot mở bảng quản trị trong một Guild; chủ bot có thể chuyển sang Guild khác bằng cách mở bảng quản trị tại Guild đó và chọn kênh mới.
- Khi Guild thay đổi, cấu hình kênh chung cũ được xóa trước khi lưu kênh mới. Quy tắc giới hạn người dùng và miễn giới hạn cho chủ bot ở mọi Guild/DM được giữ nguyên.
- Giữ lọc DM theo Guild được phép và hủy các DM đang chờ từ Guild khác.
- Deployment: version `3db3be49-d299-449f-b866-f085638645ff`; deployment `466b807a-4938-4c37-9b76-eab55f489741`; traffic 100%.
- Xác minh đủ 16 bindings, gồm 7 Secret; SQLite Durable Object namespace `0dfe7b03a3824d6eb0bcee830927b57d` và migration `v1` được giữ nguyên.
- Chưa kiểm thử end-to-end bằng tài khoản Discord thật; cần chọn kênh và thử thành viên ở Guild được chọn, Guild khác và DM.

## 2026-11-30 — Discord bot v284: owner-selected Guild access

- Thêm cấu hình Guild được chủ bot chọn. Trong máy chủ mục tiêu, chủ bot mở /coc → Quản trị bot → **Chọn máy chủ này cho người dùng**.
- Người dùng thường chỉ được sử dụng /coc và các component/modal bên trong Guild đã chọn; mọi lệnh, nút, menu và biểu mẫu đều được kiểm tra tại Worker. DM hoặc Guild khác bị từ chối.
- Chủ bot được miễn giới hạn Guild và vẫn sử dụng bot ở mọi Guild/DM.
- Kênh thông báo chung chỉ chọn được trong Guild đã chọn. Khi chuyển sang Guild khác, kênh cũ được xóa để chủ bot chọn lại trong Guild mới.
- DM cá nhân chỉ được tạo cho đăng ký trong Guild đã chọn; DM còn chờ từ Guild khác bị hủy trước khi gửi.
- Deployment: version `28e2957e-97ef-4338-8c64-c6a9acc4fd79`; deployment `5b5c4473-afc0-4b22-ad1a-15d87857246e`; traffic 100%.
- Xác minh giữ nguyên 16 bindings, 7 secret bindings và SQLite Durable Object namespace `0dfe7b03a3824d6eb0bcee830927b57d`.
- Chưa kiểm thử end-to-end bằng thao tác người dùng trên Discord thật; cần chủ bot chọn Guild rồi thử tài khoản thường ở Guild được chọn và Guild khác.

## 2026-11-30 — Discord bot v283: sửa lỗi cập nhật Components V2

- Khắc phục lỗi Discord API 400 `MESSAGE_CANNOT_USE_LEGACY_FIELDS_WITH_COMPONENTS_V2` khi một nút trên tin nhắn Components V2 tạo phản hồi dạng embed/nội dung cũ.
- Khi cập nhật tin nhắn gốc đã có cờ Components V2, bot chuyển nội dung/embed cũ thành Text Display/Components V2, giữ các nút thao tác và giới hạn thành phần/ký tự trước khi gửi PATCH.
- Với tin nhắn không phải Components V2, giữ nguyên luồng phản hồi cũ; không ép mọi phản hồi sang giao diện V2.
- Xác minh phiên bản v283 có đủ 16 bindings; giữ nguyên 7 secret bindings trên Cloudflare, SQLite Durable Object `DiscordGateway`, namespace `0dfe7b03a3824d6eb0bcee830927b57d`, migration `v1` và Cron `*/1 * * * *`.
- Cloudflare Worker v283: `fbf81352-e42c-4a76-b36b-0fdd3811aaab`; deployment `c3288ab3-e71b-445f-b06b-886a7c84ca55`; traffic 100%.
- Đồng bộ bundle live v283 vào `worker/index.js` trên GitHub; không đưa Secret values hoặc dữ liệu Durable Object vào repository.
- Chưa kiểm thử end-to-end bằng Discord client thật sau triển khai; cần thử /coc, các nút danh sách/theo dõi và luồng quản trị trên Discord.

## 2026-11-30 — Discord bot v282: owner alerts independent from DM preferences

- v281 tách kênh thông báo của chủ bot thành một đích gửi độc lập: mỗi thay đổi chỉ tạo một thông báo đầy đủ cho kênh này; bộ lọc từng loại thông báo của người đăng ký chỉ tác động đến DM riêng của người đó.
- Loại bỏ cách gửi bản sao kênh theo từng DM, tránh thông báo trùng và tránh bỏ sót thay đổi do người đăng ký tắt một nhóm DM.
- v282 chỉnh nội dung bảng `/coc` cho đúng vai trò tracking-only và đổi nhãn kênh chủ bot thành kênh thông báo thay đổi.
- Worker version 282: `66f5dae8-500c-44bc-8db2-17e4bf211346`; deployment `4e9bfb0f-daef-471f-bea5-e0c8f9dd2a02`; traffic 100%.
- Xác minh đủ 16 bindings; giữ nguyên Durable Object SQLite class `DiscordGateway` và namespace `0dfe7b03a3824d6eb0bcee830927b57d`.
- Đồng bộ bundle live v282 vào `worker/index.js` (GitHub commit `d159cfcc04f38390028f914d02013b477b1a8a5b`).
- Chưa xác nhận end-to-end bằng tài khoản Discord thật: gửi DM/kênh chủ, áp dụng bộ lọc và các tương tác thêm/xóa/theo dõi/lịch sử vẫn cần kiểm thử thực tế.

## 2026-11-30 — Discord /coc v278: tracking-only controls

- Rút gọn bảng điều khiển Discord: chỉ giữ tiêu đề ngắn và các thao tác cần thiết.
- Bỏ toàn bộ nút và form tra cứu khỏi bot Discord. Tra cứu Player/Clan thực hiện trong web app.
- Bot Discord chỉ giữ theo dõi Player/Clan, danh sách đang theo dõi, cài đặt DM và thông báo thay đổi.
- Deploy Worker version 278: `0f5d77d8-fe6d-49ee-af6f-a13b302f79b4`; deployment `895ee46d-697e-4c87-b721-03d6a063de9d`; traffic 100%.
- Giữ nguyên 16 bindings và SQLite Durable Object namespace `BOT_GATEWAY`: `0dfe7b03a3824d6eb0bcee830927b57d`.
- Web dashboard Worker version 5: `26d26ce7-4099-4ee5-af6e-3031430defd3`; deployment `a5f4162b-df2e-481a-878c-4705dcb5e835`; traffic 100%.
- Trên điện thoại, web app chừa 150 px phía trên để tránh vùng nút hệ thống che header; header và navigation sticky được đẩy xuống tương ứng.
- Chưa kiểm thử trực quan trên điện thoại và chưa kiểm thử end-to-end các thao tác Discord.

## 2026-11-30 — Web dashboard v2: API credential, tracking and history

- Mở rộng web app riêng tại https://bot-coc-lio-dashboard.coc-lio-bot.workers.dev/.
- Bổ sung cấu hình COC API token cho từng mã truy cập; token được mã hóa AES-GCM trong D1 và có nút kiểm tra API. Không sao chép hoặc đọc Secret `COC_API_TOKEN` của Worker bot gốc.
- Thêm API tra cứu Player, Battle Log, League history, Clan, thành viên, War, War Log, Raid, ranking các loại, League, mùa giải và Gold Pass.
- Thay danh sách tag lưu cục bộ bằng hệ thống Theo dõi Player/Clan trên D1 riêng: snapshot ban đầu, poll định kỳ, so sánh thay đổi, lịch sử sự kiện 90 ngày và thông báo Discord webhook.
- Bổ sung hàng đợi thông báo theo dõi có retry; trạng thái gửi được lưu trong D1.
- Sửa việc phân biệt nhiều dòng nâng cấp cùng ID/cấp bằng chỉ số dòng trong JSON; timer cũ vắng mặt trong JSON mới được đánh dấu superseded.
- Giữ nguyên D1, binding `DB`, Secret `ENCRYPTION_KEY` và Cron `*/1 * * * *`.
- Worker version `54d67c5b-b285-442d-b361-badbc99fb17f`, Deployment `9a6a263d-95aa-4bb1-aca3-0b0ddde82a48`, 100% traffic tại thời điểm xác minh.
- Chưa hoàn tất kiểm thử end-to-end: chủ dự án còn phải nhập COC API token và Discord webhook, kiểm tra API, gửi webhook thử, nhập JSON thật và xác nhận một sự kiện theo dõi gửi được. Web app chưa tích hợp Discord OAuth/Guild permissions và chưa thay URL Mapping của Activity cũ.
- Worker bot gốc `bot-coc-lio`, slash command `/coc` và Durable Object `BOT_GATEWAY` không bị thay đổi.

## 2026-11-30 — Web dashboard v1

- Tạo giao diện responsive, nhập JSON cục bộ, timer nâng cấp D1 và thông báo Discord qua webhook.
- Tạo Worker và D1 riêng; không dùng chung Durable Object của bot gốc.

## 2026-11-29 — Cloudflare Worker v256

- Sao lưu mã bundle đang chạy trên Cloudflare vào `worker/index.js`.
- Đổi màu Embed thông báo khung làng và bang hội sang Lime `#00FF00`.
- Deployment `663a9d45-d7a3-41ab-91f0-1d92c56ff7fb` đang nhận 100% traffic tại thời điểm sao lưu.

## 2026-11-29 — Cloudflare Worker v255

- Gỡ 4 nhóm helper hồ sơ Chester không được sử dụng.
- Gỡ 3 phương thức lưu/xóa xác minh Wizard không có call-site.
- Bổ sung cleanup một lần, chỉ nhắm các key cũ có prefix `wizard:verified:` và `wizard:user:`.
- Nâng marker đồng bộ slash command để đăng ký lại danh sách lệnh chỉ còn `/coc`.
- Giữ lại các luồng hồ sơ người chơi, clan, tra cứu, theo dõi và thông báo gốc của `/coc`.

## Ghi chú

- Chỉ ghi nhận chức năng đã được triển khai trong mã và trạng thái deployment đã xác minh. Không coi nút bấm hoặc deployment thành công là kiểm thử end-to-end.

## 2026-12-01 — API tracking prototype completion pass

- Added a durable daily owner-channel digest using Asia/Ho_Chi_Minh day boundaries.
- Included Player/Clan event totals, schema/ranking changes and aggregate Clash API requests, successes, errors, 429 responses, timeouts and retries.
- Persisted daily report parts before dispatch; retries reuse the same part nonce and restart resumes from the stored cursor.
- Marked CWL group snapshots complete only when the response includes the expected rounds and clan arrays.
- Removed duplicate schema capture of War Log and Capital Raid page responses.
- Added daily report aggregation/retry integration tests; CI verified 61/61 tests, Worker syntax, local Wrangler dry-run and repository secret scan.
- **Not a production release:** API/Discord live E2E and v298 SQLite compatibility gates remain open; production Worker remains v298.

## 2026-12-01 — Per-endpoint Clash API observability

- Added normalized endpoint-template counters to daily Clash API metrics; Player/Clan/War Tags are removed from endpoint labels.
- Aggregated request/success/client-error/server-error/429/timeout/retry/cache-hit counts, latency and HTTP status-code distribution per route.
- Daily owner digest now lists up to five routes with requests, errors, rate limits, average latency and HTTP status breakdown.
- Added tests for tag redaction, route aggregation, exact HTTP status buckets and error-rate formatting.
- CI verified **62/62 tests**, Worker syntax check, Wrangler local dry-run and repository history secret scanning.
- Live API route coverage, Discord E2E, v298 SQLite compatibility/failure-injection and load/resource measurements remain release gates; production stays v298.
