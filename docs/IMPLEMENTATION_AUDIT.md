# KIỂM KÊ KỸ THUẬT BOT-COC-LIO
**Ngày kiểm kê:** 2026-11-30  
**Mốc mã nguồn:** GitHub worker/index.js, blob d7586eec7d4bf495fa8fed31858473748dd92efb (bundle v283 đã đồng bộ theo hồ sơ dự án).

## 1. Phạm vi và giới hạn kiểm kê
- Đã đọc cấu trúc repository HUY-HOA/BOT-COC-LIO, nhánh main.
- Root hiện có README.md, CHANGELOG.md, TODO.md, worker/index.js và thư mục webapp/.
- Không thấy package.json, wrangler.toml, tests/, .github/workflows/ hoặc các file mã nguồn src/*.js độc lập trong cây repository hiện tại.
- worker/index.js là bundle ~1.085.329 ký tự / 17.314 dòng. Bundle giữ các comment ranh giới module như src/tracked_players_helpers.js, src/tracked_clans_helpers.js, src/player_tracking_notifications.js, src/owner_tracking_helpers.js, src/tracking_delivery_helpers.js, src/owner_dashboard_helpers.js, src/diagnostics_helpers.js và nhiều module khác.
- Các comment ranh giới giúp phân tích cấu trúc, nhưng không thay thế hoàn toàn mã nguồn gốc có import/export. Cần dựng lại module có kiểm soát và xác minh bằng build/test.
- Không thực hiện kiểm thử bằng tài khoản Discord thật trong lần kiểm kê này.

## 2. Thành phần đã xác định trong bundle
### Discord và giao diện
- Slash command đăng ký chính trong mảng COMMANDS là /coc.
- Dashboard đang có: theo dõi Player, theo dõi Clan, danh sách Player, danh sách Clan, thông báo DM, làm mới.
- Nút Quản trị bot được thêm khi tài khoản tương tác qua bước xác minh chủ ứng dụng.
- Có nút mở COC-LIO App khi cấu hình Discord Activity được bật; đây là thành phần giao diện phụ cần đối chiếu với đặc tả cuối cùng trước khi loại bỏ.
- Handler vẫn còn một số nhánh/helper tra cứu cũ, nhưng đường lệnh slash chính đã giới hạn vào /coc và các lệnh tracking cũ được allowlist; cần rà soát call-site/đường truy cập HTTP trước khi xóa mã chết.

### Theo dõi và đăng ký
- Player được lưu theo key dạng tracked_player:<guildId>:<tag>, kèm index tracked_player_tags:<guildId>.
- Clan được lưu trong key tracked_clans, phân theo Guild ID và Clan Tag.
- Mỗi record có subscribers; mỗi subscriber gắn user ID, channel ID, locale, ngày đăng ký và preferences.
- Danh sách từng người được lọc theo Discord User ID; xóa đăng ký cần chỉ xóa subscriber tương ứng, không xóa record khi còn subscriber khác.
- Giới hạn hiện đọc được từ bundle: tối đa 100 Player và 50 Clan trên mỗi Discord server.

### Snapshot và lịch sử
- Player và Clan có hàm chuẩn hóa snapshot, merge snapshot và diff thay đổi.
- Mỗi lịch sử giữ tối đa 50 sự kiện trên mỗi Tag và giới hạn thời gian 90 ngày.
- Player có thêm Battle Log và League History; Clan có thêm War, War Log, Capital Raid và CWL khi các endpoint được gọi thành công.
- Lỗi API không được phép thay thế snapshot hợp lệ bằng phản hồi lỗi; phải tiếp tục kiểm tra theo từng loại endpoint, đặc biệt trường hợp dữ liệu phụ thất bại nhưng hồ sơ chính thành công.

### DM và owner channel
- Có đúng 10 preference keys: war, capital, heroes, magic, army, resources, trophies, village, achievements, clan.
- Preference chưa có dữ liệu mặc định là bật.
- Cấu hình là theo từng subscriber; thao tác all đặt tất cả nhóm trong record subscriber đó.
- Kênh owner được lưu riêng tại owner_notification_channel_id.
- Hàng đợi sự kiện dùng prefix change_alert_outbox:; event ID được tạo bằng SHA-256 rút gọn 24 ký tự hex.
- Lịch sử sự kiện lưu trạng thái gửi; delivery worker có lease, retry và trạng thái delivered/partial/failed/cancelled. Cần viết kiểm thử để xác nhận các trường hợp chạy lại/worker restart không tạo tin trùng và owner alert không bị DM filters chi phối.

### Poll và lịch chạy
- Player poll batch tối đa 12 Tag duy nhất mỗi batch.
- Clan poll batch tối đa 6 Tag duy nhất mỗi batch.
- Durable Object alarm phối hợp Player, Clan và notification outbox; khoảng hẹn alarm kế tiếp tối thiểu xấp xỉ 15 giây.
- Scheduled Worker chạy theo Cron cấu hình ngoài bundle; README/TODO ghi */1 * * * *.
- Các endpoint phụ có chu kỳ riêng (ví dụ Battle Log, League History, War Log, Raid, CWL) và phải được kiểm thử riêng.

### Durable Object và dữ liệu
- Class DiscordGateway kế thừa DurableObject.
- Bundle dùng ctx.storage.get/put/delete/list cùng alarm; không thấy câu lệnh CREATE TABLE hoặc ALTER TABLE trong bundle đã kiểm tra.
- SQLite là backend của Durable Object storage. Dữ liệu vận hành được tổ chức bằng storage keys; không được tự tạo schema SQL mới hoặc reset namespace trong quá trình chia module.
- Các key hiện thấy gồm: status, session, guilds, commands_registration, scheduled_tasks, coc_api_check, tracked_player:, tracked_player_tags:, tracked_clans, tracked_player_history:, tracked_clan_history:, owner_notification_channel_id, change_alert_outbox:, metrics và cleanup cursors.

## 3. Chênh lệch và việc cần xác minh
1. Mã nguồn: repo chỉ có bundle của bot, chưa có source modules riêng; chưa có build/test automation.
2. Giao diện: nút COC-LIO App xuất hiện có điều kiện ngoài danh sách menu chính trong đặc tả; giữ nguyên cho đến khi xác nhận nó không còn cần thiết hoặc xác minh có thể bỏ an toàn.
3. Mã cũ: còn helper/nhánh tra cứu và component custom ID lịch sử. Chỉ xóa sau khi kiểm tra tất cả HTTP routes, Activity routes, component handlers và command registration.
4. Owner alert: logic độc lập DM đã được ghi nhận ở v281/v282; cần test thực tế một event có nhiều subscriber và nhiều preference khác nhau.
5. Retry/idempotency: cần test outbox khi worker restart, Discord timeout sau khi đã nhận tin, delivery lease hết hạn và subscriber bỏ theo dõi khi event đang pending.
6. Quyền: cần test chủ bot và tài khoản thường trên Discord thật; không thể kết luận từ việc nút admin bị ẩn.
7. API: cần kiểm thử 401/403/404/429/5xx/timeout, nhất là cách snapshot và các endpoint phụ được merge khi request thất bại.
8. Tài nguyên: phần Cloudflare Analytics phụ thuộc token và cấu hình limit; UI phải phân biệt unavailable/no_data với 0%.
9. Nghiệm thu: TODO hiện ghi rõ các bài test Discord client thật chưa được thực hiện.

## 4. Bảo toàn khi refactor
- Giữ Worker bot-coc-lio, binding BOT_GATEWAY, class DiscordGateway, namespace SQLite hiện tại và tất cả key prefixes.
- Không thay migration/storage schema nếu không có kiểm kê và bài test tương thích.
- Giữ nguyên các Secret bindings trên Cloudflare; không đọc/ghi giá trị Secret vào GitHub.
- Không thay Cron, routes, Discord command registry hay giao diện đang hoạt động chỉ để phục vụ cấu trúc mã.
- Không chỉnh sửa webapp/.
- Tất cả thay đổi bắt đầu trên nhánh work/complete-bot-spec; chỉ hợp nhất về main sau khi test/build và nghiệm thu đạt.

## 5. Trạng thái kiểm tra
| Hạng mục | Trạng thái |
|---|---|
| Đọc repository và cây file | PASS |
| Đọc bundle worker v283 | PASS |
| Xác định command /coc | PASS |
| Xác định 10 DM preference keys | PASS |
| Xác định key/value storage và DO class | PASS |
| Xác định poll batches và history retention | PASS |
| Build từ source độc lập | BLOCKED — repo hiện chưa có source modules/package config |
| Unit/integration tests | NOT TESTED — chưa có test harness |
| Discord client end-to-end | NOT TESTED |
| Deploy mới | NOT STARTED |

## 6. Kết luận kỹ thuật
Không nên sửa trực tiếp bundle 1 MB như quy trình phát triển chính. Lộ trình an toàn là dựng source module có thể build lại, dùng bundle v283 làm baseline đối chiếu, bổ sung kiểm thử hợp đồng trước, sau đó viết test hành vi cho storage/subscriber/delivery và mới chuyển dần sang kiểm thử Discord thật. Chưa có bằng chứng đủ để kết luận mọi chức năng đang chạy ổn định end-to-end.

## 7. Bổ sung kiểm tra tự động ban đầu (2026-11-30)

- Đã thêm `package.json` với các lệnh `check:syntax`, `test` và `check`.
- Đã thêm `tests/contracts.test.mjs` để khóa các hợp đồng nguồn quan trọng: command `/coc`, class và binding Durable Object, 10 nhóm DM, storage keys, giới hạn tracking/history, thao tác bỏ theo dõi theo subscriber, owner channel/outbox, poll batch và Components V2.
- Đã thực hiện một lượt static source scan trực tiếp trên bundle v283 trong phiên làm việc: **25/25 điều kiện kiểm tra đạt**. Đây là kiểm tra cấu trúc mã nguồn bằng pattern, không phải unit test thực thi hàm hoặc kiểm thử hành vi runtime.
- Đã thêm workflow `.github/workflows/ci.yml` để chạy Node.js 22, `node --check worker/index.js` và `node --test tests/*.test.mjs` trên push/PR.
- GitHub Actions run đầu tiên: `46390537339` (branch `work/complete-bot-spec`) có trạng thái failure trước khi khởi chạy runner; job có `runner_id=0`, `steps=[]`, không có logs khả dụng (API log trả 404). Vì vậy **chưa thể xác nhận Node syntax check hay Node tests đã chạy**. Cần xử lý khả năng Actions runner/permission bị chặn hoặc chạy lại trong môi trường CI có runner.
- Các test trong repo đã được sửa pattern để khớp đúng bundle (esbuild biểu diễn class dưới dạng `var DiscordGateway = class extends DurableObject`); test không yêu cầu literal lỗi Discord API vốn không có trong bundle.
- Chưa có build từ source module, unit/integration runtime test, Discord client end-to-end test hoặc deployment mới.

## 8. Tệp và thay đổi đã tạo trên nhánh phát triển

Nhánh: `work/complete-bot-spec` (tách từ main v283; main không bị thay đổi).

- `docs/PROJECT_SPEC.md`: bản đặc tả tổng thể nhận từ yêu cầu dự án.
- `docs/IMPLEMENTATION_AUDIT.md`: kiểm kê kỹ thuật và trạng thái kiểm chứng.
- `package.json`: lệnh kiểm tra ban đầu; Node.js tối thiểu 22.
- `tests/contracts.test.mjs`: kiểm thử hợp đồng tĩnh cho bundle v283.
- `.github/workflows/ci.yml`: quy trình CI ban đầu; hiện bị BLOCKED trước runner, chưa có test result.

Đã thay đổi `worker/index.js` trên nhánh phát triển để import các module mới; không chỉnh sửa `webapp/`. Chưa thay đổi Worker production, bindings, secrets, Durable Object namespace hoặc dữ liệu đang chạy.

## 9. Refactor module thực tế trên nhánh phát triển (2026-11-30)

Đã chuyển ba nhóm logic ra khỏi bundle và nối lại bằng import trong `worker/index.js`:

1. `src/tracking/subscribers.js`
   - 10 DM preference keys.
   - Chuẩn hóa preference và subscriber.
   - Upsert subscriber.
   - Xóa subscriber theo user ID.
   - Giữ tương thích dữ liệu subscriber cũ chỉ có channel ID.

2. `src/notifications/tracking_filters.js`
   - Danh mục 10 nhóm thay đổi.
   - Phân loại thay đổi Player/Clan theo key hoặc nhãn.
   - Lọc sự kiện theo DM preferences của subscriber.

3. `src/security/control_security.js`
   - Xác minh shared secret bằng SHA-256.
   - Giữ giới hạn đầu vào 4096 ký tự.
   - Giữ constant-time byte comparison khi API hỗ trợ; fallback vẫn so sánh đủ 32 byte.

`worker/index.js` hiện import cả ba module. Các phần code helper tương ứng đã được bỏ khỏi bundle để tránh hai bản định nghĩa cạnh tranh. Đây mới là ba module được tách; phần lớn handler, Durable Object và polling vẫn còn trong bundle lớn.

### Kiểm thử cục bộ

- Node.js được dùng để kiểm thử trực tiếp ba module.
- Subscriber/DM preferences: 8 bài test đạt.
- Notification category/filtering: 6 bài test đạt.
- Shared-secret verification: 5 bài test đạt.
- Tổng: **19/19 test đạt**.
- Nội dung ba module dùng để chạy test đã được đối chiếu trùng Git blob SHA của repository.
- Static scan trên Worker bundle mới: **10/10 hợp đồng** đạt, gồm ba import, không còn helper inline trùng, /coc, Durable Object, storage keys, limits/history, owner notification, poll ceilings và Components V2 v283.
- Các test cục bộ là kiểm thử module. Chúng không thay thế việc chạy `npm run check` trên toàn repository hoặc kiểm thử Discord thật.

### CI vẫn chưa có runner

GitHub Actions tiếp tục thất bại rất nhanh sau khi được kích hoạt. Job gần nhất có `steps=null`, không có runner/log khả dụng; các lần lấy job logs trả 404. Vì vậy không được đánh dấu GitHub Actions test là PASS. Cần khôi phục runner hoặc xác nhận/cấu hình quyền Actions ở repository trước khi dùng CI làm cổng nghiệm thu.

## 10. Cloudflare runtime được đọc đối chiếu (read-only)

Đã đọc metadata Worker hiện tại, không đọc giá trị Secret:

- Compatibility date: `2026-11-24`.
- Compatibility flags: rỗng.
- Usage model: `standard`.
- Cron: `*/1 * * * *`.
- Binding `BOT_GATEWAY` vẫn dùng class `DiscordGateway` và namespace `0dfe7b03a3824d6eb0bcee830927b57d`.
- Tổng binding được đọc thấy: 16, trong đó có 7 binding loại `secret_text`; chỉ đọc tên/loại binding, không đọc giá trị.
- Đã đọc read-only namespace API: `BOT_GATEWAY` có class `DiscordGateway`, script `bot-coc-lio`, `use_sqlite: true`, namespace ID `0dfe7b03a3824d6eb0bcee830927b57d`. Worker v283 có migration tag `v1` và runtime export class `DiscordGateway`/SQLite. Đã thêm `wrangler.jsonc` trên nhánh phát triển để phản ánh binding, tag hiện tại, Cron, compatibility date, observability và bật `keep_vars`; chưa chạy Wrangler validate/dry-run vì npm install bị timeout và Actions runner không khởi chạy. Không triển khai từ config này cho đến khi build xác nhận migration reconciliation không tạo class/namespace mới.

## 11. Trạng thái sau đợt refactor đầu

| Hạng mục | Trạng thái |
|---|---|
| Đặc tả và kiểm kê | PASS |
| Tách subscriber/DM preferences module | PASS |
| Tách notification filters module | PASS |
| Tách shared-secret module | PASS |
| Tách delivery-target module | PASS |
| Kiểm thử hành vi bốn module cục bộ | PASS — 26/26 |
| Static scan Worker bundle mới | PASS — 12/12 |
| Node syntax check toàn Worker | NOT TESTED |
| GitHub Actions runner | BLOCKED |
| Refactor phần handler/Durable Object/polling còn lại | NOT DONE |
| Build module graph bằng Wrangler | NOT TESTED |
| Discord client end-to-end | NOT TESTED |
| Deploy v284+ | NOT STARTED |

**Kết luận:** Nhánh phát triển hiện có bước refactor module thật đầu tiên và test hành vi cục bộ. Không được xem bot đã hoàn tất hoặc đã triển khai. Production vẫn là v283 cho đến khi toàn bộ module graph được build, kiểm thử, xác minh deployment bindings và nghiệm thu trên Discord thật.



## 12. Wrangler build/deploy configuration (2026-11-30)

- Added root `wrangler.jsonc` with:
  - Worker `bot-coc-lio`, entrypoint `./worker/index.js`.
  - Account ID matching current Cloudflare account.
  - Compatibility date `2026-11-24` and usage model `standard`.
  - `workers_dev: true`, `preview_urls: true`.
  - `keep_vars: true`; no `vars` values or secret values included.
  - Exact observed observability values: enabled, sampling 0.25 for logs, trace sampling 0.05, query-string redaction enabled, logs/traces persisted.
  - Binding `BOT_GATEWAY` to class `DiscordGateway`.
  - Legacy migration entry `v1` with `new_sqlite_classes: ["DiscordGateway"]` to match the recorded current migration tag and SQLite namespace. This declaration must be checked with a Wrangler dry-run/reconciliation before any production deploy.
  - Cron `*/1 * * * *`.
- Current Cloudflare read-only API confirmed namespace ID `0dfe7b03a3824d6eb0bcee830927b57d`, class `DiscordGateway`, script `bot-coc-lio`, `use_sqlite: true`.
- Current Cloudflare script settings confirmed workers.dev subdomain and preview setting enabled; observability settings captured without changing them.
- `package.json` now pins Wrangler `4.169.1`, minimum Node `22.12.0`, and defines `build` (dry-run only), `verify`, and `deploy` scripts. The production deploy script is manual; CI does not deploy.
- CI workflow updated to use Node 22 and run npm install, tests, and Wrangler dry-run. Removed npm cache option because no lockfile exists yet.
- A local npm install attempt timed out due unavailable package retrieval; Wrangler dry-run and config schema validation remain **NOT TESTED**.
- GitHub Actions runs still fail before runner allocation (no steps and no logs). Do not report CI as passing.
- No Wrangler deploy, Cloudflare version upload, deployment, binding update, secret update, DO migration, or data change has been performed.

## 13. Current implementation status after build configuration work

| Hạng mục | Trạng thái |
|---|---|
| Đặc tả và kiểm kê | PASS |
| Bốn module lõi được tách và import | PASS |
| Unit tests hành vi bốn module | PASS — 26/26 |
| Static scan Worker sau refactor | PASS — 12/12 |
| Wrangler configuration authored | PASS — file added on dev branch |
| Wrangler config/schema validation | NOT TESTED |
| Wrangler dry-run build | BLOCKED — npm package install timed out; CI runner unavailable |
| Refactor remaining Worker monolith | NOT DONE |
| Full integration / interaction tests | NOT TESTED |
| Discord end-to-end | NOT TESTED |
| Production deployment | NOT STARTED |

Production remains v283. The dev branch has not been merged into main.


## 14. Tách riêng logic tạo đích gửi thông báo (2026-11-30)

Đã thêm `src/notifications/delivery_targets.js` và chuyển `normalizePeople` cùng `buildTrackingDeliveryTargets` ra khỏi bundle Worker.

- DM nhận `person.content`, tức nội dung đã được lọc theo preference của subscriber trước khi gọi delivery builder.
- Kênh chủ bot nhận `content` đầy đủ độc lập, không đi qua DM preference filter.
- Bộ kiểm tra URL icon hiện tại được giữ nguyên bằng cách truyền `safeTrackingIconUrl` vào hàm qua dependency injection.
- Giữ cách nhận diện subscriber cũ chỉ có channel ID; record legacy không tạo DM cá nhân vì không có user ID, nhưng không chặn owner-channel alert.
- Giữ giới hạn nội dung 1.950 ký tự và target IDs `dm:<userId>` / `owner-channel`.

### Lỗi phụ thuộc được phát hiện và sửa trước khi triển khai

Sau lần tách subscriber ban đầu, `normalizePeople` còn nằm trong Worker nhưng vẫn tham chiếu `USER_ID_PATTERN`, `CHANNEL_ID_PATTERN`, `safeText6` và `localeValue` vốn đã chuyển vào module. Các tên này không còn được định nghĩa trong Worker bundle. Điều này có thể làm luồng tạo hàng đợi thông báo phát sinh ReferenceError khi chạy; production chưa nhận thay đổi này.

Đã khắc phục bằng cách tách cả `normalizePeople` và `buildTrackingDeliveryTargets` vào module delivery, loại bỏ các tham chiếu cũ khỏi bundle. Bổ sung test static để ngăn helper cũ quay lại.

### Kiểm thử delivery

Đã chạy 7 bài test hành vi cục bộ bằng Node.js 22.16.0, tất cả PASS:
1. DM mỗi người có nội dung đã lọc riêng; owner nhận một bản đầy đủ.
2. Owner vẫn nhận khi không có subscriber DM.
3. Kênh owner sai/đã tắt không làm mất DM hợp lệ.
4. Subscriber trùng ID không tạo DM trùng hoặc owner target trùng.
5. Subscriber legacy chỉ có channel ID không tạo DM nhưng không chặn owner alert.
6. Nội dung DM/owner được giới hạn độ dài.
7. Icon sanitizer được gọi một lần và áp dụng cho mọi đích gửi.

Tổng bài test hành vi được chạy riêng trên bốn module lõi hiện là **26/26 PASS** (8 subscriber + 6 category/filter + 5 shared-secret + 7 delivery target). Đây là unit tests module, chưa phải toàn bộ `npm test` của repository vì GitHub Actions runner chưa chạy và bundle Worker chưa được kiểm tra cú pháp bằng Wrangler.

Static scan Worker mới SHA `b59442b22fbe16611d2d75aa9aea528d3ad7c5ff`: **12/12 PASS**:
- Bốn module import đúng.
- Không còn helper implementation trùng trong bundle.
- Delivery builder được truyền đúng icon sanitizer.
- Không còn tham chiếu tới các helper đã chuyển module.
- Slash command chỉ còn `/coc`.
- Durable Object/binding, storage prefixes, tracking caps, history retention, owner route, poll ceilings và Components V2 v283 fix vẫn hiện diện.

### Trạng thái cập nhật

- Worker bundle branch SHA hiện tại: `b59442b22fbe16611d2d75aa9aea528d3ad7c5ff`.
- Đã thêm `tests/delivery-targets.test.mjs`.
- `package.json` đã bổ sung syntax check cho module delivery.
- README đã được cập nhật danh sách module.
- Chưa chạy `npm run verify`, Wrangler dry-run, integration tests, Discord end-to-end hoặc deploy.
- Production vẫn là v283; mọi sửa lỗi mới chỉ nằm trên nhánh phát triển.


## 15. Tách chính sách retry và kết quả cuối của outbox (2026-11-30)

Đã thêm `src/notifications/delivery_policy.js` và nối Worker sử dụng ba hàm thuần:

- `buildTrackingDeliveryNonce(eventId, targetId)`: nonce SHA-256 rút gọn 24 ký tự hex, ổn định theo cặp sự kiện/đích gửi.
- `getDeliveryFailurePolicy(error, attempts, now)`: trích mã lỗi Discord, quyết định lỗi vĩnh viễn hay retry và tính thời điểm retry.
- `summarizeDeliveryTargets(targets)`: kết luận `delivered`, `partial`, `failed` hoặc `cancelled`.

Giữ nguyên chính sách trước khi tách: backoff từ 1 phút, tăng theo cấp số nhân và trần 15 phút; 429 retry được; lỗi 4xx khác 429 và các lỗi DM bị chặn/thiếu quyền là vĩnh viễn; tối đa 8 lần thử.

### Kiểm thử

Đã chạy bằng Node.js v22.16.0 trên nội dung module và test file khớp với blob GitHub:
- 11/11 bài test PASS.
- Bao gồm nonce ổn định/khác nhau theo target, backoff 500/503/520, 429, lỗi 4xx, DM 50007, missing access/permissions, ngưỡng 8 lần thử và 4 trạng thái kết quả.

Tổng test hành vi module đã chạy riêng: **37/37 PASS** (8 subscriber + 6 notification filter + 5 shared-secret + 7 delivery targets + 11 delivery policy). Chưa chạy toàn bộ `npm test` qua workflow/CI.

Static scan Worker sau lần tách policy: 10/10 PASS, trong đó xác nhận 5 module import, không còn implementation inline trùng, nonce/retry/terminal summary gọi đúng module, `/coc`, DO namespace bindings, storage keys, giới hạn tracking/history, owner-channel routing, poll ceilings và Components V2 v283 fix vẫn giữ.

Production vẫn v283; không upload hoặc deploy nhánh này.


### Bổ sung: event ID ổn định

Đã chuyển hàm tạo event ID từ method của Durable Object sang `buildChangeNotificationEventId` trong `delivery_policy.js`. Method cũ chỉ còn ủy quyền cho helper, nên payload JSON và SHA-256 rút gọn không đổi.

- Test cùng transition tạo cùng event ID.
- Test thay snapshot, poll timestamp hoặc loại đối tượng tạo event ID khác.
- Đã thêm contract test xác nhận Worker gọi helper chung.
- Production chưa đổi; event ID hiện dùng tiếp tục theo đúng công thức hiện hành.


## 16. Event identity, delivery policy and current gate status (2026-11-30)

- Đã thêm `buildChangeNotificationEventId` vào `src/notifications/delivery_policy.js` và chuyển phần hash event ID ra khỏi method Durable Object. Method `changeNotificationEventId` hiện ủy quyền cho helper, giữ nguyên JSON payload, SHA-256 và độ dài 24 ký tự hex.
- Bổ sung 2 test event identity: cùng transition phải có cùng ID; thay snapshot, poll timestamp hoặc kind phải tạo ID khác.
- Delivery policy suite hiện có **13/13 PASS** trên Node.js v22.16.0; tổng test hành vi module đã chạy riêng **39/39 PASS** (8 subscriber + 6 filter + 5 security + 7 delivery targets + 13 delivery policy).
- Static scan Worker mới SHA `49972523f004b7fe4e0ab68dd8b3bacf5608c9d1`: **11/11 PASS**; xác nhận 5 module import, không còn implementation duplicate, event ID/retry/nonce/terminal result delegations, `/coc`, DO/binding, storage prefixes, limits/history, owner/DM separation, polling caps và Components V2 v283 fix.

### Cổng build và CI

- GitHub Actions run mới nhất trước lần ghi tài liệu này: `46397705212`, conclusion `failure`; job `verify` không có `steps` (API trả `steps: null`) và lấy log job vẫn trả 404 ở những lần trước. CI chưa thực thi được `npm install`, `node --check`, test repo hoặc Wrangler dry-run.
- Không xác định nguyên nhân runner từ dữ liệu hiện có; không khẳng định lỗi code hay xác nhận Actions bị tắt. Hiện chưa có runner/job log để kết luận.
- `npm run check:syntax` đã bao gồm tất cả 6 file JavaScript (Worker + 5 source modules). `npm run verify` vẫn chạy check và Wrangler dry-run; chưa có kết quả chạy thực tế.
- Node local đã xác nhận module delivery policy syntax và 13 bài test đạt. Chưa xác nhận cú pháp toàn Worker bundle bằng Node và chưa build module graph với Wrangler.

### Trạng thái an toàn và production

- Worker source trên nhánh phát triển: `worker/index.js` blob SHA `49972523f004b7fe4e0ab68dd8b3bacf5608c9d1`.
- GitHub `main` vẫn ở commit v283 baseline `48d37cfdbe9ae71b053eb98c5d1ec6ff6f80b2df`; nhánh `work/complete-bot-spec` đi trước, không đi sau. Chưa hợp nhất.
- Chỉ các file bot source/tests/docs/config đã được thay đổi. Không có `webapp/` trong danh sách file thay đổi.
- Không chạy Wrangler deploy, không upload Worker version mới, không tạo/đổi Durable Object namespace, không áp dụng migration, không đổi bindings/secrets, không thay dữ liệu production.
- Production vẫn chạy Worker v283. Refactor hiện tại chưa đủ điều kiện nghiệm thu end-to-end.


## 17. Cloudflare upload validation v284 (2026-11-30)

Đã gửi 6 module ESM từ đúng nhánh phát triển lên Cloudflare bằng endpoint Upload Version (không gọi Create Deployment):
- Main module: `worker/index.js`.
- 5 source modules: subscriber, notification filters, delivery targets, delivery policy/event identity, control security.
- Cloudflare chấp nhận upload: `success: true`, errors rỗng.
- Version ID: `80a7196b-71a5-4d51-9484-b7546bdc5fa8`.
- Version number: `284`.
- Version metadata ghi compatibility date `2026-11-24`, export `DiscordGateway` với `storage: sqlite`, migration tag `v1`.
- 16 bindings hiện có được bảo toàn theo metadata upload: 7 secret_text, 8 plain_text và BOT_GATEWAY. Giá trị Secret không được đọc hoặc ghi ra repo.
- Binding `BOT_GATEWAY` tiếp tục trỏ namespace `0dfe7b03a3824d6eb0bcee830927b57d`.

### Xác minh không thay đổi production
- Deployment đang hoạt động vẫn là `c3288ab3-e71b-445f-b06b-886a7c84ca55`.
- Deployment vẫn gắn version v283 `fbf81352-e42c-4a76-b36b-0fdd3811aaab` ở tỷ lệ 100%.
- Deployment list không có deployment mới cho v284. Chỉ có version upload; không gọi endpoint tạo deployment.
- Durable Object namespace vẫn class `DiscordGateway`, script `bot-coc-lio`, SQLite true, cùng namespace ID cũ.
- Version v284 trả `has_preview: false`; chưa có URL preview để kiểm thử request trực tiếp với v284.

### Ý nghĩa và giới hạn
- PASS: Cloudflare tiếp nhận module graph, resolve các module đã khai báo và lưu version 284 với metadata/runtime export đúng.
- NOT TESTED: chạy fetch/interaction thực tế trên v284; end-to-end Discord; các tác vụ Cron/Alarm; request với dữ liệu thật.
- NOT DONE: triển khai v284. Production vẫn chạy v283.


## 18. Tách xác minh chữ ký Discord interaction (2026-11-30)

Đã thêm `src/security/discord_interaction.js`, chuyển `verifyDiscordInteractionRequest` cùng các pattern kiểm tra ra khỏi Worker bundle; call site trước khi parse payload vẫn giữ nguyên.

- Kiểm tra public key Ed25519 64 ký tự hex, signature 128 ký tự hex, timestamp dạng số.
- Kiểm tra độ lệch thời gian mặc định 5 phút.
- Ký nội dung `timestamp + body` và xác minh bằng WebCrypto Ed25519.
- Không thay đổi thứ tự xử lý: xác minh chữ ký thành công mới parse JSON interaction.

### Kiểm thử Ed25519

Đã chạy 8/8 bài test trên Node.js v22.16.0, dùng khóa Ed25519 sinh ngẫu nhiên trong WebCrypto:
1. Chữ ký hợp lệ được chấp nhận.
2. Body bị sửa bị từ chối.
3. Signature bị sửa bị từ chối.
4. Timestamp quá hạn mặc định bị từ chối.
5. Request đúng trên ranh giới skew cấu hình được chấp nhận.
6. Public key/signature/timestamp không đúng định dạng bị từ chối.
7. Thiếu header hoặc body không phải Uint8Array bị từ chối.
8. Clock parameter âm/không hữu hạn bị từ chối.

Tổng kiểm thử hành vi module đã chạy riêng hiện là **47/47 PASS** (8 subscriber + 6 filter + 5 shared-secret + 7 delivery-target + 13 delivery-policy/event-ID + 8 Discord Ed25519). Đây chưa phải test toàn bộ repository hay E2E Discord.

Static scan Worker hiện SHA `d6433fd74da43ad4e55f91e9d15a7821701ff8e5`: **11/11 PASS**, bao gồm xác minh Ed25519 đã import đúng, inline verifier đã bỏ, call site bảo vệ request còn nguyên, 6 module imports, `/coc`, DO/storage, outbox, limits/history, owner/DM, poll limits và Components V2 v283 fix.

Production vẫn v283; chưa upload version 285, chưa tạo deployment.


## 17. Hoàn thiện module graph bảo mật Discord Interaction (2026-11-30)

Rà soát module graph phát hiện `worker/index.js` còn import `src/security/discord_interaction.js`; file này được bổ sung vào manifest build/test.

- Module đã tồn tại trên nhánh; kiểm tra nội dung xác minh Ed25519 dùng `X-Signature-Ed25519`, `X-Signature-Timestamp`, body byte nguyên gốc và giới hạn lệch thời gian mặc định 5 phút.
- Đã thêm `tests/discord-interaction-security.test.mjs` gồm 8 test: chữ ký hợp lệ, body bị sửa, chữ ký giả, timestamp quá hạn, timestamp ở biên, key/signature/timestamp sai định dạng, thiếu header/body sai kiểu và tham số đồng hồ không hợp lệ.
- Đã thêm module vào `package.json` syntax-check và thêm contract test để bảo vệ import.
- Manifest module hiện gồm 7 file (Worker entrypoint + 6 source modules). Rà soát toàn bộ import path: **8/8 import được phân giải**, không còn module nội bộ bị thiếu; import platform duy nhất là `cloudflare:workers`.
- Test Ed25519 đã chạy thành công trong GitHub Actions run `46399874259`: 8/8 case PASS, cùng toàn bộ suite 62/62.


## 19. Cloudflare module validation v287 (2026-11-30)

Đã upload module graph mới nhất từ nhánh `work/complete-bot-spec` lên Cloudflare qua API Upload Version, không gọi Create Deployment:

- Version: `287`.
- Version ID: `b48aa688-89a1-49fe-b988-d277ffc7256b`.
- Commit annotation: `79d0ac38fd309c7fd6bff19b218b9ccc1fc5609d`.
- 7 file ESM: `worker/index.js` và 6 module source.
- API kết quả: `success: true`, `errors: []`.
- `has_preview: false`.
- Runtime compatibility date: `2026-11-24`.
- Export `DiscordGateway`: `{ type: durable-object, storage: sqlite }`.
- Migration tag ghi nhận: `v1`.
- 16 bindings được giữ: các `plain_text`, `secret_text` và `BOT_GATEWAY` trỏ namespace cũ.

### Xác minh traffic production sau v287 upload
- Deployment hiện tại vẫn là `c3288ab3-e71b-445f-b06b-886a7c84ca55`.
- Deployment đó vẫn nhận version v283 `fbf81352-e42c-4a76-b36b-0fdd3811aaab` ở tỷ lệ 100%.
- Deployment list không chứa version v287; upload chỉ tạo version, không tạo deployment.
- Namespace hiện tại vẫn `0dfe7b03a3824d6eb0bcee830927b57d`, class `DiscordGateway`, script `bot-coc-lio`, `use_sqlite: true`.
- Không có Secret value nào được đọc/ghi ra GitHub; chỉ dùng cơ chế giữ binding theo type.

### Kết luận kiểm chứng
- PASS: Cloudflare chấp nhận module graph 7 file và metadata runtime/DO/bindings.
- PASS: v283 vẫn phục vụ 100% production traffic.
- NOT TESTED: thực thi HTTP/Discord interaction trực tiếp trên v287 vì metadata không cung cấp preview.
- NOT DONE: deploy v287; không áp dụng migration; không thay đổi dữ liệu.


## 20. CI chính thức thành công, loại cảnh báo cấu hình và cập nhật Actions (2026-11-30)

GitHub Actions run `46399874259` trên commit `1516606129971331cf0168a8ebac3bc7a9a8e807` đã hoàn tất `success`:
- Checkout/Setup Node và cài dependency: PASS.
- Node syntax check Worker entrypoint + 6 source modules: PASS.
- `node --test tests/*.test.mjs`: **62 tests, 62 pass, 0 fail**.
- `wrangler deploy --dry-run` với Wrangler `4.169.1`: PASS; tổng upload 1097.75 KiB / gzip 235.80 KiB; chỉ có binding `BOT_GATEWAY (DiscordGateway)`; dry-run dừng trước deploy.
- Suite có đủ 8 test chữ ký Discord Ed25519: chữ ký hợp lệ, body/signature bị sửa, timestamp quá hạn/ở biên, key/header/body sai và tham số clock sai.

### Sửa warning và cập nhật GitHub Actions
- Đã bỏ `usage_model` khỏi cấp cao nhất của `wrangler.jsonc` vì Wrangler 4.169.1 báo field không hợp lệ; runtime live vẫn báo usage model `standard`.
- Run sau thay đổi config tiếp tục đạt **62/62 test** và Wrangler dry-run PASS, không còn warning `usage_model`.
- Đã cập nhật `actions/checkout` từ `v4` lên `v7.0.1`, `actions/setup-node` từ `v4` lên `v7.1.0` để dùng release chạy Node 24, loại cảnh báo deprecated Node 20.
- Tạm workflow chẩn đoán runner đã được chạy thành công và sau đó xóa khỏi repo. `.github/workflows/runner-diagnostic.yml` không còn trong nhánh.
- CI workflow chỉ cài dependency, kiểm tra cú pháp, chạy tests và dry-run build; không có bước deploy.

### Các version Cloudflare đang tồn tại
- Version `286` ID `8b3742e5-67fe-4edb-ad35-e0db30083d0c`: upload module graph trước đó, không deploy.
- Version `287` ID `b48aa688-89a1-49fe-b988-d277ffc7256b`: upload module graph 7 file đã ghi tại mục 19, không deploy.
- Latest deployment vẫn `c3288ab3-e71b-445f-b06b-886a7c84ca55`, trỏ version v283 `fbf81352-e42c-4a76-b36b-0fdd3811aaab` ở 100% traffic.
- GitHub `main` vẫn ở baseline v283; nhánh `work/complete-bot-spec` chưa merge. Không đổi Worker production, không đổi DO namespace/migration/secrets/dữ liệu.

### Cổng còn mở
- Wrangler dry-run chứng minh parse/module bundling/package và config ở local CI; chưa phải runtime E2E.
- Chưa kiểm thử Discord thật trên bot account, DM thực tế, owner channel thực tế, lỗi/retry ở mạng Discord hoặc Cron/Alarm chạy theo thời gian.
- Version 286/287 chưa có preview URL (`has_preview: false`), vì vậy chưa chạy smoke test HTTP trên version chưa deploy.
- Không deploy v284+ và không promote version 286/287.


## 20. Tách Discord Components V2 layout (2026-11-30)

Đã chuyển `src/coc_component_layout.js` trong bundle sang `src/ui/components_v2.js` và nối Worker bằng import. Các hàm được xuất gồm component constants/flags, `getCocDeferredEditFlags`, recursive counts, Text Display, icon section, embed conversion, container, pagination và payload builder.

### Giữ nguyên các dependency và quy tắc
- `squareImageUrl` không bị sao chép hoặc thay thế; được inject vào `buildCocIconSection`/`buildCocV2EmbedComponents` từ các call site Worker.
- Tất cả embed conversion call site truyền đúng sanitizer; nơi trước đây dùng `flatMap(buildCocV2EmbedComponents)` đã đổi thành callback rõ ràng để tránh đối số index bị nhầm thành sanitizer.
- Giữ Components V2 flag, ephemeral flag, tối đa 40 components, tối đa 4.000 Text Display ký tự, quy tắc child/top-level types và overflow pagination.
- `completeDeferredInteraction` vẫn nhận cùng cờ V2, convert legacy content/embeds sang components và giữ các action rows hiện tại.

Static scan module sau khi tách: **9/9 PASS** gồm import mới, bỏ inline module cũ, các exports cần thiết, sanitizer truyền qua đủ call sites, tracking icon call, dashboard/deferred use, giới hạn 40/4000 và không còn implementation duplicate.

Đã thêm `tests/components-v2.test.mjs` với 12 bài test cho constants, flag handling, text limits, recursive counting, container filtering, sanitizer injection, embed conversion/chunking, pagination/overflow, flags/allowed_mentions và lỗi payload. Test file đã được thực thi thành công trong GitHub Actions; 12 test Components V2 nằm trong bộ 75 Node tests PASS được ghi tại mục 22.

Production vẫn v283; Components V2 module chưa được upload/deploy từ nhánh này.


## 21. Cloudflare module validation v288 (2026-11-30)

Đã upload module graph sau khi tách Components V2 layout bằng endpoint Upload Version; không gọi Create Deployment:

- Version number `288`, ID `c7cc04d4-9672-4fab-9174-ab0d1c131c15`.
- Source commit `3aea8bba54cbfe1353517f29f67d7e201f9f05e0`.
- 8 file ESM: Worker + 7 source modules (thêm `src/ui/components_v2.js`).
- Upload API trả `success: true`, errors rỗng.
- `has_preview: false`, nên chưa có request preview để chạy kiểm thử trực tiếp.
- Compatibility date `2026-11-24`, Durable Object export `DiscordGateway` storage SQLite, migration tag `v1`.
- 16 bindings được giữ, trong đó `BOT_GATEWAY` tiếp tục gắn namespace `0dfe7b03a3824d6eb0bcee830927b57d`.

### Xác minh production sau upload
- Deployment vẫn `c3288ab3-e71b-445f-b06b-886a7c84ca55`, version v283 `fbf81352-e42c-4a76-b36b-0fdd3811aaab` ở 100%.
- Version v288 không xuất hiện trong deployment list.
- Namespace vẫn class `DiscordGateway`, script `bot-coc-lio`, `use_sqlite: true`, namespace ID cũ.
- Không có binding/secret/migration/data change trên production.

### Kiểm thử Components V2
- Static scan Worker sau tách module: **9/9 PASS**.
- Đã kiểm thử trực tiếp file module có Git blob SHA `fe8e39fb7de4bdbb1da7ea88e5f86c417728d912` bằng Node.js v22.16.0: **13/13 tình huống PASS**; kiểm tra cú pháp `node --check` cũng PASS.
- File `tests/components-v2.test.mjs` có 12 test definitions và đã được thực thi trong GitHub Actions; 75 Node tests của repository đều PASS. Kết quả CI đầy đủ được ghi tại mục 22.
- Cloudflare upload thành công chứng minh module graph/metadata được chấp nhận, không chứng minh hành vi Components V2 trên Discord client.
- Chưa triển khai v288.

### Bằng chứng kiểm thử trực tiếp Components V2

- Source file được tải từ GitHub nhánh `work/complete-bot-spec`, lưu tạm và Git blob SHA đối chiếu trùng `fe8e39fb7de4bdbb1da7ea88e5f86c417728d912`.
- `node --check /tmp/components_v2.mjs`: PASS.
- Node.js `v22.16.0`: 13/13 tình huống PASS.
- Các tình huống gồm: constants, deferred flags, Text Display, đếm component lồng nhau/accessory, lọc child types trong Container, injected image sanitizer, fallback text, embed fields/footer, chunking, pagination, overflow, flags/allowed_mentions và từ chối payload sai/oversized.
- Đây là kiểm thử module thật bằng harness trực tiếp; không phải xác nhận toàn bộ `npm test`, Worker runtime hay Discord end-to-end.


## 22. Durable Object + Discord REST delivery integration (2026-11-30)

Đã bổ sung kiểm thử Workers runtime sử dụng `@cloudflare/vitest-plugin`, Vitest và MSW Cloudflare network mocks. Test chạy trên Durable Object local do harness cấp; không kết nối production namespace hoặc gửi request ra Discord thật.

### Kiểm thử Durable Object outbox + polling — 9/9 PASS
- Queue cùng một snapshot transition hai lần chỉ tạo một event/outbox record.
- Owner channel nhận full event; DM target giữ nội dung đã lọc theo từng subscriber.
- Owner channel bị tắt không làm mất DM hợp lệ.
- Không có subscriber DM và owner destination thì history ghi `cancelled`, không tạo outbox.
- Outbox/history tồn tại sau khi Durable Object bị evict và khởi tạo lại.
- Hai luồng queue cùng lúc với cùng snapshot transition chỉ tạo một outbox/history event.
- Alarm rỗng chạy qua `runDurableObjectAlarm`, ghi `tracking_alarm_status` và đặt next alarm.
- Player poller gọi CoC API giả lập, phát hiện `expLevel` 100 → 101, cập nhật snapshot và queue notification.
- Clan poller gọi profile/current-war API giả lập, phát hiện `clanLevel` 1 → 2, cập nhật snapshot và queue notification.

### Kiểm thử Discord REST delivery giả lập — 7/7 PASS
- Success path: tạo DM channel cho từng user, gửi 2 DM cá nhân và 1 owner-channel full event; outbox kết thúc và history `delivered`.
- Discord 503: target DM bị lỗi giữ trạng thái pending với backoff 60 giây; các target khác vẫn được gửi.
- Discord 429: phản hồi retry_after 5 giây vượt ngưỡng retry nội bộ 2.5 giây nên target được lưu pending với backoff.
- Discord 403/missing permissions: DM đó thành failed vĩnh viễn; target còn lại và owner channel gửi thành công; history kết thúc `partial`.
- Retry sau 503: ép cả `item.nextAttemptAt` và `target.nextAttemptAt` đến hạn, gửi lại target và xác nhận cùng nonce SHA-256 24 ký tự được dùng lại với `enforce_nonce: true`; history cuối `delivered`.
- Mô phỏng Discord nhận message nhưng response bị mất: retry dùng lại cùng nonce + `enforce_nonce: true`, mock Discord trả lại message cũ và chỉ có một message được tạo.
- Sau khi queue, tắt cả 10 nhóm DM của một subscriber: DM người đó bị hủy, nhưng owner vẫn nhận full event và subscriber còn bật vẫn nhận DM.

### CI hoàn chỉnh
GitHub Actions run **`46404608323`**, commit **`8f22740c802a6d9455c43c5edb92c0dbbdb10555`**, job **`141799564250`** hoàn tất `success`:
- Node syntax check cho Worker entrypoint và 7 source modules: PASS.
- `node --test tests/*.test.mjs`: **75 tests, 75 pass, 0 fail**.
- Workers Vitest: **2 test files, 16 tests, 16 pass** (9 outbox/polling/alarm + 7 delivery).
- Wrangler `4.169.1` dry-run: PASS, `1097.34 KiB` tổng upload / `235.74 KiB` gzip; dry-run thoát trước bước deploy.
- Tổng số test tự động trong lượt CI này: **91/91 PASS**.
- Các response 503/429/403 trong log là lỗi giả lập có chủ đích của test, không phải lỗi test hay lỗi production.

### Ranh giới kiểm chứng
- PASS: luồng lưu outbox Durable Object, tạo delivery targets, tạo DM channel giả lập, gửi payload Components V2 giả lập, xử lý 503/429/403, retry/backoff, partial delivery và nonce idempotency.
- NOT TESTED: Discord bot thật, quyền/DM privacy trên tài khoản thật, rate limit thực, timeout thật sau khi Discord đã nhận message, Cron/Alarm dài hạn.
- Không dùng bot token thật trong MSW; test không gửi tin nhắn lên Discord thật.

### Trạng thái production và branch
- GitHub `main` vẫn là baseline v283; nhánh `work/complete-bot-spec` chưa merge.
- Worker source hiện tại có SHA `2eb9d1ca6a5ddd54d84dcd3089bfae341825e1ac`; code Worker không thay đổi bởi các bổ sung test MSW mới.
- Cloudflare v288 đã được upload để kiểm tra module graph trước test MSW; chưa có version mới được upload cho test-only changes.
- Deployment production vẫn v283 ở 100% traffic, cùng deployment ID `c3288ab3-e71b-445f-b06b-886a7c84ca55`; namespace SQLite giữ nguyên.
- Không deploy, không tạo deployment, không thay binding/secret/migration, không chuyển traffic và không thay đổi dữ liệu production.


## 23. Tách module xác thực quyền chủ bot (2026-11-30)

Đã thêm `src/security/bot_owner.js` và chuyển `isBotOwner` ra khỏi Worker bundle.

- Giữ nguyên thứ tự truy vấn: `/oauth2/applications/@me` trước, sau đó `/applications/@me` nếu payload chưa có `owner.id` hoặc `team.owner_user_id`.
- Chỉ chấp nhận Discord snowflake ID dài 16–22 chữ số.
- Giữ cache dương 10 phút, cache âm 30 giây; token/user ID không hợp lệ không tạo request.
- Worker chỉ dùng `ownerAuthorization.isOwner` để kiểm tra quyền; `isCachedOwner` thay việc đọc cache trực tiếp để quyết định có hiển thị thông tin lỗi kỹ thuật cho chủ bot hay không.
- Cache giờ nằm trong closure của authorizer thay vì biến module-level ở Worker bundle; không thay đổi nguồn dữ liệu xác minh là Discord Application Resource.
- Đã thêm `tests/bot-owner.test.mjs` cho owner/team owner, fallback endpoint, cache dương/âm, ID sai, thiếu token và fail-closed. Kết quả CI đang chờ chạy; chưa đánh dấu test mới PASS.
- `package.json` đã bổ sung `node --check src/security/bot_owner.js`; contract test bảo vệ import và delegation.

Chỉ thay đổi trên nhánh `work/complete-bot-spec`; chưa upload version hoặc deploy.


## 24. Xác thực quyền chủ bot, CI cuối và staged Worker v290 (2026-11-30)

### Module quyền chủ bot

Đã tách `isBotOwner` sang `src/security/bot_owner.js`.
- Giữ thứ tự endpoint Discord `/oauth2/applications/@me` → `/applications/@me`.
- Chấp nhận application owner hoặc team owner khi ID là snowflake Discord 16–22 chữ số.
- Cache dương 10 phút, cache âm 30 giây.
- Thiếu token, user ID sai hoặc Discord API lỗi thì fail-closed.
- Worker dùng `ownerAuthorization.isOwner` cho handler quyền và `isCachedOwner` cho quyết định hiển thị lỗi kỹ thuật.
- `tests/bot-owner.test.mjs` kiểm thử thiếu requester, user/token sai, owner cá nhân, team owner, fallback khi payload thiếu owner, fallback khi endpoint đầu lỗi, cache dương/âm, ID sai và API failure.

### CI hoàn chỉnh mới nhất

GitHub Actions run **`46407054248`**, commit **`5afaf5ba7a39a2edddcc1f751c86ce868b16df55`**, job **`141808015167`** hoàn tất `success`.
- Node syntax check: Worker entrypoint + 8 source modules: PASS.
- `node --test tests/*.test.mjs`: **85 tests, 85 pass, 0 fail**.
- Workers Vitest: **2 test files, 16 tests, 16 pass** (9 outbox/polling/alarm + 7 delivery).
- Wrangler `4.169.1` dry-run: PASS, **1098.58 KiB** upload / **236.13 KiB** gzip; dry-run thoát trước bước deploy.
- Tổng: **101/101 test tự động PASS**.
- Test quyền chủ bot được chạy bằng mock Discord requester; không dùng bot token production.

### Module graph và staged upload

Đã kiểm tra toàn bộ module graph từ nhánh `work/complete-bot-spec`:
- Worker entrypoint + **8 source modules**.
- **10 import** được phân giải; không có module nội bộ bị thiếu.
- Worker source blob SHA: `a7433f5b5b7ad495ffeef17ca24bacdb73b4340a`.
- Cloudflare Upload Version đã chấp nhận version **290**, ID `d0a29b73-9381-4f79-9a82-b90f9f0b29ff`, source commit `5afaf5ba7a39a2edddcc1f751c86ce868b16df55`, startup time 21 ms, errors rỗng.
- Version 290 giữ compatibility date `2026-11-24`, usage model `standard`, export `DiscordGateway` với storage `sqlite`, migration tag `v1`.
- 16 bindings được giữ; `BOT_GATEWAY` vẫn trỏ class `DiscordGateway` và namespace ID cũ. Secret values không được đọc hoặc ghi vào repository.
- `has_preview: false`: version 290 chưa có preview runtime, nên chưa có smoke test qua request vào preview.

### Xác minh traffic sau upload

- Deployment đang phục vụ vẫn là version **v283** (`fbf81352-e42c-4a76-b36b-0fdd3811aaab`) ở **100% traffic**, deployment ID `c3288ab3-e71b-445f-b06b-886a7c84ca55`.
- Version v290 chỉ được upload, không tạo deployment; không đổi traffic.
- Durable Object namespace `0dfe7b03a3824d6eb0bcee830927b57d` và storage SQLite không bị thay đổi.
- GitHub `main` vẫn baseline v283; nhánh phát triển chưa merge.
- Không thay binding, secret, migration hoặc dữ liệu production.

### Còn lại trước nghiệm thu

- **NOT TESTED:** thao tác bot trên Discord thật bằng điện thoại/máy tính.
- **NOT TESTED:** kiểm tra quyền chủ bot/team owner bằng tài khoản Discord thật và tài khoản thường.
- **NOT TESTED:** DM thật, quyền gửi kênh thật, rate limit/timeout thật, cron/alarm dài hạn và khôi phục sau lỗi API thật.
- MSW tests xác nhận logic trong Workers runtime test harness; không chứng minh Discord client thật hay account permission thực tế.
- Không deploy v290 cho đến khi kiểm thử Discord thật và có yêu cầu triển khai rõ ràng.


## 25. Kiểm thử quyền quản trị qua Worker Interaction thật trong Workers runtime (2026-11-30)

Đã thêm `tests/workers/owner-management.test.mjs`. Bộ test gọi trực tiếp `default.fetch` của Worker bằng Discord Interaction payload ký Ed25519 hợp lệ; Cloudflare Workers runtime/MSW mô phỏng Discord Application API và webhook message edit.

### 6/6 test quản trị PASS

1. Tài khoản thường gọi `coc_owner_users_open`: Worker trả deferred ephemeral response, sau đó cập nhật message với nội dung chỉ dành cho chủ bot; không hiện trang `USER ACTIVITY`.
2. Application owner gọi `coc_owner_users_open`: Worker tải và hiển thị trang `USER ACTIVITY`.
3. Sửa user ID trong body sau khi ký: Worker trả HTTP 401 `Invalid signature` trước khi xác minh owner.
4. Tài khoản thường gọi `coc_owner_alert_channel_clear`: kênh thông báo cũ vẫn giữ nguyên.
5. Tài khoản thường gọi `coc_owner_alert_channel_select`: Worker không gọi endpoint xác minh kênh và không thay đổi kênh đang cấu hình.
6. Tài khoản thường gọi `coc_owner_tracking_open:players`: Worker trả từ chối owner-only, không hiển thị danh sách toàn hệ thống.

Những test này xác nhận kiểm tra quyền nằm trong luồng Worker handler, không chỉ nằm ở lớp ẩn/hiện nút. Các test sử dụng khóa Ed25519 và bot token giả lập; không gửi interaction hoặc tin nhắn lên Discord thật.

### CI cuối sau bổ sung

GitHub Actions run **`46408930032`**, commit **`f7275aa78813abc4b481e2bf50289ade8588af98`**, job **`141814419464`** hoàn tất `success`:
- Node tests: **85/85 PASS**.
- Workers runtime: **3 test files, 22/22 PASS** (9 outbox/polling/alarm + 7 delivery + 6 owner-management).
- Wrangler `4.169.1` dry-run: PASS, **1098.58 KiB** / gzip **236.13 KiB**, thoát trước bước deploy.
- Tổng **107/107 automated tests PASS**.

Worker source vẫn có blob SHA `a7433f5b5b7ad495ffeef17ca24bacdb73b4340a`; đợt này chỉ thêm test, không thay đổi Worker code. Staged Cloudflare version v290 do đó vẫn chứa đúng Worker source đã được kiểm tra; không cần upload thêm version chỉ vì test file thay đổi.

### Giới hạn vẫn còn

- Chưa kiểm thử trên Discord client hoặc tài khoản Discord thật.
- Chưa chạy DM thật, thử quyền gửi/thiếu quyền trong server thật, live rate limit và lỗi mạng thật.
- Chưa deploy v290; production vẫn v283 ở 100% traffic.


## 26. Chủ bot cấu hình được kênh cảnh báo chung — Workers integration (2026-11-30)

Đã thêm ca kiểm thử chủ bot chọn một kênh hợp lệ qua Discord Interaction đã ký Ed25519:
- Mock Discord trả về channel thuộc Guild hiện tại, type text.
- Worker xác minh application owner, kiểm tra Guild/type của channel, gọi Durable Object `setOwnerNotificationChannel`, rồi dựng lại owner dashboard.
- Test xác nhận `getOwnerNotificationChannel()` lưu đúng channel mới và webhook response có tên kênh đã chọn.
- Bảy test trong `owner-management.test.mjs` hiện bao gồm owner mở trang user activity, user thường bị từ chối, chữ ký giả mạo bị 401, user không thể xóa/đổi kênh, user không xem được all-system tracking, và owner được phép đổi kênh hợp lệ.

GitHub Actions run mới nhất **`46409328571`**, commit **`027dbb4a7aa201ac923c8573b9b9185013090c0d`**, job **`141815786948`**: `success`.
- Node tests: **85/85 PASS**.
- Workers Vitest: **3 files, 23/23 PASS** (9 outbox/polling/alarm + 7 delivery + 7 owner management).
- Wrangler `4.169.1` dry-run: PASS, **1098.58 KiB / 236.13 KiB gzip**.
- Tổng: **108/108 automated tests PASS**.

Test vẫn chạy với fake bot token, Ed25519 key và MSW Discord API; không đụng tài khoản Discord hoặc channel thật. Source Worker không đổi trong lượt này; staged version v290 vẫn khớp code Worker.


## 27. Durable Object kiểm thử quyền sở hữu đăng ký Player/Clan theo người dùng (2026-11-30)

Đã thêm `tests/workers/tracking-ownership.test.mjs` và chạy trực tiếp các RPC trên `DiscordGateway` trong Cloudflare Workers Vitest runtime.

**4/4 test PASS:**
1. Hai người cùng đăng ký một Player; `getTrackedPlayers(guild,userId)` chỉ trả đăng ký của user tương ứng.
2. User 1 bỏ theo dõi Player: đăng ký User 2 và record Player vẫn còn; User 1 không còn thấy record. Khi User 2 là người cuối cùng bỏ theo dõi, list Player trống.
3. Hai người cùng đăng ký một Clan; `getTrackedClans(guild,userId)` chỉ trả đăng ký của user tương ứng; bỏ theo dõi một người không xóa đăng ký của người còn lại; xóa người cuối cùng thì Clan không còn trong danh sách.
4. Một user không đăng ký gọi untrack Player/Clan không thể xóa hoặc tác động đăng ký của người khác.

### CI sau bổ sung

GitHub Actions run **`46409912934`**, commit **`de348976ce3001a6177752b33eb86a430f43f8a3`**, job **`141817839680`**: `success`.
- Node: **85/85 PASS**.
- Workers Vitest: **4 files, 27/27 PASS** (9 outbox/polling/alarm + 7 delivery + 7 owner-management + 4 tracking-ownership).
- Wrangler `4.169.1` dry-run: PASS, **1098.58 KiB / 236.13 KiB gzip**.
- Tổng: **112/112 automated tests PASS**.

Không có thay đổi production code trong lượt này; test trực tiếp xác nhận các method DO và cấu trúc dữ liệu hiện tại. Worker v283 và namespace SQLite production không bị tác động.

## 28. Fail-closed User ID cho danh sách theo dõi — Worker Interaction integration (2026-11-30)

Đã phát hiện và khóa một đường đi fail-open: getTrackedPlayers(guildId, "") và getTrackedClans(guildId, "") được định nghĩa để trả toàn bộ subscriber (phục vụ truy vấn tổng hợp). Hai hàm dựng danh sách Discord trước đây truyền thẳng interactionUserId() mà không kiểm tra ID rỗng hoặc sai định dạng. Interaction thiếu user/member vì vậy có thể yêu cầu danh sách tổng hợp.

### Thay đổi

- renderTrackedPlayers() và renderTrackedClans() xác minh Discord User ID theo Snowflake 16–22 chữ số trước khi gọi Durable Object.
- ID thiếu hoặc sai định dạng trả thông báo từ chối; không gọi getter với chuỗi rỗng.
- Không thay đổi hàm xóa toàn record dành cho API quản trị đã được bảo vệ bằng BOT_CONTROL_SECRET.
- Không thay đổi namespace, SQLite schema, migration, bindings, secret hoặc dữ liệu production.

### 6/6 Worker Interaction tests PASS

Đã thêm tests/workers/tracking-interaction-ownership.test.mjs, gọi trực tiếp Worker fetch() bằng Discord Interaction payload ký Ed25519; Discord API/webhook được mô phỏng qua MSW:

1. Danh sách Player của User 1 chỉ hiển thị kênh đăng ký của User 1; User 2 chỉ thấy kênh của User 2.
2. Danh sách Clan có cùng kiểm tra phân tách theo người dùng.
3. Player list thiếu Discord User ID bị từ chối và không lộ hồ sơ/kênh.
4. Clan list thiếu Discord User ID bị từ chối và không lộ hồ sơ/kênh.
5. User 1 bỏ theo dõi Player qua Interaction; đăng ký User 2 vẫn còn.
6. User 1 bỏ theo dõi Clan qua Interaction; đăng ký User 2 vẫn còn.

### CI cuối

GitHub Actions run 46411518706, commit 104effeeed0429b78f46eec134459d8a7a742099, job 141823355594 hoàn tất success:

- Node tests: 85/85 PASS.
- Workers Vitest: 5 files, 33/33 PASS.
- Tổng: 118/118 automated tests PASS.
- Wrangler 4.169.1 dry-run: PASS, 1098.73 KiB upload / 236.22 KiB gzip; lệnh thoát ở chế độ dry-run, không deploy.

Các test dùng key Ed25519 và bot token giả lập/MSW; chưa gửi Interaction, DM hoặc tin nhắn lên tài khoản Discord thật.

### Production / staging

- Production vẫn Worker v283, 100% traffic; deployment c3288ab3-e71b-445f-b06b-886a7c84ca55.
- Durable Object namespace SQLite 0dfe7b03a3824d6eb0bcee830927b57d giữ nguyên.
- Cloudflare staged version v290 được upload từ commit cũ 5afaf5ba7a39a2edddcc1f751c86ce868b16df55; nó không chứa các thay đổi nhánh phát triển mới sau commit này. Không triển khai v290.
- Chưa kiểm thử bằng Discord client/tài khoản thật; chưa kiểm thử DM/kênh thật, quyền server, API Clash of Clans, Cron/alarm dài hạn hoặc phục hồi sau lỗi mạng.
- Không deploy, không tạo deployment, không chuyển traffic và không thay đổi dữ liệu production trong lượt này.


## 29. Đối chiếu đặc tả — fail-closed, riêng tư và retry Discord (2026-11-30)

Phạm vi rà soát: quản lý subscriber Player/Clan, tương tác Discord từ tin nhắn công khai, phục hồi chỉ mục người dùng, hàng đợi gửi thông báo, giới hạn theo dõi và các luồng liên quan trong `docs/PROJECT_SPEC.md`.

### Các sai lệch đã sửa

1. **Bỏ theo dõi thiếu User ID:** helper subscriber trước đây trả danh sách rỗng khi ID không hợp lệ, có thể khiến hàm untrack xóa record chung. Đã đổi sang giữ nguyên subscriber và trả `removed: false`. Các method Durable Object `untrackPlayer` / `untrackClan` tự xác minh Snowflake; chỉ nhánh điều khiển máy chủ có cờ `allowAll` rõ ràng mới được xóa toàn record. API Player delete nằm sau `BOT_CONTROL_SECRET`.
2. **Danh sách cá nhân từ tin nhắn công khai:** đánh dấu các thao tác `coc_tracked_*`, lịch sử Player, menu danh sách Player/Clan và nút `coc_home` là private-only. Khi interaction nguồn là public, Worker defer dưới dạng ephemeral thay vì cập nhật tin nhắn công khai.
3. **Discord 429:** giữ `retry_after` trong JSON hoặc header `Retry-After` qua lớp Discord request và truyền tới retry policy. Thời gian retry là giá trị lớn hơn giữa exponential backoff và thời gian Discord yêu cầu; giá trị Retry-After được chặn tối đa 24 giờ. Retry vẫn hữu hạn 8 lần theo policy hiện tại.
4. **Giới hạn Player:** giới hạn lưu trữ là 100 Player/guild; cập nhật nội dung hướng dẫn Việt/Anh để không còn hiển thị 50.
5. **Chuẩn bị rollback chỉ mục hoạt động:** khi meta phân trang đã tồn tại, không tự xóa khóa legacy có thể vừa được khôi phục để làm snapshot rollback.

### Kiểm thử bổ sung

- Node tests bao phủ subscriber ID thiếu/sai, quyền xóa của người đăng ký hợp lệ, migrate/restore chỉ mục legacy, Retry-After và nội dung giới hạn Player.
- Worker runtime bổ sung kiểm tra Player/Clan untrack thiếu actor, cờ xóa toàn record, các màn hình cá nhân từ message public, và gửi DM khi Discord trả 429 với `Retry-After: 90`.
- Kiểm thử Worker Interaction sử dụng payload được ký Ed25519 và Discord REST/webhook giả lập qua MSW.

### CI sau đối chiếu

GitHub Actions run **46417650663**, commit **a5c6cab93ff66957027678b282944cca54c9654d**, job **141844332306**: `success`.

- Node: **93/93 PASS**.
- Workers Vitest: **5 files, 41/41 PASS** (9 outbox/polling/alarm, 7 delivery, 11 tracking-interaction ownership, 7 owner management, 7 DO tracking ownership).
- Tổng: **134/134 automated tests PASS**.
- Wrangler **4.169.1 dry-run PASS**, upload **1100.18 KiB / 236.50 KiB gzip**; lệnh thoát ở chế độ dry-run, không deploy.

### Giới hạn nghiệm thu và production

- Test vẫn dùng Discord token giả lập, Ed25519 test key, MSW và Workers Vitest runtime; chưa gửi lệnh, DM hoặc thông báo lên tài khoản/kênh Discord thật.
- Chưa xác minh Clash of Clans API thật, quyền Discord server thật, Cron/alarm dài hạn hoặc tình huống production chạy qua nhiều chu kỳ.
- Không chạy deploy, không tạo Cloudflare version mới, không chuyển traffic và không sửa namespace/SQLite hoặc dữ liệu production trong đợt audit này.
- Production giữ nguyên theo trạng thái đã xác minh gần nhất: Worker v283, deployment `c3288ab3-e71b-445f-b06b-886a7c84ca55`, 100% traffic; namespace `0dfe7b03a3824d6eb0bcee830927b57d`.
- Staged Worker v290 vẫn được tạo từ commit cũ và không chứa source mới nhất; **không triển khai v290**.
- Trạng thái thực nghiệm Discord thật vẫn là **NOT TESTED**; cần nghiệm thu bằng tài khoản chủ bot và tài khoản thường trước bất kỳ lần triển khai nào.
